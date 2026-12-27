import { readdir, readFile } from 'node:fs/promises';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '..', 'dist');

/**
 * Size budgets (gzip).
 *
 * Core grew from 12 KB → 24 KB when we expanded i18n from 8 to 28 locales.
 * It then grew to ~28 KB after adding feature pictograms, multi-stage
 * indicators, panel dragging, oversized mode, runtime language switching
 * and feature tooltips. The loader IIFE is the hot path for 99.9 % of page
 * visitors who never open the panel — it stays near 5 KB because it only
 * ships the short FAB button label per locale, not the full Translation.
 * Loader bumped 5 → 5.5 KB to carry opt-in FAB-drag (pointer + Shift+Arrow
 * keyboard drag, viewport clamp, state-persist, click-suppress). Still
 * dwarfed by typical GA/GTM loaders (15-40 KB). The core only loads on
 * first widget interaction.
 */
const BUDGETS: Record<string, { gzip: number }> = {
  // 5.5 → 6 KB to carry the inline AGPL-3.0 license banner (legalComments: 'inline').
  // Phase 2 host effects, which must apply before first paint and so ship in
  // the loader's critical CSS: +64 B for PLAT-02 (zoom text size, spacing on
  // text elements, attributes only for active features), +96 B for FEAT-08
  // (textSpacing preset: word + paragraph spacing), +48 B for PLAT-03 (one
  // colour filter chain), +32 B for FEAT-07 (animation duration reset),
  // +128 B for FEAT-13 (readable font scoped to text, icon/code exclusions),
  // +192 B for V2-04 (big hand and I-beam cursors). +16 B because the core
  // and CSS SRI digests baked into the loader change with every core or CSS
  // build: incompressible base64 that moves the gzip size by a few bytes
  // (A11Y-01 changed both files and the unchanged loader grew 5 B). +32 B
  // for A11Y-07 (two-coloured focus rings on the FAB and for the focus
  // feature, focused links keep their outline under "Highlight links").
  // +64 B for PLAT-13 (FAB insets from offset + safe area, as custom
  // properties shared with the panel). +192 B for ARCH-05 and A11Y-11 (the
  // shortcut matched by KeyboardEvent.code with an AltGr guard, exposed as
  // aria-keyshortcuts and tooltip on the FAB). +80 B for A11Y-11 (the FAB
  // corner chosen in the panel applied before first paint, dropped by
  // setPosition(null); reset() also forgets the dragged panel position).
  // +80 B (to the 7 KB Phase 2 cap) for SEC-02: the Trusted Types policy
  // that the core script URL passes, with its error event and a retry path
  // for a synchronous failure. Dropping an unused config field and no-op
  // script flags and sharing one debug-warning helper paid back ~45 B.
  // +67 B over that cap for SEC-02, closing the ways injected markup or a
  // polluted Object.prototype could pick the URL that gets the nonce: the
  // config read as own properties of a script-set object, currentScript
  // read through Document.prototype. +11 B for SEC-02 (a second loader tag
  // is a full no-op; markup cannot set the load flag). +3 B for PLAT-09
  // (FAB locale: own keys only, unsupported config locale → detection).
  // +8 B slack: the loader bakes the SRI digests of core and CSS, whose
  // gzip size shifts by a few bytes with every core or CSS build, so a
  // budget at the exact size failed on unrelated CSS changes.
  // +412 B for ARCH-11 (the loader grew 409 B, the 8 B slack stays): it
  // applied the stored state unchecked and now checks it with the core's
  // code (src/shared/state.ts) before it applies it or getState() returns
  // it: the feature, profile, locale and corner lists, the steps and the
  // field checks. Net of what that paid back: the FAB labels as an array in
  // the order of the locale list it now ships (~55 B), host effects without
  // range checks of their own.
  // +9 B for ARCH-03 (boot in two steps: critical CSS and stored settings as
  // soon as the loader runs, the FAB at DOMContentLoaded; the 8 B slack stays).
  // +36 B for ARCH-03 (after the prepaint script of its build the loader
  // adds only the FAB rules and leaves the stored settings applied: the
  // flag check, the critical CSS as host + FAB rules).
  // +68 B, not an audit item: the panel opens only once its stylesheet has
  // loaded or failed, at the latest after 3 s. The core and the stylesheet
  // load in parallel, and a core that arrived first showed the panel
  // unstyled until the stylesheet came.
  // +309 B for PLAT-11 (destroy() and mount() for single-page apps): the
  // loader's listeners on one AbortController, the FAB, critical CSS and
  // core <script> kept so destroy() can remove them, the attributes and
  // custom properties it set on <html> removed, calls and a core that
  // arrive after destroy() left without effect, a second loader copy that
  // mounts the first. The 8 B slack stays.
  // +187 B for PLAT-11 (the widget back after single-page navigation): a
  // MutationObserver on the childList of <html> and <body> whose frame
  // puts the FAB back, the attributes and custom properties on <html> and
  // the stylesheet Astro's view transitions drop, and asks the core for
  // the panel and reading aids.
  // +109 B for PLAT-11 (settings synced across tabs): a storage listener
  // that reads the changed state back through the shared checks, applies
  // it, moves the FAB and loads the core for a reading aid, or leaves all
  // of it to a loaded core; it writes nothing.
  // +181 B for FEAT-10 (the ten remaining EU official languages: their codes
  // in the locale list the loader checks stored state against, and their
  // FAB labels, the Bulgarian one as \u escapes in the ASCII-only bundle).
  // The 8 B slack stays.
  // +19 B for SEC-07 (with the baked core digest, which changed too):
  // primaryColor reaches --aw-primary only when CSS.supports('color')
  // accepts it; a set but invalid value made the FAB transparent, url()
  // fetched an image. The 8 B slack stays.
  // +131 B for PLAT-02 (textSizeMode 'rem', with the baked digests that
  // changed too): the critical CSS rule that scales the root font size,
  // the zoom rules keyed on the mode, and the page's root font size read
  // once and set as --aw-root-fs. The 8 B slack stays.
  // +75 B for FEAT-14 (hide images: the critical CSS that makes content
  // images transparent and drops background images outside the widget's
  // UI, its attribute in the shared projection, the feature id). The 8 B
  // slack stays.
  // +97 B for FEAT-14 (saturation: a step of the colour filter chain and
  // its two rules, its level in the stored-state checks and projection).
  // The 8 B slack stays.
  // +48 B for FEAT-14 (align text: the critical CSS rule that starts
  // running text at the line start, its attribute, the feature id). The
  // 8 B slack stays.
  // +42 B for SEC-07 (with the baked digests, which changed too): a
  // security fix beats the budget. primaryColor must be a plain colour (a
  // var() passed CSS.supports('color') with any argument, an escape hid
  // the name), and the FAB reads it with background-color, which takes no
  // image (a url() fallback was fetched). The slack for the digests stays.
  // +7 B for PLAT-11 (a review finding on 1.7.0): mount() after destroy()
  // asks a loaded core to apply the stored settings again, else the
  // reading aids and paused animations stayed off. The 8 B slack stays.
  // +28 B for SEC-02 (a review finding on 1.7.0; with the baked digests,
  // which changed too): the load and prepaint flags count only as own
  // properties of window, read through Object.getOwnPropertyDescriptor. A
  // string on a polluted Object.prototype made the loader skip the host
  // rules (no setting showed an effect) or not boot. The 8 B slack stays.
  // +23 B for PLAT-02 (a review finding on 1.7.0): with textSizeMode
  // 'rem' the loader reads the page's root font size again once the page
  // is parsed; a prepaint script or loader tag in <head> before the page's
  // stylesheets read the browser default, and text stayed too large. The
  // 8 B slack stays.
  // V2-02 (the FAB label falls back to fallbackLocale, English unless
  // configured) costs the loader 14 B with the baked digests; it fits
  // without a raise since ARCH-07 moved setPosition() into the core.
  // FEAT-04 (2.0 names the profile presets for what they do) costs the
  // loader 40 B: the stored-state checks know the new profile IDs and move
  // an undo record stored under a 1.x ID to the new one, so the loader's
  // getState() matches the core's. It fits without a raise, as V2-02 does.
  // PLAT-04 (2.0, FAB and panel in a shadow root) made the loader 199 B
  // smaller: no stylesheet to request, wait for and retry, and no CSS
  // digest baked in, which outweighs making the shadow root and adopting
  // the FAB rules into it.
  // ARCH-07 (a review finding on 2.0) costs the loader 27 B: the FAB's
  // name follows the language in force (chosen in the panel, by
  // setLocale() or in another tab; the configured one after a reset, which
  // no longer reloads). It fits without a raise.
  'accessibility-widget-loader.min.js': { gzip: 8 * 1024 + 846 },
  // Phase 2 meant to keep the core at 30 KB until Phase 3 moves the locales
  // out of it. The PLAT items below could not stay inside: every new panel
  // string ships in all 29 locales, ~280 B gzip per string. +3152 B for
  // PLAT-10 (structure navigation as a panel view: "Back" and 8 landmark
  // names in 29 locales ~2.4 KB, the view and the page scan ~0.7 KB).
  // +288 B for PLAT-09 (read aloud in the page language, rendered text only,
  // a sentence queue, local voices first, a switch that follows the speech).
  // +768 B for PLAT-09 pause and speed ("Pause" and "Speed" in 29 locales
  // ~0.55 KB, the controls and the stored speed ~0.2 KB). +40 B for ARCH-06
  // (read aloud and structure navigation kept out of storage, the API adding
  // whether read aloud is reading, the stored state applied on core load).
  // +8 B for FEAT-04 (a profile pressed again keeps the values its first
  // press replaced, so the next press takes all of them back). +28 B for
  // FEAT-04 (a profile whose features the host all disabled is left out of
  // the panel and never counts as applied). +25 B for A11Y-04 and ARCH-04
  // (the contrast radiogroup and status show the mode in force after an API
  // change; set('contrastMode') switches the feature with the mode). +45 B
  // for A11Y-11 and PLAT-13 (corner buttons in their own corners right to
  // left; the full-screen sheet does not name the move keys it ignores).
  // +9 B for SEC-02 (the config global counts only when a script set it to
  // an object, not when injected markup clobbers it). +24 B for SEC-02
  // (config and open() options read as own properties only).
  // ARCH-09 then moved every locale but de and en into packs (below): the
  // core fell from 34928 to 18210 B. The budget is that plus ~10 % for the
  // rest of Phase 3, no longer the 30 KB cap plus overruns.
  // FEAT-10 added ten packs and no strings to the core, which still grew
  // 754 B: 627 B for the ten pack digests it bakes (sha384, incompressible
  // base64), the rest for the codes and native names of the switcher. Each
  // further pack costs the core about 75 B the same way.
  // +32 B for FEAT-14 (a review finding on 1.7.0, WCAG 2.4.6): the align
  // text label and icon name the edge of the page's direction, not the
  // panel language's ("Align text right" in de and en, the check of the
  // page's direction); with the modal full-screen sheet (A11Y-01, +144 B)
  // the core had outgrown the budget by 19 B.
  // +219 B for ARCH-07 (one action path): the core grew 237 B for the
  // dispatch() every panel control and API method now goes through, with
  // the FAB placement moved in from the panel; the slack took 18 B of it.
  // +197 B for ARCH-07: the FAB placement moved in from the loader too
  // (setPosition() goes through the core), and the source in every event.
  // The loader shrank 117 B with it.
  // +27 B for ARCH-07 (one reset, in place, for reset() and the panel's
  // button: the panel back in the configured language, no empty style
  // attribute left on <html>); the loader dropped its reload path.
  // +41 B for V2-02: resolveConfig() passes fallbackLocale to the shared
  // locale rule, which falls back to English, and with debug warns about
  // an unsupported value.
  // +55 B for FEAT-04 (2.0 names the profile presets for what they do):
  // the 1.x IDs as aliases with a once-per-page debug warning, and the
  // move of an undo record stored under a 1.x ID; removing "blind" had
  // saved 39 B.
  // +27 B for FEAT-04: a profile button's title (tooltip and accessible
  // description) lists the settings its preset switches on, built from
  // the feature labels the locales already have.
  // The widget CSS (accessibility-widget.min.css, a stylesheet of its own up
  // to 1.x, budget 3 * 1024 + 812 B): Phase 2 widget UI accessibility: +48 B for A11Y-01 (border-box sizing,
  // viewport-capped panel, full-screen sheet below 520 px), +112 B for
  // A11Y-06 (hoverable, dismissable tooltips; descriptions as text in XL),
  // +16 B for A11Y-13 (pressed style of an applied profile), +144 B for
  // A11Y-07 (forced-colours styles: panel edge, focus ring, on / pressed
  // states, stage dots, tooltip border), +80 B for PLAT-13 (panel insets
  // from the FAB's custom properties, safe-area sheet padding, logical
  // tooltip anchors). +80 B for A11Y-04 (stepper buttons with inert ends,
  // the contrast modes as one radiogroup row, the checked mode in forced
  // colours). +2 B for A11Y-11 (move-keys hint, hidden on the sheet).
  // +3 B for A11Y-01 (feature columns that a long word or a stepper cannot
  // widen past the panel; compact stepper that wraps instead of clipping).
  // +57 B for ARCH-09 (the panel's loading state while a locale pack loads:
  // dimmed after 0.2 s by a delayed animation, progress cursor).
  // +12 B for PLAT-06 (the panel as a popover: the browser's popover inset,
  // margin, border and fit-content height undone). +169 B for PLAT-13 (the
  // panel tethered to the FAB by CSS anchor positioning: the FAB as anchor,
  // an area per corner, the flip to the side with more room, gap and height
  // cap in that area; no FAB zoom while the panel is open, because the
  // FAB's transform would move the panel).
  // +2 B for PLAT-02: the panel's text sizes in px instead of rem, so
  // textSizeMode 'rem' and a page's own root font size leave them alone.
  // +63 B for A11Y-04 and A11Y-01: stepper buttons floated to the start and
  // end with the value between them, or above them where it does not fit
  // (the lines turned round by scaleY(-1)), in place of the wrap that put
  // the increase button under the row.
  // +24 B for FEAT-14: the align-text icon mirrored where its label names
  // the right edge (now: on a right-to-left page, by a class).
  // PLAT-04 (2.0) baked the widget CSS into the core, which adopts it into
  // the widget's shadow root: one request fewer, and the panel never waits
  // for a stylesheet or opens unstyled. The core budget took the CSS
  // budget (+3884 B) and +85 B: the core grew 108 B over core and CSS
  // together, for the shadow root it takes over from the loader (or makes
  // without one), the adoption with its <style> fallback carrying the
  // nonce, and the CSS as an escaped string; the read-aloud rule for the
  // page moved to the critical CSS.
  // +1 B for ARCH-11 / DOC-10 (2.0 removes the deprecated DEFAULT_STATE
  // type declaration): the code is unchanged, but without the declared
  // symbol esbuild swaps some minified names, which gzips 1 B larger.
  // +7 B for ARCH-07 and ARCH-04 (a review finding on 2.0): a reset that
  // switches the open panel's language says its message in the new
  // language once the strings show, where the language's name, said when
  // a pack arrived, replaced it.
  // +13 B for PLAT-04 (a review finding on 2.0): the panel defines the
  // custom properties of its hover and focus colours, which it read with
  // fallbacks, so a page's values for them no longer inherit in; the core
  // grew 16 B, the slack took 3 B.
  // +105 B for A11Y-01 (a review finding on 2.0, WCAG 2.1.1): the
  // full-screen sheet's own Tab takes every stop that can take focus now,
  // the Profiles <summary> too, and skips disabled, inert, hidden and
  // invisible controls and what a closed <details> folds away; a Tab with
  // Ctrl or Meta stays the browser's.
  // +8 B for ARCH-07 and ARCH-04 (a review finding on 2.0): of two
  // language requests that wait for the same pack, only the latest applies
  // it, so the second no longer says the language's name over a reset's
  // message.
  // +37 B for ARCH-07 and ARCH-04 (review findings on 2.0): a status is
  // said at once, also while a pack loads, in place of a held reset
  // message, and put in words when announce() writes it, so a pack that
  // arrives meanwhile gets it in the panel's language; the arriving strings
  // say no language's name over a status still waiting to be written, but
  // a held message, which came after it.
  // +6 B for A11Y-07 (a review finding on 2.0): the hover rule of the
  // feature tiles weighs no more than their focus rule, so a hovered on
  // tile keeps its fill, in forced colours its Highlight.
  // After 2.0.0 a round cap of 28 KB replaced that sum (24712 B, with the
  // core at 24699 B). The core loads only on demand: when the panel opens,
  // when a script calls the API, or when the browser is idle for a
  // returning visitor whose saved settings need it. It never weighs on
  // first paint; the loader, which every page view loads, and the
  // render-blocking prepaint script keep budgets close to their size. A
  // budget at the exact size turned every review fix into a budget change.
  // The headroom (~3.9 KB) leaves room for 2.x features such as the host
  // links (FEAT-12) and more packs (~75 B of digest each) and still stops
  // a stray dependency or an inlined asset.
  'accessibility-widget-core.min.js': { gzip: 28 * 1024 },
  // ARCH-03: the optional prepaint script, synchronous in <head>, so it
  // blocks rendering. The audit aimed for < 1 KB, which cannot hold it: the
  // attributes it sets do nothing without the host rules of the critical
  // CSS, 1.1 KB gzip on their own. The rest is the check and projection of
  // the stored state (src/shared/, without the locale, corner, speed and
  // profile lists) and the license banner (~160 B).
  // +118 B for PLAT-02: textSizeMode 'rem' applies before first paint too
  // (its host rule, the zoom rules keyed on the mode, the root font size
  // read once).
  // +69 B for FEAT-14: hide images applies before first paint too.
  // +97 B for FEAT-14: saturation applies before first paint too.
  // +39 B for FEAT-14: align text applies before first paint too.
  // PLAT-04 (2.0) made it 31 B smaller: with the widget's UI in a shadow
  // root, the host rules need no exclusions for it; the read-aloud rule
  // for aria-hidden content moved in from widget.css.
  // +64 B for a fix after 2.1.2: `true` in initialFeatures gives a feature
  // with levels its first step before first paint too; it had no effect.
  // The 40 B slack stays.
  'accessibility-widget-prepaint.min.js': { gzip: 2 * 1024 + 776 },
  // DOC-10: the ESM entry (`./esm`), which a bundled app ships in its own
  // bundle: init() only (config merge, loader tag, this version's CDN URL
  // and loader digest), none of the widget. 975 B when it was added.
  'esm.js': { gzip: 1024 },
};

