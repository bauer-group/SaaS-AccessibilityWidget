import { describe, expect, it } from 'vitest';
import type { WidgetState } from '../../src/types/index.js';
import { mountWidget } from './helpers.js';

/** Past the latest moment of the idle-time core warm-up (requestIdleCallback timeout 2 s). */
const afterWarmUp = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 2500));

describe('state and loading in a real browser', () => {
  // V1-03: CSS initialFeatures need neither the core nor storage (§ 25 TDDDG).
  it('applies CSS initialFeatures without loading the core or storing anything', async () => {
    const host = await mountWidget({
      config: { initialFeatures: { highlightLinks: true } },
      body: '<main><a id="link" href="#x">Host link</a></main>',
    });
    const link = host.doc.getElementById('link')!;
    expect(host.doc.documentElement.getAttribute('data-aw-highlight-links')).toBe('1');
    expect(host.win.getComputedStyle(link).textDecorationLine).toBe('underline');
    await afterWarmUp();
    expect(host.doc.querySelector('script[src*="accessibility-widget-core"]')).toBeNull();
    expect(localStorage.getItem(host.storageKey)).toBeNull();
  });

  // `true` left the level at its default, so none of these showed.
  it('shows initialFeatures with levels at their first step, before the core loads', async () => {
    const host = await mountWidget({
      config: {
        initialFeatures: {
          fontSize: true,
          lineHeight: true,
          letterSpacing: true,
          contrast: true,
          saturation: true,
        },
      },
      body: '<main><p id="text" style="font-size: 20px">Host text</p></main>',
    });
    const text = host.win.getComputedStyle(host.doc.getElementById('text')!);
    expect(host.win.getComputedStyle(host.doc.body).zoom).toBe('1.2');
    // Relative to the font size, which some engines report with the zoom.
    const size = parseFloat(text.fontSize);
    expect(parseFloat(text.lineHeight) / size).toBeCloseTo(1.8, 2);
    expect(parseFloat(text.letterSpacing) / size).toBeCloseTo(0.05, 2);
    const { filter } = host.win.getComputedStyle(host.doc.documentElement);
    expect(filter).toContain('contrast(1.5)');
    expect(filter).toContain('saturate(0.5)');
    expect(host.doc.querySelector('script[src*="accessibility-widget-core"]')).toBeNull();
    expect(localStorage.getItem(host.storageKey)).toBeNull();
  });

  // ARCH-06: reading mask and guide come back after a reload, without the panel.
  it('restores a stored reading mask and guide without opening the panel', async () => {
    const host = await mountWidget({
      state: { features: { readingMask: true, readingGuide: true } as WidgetState['features'] },
    });
    await expect
      .poll(() => host.ui.querySelector('.aw-reading-mask'), { timeout: 10_000 })
      .not.toBeNull();
    expect(host.ui.querySelector('.aw-reading-guide')).not.toBeNull();
    // widget.css arrives with the core: the overlay is fixed and lets clicks through.
    const el = host.ui.querySelector('.aw-reading-mask')!;
    await expect.poll(() => host.win.getComputedStyle(el).position).toBe('fixed');
    expect(host.win.getComputedStyle(el).pointerEvents).toBe('none');
    expect(host.panel()).toBeNull();
  });

  it('loads the core for initialFeatures only the core applies, still storing nothing', async () => {
    const host = await mountWidget({ config: { initialFeatures: { readingGuide: true } } });
    await expect
      .poll(() => host.ui.querySelector('.aw-reading-guide'), { timeout: 10_000 })
      .not.toBeNull();
    expect(localStorage.getItem(host.storageKey)).toBeNull();
  });
});
