/**
 * Cross-origin CDN end-to-end check of the BUILT widget (`pnpm build` first;
 * this script builds nothing). Run: `pnpm --filter @bauer-group/accessibility-widget e2e:cdn`.
 *
 * Two local node:http servers on different ports, i.e. different origins:
 *   CDN   serves dist/ under /accessibility-widget/v1/ and /<version>/ with
 *         `Access-Control-Allow-Origin: *`, like the R2 bucket does
 *   host  serves one page per scenario containing ONLY the documented
 *         loader tag (README "1-Line integration")
 * Headless Chromium opens each page, clicks the FAB and expects the panel
 * with widget.css applied, the core + CSS from the expected directory, and
 * no HTTP error, failed request, console error, page error or
 * `accessibility-widget:error` event.
 *
 * The official CDN origin is routed to the local CDN server, so the loader's
 * v<major>/ → <version>/ mapping and the baked SRI pins run for real; a
 * tampered core on that origin must be blocked. (Playwright's route
 * fulfilment answers CORS by itself, so CORS is proven by the `versioned`
 * scenario, whose SRI-pinned loader needs the CDN's CORS header.)
 *
 * Add a scenario by appending to `scenarios` (e.g. response headers for a
 * strict CSP page).
 */
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '..', 'dist');

/** Must equal CDN_ORIGIN in scripts/build.ts (checked against the loader below). */
const OFFICIAL_CDN = 'https://widgets.professional-hosting.com';
const PREFIX = '/accessibility-widget';
const LOADER = 'accessibility-widget-loader.min.js';
const CORE = 'accessibility-widget-core.min.js';
const CSS = 'accessibility-widget.min.css';

const TYPES: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

