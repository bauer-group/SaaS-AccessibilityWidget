/**
 * The widget's lifecycle on pages that outlive it (PLAT-11): it comes back
 * when single-page navigation replaces or empties <body>, destroy()
 * removes every trace of it, and mount() or the loader script run again
 * brings it back with the settings stored by then.
 */
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { HOST_TAG, mountWidget, nextFrame, stubSpeech, type Host } from './helpers.js';

const MAIN = '<h1>Host page</h1><p id="spin">Host content.</p>';

const filterOf = (host: Host): string => host.win.getComputedStyle(host.doc.documentElement).filter;

/** The FAB as rendered now: a mount renders a new one. */
const fabOf = (host: Host): HTMLButtonElement | null => host.ui.querySelector('[data-aw-fab]');

describe('destroy() (PLAT-11)', () => {
  it('leaves the page without any widget trace', async () => {
    const host = await mountWidget({
      config: { primaryColor: '#123456', zIndex: 9, offset: { x: 5, y: 6 }, hideOnPrint: false },
      state: {
        features: { grayscale: true, fontSize: true, readingMask: true },
        fontSizeLevel: 1.4,
      } as never,
      body: `<main>${MAIN}</main>`,
    });
    // A script-driven animation, which pause animations pauses.
    const animation = host.doc
      .getElementById('spin')!
      .animate([{ opacity: 0 }, { opacity: 1 }], { duration: 100_000 });
    await animation.ready;
    const speech = stubSpeech(host);
    const panel = await host.openPanel();
    await host.win.AccessibilityWidget!.set('pauseAnimations', true);
    expect(animation.playState).toBe('paused');
    panel.querySelector<HTMLElement>('[data-feature="tts"]')!.focus();
    await userEvent.keyboard('{Enter}');
    expect(speech.spoken.length).toBeGreaterThan(0);
    expect(host.ui.querySelector('.aw-reading-mask')).not.toBeNull();
    const cancels = speech.cancels;

    host.win.AccessibilityWidget!.destroy();
    const html = host.doc.documentElement;
    expect(Array.from(html.attributes, (a) => `${a.name}=${a.value}`)).toEqual(host.headProbe.root);
    expect(host.doc.head.innerHTML).toBe(host.headProbe.head);
    expect(host.doc.adoptedStyleSheets).toHaveLength(0);
    // The shadow host, which holds FAB, panel and reading aids (PLAT-04).
    expect(host.doc.querySelector(HOST_TAG)).toBeNull();
    expect(Array.from(host.doc.body.children, (el) => el.localName)).toEqual(['main', 'script']);
    expect(host.doc.querySelector('main')!.innerHTML).toBe(MAIN);
    expect(filterOf(host)).toBe('none');
    expect(host.win.getComputedStyle(host.doc.body).zoom).toBe('1');
    // Speech stopped, the paused animation runs again.
    expect(speech.cancels).toBeGreaterThan(cancels);
    expect(animation.playState).toBe('running');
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
    expect(host.ui.querySelectorAll('[data-aw-fab]')).toHaveLength(1);
    expect(filterOf(host)).toContain('invert(1)');
  });

  it('brings back what only the loaded core applies, with mount() and the loader run again', async () => {
    const host = await mountWidget({
      state: { features: { readingMask: true, readingGuide: true } as never },
      body: `<main>${MAIN}</main>`,
    });
    const api = host.win.AccessibilityWidget!;
    // The loader warms the core for the reading aids, which only it applies.
    await expect
      .poll(() => host.ui.querySelector('.aw-reading-mask'), { timeout: 10_000 })
      .not.toBeNull();
    const animation = host.doc
      .getElementById('spin')!
      .animate([{ opacity: 0 }, { opacity: 1 }], { duration: 100_000 });
    await animation.ready;
    await api.set('pauseAnimations', true);
    expect(animation.playState).toBe('paused');
    const aidsBack = (): void => {
      expect(host.ui.querySelector('.aw-reading-mask')).not.toBeNull();
      expect(host.ui.querySelector('.aw-reading-guide')).not.toBeNull();
      expect(animation.playState).toBe('paused');
    };

    api.destroy();
    expect(host.ui.querySelector('.aw-reading-mask,.aw-reading-guide')).toBeNull();
    expect(animation.playState).toBe('running');
    api.mount();
    aidsBack();

    api.destroy();
    expect(animation.playState).toBe('running');
    const script = host.doc.createElement('script');
    script.src = new URL('/accessibility-widget-loader.min.js', location.origin).href;
    await new Promise((resolve) => {
      script.onload = resolve;
      host.doc.body.append(script);
    });
    aidsBack();
  });
});

/** A new <body> in place of the current one, as Turbo Drive swaps it. */
function replaceBody(host: Host): HTMLElement {
  const body = host.doc.createElement('body');
  const main = body.appendChild(host.doc.createElement('main'));
  main.textContent = 'Next page';
  host.doc.body.replaceWith(body);
  return body;
}

