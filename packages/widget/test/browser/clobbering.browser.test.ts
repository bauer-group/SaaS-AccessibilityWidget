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
import { mountWidget } from './helpers.js';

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
});
