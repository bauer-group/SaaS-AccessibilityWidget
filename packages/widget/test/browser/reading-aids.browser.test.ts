import { describe, expect, it } from 'vitest';
import { mountWidget, type Host } from './helpers.js';

const BODY =
  '<main><p id="upper" style="margin-top:120px">Upper line</p>' +
  '<p id="lower" style="margin-top:240px">Lower line</p>' +
  '<button id="under" type="button" style="margin-top:40px">Host button</button></main>';

const centreY = (el: Element): number => {
  const r = el.getBoundingClientRect();
  return r.top + r.height / 2;
};

/** Enable a feature through the public API and wait for widget.css. */
async function enable(host: Host, id: string, selector: string): Promise<HTMLElement> {
  await host.win.AccessibilityWidget!.set(id, true);
  // In the widget's shadow root (PLAT-04).
  const el = host.ui.querySelector<HTMLElement>(selector);
  expect(el, `${selector} rendered`).not.toBeNull();
  await expect
    .poll(() => host.win.getComputedStyle(el!).position, { timeout: 10_000 })
    .toBe('fixed');
  return el!;
}

/** Real pointer moves over `target`; resolves with the pointer's clientY. */
async function hover(host: Host, target: Element): Promise<number> {
  await host.locate(target).hover();
  return centreY(target);
}

/** The host page stays operable under the overlay (pointer-events: none). */
async function expectClickThrough(host: Host): Promise<void> {
  const button = host.doc.getElementById('under')!;
  let clicks = 0;
  button.addEventListener('click', () => (clicks += 1));
  await host.locate(button).click();
  expect(clicks).toBe(1);
}

describe('reading mask', () => {
  it('follows the pointer, lets clicks through and is removed when off', async () => {
    const host = await mountWidget({ body: BODY });
    const mask = await enable(host, 'readingMask', '.aw-reading-mask');
    expect(mask.getAttribute('aria-hidden')).toBe('true');
    const maskY = (): number => parseFloat(mask.style.getPropertyValue('--aw-mask-y'));

    for (const id of ['upper', 'lower']) {
      const y = await hover(host, host.doc.getElementById(id)!);
      await expect.poll(() => Math.abs(maskY() - y)).toBeLessThanOrEqual(2);
    }
    await expectClickThrough(host);

    await host.win.AccessibilityWidget!.set('readingMask', false);
    expect(host.ui.querySelector('.aw-reading-mask')).toBeNull();
  });
});

describe('reading guide', () => {
  it('centres its band on the pointer, lets clicks through and is removed when off', async () => {
    const host = await mountWidget({ body: BODY });
    const guide = await enable(host, 'readingGuide', '.aw-reading-guide');
    expect(guide.getAttribute('aria-hidden')).toBe('true');
    // The band is 32 px high and positioned 16 px above the pointer.
    const bandCentre = (): number => parseFloat(guide.style.top) + 16;

    for (const id of ['upper', 'lower']) {
      const y = await hover(host, host.doc.getElementById(id)!);
      await expect.poll(() => Math.abs(bandCentre() - y)).toBeLessThanOrEqual(2);
    }
    await expectClickThrough(host);

    await host.win.AccessibilityWidget!.set('readingGuide', false);
    expect(host.ui.querySelector('.aw-reading-guide')).toBeNull();
  });
});