/**
 * Astro's view transition swap (swapRootAttributes, swapHeadElements,
 * swapBodyElement in its swap-functions.ts): every attribute of <html>
 * replaced by the next page's, the <head> elements that page lacks removed
 * (the widget's), then <body> replaced.
 */
function astroSwap(host: Host): HTMLElement {
  const html = host.doc.documentElement;
  for (const a of Array.from(html.attributes)) html.removeAttribute(a.name);
  html.lang = 'en';
  for (const el of host.doc.head.querySelectorAll('script[src*="-core"]')) {
    el.remove();
  }
  return replaceBody(host);
}

describe('single-page navigation (PLAT-11)', () => {
  it('brings back the FAB and the open panel when the host replaces <body>', async () => {
    const host = await mountWidget({ state: { features: { grayscale: true } as never } });
    const panel = await host.openPanel();
    const body = replaceBody(host);
    await expect.poll(() => host.ui.host.parentNode).toBe(body);
    expect(host.fab.nextSibling).toBe(panel);
    expect(panel.matches(':popover-open')).toBe(true);
    expect(host.win.getComputedStyle(panel).display).not.toBe('none');
    // Still the panel it was: its controls work.
    await host.locate(panel.querySelector('.aw-close')!).click();
    await expect.poll(() => host.panel()).toBeNull();
    expect(host.fab.getAttribute('aria-expanded')).toBe('false');
  });

  it("puts back what Astro's swap resets on <html> and drops from <head>", async () => {
    const host = await mountWidget({
      config: { primaryColor: '#123456' },
      state: { features: { grayscale: true, readingMask: true } as never },
    });
    const panel = await host.openPanel();
    const html = host.doc.documentElement;
    const body = astroSwap(host);
    expect(filterOf(host)).toBe('none');
    await expect.poll(() => host.ui.host.parentNode).toBe(body);
    expect(filterOf(host)).toContain('grayscale(1)');
    expect(html.style.getPropertyValue('--aw-primary')).toBe('#123456');
    expect(host.win.getComputedStyle(host.fab).backgroundColor).toBe('rgb(18, 52, 86)');
    expect(host.ui.querySelector('.aw-reading-mask')!.parentNode).toBe(host.ui);
    expect(panel.matches(':popover-open')).toBe(true);
    // The widget CSS lives in the shadow root (PLAT-04): the swap of <head>
    // cannot drop it.
    expect(host.win.getComputedStyle(panel).boxSizing).toBe('border-box');
  });

  it('puts the FAB back into an emptied <body> once, and then rests', async () => {
    const host = await mountWidget();
    let inserted = 0;
    new host.win.MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) if (n === host.ui.host) inserted += 1;
    }).observe(host.doc.body, { childList: true });
    // As htmx swaps a boosted page: the children of <body> replaced.
    host.doc.body.replaceChildren(host.doc.createElement('main'));
    for (let i = 0; i < 5; i++) await nextFrame(host.win);
    expect(inserted).toBe(1);
    expect(host.ui.host.parentNode).toBe(host.doc.body);
  });
});

describe('settings across tabs (PLAT-11)', () => {
  it('follows a change made in another page of the origin, and writes nothing back', async () => {
    // Two host pages on one storage key; a storage event reaches every
    // other same-origin page, an iframe as a tab.
    const storageKey = `aw-browser-sync-${Math.random().toString(36).slice(2, 8)}`;
    const a = await mountWidget({ config: { storageKey } });
    const b = await mountWidget({ config: { storageKey } });
    const panel = await b.openPanel();
    const writes: string[] = [];
    const proto = b.win.Storage.prototype;
    for (const m of ['setItem', 'removeItem', 'clear'] as const) {
      const original = proto[m] as (...args: unknown[]) => unknown;
      proto[m] = function (this: Storage, ...args: unknown[]) {
        writes.push(m);
        return original.apply(this, args);
      } as never;
    }
    let echoes = 0;
    a.win.addEventListener('storage', (e) => {
      if (e.key === storageKey) echoes += 1;
    });

    await a.win.AccessibilityWidget!.set('grayscale', true);
    await expect.poll(() => filterOf(b)).toContain('grayscale(1)');
    const tile = panel.querySelector('[data-feature="grayscale"]')!;
    expect(tile.getAttribute('aria-checked')).toBe('true');
    await a.win.AccessibilityWidget!.setLocale('de');
    await expect.poll(() => panel.getAttribute('lang')).toBe('de');
    // The FAB's name follows the language too (WCAG 3.1.2).
    expect([b.fab.lang, b.fab.getAttribute('aria-label')]).toEqual([
      'de',
      'Einstellungen zur Barrierefreiheit',
    ]);
    expect(b.fab.getAttribute('aria-expanded')).toBe('true');
    for (let i = 0; i < 3; i++) await nextFrame(b.win);
    expect(writes).toEqual([]);
    expect(echoes).toBe(0);
  });
});
