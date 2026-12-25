# @bauer-group/accessibility-widget

<a id="english"></a>

> **Accessibility settings for your visitors** — they complement, never replace, the accessibility of your website.
> Lazy-loading, CDN-ready, zero-tracking. Loader ~8.5 KB gzip, Core ~24 KB gzip (German and English embedded, 37 more languages as packs loaded on demand). No cookies, no DOM/ARIA overrides of the host page.

> [!IMPORTANT]
> Embedding this widget does **not** make a website accessible or conformant with the BFSG, EN 301 549 or WCAG — that only comes from the site's own accessible code, content and testing.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

Built by [BAUER GROUP](https://bauer-group.com) · AGPL-3.0-only or commercial ([LICENSING.md](./LICENSING.md))

[![npm version](https://img.shields.io/npm/v/@bauer-group/accessibility-widget?logo=npm&color=cb3837)](https://www.npmjs.com/package/@bauer-group/accessibility-widget)
[![license](https://img.shields.io/badge/license-AGPL--3.0--only%20or%20commercial-0058a3)](./LICENSING.md)
![loader size](https://img.shields.io/badge/loader-~8%20KB%20gzip-success)
![locales](https://img.shields.io/badge/locales-39-success)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-success)

📖 **[Documentation](./docs/)** &nbsp;·&nbsp; 🧩 **[Integrations repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations)** (React, Vue, … · WordPress, Shopify, …)

## Why this widget

Most accessibility overlays in the wild either **pretend to fix** inaccessible sites (so called "snake oil", see the [overlay fact sheet](https://overlayfactsheet.com/)) or **mutate** the host's ARIA/semantics and break screen-reader workflows. This one does neither.

It gives **end users** a lightweight preferences panel — font size, contrast, reading helpers, TTS, structure navigation — without touching the host's DOM semantics. Preferences persist in `localStorage`, are applied on return visits as soon as the loader runs — with the optional [prepaint script](docs/usage.md#3-settings-before-first-paint-optional-prepaint-script) **before first paint** — and can be fully controlled by the host via both a declarative config and a runtime API.

It is an **addition** to an accessible website, not a substitute for one: the site itself still has to meet the BFSG / EN 301 549 / WCAG 2.2 AA requirements that apply to it.

## Non-goals

What the widget leaves out on purpose, and why:

- **No automatic repair of host markup ("AI auto-fix").** Guessed alt texts, labels or roles can be wrong without anyone noticing, and they hide defects that only fixes in the site's own code and content remove.
- **No overriding of host ARIA or DOM semantics.** Assistive technology relies on the semantics the site's authors wrote and tested, so the widget changes no role, name or ARIA attribute of the page; it works through CSS keyed on `data-aw-*` attributes of `<html>` and through its own elements, which live in one shadow root at the end of `<body>`.
- **No tracking or analytics.** The settings a visitor chooses can reveal a health condition, which Art. 9 GDPR protects as special-category data, so they stay in the visitor's `localStorage` and the widget sets no cookie and sends them nowhere ([privacy](./docs/privacy.md)).
- **No claim of conformance by embedding.** Conformance with WCAG, EN 301 549 or the BFSG is a property of the site's own code, content and testing, which a widget added on top cannot supply.
- **No screen-reader replacement.** Blind visitors already use a screen reader with their own settings, shortcuts and navigation, which a panel inside the page cannot replace; read aloud and structure navigation are meant for visitors without one.

## At a glance

|                          |                                                                                                                                                                                                                                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Role**                 | User settings that complement the site's accessibility — no auto-fix                                                                                                                                                                                                                         |
| **Own UI**               | Panel and FAB designed against WCAG 2.2 AA, in a shadow root: the page's CSS does not change them, theirs does not reach the page ([theming](./docs/theming.md#shadow-dom))                                                                                                                  |
| **Bundle sizes**         | Loader ~8.5 KB · Core ~24 KB with the widget CSS (gzip), plus a ~1–2 KB pack for a language other than German and English                                                                                                                                                                    |
| **Locales**              | 39 — every official EU language plus 15 other languages with ≥ ~8 M speakers each; RTL support (ar, fa, ur, he). Most are translated without native-speaker review, including the ten EU languages added in 1.7 — corrections welcome ([CONTRIBUTIONS-WANTED.md](./CONTRIBUTIONS-WANTED.md)) |
| **Runtime dependencies** | 0                                                                                                                                                                                                                                                                                            |
| **Tracking**             | none — no cookies, no requests beyond loading its own files ([privacy](./docs/privacy.md))                                                                                                                                                                                                   |
| **Persistence**          | localStorage only, single key (configurable)                                                                                                                                                                                                                                                 |
| **Framework wrappers**   | React, Vue, Angular, Svelte, Next.js, Nuxt, Astro — [separate repo][int]                                                                                                                                                                                                                     |
| **CMS/Shop plugins**     | WordPress, TYPO3, Drupal · Shopify, Shopware, Magento — [same repo][int]                                                                                                                                                                                                                     |

[int]: https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations

## 1-Line integration

```html
<!-- Latest within a major — auto-applies patch/minor updates (no SRI pin): -->
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
  defer
></script>
```

For production, **pin an immutable version** and verify it with Subresource Integrity:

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

The immutable `…/<version>/…` paths never change (safe to pin SRI); the floating `…/v<major>/…` alias always serves the latest release in that major. SRI hashes for each release are published at `…/<version>/integrity.json`; the floating [`…/v2/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json) always names the current version and its hashes.

**Versions:** 2.x is the current major — `…/v2/…` on the CDN, `@bauer-group/accessibility-widget@^2` on npm ([usage](./docs/usage.md#2-npm--self-hosted)). `…/v1/…` stays on the last 1.x release, which gets no new features ([SECURITY.md](./SECURITY.md#supported-versions)); coming from 1.x, see the [migration guide](./docs/migration.md#upgrading-from-1x-to-20). Pinning an immutable `…/<x.y.z>/…` path with its SRI hash is the stable way: its bytes never change.

For optional configuration (pre-selected locale, branding, feature-gating, statement URL, draggable FAB, …) see the [full config reference](./packages/widget/README.md#vollständige-config-referenz) in the widget package README.

## Documentation

In-depth guides live in [`docs/`](./docs/):

- [**Usage**](./docs/usage.md) — CDN (preferred) and npm / self-hosted
- [**Versioning**](./docs/versioning.md) — the immutable/floating CDN path scheme + SRI
- [**Configuration**](./docs/configuration.md) — `window.AccessibilityWidgetConfig` + the runtime API
- [**Theming**](./docs/theming.md) — `primaryColor`, dark pages, forced colours, z-index and the top layer; which styling hooks are public
- [**Single-page apps**](./docs/spa.md) — React, Vue, Next.js, Nuxt, Astro, Turbo and htmx without a framework package; `destroy()` and view transitions
- [**Privacy**](./docs/privacy.md) — what is stored and transmitted, plus a model text for your privacy policy
- [**CSP**](./docs/csp.md) — Content Security Policy and Trusted Types recipes (nonce, hash, self-hosted)
- [**Accessibility statement template**](./docs/accessibility-statement-template.md) — German template for your own statement (Anlage 3 BFSG)
- [**Accessibility Conformance Report**](./docs/acr.md) — EN 301 549 / WCAG 2.2 conformance of the widget's own UI (VPAT 2.5 EU format); not a statement about your site
- [**FAQ**](./docs/faq.md#english) — does the widget make a site BFSG-conformant (no), privacy, CSP, single-page apps, self-hosting, translations
- [**Authoring integrations**](./docs/authoring-integrations.md) — the contract for building a wrapper / plugin
- [**Migration**](./docs/migration.md) — upgrading from 1.x to 2.0 (every breaking change with the code before and after), and from 1.4 or later

## Repository layout

```text
packages/
  widget/          Core widget (loader + core IIFE bundles, types)
apps/
  demo/            Interactive demo + Scanner-Testziel (Vite)
docs/              Usage (CDN/npm), versioning, SRI, config, integration-authoring
```

This repo holds the **core + demo** (pnpm + Turbo). The framework wrappers and CMS/shop plugins live in a dedicated repository — **[bauer-group/SaaS-AccessibilityWidgetIntegrations][int]** — so each ecosystem keeps its own dependency tree and release cadence.

## Quick start

```bash
pnpm install
pnpm demo:dev           # builds widget, then parallel watch + demo on http://localhost:5173
```

The demo doubles as:

- **showcase** — interactive playground for every feature, runtime API method, and profile preset,
- **scanner target** — intentionally contains WCAG violations for `axe-core` / `pa11y` / Playwright-AxE verification.

## Runtime control

Hosts get both a declarative config (set before loader boot) and an imperative API (available after loader boot):

```js
// Config — declarative, read once before first paint
window.AccessibilityWidgetConfig = {
  locale: 'de',
  primaryColor: '#0058a3',
  statementUrl: '/barrierefreiheit',
  disabledFeatures: ['tts'],
  draggableFab: true,
  initialFeatures: { focusOutline: true },
};

// API — imperative, after the script has loaded
await AccessibilityWidget.applyProfile('easierToSee');
await AccessibilityWidget.setLocale('ja');
await AccessibilityWidget.setPosition({ x: 40, y: 200 });
AccessibilityWidget.on('profileApplied', ({ profile }) => console.debug('a11y profile', profile)); // keep it local
```

> [!WARNING]
> Do not send widget events or state to analytics: profile IDs and feature combinations allow inferences about health or disability — special-category data under Art. 9 GDPR (CJEU C-21/23). See [docs/privacy.md](./docs/privacy.md).

Full reference: [`packages/widget/README.md`](./packages/widget/README.md).

## Integrations

Ready-made wrappers and plugins live in **[bauer-group/SaaS-AccessibilityWidgetIntegrations][int]**:

- **JS frameworks** — React, Vue, Angular, Svelte, Next.js, Nuxt, Astro (published as `@bauer-group/accessibility-widget-<framework>`)
- **CMS** — WordPress, TYPO3, Drupal
- **Shops** — Shopify, Shopware, Magento

To build a new integration, see [docs/authoring-integrations.md](./docs/authoring-integrations.md).

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup conventions, [CONTRIBUTIONS-WANTED.md](./CONTRIBUTIONS-WANTED.md) for concrete high-impact ways to help (native-speaker review of the locales translated without one, new framework/CMS integrations, refined accessibility profiles), and [TESTING.md](./TESTING.md) for the test strategy.

## Security

Report vulnerabilities via the process in [SECURITY.md](./SECURITY.md).

## License

`Accessibility Widget` is **dual-licensed**:

- **GNU AGPL-3.0-only** for open-source use — see [LICENSE](./LICENSE).
- **Commercial license** for use in closed/proprietary products or without the
  AGPL network-disclosure obligations — available at `info@ge.bauer-group.com`.

Details: [LICENSING.md](./LICENSING.md). Contributions require a signed [CLA](./CLA.md).

> **No conformance guarantee:** this widget is a technical aid; it does not by
> itself establish legal conformance with the BFSG, EN 301 549 or WCAG 2.2.

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> **Barrierefreiheits-Einstellungen für Ihre Besucher:innen** — ergänzt die Barrierefreiheit Ihrer Website, ersetzt sie nicht.
> Lazy-loading, CDN-ready, tracking-frei. Loader ~8,5 KB gzip, Core ~24 KB gzip (Deutsch und Englisch eingebettet, 37 weitere Sprachen als nachgeladene Pakete). Kein Cookie, kein DOM-/ARIA-Override der Host-Seite.

> [!IMPORTANT]
> Die Einbindung dieses Widgets macht eine Website **weder** barrierefrei **noch** konform mit BFSG, EN 301 549 oder WCAG — das leisten nur barrierefreier Code, barrierefreie Inhalte und Prüfungen der Website selbst.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Entwickelt von [BAUER GROUP](https://bauer-group.com) · AGPL-3.0-only oder kommerziell ([LICENSING.md](./LICENSING.md))

[![npm version](https://img.shields.io/npm/v/@bauer-group/accessibility-widget?logo=npm&color=cb3837)](https://www.npmjs.com/package/@bauer-group/accessibility-widget)
[![license](https://img.shields.io/badge/license-AGPL--3.0--only%20or%20commercial-0058a3)](./LICENSING.md)
![loader size](https://img.shields.io/badge/loader-~8%20KB%20gzip-success)
![locales](https://img.shields.io/badge/locales-39-success)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-success)

📖 **[Dokumentation](./docs/)** &nbsp;·&nbsp; 🧩 **[Integrations-Repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations)** (React, Vue, … · WordPress, Shopify, …)

### Warum dieses Widget

Die meisten Accessibility-Overlays da draußen **täuschen** entweder vor, unzugängliche Seiten zu **reparieren** (sogenanntes „Snake Oil", siehe das [Overlay-Fact-Sheet](https://overlayfactsheet.com/)), oder sie **verändern** ARIA/Semantik der Host-Seite und brechen Screenreader-Workflows. Dieses tut keines von beidem.

Es gibt **End-Usern** ein leichtgewichtiges Präferenz-Panel — Schriftgröße, Kontrast, Lesehilfen, TTS, Struktur-Navigation — ohne die DOM-Semantik der Host-Seite anzufassen. Präferenzen persistieren im `localStorage`, werden bei Folgebesuchen angewendet, sobald der Loader läuft — mit dem optionalen [Prepaint-Skript](docs/usage.md#3-einstellungen-vor-dem-ersten-paint-optionales-prepaint-skript) **vor First Paint** — und lassen sich vom Host vollständig über sowohl eine deklarative Config als auch eine Runtime-API steuern.

Es ist eine **Ergänzung** zu einer barrierefreien Website, kein Ersatz: Die Website selbst muss die für sie geltenden Anforderungen aus BFSG / EN 301 549 / WCAG 2.2 AA weiterhin erfüllen.

### Nicht-Ziele

Was das Widget bewusst nicht tut, und warum:

- **Keine automatische Reparatur des Host-Markups („KI-Auto-Fix“).** Geratene Alternativtexte, Beschriftungen oder Rollen können unbemerkt falsch sein und verdecken Mängel, die nur Korrekturen im Code und in den Inhalten der Website selbst beheben.
- **Kein Überschreiben von ARIA oder DOM-Semantik der Host-Seite.** Assistive Technologien verlassen sich auf die Semantik, die die Autor:innen der Website geschrieben und geprüft haben; deshalb ändert das Widget keine Rolle, keinen Namen und kein ARIA-Attribut der Seite; es wirkt über CSS, das an `data-aw-*`-Attributen von `<html>` hängt, und über eigene Elemente, die in einem Shadow Root am Ende von `<body>` liegen.
- **Kein Tracking, keine Analytics.** Die gewählten Einstellungen können Rückschlüsse auf die Gesundheit zulassen, die Art. 9 DSGVO als besondere Kategorie personenbezogener Daten schützt; deshalb bleiben sie im `localStorage` der Besucher:innen, und das Widget setzt kein Cookie und sendet sie nirgendwohin ([Datenschutz](./docs/privacy.md#-deutsch)).
- **Keine Konformität durch Einbindung.** Konformität mit WCAG, EN 301 549 oder BFSG ist eine Eigenschaft von Code, Inhalten und Prüfungen der Website selbst, die ein aufgesetztes Widget nicht liefern kann.
- **Kein Ersatz für Screenreader.** Blinde Besucher:innen nutzen bereits einen Screenreader mit eigenen Einstellungen, Tastenkürzeln und Navigation, den ein Panel in der Seite nicht ersetzen kann; Vorlesen und Strukturnavigation sind für Besucher:innen ohne Screenreader gedacht.

### Auf einen Blick

|                          |                                                                                                                                                                                                                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Rolle**                | Nutzer-Einstellungen, die die Barrierefreiheit der Website ergänzen — kein Auto-Fix                                                                                                                                                                                                                            |
| **Eigene UI**            | Panel und FAB nach WCAG 2.2 AA gestaltet, in einem Shadow Root: Das CSS der Seite verändert sie nicht, ihres erreicht die Seite nicht ([Theming](./docs/theming.md#shadow-dom-1))                                                                                                                              |
| **Bundle-Größen**        | Loader ~8,5 KB · Core ~24 KB mit dem Widget-CSS (gzip), dazu ein Paket von ~1–2 KB für eine Sprache außer Deutsch und Englisch                                                                                                                                                                                 |
| **Locales**              | 39 — alle EU-Amtssprachen plus 15 weitere Sprachen mit je ≥ ~8 Mio. Sprechern; RTL-Support (ar, fa, ur, he). Die meisten sind ohne Muttersprachler-Review übersetzt, auch die zehn in 1.7 hinzugekommenen EU-Sprachen — Korrekturen willkommen ([CONTRIBUTIONS-WANTED.md](./CONTRIBUTIONS-WANTED.md#-deutsch)) |
| **Runtime-Dependencies** | 0                                                                                                                                                                                                                                                                                                              |
| **Tracking**             | keines — kein Cookie, keine Requests außer zum Laden der eigenen Dateien ([Datenschutz](./docs/privacy.md#-deutsch))                                                                                                                                                                                           |
| **Persistenz**           | nur localStorage, einzelner Key (konfigurierbar)                                                                                                                                                                                                                                                               |
| **Framework-Wrapper**    | React, Vue, Angular, Svelte, Next.js, Nuxt, Astro — [separates Repo][int]                                                                                                                                                                                                                                      |
| **CMS-/Shop-Plugins**    | WordPress, TYPO3, Drupal · Shopify, Shopware, Magento — [gleiches Repo][int]                                                                                                                                                                                                                                   |

### 1-Zeilen-Integration

```html
<!-- Neueste Version eines Majors — automatische Patch/Minor-Updates (ohne SRI): -->
<script
  src="https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js"
  defer
></script>
```

Für Produktion eine **unveränderliche Version pinnen** und per Subresource Integrity verifizieren:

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

Die unveränderlichen `…/<version>/…`-Pfade ändern sich nie (SRI-sicher zu pinnen); der gleitende `…/v<major>/…`-Alias liefert stets das neueste Release dieses Majors. SRI-Hashes je Release werden unter `…/<version>/integrity.json` veröffentlicht; die gleitende [`…/v2/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json) nennt stets die aktuelle Version samt Hashes.

**Versionen:** 2.x ist das aktuelle Major — `…/v2/…` auf dem CDN, `@bauer-group/accessibility-widget@^2` auf npm ([Usage](./docs/usage.md#2-npm--self-hosted-1)). `…/v1/…` bleibt auf dem letzten Release von 1.x, das keine neuen Features mehr bekommt ([SECURITY.md](./SECURITY.md#unterstützte-versionen)); wer von 1.x kommt, siehe den [Migrationsleitfaden](./docs/migration.md#update-von-1x-auf-20). Ein unveränderlicher `…/<x.y.z>/…`-Pfad mit seinem SRI-Hash ist der stabile Weg: Seine Bytes ändern sich nie.

Für die optionale Konfiguration (vorausgewählte Locale, Branding, Feature-Gating, Statement-URL, verschiebbarer FAB, …) siehe die [vollständige Config-Referenz](./packages/widget/README.md#vollständige-config-referenz) im README des Widget-Pakets.

### Dokumentation

Ausführliche Guides liegen in [`docs/`](./docs/):

- [**Usage**](./docs/usage.md) — CDN (bevorzugt) und npm / Self-Hosted
- [**Versioning**](./docs/versioning.md) — das Schema unveränderlicher/gleitender CDN-Pfade + SRI
- [**Configuration**](./docs/configuration.md) — `window.AccessibilityWidgetConfig` + die Runtime-API
- [**Theming**](./docs/theming.md#-deutsch) — `primaryColor`, dunkle Seiten, Forced Colors, z-index und Top Layer; welche Styling-Hooks öffentlich sind
- [**Single-Page-Apps**](./docs/spa.md#-deutsch) — React, Vue, Next.js, Nuxt, Astro, Turbo und htmx ohne Framework-Paket; `destroy()` und View Transitions
- [**Privacy**](./docs/privacy.md#-deutsch) — was gespeichert und übertragen wird, plus Mustertext für die Datenschutzerklärung
- [**CSP**](./docs/csp.md#-deutsch) — Rezepte für Content Security Policy und Trusted Types (Nonce, Hash, Self-Hosted)
- [**Vorlage Barrierefreiheitserklärung**](./docs/accessibility-statement-template.md) — Vorlage für die eigene Erklärung (Anlage 3 BFSG)
- [**Konformitätsbericht (ACR)**](./docs/acr.md#-deutsch) — EN-301-549-/WCAG-2.2-Konformität der Widget-Oberfläche (VPAT-2.5-EU-Format); keine Aussage über Ihre Website
- [**FAQ**](./docs/faq.md) — macht das Widget eine Website BFSG-konform (nein), Datenschutz, CSP, Single-Page-Apps, Self-Hosting, Übersetzungen
- [**Authoring integrations**](./docs/authoring-integrations.md) — der Vertrag zum Bau eines Wrappers / Plugins
- [**Migration**](./docs/migration.md#-deutsch) — Update von 1.x auf 2.0 (jeder Breaking Change mit dem Code vorher und nachher) und ab 1.4

### Repository-Aufbau

```text
packages/
  widget/          Core widget (loader + core IIFE bundles, types)
apps/
  demo/            Interactive demo + Scanner-Testziel (Vite)
docs/              Usage (CDN/npm), versioning, SRI, config, integration-authoring
```

Dieses Repo enthält **Core + Demo** (pnpm + Turbo). Die Framework-Wrapper und CMS-/Shop-Plugins liegen in einem dedizierten Repository — **[bauer-group/SaaS-AccessibilityWidgetIntegrations][int]** — damit jedes Ökosystem seinen eigenen Dependency-Baum und Release-Takt behält.

### Quick Start

```bash
pnpm install
pnpm demo:dev           # builds widget, then parallel watch + demo on http://localhost:5173
```

Die Demo dient doppelt als:

- **Showcase** — interaktiver Playground für jedes Feature, jede Runtime-API-Methode und jedes Profil-Preset,
- **Scanner-Target** — enthält absichtlich WCAG-Verstöße zur Verifikation mit `axe-core` / `pa11y` / Playwright-AxE.

### Runtime-Steuerung

Hosts erhalten sowohl eine deklarative Config (vor dem Loader-Boot gesetzt) als auch eine imperative API (nach dem Loader-Boot verfügbar):

```js
// Config — deklarativ, einmalig vor First Paint gelesen
window.AccessibilityWidgetConfig = {
  locale: 'de',
  primaryColor: '#0058a3',
  statementUrl: '/barrierefreiheit',
  disabledFeatures: ['tts'],
  draggableFab: true,
  initialFeatures: { focusOutline: true },
};

// API — imperativ, nachdem das Script geladen ist
await AccessibilityWidget.applyProfile('easierToSee');
await AccessibilityWidget.setLocale('ja');
await AccessibilityWidget.setPosition({ x: 40, y: 200 });
AccessibilityWidget.on('profileApplied', ({ profile }) => console.debug('a11y profile', profile)); // lokal halten
```

> [!WARNING]
> Widget-Events oder -Zustand nicht an Analytics senden: Profil-IDs und Feature-Kombinationen lassen Rückschlüsse auf Gesundheit bzw. Behinderung zu — besondere Kategorien personenbezogener Daten nach Art. 9 DSGVO (EuGH C-21/23). Siehe [docs/privacy.md](./docs/privacy.md#-deutsch).

Vollständige Referenz: [`packages/widget/README.md`](./packages/widget/README.md).

### Integrationen

Fertige Wrapper und Plugins liegen in **[bauer-group/SaaS-AccessibilityWidgetIntegrations][int]**:

- **JS-Frameworks** — React, Vue, Angular, Svelte, Next.js, Nuxt, Astro (veröffentlicht als `@bauer-group/accessibility-widget-<framework>`)
- **CMS** — WordPress, TYPO3, Drupal
- **Shops** — Shopify, Shopware, Magento

Zum Bau einer neuen Integration siehe [docs/authoring-integrations.md](./docs/authoring-integrations.md).

### Mitwirken

Siehe [CONTRIBUTING.md](./CONTRIBUTING.md) für Setup-Konventionen, [CONTRIBUTIONS-WANTED.md](./CONTRIBUTIONS-WANTED.md) für konkrete, wirkungsvolle Möglichkeiten zu helfen (Muttersprachler-Review der Locales, die ohne ein solches übersetzt wurden, neue Framework-/CMS-Integrationen, verfeinerte Accessibility-Profile) und [TESTING.md](./TESTING.md) für die Teststrategie.

### Security

Schwachstellen über den Prozess in [SECURITY.md](./SECURITY.md) melden.

### Lizenz

`Accessibility Widget` ist **dual lizenziert**:

- **GNU AGPL-3.0-only** für Open-Source-Nutzung — siehe [LICENSE](./LICENSE).
- **Kommerzielle Lizenz** für die Nutzung in geschlossenen/proprietären Produkten oder ohne die
  AGPL-Netzwerk-Offenlegungspflichten — verfügbar unter `info@ge.bauer-group.com`.

Details: [LICENSING.md](./LICENSING.md). Contributions erfordern eine signierte [CLA](./CLA.md).

> **Keine Konformitätsgarantie:** Dieses Widget ist ein technisches Hilfsmittel; es stellt für sich
> genommen keine rechtliche Konformität mit BFSG, EN 301 549 oder WCAG 2.2 her.
