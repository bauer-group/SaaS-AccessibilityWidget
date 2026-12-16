// Tests for the upload allowlist of a zone (utils.mjs → includeFilter).
// Run: pnpm test:scripts

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { includeFilter } from './utils.mjs';

const source = join('repo', 'packages', 'widget', 'dist');
const at = (rel) => join(source, ...rel.split('/'));
// The include list of deploy/zones.json.
const include = [
  '.min.js',
  '.min.js.map',
  '.min.css',
  '.min.css.map',
  'integrity.txt',
  'integrity.json',
  'i18n/*.json',
];

describe('includeFilter', () => {
  const keep = includeFilter(source, include);

  test('keeps the CDN files, nested locale packs included', () => {
    for (const rel of [
      'accessibility-widget-core.min.js',
      'accessibility-widget-core.min.js.map',
      'accessibility-widget.min.css',
      'integrity.json',
      'i18n/fr.json',
      'i18n/lv.json',
    ]) {
      assert.equal(keep(at(rel)), true, rel);
    }
  });

  test('leaves out npm-only and other files', () => {
    for (const rel of [
      'index.d.ts',
      'core.d.ts.map',
      'i18n/fr.d.ts',
      'i18n/fr.d.ts.map',
      'size.json',
      'i18n/nested/fr.json',
      'xi18n/fr.json',
    ]) {
      assert.equal(keep(at(rel)), false, rel);
    }
  });

  test('matches case-insensitively and treats regex characters literally', () => {
    assert.equal(keep(at('I18N/FR.JSON')), true);
    const dots = includeFilter(source, ['a.b/*.json']);
    assert.equal(dots(at('a.b/x.json')), true);
    assert.equal(dots(at('axb/x.json')), false);
  });

  test('passes everything without an allowlist', () => {
    assert.equal(includeFilter(source, undefined)(at('index.d.ts')), true);
    assert.equal(includeFilter(source, [])(at('index.d.ts')), true);
  });
});
