/**
 * Critical CSS inlined by the loader, its host rules also by the prepaint
 * script. Kept minimal: it ships in both.
 * Every host rule is keyed on a `data-aw-*` attribute on <html> that
 * applyHostEffects() (shared/host-effects.ts) sets only while its effect is
 * active — with all features off no rule matches the host page.
 *
 * STATIC (SEC-02): no runtime value is interpolated, so one string serves
 * every site and a strict Content Security Policy can allow it by hash
 * (scripts/build.ts publishes its sha256 in dist/integrity.json). The
 * configurable values reach it as custom properties the loader sets via
 * CSSOM on <html>, which CSP does not restrict; the defaults live here as
 * var() fallbacks:
 *
 *   --aw-primary  primaryColor (FAB background)
 *   --aw-z        zIndex (FAB)
 *   --aw-ox/-oy   offset.x / offset.y, unitless pixels (FAB and panel)
 *   --aw-print    `flex` keeps the FAB in print (hideOnPrint: false)
 *
 * Only valid values are set (loader.ts, PROPS): a plain colour
 * (isPlainColor() in shared/config.ts: no var() or other substitution
 * function, no escape), finite numbers. For anything else the property
 * stays unset and the default applies; a value that were set but invalid
 * where it is used would not fall back to it (SEC-07: a word made the FAB
 * transparent). The FAB reads --aw-primary with background-color, never
 * the background shorthand, which takes an image too: `url(…)`, also as the
 * fallback of a var(), fetched it. Nothing becomes CSS text: setProperty()
 * also rejects a break-out such as `red}body{display:none`.
 */
/** Everything the widget appends to <body>: FAB, panel, reading aids. */
const WIDGET_UI = '.aw-fab,[data-aw-panel],.aw-reading-mask,.aw-reading-guide';

/** Anything inside the widget's UI. */
const IN_UI = `:is(${WIDGET_UI}) *`;

/**
 * Host text containers for the spacing rules. Specificity 0 (`:where`), and
 * never the text of the widget panel.
 */
const TEXT =
  ':where(:is(p,li,dd,dt,td,th,blockquote,figcaption,label,h1,h2,h3,h4,h5,h6,span,a):not([data-aw-panel] *))';

/**
 * Blocks of running text for the alignment rule: paragraphs, list items,
 * headings, quotes and captions, not table cells. Specificity 0, and never
 * the text of the widget panel.
 */
const PROSE =
  ':where(:is(p,li,dd,dt,blockquote,figcaption,caption,h1,h2,h3,h4,h5,h6):not([data-aw-panel] *))';

/** Elements that get the readable font: text and form controls, minus icons and code. */
const READABLE =
  ':where(:is(body,p,li,dd,dt,td,th,blockquote,figcaption,label,h1,h2,h3,h4,h5,h6,span,a,button,input,select,textarea)' +
  ':not([class*=icon],[class^=fa-],[class*=" fa-"],.material-icons,.material-symbols-outlined,[aria-hidden=true],:empty:not(input,textarea),:is(code,pre,kbd,samp) *))';

/** Declaration block for a 48 px cursor: black shape, white outline, 48×48 grid. */
const bigCursor = (d: string, hotspot: string, fallback: string): string =>
  `{cursor:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><path d='${d}' fill='%23000' stroke='%23fff' stroke-width='2'/></svg>") ${hotspot},${fallback}!important}`;

/**
 * The host rules: every rule keyed on a `data-aw-*` attribute on <html>.
 * All the prepaint script (prepaint.ts) injects.
 */
