/**
 * PLAT-13: where CSS anchor positioning works, the panel is tethered to
 * the FAB, a moved one too, and flips to the side with more room. A panel
 * the visitor dragged stays put; without anchor positioning the panel goes
 * to the corner nearest the FAB, as in 1.6.
 */
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget, type Host } from './helpers.js';

/** Bounding boxes of the panel and the FAB. */
function edges(host: Host): { panel: DOMRect; fab: DOMRect } {
  return { panel: host.panel()!.getBoundingClientRect(), fab: host.fab.getBoundingClientRect() };
}

describe('panel anchored to the FAB (PLAT-13)', () => {
  it('opens next to a moved FAB, toward the middle of the viewport', async () => {
    const host = await mountWidget();
    await host.win.AccessibilityWidget!.setPosition({ x: 600, y: 100 });
    const panel = await host.openPanel();
    expect(panel.classList.contains('aw-anchored')).toBe(true);
    // Nearest corner top left: below the FAB, from its left edge rightwards.
    const { panel: p, fab } = edges(host);
    expect(p.left).toBeCloseTo(fab.left, 0);
    expect(p.top).toBeCloseTo(fab.bottom + 12, 0);
  });

  it('follows the FAB while open and flips to the side with more room', async () => {
    const host = await mountWidget();
    await host.openPanel();
    let { panel: p, fab } = edges(host);
    // Above the FAB in the bottom-right corner.
    expect(p.bottom).toBeCloseTo(fab.top - 12, 0);
    expect(p.right).toBeCloseTo(fab.right, 0);

    // Moved close to the top: no room above any more, so below it.
    await host.win.AccessibilityWidget!.setPosition({ x: 1100, y: 40 });
    await expect.poll(() => Math.round(edges(host).panel.top)).toBe(40 + 48 + 12);
    ({ panel: p, fab } = edges(host));
    expect(p.right).toBeCloseTo(fab.right, 0);
    expect(p.bottom).toBeLessThanOrEqual(host.doc.documentElement.clientHeight - 20);
  });

  it('opens on the moved FAB side on a right-to-left page', async () => {
    const host = await mountWidget({ lang: 'ar', dir: 'rtl', config: { locale: 'ar' } });
    await host.win.AccessibilityWidget!.setPosition({ x: 100, y: 600 });
    const panel = await host.openPanel();
    expect(panel.dir).toBe('rtl');
    // Nearest corner bottom left: above the FAB, from its left edge rightwards.
    const { panel: p, fab } = edges(host);
    expect(p.left).toBeCloseTo(fab.left, 0);
    expect(p.bottom).toBeCloseTo(fab.top - 12, 0);
  });

  it('keeps the FAB still while the panel is open, so the panel stays put', async () => {
    const host = await mountWidget();
    await host.openPanel();
    const before = edges(host).panel;
    await host.locate(host.fab).hover();
    expect(host.fab.matches(':hover')).toBe(true);
    expect(host.win.getComputedStyle(host.fab).transform).toBe('none');
    expect(edges(host).panel.toJSON()).toEqual(before.toJSON());
  });

  it('a panel moved by the visitor stays where it was put', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    const before = edges(host).panel;
    await userEvent.keyboard('{Control>}{Shift>}{ArrowLeft}{/Shift}{/Control}');
    expect(panel.getAttribute('data-aw-moved')).toBe('1');
    let p = edges(host).panel;
    expect(p.left).toBeCloseTo(before.left - 20, 0);
    expect(p.top).toBeCloseTo(before.top, 0);

    await host.win.AccessibilityWidget!.setPosition({ x: 100, y: 100 });
    p = edges(host).panel;
    expect(p.left).toBeCloseTo(before.left - 20, 0);
    expect(p.top).toBeCloseTo(before.top, 0);
  });

  it('goes to the corner nearest the FAB without anchor positioning', async () => {
    const host = await mountWidget();
    Object.defineProperty(host.win.CSS, 'supports', { value: () => false });
    await host.win.AccessibilityWidget!.setPosition({ x: 600, y: 100 });
    const panel = await host.openPanel();
    expect(panel.classList.contains('aw-anchored')).toBe(false);
    // The top-left corner: 20 px offset, below where the FAB would sit there.
    const p = panel.getBoundingClientRect();
    expect([p.left, p.top]).toEqual([20, 20 + 48 + 12]);
  });
});
