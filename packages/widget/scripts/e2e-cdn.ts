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
 * The csp-* scenarios serve the host page with a strict Content Security
 * Policy and Trusted Types enforcement (SEC-02): no CSP violation may be
 * reported, the FAB must be styled, the panel must open and a feature must
 * apply its host effect. They cover a nonce + CDN allowlist, 'strict-dynamic'
 * with nonces only, the <style> fallback allowed by the hash published in
 * integrity.json (constructable stylesheets removed), and a page whose
 * trusted-types directive refuses the widget's policy but whose default
 * policy accepts the core URL.
 *
 * The *-css scenarios serve the stylesheet late, as a cold CDN edge cache
 * can: the panel must open styled when it arrives within 3 s, and open
 * anyway (unstyled) when it hangs longer.
 *
 * Scenarios with a `locale` open the panel in a language from a locale pack
 * (ARCH-09): the core must fetch i18n/<code>.json from its own directory,
 * cross-origin and checked against the digest baked into the core, under
 * the documented CSP recipes too.
 *
 * The prepaint-* scenarios add the prepaint script (ARCH-03) to <head> for a
 * returning visitor: an inline script after it must see the stored settings
 * applied, before the body is parsed, and the loader must add only the FAB
 * rules. One pins both tags with the SRI from integrity.json, one runs
 * under the nonce-only CSP.
 *
 * The esm-* scenarios have no loader tag: a module script imports init()
 * from the ESM entry (dist/esm.js, served by the host) and calls it
 * (DOC-10). Its default loader URL is this version on the official CDN,
 * pinned with the digest baked into dist/esm.js, which must match the
 * loader; with a nonce, the loader it adds must pass the nonce on.
 *
 * Add a scenario by appending to `scenarios`.
 */
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '..', 'dist');

/** Must equal CDN_ORIGIN in scripts/build.ts (checked against the loader below). */
const OFFICIAL_CDN = 'https://widgets.professional-hosting.com';
const PREFIX = '/accessibility-widget';
const LOADER = 'accessibility-widget-loader.min.js';
const CORE = 'accessibility-widget-core.min.js';
const CSS = 'accessibility-widget.min.css';
const PREPAINT = 'accessibility-widget-prepaint.min.js';
const ESM = 'esm.js';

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
  /** `src` of a prepaint tag in <head>; the visitor then has stored settings. */
  prepaintUrl?: string;
  /** Extra attributes of the prepaint tag. */
  prepaintAttrs?: string;
  /** Response headers of the host page (e.g. a Content-Security-Policy). */
  headers?: Record<string, string>;
  /** Directory the core and CSS must be loaded from. */
  assetDir: string;
  /** Whether the loader pins the core and CSS with its baked SRI. */
  pinned: boolean;
  /** Serve a modified core: the panel must NOT open (SRI blocks it). */
  tamperCore?: boolean;
  /** CSP nonce: on the loader tag and the page's inline scripts. */
  nonce?: string;
  /** `window.AccessibilityWidgetConfig`, set by an inline script. */
  config?: Record<string, unknown>;
  /** Extra inline script in <head> (e.g. a Trusted Types default policy). */
  headScript?: string;
  /** Remove constructable stylesheets, as in pre-2023 engines: <style> fallback. */
  legacyStyles?: boolean;
  /** Check FAB styling, FAB inset and a feature's host effect (CSP scenarios). */
  styling?: { fabColor: string; fabInset: string };
  /** Expected `accessibility-widget:error` phases (and their CSP reports). */
  expectErrors?: string[];
  /**
   * The stylesheet's delay in ms; the loader must come from the CDN root
   * `css-delay-<ms>/`, which serves it that late.
   */
  cssDelay?: number;
  /** Panel language from a locale pack (config.locale), loaded from assetDir/i18n/. */
  locale?: string;
  /**
   * No loader tag: init(config, options) from dist/esm.js, the config being
   * `config` and `locale`. The loader tag it adds must have `loaderUrl` as
   * its src and `pin` as its integrity ('' for none).
   */
  esm?: { options?: Record<string, string>; pin: string };
}

const NONCE = 'e2eN0nce';
/** The returning visitor of the prepaint-* scenarios, as the core stores it. */
const STORED = { features: { grayscale: true }, oversized: false };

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

/**
 * CDN stand-in: dist/ files under <PREFIX>/<root>/, CORS open like R2. The
 * root `css-delay-<ms>/` serves the stylesheet <ms> late.
 */
