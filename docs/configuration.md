# Configuration & runtime API

<a id="english"></a>

> The two control channels — declarative `AccessibilityWidgetConfig` before the loader, and the imperative `AccessibilityWidget` runtime API after boot.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

The widget works **with no configuration**. Optionally, the host controls it through two channels:

1. **`window.AccessibilityWidgetConfig`** — declarative, set **before** the loader, read once before first paint.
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
  src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
  defer
></script>
```

### Most-used fields

| Field                            | Purpose                                                                   |
| -------------------------------- | ------------------------------------------------------------------------- |
| `locale`                         | Initial locale (otherwise auto-detected). 29 locales, RTL for ar/fa/ur/he |
| `primaryColor`                   | Accent color (FAB + panel)                                                |
| `corePath` / `cssPath`           | Core/CSS URLs — for **self-hosting** (see [usage.md](./usage.md))         |
| `coreIntegrity` / `cssIntegrity` | SRI hashes for core/CSS (`sha384-…`)                                      |
| `statementUrl`                   | Link to your accessibility statement (rendered in the panel footer)       |
| `disabledFeatures`               | Feature IDs removed entirely from the panel (e.g. `['tts']`)              |
| `initialFeatures`                | Features enabled for first-time visitors                                  |
| `draggableFab`                   | Let users move the FAB via mouse / touch / keyboard                       |
| `keyboardShortcut`               | Toggle shortcut (default `'alt+shift+k'`; `false` disables it)            |
| `storageKey`                     | localStorage key (configurable)                                           |
| `hidePoweredBy`                  | Hide the "Powered by" line (white-label)                                  |
| `debug`                          | `console.warn` on validation issues                                       |

> **Full field-by-field reference** (every type, default, and validation rule) lives in the package README: [`packages/widget/README.md`](../packages/widget/README.md#vollständige-config-referenz).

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
await AccessibilityWidget.applyProfile('visionImpaired'); // a profile preset ('blind' is deprecated)
await AccessibilityWidget.setLocale('ja'); // change language at runtime
AccessibilityWidget.setPosition({ x: 40, y: 200 }); // position the FAB
const unsubscribe = AccessibilityWidget.on('profileApplied', ({ profile }) => {
  console.debug('a11y profile', profile); // react locally only
});
AccessibilityWidget.version; // the built version string
```

> [!WARNING]
> Do not send widget events or state to analytics: profile IDs such as `blind` or `seizureSafe` allow inferences about health or disability — special-category data under Art. 9 GDPR (CJEU C-21/23). See [privacy.md](./privacy.md).

