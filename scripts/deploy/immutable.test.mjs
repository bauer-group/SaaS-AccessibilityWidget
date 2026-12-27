// Tests for the write-once CDN guards (immutable.mjs) and the pass runner in
// cloudflare.mjs, driven by an in-memory fake S3 client. Run: pnpm test:scripts

import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { purgePrefixes, runPasses } from './cloudflare.mjs';
import { compareVersions, planFloating, planImmutable, sameIntegrity } from './immutable.mjs';

const integrity = (version, loader = 'sha384-AAA') => ({
  version,
  algorithm: 'sha384',
  files: { 'loader.min.js': loader, 'core.min.js': 'sha384-BBB' },
});
const text = (obj) => JSON.stringify(obj, null, 2) + '\n';
const WHERE = 'r2://bucket/aw/1.2.3/integrity.json';

describe('immutable guards', () => {
  test('sameIntegrity ignores key order and formatting, not digests', () => {
    const a = integrity('1.2.3');
    const reordered = {
      ...a,
      files: { 'core.min.js': 'sha384-BBB', 'loader.min.js': 'sha384-AAA' },
    };
    assert.equal(sameIntegrity(a, reordered), true);
    assert.equal(sameIntegrity(a, integrity('1.2.3', 'sha384-XXX')), false);
    assert.equal(sameIntegrity(a, integrity('1.2.4')), false);
    const extra = { ...a, files: { ...a.files, 'x.css': 'sha384-CCC' } };
    assert.equal(sameIntegrity(a, extra), false);
  });

  test('planImmutable uploads when nothing is published', () => {
    assert.equal(planImmutable(null, integrity('1.2.3'), WHERE).action, 'upload');
  });

  test('planImmutable skips an identical published build', () => {
    const built = integrity('1.2.3');
    assert.equal(planImmutable(text(built), built, WHERE).action, 'skip');
  });

  test('planImmutable refuses to overwrite a different published build', () => {
    const published = text(integrity('1.2.3', 'sha384-OLD'));
    assert.throws(() => planImmutable(published, integrity('1.2.3'), WHERE), /DIFFERENT build/);
  });

  test('planImmutable fails closed on a malformed published manifest', () => {
    assert.throws(() => planImmutable('<html>', integrity('1.2.3'), WHERE), /not valid JSON/);
    assert.throws(() => planImmutable('{}', integrity('1.2.3'), WHERE), /lacks "version"/);
  });

  test('compareVersions orders x.y.z numerically', () => {
    assert.ok(compareVersions('1.10.0', '1.9.9') > 0);
    assert.ok(compareVersions('1.4.8', '1.5.0') < 0);
    assert.equal(compareVersions('2.0.0', '2.0.0'), 0);
  });

  test('planFloating refreshes same/older aliases and never rolls back', () => {
    const built = integrity('1.4.8');
    assert.equal(planFloating(null, built, WHERE).action, 'upload');
    assert.equal(planFloating(text(integrity('1.4.8')), built, WHERE).action, 'upload');
    assert.equal(planFloating(text(integrity('1.4.7')), built, WHERE).action, 'upload');
    assert.equal(planFloating(text(integrity('1.5.0')), built, WHERE).action, 'skip');
    assert.equal(planFloating('garbage', built, WHERE).action, 'upload');
  });
});