export const HOST_CSS: string =
  // Text size (PLAT-02): CSS zoom on <body> scales every length of the host
  // page once — nested markup cannot compound it, host classes keep their
  // relative sizes and the text reflows like browser zoom. The widget's own
  // UI counter-zooms so it stays at 100 % and its pointer / position math
  // keeps working in plain viewport pixels. With textSizeMode 'rem' the
  // root font size scales instead, from the page's own (--aw-root-fs, set
  // by applyHostEffects): no zoom, so nothing placed by script is offset;
  // the widget's UI is sized in px and stays as it is.
  'html[data-aw-font-scale]:not([data-aw-font-mode=rem]) body{zoom:var(--aw-font-scale)}' +
  `html[data-aw-font-scale]:not([data-aw-font-mode=rem]) :is(${WIDGET_UI}){zoom:calc(1/var(--aw-font-scale))}` +
  'html[data-aw-font-mode=rem][data-aw-font-scale]{font-size:calc(var(--aw-root-fs)*var(--aw-font-scale))}' +
  // Spacing (WCAG 1.4.12): only while active, on text containers, with
  // !important like the WCAG text-spacing bookmarklet. Unitless line-height
  // and em spacing resolve per element, so nothing compounds.
  `html[data-aw-line-height] ${TEXT}{line-height:var(--aw-line-height)!important}` +
  `html[data-aw-letter-spacing] ${TEXT}{letter-spacing:var(--aw-letter-spacing)!important}` +
  // textSpacing preset (WCAG 1.4.12): word spacing 0.16 em, paragraph
  // spacing 2 em; its line height + letter spacing come via the rules above.
  `html[data-aw-text-spacing] ${TEXT}{word-spacing:.16em!important}` +
  'html[data-aw-text-spacing] :where(p:not([data-aw-panel] *)){margin-block-end:2em!important}' +
  // Align text (FEAT-14; WCAG 1.4.8 asks for text that is not justified):
  // running text starts at the start of each line, left or right with the
  // direction, whether the page justifies or centres it.
  `html[data-aw-text-align] ${PROSE}{text-align:start!important}` +
  // Colour (PLAT-03): ONE filter chain whose parts default to identity, so
  // contrast, grayscale and inversion combine instead of overwriting each
  // other. Contrast runs first: inverted, its white pivot becomes a black
  // one. "High" darkens every tone except white (brightness .834 then
  // contrast 1.5), so light-grey text on white gains contrast instead of
  // losing it as with contrast(1.35). Media is re-inverted only while the
  // chain inverts, so no mode combination shows photo negatives (<img>, not
  // <picture>: re-inverting both would cancel out). Saturation (FEAT-14)
  // halves or doubles colour, before grayscale removes it.
  'html[data-aw-filter]{filter:var(--aw-fc,contrast(1)) var(--aw-fs,saturate(1)) var(--aw-fg,grayscale(0)) var(--aw-fi,invert(0))}' +
  'html[data-aw-contrast=high]{--aw-fc:brightness(.834) contrast(1.5)}' +
  'html[data-aw-saturation=low]{--aw-fs:saturate(.5)}' +
  'html[data-aw-saturation=high]{--aw-fs:saturate(2)}' +
  'html[data-aw-grayscale]{--aw-fg:grayscale(1)}' +
  'html[data-aw-filter=invert]{--aw-fi:invert(1) hue-rotate(180deg)}' +
  'html[data-aw-filter=invert] :is(img,video,canvas,image){filter:invert(1) hue-rotate(180deg)}' +
  // Readable font (FEAT-13, feature id dyslexiaFont): text elements only,
  // never icon fonts (icon class patterns, aria-hidden, empty icon hooks)
  // or code. Installed fonts only — nothing is downloaded.
  `html[data-aw-dyslexia] ${READABLE}{font-family:"Atkinson Hyperlegible",Verdana,Tahoma,sans-serif!important}` +
  // Highlight links. The yellow outline yields to the focus outline of a
  // focused link — the host's own and the widget's (A11Y-07).
  'html[data-aw-highlight-links] a{text-decoration:underline!important;background:#fffde7!important;color:#000!important}' +
  'html[data-aw-highlight-links] a:not(:focus){outline:2px solid #ffeb3b!important}' +
  // Pause animations (FEAT-07): run CSS animations and transitions to their
  // end state at once instead of removing them (animation:none could leave
  // faded-in content invisible). features/motion.ts pauses Web Animations,
  // SVG SMIL and media.
  'html[data-aw-pause-animations],html[data-aw-pause-animations] *,html[data-aw-pause-animations] ::before,html[data-aw-pause-animations] ::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}' +
  // Hide images (FEAT-14): <img> (in <picture> too) and anything with
  // role=img, such as an <svg>, turn transparent, and CSS background images
  // go; never in the widget's own UI. Transparent, not display:none or
  // visibility:hidden, so the layout stays put and an image keeps its text
  // alternative for screen readers. CSS cannot show the alt text in its
  // place: Chromium never draws it for a loaded image, Firefox and WebKit
  // only for an image replaced by a broken one (WebKit with an icon).
  `html[data-aw-hide-images] :is(img,[role=img]):not(${IN_UI}){opacity:0!important}` +
  `html[data-aw-hide-images] :not(${WIDGET_UI},${IN_UI}){background-image:none!important}` +
  // Big cursor (V2-04): a 48 px arrow, plus a 48 px hand on links and
  // buttons and a 48 px I-beam on text fields, so the cursor still tells
  // what is clickable or editable. Embedded SVG, no extra request.
  'html[data-aw-big-cursor],html[data-aw-big-cursor] *' +
  bigCursor('M6 4l36 20-16 4-4 16z', '6 4', 'auto') +
  'html[data-aw-big-cursor] :is(input,textarea,[contenteditable],[contenteditable] *)' +
  bigCursor('M15 6h18v4h-7v28h7v4H15v-4h7V10h-7z', '24 24', 'text') +
  'html[data-aw-big-cursor] :is(a[href],button,summary,select,[role=button],[type=checkbox],[type=radio],[type=submit],[type=button]),html[data-aw-big-cursor] :is(a[href],button,[role=button]) *' +
  bigCursor(
    'M16 7a3 3 0 0 1 6 0v12l12 2c4 1 6 3 6 7v5c0 6-4 10-10 10h-6c-4 0-6-2-8-5l-11-9a3 3 0 0 1 4-4l7 6z',
    '19 3',
    'pointer',
  ) +
  // Thick focus, two-coloured (WCAG technique C40, A11Y-07): a dark ring
  // inside a white halo, 17:1 to each other, so one of them reaches 3:1
  // against any colour next to it. Orange alone reached 2.87:1 on white.
  'html[data-aw-focus] *:focus,html[data-aw-focus] *:focus-visible{outline:4px solid #1a1a1a!important;outline-offset:2px!important;box-shadow:0 0 0 8px #fff!important}';

