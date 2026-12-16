import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget } from './helpers.js';

describe('loader + core in a real browser', () => {
  it('renders the FAB with its accessible name', async () => {
    const host = await mountWidget();
    expect(host.fab.getAttribute('aria-label')).toBe('Accessibility settings');
    expect(host.fab.getAttribute('aria-expanded')).toBe('false');
    expect(host.win.getComputedStyle(host.fab).position).toBe('fixed');
    // The core loads on first intent only.
    expect(host.win.AccessibilityWidgetCore).toBeUndefined();
  });

  it('clicking the FAB loads the core and opens the panel', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    expect(host.win.AccessibilityWidgetCore).toBeDefined();
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(host.fab.getAttribute('aria-expanded')).toBe('true');
  });

  it('moves focus into the panel on open', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    expect(panel.contains(host.doc.activeElement)).toBe(true);
    expect(host.doc.activeElement?.getAttribute('data-aw-action')).toBe('close');
  });

  // PLAT-06: non-modal, no focus trap; the panel follows the FAB.
  it('follows the FAB in the focus order', async () => {
    const host = await mountWidget();
    await host.openPanel();
    const close = host.doc.activeElement;
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.doc.activeElement).toBe(host.fab);
    await userEvent.keyboard('{Tab}');
    expect(host.doc.activeElement).toBe(close);
  });

  it('Escape closes the panel and returns focus to the FAB', async () => {
    const host = await mountWidget();
    await host.openPanel();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => host.panel()).toBeNull();
    expect(host.doc.activeElement).toBe(host.fab);
    expect(host.fab.getAttribute('aria-expanded')).toBe('false');
  });

  it('announces a toggled feature in the live region', async () => {
    const host = await mountWidget();
    await host.openPanel();
    await host.ui.getByRole('switch', { name: 'Grayscale' }).click();
    await expect.poll(() => host.liveText()).toBe('Grayscale');
    expect(host.doc.documentElement.getAttribute('data-aw-grayscale')).toBe('1');
  });

  // PLAT-02: opening the panel used to set data-aw-instant, whose typography
  // rule overrode host font sizes although no feature was active.
  it('host text keeps its computed font-size when no feature is active', async () => {
    const host = await mountWidget({
      head: '<style>.lead{font-size:20px}</style>',
      body: '<main><p class="lead" id="lead">Host copy</p></main>',
    });
    const lead = host.doc.getElementById('lead')!;
    const before = host.win.getComputedStyle(lead).fontSize;
    await host.openPanel();
    expect(host.win.getComputedStyle(lead).fontSize).toBe(before);
  });
});
