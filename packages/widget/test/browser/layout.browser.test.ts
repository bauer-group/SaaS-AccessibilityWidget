import { describe, expect, it, onTestFinished } from 'vitest';
import { userEvent } from 'vitest/browser';
import { SUPPORTED_LOCALES } from '../../src/types/locale.js';
import { insideViewport, mountWidget, nextFrame, VIEWPORTS, type Host } from './helpers.js';

/** Persist a dragged panel position for the next mount; removed after the test. */
function savePosition(storageKey: string, pos: { x: number; y: number }): void {
  localStorage.setItem(`${storageKey}-pos`, JSON.stringify(pos));
  onTestFinished(() => localStorage.removeItem(`${storageKey}-pos`));
}

const box = (r: DOMRect): string =>
  [r.left, r.top, r.right, r.bottom].map((n) => Math.round(n)).join(',');

/** Panel and close button inside the viewport, the close button not covered. */
function expectFits(host: Host, panel: HTMLElement, size: string): void {
  const rect = panel.getBoundingClientRect();
  expect(insideViewport(host, rect), `panel ${box(rect)} inside ${size}`).toBe(true);
  // Visible = inside the viewport and hit-testable at its centre.
  const close = panel.querySelector<HTMLElement>('[data-aw-action="close"]')!;
  const c = close.getBoundingClientRect();
  expect(insideViewport(host, c), `close button ${box(c)} inside ${size}`).toBe(true);
  const hit = host.ui.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
  expect(close.contains(hit), 'close button is not covered').toBe(true);
}

// A11Y-01: the panel used to be cut off at the top below ~773 px viewport
// height and to overflow horizontally at 320 / 375 px width.
describe('panel layout across the viewport matrix', () => {
  for (const vp of VIEWPORTS) {
    const size = `${vp.width}x${vp.height}`;
    it(`panel fits the viewport (WCAG 1.4.10) at ${size}`, async () => {
      const host = await mountWidget({ viewport: vp });
      expectFits(host, await host.openPanel(), size);
    });

    it(`XL panel fits the viewport at ${size}`, async () => {
      const host = await mountWidget({ viewport: vp, state: { oversized: true } });
      const panel = await host.openPanel();
      expect(panel.classList.contains('aw-panel--xl')).toBe(true);
      expectFits(host, panel, size);
      // No content is pushed out sideways (the panel clips overflow-x).
      expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
    });
  }
});

describe('full-screen sheet below 520 px width or height', () => {
  it('fills the viewport and ignores a saved drag position', async () => {
    savePosition('aw-sheet', { x: 40, y: 30 });
    const host = await mountWidget({
      viewport: { width: 375, height: 667 },
      config: { storageKey: 'aw-sheet' },
    });
    const panel = await host.openPanel();
    expect(box(panel.getBoundingClientRect())).toBe('0,0,375,667');
  });

  it('cannot be dragged by its header', async () => {
    const host = await mountWidget({ viewport: { width: 1280, height: 505 } });
    const panel = await host.openPanel();
    const header = panel.querySelector<HTMLElement>('[data-aw-drag-handle]')!;
    const before = box(panel.getBoundingClientRect());
    await host.locate(header).dropTo(host.locate(panel.querySelector('.aw-toolbar')!));
    expect(box(panel.getBoundingClientRect())).toBe(before);
    expect(localStorage.getItem(`${host.storageKey}-pos`)).toBeNull();
  });
});

describe('saved panel position', () => {
  it('is clamped into a smaller viewport on open, and on resize', async () => {
    const storageKey = 'aw-clamp';
    savePosition(storageKey, { x: 1100, y: 600 });
    const host = await mountWidget({
      viewport: { width: 1366, height: 768 },
      config: { storageKey },
    });
    const panel = await host.openPanel();
    await nextFrame(host.win);
    expectFits(host, panel, '1366x768');

    await host.setViewport({ width: 800, height: 600 });
    await expect
      .poll(() => insideViewport(host, panel.getBoundingClientRect()), { timeout: 2_000 })
      .toBe(true);
    expectFits(host, panel, '800x600');
    // The saved preference itself is untouched.
    expect(JSON.parse(localStorage.getItem(`${storageKey}-pos`)!)).toEqual({ x: 1100, y: 600 });
  });

  it('stays inside the viewport when the XL switch widens the panel', async () => {
    const storageKey = 'aw-clamp-xl';
    savePosition(storageKey, { x: 900, y: 40 });
    const host = await mountWidget({
      viewport: { width: 1366, height: 768 },
      config: { storageKey },
    });
    const panel = await host.openPanel();
    const xl = panel.querySelector<HTMLElement>('[data-aw-action="oversized"]')!;
    xl.focus();
    await userEvent.keyboard(' ');
    await expect.poll(() => panel.getBoundingClientRect().width).toBeGreaterThan(500);
    await expect
      .poll(() => insideViewport(host, panel.getBoundingClientRect()), { timeout: 2_000 })
      .toBe(true);
  });
});

