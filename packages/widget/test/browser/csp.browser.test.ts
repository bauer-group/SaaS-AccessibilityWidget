/**
 * The widget under a strict Content Security Policy with Trusted Types
 * enforcement (SEC-02), in all three engines: style-src without
 * 'unsafe-inline' must not block the critical CSS (a constructed stylesheet)
 * or the configured values (CSSOM custom properties), and the core script URL
 * must pass the "accessibility-widget" policy. The policy is a <meta> CSP,
 * which covers these directives like the header; scripts allow 'unsafe-inline'
 * for the mount's inline config (nonces are covered by the CDN e2e).
 */
import { describe, expect, it } from 'vitest';
import type { WidgetConfig } from '../../src/types/index.js';
import { isPlainColor } from '../../src/shared/config.js';
import { emulateMedia, mountWidget, nextFrame, type Host, type MountOptions } from './helpers.js';

// The test server's origin instead of 'self': Firefox does not match 'self'
// against the inherited origin of a srcdoc frame.
const SELF = location.origin;
const CSP =
  `default-src ${SELF}; script-src ${SELF} 'unsafe-inline'; style-src ${SELF}; ` +
  "require-trusted-types-for 'script'; trusted-types accessibility-widget";

type CspWindow = Host['win'] & { __csp: string[]; __awErrors: unknown[] };

/** Mount under the strict policy, recording violations and widget errors. */
async function mountStrict(config: WidgetConfig = {}, opts: MountOptions = {}) {
  const host = await mountWidget({
    ...opts,
    config,
    head:
      `<meta http-equiv="Content-Security-Policy" content="${CSP}">` +
      '<script>window.__csp=[];window.__awErrors=[];' +
      "document.addEventListener('securitypolicyviolation',function(e){" +
      "__csp.push(e.effectiveDirective+' '+e.blockedURI)});" +
      "document.addEventListener('accessibility-widget:error',function(e){" +
      '__awErrors.push(e.detail)})</script>',
  });
  return { host, win: host.win as CspWindow };
}

describe('strict CSP + Trusted Types (SEC-02)', () => {
  it('styles the FAB, opens the panel and applies a feature without a violation', async () => {
    const { host, win } = await mountStrict({
      primaryColor: 'rgb(200, 0, 0)',
      zIndex: 77,
      offset: { x: 40, y: 32 },
    });
    const fab = win.getComputedStyle(host.fab);
    expect(fab.backgroundColor).toBe('rgb(200, 0, 0)');
    expect(fab.zIndex).toBe('77');
    expect([fab.right, fab.bottom]).toEqual(['40px', '32px']);

    const panel = await host.openPanel();
    await host.locate(panel.querySelector('[data-feature="grayscale"]')!).click();
    await expect
      .poll(() => win.getComputedStyle(host.doc.documentElement).filter)
      .toContain('grayscale(1)');
    expect(win.__csp).toEqual([]);
    expect(win.__awErrors).toEqual([]);
  });

  // SEC-07: the colour used to be interpolated into the stylesheet.
  it('keeps the default colour for a malformed primaryColor, injecting nothing', async () => {
    const { host, win } = await mountStrict({ primaryColor: 'red}body{display:none' });
    expect(win.getComputedStyle(host.fab).backgroundColor).toBe('rgb(0, 88, 163)');
    expect(win.getComputedStyle(host.doc.body).display).toBe('block');
  });

  // SEC-07: set unchecked, url() fetched an image and a word made the FAB
  // transparent; a set but invalid custom property ignores the var() default.
  it('keeps the default colour for a primaryColor that is no colour', async () => {
    for (const primaryColor of ['url(/aw-beacon.png)', 'notacolor']) {
      const { host, win } = await mountStrict({ primaryColor });
      const fab = win.getComputedStyle(host.fab);
      expect(fab.backgroundColor, primaryColor).toBe('rgb(0, 88, 163)');
      expect(fab.backgroundImage, primaryColor).toBe('none');
      const urls = win.performance.getEntriesByType('resource').map((e) => e.name);
      expect(urls.filter((u) => u.includes('aw-beacon'))).toEqual([]);
    }
  });

  // SEC-07: a substitution function is valid at parse time for any
  // property, so CSS.supports('color') accepts it whatever its arguments, and
  // the FAB's background shorthand loaded the url() of a var() fallback: a
  // request that only img-src restricts.
  it('keeps the default colour for a substitution function, loading nothing', async () => {
    for (const primaryColor of [
      'var(--x,url(/aw-beacon.png))',
      'v\\61r(--x,url(/aw-beacon.png))',
    ]) {
      const { host, win } = await mountStrict({ primaryColor });
      const fab = win.getComputedStyle(host.fab);
      expect(fab.backgroundColor, primaryColor).toBe('rgb(0, 88, 163)');
      expect(fab.backgroundImage, primaryColor).toBe('none');
      // After a rendering update the FAB's image request would be under way;
      // a later request to the same server completing stands for it.
      await nextFrame(win);
      await new Promise((resolve) => {
        const img = new win.Image();
        img.onload = img.onerror = resolve;
        img.src = '/aw-sentinel.png';
      });
      const urls = win.performance.getEntriesByType('resource').map((e) => e.name);
      expect(urls.filter((u) => u.includes('aw-sentinel'))).toHaveLength(1);
      expect(
        urls.filter((u) => u.includes('aw-beacon')),
        primaryColor,
      ).toEqual([]);
    }
  });

  // SEC-07: the check of loader and core against this engine's parser.
  it('accepts plain colours and rejects substitution functions and escapes', () => {
    const plain = [
      '#0058a3',
      'rebeccapurple',
      'rgb(0 0 0 / .5)',
      'hsl(210 100% 32%)',
      'oklch(0.7 0.2 250)',
      'color-mix(in srgb, red 50%, blue)',
      'light-dark(#000, #fff)',
      'transparent',
      'currentcolor',
    ];
    const substituted = [
      'var(--x,url(/p.png))',
      'VAR(--x,url(/p.png))',
      'v\\61r(--x,url(/p.png))',
      'env(x,url(/p.png))',
      'attr(data-x type(<color>),red)',
      'if(media(print):red;else:blue)',
      'color-mix(in srgb, var(--x), red)',
      'rgb(from var(--x) r g b)',
      '--f(url(/p.png))',
    ];
    for (const color of plain) expect(isPlainColor(color), color).toBe(true);
    for (const color of substituted) expect(isPlainColor(color), color).toBe(false);
  });

  // ARCH-03: no element, no request; the constructed sheet needs no style-src.
  it('lets the prepaint script apply the stored settings without a violation', async () => {
    const { host, win } = await mountStrict(
      {},
      { prepaint: true, state: { features: { grayscale: true } } as never },
    );
    expect(host.headProbe.filter).toContain('grayscale(1)');
    expect(win.getComputedStyle(host.fab).position).toBe('fixed');
    await host.openPanel();
    expect(win.__csp).toEqual([]);
    expect(win.__awErrors).toEqual([]);
  });

  it('hides the FAB in print unless hideOnPrint is false', async () => {
    const hidden = (await mountStrict()).host;
    const kept = (await mountStrict({ hideOnPrint: false })).host;
    await emulateMedia({ media: 'print' });
    expect(hidden.win.getComputedStyle(hidden.fab).display).toBe('none');
    expect(kept.win.getComputedStyle(kept.fab).display).toBe('flex');
  });
});
