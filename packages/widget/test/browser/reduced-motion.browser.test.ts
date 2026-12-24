import { describe, expect, it } from 'vitest';
import { emulateMedia, mountWidget, type Host } from './helpers.js';

/** A page element with a transition of its own, which is the page's to keep. */
const BODY =
  '<main><h1>Host page</h1>' +
  '<button id="page-btn" type="button" style="transition:color .3s">Host button</button></main>';

/** "0.15s, 0s" or "150ms" → seconds. */
function seconds(list: string): number[] {
  return list.split(',').map((d) => parseFloat(d) / (d.trim().endsWith('ms') ? 1000 : 1));
}

/** Longest transition duration of `el` (or one of its pseudo-elements), in seconds. */
function duration(host: Host, el: Element, pseudo?: string): number {
  return Math.max(...seconds(host.win.getComputedStyle(el, pseudo).transitionDuration));
}

/** Every element of the widget's shadow root, or a pseudo-element of one, that would transition. */
function moving(host: Host): string[] {
  return Array.from(host.ui.querySelectorAll('*')).flatMap((el) =>
    [undefined, '::before', '::after']
      .filter((pseudo) => duration(host, el, pseudo) > 0)
      .map((pseudo) => `${el.localName}.${el.getAttribute('class')}${pseudo ?? ''}`),
  );
}

/** The Profiles section, its chevron and a stage dot of a stepper tile. */
function parts(panel: HTMLElement): {
  details: HTMLDetailsElement;
  chevron: Element;
  dot: Element;
} {
  return {
    details: panel.querySelector<HTMLDetailsElement>('details.aw-collapsible')!,
    chevron: panel.querySelector('.aw-summary svg')!,
    dot: panel.querySelector('[data-feature="fontSize"] .aw-stage-dot')!,
  };
}

describe('prefers-reduced-motion', () => {
  it('switches off every transition in the widget, and none of the page', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const host = await mountWidget({ body: BODY });
    // Before the core loads, the FAB rules of the loader (critical.ts).
    expect(duration(host, host.fab)).toBe(0);

    const panel = await host.openPanel();
    const { details, chevron, dot } = parts(panel);
    // Collapse and expand the Profiles section with real clicks.
    const summary = host.locate(details.querySelector('summary')!);
    await summary.click();
    await expect.poll(() => details.open).toBe(false);
    await summary.click();
    await expect.poll(() => details.open).toBe(true);
    // The reading aids live in the shadow root too.
    const api = host.win.AccessibilityWidget!;
    await api.set('readingMask', true);
    await api.set('readingGuide', true);
    expect(host.ui.querySelector('.aw-reading-mask')).not.toBeNull();
    expect(host.ui.querySelector('.aw-reading-guide')).not.toBeNull();

    // Regression: a list of classes missed the chevron and the stage dots.
    expect(duration(host, chevron), 'chevron').toBe(0);
    expect(duration(host, dot), 'stage dot').toBe(0);
    expect(duration(host, host.fab), 'FAB').toBe(0);
    expect(moving(host)).toEqual([]);
    // The chevron turns at once: no transition starts when it flips.
    details.open = false;
    expect(chevron.getAnimations()).toHaveLength(0);

    // `*` in the shadow root stops at the widget: the page keeps its own.
    expect(duration(host, host.doc.getElementById('page-btn')!)).toBe(0.3);
  });

  it('keeps the short transitions without it', async () => {
    await emulateMedia({ reducedMotion: 'no-preference' });
    const host = await mountWidget({ body: BODY });
    expect(duration(host, host.fab), 'FAB').toBe(0.15);

    const panel = await host.openPanel();
    const { details, chevron, dot } = parts(panel);
    expect(duration(host, chevron), 'chevron').toBe(0.15);
    expect(duration(host, dot), 'stage dot').toBe(0.15);
    // Proof that the check above sees a real transition: the chevron's flip
    // starts one.
    details.open = false;
    expect(chevron.getAnimations()).toHaveLength(1);
  });
});
