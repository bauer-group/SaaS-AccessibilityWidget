/**
 * DOM clobbering of window.AccessibilityWidgetConfig (SEC-02), with the
 * engines' real named access. On a page that sets no config, injected markup
 * alone defines the global: two <a id="AccessibilityWidgetConfig"> make it an
 * HTMLCollection (Chromium, WebKit) whose named item corePath stringifies to
 * its href. The loader must not take that for a config, or it would add the
 * injected URL as a script (with the page's CSP nonce).
 */
import { describe, expect, it, onTestFinished } from 'vitest';
import { server } from 'vitest/browser';
import { HOST_TAG, mountWidget } from './helpers.js';

const EVIL = 'https://evil.example/x.js';

describe('DOM-clobbered config (SEC-02)', () => {
  it('ignores a config defined by markup and loads the default core', async () => {
    const host = await mountWidget({
      body:
        // The mount sets a config; remove it so only the markup defines the global.
        '<script>delete window.AccessibilityWidgetConfig</script>' +
        '<a id="AccessibilityWidgetConfig"></a>' +
        `<a id="AccessibilityWidgetConfig" name="corePath" href="${EVIL}"></a>` +
        '<main><h1>Host page</h1></main>',
    });
    // Without a config the loader uses the default storage key.
    onTestFinished(() => host.win.localStorage.removeItem('accessibility-widget'));

    const clobbered = (host.win as unknown as Record<string, { corePath?: unknown }>)
      .AccessibilityWidgetConfig;
    if (server.browser === 'firefox') {
      // Firefox resolves a repeated id to the first element, not a collection.
      expect(Object.prototype.toString.call(clobbered)).toBe('[object HTMLAnchorElement]');
    } else {
      expect(Object.prototype.toString.call(clobbered)).toBe('[object HTMLCollection]');
      expect(String(clobbered!.corePath)).toBe(EVIL);
    }

    await host.openPanel();
    const scripts = Array.from(host.doc.querySelectorAll<HTMLScriptElement>('script[src]'));
    expect(scripts.map((s) => s.src)).not.toContain(EVIL);
    expect(scripts.some((s) => s.src.endsWith('/accessibility-widget-core.min.js'))).toBe(true);
  });

  // Document named properties override built-ins: an injected
  // <img name="currentScript"> stands in for document.currentScript, and the
  // loader would derive the core URL from its src.
  it('ignores an injected currentScript when deriving the core URL', async () => {
    const evilLoader = 'https://evil.example/accessibility-widget-loader.min.js';
    const host = await mountWidget({
      body: `<img name="currentScript" alt="" src="${evilLoader}"><main><h1>Host page</h1></main>`,
    });
    const shadowed: unknown = host.doc.currentScript;
    expect(Object.prototype.toString.call(shadowed)).toBe('[object HTMLImageElement]');

    await host.openPanel();
    const srcs = Array.from(
      host.doc.querySelectorAll<HTMLScriptElement>('script[src]'),
      (s) => s.src,
    );
    expect(srcs.filter((s) => s.includes('evil.example'))).toEqual([]);
    expect(srcs.some((s) => s.startsWith(location.origin) && s.endsWith('-core.min.js'))).toBe(
      true,
    );
  });

  // PLAT-04: the widget's IDs and ARIA relations live in its shadow root.
  // Markup with the same IDs, or a look-alike host with a declarative shadow
  // root and a FAB of its own, cannot take them over: the core gets the
  // shadow root from the loader and never looks for it in the page. The
  // widget adds no id or name to the page (no global by named access).
  it('keeps its IDs and relations in its own shadow root', async () => {
    const host = await mountWidget({
      body:
        `<${HOST_TAG}><template shadowrootmode="open">` +
        `<button data-aw-fab id="aw-panel">Fake FAB</button></template></${HOST_TAG}>` +
        '<button data-aw-fab id="aw-panel">Fake</button><h2 id="aw-panel-title">Fake title</h2>' +
        '<main><h1>Host page</h1></main>',
    });
    const [lookAlike, real] = Array.from(host.doc.querySelectorAll(HOST_TAG));
    expect(lookAlike!.shadowRoot).not.toBeNull();
    expect(real).toBe(host.ui.host);
    expect(real!.attributes).toHaveLength(0);

    const panel = await host.openPanel();
    expect(panel.previousElementSibling).toBe(host.fab);
    expect(host.ui.getElementById(host.fab.getAttribute('aria-controls')!)).toBe(panel);
    expect(host.ui.getElementById(panel.getAttribute('aria-labelledby')!)!.textContent).toBe(
      'Accessibility',
    );
    await expect.element(host.input.getByRole('dialog', { name: 'Accessibility' })).toBeVisible();
    // The look-alikes are untouched, the page's own IDs its own.
    const fake = host.doc.getElementById('aw-panel')!;
    expect(fake.textContent).toBe('Fake');
    for (const el of [fake, lookAlike!.shadowRoot!.querySelector('[data-aw-fab]')!]) {
      expect(el.hasAttribute('aria-expanded')).toBe(false);
      expect(el.nextElementSibling).not.toBe(panel);
    }
  });

  // A cross-origin frame named like the global reads "[object Object]", but
  // reading any property from it throws: the loader must still render.
  it('renders the FAB with a cross-origin frame named like the config', async () => {
    const host = await mountWidget({
      body:
        '<script>delete window.AccessibilityWidgetConfig</script>' +
        '<iframe name="AccessibilityWidgetConfig" sandbox srcdoc="x" title="x"></iframe>' +
        '<script>try{window.__tag=Object.prototype.toString.call(window.AccessibilityWidgetConfig);' +
        'void window.AccessibilityWidgetConfig.position;window.__throws=false}' +
        'catch(e){window.__throws=true}</script>' +
        '<main><h1>Host page</h1></main>',
    });
    onTestFinished(() => host.win.localStorage.removeItem('accessibility-widget'));
    const probe = host.win as unknown as { __tag: string; __throws: boolean };
    expect([probe.__tag, probe.__throws]).toEqual(['[object Object]', true]);
    expect(host.fab.className).toContain('aw-fab--bottom-right');
    await host.openPanel();
  });
});
