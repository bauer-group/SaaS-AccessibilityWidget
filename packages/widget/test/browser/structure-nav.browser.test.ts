/**
 * Structure navigation (PLAT-10) in real engines: the view inside the
 * dialog, and a jump that scrolls the target into view
 * and moves focus there through a temporary tabindex — no IDs, no hash.
 */
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { emulateMedia, mountWidget, type Host } from './helpers.js';

const BODY =
  '<header><nav aria-label="Main menu"><a href="#">Home</a></nav></header>' +
  '<main><h1>Top</h1><div style="height:2400px"></div>' +
  '<section aria-label="Far away"><h2>Far section</h2><p>Text.</p></section>' +
  '<div style="height:2400px"></div></main><footer>Footer</footer>';

/** Open the panel and the structure view from the keyboard. */
async function openView(host: Host): Promise<HTMLElement> {
  const panel = await host.openPanel();
  panel.querySelector<HTMLElement>('[data-feature="structureNav"]')!.focus();
  await userEvent.keyboard('{Enter}');
  return panel;
}

const entryNamed = (panel: HTMLElement, text: string): HTMLButtonElement =>
  Array.from(panel.querySelectorAll<HTMLButtonElement>('.aw-nav button')).find(
    (b) => b.textContent === text,
  )!;

describe('structure navigation view (PLAT-10)', () => {
  it('lists the page, not the widget, inside the dialog', async () => {
    const host = await mountWidget({ body: BODY });
    const panel = await openView(host);
    const entries = Array.from(panel.querySelectorAll('.aw-nav button'), (b) => b.textContent);
    expect(entries).toEqual([
      'Header',
      'NavigationMain menu',
      'Main content',
      'H1Top',
      'RegionFar away',
      'H2Far section',
      'Footer',
    ]);
    expect(host.active()).toBe(panel.querySelector('.aw-nav button'));
    // Without bullets, WebKit exposes a list only with its role spelled out.
    expect(panel.querySelector('.aw-nav')!.getAttribute('role')).toBe('list');
  });

  it('walks the list with Tab and returns with Escape', async () => {
    const host = await mountWidget({ body: BODY });
    const panel = await openView(host);
    const entries = panel.querySelectorAll('.aw-nav button');
    for (const entry of Array.from(entries).slice(1)) {
      await userEvent.keyboard('{Tab}');
      expect(host.active()).toBe(entry);
    }
    await userEvent.keyboard('{Escape}');
    expect(host.panel()).not.toBeNull();
    expect(host.active()?.getAttribute('data-feature')).toBe('structureNav');
    expect(panel.querySelector('.aw-feat-grid')!.getClientRects().length).toBeGreaterThan(0);
  });

  it('jumps: scrolls the target into view and focuses it, without ids or hash', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const host = await mountWidget({ body: BODY });
    const before = host.doc.querySelectorAll('[id]').length;
    const hash = host.win.location.hash;
    const panel = await openView(host);
    const h2 = host.doc.querySelector('h2')!;
    expect(h2.getBoundingClientRect().top).toBeGreaterThan(host.win.innerHeight);

    entryNamed(panel, 'H2Far section').focus();
    await userEvent.keyboard('{Enter}');

    expect(host.panel()).toBeNull();
    expect(host.active()).toBe(h2);
    expect(h2.getAttribute('tabindex')).toBe('-1');
    // Reduced motion: at its place at once, no smooth scrolling.
    expect(Math.abs(h2.getBoundingClientRect().top)).toBeLessThan(2);
    expect(host.doc.querySelectorAll('[id]').length).toBe(before);
    expect(host.win.location.hash).toBe(hash);

    // Tab goes on from there; the temporary tabindex goes with the focus.
    await userEvent.keyboard('{Tab}');
    expect(h2.hasAttribute('tabindex')).toBe(false);
  });

  it('scrolls smoothly to a landmark without reduced motion', async () => {
    const host = await mountWidget({ body: BODY });
    const panel = await openView(host);
    const region = host.doc.querySelector('section')!;
    entryNamed(panel, 'RegionFar away').focus();
    await userEvent.keyboard('{Enter}');
    expect(host.active()).toBe(region);
    await expect
      .poll(() => Math.abs(region.getBoundingClientRect().top), { timeout: 5_000 })
      .toBeLessThan(2);
  });
});
