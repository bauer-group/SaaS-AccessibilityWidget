# Migration guide

<a id="english"></a>

> What to check when updating the widget: deprecations and changes in behaviour that integrators can notice. Minor and patch releases keep the public API working; only a major release removes what is deprecated.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

## Upgrading from 1.x to 2.0

2.0 is the major release that bundles the breaking changes 1.x deferred; everything else keeps working. None of it reaches your site by itself: the floating `…/v1/` alias stays on the last 1.x release, because each release refreshes only the alias of its own major, and an npm range such as `^1.7.0` excludes 2.0. Switch once you have gone through the list below. What 1.x still receives: [SECURITY.md](../SECURITY.md#supported-versions).

| Embed                | 1.x                                             | 2.0                                                                       |
| -------------------- | ----------------------------------------------- | ------------------------------------------------------------------------- |
| CDN, floating alias  | `…/accessibility-widget/v1/…`                   | `…/accessibility-widget/v2/…`                                             |
| CDN, pinned with SRI | `…/accessibility-widget/1.x.y/…` and its hashes | `…/accessibility-widget/2.x.y/…` and the hashes from its `integrity.json` |
| npm                  | `"@bauer-group/accessibility-widget": "^1.7.0"` | `"@bauer-group/accessibility-widget": "^2.0.0"`                           |

What to do, by what your site uses; the [2.0.0 sections](#200) below show the code before and after for each point.

**Every embed**

- With `locale: 'auto'`, the default, a page whose language and whose visitor's browser language the widget does not support now gets the button label and the panel in English instead of German. To keep German, set `fallbackLocale: 'de'` ([English as fallback language](#english-as-fallback-language-fallbacklocale)).
- Replace the profile IDs `visionImpaired`, `motor`, `cognitive`, `seizureSafe` and `adhd` with `easierToSee`, `easierToOperate`, `easierToRead`, `reduceMotion` and `fewerDistractions` in your calls, event listeners, code that reads `getState().profileUndo`, types and tests ([profiles](#profiles-named-for-what-they-do)).
- Replace `applyProfile('blind')`, which now changes nothing, with `set()` calls for the settings you need ([profile `blind`](#profile-blind-removed)).
- Remove page CSS for `.aw-*` classes or `#aw-panel`, and update scripts and end-to-end tests that look for the widget's elements in `document`: button and panel live in a shadow root. Style the widget with its config fields, drive it with the API or with locators that enter the shadow root ([shadow root](#button-and-panel-in-a-shadow-root-the-css-is-in-the-core)).

**Event listeners and API calls**

- `profileApplied`, `localeChanged` and `reset` also fire for the visitor's choices in the panel, and every `detail` carries `source`. Where only your own calls count, check `detail.source === 'api'`; code that compares a whole `detail` gets `{ source }` instead of `{}` ([events](#the-same-events-from-the-panel-and-the-api)).
- Await `setPosition()` before you read the button's position: it returns a promise and applies once the core has loaded ([events](#the-same-events-from-the-panel-and-the-api)).
- Skip `setPosition()` while your page keeps the widget removed with `destroy()`, for example in a resize or layout hook: like `set()`, it now mounts the widget again first, where 1.x did nothing while the button was gone ([events](#the-same-events-from-the-panel-and-the-api)).
- `reset()` resets in place instead of reloading the page, and returns a promise. If your page relied on the reload, update it on the `reset` or `stateChange` event ([reset](#reset-resets-in-place)).
- Remove a branch for the `error` event's `phase: 'css-load'`, which 2.0 never sends ([shadow root](#button-and-panel-in-a-shadow-root-the-css-is-in-the-core)).

**Self-hosted (npm, `dist/`)**

- Copy the loader, the core, the `i18n/` folder and, if you use it, the prepaint script. `accessibility-widget.min.css` and the npm export `./styles` are gone: remove the file from your copy step, its `<link>`, and `cssPath` and `cssIntegrity` from your config ([shadow root](#button-and-panel-in-a-shadow-root-the-css-is-in-the-core)).

**Content Security Policy**

- A policy that allows the `<style>` fallbacks by hash replaces the `criticalCssHash` source with the three `styleHashes` of the version you embed; the CDN origin is no longer needed in `style-src` ([shadow root](#button-and-panel-in-a-shadow-root-the-css-is-in-the-core)).

**TypeScript**

- Delete `respectReducedMotion` from typed configs ([`respectReducedMotion`](#respectreducedmotion-removed)).
- Replace `typeof DEFAULT_STATE` with the `WidgetState` type ([`DEFAULT_STATE`](#default_state-removed)).
- `reset()` and `setPosition()` now return `Promise<void>`; a lint rule against floating promises asks for `await` or `void` in front of them.

### Deprecated in 2.0

These still work in 2.x and are removed in a later major release, 3.0 at the earliest:

| Deprecated                                                                                     | What 2.x does                                                                       | Use instead                                                                           |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| The 1.x IDs in `applyProfile()`: `visionImpaired`, `motor`, `cognitive`, `seizureSafe`, `adhd` | applies the renamed preset; with `debug: true` each ID logs a warning once per page | `easierToSee`, `easierToOperate`, `easierToRead`, `reduceMotion`, `fewerDistractions` |
| `cssPath`, `cssIntegrity`                                                                      | ignored; with `debug: true` the core warns while they are set                       | nothing: the core carries the widget CSS, and `coreIntegrity` covers it               |

## Upgrading from 1.4 or 1.5

Coming from 1.4 or 1.5, the changes up to the last 1.x release in short, then the [2.0 list above](#upgrading-from-1x-to-20); the sections below explain each point.

**Every embed**

- The default shortcut that opens the panel is `Alt`+`Shift`+`K` since 1.6. If a help text or your accessibility statement names `Ctrl`+`Alt`+`A`, update it, or keep the old combo with `keyboardShortcut: 'ctrl+alt+a'`.
- `statementUrl` must be an absolute `https://` (or `http://`, `mailto:`) URL or a relative path; `//host/…` renders no link since 1.5.1.
- `primaryColor` must be a colour value; anything else falls back to the default ([theming.md](./theming.md#primarycolor)).
- Set `window.AccessibilityWidgetConfig` from a script, as a plain object; only its own properties are read (1.6).
- Do not style or script the widget's internals (`.aw-*` classes, `data-aw-*` attributes, `--aw-*` properties): 1.6 and 1.7 changed the panel's markup and its place in the DOM, and 2.0 moves button and panel into a shadow root, where your CSS no longer reaches them ([theming.md](./theming.md#shadow-dom)). Update your own end-to-end tests that drive the panel.

**Self-hosted (npm, `dist/`)**

- Replace the whole `dist/` directory of one build: loader, core, the `i18n/` folder of locale packs (1.7) and, if you use it, the prepaint script (1.7). Keep the core next to the loader, or set `corePath` (1.5.1).
- Let the browser revalidate core and packs after an upgrade, or serve each release from its own directory; from another origin, send CORS headers ([usage.md](./usage.md#self-hosting-where-the-loader-looks-for-the-core)).

**Content Security Policy**

- Allow the core's origin in `connect-src` for the locale packs (1.7).
- If you enforce Trusted Types, add `accessibility-widget` to your `trusted-types` directive (1.6).
- The widget needs no `'unsafe-inline'` since 1.6 ([csp.md](./csp.md)).

**TypeScript**

- Remove your own `Window` declarations of `AccessibilityWidget` and `AccessibilityWidgetConfig`; with a different type they now fail with TS2717 (1.7).

**Optional**

- `textSizeMode: 'rem'` if text size offsets overlays that your scripts place (1.7); the prepaint script for settings before first paint (1.7); `init()` from the ESM entry for bundled apps (1.7); `destroy()` and `mount()` for single-page apps (1.7, [spa.md](./spa.md)); `disabledFeatures` for the new tiles `textSpacing` (1.6), `hideImages`, `saturation` and `textAlign` (1.7) if you do not want them.

## 2.0.0

### English as fallback language; `fallbackLocale`

With `locale: 'auto'`, the default, the widget takes its language from `<html lang>`, else from the browser language. When neither is one of the supported locales, 1.x labelled the button and opened the panel in German; 2.0 uses English. The new option `fallbackLocale` sets another fallback: a supported locale such as `'de'`; any other value is ignored and English applies (with `debug: true`, the core logs a warning). A configured `locale` and a language the visitor chose in the panel still win. **To keep the German fallback of 1.x, set `fallbackLocale: 'de'`.**

```js
// 2.0 with the fallback of 1.x: German for languages the widget does not support
window.AccessibilityWidgetConfig = { fallbackLocale: 'de' };
```

### The same events from the panel and the API

A change made in the panel now fires the same events as the API call that makes it. Before, `profileApplied` and `localeChanged` fired only for `applyProfile()` and `setLocale()`, and a profile, a language or a reset chosen in the panel fired only `stateChange`. Every event's `detail` also has a new field, `source`: `'panel'` (the visitor in the panel), `'api'` (your script) or `'loader'` (the button and its keyboard shortcut, a change in another tab, a failed load). The [event table](../packages/widget/README.md#events) lists when each event fires.

- A listener of `profileApplied`, `localeChanged` or `reset` now also runs for the visitor's choices in the panel. If it should react only to your own calls, check `detail.source === 'api'`.
- Code that compares a whole `detail` (`{}` for `close` and `reset`) now gets `{ source }`.
- `setPosition()` takes the path of the panel's position buttons: it returns a promise, loads the core like `set()`, dispatches `stateChange`, and `setPosition(null)` also forgets where the visitor dragged the panel, as "Reset position" does. Await the promise before you read the button's position. Like `set()`, it mounts a widget removed with `destroy()` again first; 1.x ignored the call while the button was gone, so skip it while your page keeps the widget removed.
- `set('tts', true)` starts reading aloud while the panel is open, as the panel's tile does; with the panel closed it still does nothing.
- New: `set('ttsRate', 1.25)` sets the read-aloud speed (0.75, 1, 1.25 or 1.5), as the panel's speed buttons do.

```js
// 1.x: ran only for your own applyProfile() calls (updateMyUi stands for your code)
AccessibilityWidget.on('profileApplied', ({ profile }) => updateMyUi(profile));

// 2.0: runs for the visitor's choices in the panel too; keep it to your own calls
AccessibilityWidget.on('profileApplied', ({ profile, source }) => {
  if (source === 'api') updateMyUi(profile);
});
```

```js
// 1.x: returned nothing; the loader moved the button itself
AccessibilityWidget.setPosition({ x: 40, y: 200 });

// 2.0: loads the core; await it before you read the button's position
await AccessibilityWidget.setPosition({ x: 40, y: 200 });
```

### `reset()` resets in place

`AccessibilityWidget.reset()` used to clear the stored settings and reload the page, while "Reset all settings" in the panel reset in place but stored a state with every feature off. Both now do the same, in place: the stored settings and the dragged panel position are cleared, the page looks as on a first visit (the host's `initialFeatures` included), read aloud stops, the reading aids go, the button returns to its configured corner with its name in the configured language, and an open panel shows the defaults in the configured language.

- `reset()` no longer reloads the page and returns a promise that resolves once the reset is done; it loads the core like `set()`. If your page relied on the reload, update it on the `reset` or `stateChange` event instead.
- With `initialFeatures`, the panel's reset button now brings them back, as the reload after `reset()` always did; it used to switch them off and store that.
- The panel's reset button now also returns the panel to the configured language; it used to keep the chosen one until the next page.

```js
// 1.x: cleared the settings and reloaded the page
AccessibilityWidget.reset();

// 2.0: resets in place and resolves when done; refresh what relied on the reload
AccessibilityWidget.on('reset', () => refreshMyPage());
await AccessibilityWidget.reset();
```

### Profiles named for what they do

The profile presets are named for what they do, no longer for a disability or condition. What each one switches on is unchanged.

| 1.x ID           | 2.0 ID              | Panel label                                    |
| ---------------- | ------------------- | ---------------------------------------------- |
| `visionImpaired` | `easierToSee`       | Easier to see (was "Vision impaired")          |
| `motor`          | `easierToOperate`   | Easier to operate (was "Motor")                |
| `cognitive`      | `easierToRead`      | Easier to read (was "Cognitive / reading aid") |
| `seizureSafe`    | `reduceMotion`      | Reduce motion (since 1.6)                      |
| `adhd`           | `fewerDistractions` | Fewer distractions (was "ADHD / focus")        |

`applyProfile()` still accepts the 1.x IDs as deprecated aliases, so `applyProfile('seizureSafe')` keeps working; with `debug: true` each alias logs a `console.warn` once per page. A later major release removes them. Stored settings need nothing: an undo record under a 1.x ID (`profileUndo.seizureSafe`) moves to the new ID when they load, so a profile pressed before the update can still be taken back in the panel.

What changes for your code:

- The `profileApplied` event reports the 2.0 ID, also when you applied the 1.x one: `applyProfile('seizureSafe')` dispatches `{ profile: 'reduceMotion' }`.
- `getState().profileUndo` has the 2.0 IDs as keys.
- The `ProfileId` type has only the 2.0 IDs; a 1.x ID typed as `ProfileId` no longer compiles.
- Replace the 1.x IDs in your calls, listeners and tests with the 2.0 ones.

```js
// 1.x
await AccessibilityWidget.applyProfile('seizureSafe');
AccessibilityWidget.on('profileApplied', ({ profile }) => {
  if (profile === 'seizureSafe') pauseMyCarousel();
});

// 2.0: applyProfile('seizureSafe') still works, but the event reports 'reduceMotion'
await AccessibilityWidget.applyProfile('reduceMotion');
AccessibilityWidget.on('profileApplied', ({ profile }) => {
  if (profile === 'reduceMotion') pauseMyCarousel();
});
```

### Profile `blind` removed

`applyProfile('blind')` (deprecated since 1.6) resolves `false` and changes nothing. It switched on structure navigation, link highlighting and the focus ring, visual aids that a screen reader user does not need; the panel stopped offering it in 1.6. The warning it logged once per page, also without `debug`, now appears only with `debug: true`, still once per page. A stored state with an undo record of `blind` (`profileUndo.blind`) loads as before, without that record; the settings it switched on stay until the visitor switches them off. If you call it, replace it with the settings you need, e.g. `set('highlightLinks', true)` and `set('focusOutline', true)`.

```js
// 1.x
await AccessibilityWidget.applyProfile('blind');

// 2.0
await AccessibilityWidget.set('highlightLinks', true);
await AccessibilityWidget.set('focusOutline', true);
```

### Button and panel in a shadow root; the CSS is in the core

The button, the panel and the reading aids now live in an open shadow root of one element, `<accessibility-widget-root>`, at the end of `<body>`. The CSS of your page no longer reaches them, and theirs no longer reaches your page ([theming.md](./theming.md#shadow-dom)). The widget CSS is part of the core bundle, which adopts it into the shadow root: one request fewer, and the panel never opens unstyled or waits for a stylesheet.

- **CSS of your page for `.aw-*` classes or `#aw-panel` stops working.** These were never public; style the widget with the config fields `primaryColor`, `position`, `offset` and `zIndex` ([theming.md](./theming.md#public-theming-api)). The widget exposes no `::part()`.
- **Scripts and end-to-end tests** that find the button or the panel with `document.querySelector('.aw-fab')` or `document.getElementById('aw-panel')` now get `null`. Look inside `document.querySelector('accessibility-widget-root').shadowRoot`, or use Playwright's locators, which enter open shadow roots. While focus is in the widget, `document.activeElement` is the host element; its `shadowRoot.activeElement` is the focused control.
- **The visitor's settings no longer change the widget's own UI:** readable font, big cursor, highlighted links and the focus setting change your page, while the panel keeps its own font, cursors and two-coloured focus ring.
- **Self-hosted: two files instead of three.** `accessibility-widget.min.css` is no longer built or published, and the npm export `@bauer-group/accessibility-widget/styles` is removed. Copy the loader, the core, the `i18n/` folder and, if you use it, the prepaint script, and remove a `<link>` you added for the stylesheet. Replace loader and core together ([usage.md](./usage.md#self-hosting-where-the-loader-looks-for-the-core)).
- **`cssPath` and `cssIntegrity` are deprecated and ignored;** with `debug: true` the core warns while they are set, and `coreIntegrity` now covers the CSS. A later major release removes the keys.
- **The `error` event no longer has `phase: 'css-load'`,** and the `WidgetEventMap` type drops it.
- **Content Security Policy:** constructed stylesheets need no `style-src` in the shadow root either, and the CDN origin is no longer needed in `style-src`. For browsers without constructed stylesheets `integrity.json` publishes three hashes as `styleHashes`, which replace `criticalCssHash`: the host rules in `<head>`, the FAB rules and the widget CSS in the shadow root ([csp.md](./csp.md#recipe-3--hash-instead-of-a-nonce-static-or-cached-pages)).

```css
/* 1.x: page CSS that restyled the button; 2.0 ignores it */
.aw-fab {
  background: #1a1a1a;
}
```

```js
// 2.0: the config fields style the widget
window.AccessibilityWidgetConfig = { primaryColor: '#1a1a1a', position: 'bottom-left' };
```

```js
// 1.x: a script or test that clicked the button in the document
document.querySelector('.aw-fab').click();

// 2.0: the API opens the panel
await AccessibilityWidget.open();

// 2.0 in a Playwright test: locators enter the open shadow root (English label)
await page.getByRole('button', { name: 'Accessibility settings' }).click();
```

```js
// 1.x, self-hosted
window.AccessibilityWidgetConfig = {
  corePath: '/assets/a11y/accessibility-widget-core.min.js',
  cssPath: '/assets/a11y/accessibility-widget.min.css',
};

// 2.0: the core carries the CSS
window.AccessibilityWidgetConfig = {
  corePath: '/assets/a11y/accessibility-widget-core.min.js',
};
```

```text
1.x  style-src 'self' https://widgets.professional-hosting.com 'sha256-…'   (criticalCssHash)
2.0  style-src 'self' 'sha256-…' 'sha256-…' 'sha256-…'                       (styleHashes)
```

### `respectReducedMotion` removed

`WidgetConfig` no longer has `respectReducedMotion`, deprecated in 1.7 because no release ever read it. A typed config that sets it no longer compiles (TS2353, "Object literal may only specify known properties"); a plain JavaScript config that still sets it resolves exactly like one without it, without a warning. The widget follows `prefers-reduced-motion` without it, as before. Remove the key.

```ts
// 1.x
const config: WidgetConfig = { locale: 'de', respectReducedMotion: true };

// 2.0
const config: WidgetConfig = { locale: 'de' };
```

### `DEFAULT_STATE` removed

The type declaration `DEFAULT_STATE`, deprecated in 1.7, is gone. The package never exported it as a value, so only TypeScript code used it, in type positions such as `typeof DEFAULT_STATE`; that code now fails with TS2305 ("Module … has no exported member 'DEFAULT_STATE'"). Use the `WidgetState` type, which `typeof DEFAULT_STATE` always was. Nothing changes at runtime.

```ts
// 1.x
import type { DEFAULT_STATE } from '@bauer-group/accessibility-widget';
type Defaults = typeof DEFAULT_STATE;

// 2.0
import type { WidgetState } from '@bauer-group/accessibility-widget';
type Defaults = WidgetState;
```

## 1.7.0

### `getState()` returns a validated state

`AccessibilityWidget.getState()` used to return the stored JSON unchanged until the core had loaded. It now returns the state the core reads from it, checked by the same rules: every feature as a boolean, unknown keys dropped, an invalid level at its default, an invalid locale, corner, speed or FAB position left out, read aloud and structure navigation off, a letter spacing of 0.1 em (1.5 and earlier) as 0.12 em. It still returns `null` when nothing is stored and no `initialFeatures` are configured.

Before first paint the loader now applies only checked values as well. A hand-edited or malformed stored value used to show on the page until the core loaded and dropped it; now it never shows.

### `storageKey` and `position` resolved like the core

The loader now resolves both as the core always did: `storageKey` trimmed, a blank one replaced by the default; a `position` that is not one of the four corners replaced by `bottom-right`. Before, the loader read such a key as it was, so it missed the settings the core had stored under the trimmed or default key, and gave the FAB the class of an unknown corner, which no style places.

### `primaryColor` applies only when it is a colour

`primaryColor` reaches the button as a CSS custom property. The loader used to set any value, and a custom property accepts almost anything: `url(…)` made the browser fetch an image, a word such as `notacolor` left the button transparent. Loader and core now use the value only when it is a plain colour that the browser parses as one; anything else, including values built with `var()`, `env()`, `attr()` or `if()` and CSS escapes, is ignored and the default `#0058a3` applies (with `debug: true`, the core logs a warning). If your button shows the default colour after the update, your value was no colour: see [theming.md](./theming.md#primarycolor).

### Optional prepaint script

A new, optional file, `accessibility-widget-prepaint.min.js`, applies a returning visitor's stored settings before first paint when you load it synchronously in `<head>`, in front of the deferred loader. Nothing changes unless you add it. If you self-host the widget and want it, copy it next to the loader. Trade-off and snippets: [usage.md](./usage.md#3-settings-before-first-paint-optional-prepaint-script).

### The loader applies stored settings as soon as it runs

The loader used to wait for `DOMContentLoaded` before it did anything. It now applies the critical CSS and the stored settings as soon as it runs and renders the button at `DOMContentLoaded`. With the recommended `defer` tag the timing stays the same, because a deferred script runs after the document is parsed. A loader tag without `defer` in `<head>` now applies the settings before the body is parsed, so before first paint.

### The panel opens once its stylesheet has loaded

The loader loads the core and the stylesheet in parallel and used to open the panel as soon as the core had loaded, so a core that arrived first showed the panel unstyled for a moment. Now the panel opens once the stylesheet has loaded or failed, at the latest 3 s after the loader requested it. A click on the button and `AccessibilityWidget.open()` can therefore take up to 3 s longer while the stylesheet is slow; the promise `open()` returns still resolves when the panel opens. A failed stylesheet is still requested again on the next attempt.

### Languages other than German and English load as packs

The core used to embed all 29 panel languages; it now embeds German and English and fetches every other language when the panel shows it: `i18n/<code>.json` next to the core, checked against the SRI digest baked into the core. The core shrinks from ~34 KB to ~18 KB gzip; a pack adds one small request. Until the pack has loaded, the panel shows its strings in English (or in the language it showed before), dims its settings after 0.2 s and announces that it is loading.

- **CDN embed:** nothing to do, unless your CSP restricts `connect-src` (or `default-src` without a `connect-src`): allow the CDN origin there, see [csp.md](./csp.md).
- **Self-hosted:** copy the new `i18n/` folder of `dist/` next to the core, best the whole `dist/` directory ([usage.md](./usage.md#2-npm--self-hosted)). From another origin, serve it with CORS headers.
- **A pack that cannot be loaded** — missing, blocked, or not matching its digest — leaves the panel in English for that page view, with `lang="en"` on the panel, and dispatches `accessibility-widget:error` with the new `phase: 'locale-load'`. The visitor's choice of language stays stored.

### Ten more panel languages

The panel now covers every official EU language: Bulgarian, Croatian, Danish, Estonian, Finnish, Irish, Lithuanian, Maltese, Slovak and Slovenian (`bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`) come as packs, translated without native-speaker review — corrections welcome. With `locale: 'auto'` (the default), a page or browser in one of these languages used to get the German panel, the fallback for unsupported languages; it now gets its own language, loaded as a pack as described above, and the button's name in that language. A host that sets `locale` gets the language it sets, as before.

- **Self-hosted:** the ten new packs are in `dist/i18n/`; copy the whole folder again.

### Hide images setting

New setting with its own tile after "Pause animations", feature ID `hideImages`: images (`<img>`, also in `<picture>`, and elements with `role="img"`) turn transparent and CSS background images are removed, on the whole page except the widget's own UI. The layout does not move, and text alternatives stay available to screen readers. The ID is additive: a stored state without it reads it as off, and `initialFeatures` and `disabledFeatures` accept it. To keep the tile out of the panel, set `disabledFeatures: ['hideImages']`.

### Saturation setting

New setting with its own tile after "Grayscale", feature ID `saturation` with the level `saturationLevel`: a stepper lowers the page's colour saturation to 0.5 or raises it to 2; 1, the middle, is off. It is a step of the colour filter chain, so it combines with the contrast modes and inversion, and grayscale still removes all colour. The ID and the level are additive: a stored state without them reads off and 1, and `initialFeatures`, `disabledFeatures` and `set('saturationLevel', …)` accept them. To keep the tile out of the panel, set `disabledFeatures: ['saturation']`.

### "Align text left" setting

New setting with its own tile after "Text spacing", feature ID `textAlign`: paragraphs, list items, quotes, captions and headings start at the start of each line instead of being justified or centred (WCAG 1.4.8); on right-to-left pages that is the right edge. The tile names the edge of the page's direction, "Align text left" or "Align text right", whatever language the panel shows. Table cells keep their alignment, and text placed directly in a `<div>` keeps the page's. The ID is additive: a stored state without it reads it as off. To keep the tile out of the panel, set `disabledFeatures: ['textAlign']`.

### The panel is non-modal

The panel was marked as a modal dialog (`aria-modal="true"`) and kept keyboard focus inside with a focus trap, although the page behind it stayed clickable. It is now a non-modal dialog: visitors see the effect of each setting on the page and can keep using the page while the panel is open.

- Where the browser supports the popover API, the panel is a manual popover in the top layer: above every element of the page whatever its `z-index`, and it stays open when the visitor clicks the page. Without the popover API it is positioned as before, with `z-index: 2147483647`. `zIndex` still sets the button's z-index only.
- In the top layer the panel is outside the page's colour filter in Chrome, Edge and Safari: "Invert colors", the contrast modes, "Grayscale" and "Saturation" change the page and the button there, but the panel keeps its own colours, as CSS Positioned Layout 4 keeps the effects of ancestor elements away from the top layer. Firefox still applies the page's filter to the panel, as every browser did in 1.6.
- The panel follows the button in the focus order: Tab from the button enters the panel, Shift+Tab from its first control returns to the button, Tab after its last control goes on into the page. The panel element now comes right after the button in the DOM, not at the end of `<body>`.
- Escape still closes the panel wherever focus is, but no longer when a page control has already handled the key (`preventDefault()`). Focus returns to the button only from inside the panel; focus on the page stays where it is instead of moving to the button. The same applies to `AccessibilityWidget.close()`.
- On viewports of 520 px or less the panel is a full-screen sheet that covers the page and the button. There it stays modal as in 1.6: `aria-modal="true"`, and Tab wraps around inside it. It switches when the viewport crosses that width or height while it is open.

### The panel opens next to a moved button

Where the browser supports CSS anchor positioning, the panel is tethered to the button: above a button at the bottom, below one at the top, and flipped to the side with more room. A button moved with `draggableFab` or `setPosition()` used to take the panel to the viewport corner nearest to it; now the panel opens right next to the button and follows it while open. A panel the visitor dragged stays where it was put, and the full-screen view on small screens is unchanged. While the panel is open, the button no longer grows on hover or focus. Browsers without anchor positioning keep the placement of 1.6.

### `destroy()` and `mount()`

New: `AccessibilityWidget.destroy()` removes the widget from the page and leaves no trace of it there; the stored settings stay. `AccessibilityWidget.mount()` brings it back. Nothing changes unless you call them. After `destroy()`, a call of `open()`, `set()`, `applyProfile()` or `setLocale()` mounts the widget again first, and so does the loader script when it runs again; it used to do nothing on a page where the loader had run. Details: [package README](../packages/widget/README.md#runtime-api).

### The widget comes back after single-page navigation

When a single-page app replaced or emptied `<body>` (Turbo Drive, htmx, Astro view transitions), the button, an open panel and the reading aids went with it until the next full page load, and Astro's swap also removed the visitor's settings from `<html>`. The loader now watches the children of `<html>` and `<body>` and, in the next animation frame, puts back the button, the open panel, the reading aids, its attributes and custom properties on `<html>` and its stylesheet. If your page removes the button on purpose, call `AccessibilityWidget.destroy()` instead.

### Settings follow other tabs

A setting changed in one tab or window showed in the other tabs of your site only after a reload. Now they apply it at once, through the browser's `storage` event: the effects on the page, the button's corner and an open panel, also its language. They dispatch `stateChange` with the new state, so a `stateChange` listener now also runs for changes made in another tab. They store nothing themselves, so two tabs never echo each other's changes.

### Typed `window.AccessibilityWidget` and events

The package's types now declare the page globals: importing any type from `@bauer-group/accessibility-widget` types `window.AccessibilityWidget` as `AccessibilityWidgetApi`, `window.AccessibilityWidgetConfig` as `WidgetConfig` and the `accessibility-widget:*` events in `DocumentEventMap`. If your code declares `AccessibilityWidget` or `AccessibilityWidgetConfig` on `Window` itself with another type, TypeScript now reports error TS2717 ("Subsequent property declarations must have the same type"): remove your declaration and use the package's. Nothing changes at runtime.

### ESM entry `init()` and new package exports

New, for apps built with a bundler: `import { init } from '@bauer-group/accessibility-widget/esm'` merges the config and adds the loader tag, by default this version's loader from the CDN, pinned with its SRI digest. Importing it is safe in server-side rendering. The package's exports also gain `./i18n/<code>.json` (the locale packs), `./integrity.json` and `./package.json`, and `./loader` now has types. Existing imports resolve to the same files as before. Details: [usage.md](./usage.md#bundlers-init-from-esm).

### Panel text sized in px; text size can scale the root font size

The panel sized most of its text in `rem`, so it followed the page's root font size: on a page with `html { font-size: 62.5% }` its labels shrank to about 8 px. All its text sizes are now in px, from the panel's own 16 px base; on a page with the browser's 16 px root nothing changes. The panel also no longer follows a larger default font size set in the browser's settings; its own "Oversized widget" switch and browser zoom enlarge it.

New option `textSizeMode` (default `'zoom'`, unchanged): with `'rem'`, the text size setting scales the root font size instead of zooming `<body>`, so overlays that scripts place from `getBoundingClientRect()` (Bootstrap 5 tooltips, Popper 2, Floating UI up to 1.8.0) stay in place, but text sized in px keeps its size ([configuration.md](./configuration.md#all-fields)). Set it before the prepaint script if you use that.

### `respectReducedMotion` deprecated

The widget never read this option, so it never had an effect. The widget follows `prefers-reduced-motion` without it: the FAB and the panel's tiles and buttons lose their transitions, and structure navigation jumps instead of scrolling smoothly. The option is still accepted and is removed in 2.0. Remove it from your configuration; nothing changes for visitors.

### `DEFAULT_STATE` type deprecated

The constant `DEFAULT_STATE` in the package's types is deprecated and removed in 2.0. It was never exported as a value (the package's main entry exports types only), so it only served in type positions such as `typeof DEFAULT_STATE`, which is `WidgetState`. Use `WidgetState` instead. Nothing changes at runtime.

## 1.6.0

### Default shortcut `Alt`+`Shift`+`K`

The default shortcut that opens the panel changed from `Ctrl`+`Alt`+`A` to `Alt`+`Shift`+`K`: `Ctrl`+`Alt`+`A` is VoiceOver's "read all" on macOS (VO = `Control`+`Option`), and Windows reports AltGr as `Ctrl`+`Alt`. Pages without `keyboardShortcut` get the new combo. Update help texts or an accessibility statement that names the old one, or keep it with `keyboardShortcut: 'ctrl+alt+a'`. The button announces its shortcut through `aria-keyshortcuts`. Details: [configuration.md](./configuration.md#keyboard-shortcuts).

### Profile `blind` deprecated; profiles are toggles

- The panel no longer offers "Blind (screen reader)": it only switched visual aids and structure navigation, which a screen reader user does not need. `applyProfile('blind')` still works, logs a `console.warn` once per page (also without `debug`) and is removed in 2.0. Replace it with the settings you need, e.g. `set('highlightLinks', true)`.
- Pressing a pressed profile in the panel undoes it: the settings it changed return to their earlier values, which persist in the new optional state field `profileUndo`. Stored states without it load unchanged. `applyProfile()` still only applies.
- `seizureSafe` (ID unchanged) is labelled "Reduce motion".

### New and changed settings

- **Text spacing**, new feature ID `textSpacing` (additive): line height 1.5, paragraph spacing 2 em, letter spacing 0.12 em and word spacing 0.16 em (WCAG 1.4.12). The top letter-spacing step is 0.12 em instead of 0.1 em; a stored 0.1 is read as 0.12.
- **Readable font** (ID `dyslexiaFont` unchanged) instead of the dyslexia font: "Atkinson Hyperlegible", Verdana, Tahoma, sans-serif instead of OpenDyslexic and Comic Sans. Nothing is downloaded; Atkinson Hyperlegible applies only where it is installed. Icon fonts and code keep their fonts.
- **Steppers and a radio group:** font size, line height and letter spacing have decrease and increase buttons instead of sliders that wrapped back to off; the four contrast modes are a radio group. Stored levels keep their format.
- **Move panel:** a section with one button per corner and "Reset position", as an alternative to dragging (WCAG 2.5.7). The chosen corner persists in the new optional state field `fabCorner`.
- **Read aloud** reads in the page's language (the closest `lang` attribute), prefers a voice on the device, offers pause and speed (stored as `ttsRate`) and switches off when the text ends. It uses a network voice only when the device has none for the language ([privacy.md](./privacy.md#text-to-speech-web-speech-api)).
- **Structure navigation** is a view inside the panel. It lists the headings and landmarks of your page and no longer writes IDs or the URL hash into it.

### Effects on your page

- **Text size zooms `<body>`** with CSS `zoom`: the page scales like browser zoom, and host classes keep their proportions; the widget's own UI stays at 100 %. Overlays that scripts place from `getBoundingClientRect()` are offset by the zoom factor ([package README](../packages/widget/README.md#features), footnote 1); for such pages 1.7 adds `textSizeMode: 'rem'`.
- **Only active settings touch your page.** Up to 1.5, a stored or opened state applied typography rules to your text even with every setting off. Now no widget rule matches with every setting off; line height and letter spacing apply only while their setting is on. A stored level without its setting has no effect, and `set()` with a level switches its setting on.
- **Colour settings combine:** contrast, grayscale and inversion form one filter chain instead of overwriting each other. High contrast now darkens every tone except white.
- **Read aloud and structure navigation are no longer stored:** after a reload they are off.

### Loading, storage and security

- **No `'unsafe-inline'`:** the critical CSS is static and injected as a constructed stylesheet (fallback: `<style id="aw-critical-css">` with the loader's nonce), and `integrity.json` publishes its hash as `criticalCssHash`. The loader copies its nonce onto the core script and the stylesheet. Recipes: [csp.md](./csp.md).
- **Trusted Types:** the loader creates the policy `accessibility-widget` for the core URL. If you enforce Trusted Types, add the name to your `trusted-types` directive.
- **The config must be a plain object set by a script:** the loader ignores a global that markup defines (DOM clobbering) and reads only the object's own properties, so a polluted `Object.prototype` cannot choose the core URL. Keys a config inherits from a prototype (`Object.create(…)`) are not read.
- **A second loader tag does nothing:** with two tags on a page, e.g. a CMS plugin and a manual snippet, the first copy runs and the second is a no-op. Before, the last copy replaced `window.AccessibilityWidget`.
- **`initialFeatures` are not stored on a first visit:** they apply from memory until the visitor changes a setting and are stored with that change. `getState()` still reports them.

## 1.5.x

### Core and stylesheet load next to the loader (1.5.1)

Loaders up to 1.5.0 took core and stylesheet from `/accessibility-widget/` on the page's origin, so the CDN one-liner requested the core from your own site: the button rendered, but the panel never opened unless `corePath` / `cssPath` were set. Since 1.5.1 the loader takes both from its own directory; from the CDN's `v<major>/` alias, from the immutable directory of its release, pinned with the SRI hashes baked into it. Self-hosted, set `corePath` / `cssPath` if the loader lives in another directory than core and stylesheet. A bundled or inlined loader, which cannot see its own URL, keeps the old default. Self-hosted default URLs get no baked SRI hash; set `coreIntegrity` / `cssIntegrity` to pin them ([usage.md](./usage.md#self-hosting-where-the-loader-looks-for-the-core)).

### Failed loads are retried (1.5.1)

A failed core or stylesheet load dispatches `accessibility-widget:error` (`{ phase, url }`) and is retried on the next click or API call. Before, a failed core load stayed failed until the page was reloaded.

### `statementUrl` allowlist (1.5.1, 1.5.2)

`statementUrl`, also passed to `open({ statementUrl })`, accepts only absolute `http(s)` and `mailto:` URLs and relative paths. Other schemes (`javascript:`, `data:`, `vbscript:`, `file:`) and scheme-relative values such as `//host/…` render no link; link a statement on another host with an absolute `https://` URL. A rejected `open()` value falls back to the configured `statementUrl`.

### Profiles keep language, XL mode and button position (1.5.1)

A profile, from the panel or `applyProfile()`, used to drop the chosen language, the "Oversized widget" mode and a moved button. It now keeps them.

### Latvian (1.5.0)

1.5.0 added Latvian (`lv`) as a panel language. Nothing to do.

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Was beim Update des Widgets zu prüfen ist: veraltete Optionen und Verhaltensänderungen, die Integratoren bemerken können. Minor- und Patch-Releases lassen die öffentliche API funktionieren; erst ein Major-Release entfernt, was veraltet ist.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

### Update von 1.x auf 2.0

2.0 ist das Major-Release, das die in 1.x aufgeschobenen Breaking Changes bündelt; alles andere funktioniert weiter. Nichts davon erreicht deine Website von selbst: Der gleitende Alias `…/v1/` bleibt auf dem letzten Release von 1.x, weil jedes Release nur den Alias seines eigenen Majors aktualisiert, und ein npm-Bereich wie `^1.7.0` schließt 2.0 aus. Wechsle, sobald du die Liste unten durchgegangen bist. Was 1.x noch bekommt: [SECURITY.md](../SECURITY.md#unterstützte-versionen).

| Einbindung            | 1.x                                               | 2.0                                                                         |
| --------------------- | ------------------------------------------------- | --------------------------------------------------------------------------- |
| CDN, gleitender Alias | `…/accessibility-widget/v1/…`                     | `…/accessibility-widget/v2/…`                                               |
| CDN, mit SRI gepinnt  | `…/accessibility-widget/1.x.y/…` und seine Hashes | `…/accessibility-widget/2.x.y/…` und die Hashes aus seiner `integrity.json` |
| npm                   | `"@bauer-group/accessibility-widget": "^1.7.0"`   | `"@bauer-group/accessibility-widget": "^2.0.0"`                             |

Was zu tun ist, nach dem, was deine Website nutzt; die [Abschnitte zu 2.0.0](#200-1) unten zeigen zu jedem Punkt den Code vorher und nachher.

**Jede Einbindung**

- Mit `locale: 'auto'`, dem Standard, bekommt eine Seite, deren Sprache und deren Browsersprache der Besucher:innen das Widget nicht unterstützt, Button-Beschriftung und Panel jetzt auf Englisch statt auf Deutsch. Um Deutsch zu behalten, setze `fallbackLocale: 'de'` ([Englisch als Fallback-Sprache](#englisch-als-fallback-sprache-fallbacklocale)).
- Ersetze die Profil-IDs `visionImpaired`, `motor`, `cognitive`, `seizureSafe` und `adhd` durch `easierToSee`, `easierToOperate`, `easierToRead`, `reduceMotion` und `fewerDistractions`: in deinen Aufrufen, Event-Listenern, Code, der `getState().profileUndo` liest, Typen und Tests ([Profile](#profile-nach-ihrer-wirkung-benannt)).
- Ersetze `applyProfile('blind')`, das jetzt nichts mehr ändert, durch `set()`-Aufrufe für die Einstellungen, die du brauchst ([Profil `blind`](#profil-blind-entfernt)).
- Entferne CSS deiner Seite für `.aw-*`-Klassen oder `#aw-panel`, und passe Skripte und End-to-End-Tests an, die die Elemente des Widgets in `document` suchen: Button und Panel liegen in einem Shadow Root. Gestalte das Widget über seine Config-Felder, bediene es über die API oder über Locators, die in den Shadow Root hineingehen ([Shadow Root](#button-und-panel-in-einem-shadow-root-das-css-ist-im-core)).

**Event-Listener und API-Aufrufe**

- `profileApplied`, `localeChanged` und `reset` kommen auch bei den Entscheidungen der Besucher:innen im Panel, und jedes `detail` trägt `source`. Wo nur deine eigenen Aufrufe zählen, prüfe `detail.source === 'api'`; Code, der ein ganzes `detail` vergleicht, bekommt `{ source }` statt `{}` ([Events](#dieselben-events-aus-dem-panel-und-über-die-api)).
- Warte mit `await` auf `setPosition()`, bevor du die Position des Buttons liest: Es gibt ein Promise zurück und wirkt, sobald der Core geladen ist ([Events](#dieselben-events-aus-dem-panel-und-über-die-api)).
- Lass `setPosition()` weg, solange deine Seite das Widget mit `destroy()` entfernt hält, etwa in einem Resize- oder Layout-Hook: Wie `set()` bindet es das Widget jetzt zuerst wieder ein, wo 1.x nichts tat, solange der Button fehlte ([Events](#dieselben-events-aus-dem-panel-und-über-die-api)).
- `reset()` setzt zurück, ohne die Seite neu zu laden, und gibt ein Promise zurück. Hat sich deine Seite auf das Neuladen verlassen, aktualisiere sie beim Event `reset` oder `stateChange` ([Reset](#reset-setzt-ohne-neuladen-zurück)).
- Entferne einen Zweig für `phase: 'css-load'` des Events `error`; 2.0 sendet sie nie ([Shadow Root](#button-und-panel-in-einem-shadow-root-das-css-ist-im-core)).

**Self-Hosting (npm, `dist/`)**

- Kopiere den Loader, den Core, den Ordner `i18n/` und, falls genutzt, das Prepaint-Skript. `accessibility-widget.min.css` und der npm-Export `./styles` entfallen: Nimm die Datei aus deinem Kopierschritt, entferne ihren `<link>` und `cssPath` und `cssIntegrity` aus deiner Config ([Shadow Root](#button-und-panel-in-einem-shadow-root-das-css-ist-im-core)).

**Content Security Policy**

- Eine Policy, die die `<style>`-Fallbacks per Hash erlaubt, ersetzt die Quelle `criticalCssHash` durch die drei `styleHashes` der eingebundenen Version; der CDN-Origin wird in `style-src` nicht mehr gebraucht ([Shadow Root](#button-und-panel-in-einem-shadow-root-das-css-ist-im-core)).

**TypeScript**

- Lösche `respectReducedMotion` aus typisierten Configs ([`respectReducedMotion`](#respectreducedmotion-entfernt)).
- Ersetze `typeof DEFAULT_STATE` durch den Typ `WidgetState` ([`DEFAULT_STATE`](#default_state-entfernt)).
- `reset()` und `setPosition()` geben jetzt `Promise<void>` zurück; eine Lint-Regel gegen unbehandelte Promises verlangt `await` oder `void` davor.

#### Veraltet in 2.0

Diese funktionieren in 2.x weiter und entfallen in einem späteren Major-Release, frühestens 3.0:

| Veraltet                                                                                           | Was 2.x tut                                                                       | Stattdessen                                                                           |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Die IDs aus 1.x in `applyProfile()`: `visionImpaired`, `motor`, `cognitive`, `seizureSafe`, `adhd` | wendet das umbenannte Preset an; mit `debug: true` warnt jede ID einmal pro Seite | `easierToSee`, `easierToOperate`, `easierToRead`, `reduceMotion`, `fewerDistractions` |
| `cssPath`, `cssIntegrity`                                                                          | ignoriert; mit `debug: true` warnt der Core, solange sie gesetzt sind             | nichts: Der Core bringt das Widget-CSS mit, und `coreIntegrity` deckt es ab           |

### Update von 1.4 oder 1.5

Wer von 1.4 oder 1.5 kommt: die Änderungen bis zum letzten Release von 1.x in Kürze, danach die [Liste zu 2.0 oben](#update-von-1x-auf-20); die Abschnitte darunter erklären jeden Punkt.

**Jede Einbindung**

- Das Standardkürzel, das das Panel öffnet, ist seit 1.6 `Alt`+`Umschalt`+`K`. Nennt ein Hilfetext oder deine Erklärung zur Barrierefreiheit `Strg`+`Alt`+`A`, aktualisiere sie, oder behalte das alte Kürzel mit `keyboardShortcut: 'ctrl+alt+a'`.
- `statementUrl` muss eine absolute `https://`-URL (oder `http://`, `mailto:`) oder ein relativer Pfad sein; `//host/…` erzeugt seit 1.5.1 keinen Link.
- `primaryColor` muss ein Farbwert sein; alles andere fällt auf den Standard zurück ([theming.md](./theming.md#primarycolor-1)).
- `window.AccessibilityWidgetConfig` per Script als einfaches Objekt setzen; nur seine eigenen Properties werden gelesen (1.6).
- Die Interna des Widgets nicht gestalten oder per Script ansprechen (`.aw-*`-Klassen, `data-aw-*`-Attribute, `--aw-*`-Properties): 1.6 und 1.7 haben das Markup des Panels und seinen Platz im DOM geändert, und 2.0 verlegt Button und Panel in einen Shadow Root, wo dein CSS sie nicht mehr erreicht ([theming.md](./theming.md#shadow-dom-1)). Eigene End-to-End-Tests, die das Panel bedienen, anpassen.

**Self-Hosting (npm, `dist/`)**

- Das ganze `dist/`-Verzeichnis eines Builds ersetzen: Loader, Core, den Ordner `i18n/` mit den Sprachpaketen (1.7) und, falls genutzt, das Prepaint-Skript (1.7). Den Core neben dem Loader lassen oder `corePath` setzen (1.5.1).
- Den Browser Core und Pakete nach einem Update revalidieren lassen oder jedes Release aus einem eigenen Verzeichnis ausliefern; von einem fremden Origin mit CORS-Headern ([usage.md](./usage.md#self-hosting-wo-der-loader-den-core-sucht)).

**Content Security Policy**

- Den Origin des Cores in `connect-src` für die Sprachpakete erlauben (1.7).
- Wer Trusted Types erzwingt, ergänzt `accessibility-widget` in der Direktive `trusted-types` (1.6).
- Das Widget braucht seit 1.6 kein `'unsafe-inline'` ([csp.md](./csp.md#-deutsch)).

**TypeScript**

- Eigene `Window`-Deklarationen von `AccessibilityWidget` und `AccessibilityWidgetConfig` entfernen; mit abweichendem Typ scheitern sie jetzt mit TS2717 (1.7).

**Optional**

- `textSizeMode: 'rem'`, wenn die Textgröße Overlays versetzt, die deine Skripte platzieren (1.7); das Prepaint-Skript für Einstellungen vor dem ersten Paint (1.7); `init()` aus dem ESM-Einstieg für gebündelte Apps (1.7); `destroy()` und `mount()` für Single-Page-Apps (1.7, [spa.md](./spa.md#-deutsch)); `disabledFeatures` für die neuen Kacheln `textSpacing` (1.6), `hideImages`, `saturation` und `textAlign` (1.7), wenn du sie nicht willst.

### 2.0.0

#### Englisch als Fallback-Sprache; `fallbackLocale`

Mit `locale: 'auto'`, dem Standard, nimmt das Widget seine Sprache aus `<html lang>`, sonst aus der Browsersprache. Ist keine davon eine der unterstützten Locales, beschriftete 1.x den Button und öffnete das Panel auf Deutsch; 2.0 nimmt Englisch. Die neue Option `fallbackLocale` setzt einen anderen Fallback: eine unterstützte Locale wie `'de'`; jeder andere Wert wird ignoriert, und Englisch gilt (mit `debug: true` meldet der Core eine Warnung). Eine konfigurierte `locale` und eine von Besucher:innen im Panel gewählte Sprache gehen weiterhin vor. **Wer den deutschen Fallback von 1.x behalten will, setzt `fallbackLocale: 'de'`.**

```js
// 2.0 mit dem Fallback von 1.x: Deutsch für Sprachen, die das Widget nicht unterstützt
window.AccessibilityWidgetConfig = { fallbackLocale: 'de' };
```

#### Dieselben Events aus dem Panel und über die API

Eine Änderung im Panel sendet jetzt dieselben Events wie der API-Aufruf, der sie vornimmt. Bisher kamen `profileApplied` und `localeChanged` nur bei `applyProfile()` und `setLocale()`, und ein im Panel gewähltes Profil, eine Sprache oder ein Reset sendete nur `stateChange`. Das `detail` jedes Events hat außerdem ein neues Feld `source`: `'panel'` (die Besucher:in im Panel), `'api'` (dein Skript) oder `'loader'` (der Button und sein Tastenkürzel, eine Änderung in einem anderen Tab, ein fehlgeschlagener Ladevorgang). Die [Event-Tabelle](../packages/widget/README.md#events-1) nennt, wann jedes Event kommt.

- Ein Listener von `profileApplied`, `localeChanged` oder `reset` läuft jetzt auch bei den Entscheidungen der Besucher:innen im Panel. Soll er nur auf deine eigenen Aufrufe reagieren, prüfe `detail.source === 'api'`.
- Code, der ein ganzes `detail` vergleicht (`{}` bei `close` und `reset`), bekommt jetzt `{ source }`.
- `setPosition()` nimmt den Weg der Positions-Buttons im Panel: Es gibt ein Promise zurück, lädt den Core wie `set()`, sendet `stateChange`, und `setPosition(null)` vergisst auch, wohin die Besucher:in das Panel gezogen hat, wie „Position zurücksetzen“. Warte auf das Promise, bevor du die Position des Buttons liest. Wie `set()` bindet es ein mit `destroy()` entferntes Widget zuerst wieder ein; 1.x ignorierte den Aufruf, solange der Button fehlte. Lass ihn also weg, solange deine Seite das Widget entfernt hält.
- `set('tts', true)` startet das Vorlesen, solange das Panel offen ist, wie die Kachel im Panel; bei geschlossenem Panel tut es weiterhin nichts.
- Neu: `set('ttsRate', 1.25)` setzt die Vorlesegeschwindigkeit (0.75, 1, 1.25 oder 1.5) wie die Tempo-Buttons im Panel.

```js
// 1.x: lief nur bei deinen eigenen applyProfile()-Aufrufen (updateMyUi steht für deinen Code)
AccessibilityWidget.on('profileApplied', ({ profile }) => updateMyUi(profile));

// 2.0: läuft auch bei den Entscheidungen im Panel; auf eigene Aufrufe beschränken
AccessibilityWidget.on('profileApplied', ({ profile, source }) => {
  if (source === 'api') updateMyUi(profile);
});
```

```js
// 1.x: gab nichts zurück; der Loader verschob den Button selbst
AccessibilityWidget.setPosition({ x: 40, y: 200 });

// 2.0: lädt den Core; darauf warten, bevor du die Position des Buttons liest
await AccessibilityWidget.setPosition({ x: 40, y: 200 });
```

#### `reset()` setzt ohne Neuladen zurück

`AccessibilityWidget.reset()` löschte bisher die gespeicherten Einstellungen und lud die Seite neu, während „Alle Einstellungen zurücksetzen“ im Panel ohne Neuladen zurücksetzte, dabei aber einen State mit allen Features aus speicherte. Beide tun jetzt dasselbe, ohne Neuladen: Die gespeicherten Einstellungen und die gezogene Panel-Position werden gelöscht, die Seite sieht aus wie beim ersten Besuch (einschließlich der `initialFeatures` der Website), das Vorlesen stoppt, die Lesehilfen verschwinden, der Button kehrt in seine konfigurierte Ecke zurück, und ein offenes Panel zeigt die Standardwerte in der konfigurierten Sprache.

- `reset()` lädt die Seite nicht mehr neu und gibt ein Promise zurück, das sich erfüllt, sobald der Reset fertig ist; es lädt den Core wie `set()`. Hat sich deine Seite auf das Neuladen verlassen, aktualisiere sie stattdessen beim Event `reset` oder `stateChange`.
- Mit `initialFeatures` bringt der Reset-Button im Panel sie jetzt zurück, wie es das Neuladen nach `reset()` immer tat; bisher schaltete er sie aus und speicherte das.
- Der Reset-Button im Panel stellt jetzt auch die konfigurierte Sprache des Panels wieder her; bisher blieb die gewählte bis zur nächsten Seite.

```js
// 1.x: löschte die Einstellungen und lud die Seite neu
AccessibilityWidget.reset();

// 2.0: setzt ohne Neuladen zurück und erfüllt sich danach; aktualisiere, was am Neuladen hing
AccessibilityWidget.on('reset', () => refreshMyPage());
await AccessibilityWidget.reset();
```

#### Profile nach ihrer Wirkung benannt

Die Profil-Presets heißen nach dem, was sie tun, nicht mehr nach einer Behinderung oder Erkrankung. Was jedes einschaltet, bleibt gleich.

| ID in 1.x        | ID in 2.0           | Beschriftung im Panel                         |
| ---------------- | ------------------- | --------------------------------------------- |
| `visionImpaired` | `easierToSee`       | Besser sehen (bisher „Sehbehinderung“)        |
| `motor`          | `easierToOperate`   | Leichter bedienen (bisher „Motorik“)          |
| `cognitive`      | `easierToRead`      | Besser lesen (bisher „Kognition / Lesehilfe“) |
| `seizureSafe`    | `reduceMotion`      | Weniger Bewegung (seit 1.6)                   |
| `adhd`           | `fewerDistractions` | Weniger Ablenkung (bisher „ADHS / Fokus“)     |

`applyProfile()` akzeptiert die IDs aus 1.x weiterhin als veraltete Aliase, `applyProfile('seizureSafe')` funktioniert also weiter; mit `debug: true` schreibt jeder Alias einmal pro Seite eine `console.warn`. Ein späteres Major-Release entfernt sie. Gespeicherte Einstellungen brauchen nichts: Ein Undo-Eintrag unter einer ID aus 1.x (`profileUndo.seizureSafe`) zieht beim Laden auf die neue ID um, ein vor dem Update gedrücktes Profil lässt sich im Panel also weiter zurücknehmen.

Was sich für deinen Code ändert:

- Das Event `profileApplied` meldet die ID aus 2.0, auch wenn du die aus 1.x angewendet hast: `applyProfile('seizureSafe')` sendet `{ profile: 'reduceMotion' }`.
- `getState().profileUndo` hat die IDs aus 2.0 als Schlüssel.
- Der Typ `ProfileId` kennt nur die IDs aus 2.0; eine ID aus 1.x als `ProfileId` kompiliert nicht mehr.
- Ersetze die IDs aus 1.x in deinen Aufrufen, Listenern und Tests durch die aus 2.0.

```js
// 1.x
await AccessibilityWidget.applyProfile('seizureSafe');
AccessibilityWidget.on('profileApplied', ({ profile }) => {
  if (profile === 'seizureSafe') pauseMyCarousel();
});

// 2.0: applyProfile('seizureSafe') funktioniert weiter, das Event meldet aber 'reduceMotion'
await AccessibilityWidget.applyProfile('reduceMotion');
AccessibilityWidget.on('profileApplied', ({ profile }) => {
  if (profile === 'reduceMotion') pauseMyCarousel();
});
```

#### Profil `blind` entfernt

`applyProfile('blind')` (veraltet seit 1.6) liefert `false` und ändert nichts. Es schaltete Strukturnavigation, Link-Hervorhebung und Fokusrahmen ein, visuelle Hilfen, die Screenreader-Nutzer:innen nicht brauchen; das Panel bietet es seit 1.6 nicht mehr an. Die Warnung, die es einmal pro Seite schrieb, auch ohne `debug`, erscheint jetzt nur mit `debug: true`, weiterhin einmal pro Seite. Ein gespeicherter State mit einem Undo-Eintrag für `blind` (`profileUndo.blind`) lädt wie bisher, ohne diesen Eintrag; die Einstellungen, die es eingeschaltet hat, bleiben, bis Besucher:innen sie ausschalten. Wenn du es aufrufst, ersetze es durch die Einstellungen, die du brauchst, z. B. `set('highlightLinks', true)` und `set('focusOutline', true)`.

```js
// 1.x
await AccessibilityWidget.applyProfile('blind');

// 2.0
await AccessibilityWidget.set('highlightLinks', true);
await AccessibilityWidget.set('focusOutline', true);
```

#### Button und Panel in einem Shadow Root; das CSS ist im Core

Button, Panel und Lesehilfen liegen jetzt in einem offenen Shadow Root eines Elements, `<accessibility-widget-root>`, am Ende von `<body>`. Das CSS deiner Seite erreicht sie nicht mehr, und ihres erreicht deine Seite nicht mehr ([theming.md](./theming.md#shadow-dom-1)). Das Widget-CSS ist Teil des Core-Bundles, das es in den Shadow Root übernimmt: ein Request weniger, und das Panel öffnet nie ohne Styles und wartet auf kein Stylesheet.

- **CSS deiner Seite für `.aw-*`-Klassen oder `#aw-panel` wirkt nicht mehr.** Diese waren nie öffentlich; gestalte das Widget über die Config-Felder `primaryColor`, `position`, `offset` und `zIndex` ([theming.md](./theming.md#öffentliche-theming-api)). Das Widget stellt keine `::part()` bereit.
- **Skripte und End-to-End-Tests,** die Button oder Panel mit `document.querySelector('.aw-fab')` oder `document.getElementById('aw-panel')` suchen, bekommen jetzt `null`. Suche in `document.querySelector('accessibility-widget-root').shadowRoot`, oder nutze die Locators von Playwright, die in offene Shadow Roots hineingehen. Solange der Fokus im Widget ist, ist `document.activeElement` das Host-Element; sein `shadowRoot.activeElement` ist das fokussierte Bedienelement.
- **Die Einstellungen der Besucher:innen verändern die eigene Oberfläche des Widgets nicht mehr:** lesefreundliche Schrift, großer Cursor, hervorgehobene Links und die Fokus-Einstellung verändern deine Seite, das Panel behält seine eigene Schrift, seine Cursor und seinen zweifarbigen Fokusrahmen.
- **Self-Hosting: zwei Dateien statt drei.** `accessibility-widget.min.css` wird nicht mehr gebaut oder veröffentlicht, und der npm-Export `@bauer-group/accessibility-widget/styles` entfällt. Kopiere den Loader, den Core, den Ordner `i18n/` und, falls genutzt, das Prepaint-Skript, und entferne einen `<link>`, den du für das Stylesheet ergänzt hast. Loader und Core gemeinsam ersetzen ([usage.md](./usage.md#self-hosting-wo-der-loader-den-core-sucht)).
- **`cssPath` und `cssIntegrity` sind veraltet und werden ignoriert;** mit `debug: true` warnt der Core, solange sie gesetzt sind, und `coreIntegrity` deckt jetzt das CSS ab. Ein späteres Major-Release entfernt die Schlüssel.
- **Das Event `error` kennt kein `phase: 'css-load'` mehr,** und der Typ `WidgetEventMap` lässt es weg.
- **Content Security Policy:** Konstruierte Stylesheets brauchen auch im Shadow Root kein `style-src`, und der CDN-Origin wird in `style-src` nicht mehr gebraucht. Für Browser ohne konstruierte Stylesheets veröffentlicht `integrity.json` drei Hashes als `styleHashes`, die `criticalCssHash` ersetzen: die Host-Regeln im `<head>`, die FAB-Regeln und das Widget-CSS im Shadow Root ([csp.md](./csp.md#rezept-3--hash-statt-nonce-statische-oder-gecachte-seiten)).

```css
/* 1.x: CSS der Seite, das den Button umgestaltete; 2.0 ignoriert es */
.aw-fab {
  background: #1a1a1a;
}
```

```js
// 2.0: Die Config-Felder gestalten das Widget
window.AccessibilityWidgetConfig = { primaryColor: '#1a1a1a', position: 'bottom-left' };
```

```js
// 1.x: ein Skript oder Test, der den Button im Dokument anklickte
document.querySelector('.aw-fab').click();

// 2.0: Die API öffnet das Panel
await AccessibilityWidget.open();

// 2.0 in einem Playwright-Test: Locators gehen in den offenen Shadow Root (englische Beschriftung)
await page.getByRole('button', { name: 'Accessibility settings' }).click();
```

```js
// 1.x, selbst gehostet
window.AccessibilityWidgetConfig = {
  corePath: '/assets/a11y/accessibility-widget-core.min.js',
  cssPath: '/assets/a11y/accessibility-widget.min.css',
};

// 2.0: Der Core bringt das CSS mit
window.AccessibilityWidgetConfig = {
  corePath: '/assets/a11y/accessibility-widget-core.min.js',
};
```

```text
1.x  style-src 'self' https://widgets.professional-hosting.com 'sha256-…'   (criticalCssHash)
2.0  style-src 'self' 'sha256-…' 'sha256-…' 'sha256-…'                       (styleHashes)
```

#### `respectReducedMotion` entfernt

`WidgetConfig` kennt `respectReducedMotion` nicht mehr, veraltet seit 1.7, weil kein Release die Option je gelesen hat. Eine typisierte Config, die sie setzt, kompiliert nicht mehr (TS2353, „Object literal may only specify known properties“); eine Config in reinem JavaScript, die sie noch setzt, wird genauso aufgelöst wie eine ohne sie, ohne Warnung. Das Widget folgt `prefers-reduced-motion` auch ohne sie, wie bisher. Entferne den Schlüssel.

```ts
// 1.x
const config: WidgetConfig = { locale: 'de', respectReducedMotion: true };

// 2.0
const config: WidgetConfig = { locale: 'de' };
```

#### `DEFAULT_STATE` entfernt

Die Typdeklaration `DEFAULT_STATE`, veraltet seit 1.7, entfällt. Das Paket hat sie nie als Wert exportiert; sie diente also nur TypeScript-Code in Typpositionen wie `typeof DEFAULT_STATE`, und dieser Code scheitert jetzt mit TS2305 („Module … has no exported member 'DEFAULT_STATE'“). Verwende den Typ `WidgetState`, der `typeof DEFAULT_STATE` schon immer war. Zur Laufzeit ändert sich nichts.

```ts
// 1.x
import type { DEFAULT_STATE } from '@bauer-group/accessibility-widget';
type Defaults = typeof DEFAULT_STATE;

// 2.0
import type { WidgetState } from '@bauer-group/accessibility-widget';
type Defaults = WidgetState;
```

### 1.7.0

#### `getState()` liefert einen geprüften State

`AccessibilityWidget.getState()` lieferte bis zum Laden des Cores das gespeicherte JSON unverändert. Jetzt liefert es den State, den der Core daraus liest, nach denselben Regeln geprüft: jedes Feature als Boolean, unbekannte Schlüssel entfernt, eine ungültige Stufe auf ihrem Standard, eine ungültige Sprache, Ecke, Geschwindigkeit oder FAB-Position weggelassen, Vorlesen und Strukturnavigation aus, ein Zeichenabstand von 0,1 em (1.5 und früher) als 0,12 em. Es liefert weiterhin `null`, wenn nichts gespeichert und kein `initialFeatures` konfiguriert ist.

Vor dem ersten Paint wendet der Loader nun ebenfalls nur geprüfte Werte an. Ein von Hand geänderter oder fehlerhafter gespeicherter Wert erschien bisher auf der Seite, bis der Core lud und ihn verwarf; jetzt erscheint er nie.

#### `storageKey` und `position` wie im Core aufgelöst

Der Loader löst beide nun auf, wie es der Core schon immer tat: `storageKey` getrimmt, ein leerer durch den Standard ersetzt; eine `position`, die keine der vier Ecken ist, durch `bottom-right`. Bisher las der Loader einen solchen Schlüssel unverändert und übersah so die Einstellungen, die der Core unter dem getrimmten oder dem Standard-Schlüssel gespeichert hatte, und gab dem FAB die Klasse einer unbekannten Ecke, die kein Stil platziert.

#### `primaryColor` greift nur, wenn es eine Farbe ist

`primaryColor` erreicht den Button als CSS-Custom-Property. Der Loader setzte bisher jeden Wert, und eine Custom Property nimmt fast alles an: `url(…)` ließ den Browser ein Bild laden, ein Wort wie `notacolor` machte den Button durchsichtig. Loader und Core verwenden den Wert jetzt nur, wenn er eine schlichte Farbe ist, die der Browser als solche versteht; alles andere, auch Werte mit `var()`, `env()`, `attr()` oder `if()` und CSS-Escapes, wird ignoriert, und der Standard `#0058a3` greift (mit `debug: true` schreibt der Core eine Warnung). Zeigt dein Button nach dem Update die Standardfarbe, war dein Wert keine Farbe: siehe [theming.md](./theming.md#primarycolor-1).

#### Optionales Prepaint-Skript

Eine neue, optionale Datei, `accessibility-widget-prepaint.min.js`, wendet die gespeicherten Einstellungen wiederkehrender Besucher:innen vor dem ersten Paint an, wenn du sie synchron im `<head>` vor dem deferred Loader lädst. Ohne sie ändert sich nichts. Wer das Widget selbst hostet und sie nutzen will, kopiert sie neben den Loader. Abwägung und Snippets: [usage.md](./usage.md#3-einstellungen-vor-dem-ersten-paint-optionales-prepaint-skript).

#### Der Loader wendet gespeicherte Einstellungen an, sobald er läuft

Der Loader wartete bisher auf `DOMContentLoaded`, bevor er etwas tat. Jetzt wendet er das kritische CSS und die gespeicherten Einstellungen an, sobald er läuft, und rendert den Button bei `DOMContentLoaded`. Mit dem empfohlenen `defer`-Tag bleibt der Zeitpunkt gleich, weil ein Script mit `defer` erst nach dem Parsen des Dokuments läuft. Ein Loader-Tag ohne `defer` im `<head>` wendet die Einstellungen jetzt an, bevor der Body geparst ist, also vor dem ersten Paint.

#### Das Panel öffnet, sobald sein Stylesheet geladen ist

Der Loader lädt Core und Stylesheet parallel und öffnete das Panel bisher, sobald der Core geladen war; kam der Core zuerst an, erschien das Panel kurz ohne Stile. Jetzt öffnet das Panel, sobald das Stylesheet geladen oder fehlgeschlagen ist, spätestens 3 s, nachdem der Loader es angefordert hat. Ein Klick auf den Button und `AccessibilityWidget.open()` können daher bis zu 3 s länger dauern, solange das Stylesheet langsam ist; das Promise von `open()` erfüllt sich weiterhin, wenn das Panel öffnet. Ein fehlgeschlagenes Stylesheet wird beim nächsten Versuch weiterhin erneut angefordert.

#### Sprachen außer Deutsch und Englisch als nachgeladene Pakete

Der Core enthielt alle 29 Panel-Sprachen; jetzt enthält er Deutsch und Englisch und lädt jede andere Sprache nach, sobald das Panel sie zeigt: `i18n/<code>.json` neben dem Core, geprüft gegen den in den Core eingebackenen SRI-Digest. Der Core schrumpft von ~34 KB auf ~18 KB gzip; ein Paket kostet einen kleinen Request. Bis das Paket geladen ist, zeigt das Panel seine Texte auf Englisch (oder in der Sprache, die es vorher zeigte), blendet seine Einstellungen nach 0,2 s ab und sagt an, dass es lädt.

- **CDN-Einbindung:** nichts zu tun, außer deine CSP beschränkt `connect-src` (oder `default-src` ohne `connect-src`): dort den CDN-Origin erlauben, siehe [csp.md](./csp.md#-deutsch).
- **Self-Hosting:** den neuen Ordner `i18n/` aus `dist/` neben den Core kopieren, am besten das ganze `dist/`-Verzeichnis ([usage.md](./usage.md#-deutsch)). Von einem fremden Origin mit CORS-Headern ausliefern.
- **Ein Paket, das nicht geladen werden kann** — fehlend, blockiert oder mit abweichendem Digest —, lässt das Panel für diesen Seitenaufruf englisch, mit `lang="en"` am Panel, und dispatcht `accessibility-widget:error` mit der neuen `phase: 'locale-load'`. Die gewählte Sprache bleibt gespeichert.

#### Zehn weitere Panel-Sprachen

Das Panel deckt jetzt alle EU-Amtssprachen ab: Bulgarisch, Kroatisch, Dänisch, Estnisch, Finnisch, Irisch, Litauisch, Maltesisch, Slowakisch und Slowenisch (`bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`) kommen als Pakete hinzu, übersetzt ohne Muttersprachler-Review — Korrekturen willkommen. Mit `locale: 'auto'` (Standard) bekam eine Seite oder ein Browser in einer dieser Sprachen bisher das deutsche Panel, den Fallback für nicht unterstützte Sprachen; jetzt bekommt sie ihre eigene Sprache, als Paket geladen wie oben beschrieben, und den Namen des Buttons in dieser Sprache. Wer `locale` setzt, bekommt wie bisher die gesetzte Sprache.

- **Self-Hosting:** Die zehn neuen Pakete liegen in `dist/i18n/`; den ganzen Ordner erneut kopieren.

#### Einstellung „Bilder ausblenden“

Neue Einstellung mit eigener Kachel nach „Animationen pausieren“, Feature-ID `hideImages`: Bilder (`<img>`, auch in `<picture>`, und Elemente mit `role="img"`) werden durchsichtig, und CSS-Hintergrundbilder entfallen, auf der ganzen Seite außer der Oberfläche des Widgets. Das Layout verschiebt sich nicht, und Textalternativen bleiben für Screenreader erhalten. Die ID ist additiv: Ein gespeicherter State ohne sie liest sie als aus, und `initialFeatures` und `disabledFeatures` akzeptieren sie. Um die Kachel aus dem Panel herauszuhalten, setze `disabledFeatures: ['hideImages']`.

#### Einstellung „Sättigung“

Neue Einstellung mit eigener Kachel nach „Graustufen“, Feature-ID `saturation` mit der Stufe `saturationLevel`: Ein Stepper senkt die Farbsättigung der Seite auf 0,5 oder hebt sie auf 2; 1, die Mitte, ist aus. Sie ist ein Glied der Farbfilter-Kette und wirkt daher zusammen mit den Kontrastmodi und der Invertierung; Graustufen nehmen weiterhin alle Farbe. ID und Stufe sind additiv: Ein gespeicherter State ohne sie liest aus und 1, und `initialFeatures`, `disabledFeatures` und `set('saturationLevel', …)` akzeptieren sie. Um die Kachel aus dem Panel herauszuhalten, setze `disabledFeatures: ['saturation']`.

#### Einstellung „Text linksbündig“

Neue Einstellung mit eigener Kachel nach „Textabstände“, Feature-ID `textAlign`: Absätze, Listenpunkte, Zitate, Beschriftungen und Überschriften beginnen am Zeilenanfang statt im Blocksatz oder zentriert (WCAG 1.4.8); auf Seiten von rechts nach links ist das der rechte Rand. Die Kachel nennt den Rand der Leserichtung der Seite, „Text linksbündig“ oder „Text rechtsbündig“, gleich in welcher Sprache das Panel ist. Tabellenzellen behalten ihre Ausrichtung, und Text direkt in einem `<div>` behält die der Seite. Die ID ist additiv: Ein gespeicherter State ohne sie liest sie als aus. Um die Kachel aus dem Panel herauszuhalten, setze `disabledFeatures: ['textAlign']`.

#### Das Panel ist nicht modal

Das Panel war als modaler Dialog ausgezeichnet (`aria-modal="true"`) und hielt den Tastaturfokus mit einer Fokusfalle fest, obwohl die Seite dahinter klickbar blieb. Jetzt ist es ein nicht-modaler Dialog: Besucher:innen sehen die Wirkung jeder Einstellung auf der Seite und können die Seite weiter bedienen, während das Panel offen ist.

- Wo der Browser die Popover-API unterstützt, ist das Panel ein manuelles Popover im Top Layer: über jedem Element der Seite, gleich welcher `z-index`, und es bleibt offen, wenn auf die Seite geklickt wird. Ohne Popover-API ist es wie bisher positioniert, mit `z-index: 2147483647`. `zIndex` setzt weiterhin nur den z-index des Buttons.
- Im Top Layer liegt das Panel in Chrome, Edge und Safari außerhalb des Farbfilters der Seite: „Farben invertieren“, die Kontrastmodi, „Graustufen“ und „Sättigung“ ändern dort Seite und Button, das Panel behält aber seine eigenen Farben, denn nach CSS Positioned Layout 4 erreichen die Effekte von Vorfahren den Top Layer nicht. Firefox wendet den Filter der Seite weiterhin auch auf das Panel an, wie es in 1.6 alle Browser taten.
- Das Panel folgt dem Button in der Fokusreihenfolge: Tab vom Button führt ins Panel, Umschalt+Tab vom ersten Bedienelement zurück zum Button, Tab nach dem letzten geht auf der Seite weiter. Das Panel-Element steht jetzt im DOM direkt nach dem Button, nicht am Ende von `<body>`.
- Escape schließt das Panel weiterhin, wo auch immer der Fokus steht, aber nicht mehr, wenn ein Bedienelement der Seite die Taste schon behandelt hat (`preventDefault()`). Der Fokus kehrt nur aus dem Panel zum Button zurück; ein Fokus auf der Seite bleibt, wo er ist, statt zum Button zu springen. Dasselbe gilt für `AccessibilityWidget.close()`.
- Auf Viewports bis 520 px ist das Panel eine Vollbildansicht, die Seite und Button verdeckt. Dort bleibt es modal wie in 1.6: `aria-modal="true"`, und Tab springt innerhalb des Panels im Kreis. Es wechselt, wenn der Viewport diese Breite oder Höhe überschreitet, während es offen ist.

#### Das Panel öffnet neben einem verschobenen Button

Wo der Browser CSS Anchor Positioning unterstützt, hängt das Panel am Button: über einem Button unten, unter einem Button oben, und es wechselt auf die Seite mit mehr Platz. Ein mit `draggableFab` oder `setPosition()` verschobener Button brachte das Panel bisher in die ihm nächste Ecke des Viewports; jetzt öffnet das Panel direkt neben dem Button und folgt ihm, solange es offen ist. Ein von Besucher:innen verschobenes Panel bleibt, wo es abgelegt wurde, und die Vollbildansicht auf kleinen Bildschirmen bleibt unverändert. Solange das Panel offen ist, wird der Button bei Hover oder Fokus nicht mehr größer. Browser ohne Anchor Positioning behalten die Platzierung von 1.6.

#### `destroy()` und `mount()`

Neu: `AccessibilityWidget.destroy()` entfernt das Widget von der Seite und hinterlässt dort keine Spur; die gespeicherten Einstellungen bleiben. `AccessibilityWidget.mount()` bringt es zurück. Solange du sie nicht aufrufst, ändert sich nichts. Nach `destroy()` bindet ein Aufruf von `open()`, `set()`, `applyProfile()` oder `setLocale()` das Widget zuerst wieder ein, ebenso das Loader-Skript, wenn es erneut läuft; bisher tat es auf einer Seite, auf der der Loader schon gelaufen war, nichts. Details: [Package-README](../packages/widget/README.md#runtime-api).

#### Das Widget kommt nach Single-Page-Navigation zurück

Ersetzte oder leerte eine Single-Page-App den `<body>` (Turbo Drive, htmx, Astro View Transitions), verschwanden der Button, ein offenes Panel und die Lesehilfen bis zum nächsten vollständigen Seitenaufruf, und Astros Swap entfernte zudem die Einstellungen der Besucher:innen von `<html>`. Der Loader beobachtet jetzt die Kinder von `<html>` und `<body>` und setzt im nächsten Animation Frame den Button, das offene Panel, die Lesehilfen, seine Attribute und Custom Properties auf `<html>` und sein Stylesheet wieder ein. Entfernt deine Seite den Button absichtlich, ruf stattdessen `AccessibilityWidget.destroy()` auf.

#### Einstellungen folgen anderen Tabs

Eine in einem Tab oder Fenster geänderte Einstellung erschien in den anderen Tabs deiner Website erst nach einem Neuladen. Jetzt übernehmen sie sie sofort, über das `storage`-Event des Browsers: die Wirkung auf der Seite, die Ecke des Buttons und ein offenes Panel, auch seine Sprache. Sie senden `stateChange` mit dem neuen State, ein `stateChange`-Listener läuft also nun auch bei Änderungen in einem anderen Tab. Selbst speichern sie nichts, damit sich zwei Tabs nie gegenseitig ihre Änderungen zurückspielen.

#### Typisiertes `window.AccessibilityWidget` und Events

Die Typen des Pakets deklarieren jetzt die Seiten-Globals: Wer einen beliebigen Typ aus `@bauer-group/accessibility-widget` importiert, erhält `window.AccessibilityWidget` als `AccessibilityWidgetApi`, `window.AccessibilityWidgetConfig` als `WidgetConfig` und die `accessibility-widget:*`-Events in `DocumentEventMap` typisiert. Deklariert dein Code `AccessibilityWidget` oder `AccessibilityWidgetConfig` selbst auf `Window` mit einem anderen Typ, meldet TypeScript jetzt den Fehler TS2717 („Subsequent property declarations must have the same type“): die eigene Deklaration entfernen und die des Pakets verwenden. Zur Laufzeit ändert sich nichts.

#### ESM-Einstieg `init()` und neue Paket-Exports

Neu für Apps, die ein Bundler baut: `import { init } from '@bauer-group/accessibility-widget/esm'` übernimmt die Config und fügt den Loader-Tag ein, standardmäßig den Loader dieser Version vom CDN, gepinnt mit seinem SRI-Digest. Der Import ist beim Server-Side Rendering unbedenklich. Die Exports des Pakets enthalten außerdem `./i18n/<code>.json` (die Sprachpakete), `./integrity.json` und `./package.json`, und `./loader` hat jetzt Typen. Bestehende Imports lösen auf dieselben Dateien auf wie bisher. Details: [usage.md](./usage.md#bundler-init-aus-esm).

#### Panel-Text in px; die Textgröße kann die Root-Schriftgröße skalieren

Das Panel setzte den Großteil seines Texts in `rem` und folgte damit der Root-Schriftgröße der Seite: Auf einer Seite mit `html { font-size: 62.5% }` schrumpften seine Beschriftungen auf etwa 8 px. Alle seine Schriftgrößen sind jetzt in px, ausgehend von der eigenen Basis des Panels von 16 px; auf einer Seite mit dem Browser-Root von 16 px ändert sich nichts. Einer in den Browsereinstellungen vergrößerten Standardschrift folgt das Panel ebenfalls nicht mehr; vergrößern lässt es sich mit seinem eigenen Schalter „Vergrößerte Darstellung“ und mit dem Browser-Zoom.

Neue Option `textSizeMode` (Standard `'zoom'`, unverändert): Mit `'rem'` skaliert die Textgröße die Root-Schriftgröße, statt `<body>` zu zoomen. Overlays, die Skripte nach `getBoundingClientRect()` platzieren (Bootstrap-5-Tooltips, Popper 2, Floating UI bis 1.8.0), bleiben so an ihrem Platz, Text in px behält aber seine Größe ([configuration.md](./configuration.md#alle-felder)). Wer das Prepaint-Skript nutzt, setzt sie davor.

#### `respectReducedMotion` veraltet

Das Widget hat diese Option nie gelesen, sie hatte also nie eine Wirkung. Das Widget folgt `prefers-reduced-motion` auch ohne sie: Der FAB und die Kacheln und Buttons des Panels verlieren ihre Übergänge, und die Strukturnavigation springt, statt sanft zu scrollen. Die Option wird weiterhin akzeptiert und in 2.0 entfernt. Entferne sie aus deiner Konfiguration; für Besucher:innen ändert sich nichts.

#### Typ `DEFAULT_STATE` veraltet

Die Konstante `DEFAULT_STATE` in den Typen des Pakets ist veraltet und entfällt in 2.0. Sie wurde nie als Wert exportiert (der Haupteinstieg des Pakets exportiert nur Typen), taugte also nur in Typpositionen wie `typeof DEFAULT_STATE`, und das ist `WidgetState`. Verwende stattdessen `WidgetState`. Zur Laufzeit ändert sich nichts.

### 1.6.0

#### Standardkürzel `Alt`+`Umschalt`+`K`

Das Standardkürzel, das das Panel öffnet, wechselte von `Strg`+`Alt`+`A` zu `Alt`+`Umschalt`+`K`: `Strg`+`Alt`+`A` ist unter macOS „Alles vorlesen“ von VoiceOver (VO = `Control`+`Option`), und Windows meldet AltGr als `Strg`+`Alt`. Seiten ohne `keyboardShortcut` bekommen die neue Kombination. Aktualisiere Hilfetexte oder eine Erklärung zur Barrierefreiheit, die die alte nennen, oder behalte sie mit `keyboardShortcut: 'ctrl+alt+a'`. Der Button sagt sein Kürzel über `aria-keyshortcuts` an. Details: [configuration.md](./configuration.md#tastenkürzel).

#### Profil `blind` veraltet; Profile schalten um

- Das Panel bietet „Blind (Screenreader)“ nicht mehr an: Es schaltete nur visuelle Hilfen und die Strukturnavigation, die Screenreader-Nutzer:innen nicht brauchen. `applyProfile('blind')` funktioniert weiter, schreibt einmal pro Seite eine `console.warn` (auch ohne `debug`) und entfällt in 2.0. Ersetze es durch die Einstellungen, die du brauchst, z. B. `set('highlightLinks', true)`.
- Ein erneuter Klick auf ein aktives Profil im Panel macht es rückgängig: Die Einstellungen, die es geändert hat, bekommen ihre früheren Werte zurück, die im neuen optionalen State-Feld `profileUndo` gespeichert werden. Gespeicherte States ohne das Feld laden unverändert. `applyProfile()` wendet weiterhin nur an.
- `seizureSafe` (ID unverändert) heißt „Weniger Bewegung“.

#### Neue und geänderte Einstellungen

- **Textabstände**, neue Feature-ID `textSpacing` (additiv): Zeilenhöhe 1,5, Absatzabstand 2 em, Zeichenabstand 0,12 em und Wortabstand 0,16 em (WCAG 1.4.12). Die oberste Stufe des Zeichenabstands ist 0,12 em statt 0,1 em; ein gespeicherter Wert 0,1 wird als 0,12 gelesen.
- **Lesefreundliche Schrift** (ID `dyslexiaFont` unverändert) statt der Legasthenie-Schrift: „Atkinson Hyperlegible“, Verdana, Tahoma, sans-serif statt OpenDyslexic und Comic Sans. Nichts wird heruntergeladen; Atkinson Hyperlegible greift nur, wo sie installiert ist. Icon-Fonts und Code behalten ihre Schrift.
- **Stepper und eine Radiogruppe:** Schriftgröße, Zeilenhöhe und Zeichenabstand haben Buttons zum Verringern und Erhöhen statt Slidern, die nach der höchsten Stufe auf „Aus“ sprangen; die vier Kontrastmodi sind eine Radiogruppe. Gespeicherte Stufen behalten ihr Format.
- **Panel verschieben:** ein Abschnitt mit einem Button pro Ecke und „Position zurücksetzen“, als Alternative zum Ziehen (WCAG 2.5.7). Die gewählte Ecke wird im neuen optionalen State-Feld `fabCorner` gespeichert.
- **Vorlesen** liest in der Sprache der Seite (das nächstgelegene `lang`-Attribut), bevorzugt eine Stimme auf dem Gerät, bietet Pause und Geschwindigkeit (gespeichert als `ttsRate`) und schaltet sich am Textende ab. Eine Netzwerk-Stimme nutzt es nur, wenn das Gerät keine für die Sprache hat ([privacy.md](./privacy.md#vorlesefunktion-web-speech-api)).
- **Die Strukturnavigation** ist eine Ansicht im Panel. Sie listet die Überschriften und Landmarks deiner Seite und schreibt keine IDs und keinen URL-Hash mehr in sie.

#### Wirkung auf deine Seite

- **Die Textgröße zoomt `<body>`** mit CSS `zoom`: Die Seite skaliert wie beim Browser-Zoom, und Host-Klassen behalten ihre Proportionen; die Oberfläche des Widgets bleibt bei 100 %. Overlays, die Skripte nach `getBoundingClientRect()` platzieren, sind um den Zoomfaktor versetzt ([Paket-README](../packages/widget/README.md#features), Fußnote 1); für solche Seiten bringt 1.7 `textSizeMode: 'rem'`.
- **Nur aktive Einstellungen wirken auf deine Seite.** Bis 1.5 wendete ein gespeicherter oder geöffneter State Typografie-Regeln auf deinen Text an, auch wenn alle Einstellungen aus waren. Jetzt greift bei ausgeschalteten Einstellungen keine Widget-Regel; Zeilenhöhe und Zeichenabstand wirken nur, solange ihre Einstellung an ist. Eine gespeicherte Stufe ohne ihre Einstellung hat keine Wirkung, und `set()` mit einer Stufe schaltet ihre Einstellung ein.
- **Farbeinstellungen kombinieren sich:** Kontrast, Graustufen und Invertierung bilden eine Filterkette, statt einander zu überschreiben. Hoher Kontrast dunkelt jetzt jeden Ton außer Weiß ab.
- **Vorlesen und Strukturnavigation werden nicht mehr gespeichert:** Nach einem Neuladen sind sie aus.

#### Laden, Speichern und Sicherheit

- **Kein `'unsafe-inline'`:** Das kritische CSS ist statisch und wird als Constructed Stylesheet eingefügt (Fallback: `<style id="aw-critical-css">` mit der Nonce des Loaders), und `integrity.json` veröffentlicht seinen Hash als `criticalCssHash`. Der Loader kopiert seine Nonce auf das Core-Script und das Stylesheet. Rezepte: [csp.md](./csp.md#-deutsch).
- **Trusted Types:** Der Loader legt für die Core-URL die Policy `accessibility-widget` an. Wer Trusted Types erzwingt, ergänzt den Namen in der Direktive `trusted-types`.
- **Die Config muss ein einfaches, per Script gesetztes Objekt sein:** Der Loader ignoriert ein Global, das Markup definiert (DOM Clobbering), und liest nur die eigenen Properties des Objekts, damit ein verschmutztes `Object.prototype` nicht die Core-URL bestimmt. Schlüssel, die eine Config von einem Prototyp erbt (`Object.create(…)`), werden nicht gelesen.
- **Ein zweites Loader-Tag tut nichts:** Mit zwei Tags auf einer Seite, z. B. einem CMS-Plugin und einem manuellen Snippet, läuft die erste Kopie, die zweite ist wirkungslos. Bisher ersetzte die letzte Kopie `window.AccessibilityWidget`.
- **`initialFeatures` werden beim ersten Besuch nicht gespeichert:** Sie wirken aus dem Speicher, bis die Besucher:in eine Einstellung ändert, und werden mit dieser Änderung gespeichert. `getState()` meldet sie weiterhin.

### 1.5.x

#### Core und Stylesheet laden neben dem Loader (1.5.1)

Loader bis 1.5.0 holten Core und Stylesheet von `/accessibility-widget/` auf dem Origin der Seite, die CDN-Einzeiler-Einbindung forderte den Core also von deiner eigenen Website an: Der Button erschien, das Panel öffnete aber nie, außer `corePath` / `cssPath` waren gesetzt. Seit 1.5.1 holt der Loader beide aus seinem eigenen Verzeichnis; vom Alias `v<major>/` des CDN aus dem unveränderlichen Verzeichnis seines Releases, gepinnt mit den eingebackenen SRI-Hashes. Beim Self-Hosting `corePath` / `cssPath` setzen, wenn der Loader in einem anderen Verzeichnis liegt als Core und Stylesheet. Ein gebündelter oder inline eingefügter Loader, der seine eigene URL nicht sieht, behält den alten Standard. Self-Hosted-Standard-URLs bekommen keinen eingebackenen SRI-Hash; zum Pinnen `coreIntegrity` / `cssIntegrity` setzen ([usage.md](./usage.md#self-hosting-wo-der-loader-den-core-sucht)).

#### Fehlgeschlagene Ladevorgänge werden wiederholt (1.5.1)

Ein fehlgeschlagenes Laden von Core oder Stylesheet sendet `accessibility-widget:error` (`{ phase, url }`) und wird beim nächsten Klick oder API-Aufruf wiederholt. Bisher blieb ein fehlgeschlagener Core bis zum Neuladen der Seite fehlgeschlagen.

#### Allowlist für `statementUrl` (1.5.1, 1.5.2)

`statementUrl`, auch über `open({ statementUrl })`, akzeptiert nur absolute `http(s)`- und `mailto:`-URLs und relative Pfade. Andere Schemata (`javascript:`, `data:`, `vbscript:`, `file:`) und schema-relative Werte wie `//host/…` erzeugen keinen Link; eine Erklärung auf einem anderen Host verlinkst du mit einer absoluten `https://`-URL. Ein abgelehnter `open()`-Wert fällt auf die konfigurierte `statementUrl` zurück.

#### Profile behalten Sprache, XL-Modus und Button-Position (1.5.1)

Ein Profil, aus dem Panel oder per `applyProfile()`, verwarf bisher die gewählte Sprache, den Modus „Vergrößerte Darstellung“ und einen verschobenen Button. Jetzt behält es sie.

#### Lettisch (1.5.0)

1.5.0 brachte Lettisch (`lv`) als Panel-Sprache. Nichts zu tun.
