import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget } from './helpers.js';

// A11Y-11 (WCAG 2.5.7): FAB and panel move without dragging.
describe('position control in a real browser', () => {
  it('a corner button moves FAB and panel there; reset brings both back', async () => {
    const host = await mountWidget({ config: { offset: { x: 20, y: 20 } } });
    const panel = await host.openPanel();
    const topLeft = panel.querySelector<HTMLButtonElement>('[data-v="top-left"]')!;

    await host.locate(topLeft).click();
    await expect.poll(() => host.fab.getBoundingClientRect().top).toBe(20);
    expect(host.fab.getBoundingClientRect().left).toBe(20);
    // The panel sits below the FAB on the same side.
    const p = panel.getBoundingClientRect();
    expect(p.left).toBe(20);
    expect(p.top).toBeGreaterThan(host.fab.getBoundingClientRect().bottom);
    expect(topLeft.getAttribute('aria-pressed')).toBe('true');

    // Keyboard: Tab to the reset button and press Enter.
    topLeft.focus();
    await userEvent.keyboard('{Tab}{Tab}{Tab}{Tab}');
    expect(host.doc.activeElement?.textContent).toBe('Reset position');
    await userEvent.keyboard('{Enter}');
    const vw = host.doc.documentElement.clientWidth;
    await expect.poll(() => vw - host.fab.getBoundingClientRect().right).toBe(20);
    expect(panel.getBoundingClientRect().right).toBe(vw - 20);
  });

  it('lays the corner buttons out like the corners, also right to left', async () => {
    const host = await mountWidget({ config: { locale: 'ar' }, lang: 'ar', dir: 'rtl' });
    const panel = await host.openPanel();
    expect(panel.dir).toBe('rtl');
    const box = (c: string): DOMRect =>
      panel.querySelector(`[data-v="${c}"]`)!.getBoundingClientRect();
    expect(box('top-left').left).toBeLessThan(box('top-right').left);
    expect(box('bottom-left').left).toBeLessThan(box('bottom-right').left);
    expect(box('top-left').top).toBeLessThan(box('bottom-left').top);
  });

  it('names the move keys only where the panel can move', async () => {
    const sheet = await mountWidget({ viewport: { width: 375, height: 667 } });
    const group = (panel: HTMLElement): Element =>
      panel.querySelector('[data-v="top-left"]')!.parentElement!;
    expect(group(await sheet.openPanel()).hasAttribute('aria-describedby')).toBe(false);
    const dialog = await mountWidget();
    expect(group(await dialog.openPanel()).getAttribute('aria-describedby')).toBe('aw-pos-hint');
  });

  it('a chosen corner applies before the panel opens on the next visit', async () => {
    const host = await mountWidget({ state: { fabCorner: 'top-left' } });
    expect(host.fab.className).toBe('aw-fab aw-fab--top-left');
    expect(host.fab.getBoundingClientRect().top).toBe(20);
    const panel = await host.openPanel();
    expect(panel.classList.contains('aw-panel--top-left')).toBe(true);
  });

  it('forgets where the panel was dragged', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    const header = panel.querySelector<HTMLElement>('.aw-header')!;
    expect(header.title).toBe('Move panel (Ctrl+Shift+←↑→↓)');
    // Keyboard path of the drag handle: Ctrl+Shift+Arrow inside the panel.
    panel.querySelector<HTMLElement>('[data-aw-action="close"]')!.focus();
    await userEvent.keyboard('{Control>}{Shift>}{ArrowLeft}{/Shift}{/Control}');
    expect(panel.getAttribute('data-aw-moved')).toBe('1');
    expect(host.win.localStorage.getItem(`${host.storageKey}-pos`)).not.toBeNull();

    await host.locate(panel.querySelector('[data-v="bottom-right"]')!).click();
    expect(panel.hasAttribute('data-aw-moved')).toBe(false);
    expect(host.win.localStorage.getItem(`${host.storageKey}-pos`)).toBeNull();
  });
});
