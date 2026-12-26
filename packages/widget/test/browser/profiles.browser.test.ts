import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget } from './helpers.js';

// FEAT-04: profile buttons are toggles named for what they do; 2.0 removed
// "blind" and keeps the 1.x IDs as aliases.
describe('profile toggles in a real browser', () => {
  it('a second press takes back exactly what the first changed', async () => {
    const host = await mountWidget({
      state: { features: { grayscale: true, fontSize: true } as never, fontSizeLevel: 1.2 },
    });
    const panel = await host.openPanel();
    const html = host.doc.documentElement;
    const see = panel.querySelector<HTMLButtonElement>('[data-profile="easierToSee"]')!;
    expect(see.getAttribute('aria-pressed')).toBe('false');

    await host.locate(see).click();
    await expect.poll(() => see.getAttribute('aria-pressed')).toBe('true');
    expect(html.getAttribute('data-aw-contrast')).toBe('high');
    expect(html.getAttribute('data-aw-font-scale')).toBe('1.4');
    await expect.poll(() => host.liveText()).toBe('Easier to see: On');

    // Keyboard, like most profile users: Space on the focused button.
    see.focus();
    await userEvent.keyboard(' ');
    await expect.poll(() => see.getAttribute('aria-pressed')).toBe('false');
    expect(html.hasAttribute('data-aw-contrast')).toBe(false);
    expect(html.hasAttribute('data-aw-focus')).toBe(false);
    expect(html.getAttribute('data-aw-font-scale')).toBe('1.2');
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
    await expect.poll(() => host.liveText()).toBe('Easier to see: Off');
    expect(host.active()).toBe(see);
  });

  it('offers the presets by what they do, and no "blind"', async () => {
    const host = await mountWidget();
    const panel = await host.openPanel();
    const buttons = Array.from(panel.querySelectorAll('[data-profile]'));
    expect(buttons.map((b) => [b.getAttribute('data-profile'), b.textContent])).toEqual([
      ['easierToSee', 'Easier to see'],
      ['easierToOperate', 'Easier to operate'],
      ['easierToRead', 'Easier to read'],
      ['reduceMotion', 'Reduce motion'],
      ['fewerDistractions', 'Fewer distractions'],
    ]);
    expect(panel.querySelector('[data-profile="blind"]')).toBeNull();
    // Each names the settings it switches on.
    expect(panel.querySelector('[data-profile="reduceMotion"]')?.getAttribute('title')).toBe(
      'Pause animations, Grayscale',
    );
  });

  it('applies a preset by its 1.x ID and reports the 2.0 ID', async () => {
    const host = await mountWidget();
    const applied: string[] = [];
    host.doc.addEventListener('accessibility-widget:profileApplied', (e) =>
      applied.push(e.detail.profile),
    );
    const aw = host.win.AccessibilityWidget!;
    expect(await aw.applyProfile('seizureSafe')).toBe(true);
    expect(applied).toEqual(['reduceMotion']);
    const html = host.doc.documentElement;
    expect(html.getAttribute('data-aw-pause-animations')).toBe('1');
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
    expect(Object.keys(aw.getState()?.profileUndo ?? {})).toEqual(['reduceMotion']);
    expect(await aw.applyProfile('blind')).toBe(false);
  });

  it('takes back a preset applied by 1.x, from its stored undo record', async () => {
    // Stored by 1.x: "seizureSafe" pressed over a stored grayscale, and a
    // record of the removed "blind".
    const host = await mountWidget({
      state: {
        features: { pauseAnimations: true, grayscale: true, highlightLinks: true } as never,
        profileUndo: {
          seizureSafe: { pauseAnimations: false, grayscale: true },
          blind: { highlightLinks: false },
        } as never,
      },
    });
    const panel = await host.openPanel();
    const motion = panel.querySelector<HTMLButtonElement>('[data-profile="reduceMotion"]')!;
    expect(motion.getAttribute('aria-pressed')).toBe('true');

    await host.locate(motion).click();
    await expect.poll(() => motion.getAttribute('aria-pressed')).toBe('false');
    const html = host.doc.documentElement;
    expect(html.hasAttribute('data-aw-pause-animations')).toBe(false);
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
    expect(html.getAttribute('data-aw-highlight-links')).toBe('1');
    expect(host.win.AccessibilityWidget!.getState()?.profileUndo).toEqual({});
  });
});
