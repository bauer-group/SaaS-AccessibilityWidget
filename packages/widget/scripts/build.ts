import { build, context, type BuildOptions } from 'esbuild';
import { createHash } from 'node:crypto';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CRITICAL_CSS } from '../src/styles/critical.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const dist = resolve(root, 'dist');
const watch = process.argv.includes('--watch');

/**
 * Public origin of the official CDN (see deploy/zones.json → publicOrigin).
 * Baked into the loader so it can map a floating `v<major>/` URL on this
 * origin to the immutable `<version>/` sibling directory.
 */
const CDN_ORIGIN = 'https://widgets.professional-hosting.com';

const LOADER_FILE = 'accessibility-widget-loader.min.js';
const CORE_FILE = 'accessibility-widget-core.min.js';
const CSS_FILE = 'accessibility-widget.min.css';
const PREPAINT_FILE = 'accessibility-widget-prepaint.min.js';
/** Every shipped artifact, for integrity.* and size.json. */
const FILES = [LOADER_FILE, CORE_FILE, CSS_FILE, PREPAINT_FILE];

interface BundleSpec {
  entry: string;
  out: string;
  target: BuildOptions['target'];
  format: BuildOptions['format'];
  globalName?: string;
}

const LOADER: BundleSpec = {
  entry: 'src/loader.ts',
  out: LOADER_FILE,
  target: ['es2017'],
  format: 'iife',
};

const CORE: BundleSpec = {
  entry: 'src/core.ts',
  out: CORE_FILE,
  target: ['es2019'],
  format: 'iife',
};

/** Optional, synchronous in <head> (ARCH-03): runs on every page, as the loader. */
const PREPAINT: BundleSpec = {
  entry: 'src/prepaint.ts',
  out: PREPAINT_FILE,
  target: ['es2017'],
  format: 'iife',
};

async function run(opts: BuildOptions): Promise<void> {
  if (watch) {
    const ctx = await context(opts);
    await ctx.watch();
    return;
  }
  await build(opts);
}

function buildOne(spec: BundleSpec, define: Record<string, string>): Promise<void> {
  return run({
    entryPoints: [resolve(root, spec.entry)],
    outfile: resolve(dist, spec.out),
    bundle: true,
    format: spec.format,
    target: spec.target,
    minify: true,
    sourcemap: true,
    legalComments: 'inline',
    logLevel: 'info',
    treeShaking: true,
    platform: 'browser',
    // Replace build-time identifiers (__AW_VERSION__, …) in source.
    define,
  });
}

function buildCss(): Promise<void> {
  return run({
    entryPoints: [resolve(root, 'src/styles/widget.css')],
    outfile: resolve(dist, CSS_FILE),
    bundle: true,
    minify: true,
    sourcemap: true,
    loader: { '.css': 'css' },
  });
}

/** sha384 SRI digest of a built artifact, exactly as browsers verify it. */
async function sri(file: string): Promise<string> {
  const buf = await readFile(resolve(dist, file));
  return `sha384-${createHash('sha384').update(buf).digest('base64')}`;
}

/**
 * CSP hash source of the loader's static critical CSS (SEC-02), for sites
 * that allow the `<style id="aw-critical-css">` fallback by hash instead of
 * by nonce: `style-src 'sha256-…'` (docs/csp.md). Browsers hash the
 * element's text, which is exactly CRITICAL_CSS (UTF-8).
 */
const criticalCssHash = (): string =>
  `sha256-${createHash('sha256').update(CRITICAL_CSS, 'utf8').digest('base64')}`;

/**
 * Emit SRI digests for the shipped artifacts in two forms:
 *   - integrity.txt  — human-readable (raw + gzip sizes), referenced by docs/plugins.
 *   - integrity.json — machine-readable { version, algorithm, files } that the CDN
 *     deploy reads (`.version` → the immutable + floating path roots) and that
 *     Step-2 plugin sync reads (SRI + version baked into wrapper/plugin defaults).
 * Both also carry `criticalCssHash`, the CSP hash of the critical CSS.
 */
