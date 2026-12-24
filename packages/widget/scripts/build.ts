import { build, context, type BuildContext, type BuildOptions } from 'esbuild';
import { createHash } from 'node:crypto';
import { watch as watchFile } from 'node:fs';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FAB_CSS, HOST_CSS } from '../src/styles/critical.js';
import { ALL_TRANSLATIONS } from '../src/i18n/all.js';
import { translations as EMBEDDED } from '../src/i18n/index.js';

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
/**
 * The stylesheet up to 1.x. Since 2.0 the widget CSS is baked into the core
 * (PLAT-04, buildCss()); a stale copy from an older build is deleted, so
 * neither the npm package nor the CDN upload ships it.
 */
const STALE_CSS = ['accessibility-widget.min.css', 'accessibility-widget.min.css.map'];
const CSS_ENTRY = resolve(root, 'src/styles/widget.css');
const PREPAINT_FILE = 'accessibility-widget-prepaint.min.js';
/**
 * The ESM entry for bundlers (DOC-10, `./esm` in package.json): npm only.
 * Not a `.min.js` name, so the CDN deploy (deploy/zones.json) skips it.
 */
const ESM_FILE = 'esm.js';
/**
 * The locale packs (ARCH-09): every locale the core does not embed, as
 * JSON in dist/i18n/, which the core fetches next to its own URL.
 */
const PACKS = Object.keys(ALL_TRANSLATIONS)
  .filter((code) => !(code in EMBEDDED))
  .map((code) => ({ code, file: `i18n/${code}.json` }));
/** Every shipped artifact, for integrity.* and size.json. */
const FILES = [LOADER_FILE, CORE_FILE, PREPAINT_FILE, ...PACKS.map((p) => p.file)];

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

/**
 * init() for bundled apps (DOC-10): adds the loader tag, so it bakes the
 * loader's CDN URL and SRI digest. ES2017 like the loader it adds.
 */
const ESM: BundleSpec = {
  entry: 'src/esm.ts',
  out: ESM_FILE,
  target: ['es2017'],
  format: 'esm',
};

async function run(opts: BuildOptions): Promise<BuildContext | undefined> {
  if (watch) {
    const ctx = await context(opts);
    await ctx.watch();
    return ctx;
  }
  await build(opts);
}

function buildOne(
  spec: BundleSpec,
  define: Record<string, string>,
): Promise<BuildContext | undefined> {
  return run({
    entryPoints: [resolve(root, spec.entry)],
    outfile: resolve(dist, spec.out),
    bundle: true,
    format: spec.format,
    target: spec.target,
    minify: true,
    sourcemap: true,
    legalComments: 'inline',
    // ASCII output, esbuild's default made explicit: other characters as
    // \u escapes. ARCH-09 suggested 'utf8' (23 % smaller raw with all
    // locales embedded). Measured after the locale split it saves 374 B raw
    // on the core but costs 68 B gzip (109 B on the loader), and a server
    // that sends .js without a charset makes a windows-1252 page decode the
    // UTF-8 strings as mojibake (Chromium, Firefox and WebKit alike). The
    // locale packs are JSON, which Response.json() always reads as UTF-8.
    charset: 'ascii',
    logLevel: 'info',
    treeShaking: true,
    platform: 'browser',
    // Replace build-time identifiers (__AW_VERSION__, …) in source.
    define,
  });
}

/**
 * The widget CSS, minified, as the text the core bakes in (PLAT-04) and
 * adopts into the widget's shadow root: one request less, and the panel
 * never shows unstyled. No license comment: the core carries its own.
 */
async function buildCss(): Promise<string> {
  const out = await build({
    entryPoints: [CSS_ENTRY],
    bundle: true,
    minify: true,
    write: false,
    legalComments: 'none',
    loader: { '.css': 'css' },
    logLevel: 'warning',
  });
  return out.outputFiles[0]!.text.trim();
}

/**
 * Write the locale packs: each translation as compact JSON, the form the
 * core reads with fetch() and Response.json() (UTF-8 whatever the server
 * says). Watch builds write them once at start.
 */
async function writePacks(): Promise<void> {
  await mkdir(resolve(dist, 'i18n'), { recursive: true });
  await Promise.all(
    PACKS.map(({ code, file }) =>
      writeFile(
        resolve(dist, file),
        JSON.stringify(ALL_TRANSLATIONS[code as keyof typeof ALL_TRANSLATIONS]),
      ),
    ),
  );
}

