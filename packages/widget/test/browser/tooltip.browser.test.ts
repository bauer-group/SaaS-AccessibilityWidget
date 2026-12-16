import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget, type Host } from './helpers.js';

// A11Y-06 (WCAG 1.4.13): feature tooltips are hoverable, dismissable with
// Escape, and plain text in XL mode. The default tile is an on/off switch in
// the first column, so the tile itself takes focus.
async function openWithTile(host: Host, id = 'textSpacing') {
  const panel = await host.openPanel();
  const tile = panel.querySelector<HTMLElement>(`[data-feature="${id}"]`)!;
  const tip = tile.closest('.aw-feat-wrap')!.querySelector<HTMLElement>('.aw-feat-tooltip')!;
  const shown = (): boolean => host.win.getComputedStyle(tip).display !== 'none';
  return { panel, tile, tip, shown };
}

describe('feature tooltips', () => {
  it('stay open while the pointer moves from the tile onto them', async () => {
    const host = await mountWidget();
    const { tile, tip, shown } = await openWithTile(host);
    expect(shown()).toBe(false);
    // Centred first, so the bubble below the tile is inside the panel's
    // scrollport with every font (Linux fonts put it past the bottom edge).
    tile.scrollIntoView({ block: 'center' });
    await host.locate(tile).hover();
    await expect.poll(shown).toBe(true);

    // The gap between tile and bubble belongs to the tooltip (hover bridge) …
    const t = tile.getBoundingClientRect();
    const gap = host.doc.elementFromPoint(t.left + 20, t.bottom + 3);
    expect(tip.contains(gap), 'the gap below the tile hits the tooltip').toBe(true);
    // … and the bubble itself takes the pointer.
    await host.locate(tip).hover();
    expect(shown()).toBe(true);
  });

  it('let clicks through to the tiles below when shown by focus alone', async () => {
    const host = await mountWidget();
    const { tile, tip, shown } = await openWithTile(host);
    tile.focus();
    expect(shown()).toBe(true);
    const r = tip.getBoundingClientRect();
    const under = host.doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    expect(tip.contains(under)).toBe(false);
  });

  it('Escape hides a focused tile tooltip first, a second Escape closes', async () => {
    const host = await mountWidget();
    const { tile, shown } = await openWithTile(host);
    tile.focus();
    await userEvent.keyboard('{Tab}{Shift>}{Tab}{/Shift}');
    expect(host.doc.activeElement).toBe(tile);
    expect(shown()).toBe(true);

    await userEvent.keyboard('{Escape}');
    expect(shown()).toBe(false);
    expect(host.panel()).not.toBeNull();
    expect(host.doc.activeElement).toBe(tile);

    await userEvent.keyboard('{Escape}');
    await expect.poll(() => host.panel()).toBeNull();
  });

  it('Escape hides a hovered tooltip without moving the pointer', async () => {
    const host = await mountWidget();
    const { tile, shown } = await openWithTile(host, 'grayscale');
    await host.locate(tile).hover();
    await expect.poll(shown).toBe(true);
    await userEvent.keyboard('{Escape}');
    expect(shown()).toBe(false);
    expect(tile.matches(':hover')).toBe(true);
    expect(host.panel()).not.toBeNull();
  });

  it('a dismissed tooltip shows again when focus returns to its tile', async () => {
    const host = await mountWidget();
    const { tile, shown } = await openWithTile(host);
    tile.focus();
    await userEvent.keyboard('{Escape}');
    expect(shown()).toBe(false);
    await userEvent.keyboard('{Tab}{Shift>}{Tab}{/Shift}');
    expect(host.doc.activeElement).toBe(tile);
    expect(shown()).toBe(true);
  });

  it('are permanent text in XL mode, and Escape closes the panel at once', async () => {
    const host = await mountWidget({ state: { oversized: true } });
    const { panel, tile, tip, shown } = await openWithTile(host);
    expect(shown()).toBe(true);
    expect(host.win.getComputedStyle(tip).position).toBe('static');
    expect(tip.textContent).not.toBe('');
    // Below its own tile, inside the panel, overlapping nothing.
    const t = tile.getBoundingClientRect();
    const d = tip.getBoundingClientRect();
    expect(d.top).toBeGreaterThanOrEqual(t.bottom);
    expect(d.left).toBeGreaterThanOrEqual(panel.getBoundingClientRect().left);

    tile.focus();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => host.panel()).toBeNull();
  });
});
