# @bauer-group/accessibility-widget-demo

<a id="english"></a>

> Interactive landing page, playground, configuration, API and events reference and scanner target for the BAUER GROUP Accessibility Widget.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

Interactive landing page, playground, configuration, API and events reference and scanner test target for the BAUER GROUP Accessibility Widget. Every page runs the widget built from this repo and can be switched between English and German.

## What the demo shows

| Page                                            | Purpose                                                                                                                                                     |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html` (Home)                             | Hero with the one-line embed and bundle sizes, features, install (CDN, npm, integrations repo, migration guide), compliance cards, FAQ                      |
| `playground.html`                               | 5 profile quick actions via `applyProfile()`, widget language select with all 39 locales (`setLocale()`, Auto reloads), reset, sample content and animation |
| `configuration.html`                            | Every `AccessibilityWidgetConfig` option as a control, starting from the running config: live snippet, panel preview, "Apply & reload"                      |
| `api.html`                                      | Runtime-API explorer for the 11 methods and the `version` property of `window.AccessibilityWidget` (`on()` on the Events page), reference table, live state |
| `events.html`                                   | Live log of the 7 events (`stateChange`, `open`, `close`, `profileApplied`, `localeChanged`, `reset`, `error`) and their reference                          |
| `barrierefreiheit.html`, `impressum.html`       | Accessibility statement (BFSG Annex 3) and legal notice                                                                                                     |
| `leichte-sprache.html`, `gebaerdensprache.html` | Targets of `easyLanguageUrl` and `signLanguageUrl` in the demo; the sign language page has no video                                                         |
| `/test/scanner-target.html`                     | Scanner test target (noindex, not linked) with **deliberate** WCAG violations for axe/pa11y/Lighthouse                                                      |

## Dev workflow

### Quick start (from the repo root)

```bash
pnpm demo:dev
```

Builds the widget once, then starts **both** watch processes in parallel:

1. `@bauer-group/accessibility-widget` — esbuild watch, rebuilds on every widget source change
2. `@bauer-group/accessibility-widget-demo` — Vite dev server on `http://localhost:5173`

Changes to the widget land in the demo immediately after a browser reload — the Vite middleware serves `/accessibility-widget/*` directly from `packages/widget/dist/` (see [`vite.config.ts`](./vite.config.ts)).

### Demo only

```bash
pnpm --filter @bauer-group/accessibility-widget-demo dev
```

The `predev` hook builds the widget once if needed, then starts Vite. No watch on the widget — for pure demo UI work.

### Two terminals (widget watch manually)

```bash
# Terminal 1
pnpm --filter @bauer-group/accessibility-widget dev

# Terminal 2
pnpm --filter @bauer-group/accessibility-widget-demo dev
```

## Build

```bash
pnpm demo:build       # prebuild (widget + copy) → typecheck → vite build
pnpm demo:preview     # serves dist/ on :4173 (strictPort)
pnpm e2e:demo         # axe over every built page except /test/, both languages and colour schemes
```

## Scanner test target

The page [`test/scanner-target.html`](./test/scanner-target.html) (`/test/scanner-target.html` on the site) **intentionally** contains four WCAG violations as stable test cases. It carries `<meta name="robots" content="noindex,nofollow">` and no page links to it, so the barriers stay out of the product pages and out of search engines:

- `<img>` without `alt` attribute
- Link text "click here" (not contextual; "hier klicken" on the German page)
- Button with contrast < 4.5:1
- `<input>` without label

Run against the built preview:

```bash
pnpm demo:build && pnpm demo:preview &
npx @axe-core/cli http://localhost:4173/test/scanner-target.html
```

## Structure