// PLAT-13: the panel opened on the far side of the FAB on RTL pages and
// ignored the configured offset (and the safe area) of the FAB.
describe('panel side and insets', () => {
  const vp = { width: 1280, height: 800 };

  /** Untransformed layout box: the FAB still scales up under the pointer. */
  const layout = (
    el: HTMLElement,
  ): { left: number; top: number; right: number; bottom: number } => ({
    left: el.offsetLeft,
    top: el.offsetTop,
    right: vp.width - el.offsetLeft - el.offsetWidth,
    bottom: vp.height - el.offsetTop - el.offsetHeight,
  });

  for (const [name, opts] of [
    ['an RTL page', { lang: 'ar', dir: 'rtl' as const }],
    ['an RTL panel language on an LTR page', { config: { locale: 'ar' as const } }],
  ] as const) {
    it(`opens on the FAB's side on ${name}`, async () => {
      const host = await mountWidget({ viewport: vp, ...opts });
      const panel = await host.openPanel();
      const fab = layout(host.fab);
      expect(fab.right, 'the FAB keeps its configured corner').toBe(20);
      expect(layout(panel).right, box(panel.getBoundingClientRect())).toBe(fab.right);
    });
  }

  it('opens on the left with the FAB on an RTL page', async () => {
    const host = await mountWidget({
      viewport: vp,
      lang: 'ar',
      dir: 'rtl',
      config: { position: 'bottom-left' },
    });
    const panel = await host.openPanel();
    expect(layout(host.fab).left).toBe(20);
    expect(layout(panel).left).toBe(20);
  });

  it('applies the configured offset to FAB and panel (bottom-right)', async () => {
    const host = await mountWidget({ viewport: vp, config: { offset: { x: 40, y: 64 } } });
    const panel = await host.openPanel();
    const fab = layout(host.fab);
    expect([fab.right, fab.bottom]).toEqual([40, 64]);
    // In line with the FAB, above it: 64 + 48 (FAB) + 12 (gap).
    const p = layout(panel);
    expect([p.right, p.bottom]).toEqual([40, 124]);
    expect(insideViewport(host, panel.getBoundingClientRect())).toBe(true);
  });

  it('applies the configured offset to FAB and panel (top-left)', async () => {
    const host = await mountWidget({
      viewport: vp,
      config: { position: 'top-left', offset: { x: 40, y: 64 } },
    });
    const panel = await host.openPanel();
    const fab = layout(host.fab);
    expect([fab.left, fab.top]).toEqual([40, 64]);
    const p = layout(panel);
    expect([p.left, p.top]).toEqual([40, 124]);
    // Capped so the opposite inset (64) stays free.
    expect(p.bottom).toBeGreaterThanOrEqual(64);
  });

  it('keeps edge-column tooltips inside an RTL panel', async () => {
    const host = await mountWidget({ viewport: vp, config: { locale: 'ar' } });
    const panel = await host.openPanel();
    const p = panel.getBoundingClientRect();
    // An on / off switch in the leftmost and one in the rightmost column.
    const switches = Array.from(panel.querySelectorAll<HTMLElement>('button.aw-feat'));
    const lefts = switches.map((tile) => tile.getBoundingClientRect().left);
    const edges = [Math.min(...lefts), Math.max(...lefts)].map((x) => switches[lefts.indexOf(x)]!);
    for (const tile of edges) {
      const id = tile.dataset.feature!;
      tile.focus();
      const tip = tile.closest('.aw-feat-wrap')!.querySelector('.aw-feat-tooltip')!;
      const t = tip.getBoundingClientRect();
      expect(t.left >= p.left && t.right <= p.right, `${id} tooltip ${box(t)} in ${box(p)}`).toBe(
        true,
      );
    }
  });
});

/**
 * WCAG 1.4.12 for the widget's own UI (FEAT-11): a visitor's tool sets the
 * four text-spacing values on every element, the panel included (the
 * widget's own textSpacing feature spares it). No text of the panel may be
 * cut off. The page's styles do not reach the widget's shadow root
 * (PLAT-04), so the test adopts them there, as a tool that walks shadow
 * roots does.
 */
const SPACING =
  '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}' +
  'p{margin-bottom:2em!important}';

