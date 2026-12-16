/**
 * The widget's lifecycle on pages that outlive it (PLAT-11): destroy()
 * removes every trace of it, and mount() or the loader script run again
 * brings it back with the settings stored by then.
 */
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget, stubSpeech, type Host } from './helpers.js';

/** Everything the widget puts into <body>. */
const WIDGET_UI = '[data-aw-fab],[data-aw-panel],.aw-reading-mask,.aw-reading-guide';
const MAIN = '<h1>Host page</h1><p id="spin">Host content.</p>';

const filterOf = (host: Host): string => host.win.getComputedStyle(host.doc.documentElement).filter;

/** The FAB as rendered now: a mount renders a new one. */
const fabOf = (host: Host): HTMLButtonElement | null => host.doc.querySelector('[data-aw-fab]');

describe('destroy() (PLAT-11)', () => {
  it('leaves the page without any widget trace', async () => {
    const host = await mountWidget({
      config: { primaryColor: '#123456', zIndex: 9, offset: { x: 5, y: 6 }, hideOnPrint: false },
      state: {
        features: { grayscale: true, fontSize: true, readingMask: true, pauseAnimations: true },
        fontSizeLevel: 1.4,
      } as never,
      // A script-driven animation, which pause animations pauses.
      body:
        `<main>${MAIN}</main><script>document.getElementById('spin')` +
        '.animate([{opacity:0},{opacity:1}],{duration:100000})</script>',
    });
    const [animation] = host.doc.getElementById('spin')!.getAnimations();
    const speech = stubSpeech(host);
    const panel = await host.openPanel();
    panel.querySelector<HTMLElement>('[data-feature="tts"]')!.focus();
    await userEvent.keyboard('{Enter}');
    expect(speech.spoken.length).toBeGreaterThan(0);
    expect(animation!.playState).toBe('paused');
    expect(host.doc.querySelector('.aw-reading-mask')).not.toBeNull();
    const cancels = speech.cancels;

    host.win.AccessibilityWidget!.destroy();
    const html = host.doc.documentElement;
    expect(Array.from(html.attributes, (a) => `${a.name}=${a.value}`)).toEqual(host.headProbe.root);
    expect(host.doc.head.innerHTML).toBe(host.headProbe.head);
    expect(host.doc.adoptedStyleSheets).toHaveLength(0);
    expect(host.doc.querySelector(WIDGET_UI)).toBeNull();
    expect(Array.from(host.doc.body.children, (el) => el.localName)).toEqual([
      'main',
      'script',
      'script',
    ]);
    expect(host.doc.querySelector('main')!.innerHTML).toBe(MAIN);
    expect(filterOf(host)).toBe('none');
    expect(host.win.getComputedStyle(host.doc.body).zoom).toBe('1');
    // Speech stopped, the paused animation runs again.
    expect(speech.cancels).toBeGreaterThan(cancels);
    expect(animation!.playState).toBe('running');
  });

  it('comes back with mount() and with the loader script run again', async () => {
    const host = await mountWidget({ state: { features: { grayscale: true } as never } });
    const api = host.win.AccessibilityWidget!;
    api.destroy();
    expect(filterOf(host)).toBe('none');

    // The visitor changed a setting meanwhile, in another tab.
    localStorage.setItem(
      host.storageKey,
      JSON.stringify({ oversized: false, features: { invertColors: true } }),
    );
    api.mount();
    expect(filterOf(host)).toContain('invert(1)');
    const fab = fabOf(host)!;
    expect(fab).not.toBe(host.fab);
    await host.locate(fab).click();
    await expect.poll(() => host.panel(), { timeout: 10_000 }).not.toBeNull();
    // Styled: destroy() removed the stylesheet, the open requested it again.
    await expect
      .poll(() => host.win.getComputedStyle(host.panel()!).boxSizing, { timeout: 10_000 })
      .toBe('border-box');

    api.destroy();
    expect(fabOf(host)).toBeNull();
    const script = host.doc.createElement('script');
    script.src = new URL('/accessibility-widget-loader.min.js', location.origin).href;
    await new Promise((resolve) => {
      script.onload = resolve;
      host.doc.body.append(script);
    });
    expect(host.win.AccessibilityWidget).toBe(api);
    expect(host.doc.querySelectorAll('[data-aw-fab]')).toHaveLength(1);
    expect(filterOf(host)).toContain('invert(1)');
  });
});