```text
apps/demo/
├── index.html                         Landing page (hero, features, install, compliance, FAQ)
├── playground.html                    Profiles, widget language, reset, sample content
├── configuration.html                 Interactive config reference
├── api.html                           Runtime-API explorer + reference
├── events.html                        Live event log + reference
├── barrierefreiheit.html              Accessibility statement (BFSG Annex 3)
├── impressum.html                     Legal notice
├── leichte-sprache.html              Easy-read page (target of easyLanguageUrl)
├── gebaerdensprache.html              Sign language page, no video (target of signLanguageUrl)
├── test/
│   └── scanner-target.html            Scanner test target (noindex, not linked)
├── src/
│   ├── main.ts                        Entry of the demo pages (actions, profiles, language, API explorer, event log, copy)
│   ├── chrome.ts                      Shared topbar + footer, rendered on every page
│   ├── config-playground.ts           Configuration page: form, snippet, preview, "Apply & reload"
│   ├── legal.ts                       Entry of the legal pages and the scanner target
│   ├── i18n/                          Page language DE/EN (en.ts is the canonical dictionary)
│   └── styles.css                     Design system with CSS variables, light/dark, clamp()
├── public/
│   ├── accessibility-widget-assets/   Demo sample image
│   └── accessibility-widget/          Filled by prebuild (gitignored)
├── scripts/
│   ├── copy-widget.ts                 Copies widget/dist → public/ for the production build
│   ├── e2e-a11y.ts                    axe over every built page except /test/ (CI)
│   └── ensure-widget-built.ts         Idempotent predev guard
├── vite.config.ts                     Dev middleware + build config
├── tsconfig.json                      TS config (strict, node + vite/client)
└── package.json
```

## License

AGPL-3.0-only or commercial · © 2026 BAUER GROUP — see [LICENSE](../../LICENSE) / [LICENSING.md](../../LICENSING.md)

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Interaktive Landing-Page, Playground, Referenz für Konfiguration, API und Events sowie Scanner-Testziel für das BAUER GROUP Accessibility Widget.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Interaktive Landing-Page, Playground, Referenz für Konfiguration, API und Events sowie Scanner-Testziel für das BAUER GROUP Accessibility Widget. Jede Seite läuft mit dem Widget aus diesem Repo und lässt sich zwischen Deutsch und Englisch umschalten.

### Was die Demo zeigt

| Seite                                           | Zweck                                                                                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html` (Startseite)                       | Hero mit der Ein-Zeilen-Einbindung und den Bundle-Größen, Features, Integration (CDN, npm, Integrations-Repo, Migrationsleitfaden), Compliance-Karten, FAQ                |
| `playground.html`                               | 5 Profil-Quick-Actions via `applyProfile()`, Auswahl der Widget-Sprache mit allen 39 Locales (`setLocale()`, „Auto“ lädt neu), Zurücksetzen, Beispielinhalt und Animation |
| `configuration.html`                            | Jede `AccessibilityWidgetConfig`-Option als Steuerelement, ausgehend von der laufenden Konfiguration: Live-Snippet, Panel-Vorschau, „Anwenden & neu laden“                |
| `api.html`                                      | Runtime-API-Explorer für die 11 Methoden und die Eigenschaft `version` von `window.AccessibilityWidget` (`on()` auf der Events-Seite), Referenztabelle, Live-State        |
| `events.html`                                   | Live-Log der 7 Events (`stateChange`, `open`, `close`, `profileApplied`, `localeChanged`, `reset`, `error`) und ihre Referenz                                             |
| `barrierefreiheit.html`, `impressum.html`       | Erklärung zur Barrierefreiheit (Anlage 3 BFSG) und Impressum                                                                                                              |
| `leichte-sprache.html`, `gebaerdensprache.html` | Ziele von `easyLanguageUrl` und `signLanguageUrl` in der Demo; die Gebärdensprach-Seite hat kein Video                                                                    |
| `/test/scanner-target.html`                     | Scanner-Testziel (noindex, nicht verlinkt) mit **bewussten** WCAG-Violations für axe/pa11y/Lighthouse                                                                     |

### Dev-Workflow

#### Schnellstart (aus dem Repo-Root)

```bash
pnpm demo:dev
```

Baut das Widget einmal, startet dann **beide** Watch-Prozesse parallel:

1. `@bauer-group/accessibility-widget` — esbuild-Watch, rebuildet bei jeder Widget-Source-Änderung
2. `@bauer-group/accessibility-widget-demo` — Vite Dev-Server auf `http://localhost:5173`

Änderungen am Widget landen nach Browser-Reload sofort im Demo — die Vite-Middleware serviert `/accessibility-widget/*` direkt aus `packages/widget/dist/` (siehe [`vite.config.ts`](./vite.config.ts)).

