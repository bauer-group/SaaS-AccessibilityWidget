import { describe, it, expect } from 'vitest';
import { FAB_CSS, HOST_CSS } from '../src/styles/critical.js';

/** The whole critical CSS: host rules for the document, FAB rules for the shadow root. */
const CRITICAL_CSS = HOST_CSS + FAB_CSS;

describe('critical CSS', () => {
  // PLAT-02: no rule may apply without an active-feature attribute.
  it('keys every host rule on an active-feature attribute', () => {
    const css = HOST_CSS;
    expect(css).not.toContain('data-aw-instant');
    const hostRules = css.split('}').filter(Boolean);
    expect(hostRules.length).toBeGreaterThan(0);
    for (const rule of hostRules) expect(rule).toMatch(/^html\[data-aw-[a-z-]+/);
  });

  // PLAT-04: the widget's UI is in a shadow root, out of reach of the host
  // rules, which need no exclusions for it; the FAB rules style only it.
  it('splits into host rules for the page and FAB rules for the shadow root', () => {
    expect(HOST_CSS).not.toMatch(/\.aw-|data-aw-panel|data-aw-fab|:host/);
    expect(FAB_CSS).not.toContain('html[');
    expect(FAB_CSS.startsWith(':host{')).toBe(true);
  });

  // PLAT-04: the page cannot style the shadow host or pass its typography,
  // cursor or visibility on, and the host adds no box to the page.
  it('resets the shadow host from inside, with no box and the body zoom undone', () => {
    expect(FAB_CSS).toContain(
      ':host{all:initial!important;display:contents!important;zoom:var(--aw-unzoom,1)!important}',
    );
  });

  it('scales host text once via zoom on <body>, never via a nested font-size', () => {
    const css = CRITICAL_CSS;
    expect(css).toContain(
      'html[data-aw-font-scale]:not([data-aw-font-mode=rem]) body{zoom:var(--aw-font-scale)}',
    );
    // The one font-size rule is rem mode's, on <html> only (PLAT-02).
    expect(css.match(/[^}]*\{[^}]*font-size[^}]*\}/g)).toEqual([
      'html[data-aw-font-mode=rem][data-aw-font-scale]{font-size:calc(var(--aw-root-fs)*var(--aw-font-scale))}',
    ]);
  });

  // The easierToSee profile (fontSizeLevel 1.4) once exploded the panel
  // layout. The widget's own UI counter-zooms back to 100 %: its shadow
  // host reads --aw-unzoom, set in zoom mode only (PLAT-04).
  it('keeps the panel, FAB and overlays at 100 % while the host is zoomed', () => {
    expect(HOST_CSS).toContain(
      'html[data-aw-font-scale]:not([data-aw-font-mode=rem]){--aw-unzoom:calc(1/var(--aw-font-scale))}',
    );
    expect(FAB_CSS).toContain('zoom:var(--aw-unzoom,1)!important');
  });

  // FEAT-14: running text to the start of the line.
  it('aligns running text to the start', () => {
    expect(HOST_CSS).toContain(
      'html[data-aw-text-align] :where(p,li,dd,dt,blockquote,figcaption,caption,h1,h2,h3,h4,h5,h6){text-align:start!important}',
    );
  });

  // FEAT-14: content images go transparent, background images go.
  it('hides images and background images', () => {
    expect(HOST_CSS).toContain(
      'html[data-aw-hide-images] :is(img,[role=img]){opacity:0!important}',
    );
    expect(HOST_CSS).toContain('html[data-aw-hide-images] *{background-image:none!important}');
  });

  it('applies spacing with zero specificity', () => {
    const css = HOST_CSS;
    expect(css).toMatch(
      /html\[data-aw-line-height\] :where\([^)]*\)\{line-height:var\(--aw-line-height\)!important\}/,
    );
    expect(css).toContain('{letter-spacing:var(--aw-letter-spacing)!important}');
  });

  // PLAT-09: read aloud takes rendered text; aria-hidden content is hidden
  // while it does (a rule of widget.css up to 1.x).
  it('hides aria-hidden content while the text to read is taken', () => {
    expect(HOST_CSS).toContain(
      'html[data-aw-reading] :is([aria-hidden=true],[aria-hidden=true] *){visibility:hidden!important}',
    );
  });

  // PLAT-03: colour features no longer overwrite each other's filter.
  it('builds one filter chain on <html> and re-inverts media only when it inverts', () => {
    const css = CRITICAL_CSS;
    const filterRules = css.split('}').filter((r) => /\{filter:/.test(r));
    expect(filterRules).toEqual([
      'html[data-aw-filter]{filter:var(--aw-fc,contrast(1)) var(--aw-fs,saturate(1)) var(--aw-fg,grayscale(0)) var(--aw-fi,invert(0))',
      'html[data-aw-filter=invert] :is(img,video,canvas,image){filter:invert(1) hue-rotate(180deg)',
    ]);
    expect(css).not.toContain('contrast(1.35)');
    // FEAT-14: saturation is one more step of the chain.
    expect(css).toContain('html[data-aw-saturation=low]{--aw-fs:saturate(.5)}');
    expect(css).toContain('html[data-aw-saturation=high]{--aw-fs:saturate(2)}');
  });

  // FEAT-07: animations run to their end state instead of being removed.
  it('shortens animations and transitions instead of removing them', () => {
    const css = CRITICAL_CSS;
    expect(css).not.toContain('animation:none');
    expect(css).toContain(
      'html[data-aw-pause-animations],html[data-aw-pause-animations] *,html[data-aw-pause-animations] ::before,html[data-aw-pause-animations] ::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}',
    );
  });

  // FEAT-13: the readable font no longer hits every element ("*").
  it('limits the readable font to text elements and spares icons and code', () => {
    const css = CRITICAL_CSS;
    const rule = css.split('}').find((r) => r.startsWith('html[data-aw-dyslexia]'))!;
    expect(rule).not.toContain('html[data-aw-dyslexia] *');
    expect(rule).not.toContain('OpenDyslexic');
    expect(rule).toContain(
      'font-family:"Atkinson Hyperlegible",Verdana,Tahoma,sans-serif!important',
    );
    for (const skip of [
      '[class*=icon]',
      '[class^=fa-]',
      '[class*=" fa-"]',
      '.material-icons',
      '.material-symbols-outlined',
      '[aria-hidden=true]',
      ':empty',
      ':is(code,pre,kbd,samp) *',
    ]) {
      expect(rule).toContain(skip);
    }
  });

  // V2-04: the big cursor keeps the hand on links and the I-beam on fields.
  it('provides a big arrow, hand and I-beam with matching fallbacks', () => {
    const css = CRITICAL_CSS;
    const cursors = css.split('}').filter((r) => r.includes('{cursor:url('));
    expect(cursors.map((r) => r.match(/\) [\d ]+,(\w+)!important$/)?.[1])).toEqual([
      'auto',
      'text',
      'pointer',
    ]);
    expect(cursors[1]).toContain(':is(input,textarea,[contenteditable],[contenteditable] *)');
    expect(cursors[2]).toContain('a[href]');
  });

  it('adds word and paragraph spacing for the textSpacing preset', () => {
    const css = CRITICAL_CSS;
    expect(css).toMatch(
      /html\[data-aw-text-spacing\] :where\([^{]*\{word-spacing:\.16em!important\}/,
    );
    expect(css).toContain('html[data-aw-text-spacing] :where(p){margin-block-end:2em!important}');
  });

  // A11Y-07: focus stays visible — two-coloured rings, never removed.
  it('lets a focused link keep its focus outline while links are highlighted', () => {
    const css = CRITICAL_CSS;
    const rules = css.split('}').filter((r) => r.startsWith('html[data-aw-highlight-links]'));
    expect(rules).toEqual([
      'html[data-aw-highlight-links] a{text-decoration:underline!important;background:#fffde7!important;color:#000!important',
      'html[data-aw-highlight-links] a:not(:focus){outline:2px solid #ffeb3b!important',
    ]);
  });

  it('draws two-coloured focus rings on the FAB and for the focus feature', () => {
    const css = CRITICAL_CSS;
    expect(css).not.toContain('#ff6a00');
    expect(css).toContain(
      '.aw-fab:focus-visible{outline:3px solid #1a1a1a;outline-offset:0;box-shadow:0 0 0 6px #fff}',
    );
    expect(css).toContain(
      '{outline:4px solid #1a1a1a!important;outline-offset:2px!important;box-shadow:0 0 0 8px #fff!important}',
    );
  });

  // PLAT-13: FAB and panel share the configured offset plus the safe area.
  it('positions the FAB from offset + safe-area custom properties the panel shares', () => {
    const css = CRITICAL_CSS;
    expect(css).toContain(
      '.aw-fab,[data-aw-panel]{--aw-t:calc(var(--aw-oy,20)*1px + env(safe-area-inset-top));--aw-r:calc(var(--aw-ox,20)*1px + env(safe-area-inset-right));--aw-b:calc(var(--aw-oy,20)*1px + env(safe-area-inset-bottom));--aw-l:calc(var(--aw-ox,20)*1px + env(safe-area-inset-left))}',
    );
    expect(css).toContain('.aw-fab--bottom-right{bottom:var(--aw-b);right:var(--aw-r)}');
    expect(css).toContain('.aw-fab--top-left{top:var(--aw-t);left:var(--aw-l)}');
  });

  // SEC-02 / SEC-07: one static string for every site, so a strict CSP can
  // allow it by hash; configured values arrive as custom properties.
  it('is static and takes the configured values from custom properties with defaults', () => {
    expect(CRITICAL_CSS).not.toMatch(/undefined|NaN|\$\{/);
    expect(CRITICAL_CSS).toContain('background:none;background-color:var(--aw-primary,#0058a3)');
    // SEC-07: only a longhand that takes no image reads the colour.
    expect(CRITICAL_CSS.match(/[\w-]+:[^;{}]*--aw-primary/g)).toEqual([
      'background-color:var(--aw-primary',
    ]);
    expect(CRITICAL_CSS).toContain('z-index:var(--aw-z,2147483646)');
    expect(CRITICAL_CSS).toContain('@media print{.aw-fab{display:var(--aw-print,none)!important}}');
  });
});
