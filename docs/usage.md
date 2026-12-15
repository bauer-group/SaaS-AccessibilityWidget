# Embedding the widget

<a id="english"></a>

> Two ways to add the widget to a page — CDN (preferred) or npm / self-hosted.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

There are two ways to add the widget to a page. **The CDN is the preferred path.**

## 1. CDN (preferred)

### Quick start — one line

```html
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
  defer
></script>
```

The `v<major>` alias always serves the latest release of that major (automatic patch/minor updates). The lightweight loader detects the language, renders the floating action button (FAB) in the bottom-right corner, and lazy-loads the core + CSS only when the user opens the panel — from the **immutable** `…/<version>/…` directory of its own release, checked against the SRI hashes baked into the loader. A loader still cached from an older release therefore always pairs with its own core.

### Production — pin an immutable version + SRI

For production, **pin an immutable version** and protect it with Subresource Integrity:

```html
<!-- Placeholders: replace 1.x.y with "version" and sha384-… with the loader hash from
     https://widgets.professional-hosting.com/accessibility-widget/v1/integrity.json -->
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/1.x.y/accessibility-widget-loader.min.js"
  integrity="sha384-…"
  crossorigin="anonymous"
  defer
></script>
```

Per-release SRI hashes live next to the bundles at `…/<version>/integrity.json`; the floating [`…/v1/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v1/integrity.json) always names the current version and its hashes. **Important:** only pin SRI against an **immutable** `…/<version>/…` URL — see [versioning.md](./versioning.md).

> The loader fetches the core + CSS from the **same** `…/<version>/…` directory it was loaded from and verifies them against the SRI hashes baked into it at build time, so a pinned loader implies pinned core/CSS — no extra config needed. `coreIntegrity` / `cssIntegrity` (see [configuration.md](./configuration.md)) override the baked hashes.

## 2. npm / self-hosted

For build pipelines with their own asset hosting, or a strict CSP that forbids external scripts:

```bash
pnpm add @bauer-group/accessibility-widget
```

The package ships the prebuilt bundles under `dist/` plus TypeScript types:

| Export                                              | File                                      |
| --------------------------------------------------- | ----------------------------------------- |
| `@bauer-group/accessibility-widget` (and `/loader`) | `dist/accessibility-widget-loader.min.js` |
| `@bauer-group/accessibility-widget/core`            | `dist/accessibility-widget-core.min.js`   |
| `@bauer-group/accessibility-widget/styles`          | `dist/accessibility-widget.min.css`       |

Copy the three bundles of **one build** into **one** statically served folder (e.g. `public/accessibility-widget/`, keep the file names) and load the loader via a script tag — nothing else to configure:

```html
<script src="/accessibility-widget/accessibility-widget-loader.min.js" defer></script>
```

### Self-hosting: where the loader looks for core + CSS

| How the loader runs                                                                      | Default core / CSS location                                     |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `<script src="…/accessibility-widget-loader.min.js">` (any folder)                       | the **same directory** as the loader file                       |
| from the official CDN `…/v<major>/…`                                                     | the immutable `…/<version>/…` directory of the loader's release |
| bundled into your app (`import '@bauer-group/accessibility-widget'`), inlined or renamed | legacy fallback `/accessibility-widget/` on the page's origin   |

- **Core and CSS must sit next to the loader file.** If they live elsewhere, set `corePath` / `cssPath` (they always win over the default):

  ```html
  <script>
    window.AccessibilityWidgetConfig = {
      corePath: '/assets/a11y/accessibility-widget-core.min.js',
      cssPath: '/assets/a11y/accessibility-widget.min.css',
    };
  </script>
  <script src="/static/js/accessibility-widget-loader.min.js" defer></script>
  ```

- **SRI:** the loader pins core + CSS to the hashes of its own build only when it runs from the official CDN, whose `…/<version>/…` directories never change. Self-hosted files keep fixed names that change on every upgrade (and an optimizer may rewrite them), so a cached older loader must still be able to load a newer core — self-hosted default URLs get no baked hash. To pin your own files anyway, set `coreIntegrity` / `cssIntegrity` (from `dist/integrity.txt`) and serve them with CORS headers if they come from another origin.
- **Upgrading:** loaders up to and including 1.5.0 always used `/accessibility-widget/` on the page's origin; newer loaders look next to themselves. If your loader lives in a different directory than core/CSS, set `corePath` / `cssPath` before upgrading.
- If loading fails (network, 404, SRI mismatch), the widget dispatches an `accessibility-widget:error` event and retries on the next click.

> `import '@bauer-group/accessibility-widget'` pulls in the loader IIFE, but in most setups **copying the `dist/` files** into your public folder via a build step is the more robust path: a bundled loader cannot see its own URL and falls back to `/accessibility-widget/` (or your `corePath` / `cssPath`).

See [configuration.md](./configuration.md) for every option.

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Zwei Wege, das Widget in eine Seite einzubinden — CDN (bevorzugt) oder npm / Self-Hosted.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Es gibt zwei Wege, das Widget in eine Seite einzubinden. **Das CDN ist der bevorzugte Weg.**

### 1. CDN (bevorzugt)

#### Quick Start — eine Zeile

```html
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v1/accessibility-widget-loader.min.js"
  defer
></script>
```

Der `v<major>`-Alias liefert stets das neueste Release dieses Majors (automatische Patch/Minor-Updates). Der leichtgewichtige Loader erkennt die Sprache, rendert den Floating Action Button (FAB) unten rechts und lädt Core + CSS erst per Lazy-Load, wenn der User das Panel öffnet — aus dem **unveränderlichen** `…/<version>/…`-Verzeichnis seines eigenen Releases, geprüft gegen die in den Loader eingebackenen SRI-Hashes. Ein noch aus einem älteren Release gecachter Loader passt dadurch immer zu seinem eigenen Core.

#### Produktion — unveränderliche Version pinnen + SRI

Für Produktion eine **unveränderliche Version pinnen** und mit Subresource Integrity schützen:

```html
<!-- Platzhalter: 1.x.y durch "version" und sha384-… durch den Loader-Hash ersetzen aus
     https://widgets.professional-hosting.com/accessibility-widget/v1/integrity.json -->
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/1.x.y/accessibility-widget-loader.min.js"
  integrity="sha384-…"
  crossorigin="anonymous"
  defer
></script>
```

SRI-Hashes je Release liegen neben den Bundles unter `…/<version>/integrity.json`; die gleitende [`…/v1/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v1/integrity.json) nennt stets die aktuelle Version samt Hashes. **Wichtig:** SRI nur gegen eine **unveränderliche** `…/<version>/…`-URL pinnen — siehe [versioning.md](./versioning.md).

