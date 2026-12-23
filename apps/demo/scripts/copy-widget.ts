import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const widgetDist = resolve(root, '../../packages/widget/dist');
const target = resolve(root, 'public/accessibility-widget');

// No stylesheet since 2.0: the core carries the widget CSS (PLAT-04).
const FILES = [
  'accessibility-widget-loader.min.js',
  'accessibility-widget-core.min.js',
  'integrity.txt',
] as const;

if (!existsSync(widgetDist)) {
  console.error(`[copy-widget] widget dist not found: ${widgetDist}`);
  console.error('[copy-widget] build the widget first:');
  console.error('[copy-widget]   pnpm --filter @bauer-group/accessibility-widget build');
  process.exit(1);
}

for (const f of FILES) {
  if (!existsSync(resolve(widgetDist, f))) {
    console.error(`[copy-widget] missing widget file: ${f} in ${widgetDist}`);
    process.exit(1);
  }
}

// The locale packs (i18n/<code>.json) the core fetches next to itself; the
// .d.ts files beside them are for npm only.
const packs = (await readdir(resolve(widgetDist, 'i18n'))).filter((f) => f.endsWith('.json'));
if (packs.length === 0) {
  console.error(`[copy-widget] no locale packs in ${widgetDist}/i18n`);
  process.exit(1);
}

await rm(target, { recursive: true, force: true });
await mkdir(resolve(target, 'i18n'), { recursive: true });

for (const f of [...FILES, ...packs.map((p) => `i18n/${p}`)]) {
  await cp(resolve(widgetDist, f), resolve(target, f));
}

console.log(
  `[copy-widget] ${FILES.length} files and ${packs.length} locale packs copied → public/accessibility-widget/`,
);
