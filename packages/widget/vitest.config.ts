import { defineConfig } from 'vitest/config';
import type { BrowserCommand } from 'vitest/node';
import { playwright } from '@vitest/browser-playwright';

/**
 * Browser command `emulateMedia`: Playwright media emulation for the test
 * page (dark mode, forced colours, print, reduced motion), which the Vitest
 * browser API lacks. Each test file runs in its own Playwright page; reset
 * with `null` values.
 */
const emulateMedia: BrowserCommand<
  [
    options: {
      colorScheme?: 'light' | 'dark' | null;
      forcedColors?: 'active' | 'none' | null;
      media?: 'print' | 'screen' | null;
      reducedMotion?: 'reduce' | 'no-preference' | null;
    },
  ]
> = async (ctx, options) => {
  await ctx.page.emulateMedia(options);
};

/**
 * Browser command `routePacks`: Playwright routing of the locale packs
 * (`/i18n/*.json`, ARCH-09) for the whole test page, host frames included.
 * `tamper` serves each pack with one byte changed, so the SRI check the
 * core asks for must reject it; `offline` fails the request; `slow` serves
 * it after 1 s; `null` ends the routing.
 */
const PACKS = '**/i18n/*.json';
const routePacks: BrowserCommand<[mode: 'tamper' | 'offline' | 'slow' | null]> = async (
  ctx,
  mode,
) => {
  await ctx.page.unroute(PACKS);
  if (mode === 'offline') await ctx.page.route(PACKS, (route) => route.abort());
  if (mode === 'slow') {
    await ctx.page.route(PACKS, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      // The test may have ended (and its frame gone) meanwhile.
      await route.continue().catch((err: unknown) => console.warn('routePacks slow:', err));
    });
  }
  if (mode === 'tamper') {
    await ctx.page.route(PACKS, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace('"title":"', '"title":"X');
      await route.fulfill({ response, body });
    });
  }
};

/**
 * Two projects (Vitest `test.projects`; both inherit `define` from here):
 *
 *   unit     jsdom, test/*.test.ts — fast logic tests. The only project the
 *            coverage gate measures (`pnpm test` / `pnpm test:coverage`).
 *   browser  real Chromium, Firefox and WebKit via Playwright,
 *            test/browser/*.browser.test.ts — layout, focus, CSS effects and
 *            platform APIs jsdom does not implement. The tests mount the BUILT
 *            loader + core (dist/ is this project's publicDir, served
 *            unmodified at the server root), so `test:browser` builds first.
 *
 * Coverage is a root-only option in Vitest and is always run with
 * `--project unit` (v8 coverage would not work across all three engines).
 */
export default defineConfig({
  // Mirror the build's esbuild `define` so the build-time constants resolve in
  // tests. The SRI values are harmless placeholders, not real digests.
  define: {
    __AW_VERSION__: JSON.stringify('0.0.0-dev'),
    __AW_CDN_ORIGIN__: JSON.stringify('https://widgets.professional-hosting.com'),
    __AW_CORE_SRI__: JSON.stringify('sha384-test-core'),
    // A stand-in for the widget CSS the build bakes into the core (PLAT-04):
    // jsdom lays nothing out; the browser project runs the built core.
    __AW_CSS__: JSON.stringify('.aw-panel{box-sizing:border-box}'),
    __AW_LOADER_SRI__: JSON.stringify('sha384-test-loader'),
    // No pack digests: the unit tests stub fetch (the browser project runs
    // the built core with the real ones).
    __AW_LOCALE_SRI__: '{}',
  },
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'jsdom',
          environmentOptions: {
            jsdom: {
              url: 'http://localhost/',
            },
          },
          setupFiles: ['./test/setup.ts'],
          include: ['test/**/*.test.ts'],
          exclude: ['test/browser/**'],
        },
      },
      {
        publicDir: 'dist',
        test: {
          name: 'browser',
          include: ['test/browser/**/*.browser.test.ts'],
          // Real engines are slower than jsdom: loading the core over HTTP
          // plus the 100 ms live-region delay.
          testTimeout: 30_000,
          browser: {
            enabled: true,
            // A fixed browser locale: navigator.language otherwise follows the
            // OS (WebKit on a German Windows opens the panel in German), and
            // the core picks its language from navigator.language alone (PLAT-09).
            provider: playwright({ contextOptions: { locale: 'en-US' } }),
            headless: true,
            // Large enough to hold the biggest viewport of the matrix in
            // test/browser/helpers.ts.
            viewport: { width: 1366, height: 1024 },
            instances: [{ browser: 'chromium' }, { browser: 'firefox' }, { browser: 'webkit' }],
            commands: { emulateMedia, routePacks },
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      include: ['src/**/*.ts'],
      // The translations (src/i18n/<code>.ts, all.ts, types.ts) and styles
      // are data/CSS-string modules, not behaviour; i18n/index.ts and
      // i18n/load.ts are measured. globals.d.ts is pure ambient types. The
      // feature modules jsdom cannot run for real (Web Speech, pointer
      // tracking) are unit-tested against stubs here and exercised for real in
      // the browser project.
      exclude: [
        'src/i18n/??.ts',
        'src/i18n/all.ts',
        'src/i18n/types.ts',
        'src/styles/**',
        'src/globals.d.ts',
        'src/index.ts',
      ],
      // Calibrated against the measured baseline (2026-12-16, 453 tests):
      // statements 92.32 / branches 89.62 / functions 93.30 / lines 93.84.
      // Each threshold = measured value rounded DOWN to an integer, minus one
      // point — CI (`pnpm test:coverage` in the PR and release workflows)
      // fails on a real regression (logic landing without tests) but not on
      // sub-point noise. Raise them as coverage grows; never lower them to get
      // a change through.
      thresholds: {
        statements: 91,
        branches: 88,
        functions: 92,
        lines: 92,
      },
    },
  },
});
