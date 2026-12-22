# Content Security Policy & Trusted Types

<a id="english"></a>

> Copy-paste CSP recipes for sites with a strict Content Security Policy or Trusted Types enforcement.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

The widget works under a strict CSP **without** `'unsafe-inline'` or `'unsafe-eval'` (since 1.6). The CDN end-to-end test checks the CDN recipes (nonce, `'strict-dynamic'`, hash) in Chromium; the browser tests run a strict same-origin policy in Chromium, Firefox and WebKit.

## What the widget loads and injects

| What                                                              | How                                                                        | Directive it needs                                                                                                                                                  |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loader `accessibility-widget-loader.min.js`                       | your `<script>` tag                                                        | `script-src`: the CDN origin or `'self'`, or a nonce on the tag                                                                                                     |
| Prepaint script `accessibility-widget-prepaint.min.js` (optional) | your `<script>` tag in `<head>`; its CSS as a constructed stylesheet       | `script-src` as for the loader; nothing else — it adds no element and loads nothing ([usage.md](./usage.md#3-settings-before-first-paint-optional-prepaint-script)) |
| Core `accessibility-widget-core.min.js`                           | `<script>` added by the loader, from the loader's directory                | `script-src`: the same origin, or `'strict-dynamic'`; the loader also copies its own nonce onto it                                                                  |
| Stylesheet `accessibility-widget.min.css`                         | `<link rel="stylesheet">` added by the loader                              | `style-src`: the same origin; the loader also copies its nonce onto it                                                                                              |
| Critical CSS (FAB, effects applied before paint)                  | a constructed stylesheet (`document.adoptedStyleSheets`)                   | **none** — Chromium, Firefox and WebKit do not apply `style-src` to constructed stylesheets                                                                         |
| Critical CSS in browsers without constructed sheets               | `<style id="aw-critical-css">` (Chrome < 99, Firefox < 101, Safari < 16.4) | `style-src`: the loader's nonce (copied automatically) or the hash `criticalCssHash` from `integrity.json`                                                          |
| `primaryColor`, `offset`, `zIndex`, `hideOnPrint`                 | `--aw-*` custom properties set via CSSOM on `<html>`                       | **none** — CSP does not restrict CSSOM writes; `style-src-attr` can stay strict                                                                                     |
| Core script URL                                                   | Trusted Types policy `accessibility-widget`                                | `trusted-types accessibility-widget` when you use `require-trusted-types-for 'script'`                                                                              |
| Locale packs `i18n/<code>.json` (languages other than de and en)  | `fetch()` by the core, from the core's directory, checked by SRI           | `connect-src`: the core's origin (the CDN origin or `'self'`); JSON, so no `script-src` and no Trusted Types                                                        |
| "Big cursor" feature                                              | SVG cursors as `data:` URLs                                                | `img-src data:` — without it the browser keeps the normal cursor and reports a violation                                                                            |

The widget makes no other requests (no fonts, no `eval`; `fetch` only for the locale packs). Read-aloud uses the browser's speech synthesis, which no CSP directive covers.

## Recipe 1 — CDN embed with a nonce (recommended)

Generate a fresh random nonce per response and put it on every inline script, including your `AccessibilityWidgetConfig`:

```http
Content-Security-Policy:
  default-src 'self';
  script-src 'nonce-{RANDOM}' https://widgets.professional-hosting.com;
  style-src 'self' 'nonce-{RANDOM}' https://widgets.professional-hosting.com;
  connect-src 'self' https://widgets.professional-hosting.com;
  img-src 'self' data:;
  require-trusted-types-for 'script';
  trusted-types accessibility-widget
```

```html
<script nonce="{RANDOM}">
  window.AccessibilityWidgetConfig = { primaryColor: '#0058a3' };
</script>
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
  nonce="{RANDOM}"
  defer
></script>
```

In production, pin an immutable version with SRI as in [usage.md](./usage.md) — `integrity` and `nonce` go on the same tag.

**`'strict-dynamic'` variant** — no origin list for scripts; the loader's nonce is enough, because the loader copies it onto the core `<script>` and the stylesheet `<link>`. `'strict-dynamic'` does not cover `fetch()`, so the locale packs still need the CDN in `connect-src`:

```http
Content-Security-Policy:
  default-src 'self';
  script-src 'nonce-{RANDOM}' 'strict-dynamic';
  style-src 'self' 'nonce-{RANDOM}';
  connect-src 'self' https://widgets.professional-hosting.com;
  img-src 'self' data:;
  base-uri 'none';
  require-trusted-types-for 'script';
  trusted-types accessibility-widget
```

The loader passes its nonce (and its Trusted Types policy) only to the core and stylesheet URLs from `corePath` / `cssPath` or derived from its own `<script>` tag, and neither source can be supplied by injected HTML or a prototype-pollution bug:

- `AccessibilityWidgetConfig` counts only when a script set it to a plain object, and only its own properties are read. Markup that merely carries the name — e.g. injected `<a id="AccessibilityWidgetConfig">` elements (DOM clobbering) — is ignored, and so is a value inherited from a polluted `Object.prototype`.
- The loader finds its own tag through `Document.prototype`, which an injected `<img name="currentScript">` cannot shadow.
- The core finds its own tag the same way and fetches the locale packs from its directory (or that of `corePath`). It checks each pack against the SHA-384 digest baked into it at build time and shows its strings as text only, so a pack cannot run code or change markup.

## Recipe 2 — self-hosted (npm)

With the bundles and the `i18n/` folder in one folder on your own origin (see [usage.md](./usage.md)), `'self'` covers loader, core, stylesheet and locale packs (`connect-src` falls back to `default-src 'self'`):

```http
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self';
  img-src 'self' data:;
  require-trusted-types-for 'script';
  trusted-types accessibility-widget
```

Put `AccessibilityWidgetConfig` into a file of your own (or give its inline script a nonce or hash). In browsers without constructed stylesheets the critical CSS needs a nonce on the loader tag or the hash from Recipe 3.

## Recipe 3 — hash instead of a nonce (static or cached pages)

Pages served from a static host or a shared cache cannot use per-response nonces. Current browsers need nothing extra (constructed stylesheet). For browsers without constructed stylesheets, allow the critical-CSS `<style>` by its hash:

```http
Content-Security-Policy:
  default-src 'self';
  script-src https://widgets.professional-hosting.com;
  style-src 'self' https://widgets.professional-hosting.com 'sha256-…';
  connect-src 'self' https://widgets.professional-hosting.com;
  img-src 'self' data:;
  require-trusted-types-for 'script';
  trusted-types accessibility-widget
```

Take `'sha256-…'` from `criticalCssHash` in the `integrity.json` of **the version you embed** (`…/<version>/integrity.json`, also in `dist/integrity.json` and `dist/integrity.txt`). The hash changes whenever a release changes the critical CSS: pin an immutable `…/<version>/…` loader together with it, or update the hash with each update of the floating `v1/` alias.

## Trusted Types

With `require-trusted-types-for 'script'`, a URL assigned to `script.src` must come from a Trusted Types policy. The loader creates one policy, **`accessibility-widget`**, on its first core request. It only passes the core URL the loader computed itself and throws for every other URL, so it cannot vouch for a foreign script. Add the name to your `trusted-types` directive next to your own policies; `'allow-duplicates'` is not needed: a second loader tag on the same page creates no second policy. It only asks the first loader to `mount()`, which brings the widget back after `destroy()`.

If your `trusted-types` directive does not allow the name, the loader dispatches an `accessibility-widget:error` event with `phase: 'trusted-types'` (plus a console warning with `debug: true`) and assigns the plain URL. A [default policy](https://developer.mozilla.org/docs/Web/API/Trusted_Types_API#the_default_policy) of yours may accept it; otherwise the browser blocks the core and the loader also reports `phase: 'core-load'`.

`init()` from the ESM entry (`@bauer-group/accessibility-widget/esm`, [usage.md](./usage.md#bundlers-init-from-esm)) assigns the loader URL as a plain string: on a page that enforces Trusted Types, your default policy must accept that URL, or add the loader tag to your HTML instead. Pass your nonce as `init(config, { nonce })`, which the loader then passes on.

The core uses no other Trusted Types sink: it builds all DOM programmatically, without `innerHTML`, `eval` or string timers.

## Troubleshooting

```js
// Log CSP violations and widget errors while you tune the policy.
document.addEventListener('securitypolicyviolation', (e) =>
  console.warn('CSP', e.effectiveDirective, e.blockedURI),
);
document.addEventListener('accessibility-widget:error', (e) => console.warn('widget', e.detail));
```

| Symptom                                   | Cause and fix                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No FAB at all                             | The loader is blocked: allow its origin in `script-src` or give the tag the page's nonce.                                                                                       |
| Panel does not open, `phase: 'core-load'` | The core is blocked: allow the loader's origin, or use a nonce on the loader tag.                                                                                               |
| `phase: 'trusted-types'`                  | Add `accessibility-widget` to `trusted-types`.                                                                                                                                  |
| Panel unstyled, `phase: 'css-load'`       | The stylesheet is blocked: allow the loader's origin in `style-src`, or use a nonce.                                                                                            |
| Unstyled FAB in an old browser only       | The critical-CSS fallback is blocked: nonce on the loader tag, or the `criticalCssHash`.                                                                                        |
| "Big cursor" shows the normal cursor      | Add `data:` to `img-src`.                                                                                                                                                       |
| Panel in English, `phase: 'locale-load'`  | The locale pack is blocked or missing: allow the core's origin in `connect-src`; self-hosted, copy the `i18n/` folder next to the core (with CORS headers from another origin). |

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> CSP-Rezepte zum Kopieren für Websites mit strikter Content Security Policy oder Trusted Types.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Das Widget funktioniert unter einer strikten CSP **ohne** `'unsafe-inline'` oder `'unsafe-eval'` (seit 1.6). Der CDN-End-to-End-Test prüft die CDN-Rezepte (Nonce, `'strict-dynamic'`, Hash) in Chromium; die Browser-Tests prüfen eine strikte Same-Origin-Policy in Chromium, Firefox und WebKit.

### Was das Widget lädt und einfügt

| Was                                                               | Wie                                                                        | Benötigte Direktive                                                                                                                                                            |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Loader `accessibility-widget-loader.min.js`                       | dein `<script>`-Tag                                                        | `script-src`: der CDN-Origin oder `'self'`, oder eine Nonce am Tag                                                                                                             |
| Prepaint-Skript `accessibility-widget-prepaint.min.js` (optional) | dein `<script>`-Tag im `<head>`; sein CSS als konstruiertes Stylesheet     | `script-src` wie beim Loader; sonst nichts — es fügt kein Element ein und lädt nichts ([usage.md](./usage.md#3-einstellungen-vor-dem-ersten-paint-optionales-prepaint-skript)) |
| Core `accessibility-widget-core.min.js`                           | `<script>`, vom Loader aus dessen Verzeichnis eingefügt                    | `script-src`: derselbe Origin oder `'strict-dynamic'`; der Loader überträgt außerdem seine Nonce                                                                               |
| Stylesheet `accessibility-widget.min.css`                         | `<link rel="stylesheet">`, vom Loader eingefügt                            | `style-src`: derselbe Origin; der Loader überträgt außerdem seine Nonce                                                                                                        |
| Critical CSS (FAB, Effekte vor dem ersten Paint)                  | ein konstruiertes Stylesheet (`document.adoptedStyleSheets`)               | **keine** — Chromium, Firefox und WebKit wenden `style-src` nicht auf konstruierte Stylesheets an                                                                              |
| Critical CSS in Browsern ohne konstruierte Stylesheets            | `<style id="aw-critical-css">` (Chrome < 99, Firefox < 101, Safari < 16.4) | `style-src`: die Nonce des Loaders (automatisch übertragen) oder der Hash `criticalCssHash` aus `integrity.json`                                                               |
| `primaryColor`, `offset`, `zIndex`, `hideOnPrint`                 | `--aw-*`-Custom-Properties, per CSSOM an `<html>` gesetzt                  | **keine** — CSP beschränkt CSSOM-Zugriffe nicht; `style-src-attr` kann strikt bleiben                                                                                          |
| Core-Script-URL                                                   | Trusted-Types-Policy `accessibility-widget`                                | `trusted-types accessibility-widget`, wenn du `require-trusted-types-for 'script'` nutzt                                                                                       |
| Sprachpakete `i18n/<code>.json` (Sprachen außer de und en)        | `fetch()` durch den Core, aus dessen Verzeichnis, per SRI geprüft          | `connect-src`: der Origin des Cores (der CDN-Origin oder `'self'`); JSON, also kein `script-src` und keine Trusted Types                                                       |
| Funktion „Großer Cursor“                                          | SVG-Cursor als `data:`-URLs                                                | `img-src data:` — ohne bleibt der normale Mauszeiger, und der Browser meldet eine Verletzung                                                                                   |

Weitere Requests macht das Widget nicht (keine Fonts, kein `eval`; `fetch` nur für die Sprachpakete). Die Vorlesefunktion nutzt die Sprachausgabe des Browsers, die keine CSP-Direktive erfasst.

### Rezept 1 — CDN-Einbindung mit Nonce (empfohlen)

Erzeuge pro Response eine neue zufällige Nonce und setze sie an jedes Inline-Script, auch an deine `AccessibilityWidgetConfig`:

```http
Content-Security-Policy:
  default-src 'self';
  script-src 'nonce-{RANDOM}' https://widgets.professional-hosting.com;
  style-src 'self' 'nonce-{RANDOM}' https://widgets.professional-hosting.com;
  connect-src 'self' https://widgets.professional-hosting.com;
  img-src 'self' data:;
  require-trusted-types-for 'script';
  trusted-types accessibility-widget
```

```html
<script nonce="{RANDOM}">
  window.AccessibilityWidgetConfig = { primaryColor: '#0058a3' };
</script>
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
  nonce="{RANDOM}"
  defer
></script>
```

In Produktion eine unveränderliche Version mit SRI pinnen wie in [usage.md](./usage.md#-deutsch) — `integrity` und `nonce` stehen am selben Tag.

**Variante mit `'strict-dynamic'`** — ohne Origin-Liste für Scripts; die Nonce des Loaders genügt, weil der Loader sie an das Core-`<script>` und den Stylesheet-`<link>` überträgt. `'strict-dynamic'` gilt nicht für `fetch()`, die Sprachpakete brauchen das CDN also weiterhin in `connect-src`:

```http
Content-Security-Policy:
  default-src 'self';
  script-src 'nonce-{RANDOM}' 'strict-dynamic';
  style-src 'self' 'nonce-{RANDOM}';
  connect-src 'self' https://widgets.professional-hosting.com;
  img-src 'self' data:;
  base-uri 'none';
  require-trusted-types-for 'script';
  trusted-types accessibility-widget
```

Der Loader überträgt seine Nonce (und seine Trusted-Types-Policy) nur auf die Core- und Stylesheet-URLs aus `corePath` / `cssPath` oder die aus seinem eigenen `<script>`-Tag abgeleiteten. Keine der beiden Quellen lässt sich durch eingeschleustes HTML oder einen Prototype-Pollution-Fehler vorgeben:

- `AccessibilityWidgetConfig` zählt nur, wenn ein Script es als einfaches Objekt gesetzt hat, und nur seine eigenen Properties werden gelesen. Markup, das nur den Namen trägt — z. B. eingeschleuste `<a id="AccessibilityWidgetConfig">`-Elemente (DOM Clobbering) —, wird ignoriert, ebenso ein von einem manipulierten `Object.prototype` geerbter Wert.
- Der Loader findet sein eigenes Tag über `Document.prototype`; ein eingeschleustes `<img name="currentScript">` kann das nicht überdecken.
- Der Core findet sein eigenes Tag auf dieselbe Weise und lädt die Sprachpakete aus dessen Verzeichnis (oder dem von `corePath`). Er prüft jedes Paket gegen den beim Build eingebackenen SHA-384-Digest und zeigt seine Strings nur als Text, ein Paket kann also weder Code ausführen noch Markup ändern.

### Rezept 2 — Self-Hosted (npm)

Liegen die Bundles und der Ordner `i18n/` in einem Ordner auf deinem eigenen Origin (siehe [usage.md](./usage.md#-deutsch)), deckt `'self'` Loader, Core, Stylesheet und Sprachpakete ab (`connect-src` fällt auf `default-src 'self'` zurück):

```http
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self';
  img-src 'self' data:;
  require-trusted-types-for 'script';
  trusted-types accessibility-widget
```

Lege `AccessibilityWidgetConfig` in eine eigene Datei (oder gib dem Inline-Script eine Nonce oder einen Hash). In Browsern ohne konstruierte Stylesheets braucht das Critical CSS eine Nonce am Loader-Tag oder den Hash aus Rezept 3.

### Rezept 3 — Hash statt Nonce (statische oder gecachte Seiten)

Seiten von einem statischen Host oder aus einem gemeinsamen Cache können keine Nonce pro Response nutzen. Aktuelle Browser brauchen nichts weiter (konstruiertes Stylesheet). Für Browser ohne konstruierte Stylesheets erlaubst du das Critical-CSS-`<style>` über seinen Hash:

```http
Content-Security-Policy:
  default-src 'self';
  script-src https://widgets.professional-hosting.com;
  style-src 'self' https://widgets.professional-hosting.com 'sha256-…';
  connect-src 'self' https://widgets.professional-hosting.com;
  img-src 'self' data:;
  require-trusted-types-for 'script';
  trusted-types accessibility-widget
```

`'sha256-…'` stammt aus `criticalCssHash` in der `integrity.json` **der eingebundenen Version** (`…/<version>/integrity.json`, außerdem in `dist/integrity.json` und `dist/integrity.txt`). Der Hash ändert sich, sobald ein Release das Critical CSS ändert: Pinne zusammen damit einen unveränderlichen `…/<version>/…`-Loader, oder aktualisiere den Hash mit jedem Update des gleitenden `v1/`-Alias.

### Trusted Types

Mit `require-trusted-types-for 'script'` muss eine URL für `script.src` aus einer Trusted-Types-Policy stammen. Der Loader legt bei der ersten Core-Anfrage eine Policy an: **`accessibility-widget`**. Sie lässt nur die vom Loader selbst berechnete Core-URL durch und wirft bei jeder anderen URL, kann also für kein fremdes Script bürgen. Ergänze den Namen in deiner `trusted-types`-Direktive neben deinen eigenen Policies; `'allow-duplicates'` ist nicht nötig: Ein zweites Loader-Tag auf derselben Seite legt keine zweite Policy an. Es bittet nur den ersten Loader um `mount()`, was das Widget nach `destroy()` zurückbringt.

Erlaubt deine `trusted-types`-Direktive den Namen nicht, dispatcht der Loader ein `accessibility-widget:error`-Event mit `phase: 'trusted-types'` (mit `debug: true` zusätzlich eine Konsolenwarnung) und weist die URL als einfachen String zu. Eine eigene [Default-Policy](https://developer.mozilla.org/docs/Web/API/Trusted_Types_API#the_default_policy) kann sie akzeptieren; sonst blockiert der Browser den Core, und der Loader meldet zusätzlich `phase: 'core-load'`.

`init()` aus dem ESM-Einstieg (`@bauer-group/accessibility-widget/esm`, [usage.md](./usage.md#bundler-init-aus-esm)) weist die Loader-URL als einfachen String zu: Auf einer Seite, die Trusted Types erzwingt, muss deine Default-Policy diese URL akzeptieren, oder du setzt den Loader-Tag stattdessen ins HTML. Deine Nonce übergibst du als `init(config, { nonce })`; der Loader reicht sie dann weiter.

Der Core nutzt keine weitere Trusted-Types-Senke: Er baut das gesamte DOM programmatisch auf, ohne `innerHTML`, `eval` oder String-Timer.

### Fehlersuche

```js
// CSP-Verletzungen und Widget-Fehler protokollieren, während du die Policy abstimmst.
document.addEventListener('securitypolicyviolation', (e) =>
  console.warn('CSP', e.effectiveDirective, e.blockedURI),
);
document.addEventListener('accessibility-widget:error', (e) => console.warn('widget', e.detail));
```

| Symptom                                    | Ursache und Lösung                                                                                                                                                                           |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gar kein FAB                               | Der Loader ist blockiert: seinen Origin in `script-src` erlauben oder dem Tag die Nonce der Seite geben.                                                                                     |
| Panel öffnet nicht, `phase: 'core-load'`   | Der Core ist blockiert: den Origin des Loaders erlauben oder eine Nonce am Loader-Tag nutzen.                                                                                                |
| `phase: 'trusted-types'`                   | `accessibility-widget` in `trusted-types` ergänzen.                                                                                                                                          |
| Panel ohne Styles, `phase: 'css-load'`     | Das Stylesheet ist blockiert: den Origin des Loaders in `style-src` erlauben oder eine Nonce nutzen.                                                                                         |
| FAB ohne Styles nur in einem alten Browser | Der Critical-CSS-Fallback ist blockiert: Nonce am Loader-Tag oder der `criticalCssHash`.                                                                                                     |
| „Großer Cursor“ zeigt den normalen Zeiger  | `data:` in `img-src` ergänzen.                                                                                                                                                               |
| Panel auf Englisch, `phase: 'locale-load'` | Das Sprachpaket ist blockiert oder fehlt: den Origin des Cores in `connect-src` erlauben; bei Self-Hosting den Ordner `i18n/` neben den Core kopieren (bei fremdem Origin mit CORS-Headern). |