/**
 * ARCH-09: a locale pack, dist/i18n/<code>.json, is fetched once when the
 * panel shows its language. The largest weighed 1399 B gzip (lv, then the
 * only pack with the feature descriptions); with the descriptions FEAT-10
 * added to the other 26 it is el at 1818 B. The ten EU language packs
 * FEAT-10 added weigh 1307-1671 B (bg largest).
 */
const PACK_BUDGET = { gzip: 2 * 1024 + 512 };
for (const name of await readdir(resolve(dist, 'i18n'))) {
  if (name.endsWith('.json')) BUDGETS[`i18n/${name}`] = PACK_BUDGET;
}

let failed = false;
for (const [file, budget] of Object.entries(BUDGETS)) {
  const buf = await readFile(resolve(dist, file));
  const raw = buf.length;
  const gz = gzipSync(buf).length;
  const br = brotliCompressSync(buf).length;
  const ok = gz <= budget.gzip;
  const mark = ok ? 'OK ' : 'FAIL';
  if (!ok) failed = true;
  console.log(
    `[${mark}] ${file.padEnd(36)} raw=${String(raw).padStart(6)} B  gzip=${String(gz).padStart(6)} B (budget ${budget.gzip})  br=${String(br).padStart(6)} B`,
  );
}
if (failed) {
  console.error('\nSize budget exceeded. Refusing to publish bloated bundle.');
  process.exit(1);
}