Events: `stateChange`, `open`, `close`, `profileApplied`, `localeChanged`, `reset`, `error` (core/CSS failed to load, the next click retries; or the page refused the Trusted Types policy, see [csp.md](./csp.md)) (also dispatched as `document` CustomEvents named `accessibility-widget:*`). The full API with examples is in the [package README](../packages/widget/README.md#runtime-api).

## Security

No configuration injects HTML: `statementUrl` (config or `open({ statementUrl })`) only accepts absolute `http(s)` / `mailto:` URLs and relative paths; every other scheme and scheme-relative `//host/…` values are dropped, and `disclaimer` is plain text. The widget never overrides the host page's ARIA/DOM semantics. Validate and escape any host-supplied values you pass in.

**Content Security Policy:** the widget needs neither `'unsafe-inline'` nor `'unsafe-eval'`. `primaryColor`, `offset`, `zIndex` and `hideOnPrint` reach the CSS as custom properties set via CSSOM, never as interpolated CSS — a malformed value is dropped and the default applies. Nonce, hash and Trusted Types recipes: [csp.md](./csp.md).

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Die zwei Steuerkanäle — deklarativ über `AccessibilityWidgetConfig` vor dem Loader und imperativ über die `AccessibilityWidget`-Runtime-API nach dem Boot.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Das Widget funktioniert **ohne Konfiguration**. Optional steuert die Host-Seite es über zwei Kanäle:

1. **`window.AccessibilityWidgetConfig`** — deklarativ, **vor** dem Loader gesetzt, einmalig vor dem ersten Paint gelesen.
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
  src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
  defer
></script>
```

#### Meistgenutzte Felder

| Feld                             | Zweck                                                                        |
| -------------------------------- | ---------------------------------------------------------------------------- |
| `locale`                         | Initiale Locale (sonst automatisch erkannt). 29 Locales, RTL für ar/fa/ur/he |
| `primaryColor`                   | Akzentfarbe (FAB + Panel)                                                    |
| `corePath` / `cssPath`           | Core-/CSS-URLs — für **Self-Hosting** (siehe [usage.md](./usage.md))         |
| `coreIntegrity` / `cssIntegrity` | SRI-Hashes für Core/CSS (`sha384-…`)                                         |
| `statementUrl`                   | Link zu deiner Barrierefreiheitserklärung (im Panel-Footer gerendert)        |
| `disabledFeatures`               | Feature-IDs, die komplett aus dem Panel entfernt werden (z. B. `['tts']`)    |
| `initialFeatures`                | Features, die für Erstbesucher aktiviert sind                                |
| `draggableFab`                   | Erlaubt Usern, den FAB per Maus / Touch / Tastatur zu verschieben            |
| `keyboardShortcut`               | Toggle-Shortcut (Default `'alt+shift+k'`; `false` deaktiviert ihn)           |
| `storageKey`                     | localStorage-Key (konfigurierbar)                                            |
| `hidePoweredBy`                  | Blendet die "Powered by"-Zeile aus (White-Label)                             |
| `debug`                          | `console.warn` bei Validierungsproblemen                                     |

> **Vollständige Feld-für-Feld-Referenz** (jeder Typ, Default und jede Validierungsregel) liegt im Package-README: [`packages/widget/README.md`](../packages/widget/README.md#vollständige-config-referenz).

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
await AccessibilityWidget.applyProfile('visionImpaired'); // ein Profil-Preset ('blind' ist veraltet)
await AccessibilityWidget.setLocale('ja'); // Sprache zur Laufzeit wechseln
AccessibilityWidget.setPosition({ x: 40, y: 200 }); // FAB positionieren
const unsubscribe = AccessibilityWidget.on('profileApplied', ({ profile }) => {
  console.debug('a11y profile', profile); // nur lokal reagieren
});
AccessibilityWidget.version; // der gebaute Versions-String
```

> [!WARNING]
> Widget-Events oder -Zustand nicht an Analytics senden: Profil-IDs wie `blind` oder `seizureSafe` lassen Rückschlüsse auf Gesundheit bzw. Behinderung zu — besondere Kategorien personenbezogener Daten nach Art. 9 DSGVO (EuGH C-21/23). Siehe [privacy.md](./privacy.md#-deutsch).

Events: `stateChange`, `open`, `close`, `profileApplied`, `localeChanged`, `reset`, `error` (Core/CSS konnte nicht geladen werden, der nächste Klick versucht es erneut; oder die Seite hat die Trusted-Types-Policy abgelehnt, siehe [csp.md](./csp.md#-deutsch)) (zusätzlich als `document`-CustomEvents mit dem Namen `accessibility-widget:*` dispatcht). Die vollständige API mit Beispielen steht im [Package-README](../packages/widget/README.md#runtime-api).

### Sicherheit

Keine Konfiguration injiziert HTML: `statementUrl` (Config oder `open({ statementUrl })`) akzeptiert nur absolute `http(s)`-/`mailto:`-URLs und relative Pfade; alle anderen Schemata und schema-relative `//host/…`-Werte werden verworfen, und `disclaimer` ist reiner Text. Das Widget überschreibt niemals die ARIA-/DOM-Semantik der Host-Seite. Validiere und escape alle host-seitig gelieferten Werte, die du übergibst.

**Content Security Policy:** Das Widget braucht weder `'unsafe-inline'` noch `'unsafe-eval'`. `primaryColor`, `offset`, `zIndex` und `hideOnPrint` erreichen das CSS als per CSSOM gesetzte Custom Properties, nie als interpoliertes CSS — ein fehlerhafter Wert wird verworfen, und der Default greift. Rezepte für Nonce, Hash und Trusted Types: [csp.md](./csp.md#-deutsch).