async function writeIntegrity(version: string): Promise<void> {
  const lines: string[] = [
    'BAUER GROUP Accessibility Widget — SRI Hashes (sha384, base64)',
    `Version: ${version}`,
    `Built: ${new Date().toISOString()}`,
    '',
  ];
  const json: {
    version: string;
    algorithm: string;
    files: Record<string, string>;
    criticalCssHash: string;
  } = {
    version,
    algorithm: 'sha384',
    files: {},
    criticalCssHash: criticalCssHash(),
  };
  for (const f of FILES) {
    const buf = await readFile(resolve(dist, f));
    const hash = await sri(f);
    const gz = gzipSync(buf).length;
    lines.push(`${f}  (raw ${buf.length} B, gzip ${gz} B)`);
    lines.push(`  ${hash}`);
    lines.push('');
    json.files[f] = hash;
  }
  lines.push(
    'Critical CSS (loader <style> fallback) — CSP hash source, see docs/csp.md',
    `  style-src '${json.criticalCssHash}'`,
    '',
  );
  await writeFile(resolve(dist, 'integrity.txt'), lines.join('\n'));
  await writeFile(resolve(dist, 'integrity.json'), JSON.stringify(json, null, 2) + '\n');
  console.log(lines.join('\n'));
}

/**
 * dist/size.json (QA-12): raw, gzip and brotli bytes of each shipped file,
 * compressed as scripts/measure-size.ts measures them. The sizes quoted in
 * README and docs are approximations of these numbers;
 * scripts/docs/check-sizes.mjs (pnpm docs:check) fails when a quoted size
 * is more than 15 % off.
 */
async function writeSizes(version: string): Promise<void> {
  const files: Record<string, { raw: number; gzip: number; brotli: number }> = {};
  for (const f of FILES) {
    const buf = await readFile(resolve(dist, f));
    files[f] = {
      raw: buf.length,
      gzip: gzipSync(buf).length,
      brotli: brotliCompressSync(buf).length,
    };
  }
  await writeFile(resolve(dist, 'size.json'), JSON.stringify({ version, files }, null, 2) + '\n');
}

async function main(): Promise<void> {
  // Version source: packages/widget/package.json — semantic-release commits the
  // released version there (pkgRoot + @semantic-release/git), and CI builds the
  // release tag, so the tag's package.json is the release version (deploy-cdn
  // verifies it). AW_WIDGET_VERSION is only an optional manual override; a
  // leading "v" is stripped.
  const pkg: { version: string } = JSON.parse(
    await readFile(resolve(root, 'package.json'), 'utf8'),
  );
  const version = (process.env.AW_WIDGET_VERSION || pkg.version).replace(/^v/, '');
  const versionDefine = { __AW_VERSION__: JSON.stringify(version) };

  await mkdir(dist, { recursive: true });
  // Core + CSS first: the loader bakes their SRI digests so the default
  // (sibling / immutable CDN) core and CSS URLs are integrity-pinned to this
  // exact build. Watch builds rebuild core/CSS independently of the loader,
  // so they bake no SRI (a stale digest would block every reload).
  // The prepaint script needs only the version (its flag for the loader).
  await Promise.all([buildOne(CORE, versionDefine), buildCss(), buildOne(PREPAINT, versionDefine)]);
  const coreSri = watch ? '' : await sri(CORE_FILE);
  const cssSri = watch ? '' : await sri(CSS_FILE);
  await buildOne(LOADER, {
    ...versionDefine,
    __AW_CDN_ORIGIN__: JSON.stringify(CDN_ORIGIN),
    __AW_CORE_SRI__: JSON.stringify(coreSri),
    __AW_CSS_SRI__: JSON.stringify(cssSri),
  });
  if (!watch) await Promise.all([writeIntegrity(version), writeSizes(version)]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
