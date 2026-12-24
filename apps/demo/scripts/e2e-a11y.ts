/**
 * axe-core check of the BUILT demo site (DOC-07). Run after `pnpm build`:
 * `pnpm e2e:demo` (root) or `pnpm --filter @bauer-group/accessibility-widget-demo e2e:a11y`.
 *
 * Serves apps/demo/dist on a local node:http server and opens every page in
 * headless Chromium, in both page languages (en, de) and both colour schemes.
 * Fails on:
 *   - any axe violation of the WCAG 2.0–2.2 A/AA and EN 301 549 rules,
 *   - two pages sharing a <title> (WCAG 2.4.2),
 *   - a page linking to /test/.
 * /test/ holds the scanner target with its deliberate violations: it is not
 * checked for conformance, only that axe still flags it (which proves the
 * check really runs) and that it keeps its noindex.
 *
 * The widget's FAB lives in an open shadow root (PLAT-04), which axe audits
 * with the page; one run on the FAB alone proves that it reaches in.
 */
import { createServer, type Server } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import type { AxeResults } from 'axe-core';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '..', 'dist');
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/** Same rule set as the widget's browser tests (packages/widget/test/browser/helpers.ts). */
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'EN-301-549'];
const LANGS = ['en', 'de'] as const;
const SCHEMES = ['light', 'dark'] as const;
const SCANNER = '/test/scanner-target.html';
/** Violations the scanner target must keep (a subset of its four barriers). */
const SCANNER_EXPECTED = ['image-alt', 'color-contrast'];

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

async function htmlPages(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true });
  return entries
    .filter((f) => f.endsWith('.html'))
    .map((f) => '/' + f.split(sep).join('/'))
    .sort();
}

function staticServer(): Server {
  return createServer(async (req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]!);
    const file = resolve(dist, '.' + (path.endsWith('/') ? path + 'index.html' : path));
    const type = TYPES[extname(file)];
    if (relative(dist, file).startsWith('..') || !type) {
      res.writeHead(404).end();
      return;
    }
    try {
      res.writeHead(200, { 'Content-Type': type }).end(await readFile(file));
    } catch {
      res.writeHead(404).end();
    }
  });
}

function listen(server: Server): Promise<string> {
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') return fail(new Error('no port'));
      done(`http://127.0.0.1:${addr.port}`);
    });
  });
}

/** Open `url` in a fresh context with the page language and colour scheme set. */
async function open(
  browser: Browser,
  url: string,
  lang: (typeof LANGS)[number],
  colorScheme: (typeof SCHEMES)[number],
): Promise<Page> {
  const context = await browser.newContext({ colorScheme, locale: 'en-US' });
  await context.addInitScript((l) => localStorage.setItem('aw-page-lang', l), lang);
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load' });
  // The page language is applied and the widget's FAB is in place.
  await page.waitForSelector('html:not(.i18n-cloak)');
  await page.waitForSelector('[data-aw-fab]');
  // Audit settled styles: finite animations and transitions run to their end.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  return page;
}

async function axe(page: Page): Promise<AxeResults> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(
    (tags) =>
      (window as unknown as { axe: typeof import('axe-core') }).axe.run(document, {
        runOnly: { type: 'tag', values: tags },
        resultTypes: ['violations'],
      }),
    AXE_TAGS,
  );
}

async function main(): Promise<void> {
  const pages = await htmlPages(dist).catch(() => [] as string[]);
  if (!pages.includes('/index.html')) {
    throw new Error(`no built demo in ${dist} — run \`pnpm build\` first`);
  }
  if (!pages.includes(SCANNER)) throw new Error(`${SCANNER} missing from the build`);
  const checked = pages.filter((p) => !p.startsWith('/test/'));

  const server = staticServer();
  const origin = await listen(server);
  const browser = await chromium.launch();
  const failures: string[] = [];
  try {
    for (const lang of LANGS) {
      const titles = new Map<string, string>();
      for (const scheme of SCHEMES) {
        for (const path of checked) {
          const page = await open(browser, origin + path, lang, scheme);
          const result = await axe(page);
          for (const v of result.violations) {
            for (const n of v.nodes) {
              // axe's first reason, e.g. the measured contrast ratio.
              const why = n.failureSummary?.split('\n')[1]?.trim() ?? v.help;
              failures.push(`${path} [${lang}, ${scheme}] ${v.id} ${n.target.join(' ')}: ${why}`);
            }
          }
          if (await page.locator('a[href*="/test/"]').count()) {
            failures.push(`${path} [${lang}] links to /test/`);
          }
          const title = await page.title();
          const twin = titles.get(title);
          if (twin && twin !== path)
            failures.push(`${path} [${lang}] shares its title with ${twin}`);
          titles.set(title, path);
          console.log(
            `${result.violations.length ? 'FAIL' : 'ok  '} ${path} [${lang}, ${scheme}] "${title}"`,
          );
          await page.context().close();
        }
      }
    }

    // axe reaches into the widget's shadow root: the FAB passes button-name.
    const home = await open(browser, origin + '/index.html', 'en', 'light');
    await home.addScriptTag({ path: axePath });
    const fab = await home.evaluate(() =>
      (window as unknown as { axe: typeof import('axe-core') }).axe.run(
        { include: [{ fromShadowDom: ['accessibility-widget-root', '[data-aw-fab]'] }] },
        { runOnly: { type: 'rule', values: ['button-name'] } },
      ),
    );
    if (fab.passes.length !== 1 || fab.violations.length) {
      failures.push(`axe did not audit the FAB in the widget's shadow root`);
    }
    await home.context().close();

    // The scanner target: still flagged, still out of search engines.
    const page = await open(browser, origin + SCANNER, 'en', 'light');
    const found = new Set((await axe(page)).violations.map((v) => v.id));
    for (const id of SCANNER_EXPECTED) {
      if (!found.has(id)) failures.push(`${SCANNER} no longer has the "${id}" violation`);
    }
    const robots = await page.getAttribute('meta[name="robots"]', 'content');
    if (!robots?.includes('noindex')) failures.push(`${SCANNER} lost its noindex`);
    console.log(`ok   ${SCANNER}: flagged ${[...found].join(', ')}; robots "${robots}"`);
    await page.context().close();
  } finally {
    await browser.close();
    server.close();
  }

  if (failures.length) {
    console.error(`\n${failures.length} problem(s):\n${failures.join('\n')}`);
    process.exit(1);
  }
  console.log(
    `\naxe: ${checked.length} demo pages clean in ${LANGS.length} languages × 2 schemes.`,
  );
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