/** The FAB rules, which only the loader needs: it renders the FAB. */
export const FAB_CSS: string =
  // background-color, not the shorthand (SEC-07): whatever --aw-primary
  // holds, it loads no image. `background:none` resets the other longhands
  // as the shorthand did.
  '.aw-fab{position:fixed;width:48px;height:48px;border-radius:50%;background:none;background-color:var(--aw-primary,#0058a3);color:#fff;border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.25);cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:var(--aw-z,2147483646);padding:0;transition:transform .15s}' +
  '.aw-fab:hover,.aw-fab:focus-visible{transform:scale(1.05)}' +
  '.aw-fab:focus-visible{outline:3px solid #1a1a1a;outline-offset:0;box-shadow:0 0 0 6px #fff}' +
  '.aw-fab svg{width:28px;height:28px;fill:currentColor}' +
  // Insets of the configured corner (PLAT-13): offset plus the safe area
  // of that side (notches, home indicator), as custom properties that the
  // panel (widget.css) shares, so it lines up with the FAB.
  '.aw-fab,[data-aw-panel]{--aw-t:calc(var(--aw-oy,20)*1px + env(safe-area-inset-top));--aw-r:calc(var(--aw-ox,20)*1px + env(safe-area-inset-right));--aw-b:calc(var(--aw-oy,20)*1px + env(safe-area-inset-bottom));--aw-l:calc(var(--aw-ox,20)*1px + env(safe-area-inset-left))}' +
  '.aw-fab--bottom-right{bottom:var(--aw-b);right:var(--aw-r)}' +
  '.aw-fab--bottom-left{bottom:var(--aw-b);left:var(--aw-l)}' +
  '.aw-fab--top-right{top:var(--aw-t);right:var(--aw-r)}' +
  '.aw-fab--top-left{top:var(--aw-t);left:var(--aw-l)}' +
  // Drag: when data-aw-fab-pos=custom, ignore corner-based anchoring and
  // honor the inline --aw-fab-x / --aw-fab-y custom properties set by
  // the loader. Explicit unsets override the corner-class rules above.
  '.aw-fab[data-aw-fab-pos="custom"]{top:var(--aw-fab-y)!important;left:var(--aw-fab-x)!important;right:auto!important;bottom:auto!important}' +
  '@media print{.aw-fab{display:var(--aw-print,none)!important}}' +
  '@media (prefers-reduced-motion:reduce){.aw-fab{transition:none}}';

/**
 * The whole critical CSS, one string: the loader injects it unless the
 * prepaint script of its build already injected HOST_CSS; its sha256 is the
 * CSP hash of the <style> fallback (scripts/build.ts). A pure call, not `+`
 * (which esbuild must keep): the prepaint bundle drops it and FAB_CSS.
 */
export const CRITICAL_CSS: string = /* @__PURE__ */ HOST_CSS.concat(FAB_CSS);