/** sha384 SRI digest of a built artifact, exactly as browsers verify it. */
async function sri(file: string): Promise<string> {
  const buf = await readFile(resolve(dist, file));
  return `sha384-${createHash('sha384').update(buf).digest('base64')}`;
}

/**
 * CSP hash sources of the static CSS (SEC-02), for sites that allow the
 * <style> fallbacks of browsers without constructable stylesheets by hash
 * instead of by nonce: `style-src 'sha256-…' 'sha256-…' 'sha256-…'`
 * (docs/csp.md). One per <style>: the loader's host rules in <head>
 * (`id="aw-critical-css"`), its FAB rules and the core's widget CSS in the
 * widget's shadow root (PLAT-04). Browsers hash the element's text, which
 * is exactly each string (UTF-8).
 */
const styleHashes = (css: string): string[] =>
  [HOST_CSS, FAB_CSS, css].map(
    (text) => `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`,
  );

/**
 * Emit SRI digests for the shipped artifacts in two forms:
 *   - integrity.txt  — human-readable (raw + gzip sizes), referenced by docs/plugins.
 *   - integrity.json — machine-readable { version, algorithm, files } that the CDN
 *     deploy reads (`.version` → the immutable + floating path roots) and that
 *     Step-2 plugin sync reads (SRI + version baked into wrapper/plugin defaults).
 * Both also carry `styleHashes`, the CSP hashes of the <style> fallbacks.
 */
async function writeIntegrity(version: string, css: string): Promise<void> {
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
    styleHashes: string[];
  } = {
    version,
    algorithm: 'sha384',
    files: {},
    styleHashes: styleHashes(css),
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
    '<style> fallbacks without constructable stylesheets — CSP hash sources, see docs/csp.md',
    `  style-src ${json.styleHashes.map((h) => `'${h}'`).join(' ')}`,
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
  await Promise.all(STALE_CSS.map((f) => rm(resolve(dist, f), { force: true })));
  // The packs before the core, which bakes their SRI digests: the browser
  // rejects a pack that is not of this build. Watch builds bake none, like
  // the loader below.
  await writePacks();
  const localeSri: Record<string, string> = {};
  if (!watch) for (const { code, file } of PACKS) localeSri[code] = await sri(file);
  // The core bakes the widget CSS (PLAT-04).
  let css = await buildCss();
  const coreDefine = (): Record<string, string> => ({
    ...versionDefine,
    __AW_LOCALE_SRI__: JSON.stringify(localeSri),
    __AW_CSS__: JSON.stringify(css),
  });
  // Core first: the loader bakes its SRI digest so the default (sibling /
  // immutable CDN) core URL is integrity-pinned to this exact build. Watch
  // builds rebuild the core independently of the loader, so they bake no
  // SRI (a stale digest would block every reload); a change of widget.css
  // starts a new watch build of the core with it.
  // The prepaint script needs only the version (its flag for the loader).
  const [coreCtx] = await Promise.all([
    buildOne(CORE, coreDefine()),
    buildOne(PREPAINT, versionDefine),
  ]);
  if (coreCtx) {
    let ctx = coreCtx;
    watchFile(CSS_ENTRY, () => {
      void (async () => {
        css = await buildCss();
        await ctx.dispose();
        ctx = (await buildOne(CORE, coreDefine()))!;
      })().catch((err: unknown) => console.error(err));
    });
  }
  const coreSri = watch ? '' : await sri(CORE_FILE);
  await buildOne(LOADER, {
    ...versionDefine,
    __AW_CDN_ORIGIN__: JSON.stringify(CDN_ORIGIN),
    __AW_CORE_SRI__: JSON.stringify(coreSri),
  });
  // The ESM entry last: it pins the loader of this build by its digest.
  await buildOne(ESM, {
    ...versionDefine,
    __AW_CDN_ORIGIN__: JSON.stringify(CDN_ORIGIN),
    __AW_LOADER_SRI__: JSON.stringify(watch ? '' : await sri(LOADER_FILE)),
  });
  if (!watch) await Promise.all([writeIntegrity(version, css), writeSizes(version)]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
