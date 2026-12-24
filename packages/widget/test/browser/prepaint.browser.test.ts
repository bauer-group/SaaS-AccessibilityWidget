/**
 * Settings before first paint (ARCH-03), in all three engines. host.headProbe
 * records what <html> carried at the end of <head>, before the body was
 * parsed and so before the engine could paint it. The documented deferred
 * loader runs only after parsing; the prepaint script and a loader tag in
 * <head> apply the stored settings before that.
 */
import { describe, expect, it } from 'vitest';
import type { WidgetState } from '../../src/types/index.js';
import { mountWidget, type Host } from './helpers.js';

const STATE = {
  features: { grayscale: true, fontSize: true },
  fontSizeLevel: 1.4,
} as unknown as Partial<WidgetState>;

/** What STATE puts on <html>, in the order host-effects.ts sets it. */
const APPLIED = ['data-aw-font-scale=1.4', 'data-aw-grayscale=1', 'data-aw-filter=1'];

const filterOf = (host: Host): string => host.win.getComputedStyle(host.doc.documentElement).filter;

describe('settings before first paint (ARCH-03)', () => {
  it('are not there yet with only the deferred loader', async () => {
    const host = await mountWidget({ state: STATE });
    expect(host.headProbe).toMatchObject({ body: false, attrs: [], filter: 'none' });
    // Applied once the loader ran, after parsing.
    expect(filterOf(host)).toContain('grayscale(1)');
  });

  it('are applied by the prepaint script, and the loader adds only the FAB', async () => {
    const host = await mountWidget({ state: STATE, prepaint: true });
    expect(host.headProbe.body).toBe(false);
    expect(host.headProbe.attrs).toEqual(APPLIED);
    expect(host.headProbe.filter).toContain('grayscale(1)');
    // The prepaint script's host rules; the loader's FAB rules are in the
    // widget's shadow root (PLAT-04).
    expect(host.doc.adoptedStyleSheets).toHaveLength(1);
    expect(host.ui.adoptedStyleSheets.length).toBeGreaterThan(0);
    expect(host.win.getComputedStyle(host.fab).position).toBe('fixed');
    await host.openPanel();
  });

  it('are applied by a loader tag in <head>', async () => {
    const host = await mountWidget({ state: STATE, loaderInHead: true });
    expect(host.headProbe.body).toBe(false);
    expect(host.headProbe.attrs).toEqual(APPLIED);
    expect(host.headProbe.filter).toContain('grayscale(1)');
    expect(host.doc.adoptedStyleSheets).toHaveLength(1);
    expect(host.win.getComputedStyle(host.fab).position).toBe('fixed');
  });

  // SEC-02: named access lets markup define the flag the prepaint script
  // sets. The loader must not take it for the script and leave out rules.
  it('ignores a prepaint flag that markup defines', async () => {
    const host = await mountWidget({
      state: STATE,
      body: '<img name="__accessibilityWidgetPrepaint" alt=""><main><h1>Host page</h1></main>',
    });
    const flag: unknown = (host.win as unknown as Record<string, unknown>)
      .__accessibilityWidgetPrepaint;
    expect(Object.prototype.toString.call(flag)).toBe('[object HTMLImageElement]');
    expect(host.doc.adoptedStyleSheets).toHaveLength(1);
    expect(host.win.getComputedStyle(host.fab).position).toBe('fixed');
    expect(filterOf(host)).toContain('grayscale(1)');
  });

  // SEC-02: a prototype-pollution bug elsewhere on the page can put the
  // flags on Object.prototype, which window inherits. Taken for them, the
  // loader left out the host rules (no setting showed an effect) or did
  // not boot at all.
  it('ignores flags that a polluted Object.prototype carries', async () => {
    const { version } = (await mountWidget()).win.AccessibilityWidget!;
    const host = await mountWidget({
      state: STATE,
      head:
        '<script>Object.prototype.__accessibilityWidgetLoaded=true;' +
        `Object.prototype.__accessibilityWidgetPrepaint=${JSON.stringify(version)}</script>`,
    });
    expect(host.doc.adoptedStyleSheets).toHaveLength(1);
    expect(filterOf(host)).toContain('grayscale(1)');
    expect(host.win.AccessibilityWidget!.version).toBe(version);
  });
});
