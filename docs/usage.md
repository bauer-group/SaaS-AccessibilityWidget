# Embedding the widget

<a id="english"></a>

> Two ways to add the widget to a page — CDN (preferred) or npm / self-hosted — and the optional prepaint script for settings before first paint.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

There are two ways to add the widget to a page. **The CDN is the preferred path.**

## 1. CDN (preferred)

### Quick start — one line

```html
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
  defer
></script>
```

The `v<major>` alias always serves the latest release of that major (automatic patch/minor updates). The lightweight loader detects the language, renders the floating action button (FAB) in the bottom-right corner, and lazy-loads the core, which carries the panel's CSS, only when the user opens the panel — from the **immutable** `…/<version>/…` directory of its own release, checked against the SRI hash baked into the loader. A loader still cached from an older release therefore always pairs with its own core.

`v2` is the current major. `…/v1/…` keeps serving the last 1.x release and never switches to 2.x by itself; move to `v2` with the [migration guide](./migration.md#upgrading-from-1x-to-20). Pinning an immutable `…/<x.y.z>/…` path (below) is the stable way: its bytes never change.

Button, panel and reading aids live in a shadow root, under one element `<accessibility-widget-root>` at the end of `<body>` (since 2.0): the CSS of your page does not change them, and theirs does not leak into your page. Style the widget through the config fields in [theming.md](./theming.md#public-theming-api).

### Production — pin an immutable version + SRI

For production, **pin an immutable version** and protect it with Subresource Integrity:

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

Per-release SRI hashes live next to the bundles at `…/<version>/integrity.json`; the floating [`…/v2/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json) always names the current version and its hashes. **Important:** only pin SRI against an **immutable** `…/<version>/…` URL — see [versioning.md](./versioning.md).

> The loader fetches the core from the **same** `…/<version>/…` directory it was loaded from and verifies it against the SRI hash baked into it at build time, so a pinned loader implies a pinned core, and with it the widget CSS the core carries — no extra config needed. `coreIntegrity` (see [configuration.md](./configuration.md)) overrides the baked hash.

## 2. npm / self-hosted

For build pipelines with their own asset hosting, or a strict CSP that forbids external scripts:

```bash
pnpm add @bauer-group/accessibility-widget@^2
```

`^2` follows the current major, 2.x; 1.x stays on npm at its last release. The package ships the prebuilt bundles under `dist/` plus TypeScript types:

| Export                                               | File                                                                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `@bauer-group/accessibility-widget` (and `/loader`)  | `dist/accessibility-widget-loader.min.js`                                                                                    |
| `@bauer-group/accessibility-widget/core`             | `dist/accessibility-widget-core.min.js`                                                                                      |
| `@bauer-group/accessibility-widget/prepaint`         | `dist/accessibility-widget-prepaint.min.js` (optional, [section 3](#3-settings-before-first-paint-optional-prepaint-script)) |
| `@bauer-group/accessibility-widget/esm`              | `dist/esm.js`: `init()` for bundled apps ([below](#bundlers-init-from-esm))                                                  |
| `@bauer-group/accessibility-widget/i18n/<code>.json` | `dist/i18n/<code>.json`, the locale packs                                                                                    |
| `@bauer-group/accessibility-widget/integrity.json`   | `dist/integrity.json`: version and SRI digests                                                                               |
| `@bauer-group/accessibility-widget/package.json`     | `package.json`                                                                                                               |

Copy the `dist/` directory of **one build** — the bundles and the `i18n/` folder of locale packs — into **one** statically served folder (e.g. `public/accessibility-widget/`, keep the file names and the `i18n/` subfolder) and load the loader via a script tag — nothing else to configure. What the page needs is the loader, the core, the `i18n/` folder and, if you use it, the prepaint script; since 2.0 there is no stylesheet, as the core carries the widget CSS:

```html
<script src="/accessibility-widget/accessibility-widget-loader.min.js" defer></script>
```

### Self-hosting: where the loader looks for the core

| How the loader runs                                                                      | Default core location                                           |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `<script src="…/accessibility-widget-loader.min.js">` (any folder)                       | the **same directory** as the loader file                       |
| from the official CDN `…/v<major>/…`                                                     | the immutable `…/<version>/…` directory of the loader's release |
| bundled into your app (`import '@bauer-group/accessibility-widget'`), inlined or renamed | legacy fallback `/accessibility-widget/` on the page's origin   |

- **The core must sit next to the loader file.** If it lives elsewhere, set `corePath` (it always wins over the default):

  ```html
  <script>
    window.AccessibilityWidgetConfig = {
      corePath: '/assets/a11y/accessibility-widget-core.min.js',
    };
  </script>
  <script src="/static/js/accessibility-widget-loader.min.js" defer></script>
  ```

- **`cssPath` and `cssIntegrity` are ignored since 2.0:** the widget CSS is part of the core, so no stylesheet loads. Remove them from your config (with `debug: true` the core warns while they are set), and drop `accessibility-widget.min.css` from your copy step and from any `<link>` you added.
- **SRI:** the loader pins the core to the hash of its own build only when it runs from the official CDN, whose `…/<version>/…` directories never change. Self-hosted files keep fixed names that change on every upgrade (and an optimizer may rewrite them), so a cached older loader must still be able to load a newer core — self-hosted default URLs get no baked hash. To pin your own core anyway, set `coreIntegrity` (from `dist/integrity.txt`) and serve it with CORS headers if it comes from another origin.
- **Upgrading:** loaders up to and including 1.5.0 always used `/accessibility-widget/` on the page's origin; newer loaders look next to themselves. If your loader lives in a different directory than the core, set `corePath` before upgrading. Replace loader and core together: a 1.x loader still cached next to a 2.x core shows its button and the panel, but requests the stylesheet of 1.x, which a 2.x build no longer has.
- If loading fails (network, 404, SRI mismatch), the widget dispatches an `accessibility-widget:error` event and retries on the next click.
- **Locale packs (since 1.7):** the core embeds German and English. The other 37 panel languages are JSON files, `i18n/<code>.json`, that the core fetches next to its own URL (a core bundled into your app: next to `corePath`) when the panel shows that language, and checks against the SRI digests baked into the core. A missing, blocked (CSP `connect-src`, see [csp.md](./csp.md); CORS from another origin) or mismatching pack leaves the panel in English for that page view and dispatches `accessibility-widget:error` with `phase: 'locale-load'`. The core and its packs must come from the same build: after an upgrade, a browser that still has the old core cached under the same name fetches the new packs, which do not match, and shows English until the core is revalidated. Let the browser revalidate both (e.g. `Cache-Control: no-cache` with an `ETag`), or serve each release from its own directory.

> `import '@bauer-group/accessibility-widget'` pulls in the loader IIFE, but in most setups **copying the `dist/` files** into your public folder via a build step is the more robust path: a bundled loader cannot see its own URL and falls back to `/accessibility-widget/` (or your `corePath`). In a bundled app, `init()` from `/esm` (below) adds the loader tag instead.

### Bundlers: `init()` from `/esm`

Since 1.7, the ESM entry adds the loader tag for apps built with a bundler, with no copy step and no inline script:

```js
import { init } from '@bauer-group/accessibility-widget/esm';

init({ locale: 'de', statementUrl: '/accessibility' });
```

- `init(config?, options?)` merges `config` into `window.AccessibilityWidgetConfig` (keys the page set stay unless `config` sets them) and adds the loader `<script>` once, marked `data-aw-loader`. It returns a promise of `window.AccessibilityWidget`; a failed load rejects it, and the next call tries again. Called while the widget runs, it calls `mount()` instead, which brings the widget back after `destroy()`.
- **Default URL:** the loader of the installed package version from the CDN's immutable `…/<version>/…` directory, pinned with that loader's SRI digest; the loader then takes the core and the locale packs from the same directory, pinned too. To self-host, pass `{ src: '/accessibility-widget/accessibility-widget-loader.min.js' }` (copy `dist/` as above) and, to pin it, `integrity` from `dist/integrity.json`.
- **CSP:** pass the page's nonce as `{ nonce }`; the loader passes it on to the core ([csp.md](./csp.md)). On a page that enforces Trusted Types, `init()` assigns the loader URL as a string, so the page's default policy must accept it.
- **Server-side rendering:** importing the module reads neither `window` nor `document`, and `init()` on the server does nothing (it resolves `undefined`). Call it on the client, e.g. in `useEffect` or `onMounted`.
- The module bundles none of the widget and adds about 1 KB gzip to your bundle. Its types also declare `window.AccessibilityWidget` and the widget's events.

See [configuration.md](./configuration.md) for every option.

## 3. Settings before first paint (optional prepaint script)

The loader tags above are deferred: the loader runs once the browser has parsed the page. A returning visitor with saved settings — larger text, a contrast mode, a readable font — can therefore see the page without them for a moment, on a slow connection or a long page, until the loader applies them.

The optional prepaint script closes that gap. Loaded **synchronously in `<head>`**, it applies the stored settings before the browser paints the page. The loader of the same release sees that it ran and adds only the button and its styles.

| Embed                                             | The visitor's stored settings apply                            | Cost                                                                 |
| ------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| Loader with `defer` (default)                     | once the page is parsed; the page can paint without them first | nothing that blocks rendering                                        |
| Prepaint script in `<head>` + loader with `defer` | before first paint                                             | one render-blocking script, prepaint ~2.7 KB gzip, for every visitor |

**The trade-off:** a script without `defer` or `async` in `<head>` blocks rendering until it has loaded and run — for every visitor, also for those who never changed a setting. The prepaint script holds only what first paint needs (the host rules of the critical CSS and the checks of the stored state); it adds no element and loads nothing else. Its versioned URL is cached for a year (`max-age=31536000, immutable`), so repeat views take it from the browser cache. Add it when returning visitors with settings matter more to you than one blocking request; without it, nothing else changes.

```html
<head>
  <!-- your AccessibilityWidgetConfig, if any, comes first -->
  <script src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-prepaint.min.js"></script>
</head>
<body>
  …
  <script
    src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
    defer
  ></script>
</body>
```

Production — both tags pinned to one immutable version with SRI:

```html
<!-- Placeholders: replace 2.x.y with "version" and each sha384-… with the hash of that file from
     https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json -->
<head>
  <script
    src="https://widgets.professional-hosting.com/accessibility-widget/2.x.y/accessibility-widget-prepaint.min.js"
    integrity="sha384-…"
    crossorigin="anonymous"
  ></script>
</head>
<body>
  …
  <script
    src="https://widgets.professional-hosting.com/accessibility-widget/2.x.y/accessibility-widget-loader.min.js"
    integrity="sha384-…"
    crossorigin="anonymous"
    defer
  ></script>
</body>
```

- **Both tags from one release.** The loader leaves the work to a prepaint script of its own version only. With another version (e.g. right after the `v2/` alias switched releases) it applies the settings again itself: still correct, only without the saving.
- **Config first.** The prepaint script reads `storageKey`, `initialFeatures` and `textSizeMode` from `window.AccessibilityWidgetConfig`; set it before the prepaint tag.
- **With `textSizeMode: 'rem'`,** put the prepaint tag after the stylesheets that set the page's root font size (such as `html { font-size: 62.5% }`). The script reads that size when it runs; before those stylesheets it reads the browser's default, and enlarged text shows too large until the loader reads the size again once the page is parsed.
- **Self-hosted:** copy `accessibility-widget-prepaint.min.js` (package export `@bauer-group/accessibility-widget/prepaint`) next to the loader and load it the same way.
- **CSP:** the tag needs `script-src` like the loader — the CDN origin or `'self'`, or a nonce on the tag. It needs no `style-src` and no Trusted Types policy: its CSS is a constructed stylesheet, and it adds no element (see [csp.md](./csp.md)).
- **Browsers without constructable stylesheets** (Safari before 16.4, Firefox before 101, Chromium before 99): the script does nothing, and the loader applies the settings as without it.
- A loader tag **without** `defer` in `<head>` applies the settings before first paint as well, but then the whole loader (~8.5 KB gzip) blocks rendering; the prepaint script is the smaller blocking part.

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Zwei Wege, das Widget in eine Seite einzubinden — CDN (bevorzugt) oder npm / Self-Hosted — und das optionale Prepaint-Skript für Einstellungen vor dem ersten Paint.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Es gibt zwei Wege, das Widget in eine Seite einzubinden. **Das CDN ist der bevorzugte Weg.**

### 1. CDN (bevorzugt)

#### Quick Start — eine Zeile

```html
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
  defer
></script>
```

Der `v<major>`-Alias liefert stets das neueste Release dieses Majors (automatische Patch/Minor-Updates). Der leichtgewichtige Loader erkennt die Sprache, rendert den Floating Action Button (FAB) unten rechts und lädt den Core, der das CSS des Panels mitbringt, erst per Lazy-Load, wenn der User das Panel öffnet — aus dem **unveränderlichen** `…/<version>/…`-Verzeichnis seines eigenen Releases, geprüft gegen den in den Loader eingebackenen SRI-Hash. Ein noch aus einem älteren Release gecachter Loader passt dadurch immer zu seinem eigenen Core.

`v2` ist das aktuelle Major. `…/v1/…` liefert weiter das letzte Release von 1.x und wechselt nie von selbst auf 2.x; wechsle mit dem [Migrationsleitfaden](./migration.md#update-von-1x-auf-20) auf `v2`. Ein unveränderlicher `…/<x.y.z>/…`-Pfad (unten) ist der stabile Weg: Seine Bytes ändern sich nie.

Button, Panel und Lesehilfen liegen in einem Shadow Root, unter einem Element `<accessibility-widget-root>` am Ende von `<body>` (seit 2.0): Das CSS deiner Seite verändert sie nicht, und ihres wirkt nicht in deine Seite hinein. Gestalte das Widget über die Config-Felder in [theming.md](./theming.md#öffentliche-theming-api).

#### Produktion — unveränderliche Version pinnen + SRI

Für Produktion eine **unveränderliche Version pinnen** und mit Subresource Integrity schützen:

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

SRI-Hashes je Release liegen neben den Bundles unter `…/<version>/integrity.json`; die gleitende [`…/v2/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json) nennt stets die aktuelle Version samt Hashes. **Wichtig:** SRI nur gegen eine **unveränderliche** `…/<version>/…`-URL pinnen — siehe [versioning.md](./versioning.md).

> Der Loader holt den Core aus **demselben** `…/<version>/…`-Verzeichnis, aus dem er geladen wurde, und prüft ihn gegen den beim Build eingebackenen SRI-Hash, sodass ein gepinnter Loader einen gepinnten Core impliziert und mit ihm das Widget-CSS, das der Core mitbringt — ohne zusätzliche Config. `coreIntegrity` (siehe [configuration.md](./configuration.md)) überschreibt den eingebackenen Hash.

### 2. npm / Self-Hosted

Für Build-Pipelines mit eigenem Asset-Hosting oder eine strikte CSP, die externe Scripts verbietet:

```bash
pnpm add @bauer-group/accessibility-widget@^2
```

`^2` folgt dem aktuellen Major, 2.x; 1.x bleibt auf npm bei seinem letzten Release. Das Paket liefert die vorgebauten Bundles unter `dist/` plus TypeScript-Typen:

| Export                                               | Datei                                                                                                                                   |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `@bauer-group/accessibility-widget` (und `/loader`)  | `dist/accessibility-widget-loader.min.js`                                                                                               |
| `@bauer-group/accessibility-widget/core`             | `dist/accessibility-widget-core.min.js`                                                                                                 |
| `@bauer-group/accessibility-widget/prepaint`         | `dist/accessibility-widget-prepaint.min.js` (optional, [Abschnitt 3](#3-einstellungen-vor-dem-ersten-paint-optionales-prepaint-skript)) |
| `@bauer-group/accessibility-widget/esm`              | `dist/esm.js`: `init()` für gebündelte Apps ([unten](#bundler-init-aus-esm))                                                            |
| `@bauer-group/accessibility-widget/i18n/<code>.json` | `dist/i18n/<code>.json`, die Sprachpakete                                                                                               |
| `@bauer-group/accessibility-widget/integrity.json`   | `dist/integrity.json`: Version und SRI-Digests                                                                                          |
| `@bauer-group/accessibility-widget/package.json`     | `package.json`                                                                                                                          |

Kopiere das `dist/`-Verzeichnis **eines Builds** — die Bundles und den Ordner `i18n/` mit den Sprachpaketen — in **einen** statisch ausgelieferten Ordner (z. B. `public/accessibility-widget/`, Dateinamen und den Unterordner `i18n/` beibehalten) und lade den Loader per Script-Tag — sonst ist nichts zu konfigurieren. Die Seite braucht den Loader, den Core, den Ordner `i18n/` und, wenn du es nutzt, das Prepaint-Skript; ein Stylesheet gibt es seit 2.0 nicht mehr, der Core bringt das Widget-CSS mit:

```html
<script src="/accessibility-widget/accessibility-widget-loader.min.js" defer></script>
```

#### Self-Hosting: wo der Loader den Core sucht

| Wie der Loader läuft                                                                         | Standard-Ort für den Core                                         |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `<script src="…/accessibility-widget-loader.min.js">` (beliebiger Ordner)                    | **dasselbe Verzeichnis** wie die Loader-Datei                     |
| vom offiziellen CDN `…/v<major>/…`                                                           | das unveränderliche `…/<version>/…`-Verzeichnis seines Releases   |
| in deine App gebündelt (`import '@bauer-group/accessibility-widget'`), inline oder umbenannt | Legacy-Fallback `/accessibility-widget/` auf dem Origin der Seite |

- **Der Core muss neben der Loader-Datei liegen.** Liegt er woanders, `corePath` setzen (gewinnt immer gegen den Standard):

  ```html
  <script>
    window.AccessibilityWidgetConfig = {
      corePath: '/assets/a11y/accessibility-widget-core.min.js',
    };
  </script>
  <script src="/static/js/accessibility-widget-loader.min.js" defer></script>
  ```

- **`cssPath` und `cssIntegrity` werden seit 2.0 ignoriert:** Das Widget-CSS ist Teil des Cores, es lädt also kein Stylesheet. Entferne sie aus deiner Config (mit `debug: true` warnt der Core, solange sie gesetzt sind), und nimm `accessibility-widget.min.css` aus deinem Kopierschritt und aus jedem `<link>`, den du ergänzt hast.
- **SRI:** Der Loader pinnt den Core nur dann auf den Hash seines eigenen Builds, wenn er vom offiziellen CDN läuft, dessen `…/<version>/…`-Verzeichnisse sich nie ändern. Self-gehostete Dateien behalten feste Namen, die sich mit jedem Upgrade ändern (und ein Optimizer kann sie umschreiben) — ein gecachter älterer Loader muss also einen neueren Core laden können, daher bekommen self-gehostete Standard-URLs keinen eingebackenen Hash. Wer den eigenen Core trotzdem pinnen will, setzt `coreIntegrity` (aus `dist/integrity.txt`) und liefert ihn bei fremdem Origin mit CORS-Headern aus.
- **Upgrade:** Loader bis einschließlich 1.5.0 nutzten immer `/accessibility-widget/` auf dem Origin der Seite; neuere Loader suchen neben sich selbst. Liegt dein Loader in einem anderen Verzeichnis als der Core, vor dem Upgrade `corePath` setzen. Loader und Core gemeinsam ersetzen: Ein noch gecachter Loader aus 1.x neben einem Core aus 2.x zeigt seinen Button und das Panel, fordert aber das Stylesheet von 1.x an, das ein Build aus 2.x nicht mehr hat.
- Schlägt das Laden fehl (Netzwerk, 404, SRI-Mismatch), dispatcht das Widget ein `accessibility-widget:error`-Event und versucht es beim nächsten Klick erneut.
- **Sprachpakete (seit 1.7):** Der Core enthält Deutsch und Englisch. Die übrigen 37 Panel-Sprachen sind JSON-Dateien, `i18n/<code>.json`, die der Core neben seiner eigenen URL lädt (ein in deine App gebündelter Core: neben `corePath`), sobald das Panel diese Sprache zeigt, und gegen die in den Core eingebackenen SRI-Digests prüft. Ein fehlendes, blockiertes (CSP `connect-src`, siehe [csp.md](./csp.md#-deutsch); CORS bei fremdem Origin) oder abweichendes Paket lässt das Panel für diesen Seitenaufruf englisch und dispatcht `accessibility-widget:error` mit `phase: 'locale-load'`. Core und Pakete müssen aus demselben Build stammen: Hat ein Browser nach einem Upgrade noch den alten Core unter demselben Namen im Cache, lädt er die neuen Pakete, die nicht passen, und zeigt Englisch, bis der Core neu validiert ist. Lass den Browser beide neu validieren (z. B. `Cache-Control: no-cache` mit `ETag`) oder liefere jedes Release aus einem eigenen Verzeichnis aus.

> `import '@bauer-group/accessibility-widget'` zieht den Loader-IIFE herein, aber in den meisten Setups ist das **Kopieren der `dist/`-Dateien** in deinen Public-Ordner per Build-Schritt der robustere Weg: Ein gebündelter Loader kennt seine eigene URL nicht und fällt auf `/accessibility-widget/` (bzw. deinen `corePath`) zurück. In einer gebündelten App fügt stattdessen `init()` aus `/esm` (unten) den Loader-Tag ein.

#### Bundler: `init()` aus `/esm`

Seit 1.7 fügt der ESM-Einstieg den Loader-Tag für Apps ein, die ein Bundler baut, ohne Kopierschritt und ohne Inline-Skript:

```js
import { init } from '@bauer-group/accessibility-widget/esm';

init({ locale: 'de', statementUrl: '/barrierefreiheit' });
```

- `init(config?, options?)` übernimmt `config` in `window.AccessibilityWidgetConfig` (Schlüssel, die die Seite gesetzt hat, bleiben, außer `config` setzt sie) und fügt den Loader-`<script>` einmal ein, markiert mit `data-aw-loader`. Es liefert ein Promise auf `window.AccessibilityWidget`; schlägt das Laden fehl, wird es abgelehnt, und der nächste Aufruf versucht es erneut. Läuft das Widget schon, ruft `init()` stattdessen `mount()` auf, das das Widget nach `destroy()` zurückbringt.
- **Standard-URL:** der Loader der installierten Paketversion aus dem unveränderlichen `…/<version>/…`-Verzeichnis des CDN, gepinnt mit dem SRI-Digest dieses Loaders; der Loader holt Core und Sprachpakete aus demselben Verzeichnis, ebenfalls gepinnt. Zum Self-Hosting `{ src: '/accessibility-widget/accessibility-widget-loader.min.js' }` übergeben (`dist/` wie oben kopieren) und, zum Pinnen, `integrity` aus `dist/integrity.json`.
- **CSP:** die Nonce der Seite als `{ nonce }` übergeben; der Loader reicht sie an den Core weiter ([csp.md](./csp.md#-deutsch)). Auf einer Seite, die Trusted Types erzwingt, weist `init()` die Loader-URL als String zu; die Default-Policy der Seite muss sie also akzeptieren.
- **Server-Side Rendering:** Der Import liest weder `window` noch `document`, und `init()` tut auf dem Server nichts (es liefert `undefined`). Auf dem Client aufrufen, etwa in `useEffect` oder `onMounted`.
- Das Modul bündelt nichts vom Widget und fügt deinem Bundle etwa 1 KB gzip hinzu. Seine Typen deklarieren auch `window.AccessibilityWidget` und die Events des Widgets.

Siehe [configuration.md](./configuration.md) für jede Option.

### 3. Einstellungen vor dem ersten Paint (optionales Prepaint-Skript)

Die Loader-Tags oben sind deferred: Der Loader läuft, sobald der Browser die Seite geparst hat. Wiederkehrende Besucher:innen mit gespeicherten Einstellungen — größere Schrift, ein Kontrastmodus, eine gut lesbare Schrift — sehen die Seite daher bei langsamer Verbindung oder langer Seite kurz ohne sie, bis der Loader sie anwendet.

Das optionale Prepaint-Skript schließt diese Lücke. **Synchron im `<head>`** geladen, wendet es die gespeicherten Einstellungen an, bevor der Browser die Seite zeichnet. Der Loader desselben Releases erkennt, dass es gelaufen ist, und fügt nur noch den Button und dessen Stile hinzu.

| Einbindung                                       | Die gespeicherten Einstellungen greifen                                        | Kosten                                                                                |
| ------------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Loader mit `defer` (Standard)                    | sobald die Seite geparst ist; die Seite kann vorher ohne sie gezeichnet werden | nichts, was das Rendern blockiert                                                     |
| Prepaint-Skript im `<head>` + Loader mit `defer` | vor dem ersten Paint                                                           | ein Script, das das Rendern blockiert, Prepaint ~2,4 KB gzip, für alle Besucher:innen |

**Die Abwägung:** Ein Script ohne `defer` oder `async` im `<head>` blockiert das Rendern, bis es geladen ist und gelaufen ist — für alle Besucher:innen, auch für die, die nie etwas eingestellt haben. Das Prepaint-Skript enthält nur, was der erste Paint braucht (die Host-Regeln des kritischen CSS und die Prüfung des gespeicherten States); es fügt kein Element ein und lädt nichts weiter. Seine versionierte URL wird ein Jahr gecacht (`max-age=31536000, immutable`), weitere Aufrufe holen es also aus dem Browser-Cache. Binde es ein, wenn dir wiederkehrende Besucher:innen mit Einstellungen wichtiger sind als ein blockierender Request; ohne es ändert sich sonst nichts.

```html
<head>
  <!-- deine AccessibilityWidgetConfig, falls vorhanden, kommt zuerst -->
  <script src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-prepaint.min.js"></script>
</head>
<body>
  …
  <script
    src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
    defer
  ></script>
</body>
```

Produktion — beide Tags auf eine unveränderliche Version gepinnt, mit SRI:

```html
<!-- Platzhalter: 2.x.y durch "version" und jedes sha384-… durch den Hash der jeweiligen Datei ersetzen aus
     https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json -->
<head>
  <script
    src="https://widgets.professional-hosting.com/accessibility-widget/2.x.y/accessibility-widget-prepaint.min.js"
    integrity="sha384-…"
    crossorigin="anonymous"
  ></script>
</head>
<body>
  …
  <script
    src="https://widgets.professional-hosting.com/accessibility-widget/2.x.y/accessibility-widget-loader.min.js"
    integrity="sha384-…"
    crossorigin="anonymous"
    defer
  ></script>
</body>
```

- **Beide Tags aus einem Release.** Der Loader überlässt die Arbeit nur einem Prepaint-Skript seiner eigenen Version. Bei einer anderen Version (z. B. direkt nachdem der `v2/`-Alias das Release gewechselt hat) wendet er die Einstellungen selbst noch einmal an: weiterhin korrekt, nur ohne die Ersparnis.
- **Config zuerst.** Das Prepaint-Skript liest `storageKey`, `initialFeatures` und `textSizeMode` aus `window.AccessibilityWidgetConfig`; setze sie vor dem Prepaint-Tag.
- **Mit `textSizeMode: 'rem'`** das Prepaint-Tag hinter die Stylesheets setzen, die die Root-Schriftgröße der Seite festlegen (etwa `html { font-size: 62.5% }`). Das Skript liest diese Größe, wenn es läuft; vor diesen Stylesheets liest es die Voreinstellung des Browsers, und vergrößerter Text erscheint zu groß, bis der Loader die Größe nach dem Parsen der Seite erneut liest.
- **Self-Hosted:** `accessibility-widget-prepaint.min.js` (Paket-Export `@bauer-group/accessibility-widget/prepaint`) neben den Loader kopieren und genauso laden.
- **CSP:** Das Tag braucht `script-src` wie der Loader — den CDN-Origin oder `'self'`, oder eine Nonce am Tag. Es braucht kein `style-src` und keine Trusted-Types-Policy: Sein CSS ist ein konstruiertes Stylesheet, und es fügt kein Element ein (siehe [csp.md](./csp.md#-deutsch)).
- **Browser ohne konstruierbare Stylesheets** (Safari vor 16.4, Firefox vor 101, Chromium vor 99): Das Skript tut nichts, und der Loader wendet die Einstellungen an wie ohne es.
- Ein Loader-Tag **ohne** `defer` im `<head>` wendet die Einstellungen ebenfalls vor dem ersten Paint an, dann blockiert aber der ganze Loader (~8,4 KB gzip) das Rendern; das Prepaint-Skript ist der kleinere blockierende Teil.
