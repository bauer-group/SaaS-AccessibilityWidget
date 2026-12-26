# Configuration & runtime API

<a id="english"></a>

> The two control channels — declarative `AccessibilityWidgetConfig` before the loader, and the imperative `AccessibilityWidget` runtime API after boot.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

The widget works **with no configuration**. Optionally, the host controls it through two channels:

1. **`window.AccessibilityWidgetConfig`** — declarative, set **before** the loader, read once before first paint. It must be a plain object set by a script (`{ … }`); only its own properties count.
2. **`window.AccessibilityWidget`** — the imperative runtime API, available **after** the loader has booted.

## Declarative config

```html
<script>
  window.AccessibilityWidgetConfig = {
    locale: 'de',
    primaryColor: '#0058a3',
    statementUrl: '/accessibility-statement',
    disabledFeatures: ['tts'],
    draggableFab: true,
    initialFeatures: { focusOutline: true },
  };
</script>
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
  defer
></script>
```

### All fields

Every field is optional; an invalid value falls back to its default (with `debug: true`, a console warning says why). The TypeScript type is `WidgetConfig`, exported by `@bauer-group/accessibility-widget`; this table follows its TSDoc.

| Field              | Type                                                           | Default                  | Purpose                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------ | -------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `corePath`         | `string`                                                       | next to the loader¹      | URL of the on-demand core bundle (self-hosting: [usage.md](./usage.md))                                                                                                                                                                                                                                                                                                                                   |
| `cssPath`          | `string`                                                       | —                        | Deprecated, ignored since 2.0: the core carries the widget CSS, no stylesheet loads (with `debug: true` the core warns). Remove it                                                                                                                                                                                                                                                                        |
| `coreIntegrity`    | `string \| null`                                               | the loader's build hash² | SRI hash of the core (`sha384-…`, as in `dist/integrity.txt`)                                                                                                                                                                                                                                                                                                                                             |
| `cssIntegrity`     | `string \| null`                                               | —                        | Deprecated, ignored since 2.0 like `cssPath`: `coreIntegrity` covers the widget CSS in the core. Remove it                                                                                                                                                                                                                                                                                                |
| `locale`           | `Locale \| 'auto'`                                             | `'auto'`                 | Panel language. `'auto'`: `<html lang>`, else the browser language, else `fallbackLocale`. 39 locales; right to left for `ar`, `fa`, `he`, `ur`                                                                                                                                                                                                                                                           |
| `fallbackLocale`   | `Locale`                                                       | `'en'`                   | Panel language when neither `locale`, the visitor's choice, `<html lang>` nor the browser language is supported. 1.x fell back to `de`: set `'de'` to keep that                                                                                                                                                                                                                                           |
| `position`         | `'bottom-right' \| 'bottom-left' \| 'top-right' \| 'top-left'` | `'bottom-right'`         | FAB corner; the panel opens beside it, on RTL pages too                                                                                                                                                                                                                                                                                                                                                   |
| `offset`           | `{ x?: number; y?: number }`                                   | `{ x: 20, y: 20 }`       | Distance in px of FAB and panel from the corner, on top of the safe-area inset; makes room for chat widgets or cookie banners                                                                                                                                                                                                                                                                             |
| `zIndex`           | `number`                                                       | `2147483646`             | z-index of the FAB; lower it so page dialogs stack above. The panel opens in the browser's top layer, above any z-index of the page                                                                                                                                                                                                                                                                       |
| `primaryColor`     | `string`                                                       | `'#0058a3'`              | FAB background, a plain CSS colour; anything else, also a substitution function (`var()`, `env()`, `attr()`, `if()`) or an escape, is rejected and the default applies                                                                                                                                                                                                                                    |
| `buttonLabel`      | `string \| null`                                               | `null`                   | Accessible name of the FAB; `null`: the localised default                                                                                                                                                                                                                                                                                                                                                 |
| `storageKey`       | `string`                                                       | `'accessibility-widget'` | localStorage key of the visitor's settings; one per brand on multi-tenant platforms                                                                                                                                                                                                                                                                                                                       |
| `initialFeatures`  | `Partial<Record<FeatureId, boolean>>`                          | `{}`                     | Features on for a visitor without stored settings. Applied without storing anything; the first change stores them with it, then the stored state wins                                                                                                                                                                                                                                                     |
| `disabledFeatures` | `FeatureId[]`                                                  | `[]`                     | Features hidden from the panel and skipped by profiles, e.g. `['tts']`                                                                                                                                                                                                                                                                                                                                    |
| `statementUrl`     | `string`                                                       | —                        | Link to your accessibility statement in the panel footer. Only absolute `http(s)` / `mailto:` URLs (new tab) and relative paths (same tab); any other value renders no link                                                                                                                                                                                                                               |
| `feedbackUrl`      | `string`                                                       | —                        | Link "Report a barrier" in the panel footer: a form or a `mailto:` address (since 2.1). Same URL rules as `statementUrl`                                                                                                                                                                                                                                                                                  |
| `easyLanguageUrl`  | `string`                                                       | —                        | Link "Easy read" in the panel footer to your own easy-to-read page (since 2.1); the widget simplifies no text itself. Same URL rules as `statementUrl`                                                                                                                                                                                                                                                    |
| `signLanguageUrl`  | `string`                                                       | —                        | Link "Sign language" in the panel footer to your own sign language page or video (since 2.1); the widget translates nothing itself. Same URL rules as `statementUrl`                                                                                                                                                                                                                                      |
| `disclaimer`       | `string`                                                       | —                        | Plain-text note in the panel footer above the "Powered by" line, e.g. where to send accessibility feedback. Never rendered as HTML                                                                                                                                                                                                                                                                        |
| `hidePoweredBy`    | `boolean`                                                      | `false`                  | Hide the "Powered by BAUER GROUP Accessibility-Widget" line (white label)                                                                                                                                                                                                                                                                                                                                 |
| `draggableFab`     | `boolean`                                                      | `false`                  | Visitors can move the FAB by pointer or Shift+arrow keys; the position is stored under `storageKey`                                                                                                                                                                                                                                                                                                       |
| `keyboardShortcut` | `string \| false`                                              | `'alt+shift+k'`          | Combo that opens the panel from anywhere, e.g. `'f2'` or `'ctrl+alt+a'` (modifiers `alt`, `ctrl`, `shift`, `meta` plus one key). `false` or an invalid string disables it. See below                                                                                                                                                                                                                      |
| `hideOnPrint`      | `boolean`                                                      | `true`                   | Hide the FAB when printing                                                                                                                                                                                                                                                                                                                                                                                |
| `textSizeMode`     | `'zoom' \| 'rem'`                                              | `'zoom'`                 | How the text size setting scales the page: `'zoom'`, CSS zoom on `<body>`, scales everything but offsets overlays that scripts place from `getBoundingClientRect()`; `'rem'` scales the root font size from the page's own, so only text in `rem`, `em` or `%` grows and nothing is offset. See the [package README](../packages/widget/README.md#features), footnote 1. The prepaint script reads it too |
| `debug`            | `boolean`                                                      | `false`                  | Report silent failures (storage quota, malformed stored state, failed loads, invalid config values) with `console.warn`                                                                                                                                                                                                                                                                                   |

