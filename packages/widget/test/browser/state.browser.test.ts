import { describe, expect, it } from 'vitest';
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
});