describe('runPasses (fake S3)', () => {
  const built = integrity('1.2.3');
  let source;
  let files;

  before(async () => {
    source = await mkdtemp(join(tmpdir(), 'aw-deploy-'));
    // integrity.json FIRST on purpose: the runner must still upload it last.
    // A locale pack in a subdirectory, as dist/i18n/ holds them.
    files = ['integrity.json', 'loader.min.js', 'core.min.js', join('i18n', 'fr.json')].map((f) =>
      join(source, f),
    );
    await mkdir(join(source, 'i18n'));
    await writeFile(files[0], text(built));
    await writeFile(files[1], 'loader');
    await writeFile(files[2], 'core');
    await writeFile(files[3], '{}');
  });
  after(() => rm(source, { recursive: true, force: true }));

  // Records PUTs in order; GETs answer from `objects` (missing key → NoSuchKey).
  const fakeS3 = (objects) => {
    const puts = [];
    return {
      puts,
      async send(cmd) {
        const key = cmd.input.Key;
        if (cmd instanceof GetObjectCommand) {
          if (!(key in objects)) throw Object.assign(new Error('missing'), { name: 'NoSuchKey' });
          return { Body: { transformToString: async () => objects[key] } };
        }
        if (cmd instanceof PutObjectCommand) {
          puts.push(key);
          return {};
        }
        throw new Error(`unexpected command ${cmd.constructor.name}`);
      },
    };
  };

  const passes = () => [
    {
      label: 'immutable',
      prefix: 'aw/1.2.3',
      purge: true,
      syncDelete: false,
      guard: planImmutable,
    },
    { label: 'floating', prefix: 'aw/v1', purge: true, syncDelete: true, guard: planFloating },
  ];
  const run = (s3) =>
    runPasses({
      s3,
      bucket: 'bucket',
      source,
      files,
      passes: passes(),
      built,
      concurrency: 1, // deterministic PUT order
      dryRun: false,
      logger: { log() {} },
    });

  test('first release: uploads both roots, integrity.json last, no versioned manifest', async () => {
    const s3 = fakeS3({});
    await run(s3);
    const versioned = s3.puts.filter((k) => k.startsWith('aw/1.2.3/'));
    assert.deepEqual(versioned.at(-1), 'aw/1.2.3/integrity.json');
    assert.equal(versioned.length, 4, 'no .deploy-manifest.json in the immutable root');
    assert.ok(versioned.includes('aw/1.2.3/i18n/fr.json'), 'nested files keep their directory');
    assert.ok(s3.puts.includes('aw/v1/.deploy-manifest.json'), 'floating keeps sync-delete');
    assert.ok(s3.puts.indexOf('aw/1.2.3/integrity.json') < s3.puts.indexOf('aw/v1/loader.min.js'));
  });

  test('re-run of the same release: skips the immutable root, refreshes the alias', async () => {
    const s3 = fakeS3({ 'aw/1.2.3/integrity.json': text(built) });
    await run(s3);
    assert.equal(s3.puts.filter((k) => k.startsWith('aw/1.2.3/')).length, 0);
    assert.ok(s3.puts.includes('aw/v1/loader.min.js'));
  });

  test('different published build: fails before writing anything', async () => {
    const s3 = fakeS3({ 'aw/1.2.3/integrity.json': text(integrity('1.2.3', 'sha384-OLD')) });
    await assert.rejects(run(s3), /DIFFERENT build/);
    assert.deepEqual(s3.puts, []);
  });

  test('redeploy of an old release: keeps the newer floating alias', async () => {
    const s3 = fakeS3({ 'aw/v1/integrity.json': text(integrity('1.3.0')) });
    await run(s3);
    assert.equal(s3.puts.filter((k) => k.startsWith('aw/v1/')).length, 0);
  });

  // A 404 cached before the upload hid files of the immutable root for hours,
  // so that root is purged as well, and a re-run that uploads nothing repairs it.
  test('purges both roots as prefixes that match no other version', () => {
    assert.deepEqual(purgePrefixes(['https://cdn.example', 'https://b.example/'], passes()), [
      'cdn.example/aw/1.2.3/',
      'b.example/aw/1.2.3/',
      'cdn.example/aw/v1/',
      'b.example/aw/v1/',
    ]);
    assert.deepEqual(
      purgePrefixes(
        ['https://cdn.example'],
        passes().map((pass) => ({ ...pass, purge: false })),
      ),
      [],
    );
  });
});