¹ `accessibility-widget-core.min.js` in the loader script's own directory (from the CDN's floating `…/v<major>/…`: the immutable `…/<version>/…` directory of that release). A bundled or inlined loader cannot see its URL and uses `/accessibility-widget/…`.
² Only for that default URL when the loader runs from the official CDN; otherwise `null`. Never for an explicit `corePath`.

The package README carries the same reference for npm readers: [`packages/widget/README.md`](../packages/widget/README.md#full-config-reference). `pnpm docs:check` (CI) fails when a `WidgetConfig` field is missing from either.

### Keyboard shortcuts

| Keys                      | Where              | Action                                                 |
| ------------------------- | ------------------ | ------------------------------------------------------ |
| `Alt`+`Shift`+`K`         | anywhere on a page | Open or close the panel (`keyboardShortcut`)           |
| `Ctrl`+`Shift`+arrow keys | in the open panel  | Move the panel in 20 px steps                          |
| `Shift`+arrow keys        | on the FAB         | Move the FAB in 10 px steps (only with `draggableFab`) |
| `Escape`                  | in the open panel  | Hide an open tooltip first, then close the panel       |

Moving needs no dragging and no keys (WCAG 2.5.7): the panel's "Move panel" section has a button per corner, which puts the FAB there with the panel beside it, and "Reset position", which returns both to the configured `position` and forgets where they were dragged. The chosen corner persists as `WidgetState.fabCorner` and applies before first paint; "Reset all settings", `reset()` and `setPosition(null)` drop it. The section also lists the panel's move keys, and the drag handle shows them as a tooltip.

The FAB announces its shortcut through `aria-keyshortcuts` and shows it as a tooltip. The open shortcut matches the letter by character and by physical key (`KeyboardEvent.code`), so it also works with Option on macOS and on Cyrillic, Greek or other non-Latin layouts.

**Default changed in 1.6:** up to 1.5 the default was `Ctrl`+`Alt`+`A`. On macOS that is VoiceOver's "read all" (VO = `Control`+`Option`), and Windows reports AltGr as `Ctrl`+`Alt`. `Alt`+`Shift`+`K` is not bound by NVDA, JAWS, VoiceOver, TalkBack (default keymap), Chrome, Edge, Firefox or ChromeOS; `Alt`+`Shift`+`A` is taken by Chrome, Edge and ChromeOS ("focus inactive dialog"). To keep the old combo, set `keyboardShortcut: 'ctrl+alt+a'`: combos with both Ctrl and Alt match by character only, so AltGr keeps typing "ą" or "@". In Firefox on Windows and Linux, `Alt`+`Shift`+letter also triggers a page `accesskey` with that letter; set another combo if your page uses `accesskey="k"`. On macOS, `Option`+`Shift`+`K` types "" on the US layout; the widget takes that combination.

## Runtime API

After boot, `window.AccessibilityWidget` is available:

```js
await AccessibilityWidget.applyProfile('easierToSee'); // a profile preset
await AccessibilityWidget.setLocale('ja'); // change language at runtime
AccessibilityWidget.setPosition({ x: 40, y: 200 }); // position the FAB
const unsubscribe = AccessibilityWidget.on('profileApplied', ({ profile }) => {
  console.debug('a11y profile', profile); // react locally only
});
AccessibilityWidget.destroy(); // remove the widget from the page, settings stay stored
AccessibilityWidget.mount(); // bring it back
AccessibilityWidget.version; // the built version string
```

`destroy()` and `mount()` are for single-page apps that remove the widget on some views; see the [package README](../packages/widget/README.md#runtime-api) for what `destroy()` removes.

> [!WARNING]
> Do not send widget events or state to analytics: profile IDs and feature combinations allow inferences about health or disability — special-category data under Art. 9 GDPR (CJEU C-21/23). See [privacy.md](./privacy.md).

Events: `stateChange`, `open`, `close`, `profileApplied`, `localeChanged`, `reset`, `error` (the core failed to load, the next click retries; or the page refused the Trusted Types policy, see [csp.md](./csp.md); or a locale pack failed to load, the panel then shows English) (also dispatched as `document` CustomEvents named `accessibility-widget:*`). A change fires the same events whether the visitor made it in the panel or your script through the API; each event's `detail.source` says which (`'panel'`, `'api'` or `'loader'`), see the [event table](../packages/widget/README.md#events). A setting changed in another tab or window of the site applies in every open tab at once and dispatches `stateChange` there. The full API with examples is in the [package README](../packages/widget/README.md#runtime-api).

## Security

No configuration injects HTML: `statementUrl` (config or `open({ statementUrl })`), `feedbackUrl`, `easyLanguageUrl` and `signLanguageUrl` only accept absolute `http(s)` / `mailto:` URLs and relative paths; every other scheme and scheme-relative `//host/…` values are dropped, and `disclaimer` is plain text. The widget never overrides the host page's ARIA/DOM semantics. Validate and escape any host-supplied values you pass in.

**Content Security Policy:** the widget needs neither `'unsafe-inline'` nor `'unsafe-eval'`. `primaryColor`, `offset`, `zIndex` and `hideOnPrint` reach the CSS as custom properties set via CSSOM, never as interpolated CSS — a value that is no plain colour (`primaryColor`) or no finite number is left out and the default applies. Nonce, hash and Trusted Types recipes: [csp.md](./csp.md).

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Die zwei Steuerkanäle — deklarativ über `AccessibilityWidgetConfig` vor dem Loader und imperativ über die `AccessibilityWidget`-Runtime-API nach dem Boot.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Das Widget funktioniert **ohne Konfiguration**. Optional steuert die Host-Seite es über zwei Kanäle:

1. **`window.AccessibilityWidgetConfig`** — deklarativ, **vor** dem Loader gesetzt, einmalig vor dem ersten Paint gelesen. Es muss ein von einem Script gesetztes einfaches Objekt sein (`{ … }`); nur seine eigenen Properties zählen.
2. **`window.AccessibilityWidget`** — die imperative Runtime-API, verfügbar **nachdem** der Loader gebootet hat.

### Deklarative Config

```html
<script>
  window.AccessibilityWidgetConfig = {
    locale: 'de',
    primaryColor: '#0058a3',
    statementUrl: '/accessibility-statement',
    disabledFeatures: ['tts'],
    draggableFab: true,
    initialFeatures: { focusOutline: true },
  };
</script>
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
  defer
></script>
```

#### Alle Felder

Jedes Feld ist optional; ein ungültiger Wert fällt auf seinen Default zurück (mit `debug: true` sagt eine Konsolenwarnung, warum). Der TypeScript-Typ ist `WidgetConfig`, exportiert von `@bauer-group/accessibility-widget`; die Tabelle folgt seinem TSDoc.

| Feld               | Typ                                                            | Default                  | Zweck                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------ | -------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `corePath`         | `string`                                                       | neben dem Loader¹        | URL des On-Demand-Core-Bundles (Self-Hosting: [usage.md](./usage.md))                                                                                                                                                                                                                                                                                                                                                              |
| `cssPath`          | `string`                                                       | —                        | Veraltet, seit 2.0 ignoriert: Der Core bringt das Widget-CSS mit, es lädt kein Stylesheet (mit `debug: true` warnt der Core). Entfernen                                                                                                                                                                                                                                                                                            |
| `coreIntegrity`    | `string \| null`                                               | Hash des Loader-Builds²  | SRI-Hash des Core (`sha384-…`, wie in `dist/integrity.txt`)                                                                                                                                                                                                                                                                                                                                                                        |
| `cssIntegrity`     | `string \| null`                                               | —                        | Veraltet, seit 2.0 ignoriert wie `cssPath`: `coreIntegrity` deckt das Widget-CSS im Core ab. Entfernen                                                                                                                                                                                                                                                                                                                             |
| `locale`           | `Locale \| 'auto'`                                             | `'auto'`                 | Panel-Sprache. `'auto'`: `<html lang>`, sonst die Browsersprache, sonst `fallbackLocale`. 39 Locales; rechts nach links für `ar`, `fa`, `he`, `ur`                                                                                                                                                                                                                                                                                 |
| `fallbackLocale`   | `Locale`                                                       | `'en'`                   | Panel-Sprache, wenn weder `locale`, die Wahl der Besucher:innen, `<html lang>` noch die Browsersprache unterstützt wird. 1.x fiel auf `de` zurück: `'de'` behält das bei                                                                                                                                                                                                                                                           |
| `position`         | `'bottom-right' \| 'bottom-left' \| 'top-right' \| 'top-left'` | `'bottom-right'`         | FAB-Ecke; das Panel öffnet daneben, auch auf RTL-Seiten                                                                                                                                                                                                                                                                                                                                                                            |
| `offset`           | `{ x?: number; y?: number }`                                   | `{ x: 20, y: 20 }`       | Abstand in px von FAB und Panel zur Ecke, zusätzlich zur Safe Area; schafft Platz für Chat-Widgets oder Cookie-Banner                                                                                                                                                                                                                                                                                                              |
| `zIndex`           | `number`                                                       | `2147483646`             | z-index des FAB; senken, damit Dialoge der Seite darüber liegen. Das Panel öffnet im Top Layer des Browsers, über jedem z-index der Seite                                                                                                                                                                                                                                                                                          |
| `primaryColor`     | `string`                                                       | `'#0058a3'`              | FAB-Hintergrund, eine einfache CSS-Farbe; alles andere, auch eine Substitutionsfunktion (`var()`, `env()`, `attr()`, `if()`) oder ein Escape, wird abgelehnt, und der Default greift                                                                                                                                                                                                                                               |
| `buttonLabel`      | `string \| null`                                               | `null`                   | Zugänglicher Name des FAB; `null`: der lokalisierte Default                                                                                                                                                                                                                                                                                                                                                                        |
| `storageKey`       | `string`                                                       | `'accessibility-widget'` | localStorage-Key der Einstellungen; auf Multi-Tenant-Plattformen einer pro Marke                                                                                                                                                                                                                                                                                                                                                   |
| `initialFeatures`  | `Partial<Record<FeatureId, boolean>>`                          | `{}`                     | Features, die für Besucher:innen ohne gespeicherte Einstellungen an sind. Wirken ohne zu speichern; die erste Änderung speichert sie mit, danach gewinnt das Gespeicherte                                                                                                                                                                                                                                                          |
| `disabledFeatures` | `FeatureId[]`                                                  | `[]`                     | Features, die das Panel nicht zeigt und Profile überspringen, z. B. `['tts']`                                                                                                                                                                                                                                                                                                                                                      |
| `statementUrl`     | `string`                                                       | —                        | Link zu deiner Barrierefreiheitserklärung im Panel-Footer. Nur absolute `http(s)`-/`mailto:`-URLs (neuer Tab) und relative Pfade (gleicher Tab); jeder andere Wert erzeugt keinen Link                                                                                                                                                                                                                                             |
| `feedbackUrl`      | `string`                                                       | —                        | Link „Barriere melden“ im Panel-Footer: ein Formular oder eine `mailto:`-Adresse (seit 2.1). URL-Regeln wie bei `statementUrl`                                                                                                                                                                                                                                                                                                     |
| `easyLanguageUrl`  | `string`                                                       | —                        | Link „Leichte Sprache“ im Panel-Footer zu deiner eigenen Seite in Leichter Sprache (seit 2.1); das Widget vereinfacht selbst keinen Text. URL-Regeln wie bei `statementUrl`                                                                                                                                                                                                                                                        |
| `signLanguageUrl`  | `string`                                                       | —                        | Link „Gebärdensprache“ im Panel-Footer zu deiner eigenen Seite oder deinem Video in Gebärdensprache (seit 2.1); das Widget übersetzt selbst nichts. URL-Regeln wie bei `statementUrl`                                                                                                                                                                                                                                              |
| `disclaimer`       | `string`                                                       | —                        | Hinweis als reiner Text im Panel-Footer über der „Powered by“-Zeile, z. B. wohin Feedback zur Barrierefreiheit geht. Nie als HTML gerendert                                                                                                                                                                                                                                                                                        |
| `hidePoweredBy`    | `boolean`                                                      | `false`                  | Blendet die Zeile „Powered by BAUER GROUP Accessibility-Widget“ aus (White Label)                                                                                                                                                                                                                                                                                                                                                  |
| `draggableFab`     | `boolean`                                                      | `false`                  | Besucher:innen können den FAB per Zeiger oder Umschalt+Pfeiltasten verschieben; die Position wird unter `storageKey` gespeichert                                                                                                                                                                                                                                                                                                   |
| `keyboardShortcut` | `string \| false`                                              | `'alt+shift+k'`          | Tastenkombination, die das Panel von überall öffnet, z. B. `'f2'` oder `'ctrl+alt+a'` (Modifier `alt`, `ctrl`, `shift`, `meta` plus eine Taste). `false` oder ein ungültiger String schaltet sie ab. Siehe unten                                                                                                                                                                                                                   |
| `hideOnPrint`      | `boolean`                                                      | `true`                   | FAB beim Drucken ausblenden                                                                                                                                                                                                                                                                                                                                                                                                        |
| `textSizeMode`     | `'zoom' \| 'rem'`                                              | `'zoom'`                 | Wie die Textgröße die Seite skaliert: `'zoom'`, CSS-Zoom auf `<body>`, skaliert alles, versetzt aber Overlays, die Skripte nach `getBoundingClientRect()` platzieren; `'rem'` skaliert die Root-Schriftgröße ausgehend von der der Seite, sodass nur Text in `rem`, `em` oder `%` wächst und nichts versetzt wird. Siehe [Paket-README](../packages/widget/README.md#features), Fußnote 1. Das Prepaint-Skript liest sie ebenfalls |
| `debug`            | `boolean`                                                      | `false`                  | Meldet stille Fehler (Speicherquote, beschädigter gespeicherter Zustand, fehlgeschlagenes Laden, ungültige Config-Werte) per `console.warn`                                                                                                                                                                                                                                                                                        |

¹ `accessibility-widget-core.min.js` im eigenen Verzeichnis des Loader-Scripts (vom floating CDN-Pfad `…/v<major>/…`: das unveränderliche `…/<version>/…`-Verzeichnis dieses Releases). Ein gebündelter oder inline eingebetteter Loader kennt seine URL nicht und nutzt `/accessibility-widget/…`.
² Nur für diese Standard-URL, wenn der Loader vom offiziellen CDN läuft; sonst `null`. Nie für einen expliziten `corePath`.

Das Package-README enthält dieselbe Referenz für npm-Leser:innen: [`packages/widget/README.md`](../packages/widget/README.md#vollständige-config-referenz). `pnpm docs:check` (CI) schlägt fehl, wenn dort oder hier ein `WidgetConfig`-Feld fehlt.

#### Tastenkürzel

| Tasten                        | Wo                    | Aktion                                                          |
| ----------------------------- | --------------------- | --------------------------------------------------------------- |
| `Alt`+`Umschalt`+`K`          | überall auf der Seite | Panel öffnen oder schließen (`keyboardShortcut`)                |
| `Strg`+`Umschalt`+Pfeiltasten | im offenen Panel      | Panel in 20-px-Schritten verschieben                            |
| `Umschalt`+Pfeiltasten        | auf dem FAB           | FAB in 10-px-Schritten verschieben (nur mit `draggableFab`)     |
| `Escape`                      | im offenen Panel      | Erst einen offenen Tooltip ausblenden, dann das Panel schließen |

Verschieben geht ohne Ziehen und ohne Tasten (WCAG 2.5.7): Der Panel-Abschnitt „Panel verschieben“ hat je Ecke einen Button, der den FAB dorthin setzt und das Panel daneben, sowie „Position zurücksetzen“, das beide an die konfigurierte `position` zurückbringt und vergisst, wohin sie gezogen wurden. Die gewählte Ecke bleibt als `WidgetState.fabCorner` erhalten und greift vor dem ersten Paint; „Alle Einstellungen zurücksetzen“, `reset()` und `setPosition(null)` verwerfen sie. Der Abschnitt nennt außerdem die Verschiebe-Tasten des Panels, der Ziehgriff zeigt sie als Tooltip.

Der FAB gibt sein Kürzel per `aria-keyshortcuts` an und zeigt es als Tooltip. Das Öffnen-Kürzel erkennt den Buchstaben am Zeichen und an der physischen Taste (`KeyboardEvent.code`), es funktioniert daher auch mit Option unter macOS und mit kyrillischen, griechischen oder anderen nicht-lateinischen Layouts.

**Default in 1.6 geändert:** Bis 1.5 war der Default `Strg`+`Alt`+`A`. Unter macOS ist das „Alles vorlesen“ von VoiceOver (VO = `Control`+`Option`), und Windows meldet AltGr als `Strg`+`Alt`. `Alt`+`Umschalt`+`K` belegen weder NVDA, JAWS, VoiceOver, TalkBack (Standard-Tastaturbelegung), Chrome, Edge, Firefox noch ChromeOS; `Alt`+`Umschalt`+`A` belegen Chrome, Edge und ChromeOS („inaktiven Dialog fokussieren“). Wer das alte Kürzel behalten will, setzt `keyboardShortcut: 'ctrl+alt+a'`: Kombinationen mit Strg und Alt werden nur am Zeichen erkannt, AltGr tippt also weiter „ą“ oder „@“. In Firefox unter Windows und Linux löst `Alt`+`Umschalt`+Buchstabe außerdem einen `accesskey` der Seite mit diesem Buchstaben aus; nutzt deine Seite `accesskey="k"`, wähle ein anderes Kürzel. Unter macOS tippt `Option`+`Umschalt`+`K` im US-Layout „“; das Widget übernimmt diese Kombination.

### Runtime-API

Nach dem Boot ist `window.AccessibilityWidget` verfügbar:

```js
await AccessibilityWidget.applyProfile('easierToSee'); // ein Profil-Preset
await AccessibilityWidget.setLocale('ja'); // Sprache zur Laufzeit wechseln
AccessibilityWidget.setPosition({ x: 40, y: 200 }); // FAB positionieren
const unsubscribe = AccessibilityWidget.on('profileApplied', ({ profile }) => {
  console.debug('a11y profile', profile); // nur lokal reagieren
});
AccessibilityWidget.destroy(); // Widget von der Seite entfernen, Einstellungen bleiben gespeichert
AccessibilityWidget.mount(); // wieder einbinden
AccessibilityWidget.version; // der gebaute Versions-String
```

`destroy()` und `mount()` sind für Single-Page-Apps, die das Widget in manchen Ansichten entfernen; was `destroy()` entfernt, steht im [Package-README](../packages/widget/README.md#runtime-api).

> [!WARNING]
> Widget-Events oder -Zustand nicht an Analytics senden: Profil-IDs und Feature-Kombinationen lassen Rückschlüsse auf Gesundheit bzw. Behinderung zu — besondere Kategorien personenbezogener Daten nach Art. 9 DSGVO (EuGH C-21/23). Siehe [privacy.md](./privacy.md#-deutsch).

Events: `stateChange`, `open`, `close`, `profileApplied`, `localeChanged`, `reset`, `error` (der Core konnte nicht geladen werden, der nächste Klick versucht es erneut; oder die Seite hat die Trusted-Types-Policy abgelehnt, siehe [csp.md](./csp.md#-deutsch); oder ein Sprachpaket konnte nicht geladen werden, das Panel zeigt dann Englisch) (zusätzlich als `document`-CustomEvents mit dem Namen `accessibility-widget:*` dispatcht). Eine Änderung sendet dieselben Events, ob die Besucher:in sie im Panel vorgenommen hat oder dein Skript über die API; `detail.source` jedes Events sagt, woher (`'panel'`, `'api'` oder `'loader'`), siehe die [Event-Tabelle](../packages/widget/README.md#events-1). Eine in einem anderen Tab oder Fenster der Website geänderte Einstellung greift sofort in jedem offenen Tab und sendet dort `stateChange`. Die vollständige API mit Beispielen steht im [Package-README](../packages/widget/README.md#runtime-api).

### Sicherheit

Keine Konfiguration injiziert HTML: `statementUrl` (Config oder `open({ statementUrl })`), `feedbackUrl`, `easyLanguageUrl` und `signLanguageUrl` akzeptieren nur absolute `http(s)`-/`mailto:`-URLs und relative Pfade; alle anderen Schemata und schema-relative `//host/…`-Werte werden verworfen, und `disclaimer` ist reiner Text. Das Widget überschreibt niemals die ARIA-/DOM-Semantik der Host-Seite. Validiere und escape alle host-seitig gelieferten Werte, die du übergibst.

**Content Security Policy:** Das Widget braucht weder `'unsafe-inline'` noch `'unsafe-eval'`. `primaryColor`, `offset`, `zIndex` und `hideOnPrint` erreichen das CSS als per CSSOM gesetzte Custom Properties, nie als interpoliertes CSS — ein Wert, der keine einfache Farbe (`primaryColor`) oder keine endliche Zahl ist, wird weggelassen, und der Default greift. Rezepte für Nonce, Hash und Trusted Types: [csp.md](./csp.md#-deutsch).
