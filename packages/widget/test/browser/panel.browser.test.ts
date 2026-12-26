import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget } from './helpers.js';

// ARCH-04: the panel is built once per open and updated in place, so a toggle
// neither moves focus nor scrolls the panel; the same nodes stay connected.
describe('panel render model in a real browser', () => {
  it('a keyboard toggle keeps focus on the same node and announces it', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    const tile = panel.querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    tile.focus();
    await userEvent.keyboard(' ');
    // With its value: VoiceOver drops the switch's own "on" for the status.
    await expect.poll(() => host.liveText()).toBe('Grayscale: On');
    expect(tile.getAttribute('aria-checked')).toBe('true');
    expect(panel.querySelector('[data-feature="grayscale"]')).toBe(tile);
    expect(host.active()).toBe(tile);
  });

  it('a click deep in the scrolled panel leaves its scroll offset unchanged', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    const tile = panel.querySelector<HTMLButtonElement>('[data-feature="focusOutline"]')!;
    tile.scrollIntoView({ block: 'center' });
    const top = panel.scrollTop;
    expect(top, 'the panel scrolls at this viewport').toBeGreaterThan(0);

    await host.locate(tile).click();
    await expect.poll(() => tile.getAttribute('aria-checked')).toBe('true');
    expect(panel.scrollTop).toBe(top);
    expect(panel.querySelector('[data-feature="focusOutline"]')).toBe(tile);
  });

  it('a public API call while open shows up in the panel and is announced', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    const api = host.win.AccessibilityWidget!;
    const tile = panel.querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    await api.set('grayscale', true);
    expect(tile.getAttribute('aria-checked')).toBe('true');
    await expect.poll(() => host.liveText()).toBe('Grayscale: On');

    // The next in-panel toggle builds on the API change instead of reverting it.
    const links = panel.querySelector<HTMLButtonElement>('[data-feature="highlightLinks"]')!;
    await host.locate(links).click();
    await expect.poll(() => api.getState()?.features.highlightLinks).toBe(true);
    expect(api.getState()?.features.grayscale).toBe(true);
    expect(host.doc.documentElement.getAttribute('data-aw-grayscale')).toBe('1');
  });

  it('a language switch keeps focus on the select and re-translates in place', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    const title = panel.querySelector('#aw-panel-title')!;
    const select = panel.querySelector<HTMLSelectElement>('select.aw-lang')!;
    // selectOptions() picks the option without focusing; a user tabs there first.
    select.focus();
    await host.locate(select).selectOptions('de');
    await expect.poll(() => title.textContent).toBe('Barrierefreiheit');
    expect(panel.querySelector('#aw-panel-title')).toBe(title);
    expect(panel.getAttribute('lang')).toBe('de');
    expect(host.active()).toBe(select);
    await expect.poll(() => host.liveText()).toBe('Deutsch');
  });
});
