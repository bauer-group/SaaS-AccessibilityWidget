# @bauer-group/accessibility-widget

<a id="english"></a>

> **Accessibility settings for your visitors** — a lazy-loading widget that complements, never replaces, the accessibility of your website.
> Loader ~8.5 KB gzip · Core ~24 KB gzip (German and English embedded, 37 more languages as packs loaded on demand). No tracking, no cookies, no DOM/ARIA overrides of the host page.

> **Important:** embedding this widget does **not** make a website accessible or conformant with the BFSG, EN 301 549 or WCAG — that only comes from the site's own accessible code, content and testing.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

## One-line integration

```html
<!-- Latest within a major — auto patch/minor updates (no SRI pin): -->
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
  defer
></script>
```

That's enough in 95 % of cases. The widget auto-detects the language, renders the FAB in the bottom-right corner, and persists all user preferences in `localStorage`.

For production, **pin an immutable version** and secure it with Subresource Integrity:

```html
<!-- Placeholders: replace 2.x.y with "version" and sha384-… with the loader hash from
     https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json -->
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/2.x.y/accessibility-widget-loader.min.js"
  integrity="sha384-…"
  crossorigin="anonymous"
  defer
></script>
```

The `…/<version>/…` paths never change (SRI-safe to pin); the `…/v<major>/…` alias always serves the latest release in that major. Per-release SRI hashes live at `…/<version>/integrity.json` (and in `dist/integrity.txt` / `dist/integrity.json`); the floating [`…/v2/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json) always names the current version and its hashes.

`…/v2/…` and npm `^2` follow the current major, 2.x; `…/v1/…` stays on the last 1.x release. Upgrading from 1.x: [docs/migration.md](../../docs/migration.md#upgrading-from-1x-to-20).

The deferred loader applies a returning visitor's stored settings once the page is parsed. To apply them before first paint, add the optional prepaint script synchronously in `<head>`; it blocks rendering, so weigh it first: [docs/usage.md](../../docs/usage.md#3-settings-before-first-paint-optional-prepaint-script).

## Configuration (optional)

When the defaults don't fit — branding, position, custom assets, feature-gating, statement link — set a config object **before** the loader script:

```html
<script>
  window.AccessibilityWidgetConfig = {
    locale: 'auto',
    primaryColor: '#0058a3',
    statementUrl: '/accessibility-statement',
  };
</script>
<script src="/accessibility-widget-loader.min.js" defer></script>
```

Invalid values fall back to defaults silently. With `debug: true`, warnings appear in the console.

## Full config reference

All fields are **optional**. TypeScript type definitions ship with `@bauer-group/accessibility-widget` (type-import `WidgetConfig`).

### Asset loading

| Field           | Type             | Default                     | Purpose                                                      |
| --------------- | ---------------- | --------------------------- | ------------------------------------------------------------ |
| `corePath`      | `string`         | next to the loader¹         | URL of the on-demand core bundle                             |
| `cssPath`       | `string`         | —                           | Deprecated, ignored since 2.0: the CSS is in the core        |
| `coreIntegrity` | `string \| null` | hash of the loader's build² | SRI hash for the core (`sha384-…`, see `dist/integrity.txt`) |
| `cssIntegrity`  | `string \| null` | —                           | Deprecated, ignored since 2.0, like `cssPath`                |

¹ `accessibility-widget-core.min.js` in the loader script's own directory (from the CDN's floating `…/v<major>/…`: the immutable `…/<version>/…` directory of the loader's release). A loader bundled into an app bundle or inlined cannot see its URL and falls back to `/accessibility-widget/…`. **Upgrading from ≤ 1.5.0:** those loaders always used `/accessibility-widget/…` on the page's origin — if your loader sits in a different folder than the core, set `corePath`. See [docs/usage.md](../../docs/usage.md).

² Only for the default URL from ¹ when the loader runs from the official CDN (immutable version directories); otherwise `null`. Never applied to an explicit `corePath`.

The core carries the widget CSS and adopts it into the widget's shadow root (2.0), so no stylesheet loads; with `debug: true` the core warns while `cssPath` or `cssIntegrity` is set.

### Localization

| Field            | Type               | Default  | Purpose                                                                                                                                      |
| ---------------- | ------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `locale`         | `Locale \| 'auto'` | `'auto'` | Preselected language. `'auto'` reads `<html lang>` / `navigator.language`, else `fallbackLocale`. 39 locales supported (below).              |
| `fallbackLocale` | `Locale`           | `'en'`   | Language when neither `locale`, the visitor's choice, `<html lang>` nor `navigator.language` is supported. `'de'` keeps the fallback of 1.x. |

<details><summary>List of the 39 supported locales</summary>

`de`, `en`, `fr`, `es`, `it`, `pl`, `tr`, `ar`, `zh`, `hi`, `pt`, `bn`, `ru`, `ja`, `ko`, `vi`, `fa`, `ur`, `th`, `id`, `he`, `nl`, `sv`, `cs`, `el`, `hu`, `ro`, `uk`, `lv`, `bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`.

RTL: `ar`, `fa`, `ur`, `he`.

Every official EU language plus 15 other languages with at least ~8 million speakers each. **Translation quality:** `bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk` and `sl` (new in 1.7) are translated without native-speaker review — corrections welcome. No native-speaker review is on record for the other locales either, except `de` and `en` (the project's source languages) and `lv` (a community contribution); corrections are just as welcome there ([CONTRIBUTIONS-WANTED.md](../../CONTRIBUTIONS-WANTED.md)).

</details>

### UI / branding

| Field          | Type                                                           | Default            | Purpose                                                                                                   |
| -------------- | -------------------------------------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------- |
| `position`     | `'bottom-right' \| 'bottom-left' \| 'top-right' \| 'top-left'` | `'bottom-right'`   | FAB anchor corner; the panel opens beside it (also on RTL pages)                                          |
| `offset`       | `{ x?: number; y?: number }`                                   | `{ x: 20, y: 20 }` | FAB + panel offset from the corner (plus safe area); room for a chat widget                               |
| `zIndex`       | `number`                                                       | `2147483646`       | FAB z-index. Lower it so in-page dialogs stack above; the panel opens in the top layer, above any z-index |
| `primaryColor` | `string`                                                       | `#0058a3`          | FAB background (plain CSS colour: hex, rgb(), hsl(), oklch(), named; `var()`, escapes → default)          |
| `buttonLabel`  | `string \| null`                                               | `null`             | Overrides the FAB `aria-label`. `null` → localized default                                                |

### Persistence

| Field        | Type     | Default                | Purpose                                                                                            |
| ------------ | -------- | ---------------------- | -------------------------------------------------------------------------------------------------- |
| `storageKey` | `string` | `accessibility-widget` | localStorage key for user preferences. Set differently on multi-tenant platforms to isolate brands |

### First-visit experience

| Field             | Type                                  | Default | Purpose                                                                                                                                                                                                                                                                                                                   |
| ----------------- | ------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `initialFeatures` | `Partial<Record<FeatureId, boolean>>` | `{}`    | Features enabled while nothing is stored. Applied without storing anything; the first change stores them along with it, then the stored state wins. `true` for a feature with levels means its first step: `fontSize` 1.2, `lineHeight` 1.8, `letterSpacing` 0.05 em, `contrast` `'high'`, `saturation` 0.5 (less colour) |

### Feature-gating

| Field              | Type          | Default | Purpose                                                                                                               |
| ------------------ | ------------- | ------- | --------------------------------------------------------------------------------------------------------------------- |
| `disabledFeatures` | `FeatureId[]` | `[]`    | Features hidden from the panel and not activatable via a profile preset. e.g. `['tts']` on pages without text content |

### Legal / compliance

| Field             | Type      | Default | Purpose                                                                                                                                                                                                                                                                                                                            |
| ----------------- | --------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `statementUrl`    | `string`  | —       | URL to the accessibility statement (panel footer link), e.g. the service information required by § 14 BFSG i. V. m. Anlage 3 BFSG. Only absolute `http(s)` / `mailto:` URLs and relative paths; every other scheme (`javascript:`, `data:`, …) and scheme-relative `//host/…` is dropped. Also applies to `open({ statementUrl })` |
| `feedbackUrl`     | `string`  | —       | URL where visitors report a barrier, a form or `mailto:` (panel footer link, since 2.1). Checked like `statementUrl`                                                                                                                                                                                                               |
| `easyLanguageUrl` | `string`  | —       | URL of your own easy-to-read page (panel footer link, since 2.1); the widget simplifies no text itself. Checked like `statementUrl`                                                                                                                                                                                                |
| `signLanguageUrl` | `string`  | —       | URL of your own sign language page or video (panel footer link, since 2.1); the widget translates nothing itself. Checked like `statementUrl`                                                                                                                                                                                      |
| `disclaimer`      | `string`  | —       | Plain-text note in the panel footer above the "Powered by" line (e.g. where to send accessibility feedback). Never rendered as HTML                                                                                                                                                                                                |
| `hidePoweredBy`   | `boolean` | `false` | Hide the "Powered by BAUER GROUP Accessibility-Widget" line (white label)                                                                                                                                                                                                                                                          |

### Behavior

| Field              | Type              | Default         | Purpose                                                                                                                                                                                                                   |
| ------------------ | ----------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `draggableFab`     | `boolean`         | `false`         | End users can move the FAB via mouse/touch/Shift+Arrow. Position persists in `storageKey` and is reapplied next visit. Panel reset clears it.                                                                             |
| `keyboardShortcut` | `string \| false` | `'alt+shift+k'` | Combo that opens the panel from anywhere (`alt`, `ctrl`, `shift`, `meta` plus one key, e.g. `'f2'`). `false` or an invalid string disables it. Up to 1.5 the default was `'ctrl+alt+a'` (VoiceOver's "read all" on macOS) |
| `hideOnPrint`      | `boolean`         | `true`          | Hide the FAB in print media                                                                                                                                                                                               |
| `textSizeMode`     | `'zoom' \| 'rem'` | `'zoom'`        | How `fontSize` scales the page: `'zoom'` on `<body>`, or `'rem'`, the root font size ¹. Set it before the prepaint script runs                                                                                            |
| `debug`            | `boolean`         | `false`         | Emit silent failures (localStorage quota, load errors, validation) as `console.warn`                                                                                                                                      |

## Example: enterprise deployment

```html
<script>
  window.AccessibilityWidgetConfig = {
    // Self-hosted assets with SRI pinning — placeholders: copy the hashes
    // from dist/integrity.json of the build you deploy
    corePath: '/assets/accessibility-widget-core.min.js',
    coreIntegrity: 'sha384-…',

    // Brand
    locale: 'de',
    primaryColor: '#0058a3',
    position: 'bottom-left',
    offset: { x: 24, y: 96 }, // room for a live chat on top
    zIndex: 9999, // below in-page dialogs

    // Isolated storage namespace on a multi-tenant platform
    storageKey: 'acme-prod-a11y',

    // Onboarding: focus ring for first-time visitors
    initialFeatures: { focusOutline: true },

    // Don't offer TTS on the corporate site (too little text content)
    disabledFeatures: ['tts'],

    // Link to your own accessibility statement
    statementUrl: '/accessibility-statement',

    debug: false,
  };
</script>
<script src="/assets/accessibility-widget-loader.min.js" defer></script>
```

## Features

The widget provides **user-preference features** — it **never** alters the host page's ARIA/semantics. Everything runs via `data-aw-*` attributes on `<html>`, set only while their feature is active — with every feature off, no widget rule touches the host page.

| Feature                       | Effect                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `fontSize`                    | `1 → 1.2 → 1.4 → 1.6` via CSS `zoom` on `<body>`, or the root font size with `textSizeMode: 'rem'` ¹                                 |
| `lineHeight`                  | `1.5 → 1.8 → 2.0`, unitless on text elements                                                                                         |
| `letterSpacing`               | `0 → 0.05 → 0.12em` (stored `0.1` migrates to `0.12`)                                                                                |
| `textSpacing`                 | WCAG 1.4.12: line 1.5, paragraph 2em, letter 0.12em, word 0.16em                                                                     |
| `textAlign`                   | running text to the start of the line instead of justified or centred ⁶                                                              |
| `contrast`                    | off / high / dark / inverted ²                                                                                                       |
| `grayscale`, `invertColors`   | colour filters ²                                                                                                                     |
| `saturation`                  | lower (`0.5`) / off / higher (`2`), set with `saturationLevel` ²                                                                     |
| `dyslexiaFont`                | readable font ⁴                                                                                                                      |
| `highlightLinks`              | underline, outline, yellow background                                                                                                |
| `pauseAnimations`             | animations jump to their end state, media pauses ³                                                                                   |
| `hideImages`                  | images and CSS background images hidden, layout and text alternatives kept ⁵                                                         |
| `bigCursor`                   | 48 px arrow, hand on links and buttons, I-beam on text fields                                                                        |
| `focusOutline`                | thick focus outline                                                                                                                  |
| `readingMask`, `readingGuide` | reading aids                                                                                                                         |
| `tts`                         | reads the selection or the main content aloud in the page's language, local voices first (Web Speech API); pause and speed 0.75–1.5× |
| `structureNav`                | panel view listing the page's headings and landmarks; an entry moves focus there                                                     |

¹ Scales the page once, like browser zoom: nested markup never compounds and host classes keep their proportions. The widget's own UI stays at 100 %. Content sized in viewport units (`100vw`, `100vh`) grows with the text and can overflow the viewport. Host scripts that place elements inside `<body>` from `getBoundingClientRect()` or pointer coordinates put them off by the text-size factor, because lengths written into the zoomed page are zoomed again. This affects tooltips and popovers appended to `<body>` (Bootstrap 5 tooltips, Popper 2, Floating UI up to 1.8.0 — no released version handles zoom yet), pointer-driven drag and drop and similar overlays; dropdowns inside a positioned wrapper are placed correctly. In your own code, divide such lengths by the zoom factor, `el.currentCSSZoom ?? el.getBoundingClientRect().width / el.offsetWidth` (`currentCSSZoom`: Chrome 128, Firefox 126, Safari 26.4; the ratio works for untransformed elements everywhere). Where a library places the overlays, set `textSizeMode: 'rem'` (below) or turn text size off with `disabledFeatures: ['fontSize']`; visitors keep browser zoom, which is what WCAG 1.4.4 relies on.

With `textSizeMode: 'rem'` the widget scales the root font size instead, starting from the page's own (read when the setting applies, and again once the page is parsed, after its stylesheets: at 1.4, a page whose root is 62.5 %, 10 px, gets 14 px). No zoom applies, so nothing placed by script is offset and nothing sized in `vw` overflows. Only text sized in `rem`, `em` or `%` grows; text sized in `px` keeps its size, as do boxes sized in `px`. Pick it for pages whose text is sized in `rem` and whose overlays come from a library.

² `contrast`, `saturation`, `grayscale` and `invertColors` form one CSS filter chain on `<html>`, so they combine instead of replacing each other. Saturation halves or doubles colour (`saturate(.5)` / `saturate(2)`) before grayscale removes it. High contrast darkens every tone except white (`brightness(.834) contrast(1.5)`): dark text on light backgrounds, light-grey text included, always gains contrast; dark grey on black can lose some. Dark, inverted and `invertColors` invert the page and re-invert images, videos and canvases; CSS background images stay inverted.

³ CSS animations and transitions are shortened to 0.001 ms, so faded-in content still appears. Web Animations, SVG (SMIL) animations and playing video / audio are paused and resumed when the feature is switched off. Animated GIFs keep playing.

⁴ Labelled “Readable font” (the feature id stays `dyslexiaFont`): `"Atkinson Hyperlegible", Verdana, Tahoma, sans-serif` on text elements and form fields. Icon fonts (`icon` / `fa-` class patterns, Material Icons), `aria-hidden` and empty icon elements and code keep their fonts. No web font is downloaded, so Atkinson Hyperlegible applies only where it is installed.

⁵ `<img>` (also inside `<picture>`) and elements with `role="img"`, such as an `<svg>`, become transparent, and CSS background images are removed; the widget's own UI keeps both. The images keep their place, so the layout does not move, and their text alternatives stay available to screen readers. The alt text is not shown in place of an image: CSS cannot do that for a loaded image in Chromium, and Firefox and WebKit draw it only for an image replaced by a broken one. Video posters, `<input type="image">` and inline SVG without `role="img"` stay visible.

⁶ Labelled “Align text left” on left-to-right pages and “Align text right” on right-to-left ones, in every panel language. WCAG 1.4.8 (AAA) asks for a way to get text that is not justified: paragraphs, list items, headings, quotes and captions start at the start of each line, left on left-to-right pages and right on right-to-left ones, also where the page centres them. Table cells and the widget's own panel keep their alignment, and so does text placed directly in a `<div>` without one of these elements.

In the panel, on/off features are switches; `fontSize`, `lineHeight` and `letterSpacing` are steppers (decrease / increase buttons around the current value, stopping at the first and last level), and the `contrast` modes are a radio group (arrow keys move between them).

## Profiles

Presets activate several features at once. Since 2.0 each is named for what it does, not for a disability or condition:

| ID                  | Panel label        | Switches on                                                                          | 1.x ID (deprecated) |
| ------------------- | ------------------ | ------------------------------------------------------------------------------------ | ------------------- |
| `easierToSee`       | Easier to see      | `fontSize` (1.4), `contrast` (`high`), `highlightLinks`, `focusOutline`, `bigCursor` | `visionImpaired`    |
| `easierToOperate`   | Easier to operate  | `bigCursor`, `focusOutline`, `pauseAnimations`                                       | `motor`             |
| `easierToRead`      | Easier to read     | `dyslexiaFont`, `lineHeight` (1.8), `letterSpacing` (0.05), `readingGuide`           | `cognitive`         |
| `reduceMotion`      | Reduce motion      | `pauseAnimations`, `grayscale`                                                       | `seizureSafe`       |
| `fewerDistractions` | Fewer distractions | `readingMask`, `pauseAnimations`, `focusOutline`                                     | `adhd`              |

(Features disabled via `disabledFeatures` are not activated by profiles.)

`applyProfile()` still accepts the 1.x IDs as deprecated aliases: they apply the renamed preset, the `profileApplied` event and `WidgetState.profileUndo` carry the new ID, and with `debug: true` each alias logs a `console.warn` once per page. A later major release removes them. An undo record stored under a 1.x ID moves to the new ID when the settings load ([migration guide](../../docs/migration.md#profiles-named-for-what-they-do)).

In the panel a profile is a toggle that names the settings it switches on in its tooltip (`title`, also its accessible description): pressed (`aria-pressed`) while all its settings are in force, and pressing it again restores the settings its activation changed — except those another pressed profile also uses. The replaced values persist in `WidgetState.profileUndo`. `applyProfile()` only applies; applying an applied profile changes nothing.

**Removed in 2.0:** `blind` (deprecated since 1.6) only switched visual aids that a screen reader user does not need. `applyProfile('blind')` now resolves `false` and changes nothing; with `debug: true` it logs a `console.warn` once per page. A stored undo record of it is dropped when the settings load ([migration guide](../../docs/migration.md#profile-blind-removed)).

## Runtime API

| Method              | Signature             | Purpose                                                                                                                                                                                                 |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open(opts?)`       | `Promise<void>`       | Open the panel (loads the core on demand)                                                                                                                                                               |
| `close()`           | `void`                | Close the panel                                                                                                                                                                                         |
| `reset()`           | `Promise<void>`       | Reset all settings in place, like the panel's reset button: stored settings cleared, the page as on a first visit; no reload                                                                            |
| `set(id, value)`    | `Promise<void>`       | Toggle a single feature; `true` brings one with levels on at the level last chosen, else at its first step                                                                                              |
| `applyProfile(id)`  | `Promise<boolean>`    | Apply a profile preset (see above)                                                                                                                                                                      |
| `setLocale(locale)` | `Promise<boolean>`    | Switch language at runtime (persistent, panel re-renders live)                                                                                                                                          |
| `setPosition(pos)`  | `Promise<void>`       | Set the FAB to `{ x, y }` or back to the config anchor with `null`, like the panel's "Reset position" (also drops a corner chosen in the panel and forgets where the panel was dragged); loads the core |
| `getState()`        | `WidgetState \| null` | Read the persisted state synchronously                                                                                                                                                                  |
| `on(event, cb)`     | `() => void`          | Subscribe to an event, returns an unsubscribe function                                                                                                                                                  |
| `destroy()`         | `void`                | Remove the widget from the page; stored settings stay (see below)                                                                                                                                       |
| `mount()`           | `void`                | Mount the widget again after `destroy()`; does nothing while it is mounted                                                                                                                              |

`destroy()` removes everything the widget added: the button, the panel and the reading aids with their shadow host, speech, its styles and the `<script>` it added to `<head>`, every attribute and custom property it set on `<html>`, and its listeners; animations and media it paused play again. The stored settings and your `on()` subscriptions stay. `mount()`, running the loader script again, or a call of `open()`, `set()`, `applyProfile()`, `setLocale()`, `setPosition()` or `reset()` brings the widget back with the settings stored by then. The loader reads `AccessibilityWidgetConfig` only when it first runs. The stylesheet of the optional prepaint script stays; its rules apply only while the widget's attributes are on `<html>`.

**TypeScript:** importing any type from the package also declares the page globals: `window.AccessibilityWidget` (`AccessibilityWidgetApi`), `window.AccessibilityWidgetConfig` (`WidgetConfig`) and the events on `document` (`DocumentEventMap`), so `document.addEventListener('accessibility-widget:open', (e) => e.detail.trigger)` knows its `detail`. With no type to import, `import type {} from '@bauer-group/accessibility-widget';` is enough. A declaration of these globals of your own is no longer needed ([migration guide](../../docs/migration.md)).

### Examples

```js
// Toggle a feature
window.AccessibilityWidget.set('fontSize', true);

// Apply a profile
await window.AccessibilityWidget.applyProfile('easierToSee');

// Switch language (no reload, panel re-renders)
await window.AccessibilityWidget.setLocale('fr');

// Position the FAB programmatically
window.AccessibilityWidget.setPosition({ x: 40, y: 200 });
window.AccessibilityWidget.setPosition(null); // back to the config anchor

// Subscribe to events (react locally — see the privacy note below)
const off = window.AccessibilityWidget.on('stateChange', ({ state }) => {
  console.log(
    'active:',
    Object.keys(state.features).filter((k) => state.features[k]),
  );
});
off(); // unsubscribe later

// Or natively, without the helper
document.addEventListener('accessibility-widget:open', () => {
  document.body.classList.add('a11y-panel-open'); // e.g. move a chat bubble aside
});
```

> **Privacy:** do not send widget events or state to analytics. Profile IDs and feature combinations allow inferences about health or disability — special-category data under Art. 9 GDPR (CJEU C-21/23) that needs an explicit legal basis. Details: [docs/privacy.md](../../docs/privacy.md).

### Events

| Event            | When                                                                                                                                                                                                                                                                                                                | `detail`                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `stateChange`    | after every change of the settings: a feature, level, mode, profile, language, XL mode, corner or position, a reset; from the panel, the API or another tab or window of the site                                                                                                                                   | `{ state: WidgetState; source }`                                                            |
| `open`           | the panel opened                                                                                                                                                                                                                                                                                                    | `{ trigger: HTMLElement \| null; source }`                                                  |
| `close`          | the panel closed                                                                                                                                                                                                                                                                                                    | `{ source }`                                                                                |
| `profileApplied` | a profile was applied: `applyProfile()` or its button in the panel (taking it back with a second press fires `stateChange` only)                                                                                                                                                                                    | `{ profile: ProfileId; state: WidgetState; source }`                                        |
| `localeChanged`  | the language changed: `setLocale()` or the panel's language menu                                                                                                                                                                                                                                                    | `{ locale: Locale; source }`                                                                |
| `reset`          | the settings were reset: `reset()` or the panel's reset button                                                                                                                                                                                                                                                      | `{ source }`                                                                                |
| `error`          | the core failed to load (network, 404, SRI, CSP), the next click / API call retries; `trusted-types`: the page refused the policy `accessibility-widget` ([CSP](../../docs/csp.md)); `locale-load`: a locale pack failed to load or did not match its digest, the panel shows English for the rest of the page view | `{ phase: 'core-load' \| 'trusted-types' \| 'locale-load'; url: string; source: 'loader' }` |

`source` says who caused the event: `'panel'` the visitor in the panel, `'api'` your script through `window.AccessibilityWidget`, `'loader'` the loader itself: its button or keyboard shortcut (`open`, `close`), a change in another tab (`stateChange`), a failed load (`error`). A change fires the same events whichever way it came: the panel's Grayscale switch and `set('grayscale', true)` both fire `stateChange` with the same state, only `source` differs. `profileApplied`, `localeChanged` and `reset` come right before the `stateChange` of the same change.

## Architecture

- `loader.ts` — IIFE, ~8.5 KB gzip, injects critical CSS, makes the widget's shadow root and renders the FAB in it, loads the core on click
- `core.ts` — panel UI, features, TTS and the widget CSS (`styles/widget.css`, baked in at build time); loaded on demand only
- `ui.ts` — the widget's shadow root on the core's side: the loader's, handed over when the core loads; the widget CSS adopted into it
- `esm.ts` — `init()` for bundled apps (`/esm` export, `dist/esm.js`): merges the config and adds the loader tag ([usage](../../docs/usage.md#bundlers-init-from-esm))
- `i18n/*` — one file per locale; the core embeds `de` and `en`, the build writes the others as packs (`dist/i18n/<code>.json`) that `i18n/load.ts` fetches next to the core and checks against their SRI digests
- `config.ts` — config resolution with runtime validation (`resolveConfig`)
- `state.ts` — localStorage persistence with debug-aware catches
- `shared/*` — what loader and core must agree on, imported by both and tree-shaken per bundle: the stored state's defaults, validation and migrations, the UI language rule, storage key and corner resolution, and the projection of a state onto `<html>`
- `features/*` — one file per feature, tree-shakeable
- `panel/panel.ts` — pure DOM composition, no framework dependency

## Development

```bash
pnpm install
pnpm --filter @bauer-group/accessibility-widget build    # builds dist/
pnpm --filter @bauer-group/accessibility-widget size     # checks the bundle budget
pnpm --filter @bauer-group/accessibility-widget test     # Vitest
```

## License

`@bauer-group/accessibility-widget` is **dual-licensed**:

- **GNU AGPL-3.0-only** for open-source use — see [LICENSE](../../LICENSE).
- **Commercial license** for closed/proprietary products or without the AGPL disclosure obligations — `info@ge.bauer-group.com`.

Details: [LICENSING.md](../../LICENSING.md).

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> **Barrierefreiheits-Einstellungen für deine Besucher:innen** — ein Lazy-Loading-Widget, das die Barrierefreiheit deiner Website ergänzt, nicht ersetzt.
> Loader ~8,5 KB gzip · Core ~24 KB gzip (Deutsch und Englisch eingebettet, 37 weitere Sprachen als nachgeladene Pakete). Kein Tracking, kein Cookie, kein DOM-/ARIA-Override der Host-Seite.

> **Wichtig:** Die Einbindung dieses Widgets macht eine Website **weder** barrierefrei **noch** konform mit BFSG, EN 301 549 oder WCAG — das leisten nur barrierefreier Code, barrierefreie Inhalte und Prüfungen der Website selbst.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

### 1-Zeilen-Integration

```html
<!-- Neueste Version eines Majors — automatische Patch/Minor-Updates (ohne SRI): -->
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
  defer
></script>
```

Das reicht in 95 % der Fälle. Das Widget erkennt die Sprache automatisch, rendert den FAB unten rechts und persistiert alle User-Präferenzen im `localStorage`.

Für Produktion eine **unveränderliche Version pinnen** und per Subresource Integrity absichern:

```html
<!-- Platzhalter: 2.x.y durch "version" und sha384-… durch den Loader-Hash ersetzen aus
     https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json -->
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/2.x.y/accessibility-widget-loader.min.js"
  integrity="sha384-…"
  crossorigin="anonymous"
  defer
></script>
```

Die `…/<version>/…`-Pfade ändern sich nie (SRI-sicher zu pinnen); der `…/v<major>/…`-Alias liefert stets das neueste Release dieses Majors. SRI-Hashes je Release liegen unter `…/<version>/integrity.json` (sowie in `dist/integrity.txt` / `dist/integrity.json`); die gleitende [`…/v2/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json) nennt stets die aktuelle Version samt Hashes.

`…/v2/…` und npm `^2` folgen dem aktuellen Major, 2.x; `…/v1/…` bleibt auf dem letzten Release von 1.x. Update von 1.x: [docs/migration.md](../../docs/migration.md#update-von-1x-auf-20).

Der deferred Loader wendet die gespeicherten Einstellungen wiederkehrender Besucher:innen an, sobald die Seite geparst ist. Um sie vor dem ersten Paint anzuwenden, binde das optionale Prepaint-Skript synchron im `<head>` ein; es blockiert das Rendern, also vorher abwägen: [docs/usage.md](../../docs/usage.md#3-einstellungen-vor-dem-ersten-paint-optionales-prepaint-skript).

### Konfiguration (optional)

Wenn Standardwerte nicht passen — Branding, Position, abweichende Assets, Feature-Gating, Statement-Link — setzt du **vor** dem Loader-Script ein Config-Objekt:

```html
<script>
  window.AccessibilityWidgetConfig = {
    locale: 'auto',
    primaryColor: '#0058a3',
    statementUrl: '/barrierefreiheit',
  };
</script>
<script src="/accessibility-widget-loader.min.js" defer></script>
```

Ungültige Werte fallen stillschweigend auf Defaults zurück. Mit `debug: true` erscheinen Warnungen in der Console.

### Vollständige Config-Referenz

Alle Felder sind **optional**. TypeScript-Typdefinitionen liegen in `@bauer-group/accessibility-widget` (Type-Import aus `WidgetConfig`).

#### Asset-Loading

| Feld            | Typ              | Default                 | Zweck                                                      |
| --------------- | ---------------- | ----------------------- | ---------------------------------------------------------- |
| `corePath`      | `string`         | neben dem Loader¹       | URL des On-Demand-Core-Bundles                             |
| `cssPath`       | `string`         | —                       | Veraltet, seit 2.0 ignoriert: das CSS ist im Core          |
| `coreIntegrity` | `string \| null` | Hash des Loader-Builds² | SRI-Hash für Core (`sha384-…`, siehe `dist/integrity.txt`) |
| `cssIntegrity`  | `string \| null` | —                       | Veraltet, seit 2.0 ignoriert wie `cssPath`                 |

¹ `accessibility-widget-core.min.js` im eigenen Verzeichnis des Loader-Scripts (vom floating CDN-Pfad `…/v<major>/…`: das unveränderliche `…/<version>/…`-Verzeichnis seines Releases). Ein in ein App-Bundle gebündelter oder inline eingebetteter Loader kennt seine URL nicht und fällt auf `/accessibility-widget/…` zurück. **Upgrade von ≤ 1.5.0:** Diese Loader nutzten immer `/accessibility-widget/…` auf dem Origin der Seite — liegt dein Loader in einem anderen Ordner als der Core, `corePath` setzen. Siehe [docs/usage.md](../../docs/usage.md).

² Nur für die Standard-URL aus ¹, wenn der Loader vom offiziellen CDN läuft (unveränderliche Versionsverzeichnisse); sonst `null`. Nie für einen expliziten `corePath`.

Der Core bringt das Widget-CSS mit und übernimmt es in den Shadow Root des Widgets (2.0), es lädt also kein Stylesheet; mit `debug: true` warnt der Core, solange `cssPath` oder `cssIntegrity` gesetzt ist.

#### Lokalisierung

| Feld             | Typ                | Default  | Zweck                                                                                                                                                        |
| ---------------- | ------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `locale`         | `Locale \| 'auto'` | `'auto'` | Vorausgewählte Sprache. `'auto'` liest aus `<html lang>` bzw. `navigator.language`, sonst `fallbackLocale`. 39 Locales (siehe oben).                         |
| `fallbackLocale` | `Locale`           | `'en'`   | Sprache, wenn weder `locale`, die Wahl der Besucher:innen, `<html lang>` noch `navigator.language` unterstützt wird. `'de'` behält den Fallback von 1.x bei. |

#### UI / Branding

| Feld           | Typ                                                            | Default            | Zweck                                                                                                        |
| -------------- | -------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------ |
| `position`     | `'bottom-right' \| 'bottom-left' \| 'top-right' \| 'top-left'` | `'bottom-right'`   | FAB-Ankerecke; das Panel öffnet daneben (auch auf RTL-Seiten)                                                |
| `offset`       | `{ x?: number; y?: number }`                                   | `{ x: 20, y: 20 }` | Abstand von FAB + Panel zur Ecke (plus Safe Area); Platz für ein Chat-Widget                                 |
| `zIndex`       | `number`                                                       | `2147483646`       | FAB-z-index. Senken, damit In-Page-Dialoge drüber stacken; das Panel öffnet im Top Layer, über jedem z-index |
| `primaryColor` | `string`                                                       | `#0058a3`          | FAB-Hintergrund (einfache CSS-Farbe: Hex, rgb(), hsl(), oklch(), Named; `var()`, Escapes → Default)          |
| `buttonLabel`  | `string \| null`                                               | `null`             | Überschreibt FAB-`aria-label`. `null` → lokalisierter Default                                                |

#### Persistenz

| Feld         | Typ      | Default                | Zweck                                                                                                         |
| ------------ | -------- | ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| `storageKey` | `string` | `accessibility-widget` | localStorage-Key für User-Präferenzen. Auf Multi-Tenant-Plattformen abweichend setzen, um Brands zu isolieren |

#### First-Visit-Experience

| Feld              | Typ                                   | Default | Zweck                                                                                                                                                                                                                                                                                                                       |
| ----------------- | ------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `initialFeatures` | `Partial<Record<FeatureId, boolean>>` | `{}`    | Features, die an sind, solange nichts gespeichert ist. Wirken ohne Speichern; die erste Änderung speichert sie mit, danach gewinnt das Gespeicherte. `true` heißt bei Features mit Stufen die erste Stufe: `fontSize` 1.2, `lineHeight` 1.8, `letterSpacing` 0.05 em, `contrast` `'high'`, `saturation` 0.5 (weniger Farbe) |

#### Feature-Gating

| Feld               | Typ           | Default | Zweck                                                                                                                                                  |
| ------------------ | ------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `disabledFeatures` | `FeatureId[]` | `[]`    | Features, die im Panel nicht angezeigt werden und auch via Profil-Preset nicht aktivierbar sind. Sinnvoll z. B. `['tts']` auf Seiten ohne Text-Content |

#### Legal / Compliance

| Feld              | Typ       | Default | Zweck                                                                                                                                                                                                                                                                                                                          |
| ----------------- | --------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `statementUrl`    | `string`  | —       | URL zur Barrierefreiheitserklärung (Panel-Footer-Link), z. B. zu den Informationen nach § 14 BFSG i. V. m. Anlage 3 BFSG. Nur absolute `http(s)`-/`mailto:`-URLs und relative Pfade; alle anderen Schemata (`javascript:`, `data:`, …) und schema-relative `//host/…` werden verworfen. Gilt auch für `open({ statementUrl })` |
| `feedbackUrl`     | `string`  | —       | URL, unter der Besucher eine Barriere melden, Formular oder `mailto:` (Panel-Footer-Link, seit 2.1). Geprüft wie `statementUrl`                                                                                                                                                                                                |
| `easyLanguageUrl` | `string`  | —       | URL deiner eigenen Seite in Leichter Sprache (Panel-Footer-Link, seit 2.1); das Widget vereinfacht selbst keinen Text. Geprüft wie `statementUrl`                                                                                                                                                                              |
| `signLanguageUrl` | `string`  | —       | URL deiner eigenen Seite oder deines Videos in Gebärdensprache (Panel-Footer-Link, seit 2.1); das Widget übersetzt selbst nichts. Geprüft wie `statementUrl`                                                                                                                                                                   |
| `disclaimer`      | `string`  | —       | Hinweis als reiner Text im Panel-Footer über der „Powered by“-Zeile (z. B. wohin Feedback zur Barrierefreiheit geht). Nie als HTML gerendert                                                                                                                                                                                   |
| `hidePoweredBy`   | `boolean` | `false` | Blendet die Zeile „Powered by BAUER GROUP Accessibility-Widget“ aus (White Label)                                                                                                                                                                                                                                              |

#### Verhalten

| Feld               | Typ               | Default         | Zweck                                                                                                                                                                                                                                                    |
| ------------------ | ----------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `draggableFab`     | `boolean`         | `false`         | End-User kann FAB per Maus/Touch/Shift+Arrow verschieben. Position persistiert in `storageKey` und wird beim nächsten Besuch angewendet. Reset im Panel löscht sie.                                                                                      |
| `keyboardShortcut` | `string \| false` | `'alt+shift+k'` | Tastenkombination, die das Panel von überall öffnet (`alt`, `ctrl`, `shift`, `meta` plus eine Taste, z. B. `'f2'`). `false` oder ein ungültiger String schaltet sie ab. Bis 1.5 war der Default `'ctrl+alt+a'` (unter macOS VoiceOvers „Alles vorlesen“) |
| `hideOnPrint`      | `boolean`         | `true`          | FAB in Print-Medien ausblenden                                                                                                                                                                                                                           |
| `textSizeMode`     | `'zoom' \| 'rem'` | `'zoom'`        | Wie `fontSize` die Seite skaliert: `'zoom'` auf `<body>` oder `'rem'`, die Root-Schriftgröße ¹. Vor dem Prepaint-Skript setzen                                                                                                                           |
| `debug`            | `boolean`         | `false`         | Silent-Failures (localStorage-Quota, Load-Fehler, Validation) als `console.warn` ausgeben                                                                                                                                                                |

### Beispiel: Enterprise-Deployment

```html
<script>
  window.AccessibilityWidgetConfig = {
    // Self-hosted Assets mit SRI-Pinning — Platzhalter: Hashes aus
    // dist/integrity.json des deployten Builds übernehmen
    corePath: '/assets/accessibility-widget-core.min.js',
    coreIntegrity: 'sha384-…',

    // Brand
    locale: 'de',
    primaryColor: '#0058a3',
    position: 'bottom-left',
    offset: { x: 24, y: 96 }, // Platz für Live-Chat drüber
    zIndex: 9999, // unter In-Page-Dialogen

    // Isolierter Storage-Namespace auf Multi-Tenant-Platform
    storageKey: 'acme-prod-a11y',

    // Onboarding: Fokus-Ring für Erstbesucher
    initialFeatures: { focusOutline: true },

    // TTS auf der Corporate-Site nicht anbieten (zu wenig Text-Content)
    disabledFeatures: ['tts'],

    // Link zur eigenen Barrierefreiheitserklärung
    statementUrl: '/barrierefreiheit',

    debug: false,
  };
</script>
<script src="/assets/accessibility-widget-loader.min.js" defer></script>
```

### Features

Das Widget stellt **User-Preference-Features** bereit — es verändert **niemals** ARIA/Semantik der Host-Seite. Alles läuft über `data-aw-*`-Attribute auf `<html>`, die nur gesetzt sind, solange ihr Feature aktiv ist — sind alle Features aus, wirkt keine Widget-Regel auf die Host-Seite.

| Feature                       | Wirkung                                                                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `fontSize`                    | `1 → 1.2 → 1.4 → 1.6` per CSS-`zoom` auf `<body>` oder mit `textSizeMode: 'rem'` über die Root-Schriftgröße ¹                             |
| `lineHeight`                  | `1.5 → 1.8 → 2.0`, einheitenlos auf Textelementen                                                                                         |
| `letterSpacing`               | `0 → 0.05 → 0.12em` (gespeichertes `0.1` wird zu `0.12`)                                                                                  |
| `textSpacing`                 | WCAG 1.4.12: Zeile 1,5, Absatz 2em, Buchstaben 0,12em, Wort 0,16em                                                                        |
| `textAlign`                   | Fließtext am Zeilenanfang statt im Blocksatz oder zentriert ⁶                                                                             |
| `contrast`                    | off / hoch / dunkel / invertiert ²                                                                                                        |
| `grayscale`, `invertColors`   | Farbfilter ²                                                                                                                              |
| `saturation`                  | niedriger (`0.5`) / aus / höher (`2`), gesetzt über `saturationLevel` ²                                                                   |
| `dyslexiaFont`                | lesefreundliche Schrift ⁴                                                                                                                 |
| `highlightLinks`              | Unterstreichen, Rahmen, gelber Hintergrund                                                                                                |
| `pauseAnimations`             | Animationen springen in den Endzustand, Medien pausieren ³                                                                                |
| `hideImages`                  | Bilder und CSS-Hintergrundbilder ausgeblendet, Layout und Textalternativen bleiben ⁵                                                      |
| `bigCursor`                   | 48-px-Pfeil, Hand auf Links und Buttons, Textcursor in Textfeldern                                                                        |
| `focusOutline`                | dicker Fokusrahmen                                                                                                                        |
| `readingMask`, `readingGuide` | Lesehilfen                                                                                                                                |
| `tts`                         | liest die Markierung oder den Hauptinhalt in der Sprache der Seite vor, lokale Stimmen zuerst (Web Speech API); Pause und Tempo 0,75–1,5× |
| `structureNav`                | Panel-Ansicht mit Überschriften und Seitenbereichen der Seite; ein Eintrag setzt den Fokus dorthin                                        |

¹ Skaliert die Seite einmal wie der Browser-Zoom: verschachteltes Markup multipliziert nichts auf, Host-Klassen behalten ihre Proportionen. Die Widget-Oberfläche bleibt bei 100 %. In Viewport-Einheiten bemessene Inhalte (`100vw`, `100vh`) wachsen mit dem Text und können über den Viewport hinausragen. Host-Skripte, die Elemente in `<body>` nach `getBoundingClientRect()` oder Zeigerkoordinaten platzieren, versetzen sie um den Faktor der Textgröße, weil Längen in der gezoomten Seite erneut gezoomt werden. Betroffen sind an `<body>` gehängte Tooltips und Popover (Bootstrap-5-Tooltips, Popper 2, Floating UI bis 1.8.0 — keine veröffentlichte Version berücksichtigt Zoom bisher), Drag-and-drop per Zeiger und ähnliche Overlays; Dropdowns in einem positionierten Wrapper sitzen korrekt. Im eigenen Code solche Längen durch den Zoomfaktor teilen: `el.currentCSSZoom ?? el.getBoundingClientRect().width / el.offsetWidth` (`currentCSSZoom`: Chrome 128, Firefox 126, Safari 26.4; das Verhältnis funktioniert überall für nicht transformierte Elemente). Platziert eine Bibliothek die Overlays, `textSizeMode: 'rem'` setzen (unten) oder die Textgröße mit `disabledFeatures: ['fontSize']` abschalten; Besucher:innen bleibt der Browser-Zoom, auf den sich WCAG 1.4.4 stützt.

Mit `textSizeMode: 'rem'` skaliert das Widget stattdessen die Root-Schriftgröße, ausgehend von der der Seite (gelesen, wenn die Einstellung greift, und noch einmal, sobald die Seite geparst ist, nach ihren Stylesheets: bei 1,4 bekommt eine Seite mit einem Root von 62,5 %, 10 px, 14 px). Es wirkt kein Zoom, also wird nichts per Skript Platziertes versetzt und nichts in `vw` Bemessenes läuft über. Nur Text in `rem`, `em` oder `%` wächst; Text in `px` behält seine Größe, ebenso in `px` bemessene Boxen. Geeignet für Seiten, deren Text in `rem` gesetzt ist und deren Overlays aus einer Bibliothek kommen.

² `contrast`, `saturation`, `grayscale` und `invertColors` bilden eine gemeinsame CSS-Filterkette auf `<html>` und ergänzen sich, statt sich zu ersetzen. Die Sättigung halbiert oder verdoppelt die Farbe (`saturate(.5)` / `saturate(2)`), bevor Graustufen sie entfernen. Hoher Kontrast dunkelt jeden Ton außer Weiß ab (`brightness(.834) contrast(1.5)`): Dunkle Schrift auf hellem Grund, auch hellgraue, gewinnt immer Kontrast; Dunkelgrau auf Schwarz kann etwas verlieren. Dunkel, invertiert und `invertColors` invertieren die Seite und invertieren Bilder, Videos und Canvas zurück; CSS-Hintergrundbilder bleiben invertiert.

³ CSS-Animationen und -Übergänge werden auf 0,001 ms verkürzt, eingeblendete Inhalte erscheinen also trotzdem. Web Animations, SVG-(SMIL-)Animationen und laufende Videos / Audios werden pausiert und beim Ausschalten fortgesetzt. Animierte GIFs laufen weiter.

⁴ Beschriftet als „Lesefreundliche Schrift“ (die Feature-ID bleibt `dyslexiaFont`): `"Atkinson Hyperlegible", Verdana, Tahoma, sans-serif` auf Textelementen und Formularfeldern. Icon-Fonts (Klassenmuster `icon` / `fa-`, Material Icons), `aria-hidden`- und leere Icon-Elemente sowie Code behalten ihre Schrift. Es wird keine Webfont geladen; Atkinson Hyperlegible greift nur, wo sie installiert ist.

⁵ `<img>` (auch in `<picture>`) und Elemente mit `role="img"`, etwa ein `<svg>`, werden transparent, CSS-Hintergrundbilder entfallen; die Oberfläche des Widgets behält beides. Die Bilder behalten ihren Platz, das Layout verschiebt sich also nicht, und ihre Textalternativen bleiben für Screenreader erhalten. Der Alternativtext erscheint nicht anstelle des Bildes: Für ein geladenes Bild kann CSS das in Chromium nicht, Firefox und WebKit zeichnen ihn nur für ein durch ein defektes ersetztes Bild. Video-Poster, `<input type="image">` und Inline-SVG ohne `role="img"` bleiben sichtbar.

⁶ Beschriftet als „Text linksbündig“ auf Seiten von links nach rechts und „Text rechtsbündig“ auf Seiten von rechts nach links, in jeder Panelsprache. WCAG 1.4.8 (AAA) verlangt einen Weg zu Text ohne Blocksatz: Absätze, Listeneinträge, Überschriften, Zitate und Bildunterschriften beginnen am Zeilenanfang, links auf Seiten von links nach rechts und rechts auf Seiten von rechts nach links, auch wo die Seite sie zentriert. Tabellenzellen und das Panel des Widgets behalten ihre Ausrichtung, ebenso Text, der ohne eines dieser Elemente direkt in einem `<div>` steht.

Im Panel sind An/Aus-Features Schalter; `fontSize`, `lineHeight` und `letterSpacing` sind Stepper (Verringern- und Erhöhen-Buttons um den aktuellen Wert, die an der ersten und letzten Stufe anhalten), und die `contrast`-Modi bilden eine Radiogruppe (Pfeiltasten wechseln zwischen ihnen).

### Profile

Voreinstellungen aktivieren mehrere Features gleichzeitig. Seit 2.0 heißt jede nach dem, was sie tut, nicht nach einer Behinderung oder Erkrankung:

| ID                  | Beschriftung im Panel | Schaltet ein                                                                         | ID in 1.x (veraltet) |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------ | -------------------- |
| `easierToSee`       | Besser sehen          | `fontSize` (1.4), `contrast` (`high`), `highlightLinks`, `focusOutline`, `bigCursor` | `visionImpaired`     |
| `easierToOperate`   | Leichter bedienen     | `bigCursor`, `focusOutline`, `pauseAnimations`                                       | `motor`              |
| `easierToRead`      | Besser lesen          | `dyslexiaFont`, `lineHeight` (1.8), `letterSpacing` (0.05), `readingGuide`           | `cognitive`          |
| `reduceMotion`      | Weniger Bewegung      | `pauseAnimations`, `grayscale`                                                       | `seizureSafe`        |
| `fewerDistractions` | Weniger Ablenkung     | `readingMask`, `pauseAnimations`, `focusOutline`                                     | `adhd`               |

(Deaktivierte Features via `disabledFeatures` werden von Profilen nicht aktiviert.)

`applyProfile()` akzeptiert die IDs aus 1.x weiterhin als veraltete Aliase: Sie wenden das umbenannte Preset an, das Event `profileApplied` und `WidgetState.profileUndo` tragen die neue ID, und mit `debug: true` schreibt jeder Alias einmal pro Seite eine `console.warn`. Ein späteres Major-Release entfernt sie. Ein unter einer ID aus 1.x gespeicherter Undo-Eintrag zieht beim Laden der Einstellungen auf die neue ID um ([Migrationsleitfaden](../../docs/migration.md#profile-nach-ihrer-wirkung-benannt)).

Im Panel ist ein Profil ein Umschalter, der die Einstellungen, die er einschaltet, in seinem Tooltip nennt (`title`, zugleich seine zugängliche Beschreibung): gedrückt (`aria-pressed`), solange alle seine Einstellungen gelten, und ein erneuter Druck stellt die Einstellungen wieder her, die seine Aktivierung geändert hat — außer denen, die ein anderes gedrücktes Profil ebenfalls nutzt. Die ersetzten Werte stehen persistent in `WidgetState.profileUndo`. `applyProfile()` wendet nur an; ein bereits angewendetes Profil erneut anzuwenden ändert nichts.

**Entfernt in 2.0:** `blind` (veraltet seit 1.6) schaltete nur visuelle Hilfen, die Screenreader-Nutzer:innen nicht brauchen. `applyProfile('blind')` liefert jetzt `false` und ändert nichts; mit `debug: true` schreibt es einmal pro Seite eine `console.warn`. Ein gespeicherter Undo-Eintrag dafür wird beim Laden der Einstellungen verworfen ([Migrationsleitfaden](../../docs/migration.md#profil-blind-entfernt)).

### Runtime-API

| Method              | Signatur              | Zweck                                                                                                                                                                                             |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open(opts?)`       | `Promise<void>`       | Panel öffnen (lädt Core bei Bedarf)                                                                                                                                                               |
| `close()`           | `void`                | Panel schließen                                                                                                                                                                                   |
| `reset()`           | `Promise<void>`       | Alle Einstellungen ohne Neuladen zurücksetzen, wie der Reset-Button im Panel: gespeicherte Einstellungen gelöscht, die Seite wie beim ersten Besuch                                               |
| `set(id, value)`    | `Promise<void>`       | Einzelnes Feature toggeln; `true` schaltet eines mit Stufen auf der zuletzt gewählten Stufe ein, sonst auf der ersten                                                                             |
| `applyProfile(id)`  | `Promise<boolean>`    | Profil-Preset anwenden (siehe oben)                                                                                                                                                               |
| `setLocale(locale)` | `Promise<boolean>`    | Sprache zur Laufzeit wechseln (persistent, Panel rerendert live)                                                                                                                                  |
| `setPosition(pos)`  | `Promise<void>`       | FAB an `{ x, y }` setzen oder mit `null` auf Config-Anker zurück, wie „Position zurücksetzen“ im Panel (verwirft auch eine im Panel gewählte Ecke und die gezogene Panel-Position); lädt den Core |
| `getState()`        | `WidgetState \| null` | Persistenten State synchron lesen                                                                                                                                                                 |
| `on(event, cb)`     | `() => void`          | Event abonnieren, gibt Unsubscribe zurück                                                                                                                                                         |
| `destroy()`         | `void`                | Widget von der Seite entfernen; gespeicherte Einstellungen bleiben (siehe unten)                                                                                                                  |
| `mount()`           | `void`                | Widget nach `destroy()` wieder einbinden; ändert nichts, solange es eingebunden ist                                                                                                               |

`destroy()` entfernt alles, was das Widget hinzugefügt hat: den Button, das Panel und die Lesehilfen mit ihrem Shadow-Host, die Sprachausgabe, seine Styles und das `<script>`, das es in `<head>` eingefügt hat, jedes Attribut und jede Custom Property, die es auf `<html>` gesetzt hat, und seine Listener; von ihm pausierte Animationen und Medien laufen weiter. Die gespeicherten Einstellungen und deine `on()`-Abonnements bleiben. `mount()`, ein erneuter Lauf des Loader-Skripts oder ein Aufruf von `open()`, `set()`, `applyProfile()`, `setLocale()`, `setPosition()` oder `reset()` bringt das Widget mit den bis dahin gespeicherten Einstellungen zurück. Der Loader liest `AccessibilityWidgetConfig` nur bei seinem ersten Lauf. Das Stylesheet des optionalen Prepaint-Skripts bleibt; seine Regeln greifen nur, solange die Attribute des Widgets auf `<html>` stehen.

**TypeScript:** Wer einen beliebigen Typ aus dem Paket importiert, erhält auch die Seiten-Globals deklariert: `window.AccessibilityWidget` (`AccessibilityWidgetApi`), `window.AccessibilityWidgetConfig` (`WidgetConfig`) und die Events auf `document` (`DocumentEventMap`), sodass `document.addEventListener('accessibility-widget:open', (e) => e.detail.trigger)` sein `detail` kennt. Ohne Typ zum Importieren genügt `import type {} from '@bauer-group/accessibility-widget';`. Eine eigene Deklaration dieser Globals ist nicht mehr nötig ([Migrationsleitfaden](../../docs/migration.md#-deutsch)).

#### Beispiele

```js
// Feature toggeln
window.AccessibilityWidget.set('fontSize', true);

// Profil anwenden
await window.AccessibilityWidget.applyProfile('easierToSee');

// Sprache wechseln (ohne Reload, Panel rerendert)
await window.AccessibilityWidget.setLocale('fr');

// FAB programmatisch positionieren
window.AccessibilityWidget.setPosition({ x: 40, y: 200 });
window.AccessibilityWidget.setPosition(null); // zurück zum Config-Anker

// Events abonnieren (lokal reagieren — siehe Datenschutz-Hinweis unten)
const off = window.AccessibilityWidget.on('stateChange', ({ state }) => {
  console.log(
    'active:',
    Object.keys(state.features).filter((k) => state.features[k]),
  );
});
off(); // später unsubscriben

// Alternativ nativ, ohne Helper
document.addEventListener('accessibility-widget:open', () => {
  document.body.classList.add('a11y-panel-open'); // z. B. Chat-Bubble zur Seite schieben
});
```

> **Datenschutz:** Widget-Events oder -Zustand nicht an Analytics senden. Profil-IDs und Feature-Kombinationen lassen Rückschlüsse auf Gesundheit bzw. Behinderung zu — besondere Kategorien personenbezogener Daten nach Art. 9 DSGVO (EuGH C-21/23), die eine ausdrückliche Rechtsgrundlage erfordern. Details: [docs/privacy.md](../../docs/privacy.md#-deutsch).

#### Events

| Event            | Wann                                                                                                                                                                                                                                                                                                                                                                                   | `detail`                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `stateChange`    | nach jeder Änderung der Einstellungen: Feature, Stufe, Modus, Profil, Sprache, XL-Modus, Ecke oder Position, Reset; aus dem Panel, über die API oder in einem anderen Tab oder Fenster der Website                                                                                                                                                                                     | `{ state: WidgetState; source }`                                                            |
| `open`           | das Panel wurde geöffnet                                                                                                                                                                                                                                                                                                                                                               | `{ trigger: HTMLElement \| null; source }`                                                  |
| `close`          | das Panel wurde geschlossen                                                                                                                                                                                                                                                                                                                                                            | `{ source }`                                                                                |
| `profileApplied` | ein Profil wurde angewendet: `applyProfile()` oder sein Button im Panel (die Rücknahme per zweitem Druck sendet nur `stateChange`)                                                                                                                                                                                                                                                     | `{ profile: ProfileId; state: WidgetState; source }`                                        |
| `localeChanged`  | die Sprache hat gewechselt: `setLocale()` oder das Sprachmenü des Panels                                                                                                                                                                                                                                                                                                               | `{ locale: Locale; source }`                                                                |
| `reset`          | die Einstellungen wurden zurückgesetzt: `reset()` oder der Reset-Button des Panels                                                                                                                                                                                                                                                                                                     | `{ source }`                                                                                |
| `error`          | der Core konnte nicht geladen werden (Netzwerk, 404, SRI, CSP), nächster Klick / API-Aufruf versucht es erneut; `trusted-types`: die Seite hat die Policy `accessibility-widget` abgelehnt ([CSP](../../docs/csp.md#-deutsch)); `locale-load`: ein Sprachpaket konnte nicht geladen werden oder passte nicht zu seinem Digest, das Panel zeigt für den Rest des Seitenaufrufs Englisch | `{ phase: 'core-load' \| 'trusted-types' \| 'locale-load'; url: string; source: 'loader' }` |

`source` nennt, wer das Event ausgelöst hat: `'panel'` die Besucher:in im Panel, `'api'` dein Skript über `window.AccessibilityWidget`, `'loader'` der Loader selbst: sein Button oder sein Tastenkürzel (`open`, `close`), eine Änderung in einem anderen Tab (`stateChange`), ein fehlgeschlagener Ladevorgang (`error`). Eine Änderung sendet dieselben Events, egal auf welchem Weg sie kam: der Graustufen-Schalter im Panel und `set('grayscale', true)` senden beide `stateChange` mit demselben State, nur `source` unterscheidet sich. `profileApplied`, `localeChanged` und `reset` kommen direkt vor dem `stateChange` derselben Änderung.

### Architektur

- `loader.ts` — IIFE, ~8,5 KB gzip, injiziert Critical-CSS, legt den Shadow Root des Widgets an und rendert den FAB darin, lädt Core bei Klick
- `core.ts` — Panel-UI, Features, TTS und das Widget-CSS (`styles/widget.css`, beim Build eingebacken); erst on-demand geladen
- `ui.ts` — der Shadow Root des Widgets auf Seiten des Cores: der des Loaders, beim Laden des Cores übergeben; das Widget-CSS darin übernommen
- `esm.ts` — `init()` für gebündelte Apps (Export `/esm`, `dist/esm.js`): übernimmt die Config und fügt den Loader-Tag ein ([Einbindung](../../docs/usage.md#bundler-init-aus-esm))
- `i18n/*` — 1 Datei pro Locale; der Core enthält `de` und `en`, der Build schreibt die übrigen als Pakete (`dist/i18n/<code>.json`), die `i18n/load.ts` neben dem Core lädt und gegen ihre SRI-Digests prüft
- `config.ts` — Config-Resolution mit Runtime-Validation (`resolveConfig`)
- `state.ts` — localStorage-Persistenz mit debug-aware catches
- `shared/*` — worin Loader und Core übereinstimmen müssen, von beiden importiert und je Bundle per Tree-Shaking gekürzt: Standardwerte, Prüfung und Migration des gespeicherten States, die Regel für die UI-Sprache, Auflösung von Storage-Key und Ecke sowie die Projektion eines States auf `<html>`
- `features/*` — 1 Datei pro Feature, tree-shakeable
- `panel/panel.ts` — reine DOM-Komposition, keine Framework-Dep

### Entwicklung

```bash
pnpm install
pnpm --filter @bauer-group/accessibility-widget build    # baut dist/
pnpm --filter @bauer-group/accessibility-widget size     # prüft Bundle-Budget
pnpm --filter @bauer-group/accessibility-widget test     # Vitest
```

### Lizenz

`@bauer-group/accessibility-widget` ist **dual lizenziert**:

- **GNU AGPL-3.0-only** für Open-Source-Nutzung — siehe [LICENSE](../../LICENSE).
- **Kommerzielle Lizenz** für geschlossene/proprietäre Produkte oder ohne AGPL-Offenlegungspflichten — `info@ge.bauer-group.com`.

Details: [LICENSING.md](../../LICENSING.md).
