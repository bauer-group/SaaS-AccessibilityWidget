import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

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
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      include: ['src/**/*.ts'],
      // i18n + styles are data/CSS-string modules, not behaviour. globals.d.ts
      // is pure ambient types. tts.ts, reading-mask.ts, reading-guide.ts and
      // structure-nav.ts depend on features jsdom doesn't implement (SpeechSynthesis,
      // layout-driven scroll/mouse tracking); they're covered by manual browser
      // testing and integration E2E rather than unit tests.
      exclude: [
        'src/i18n/**',
        'src/styles/**',
        'src/globals.d.ts',
        'src/index.ts',
        'src/features/tts.ts',
        'src/features/reading-mask.ts',
        'src/features/reading-guide.ts',
        'src/features/structure-nav.ts',
      ],
      // Calibrated against the measured baseline (2026-12-15, 227 tests):
      // statements 82.92 / branches 76.14 / functions 84.86 / lines 86.6.
      // Each threshold = measured value rounded DOWN to an integer, minus one
      // point — CI (`pnpm test:coverage` in the PR and release workflows)
      // fails on a real regression (logic landing without tests) but not on
      // sub-point noise. Raise them as coverage grows; never lower them to get
      // a change through.
      thresholds: {
        statements: 81,
        branches: 75,
        functions: 83,
        lines: 85,
      },
    },
  },
});