/** Elements of the panel whose text overflows a box that clips it. */
function clipped(host: Host, panel: HTMLElement): string[] {
  const out: string[] = [];
  for (const el of panel.querySelectorAll<HTMLElement>('*')) {
    const cs = host.win.getComputedStyle(el);
    if (cs.display === 'none' || el.closest('[hidden]')) continue;
    // Visually hidden on purpose (the status live region).
    if (el.clientWidth <= 1 && el.clientHeight <= 1) continue;
    const clips = cs.overflow !== 'visible' && el !== panel;
    if (clips && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
      out.push(
        `${el.className || el.tagName} ${el.scrollWidth}x${el.scrollHeight} > ${el.clientWidth}x${el.clientHeight}`,
      );
    }
  }
  return out;
}

describe('panel under user text spacing (WCAG 1.4.12)', () => {
  for (const [name, opts] of [
    ['default', {}],
    ['XL', { state: { oversized: true } }],
    ['German', { config: { locale: 'de' as const }, lang: 'de' }],
    ['narrow sheet', { viewport: { width: 320, height: 568 } }],
    [
      'German, narrow sheet',
      { config: { locale: 'de' as const }, lang: 'de', viewport: { width: 320, height: 568 } },
    ],
  ] as const) {
    it(`cuts off no text: ${name}`, async () => {
      const host = await mountWidget(opts);
      const sheet = new host.win.CSSStyleSheet();
      sheet.replaceSync(SPACING);
      host.ui.adoptedStyleSheets.push(sheet);
      const panel = await host.openPanel();
      expect(
        host.win.getComputedStyle(panel.querySelector('.aw-feat-label')!).letterSpacing,
      ).not.toBe('normal');
      expect(clipped(host, panel)).toEqual([]);
    });
  }
});

/**
 * The 3-column feature grid must fit the panel in every panel language and
 * with the fonts of every platform: a stepper (decrease, value, increase)
 * wider than its column used to widen the grid past the panel, which cut
 * the edge column off (DejaVu Sans on Linux, Arabic and German labels).
 */
describe('feature grid in every panel language', () => {
  it('keeps every tile inside the panel and every control inside its tile', async () => {
    const host = await mountWidget({ viewport: { width: 1280, height: 800 } });
    await host.openPanel();
    const problems: string[] = [];
    for (const locale of SUPPORTED_LOCALES) {
      await host.win.AccessibilityWidget!.setLocale(locale);
      // All but de and en come from a pack (ARCH-09).
      await expect.poll(() => host.panel()!.getAttribute('lang'), { timeout: 10_000 }).toBe(locale);
      await nextFrame(host.win);
      const panel = host.panel()!;
      const p = panel.getBoundingClientRect();
      for (const tile of panel.querySelectorAll<HTMLElement>('.aw-feat')) {
        const t = tile.getBoundingClientRect();
        if (t.left < p.left - 0.5 || t.right > p.right + 0.5) {
          problems.push(`${locale} ${tile.dataset.feature ?? ''} ${box(t)} in ${box(p)}`);
        }
      }
      problems.push(...clipped(host, panel).map((c) => `${locale} ${c}`));
      for (const step of panel.querySelectorAll<HTMLElement>('.aw-step')) {
        problems.push(...stepperProblems(step, locale));
      }
    }
    expect(problems.join('\n')).toBe('');
    // 39 languages, most from a pack: 25-40 s in WebKit and Firefox on a
    // busy machine, past the 30 s default.
  }, 120_000);
});

/**
 * A11Y-04: a stepper keeps its 28px buttons side by side, with the value
 * between them, or above both where it does not fit there (a long "off"
 * word such as Latvian "Izslēgts"). English always fits in one row.
 */
function stepperProblems(step: HTMLElement, locale: string): string[] {
  const id = `${locale} ${step.closest<HTMLElement>('[data-feature]')!.dataset.feature}`;
  const [down, up, value] = Array.from(step.children, (c) => c.getBoundingClientRect()) as [
    DOMRect,
    DOMRect,
    DOMRect,
  ];
  const out: string[] = [];
  for (const b of [down, up]) {
    if (Math.round(b.width) !== 28 || Math.round(b.height) !== 28) {
      out.push(`${id} stepper button ${box(b)} is not 28px`);
    }
  }
  if (Math.abs(down.top - up.top) > 0.5) out.push(`${id} stepper buttons ${box(down)} ${box(up)}`);
  const [first, last] = down.left < up.left ? [down, up] : [up, down];
  const between =
    value.left >= first.right - 0.5 &&
    value.right <= last.left + 0.5 &&
    value.top >= down.top - 0.5 &&
    value.bottom <= down.bottom + 0.5;
  const above = value.bottom <= down.top + 0.5;
  if (!between && !above) out.push(`${id} stepper value ${box(value)} not between or above`);
  if (locale === 'en' && !between) out.push(`${id} stepper stacked though its value fits`);
  return out;
}
