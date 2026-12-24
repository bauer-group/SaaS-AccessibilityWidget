// QA-12: the bundle sizes quoted in README, docs and the demo must stay
// within 15 % of the gzip sizes the build writes to
// packages/widget/dist/size.json. Run after `pnpm build`: pnpm docs:check.
//
// A quoted size is a number with KB next to "loader", "core", "CSS" or
// "prepaint": "Loader ~7 KB", "~34 KB core", "loader-~7%20KB" (badge). 1 KB = 1024 B,
// as in the size budgets (packages/widget/scripts/measure-size.ts).

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SIZES = 'packages/widget/dist/size.json';
const DOCS = [
  'README.md',
  'CONTRIBUTING.md',
  'packages/widget/README.md',
  'packages/widget/package.json',
  'docs/usage.md',
  'apps/demo/index.html',
  'apps/demo/src/i18n/en.ts',
  'apps/demo/src/i18n/de.ts',
];
export const TOLERANCE = 0.15;
const FILES = {
  loader: 'accessibility-widget-loader.min.js',
  core: 'accessibility-widget-core.min.js',
  css: 'accessibility-widget.min.css',
  prepaint: 'accessibility-widget-prepaint.min.js',
};

const NUM = String.raw`(\d+(?:[.,]\d+)?)(?:\s|%20)?KB`;
/** "Loader ~7 KB", "Core: ~34 KB", "loader.ts — IIFE, ~7 KB": keyword, then the number. */
const KEYWORD_FIRST = new RegExp(
  String.raw`\b(loader|core|css|prepaint)[^\n\d]{0,16}?${NUM}`,
  'giu',
);
/** "~7 KB loader", "~34 KB große Core": the number, at most one word, the keyword. */
const NUMBER_FIRST = new RegExp(
  String.raw`${NUM}\s(?:\p{L}+\s)?(loader|core|css|prepaint)\b`,
  'giu',
);

/** Size claims in `text`: { part, kb, line }. */
export function quotedSizes(text) {
  const found = new Map();
  const add = (part, num, index) => {
    const line = text.slice(0, index).split('\n').length;
    found.set(index, { part: part.toLowerCase(), kb: Number(num.replace(',', '.')), line });
  };
  // Number-first wins: in "~7 KB loader, ~34 KB core" the 34 is the core's,
  // not a number after "loader".
  for (const m of text.matchAll(NUMBER_FIRST)) add(m[2], m[1], m.index);
  for (const m of text.matchAll(KEYWORD_FIRST)) {
    const at = m.index + m[0].lastIndexOf(m[2]);
    if (!found.has(at)) add(m[1], m[2], at);
  }
  return [...found.values()];
}

/**
 * Claims more than TOLERANCE off the built gzip size, as messages; also a
 * claim about a file the build no longer writes (the CSS, in the core
 * since 2.0, PLAT-04).
 */
export function deviations(claims, sizes) {
  return claims.flatMap(({ part, kb, line }) => {
    const built = sizes.files[FILES[part]];
    if (!built) return [`line ${line}: ${part} ~${kb} KB, but the build has no ${FILES[part]}`];
    const actual = built.gzip / 1024;
    const off = Math.abs(kb - actual) / actual;
    return off > TOLERANCE
      ? [
          `line ${line}: ${part} ~${kb} KB, built ${actual.toFixed(1)} KB gzip (${Math.round(off * 100)} % off)`,
        ]
      : [];
  });
}

async function main() {
  let sizes;
  try {
    sizes = JSON.parse(await readFile(resolve(root, SIZES), 'utf8'));
  } catch {
    throw new Error(`${SIZES} missing — run \`pnpm build\` first`);
  }
  let failed = false;
  let count = 0;
  for (const doc of DOCS) {
    const claims = quotedSizes(await readFile(resolve(root, doc), 'utf8'));
    count += claims.length;
    for (const msg of deviations(claims, sizes)) {
      failed = true;
      console.error(`${doc} ${msg}`);
    }
  }
  if (failed) {
    console.error(`\nUpdate the quoted sizes to the values in ${SIZES} (±${TOLERANCE * 100} %).`);
    process.exit(1);
  }
  console.log(`sizes: ${count} quoted sizes within ${TOLERANCE * 100} % of ${SIZES}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