function cdnServer(version: string): Server {
  const roots = new Set(['v1', version]);
  return createServer(async (req, res) => {
    const m = /^\/accessibility-widget\/([^/]+)\/((?:i18n\/)?[\w.-]+)$/.exec(req.url ?? '');
    const type = m && TYPES[extname(m[2]!)];
    const delay = m && /^css-delay-(\d+)$/.exec(m[1]!)?.[1];
    if (!m || !(roots.has(m[1]!) || delay) || !type) {
      res.writeHead(404).end();
      return;
    }
    if (delay && m[2] === CSS) await new Promise((done) => setTimeout(done, Number(delay)));
    try {
      const body = await readFile(resolve(dist, m[2]!));
      res.writeHead(200, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
}

/**
 * Host page per scenario: nothing but the documented loader tag (or, for
 * esm-* scenarios, the module script calling init()); also /esm.js.
 */
function hostServer(scenarios: Scenario[]): Server {
  return createServer(async (req, res) => {
    if (req.url === `/${ESM}`) {
      try {
        const body = await readFile(resolve(dist, ESM));
        res.writeHead(200, { 'Content-Type': TYPES['.js']! }).end(body);
      } catch {
        res.writeHead(404).end();
      }
      return;
    }
    const name = /^\/([\w-]+)\.html$/.exec(req.url ?? '')?.[1];
    const s = scenarios.find((x) => x.name === name);
    if (!s) {
      // Browsers probe /favicon.ico on their own; not a widget request.
      res.writeHead(req.url === '/favicon.ico' ? 204 : 404).end();
      return;
    }
    const nonce = s.nonce ? ` nonce="${s.nonce}"` : '';
    const inline = (js: string | undefined) => (js ? `<script${nonce}>${js}</script>` : '');
    const config = s.config || s.locale ? { ...s.config, locale: s.locale } : undefined;
    const tag = s.esm
      ? `<script type="module"${nonce}>import{init}from'/${ESM}';` +
        `init(${JSON.stringify(config || {})},${JSON.stringify(s.esm.options ?? {})})</script>`
      : `<script src="${s.loaderUrl}"${s.loaderAttrs ?? ''}${nonce} defer></script>`;
    // What <html> carries at the end of <head>, before the body is parsed.
    const prepaint =
      s.prepaintUrl &&
      `<script src="${s.prepaintUrl}"${s.prepaintAttrs ?? ''}${nonce}></script>` +
        inline(
          'window.__awHead=[getComputedStyle(document.documentElement).filter,' +
            'document.documentElement.getAttribute("data-aw-grayscale")]',
        );
    res
      .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...s.headers })
      .end(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${s.name}</title>` +
          inline(
            config && !s.esm ? `window.AccessibilityWidgetConfig=${JSON.stringify(config)}` : '',
          ) +
          inline(s.headScript) +
          (prepaint || '') +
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
  if (s.prepaintUrl) {
    await context.addInitScript(
      ({ origin, stored }) => {
        if (location.origin === origin) localStorage.setItem('accessibility-widget', stored);
      },
      { origin: hostOrigin, stored: JSON.stringify(STORED) },
    );
  }
  await context.addInitScript((legacyStyles) => {
    const w = window as unknown as {
      __awErrors: unknown[];
      __csp: string[];
      __awPanelFirst?: string;
    };
    w.__awErrors = [];
    w.__csp = [];
    // The panel's box sizing when it is added, before it is painted:
    // 'border-box' once widget.css applies, 'content-box' while it is
    // unstyled (not its position: the browser's popover style fixes it).
    new MutationObserver((_, observer) => {
      const panel = document.getElementById('aw-panel');
      if (!panel) return;
      w.__awPanelFirst = getComputedStyle(panel).boxSizing;
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
    document.addEventListener('accessibility-widget:error', (e) =>
      w.__awErrors.push((e as CustomEvent).detail),
    );
    document.addEventListener('securitypolicyviolation', (e) =>
      w.__csp.push(`${e.effectiveDirective} ${e.blockedURI} ${e.sample}`.trim()),
    );
    if (legacyStyles) Reflect.deleteProperty(Document.prototype, 'adoptedStyleSheets');
  }, Boolean(s.legacyStyles));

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
        () => getComputedStyle(document.getElementById('aw-panel')!).boxSizing === 'border-box',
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
      if (s.locale) {
        await page.waitForFunction(
          (locale) => document.getElementById('aw-panel')!.lang === locale,
          s.locale,
        );
        const pack = `${s.assetDir}i18n/${s.locale}.json`;
        if (!loaded.has(pack)) problems.push(`locale pack not loaded from ${pack}`);
      }
      if (s.esm) {
        const tag = await page.evaluate(() => {
          const t = document.querySelector<HTMLScriptElement>('script[data-aw-loader]');
          return t && [t.src, t.integrity];
        });
        if (!tag || tag[0] !== s.loaderUrl || tag[1] !== s.esm.pin)
          problems.push(`init() loader tag ${JSON.stringify(tag)}, expected ${s.loaderUrl}`);
      }
      if (s.styling) problems.push(...(await checkStyling(page, s)));
      if (s.prepaintUrl) problems.push(...(await checkPrepaint(page, s, loaded)));
      if (s.cssDelay) {
        const first = await page.evaluate(
          () => (window as unknown as { __awPanelFirst?: string }).__awPanelFirst,
        );
        // Within 3 s the panel waits for its stylesheet, past 3 s it opens.
        const want = s.cssDelay < 3000 ? 'border-box' : 'content-box';
        if (first !== want)
          problems.push(`panel box sizing when added: ${first}, expected ${want}`);
      }
      const phases = ((await errors()) as { phase: string }[]).map((d) => d.phase);
      const expected = s.expectErrors ?? [];
      if (JSON.stringify(phases) !== JSON.stringify(expected))
        problems.push(`widget error events: ${JSON.stringify(phases)}, expected ${expected}`);
      // A refused Trusted Types policy is reported (and logged) by the browser.
      const unexpected = (t: string) =>
        !(expected.includes('trusted-types') && /trusted.?types?/i.test(t));
      const violations = await page.evaluate(
        () => (window as unknown as { __csp: string[] }).__csp,
      );
      problems.push(...violations.filter(unexpected).map((v) => `CSP violation: ${v}`));
      problems.push(...consoleErrors.filter(unexpected).map((t) => `console error: ${t}`));
    }
  } catch (err) {
    problems.push(err instanceof Error ? err.message.split('\n')[0]! : String(err));
    // Context for the failure, e.g. the CSP violations Chromium logs.
    problems.push(...consoleErrors.map((t) => `console error: ${t}`));
  } finally {
    await context.close();
  }
  return problems;
}

/**
 * CSP scenarios: the critical CSS styles and places the FAB (configured
 * colour and inset via CSSOM custom properties), and a feature toggled in the
 * panel applies its host effect, a rule of that same critical CSS.
 */
async function checkStyling(page: Page, s: Scenario): Promise<string[]> {
  const problems: string[] = [];
  const fab = await page.evaluate(() => {
    const cs = getComputedStyle(document.querySelector('[data-aw-fab]')!);
    return {
      color: cs.backgroundColor,
      position: cs.position,
      inset: cs.right,
      fallback: Boolean(document.getElementById('aw-critical-css')),
    };
  });
  const want = { ...s.styling!, fallback: Boolean(s.legacyStyles) };
  if (
    fab.color !== want.fabColor ||
    fab.position !== 'fixed' ||
    fab.inset !== want.fabInset ||
    fab.fallback !== want.fallback
  ) {
    problems.push(`FAB styling ${JSON.stringify(fab)}, expected ${JSON.stringify(want)}`);
  }
  await page.locator('#aw-panel [data-feature="grayscale"]').click();
  try {
    await page.waitForFunction(
      () => getComputedStyle(document.documentElement).filter.includes('grayscale(1)'),
      undefined,
      { timeout: 5_000 },
    );
  } catch {
    problems.push('grayscale feature did not apply its host effect');
  }
  return problems;
}

/**
 * prepaint-* scenarios: the stored settings were on <html> at the end of
 * <head>, and the loader of the same build added only the FAB rules.
 */
async function checkPrepaint(page: Page, s: Scenario, loaded: Set<string>): Promise<string[]> {
  const problems: string[] = [];
  if (!loaded.has(s.prepaintUrl!)) problems.push(`${PREPAINT} not loaded from ${s.prepaintUrl}`);
  const seen = await page.evaluate(() => ({
    head: (window as unknown as { __awHead?: [string, string | null] }).__awHead,
    sheets: document.adoptedStyleSheets.length,
    fab: getComputedStyle(document.querySelector('[data-aw-fab]')!).position,
  }));
  if (!seen.head || !seen.head[0].includes('grayscale(1)') || seen.head[1] !== '1')
    problems.push(`stored settings not applied in <head>: ${JSON.stringify(seen.head)}`);
  if (seen.sheets !== 2 || seen.fab !== 'fixed')
    problems.push(
      `expected the prepaint + FAB sheets and a styled FAB, got ${JSON.stringify(seen)}`,
    );
  return problems;
}

async function main(): Promise<void> {
  if (!existsSync(resolve(dist, LOADER))) {
    throw new Error('dist/ is missing — run `pnpm build` first.');
  }
  const {
    version,
    files: integrity,
    criticalCssHash,
  } = JSON.parse(await readFile(resolve(dist, 'integrity.json'), 'utf8')) as {
    version: string;
    files: Record<string, string>;
    criticalCssHash: string;
  };
  if (!integrity[PREPAINT]) throw new Error(`integrity.json lacks ${PREPAINT}`);
  if (!existsSync(resolve(dist, ESM))) throw new Error(`dist/${ESM} is missing`);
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
      locale: 'ar',
    },
    {
      name: 'official-floating',
      loaderUrl: `${OFFICIAL_CDN}${PREFIX}/v1/${LOADER}`,
      assetDir: `${OFFICIAL_CDN}${PREFIX}/${version}/`,
      pinned: true,
      locale: 'fr',
    },
    {
      name: 'official-tampered-core',
      loaderUrl: `${OFFICIAL_CDN}${PREFIX}/v1/${LOADER}`,
      assetDir: `${OFFICIAL_CDN}${PREFIX}/${version}/`,
      pinned: true,
      tamperCore: true,
    },
    {
      // docs/csp.md "CDN embed with a nonce".
      name: 'csp-nonce',
      loaderUrl: `${cdnOrigin}${PREFIX}/v1/${LOADER}`,
      assetDir: `${cdnOrigin}${PREFIX}/v1/`,
      pinned: false,
      nonce: NONCE,
      config: { primaryColor: 'rgb(200, 0, 0)', offset: { x: 40, y: 40 } },
      headers: {
        'Content-Security-Policy':
          `default-src 'self'; script-src 'nonce-${NONCE}' ${cdnOrigin}; ` +
          `style-src 'self' ${cdnOrigin} 'nonce-${NONCE}'; connect-src 'self' ${cdnOrigin}; ` +
          `require-trusted-types-for 'script'; trusted-types accessibility-widget`,
      },
      styling: { fabColor: 'rgb(200, 0, 0)', fabInset: '40px' },
      locale: 'ja',
    },
    {
      // Nonces only: core and stylesheet are trusted via the loader's nonce.
      name: 'csp-strict-dynamic',
      loaderUrl: `${cdnOrigin}${PREFIX}/v1/${LOADER}`,
      assetDir: `${cdnOrigin}${PREFIX}/v1/`,
      pinned: false,
      nonce: NONCE,
      headers: {
        'Content-Security-Policy':
          `default-src 'none'; script-src 'nonce-${NONCE}' 'strict-dynamic'; ` +
          `style-src 'nonce-${NONCE}'; connect-src ${cdnOrigin}; base-uri 'none'; ` +
          `require-trusted-types-for 'script'; trusted-types accessibility-widget`,
      },
      styling: { fabColor: 'rgb(0, 88, 163)', fabInset: '20px' },
      locale: 'he',
    },
    {
      // Without a nonce and constructable stylesheets: the <style> fallback,
      // allowed by the hash published in integrity.json.
      name: 'csp-hash-legacy-styles',
      loaderUrl: `${cdnOrigin}${PREFIX}/v1/${LOADER}`,
      assetDir: `${cdnOrigin}${PREFIX}/v1/`,
      pinned: false,
      legacyStyles: true,
      headers: {
        'Content-Security-Policy':
          `default-src 'self'; script-src ${cdnOrigin}; ` +
          `style-src ${cdnOrigin} '${criticalCssHash}'; ` +
          `require-trusted-types-for 'script'; trusted-types accessibility-widget`,
      },
      styling: { fabColor: 'rgb(0, 88, 163)', fabInset: '20px' },
    },
    {
      // The site's trusted-types directive lacks "accessibility-widget": the
      // widget reports it and assigns the plain URL, which the site's default
      // policy accepts.
      name: 'csp-tt-default-policy',
      loaderUrl: `${cdnOrigin}${PREFIX}/v1/${LOADER}`,
      assetDir: `${cdnOrigin}${PREFIX}/v1/`,
      pinned: false,
      nonce: NONCE,
      headScript:
        `trustedTypes.createPolicy('default',{createScriptURL:` +
        `(u)=>u.startsWith('${cdnOrigin}/')?u:null})`,
      headers: {
        'Content-Security-Policy':
          `default-src 'self'; script-src 'nonce-${NONCE}' ${cdnOrigin}; ` +
          `style-src 'self' ${cdnOrigin} 'nonce-${NONCE}'; ` +
          `require-trusted-types-for 'script'; trusted-types default`,
      },
      styling: { fabColor: 'rgb(0, 88, 163)', fabInset: '20px' },
      expectErrors: ['trusted-types'],
    },
    {
      // The core arrives first: the panel waits until widget.css applies.
      name: 'slow-css',
      loaderUrl: `${cdnOrigin}${PREFIX}/css-delay-1500/${LOADER}`,
      assetDir: `${cdnOrigin}${PREFIX}/css-delay-1500/`,
      pinned: false,
      cssDelay: 1500,
    },
    {
      // A stylesheet that takes longer than 3 s does not keep the panel closed.
      name: 'hanging-css',
      loaderUrl: `${cdnOrigin}${PREFIX}/css-delay-5000/${LOADER}`,
      assetDir: `${cdnOrigin}${PREFIX}/css-delay-5000/`,
      pinned: false,
      cssDelay: 5000,
    },
    {
      // docs/usage.md: both tags of one immutable version, SRI-pinned.
      name: 'prepaint-versioned',
      loaderUrl: `${cdnOrigin}${PREFIX}/${version}/${LOADER}`,
      loaderAttrs: ` integrity="${integrity[LOADER]}" crossorigin="anonymous"`,
      prepaintUrl: `${cdnOrigin}${PREFIX}/${version}/${PREPAINT}`,
      prepaintAttrs: ` integrity="${integrity[PREPAINT]}" crossorigin="anonymous"`,
      assetDir: `${cdnOrigin}${PREFIX}/${version}/`,
      pinned: false,
    },
    {
      // A nonce on the tag is all it needs: it adds no element and no URL.
      name: 'prepaint-csp-strict-dynamic',
      loaderUrl: `${cdnOrigin}${PREFIX}/v1/${LOADER}`,
      prepaintUrl: `${cdnOrigin}${PREFIX}/v1/${PREPAINT}`,
      assetDir: `${cdnOrigin}${PREFIX}/v1/`,
      pinned: false,
      nonce: NONCE,
      headers: {
        'Content-Security-Policy':
          `default-src 'none'; script-src 'nonce-${NONCE}' 'strict-dynamic'; ` +
          `style-src 'nonce-${NONCE}'; base-uri 'none'; ` +
          `require-trusted-types-for 'script'; trusted-types accessibility-widget`,
      },
    },
    {
      // init() with its defaults (DOC-10): this version's loader on the
      // official CDN, pinned with the digest dist/esm.js carries; the config
      // given to init() reaches the core (the pack of its language).
      name: 'esm-official',
      loaderUrl: `${OFFICIAL_CDN}${PREFIX}/${version}/${LOADER}`,
      esm: { pin: integrity[LOADER]! },
      assetDir: `${OFFICIAL_CDN}${PREFIX}/${version}/`,
      pinned: true,
      locale: 'fr',
    },
    {
      // init() with its own URL and the page's nonce under 'strict-dynamic':
      // the loader passes the nonce to the stylesheet, which style-src needs.
      // The page enforces Trusted Types: its default policy accepts the
      // loader URL init() assigns as a string (docs/usage.md).
      name: 'esm-csp-strict-dynamic',
      loaderUrl: `${cdnOrigin}${PREFIX}/v1/${LOADER}`,
      esm: { options: { src: `${cdnOrigin}${PREFIX}/v1/${LOADER}`, nonce: NONCE }, pin: '' },
      assetDir: `${cdnOrigin}${PREFIX}/v1/`,
      pinned: false,
      nonce: NONCE,
      headScript:
        `trustedTypes.createPolicy('default',{createScriptURL:` +
        `(u)=>u==='${cdnOrigin}${PREFIX}/v1/${LOADER}'?u:null})`,
      headers: {
        'Content-Security-Policy':
          `default-src 'none'; script-src 'nonce-${NONCE}' 'strict-dynamic'; ` +
          `style-src 'nonce-${NONCE}'; base-uri 'none'; ` +
          `require-trusted-types-for 'script'; trusted-types accessibility-widget default`,
      },
      styling: { fabColor: 'rgb(0, 88, 163)', fabInset: '20px' },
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