interface Scenario {
  name: string;
  /** `src` of the loader tag on the host page. */
  loaderUrl: string;
  /** Extra attributes of the loader tag (e.g. the documented SRI pin). */
  loaderAttrs?: string;
  /** Response headers of the host page (e.g. a Content-Security-Policy). */
  headers?: Record<string, string>;
  /** Directory the core and CSS must be loaded from. */
  assetDir: string;
  /** Whether the loader pins the core and CSS with its baked SRI. */
  pinned: boolean;
  /** Serve a modified core: the panel must NOT open (SRI blocks it). */
  tamperCore?: boolean;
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

/** CDN stand-in: dist/ files under <PREFIX>/<root>/, CORS open like R2. */
function cdnServer(version: string): Server {
  const roots = new Set(['v1', version]);
  return createServer(async (req, res) => {
    const m = /^\/accessibility-widget\/([^/]+)\/([\w.-]+)$/.exec(req.url ?? '');
    const type = m && TYPES[extname(m[2]!)];
    if (!m || !roots.has(m[1]!) || !type) {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(resolve(dist, m[2]!));
      res.writeHead(200, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
}

/** Host page per scenario: nothing but the documented loader tag. */
function hostServer(scenarios: Scenario[]): Server {
  return createServer((req, res) => {
    const name = /^\/([\w-]+)\.html$/.exec(req.url ?? '')?.[1];
    const s = scenarios.find((x) => x.name === name);
    if (!s) {
      // Browsers probe /favicon.ico on their own; not a widget request.
      res.writeHead(req.url === '/favicon.ico' ? 204 : 404).end();
      return;
    }
    const tag = `<script src="${s.loaderUrl}"${s.loaderAttrs ?? ''} defer></script>`;
    res
      .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...s.headers })
      .end(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${s.name}</title>` +
          `</head><body><main><h1>Host page</h1><p>Content.</p></main>${tag}</body></html>`,
      );
  });
}

async function run(browser: Browser, s: Scenario, hostOrigin: string, cdnOrigin: string) {
  const problems: string[] = [];
  const context = await browser.newContext({ locale: 'en-US' });
  // The official origin resolves to the local CDN server: the loader maps
  // v<major>/ to <version>/ and checks its baked SRI against these bytes.
  await context.route(`${OFFICIAL_CDN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    const response = await route.fetch({ url: cdnOrigin + pathname });
    let body = await response.body();
    if (s.tamperCore && pathname.endsWith(`/${CORE}`))
      body = Buffer.concat([body, Buffer.from(';')]);
    await route.fulfill({ response, body });
  });
  await context.addInitScript(() => {
    const w = window as unknown as { __awErrors: unknown[] };
    w.__awErrors = [];
    document.addEventListener('accessibility-widget:error', (e) =>
      w.__awErrors.push((e as CustomEvent).detail),
    );
  });

  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const loaded = new Set<string>();
  const consoleErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('requestfailed', (r) => {
    if (!s.tamperCore) problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`);
    else loaded.add(r.url());
  });

  try {
    await page.goto(`${hostOrigin}/${s.name}.html`);
    const fab = page.locator('[data-aw-fab]');
    await fab.click();
    const errors = () =>
      page.evaluate(() => (window as unknown as { __awErrors: unknown[] }).__awErrors);

    if (s.tamperCore) {
      await page.waitForFunction(
        () => (window as unknown as { __awErrors: unknown[] }).__awErrors.length > 0,
      );
      const detail = (await errors())[0] as { phase?: string } | undefined;
      if (detail?.phase !== 'core-load')
        problems.push(`expected a core-load error, got ${JSON.stringify(detail)}`);
      if (await page.locator('#aw-panel').count()) problems.push('tampered core opened the panel');
      if ((await fab.getAttribute('aria-busy')) !== null) problems.push('FAB stuck in aria-busy');
      // Blocked by the digest check, not by some other load failure.
      if (!consoleErrors.some((t) => /integrity/i.test(t)))
        problems.push(`no SRI error logged: ${JSON.stringify(consoleErrors)}`);
    } else {
      const panel = page.locator('#aw-panel');
      await panel.waitFor({ state: 'visible', timeout: 10_000 });
      await page.waitForFunction(
        () => getComputedStyle(document.getElementById('aw-panel')!).position === 'fixed',
      );
      for (const file of [CORE, CSS]) {
        if (!loaded.has(s.assetDir + file)) problems.push(`${file} not loaded from ${s.assetDir}`);
      }
      const pins = await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>(
            'script[src*="accessibility-widget-core"], link[data-aw-css]',
          ),
        ].map((el) => el.integrity),
      );
      if (pins.length !== 2 || pins.some((p) => Boolean(p) !== s.pinned)) {
        problems.push(
          `expected SRI ${s.pinned ? 'on' : 'off'} for core + CSS, got ${JSON.stringify(pins)}`,
        );
      }
      const widgetErrors = await errors();
      if (widgetErrors.length)
        problems.push(`widget error events: ${JSON.stringify(widgetErrors)}`);
      problems.push(...consoleErrors.map((t) => `console error: ${t}`));
    }
  } catch (err) {
    problems.push(err instanceof Error ? err.message.split('\n')[0]! : String(err));
  } finally {
    await context.close();
  }
  return problems;
}

async function main(): Promise<void> {
  if (!existsSync(resolve(dist, LOADER))) {
    throw new Error('dist/ is missing — run `pnpm build` first.');
  }
  const { version, files: integrity } = JSON.parse(
    await readFile(resolve(dist, 'integrity.json'), 'utf8'),
  ) as { version: string; files: Record<string, string> };
  if (!(await readFile(resolve(dist, LOADER), 'utf8')).includes(OFFICIAL_CDN)) {
    throw new Error(`the built loader does not carry ${OFFICIAL_CDN} — update OFFICIAL_CDN`);
  }

  const cdn = cdnServer(version);
  const cdnOrigin = await listen(cdn);
  const scenarios: Scenario[] = [
    {
      name: 'floating',
      loaderUrl: `${cdnOrigin}${PREFIX}/v1/${LOADER}`,
      assetDir: `${cdnOrigin}${PREFIX}/v1/`,
      pinned: false,
    },
    {
      // The documented production snippet: immutable version, SRI-pinned loader.
      name: 'versioned',
      loaderUrl: `${cdnOrigin}${PREFIX}/${version}/${LOADER}`,
      loaderAttrs: ` integrity="${integrity[LOADER]}" crossorigin="anonymous"`,
      assetDir: `${cdnOrigin}${PREFIX}/${version}/`,
      pinned: false,
    },
    {
      name: 'official-floating',
      loaderUrl: `${OFFICIAL_CDN}${PREFIX}/v1/${LOADER}`,
      assetDir: `${OFFICIAL_CDN}${PREFIX}/${version}/`,
      pinned: true,
    },
    {
      name: 'official-tampered-core',
      loaderUrl: `${OFFICIAL_CDN}${PREFIX}/v1/${LOADER}`,
      assetDir: `${OFFICIAL_CDN}${PREFIX}/${version}/`,
      pinned: true,
      tamperCore: true,
    },
  ];
  const host = hostServer(scenarios);
  const hostOrigin = await listen(host);
  const t0 = Date.now();
  const browser = await chromium.launch();
  console.log(`chromium ${browser.version()} launched in ${Date.now() - t0} ms`);

  let failed = 0;
  try {
    for (const s of scenarios) {
      const started = Date.now();
      const problems = await run(browser, s, hostOrigin, cdnOrigin);
      const ms = String(Date.now() - started).padStart(5);
      console.log(`[${problems.length ? 'FAIL' : 'OK '}] ${ms} ms  ${s.name}  ${s.loaderUrl}`);
      for (const p of problems) console.log(`       - ${p}`);
      if (problems.length) failed += 1;
    }
  } finally {
    await browser.close();
    for (const server of [cdn, host]) {
      server.close();
      server.closeAllConnections();
    }
  }
  if (failed) {
    console.error(`\n${failed} of ${scenarios.length} CDN scenarios failed.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
