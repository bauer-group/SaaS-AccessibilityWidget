import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget } from './helpers.js';

// FEAT-04: profile buttons are toggles; "blind" is no longer offered.
describe('profile toggles in a real browser', () => {
  it('a second press takes back exactly what the first changed', async () => {
    const host = await mountWidget({
      state: { features: { grayscale: true, fontSize: true } as never, fontSizeLevel: 1.2 },
    });
    const panel = await host.openPanel();
    const html = host.doc.documentElement;
    const vision = panel.querySelector<HTMLButtonElement>('[data-profile="visionImpaired"]')!;
    expect(vision.getAttribute('aria-pressed')).toBe('false');

    await host.locate(vision).click();
    await expect.poll(() => vision.getAttribute('aria-pressed')).toBe('true');
    expect(html.getAttribute('data-aw-contrast')).toBe('high');
    expect(html.getAttribute('data-aw-font-scale')).toBe('1.4');

    // Keyboard, like most profile users: Space on the focused button.
    vision.focus();
    await userEvent.keyboard(' ');
    await expect.poll(() => vision.getAttribute('aria-pressed')).toBe('false');
    expect(html.hasAttribute('data-aw-contrast')).toBe(false);
    expect(html.hasAttribute('data-aw-focus')).toBe(false);
    expect(html.getAttribute('data-aw-font-scale')).toBe('1.2');
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
    await expect.poll(() => host.liveText()).toBe('Vision impaired: Off');
    expect(host.doc.activeElement).toBe(vision);
  });

  it('offers no "blind" profile and labels seizureSafe by its effect', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    expect(panel.querySelector('[data-profile="blind"]')).toBeNull();
    expect(panel.querySelector('[data-profile="seizureSafe"]')?.textContent).toBe('Reduce motion');
  });
});