#### Nur Demo

```bash
pnpm --filter @bauer-group/accessibility-widget-demo dev
```

Der `predev`-Hook baut das Widget einmal, falls nötig, und startet dann Vite. Keine Watch auf dem Widget — für reine Demo-UI-Arbeit.

#### Zwei Terminals (Widget-Watch manuell)

```bash
# Terminal 1
pnpm --filter @bauer-group/accessibility-widget dev

# Terminal 2
pnpm --filter @bauer-group/accessibility-widget-demo dev
```

### Build

```bash
pnpm demo:build       # prebuild (widget + copy) → typecheck → vite build
pnpm demo:preview     # serviert dist/ auf :4173 (strictPort)
pnpm e2e:demo         # axe über alle gebauten Seiten außer /test/, in beiden Sprachen und Farbschemata
```

### Scanner-Testziel

Die Seite [`test/scanner-target.html`](./test/scanner-target.html) (`/test/scanner-target.html` auf der Website) enthält **absichtlich** vier WCAG-Violations als stabile Testfälle. Sie trägt `<meta name="robots" content="noindex,nofollow">`, und keine Seite verlinkt sie: Die Barrieren bleiben so aus den Produktseiten und aus Suchmaschinen heraus:

- `<img>` ohne `alt`-Attribut
- Link-Text „hier klicken“ (nicht kontextbezogen; „click here“ auf der englischen Seite)
- Button mit Kontrast < 4.5:1
- `<input>` ohne Label

Gegen die gebaute Preview laufen lassen:

```bash
pnpm demo:build && pnpm demo:preview &
npx @axe-core/cli http://localhost:4173/test/scanner-target.html
```

### Struktur

```text
apps/demo/
├── index.html                         Landing-Page (Hero, Features, Integration, Compliance, FAQ)
├── playground.html                    Profile, Widget-Sprache, Zurücksetzen, Beispielinhalt
├── configuration.html                 Interaktive Konfigurationsreferenz
├── api.html                           Runtime-API-Explorer + Referenz
├── events.html                        Live-Event-Log + Referenz
├── barrierefreiheit.html              Erklärung zur Barrierefreiheit (Anlage 3 BFSG)
├── impressum.html                     Impressum
├── leichte-sprache.html              Seite in Leichter Sprache (Ziel von easyLanguageUrl)
├── gebaerdensprache.html              Gebärdensprach-Seite, ohne Video (Ziel von signLanguageUrl)
├── test/
│   └── scanner-target.html            Scanner-Testziel (noindex, nicht verlinkt)
├── src/
│   ├── main.ts                        Einstieg der Demo-Seiten (Aktionen, Profile, Sprache, API-Explorer, Event-Log, Kopieren)
│   ├── chrome.ts                      Gemeinsame Kopf- und Fußzeile, auf jeder Seite gerendert
│   ├── config-playground.ts           Konfigurationsseite: Formular, Snippet, Vorschau, „Anwenden & neu laden“
│   ├── legal.ts                       Einstieg der Rechtsseiten und des Scanner-Testziels
│   ├── i18n/                          Seitensprache DE/EN (en.ts ist das kanonische Wörterbuch)
│   └── styles.css                     Design-System mit CSS-Variablen, Light/Dark, clamp()
├── public/
│   ├── accessibility-widget-assets/   Beispielbild der Demo
│   └── accessibility-widget/          Wird von prebuild befüllt (gitignored)
├── scripts/
│   ├── copy-widget.ts                 Kopiert widget/dist → public/ für den Prod-Build
│   ├── e2e-a11y.ts                    axe über alle gebauten Seiten außer /test/ (CI)
│   └── ensure-widget-built.ts         Idempotenter predev-Guard
├── vite.config.ts                     Dev-Middleware + Build-Config
├── tsconfig.json                      TS-Config (strict, node + vite/client)
└── package.json
```

### Lizenz

AGPL-3.0-only oder kommerziell · © 2026 BAUER GROUP — siehe [LICENSE](../../LICENSE) / [LICENSING.md](../../LICENSING.md)
