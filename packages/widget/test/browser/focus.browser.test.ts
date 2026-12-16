import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { contrast, emulateMedia, mountWidget, type Host } from './helpers.js';

const TRANSPARENT = /rgba\([^)]*, 0\)$/;
const WHITE = 'rgb(255, 255, 255)';
const BLACK = 'rgb(0, 0, 0)';

/**
 * Check the focus indicator `el` draws against the colours next to it:
 * WCAG technique C40 — a ring and a halo at least 9:1 to each other, so one
 * of them reaches 3:1 against any adjacent colour (WCAG 1.4.11 / 2.4.7).
 */
function expectTwoColourRing(host: Host, el: Element, adjacent: string[]): void {
  const cs = host.win.getComputedStyle(el);
  const label = `${el.tagName.toLowerCase()}.${el.className}`;
  expect(cs.outlineStyle, label).toBe('solid');
  expect(parseFloat(cs.outlineWidth), label).toBeGreaterThanOrEqual(3);
  const halo = /rgba?\([^)]*\)/.exec(cs.boxShadow)?.[0];
  expect(halo, `${label} halo`).toBeDefined();
  expect(contrast(cs.outlineColor, halo!), label).toBeGreaterThanOrEqual(9);
  for (const color of adjacent.filter((c) => !TRANSPARENT.test(c))) {
    const best = Math.max(contrast(cs.outlineColor, color), contrast(halo!, color));
    expect(best, `${label} against ${color}`).toBeGreaterThanOrEqual(3);
  }
}

/** The first opaque background behind `el`, from itself up. */
function surfaceOf(host: Host, el: Element | null): string {
  for (; el; el = el.parentElement) {
    const bg = host.win.getComputedStyle(el).backgroundColor;
    if (!TRANSPARENT.test(bg)) return bg;
  }
  return WHITE;
}

/**
 * Tab once around the open panel and check the ring on every stop, and that
 * the control's text or icon keeps 4.5:1 on its focus background.
 */
async function expectRingsAroundPanel(host: Host, panel: HTMLElement): Promise<void> {
  const surface = host.win.getComputedStyle(panel).backgroundColor;
  const seen = new Set<Element>();
  for (let i = 0; i < 60; i++) {
    await userEvent.keyboard('{Tab}');
    const el = host.doc.activeElement!;
    // WebKit's Tab skips links, so focus can leave the trap at the last
    // button; the focus trap has its own tests.
    if (seen.has(el) || !panel.contains(el)) break;
    seen.add(el);
    // The language <select> draws its ring on the surrounding toolbar label.
    const ring = el.closest('.aw-tool') ?? el;
    const cs = host.win.getComputedStyle(ring);
    expectTwoColourRing(host, ring, [surface, cs.borderTopColor, cs.backgroundColor]);
    // Settled colours: the focus background fades in.
    await Promise.all(host.doc.getAnimations().map((a) => a.finished.catch(() => undefined)));
    const text = contrast(host.win.getComputedStyle(el).color, surfaceOf(host, el));
    expect(text, `${el.tagName.toLowerCase()}.${el.className} text`).toBeGreaterThanOrEqual(4.5);
  }
  // Every control was reached: close, language, XL, profiles, tiles, reset …
  expect(seen.size).toBeGreaterThan(20);
}

describe('focus indicator of the widget controls (A11Y-07)', () => {
  it('is two-coloured with at least 3:1 on every panel control', async () => {
    const host = await mountWidget();
    await expectRingsAroundPanel(host, await host.openPanel());
  });

  it('is two-coloured with at least 3:1 in XL mode', async () => {
    const host = await mountWidget({ state: { oversized: true } });
    const panel = await host.openPanel();
    expect(panel.classList.contains('aw-panel--xl')).toBe(true);
    await expectRingsAroundPanel(host, panel);
  });

  it('is two-coloured with at least 3:1 in dark mode', async () => {
    await emulateMedia({ colorScheme: 'dark' });
    const host = await mountWidget({ config: { statementUrl: '/accessibility' } });
    const panel = await host.openPanel();
    const surface = host.win.getComputedStyle(panel).backgroundColor;
    expect(surface).toBe('rgb(27, 27, 27)');
    // Regression: the close icon stayed #444 (1.77:1, WCAG 1.4.11) and the
    // statement link #0058a3 (2.39:1, WCAG 1.4.3) on the dark panel.
    const close = panel.querySelector('.aw-close svg')!;
    expect(contrast(host.win.getComputedStyle(close).stroke, surface)).toBeGreaterThanOrEqual(3);
    const link = panel.querySelector('.aw-statement-link')!;
    expect(contrast(host.win.getComputedStyle(link).color, surface)).toBeGreaterThanOrEqual(4.5);
    await expectRingsAroundPanel(host, panel);
  });

  it('is two-coloured on the FAB', async () => {
    const host = await mountWidget({ body: '<main><button id="before">Host</button></main>' });
    host.doc.getElementById('before')!.focus();
    await userEvent.keyboard('{Tab}');
    expect(host.doc.activeElement).toBe(host.fab);
    const cs = host.win.getComputedStyle(host.fab);
    // Its own white border, and a white or a black host page around it.
    expectTwoColourRing(host, host.fab, [cs.borderTopColor, WHITE, BLACK]);
  });
});

describe('"Powered by" line', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    it(`reaches 4.5:1 against the panel (${colorScheme})`, async () => {
      await emulateMedia({ colorScheme });
      const host = await mountWidget();
      const panel = await host.openPanel();
      const text = host.win.getComputedStyle(panel.querySelector('.aw-poweredby')!).color;
      const surface = host.win.getComputedStyle(panel).backgroundColor;
      expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('host focus outlines', () => {
  const linkPage = {
    head: '<style>a:focus{outline:3px solid rgb(0, 0, 255)}</style>',
    body: '<main><p><a id="link" href="#x">Host link</a></p></main>',
  };

  it('"Highlight links" keeps the outline of a focused link', async () => {
    const host = await mountWidget(linkPage);
    await host.win.AccessibilityWidget!.set('highlightLinks', true);
    const link = host.doc.getElementById('link')!;
    const cs = host.win.getComputedStyle(link);
    expect(cs.outlineColor).toBe('rgb(255, 235, 59)');
    link.focus();
    expect(cs.outlineColor).toBe('rgb(0, 0, 255)');
    expect(cs.outlineWidth).toBe('3px');
  });

  it('"Focus outline" draws a two-coloured ring on host controls', async () => {
    const host = await mountWidget(linkPage);
    await host.win.AccessibilityWidget!.set('focusOutline', true);
    const link = host.doc.getElementById('link')!;
    link.focus();
    expectTwoColourRing(host, link, [WHITE, BLACK]);
  });
});
