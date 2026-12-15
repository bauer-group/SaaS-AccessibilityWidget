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
    __AW_CSS_SRI__: JSON.stringify('sha384-test-css'),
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
            commands: { emulateMedia },
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      include: ['src/**/*.ts'],
      // i18n + styles are data/CSS-string modules, not behaviour. globals.d.ts
      // is pure ambient types. The feature modules jsdom cannot run for real
      // (Web Speech, pointer tracking) are unit-tested against stubs here and
      // exercised for real in the browser project.
      exclude: ['src/i18n/**', 'src/styles/**', 'src/globals.d.ts', 'src/index.ts'],
      // Calibrated against the measured baseline (2026-12-15, 262 tests):
      // statements 85.07 / branches 77.73 / functions 87.28 / lines 88.25.
      // Each threshold = measured value rounded DOWN to an integer, minus one
      // point — CI (`pnpm test:coverage` in the PR and release workflows)
      // fails on a real regression (logic landing without tests) but not on
      // sub-point noise. Raise them as coverage grows; never lower them to get
      // a change through.
      thresholds: {
        statements: 84,
        branches: 76,
        functions: 86,
        lines: 87,
      },
    },
  },
});
