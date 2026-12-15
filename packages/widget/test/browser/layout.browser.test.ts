import { describe, expect, it, onTestFinished } from 'vitest';
import { userEvent } from 'vitest/browser';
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
  const hit = host.doc.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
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