> Der Loader holt Core + CSS aus **demselben** `…/<version>/…`-Verzeichnis, aus dem er geladen wurde, und prüft sie gegen die beim Build eingebackenen SRI-Hashes, sodass ein gepinnter Loader gepinntes Core/CSS impliziert — ohne zusätzliche Config. `coreIntegrity` / `cssIntegrity` (siehe [configuration.md](./configuration.md)) überschreiben die eingebackenen Hashes.

### 2. npm / Self-Hosted

Für Build-Pipelines mit eigenem Asset-Hosting oder eine strikte CSP, die externe Scripts verbietet:

```bash
pnpm add @bauer-group/accessibility-widget
```

Das Paket liefert die vorgebauten Bundles unter `dist/` plus TypeScript-Typen:

| Export                                              | Datei                                     |
| --------------------------------------------------- | ----------------------------------------- |
| `@bauer-group/accessibility-widget` (und `/loader`) | `dist/accessibility-widget-loader.min.js` |
| `@bauer-group/accessibility-widget/core`            | `dist/accessibility-widget-core.min.js`   |
| `@bauer-group/accessibility-widget/styles`          | `dist/accessibility-widget.min.css`       |

Kopiere die drei Bundles **eines Builds** in **einen** statisch ausgelieferten Ordner (z. B. `public/accessibility-widget/`, Dateinamen beibehalten) und lade den Loader per Script-Tag — sonst ist nichts zu konfigurieren:

```html
<script src="/accessibility-widget/accessibility-widget-loader.min.js" defer></script>
```

#### Self-Hosting: wo der Loader Core + CSS sucht

| Wie der Loader läuft                                                                         | Standard-Ort für Core / CSS                                       |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `<script src="…/accessibility-widget-loader.min.js">` (beliebiger Ordner)                    | **dasselbe Verzeichnis** wie die Loader-Datei                     |
| vom offiziellen CDN `…/v<major>/…`                                                           | das unveränderliche `…/<version>/…`-Verzeichnis seines Releases   |
| in deine App gebündelt (`import '@bauer-group/accessibility-widget'`), inline oder umbenannt | Legacy-Fallback `/accessibility-widget/` auf dem Origin der Seite |

- **Core und CSS müssen neben der Loader-Datei liegen.** Liegen sie woanders, `corePath` / `cssPath` setzen (die gewinnen immer gegen den Standard):

  ```html
  <script>
    window.AccessibilityWidgetConfig = {
      corePath: '/assets/a11y/accessibility-widget-core.min.js',
      cssPath: '/assets/a11y/accessibility-widget.min.css',
    };
  </script>
  <script src="/static/js/accessibility-widget-loader.min.js" defer></script>
  ```

- **SRI:** Der Loader pinnt Core + CSS nur dann auf die Hashes seines eigenen Builds, wenn er vom offiziellen CDN läuft, dessen `…/<version>/…`-Verzeichnisse sich nie ändern. Self-gehostete Dateien behalten feste Namen, die sich mit jedem Upgrade ändern (und ein Optimizer kann sie umschreiben) — ein gecachter älterer Loader muss also einen neueren Core laden können, daher bekommen self-gehostete Standard-URLs keinen eingebackenen Hash. Wer die eigenen Dateien trotzdem pinnen will, setzt `coreIntegrity` / `cssIntegrity` (aus `dist/integrity.txt`) und liefert sie bei fremdem Origin mit CORS-Headern aus.
- **Upgrade:** Loader bis einschließlich 1.5.0 nutzten immer `/accessibility-widget/` auf dem Origin der Seite; neuere Loader suchen neben sich selbst. Liegt dein Loader in einem anderen Verzeichnis als Core/CSS, vor dem Upgrade `corePath` / `cssPath` setzen.
- Schlägt das Laden fehl (Netzwerk, 404, SRI-Mismatch), dispatcht das Widget ein `accessibility-widget:error`-Event und versucht es beim nächsten Klick erneut.

> `import '@bauer-group/accessibility-widget'` zieht den Loader-IIFE herein, aber in den meisten Setups ist das **Kopieren der `dist/`-Dateien** in deinen Public-Ordner per Build-Schritt der robustere Weg: Ein gebündelter Loader kennt seine eigene URL nicht und fällt auf `/accessibility-widget/` (bzw. deine `corePath` / `cssPath`) zurück.

Siehe [configuration.md](./configuration.md) für jede Option.
