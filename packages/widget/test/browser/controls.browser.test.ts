import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget } from './helpers.js';

// A11Y-04: steppers replace the level "sliders" that ignored arrow keys and
// wrapped around; the contrast modes are an APG radiogroup.
describe('stepper with the keyboard', () => {
  it('Tab reaches both buttons, Enter and Space step, the top level stops', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    const tile = panel.querySelector<HTMLElement>('[data-feature="fontSize"]')!;
    const [down, up] = Array.from(tile.querySelectorAll<HTMLButtonElement>('button'));
    const html = host.doc.documentElement;

    // The decrease button is at its end, yet focusable (aria-disabled).
    down!.focus();
    expect(down!.getAttribute('aria-disabled')).toBe('true');
    await userEvent.keyboard('{Tab}');
    expect(host.doc.activeElement).toBe(up);

    await userEvent.keyboard('{Enter}');
    await expect.poll(() => html.getAttribute('data-aw-font-scale')).toBe('1.2');
    await expect.poll(() => host.liveText()).toBe('Font size: 1.2');
    await userEvent.keyboard(' ');
    await userEvent.keyboard(' ');
    await expect.poll(() => html.getAttribute('data-aw-font-scale')).toBe('1.6');
    expect(up!.getAttribute('aria-disabled')).toBe('true');
    // No wrap-around at the top: another press changes nothing.
    await userEvent.keyboard(' ');
    expect(html.getAttribute('data-aw-font-scale')).toBe('1.6');
    expect(host.doc.activeElement).toBe(up);

    await userEvent.keyboard('{Shift>}{Tab}{/Shift}{Enter}');
    await expect.poll(() => html.getAttribute('data-aw-font-scale')).toBe('1.4');
    expect(tile.querySelector('.aw-feat-badge')?.textContent).toBe('1.4');
  });
});

describe('contrast radiogroup with the keyboard', () => {
  it('Tab enters at the checked mode, arrows select and wrap, Tab leaves', async () => {
    const host = await mountWidget({
      state: { contrastMode: 'dark', features: { contrast: true } as never },
    });
    const panel = await host.openPanel();
    const radios = Array.from(
      panel.querySelectorAll<HTMLButtonElement>('[data-feature="contrast"] [role="radio"]'),
    );
    const html = host.doc.documentElement;
    const last = panel.querySelector<HTMLButtonElement>('[data-feature="structureNav"]')!;

    last.focus();
    await userEvent.keyboard('{Tab}');
    expect(host.doc.activeElement).toBe(radios[2]);

    await userEvent.keyboard('{ArrowRight}');
    expect(host.doc.activeElement).toBe(radios[3]);
    await expect.poll(() => html.getAttribute('data-aw-contrast')).toBe('invert');
    await userEvent.keyboard('{ArrowDown}');
    expect(host.doc.activeElement).toBe(radios[0]);
    await expect.poll(() => html.hasAttribute('data-aw-contrast')).toBe(false);
    await userEvent.keyboard('{ArrowUp}{ArrowLeft}');
    expect(host.doc.activeElement).toBe(radios[2]);
    await expect.poll(() => html.getAttribute('data-aw-contrast')).toBe('dark');
    await expect.poll(() => host.liveText()).toBe('Contrast: Dark');
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual([
      'false',
      'false',
      'true',
      'false',
    ]);

    // One Tab stop for the whole group.
    await userEvent.keyboard('{Tab}');
    expect(radios).not.toContain(host.doc.activeElement);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.doc.activeElement).toBe(radios[2]);
  });

  it('follows the reading direction in a right-to-left panel', async () => {
    const host = await mountWidget({ config: { locale: 'ar' } });
    const panel = await host.openPanel();
    const radios = Array.from(
      panel.querySelectorAll<HTMLButtonElement>('[data-feature="contrast"] [role="radio"]'),
    );
    radios[0]!.focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(host.doc.activeElement).toBe(radios[1]);
    expect(radios[1]!.getAttribute('aria-checked')).toBe('true');
    // The next mode sits to the left of the current one on screen.
    expect(radios[1]!.getBoundingClientRect().right).toBeLessThanOrEqual(
      radios[0]!.getBoundingClientRect().left,
    );
  });
});
