import { describe, expect, it } from 'vitest';
import type { AxeResults } from 'axe-core';
import { CONTRAST_MODES, PROFILES, type WidgetState } from '../../src/types/index.js';
import {
  emulateMedia,
  HOST_TAG,
  mountWidget,
  nextFrame,
  runAxe,
  stubSpeech,
  type Host,
} from './helpers.js';

/**
 * FEAT-11: axe-core as a hard gate on the widget's own UI (FAB and open
 * panel) in the states below, in all three engines. Rules run:
 * the WCAG 2.0–2.2 A/AA and EN 301 549 tags (helpers.ts, AXE_TAGS); no rule
 * is disabled. A failure lists rule id, target and axe's summary per node.
 */
function report(r: AxeResults): string[] {
  return r.violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id} ${n.target.join(' ')}: ${n.failureSummary ?? v.help}`),
  );
}

/**
 * Run axe on the FAB and the open panel together. axe checks colour
 * contrast only for text in view, and the panel scrolls: after the full run
 * at the top, colour contrast runs again on every further screen of the
 * panel (the top-only run missed the dark-mode statement link in the footer).
 */
async function expectClean(host: Host, panel: HTMLElement): Promise<void> {
  const context = { include: [host.fab, panel] };
  panel.scrollTop = 0;
  const result = await runAxe(host, context);
  const found = new Set(report(result));
  while (panel.scrollTop + panel.clientHeight < panel.scrollHeight) {
    const before = panel.scrollTop;
    panel.scrollTop += panel.clientHeight;
    if (panel.scrollTop === before) break;
    await nextFrame(host.win);
    for (const line of report(await runAxe(host, context, ['color-contrast']))) found.add(line);
  }
  expect([...found]).toEqual([]);
  // axe really ran on the widget: it passed rules on these elements.
  expect(result.passes.length).toBeGreaterThan(0);
}

/** Features switched on, a stepper at its top end, the easierToOperate profile pressed. */
const BUSY: Partial<WidgetState> = {
  features: {
    fontSize: true,
    lineHeight: true,
    letterSpacing: true,
    textSpacing: true,
    grayscale: true,
    highlightLinks: true,
    bigCursor: true,
    focusOutline: true,
    pauseAnimations: true,
    hideImages: true,
    saturation: true,
    textAlign: true,
  } as WidgetState['features'],
  fontSizeLevel: 2,
  lineHeightLevel: 2,
  letterSpacingLevel: 0.12,
  saturationLevel: 2,
};

/** Every profile preset in force at once (FEAT-04). */
const ALL_PROFILES = Object.values(PROFILES).reduce<Partial<WidgetState>>(
  (state, preset) => ({
    ...state,
    ...preset,
    features: { ...state.features!, ...preset.features },
  }),
  { features: {} as WidgetState['features'] },
);

const NAV_BODY =
  '<header><p>Logo</p></header><nav aria-label="Main"><a href="#a">A</a></nav>' +
  '<main><h1>Title</h1><h2>Part</h2><h3>Detail</h3></main><footer><p>Footer</p></footer>';

describe('axe-core on the widget UI (FEAT-11)', () => {
  it('runAxe reports violations (sanity check of the helper)', async () => {
    const host = await mountWidget({ body: '<main><button id="bad"></button></main>' });
    const result = await runAxe(host, host.doc.getElementById('bad')!);
    expect(result.violations.map((v) => v.id)).toContain('button-name');
  });

  // PLAT-04: FAB and panel are in the widget's shadow root, which axe must
  // audit, or every check below would pass on nothing.
  it('runAxe reports violations inside the widget shadow root', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    panel.append(host.doc.createElement('button'));
    const result = await runAxe(host, { include: [host.fab, panel] });
    const nodes = result.violations.find((v) => v.id === 'button-name')?.nodes ?? [];
    expect(nodes).toHaveLength(1);
    // A target in a shadow root is a path of selectors that starts at its host.
    expect(nodes[0]!.target[0]).toEqual([HOST_TAG, expect.any(String)]);
  });

  it('the FAB alone (core not loaded) has no violations', async () => {
    const host = await mountWidget();
    expect(report(await runAxe(host, host.fab))).toEqual([]);
  });

  describe('panel languages', () => {
    // en, de, fr and ja; ar and he for the right-to-left layout.
    for (const locale of ['en', 'de', 'fr', 'ja', 'ar', 'he']) {
      it(`${locale}`, async () => {
        const rtl = locale === 'ar' || locale === 'he';
        const host = await mountWidget({
          config: { locale: locale as 'en' },
          lang: locale,
          dir: rtl ? 'rtl' : 'ltr',
        });
        const panel = await host.openPanel();
        expect(panel.getAttribute('lang')).toBe(locale);
        expect(panel.dir).toBe(rtl ? 'rtl' : 'ltr');
        await expectClean(host, panel);
      });
    }
  });

  describe('contrast modes applied to the page', () => {
    for (const mode of CONTRAST_MODES) {
      it(`${mode}`, async () => {
        const host = await mountWidget({
          state: {
            features: { contrast: mode !== 'off' } as WidgetState['features'],
            contrastMode: mode,
          },
        });
        const panel = await host.openPanel();
        const checked = panel.querySelector('[data-feature="contrast"] [aria-checked="true"]');
        expect(checked?.getAttribute('data-v')).toBe(mode);
        await expectClean(host, panel);
      });
    }
  });

  it('the panel in dark mode (prefers-color-scheme)', async () => {
    await emulateMedia({ colorScheme: 'dark' });
    const host = await mountWidget({ state: BUSY });
    await expectClean(host, await host.openPanel());
  });

  it('features on, steppers at their end, a profile pressed', async () => {
    const host = await mountWidget({ state: BUSY });
    const panel = await host.openPanel();
    expect(
      panel.querySelector('[data-profile="easierToOperate"]')!.getAttribute('aria-pressed'),
    ).toBe('true');
    await expectClean(host, panel);
  });

  it('every profile pressed, each named for what it does', async () => {
    const host = await mountWidget({ state: ALL_PROFILES });
    const panel = await host.openPanel();
    const pressed = panel.querySelectorAll('[data-profile][aria-pressed="true"]');
    expect(Array.from(pressed, (b) => b.getAttribute('data-profile'))).toEqual(
      Object.keys(PROFILES),
    );
    await expectClean(host, panel);
  });

  it('XL (oversized) mode, descriptions as text', async () => {
    const host = await mountWidget({ state: { oversized: true } });
    const panel = await host.openPanel();
    expect(panel.classList.contains('aw-panel--xl')).toBe(true);
    await expectClean(host, panel);
  });

  it('XL mode, right to left (ar)', async () => {
    const host = await mountWidget({
      config: { locale: 'ar' },
      lang: 'ar',
      dir: 'rtl',
      state: { ...BUSY, oversized: true },
    });
    await expectClean(host, await host.openPanel());
  });

  it('a tooltip opened by hover', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    const tile = panel.querySelector<HTMLElement>('[data-feature="textSpacing"]')!;
    const tip = tile.closest('.aw-feat-wrap')!.querySelector('.aw-feat-tooltip')!;
    await host.locate(tile).hover();
    await expect.poll(() => host.win.getComputedStyle(tip).display).toBe('block');
    await expectClean(host, panel);
  });

  it('a tooltip opened by keyboard focus, in dark mode', async () => {
    await emulateMedia({ colorScheme: 'dark' });
    const host = await mountWidget();
    const panel = await host.openPanel();
    const tile = panel.querySelector<HTMLElement>('[data-feature="grayscale"]')!;
    tile.focus();
    const tip = tile.closest('.aw-feat-wrap')!.querySelector('.aw-feat-tooltip')!;
    expect(host.win.getComputedStyle(tip).display).toBe('block');
    await expectClean(host, panel);
  });

  it('the read-aloud controls while reading (PLAT-09)', async () => {
    const host = await mountWidget();
    stubSpeech(host);
    const panel = await host.openPanel();
    panel.querySelector<HTMLElement>('[data-feature="tts"]')!.click();
    expect(panel.querySelector<HTMLElement>('.aw-tts')!.hidden).toBe(false);
    await expectClean(host, panel);
  });

  for (const [name, opts] of [
    ['left to right', {}],
    ['right to left (he)', { config: { locale: 'he' as const }, lang: 'he', dir: 'rtl' as const }],
  ] as const) {
    it(`the structure navigation view, ${name} (PLAT-10)`, async () => {
      const host = await mountWidget({ ...opts, body: NAV_BODY });
      const panel = await host.openPanel();
      panel.querySelector<HTMLElement>('[data-feature="structureNav"]')!.click();
      expect(panel.querySelectorAll('.aw-nav button').length).toBeGreaterThan(3);
      await expectClean(host, panel);
    });
  }

  it('the structure navigation view of a page without structure', async () => {
    const host = await mountWidget({ body: '<div>No headings, no landmarks.</div>' });
    const panel = await host.openPanel();
    panel.querySelector<HTMLElement>('[data-feature="structureNav"]')!.click();
    expect(panel.querySelector('.aw-nav button')).toBeNull();
    await expectClean(host, panel);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    it(`the host links and disclaimer in the footer, ${colorScheme} mode`, async () => {
      await emulateMedia({ colorScheme });
      const host = await mountWidget({
        config: {
          statementUrl: '/accessibility',
          feedbackUrl: 'mailto:a11y@example.com',
          easyLanguageUrl: '/easy',
          signLanguageUrl: '/sign',
          disclaimer: 'Feedback: a11y@example.com',
        },
      });
      await expectClean(host, await host.openPanel());
    });
  }

  describe('full-screen sheet on narrow and short viewports', () => {
    for (const viewport of [
      { width: 320, height: 256 },
      { width: 375, height: 667 },
    ]) {
      it(`${viewport.width}x${viewport.height}`, async () => {
        const host = await mountWidget({ viewport, state: BUSY });
        const panel = await host.openPanel();
        expect(host.win.getComputedStyle(panel).top).toBe('0px');
        await expectClean(host, panel);
      });
    }

    it('320x256, XL, right to left (ar), dark mode', async () => {
      await emulateMedia({ colorScheme: 'dark' });
      const host = await mountWidget({
        viewport: { width: 320, height: 256 },
        config: { locale: 'ar' },
        lang: 'ar',
        dir: 'rtl',
        state: { oversized: true },
      });
      await expectClean(host, await host.openPanel());
    });
  });
});
