# Accessibility Widget — Documentation

<a id="english"></a>

> Documentation for integrators embedding the widget and for authors building wrappers / plugins.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

This documentation is for two audiences:

- **Integrators** — websites embedding the widget.
- **Integration authors** — team members building wrappers/plugins in the [integrations repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations).

The **core widget** (`@bauer-group/accessibility-widget`) gives website visitors accessibility settings — a tiny loader plus an on-demand core, 39 locales, zero runtime dependencies, no tracking, and **no** DOM/ARIA overrides of the host page. It **complements, never replaces,** the site's own accessibility: embedding it does not make a site conformant with the BFSG, EN 301 549 or WCAG 2.2 AA.

## Contents

| Document                                                                     | What it covers                                                                            |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [usage.md](./usage.md)                                                       | Embedding the widget — **CDN (preferred)** or npm / self-hosted                           |
| [versioning.md](./versioning.md)                                             | Versioning, the immutable/floating CDN path scheme, SRI                                   |
| [configuration.md](./configuration.md)                                       | `window.AccessibilityWidgetConfig` + the runtime API                                      |
| [theming.md](./theming.md)                                                   | `primaryColor`, dark pages, forced colours, z-index and the top layer; what is public     |
| [spa.md](./spa.md)                                                           | Single-page apps: React, Vue, Next.js, Nuxt, Astro, Turbo, htmx, view transitions         |
| [privacy.md](./privacy.md)                                                   | What is stored / transmitted, TTS voices, privacy-policy model text                       |
| [csp.md](./csp.md)                                                           | Content Security Policy + Trusted Types recipes                                           |
| [accessibility-statement-template.md](./accessibility-statement-template.md) | German template for your own accessibility statement (Anlage 3 BFSG)                      |
| [acr.md](./acr.md)                                                           | Accessibility Conformance Report (VPAT 2.5 EU, EN 301 549 V4.1.1) for the widget's own UI |
| [faq.md](./faq.md#english)                                                   | FAQ for site operators: BFSG, privacy, CSP, SPA, self-hosting, translations               |
| [authoring-integrations.md](./authoring-integrations.md)                     | Building a **new** integration (wrapper / plugin)                                         |
| [migration.md](./migration.md)                                               | Upgrading from 1.x to 2.0 and from 1.4 / 1.5: breaking changes, deprecations, behaviour   |
| [npm-publishing.md](./npm-publishing.md)                                     | (Maintainers) how the core is published to npm                                            |

## The two integration paths at a glance

1. **CDN (preferred)** — one `<script defer>` pointing at the hosted loader. No build step, automatic patch/minor updates via the floating alias, optional SRI pinning.
2. **npm / self-hosted** — install `@bauer-group/accessibility-widget` and serve the `dist/` bundles yourself. For build pipelines with their own asset hosting or a strict CSP that forbids external scripts.

> **Rule of thumb:** use the CDN for most sites; use npm / self-hosting only when external scripts are disallowed or assets must come from your own origin.

## CDN host and versions

```text
https://widgets.professional-hosting.com/accessibility-widget/v2/…       floating alias of the current major, 2.x
https://widgets.professional-hosting.com/accessibility-widget/<x.y.z>/…  immutable release, pin it with SRI
https://widgets.professional-hosting.com/accessibility-widget/v1/…       floating alias of 1.x, stays on its last release
```

On npm, `@bauer-group/accessibility-widget@^2` follows 2.x. `v1/` never switches to 2.x by itself; upgrade with [migration.md](./migration.md#upgrading-from-1x-to-20). The 1.x line gets no new features ([SECURITY.md](../SECURITY.md#supported-versions)). Pinning an immutable `<x.y.z>/` path is the stable way: its bytes never change ([versioning.md](./versioning.md)).

## Integrations

Ready-made framework / CMS / shop integrations live in a **separate repository**: [bauer-group/SaaS-AccessibilityWidgetIntegrations](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations). To build one, start with [authoring-integrations.md](./authoring-integrations.md).

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Dokumentation für Integratoren, die das Widget einbinden, und für Autoren, die Wrapper / Plugins bauen.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Diese Dokumentation richtet sich an zwei Zielgruppen:

- **Integratoren** — Websites, die das Widget einbinden.
- **Integrations-Autoren** — Teammitglieder, die Wrapper/Plugins im [Integrations-Repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations) bauen.

Das **Core-Widget** (`@bauer-group/accessibility-widget`) bietet Website-Besucher:innen Barrierefreiheits-Einstellungen — ein winziger Loader plus ein On-Demand-Core, 39 Locales, null Runtime-Dependencies, kein Tracking und **kein** DOM-/ARIA-Override der Host-Seite. Es **ergänzt** die Barrierefreiheit der Website, **ersetzt sie nicht**: Die Einbindung macht eine Website nicht konform mit BFSG, EN 301 549 oder WCAG 2.2 AA.

### Inhalt

| Dokument                                                                     | Was es abdeckt                                                                            |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [usage.md](./usage.md)                                                       | Einbinden des Widgets — **CDN (bevorzugt)** oder npm / Self-Hosted                        |
| [versioning.md](./versioning.md)                                             | Versionierung, das Schema unveränderlicher/gleitender CDN-Pfade, SRI                      |
| [configuration.md](./configuration.md)                                       | `window.AccessibilityWidgetConfig` + die Runtime-API                                      |
| [theming.md](./theming.md#-deutsch)                                          | `primaryColor`, dunkle Seiten, Forced Colors, z-index und Top Layer; was öffentlich ist   |
| [spa.md](./spa.md#-deutsch)                                                  | Single-Page-Apps: React, Vue, Next.js, Nuxt, Astro, Turbo, htmx, View Transitions         |
| [privacy.md](./privacy.md#-deutsch)                                          | Was gespeichert / übertragen wird, TTS-Stimmen, Mustertext Datenschutzerklärung           |
| [csp.md](./csp.md#-deutsch)                                                  | Rezepte für Content Security Policy + Trusted Types                                       |
| [accessibility-statement-template.md](./accessibility-statement-template.md) | Vorlage für die eigene Erklärung zur Barrierefreiheit (Anlage 3 BFSG)                     |
| [acr.md](./acr.md)                                                           | Konformitätsbericht (ACR, VPAT 2.5 EU, EN 301 549 V4.1.1) für die Oberfläche des Widgets  |
| [faq.md](./faq.md)                                                           | FAQ für Betreiber:innen: BFSG, Datenschutz, CSP, SPA, Self-Hosting, Übersetzungen         |
| [authoring-integrations.md](./authoring-integrations.md)                     | Bau einer **neuen** Integration (Wrapper / Plugin)                                        |
| [migration.md](./migration.md#-deutsch)                                      | Update von 1.x auf 2.0 und von 1.4 / 1.5: Breaking Changes, veraltete Optionen, Verhalten |
| [npm-publishing.md](./npm-publishing.md)                                     | (Maintainer) wie der Core auf npm veröffentlicht wird                                     |

### Die zwei Integrationswege auf einen Blick

1. **CDN (bevorzugt)** — ein `<script defer>`, das auf den gehosteten Loader zeigt. Kein Build-Schritt, automatische Patch/Minor-Updates über den gleitenden Alias, optionales SRI-Pinning.
2. **npm / Self-Hosted** — `@bauer-group/accessibility-widget` installieren und die `dist/`-Bundles selbst ausliefern. Für Build-Pipelines mit eigenem Asset-Hosting oder eine strikte CSP, die externe Scripts verbietet.

> **Faustregel:** für die meisten Seiten das CDN nutzen; npm / Self-Hosting nur, wenn externe Scripts unzulässig sind oder Assets vom eigenen Origin kommen müssen.

### CDN-Host und Versionen

```text
https://widgets.professional-hosting.com/accessibility-widget/v2/…       gleitender Alias des aktuellen Majors, 2.x
https://widgets.professional-hosting.com/accessibility-widget/<x.y.z>/…  unveränderliches Release, mit SRI pinnen
https://widgets.professional-hosting.com/accessibility-widget/v1/…       gleitender Alias von 1.x, bleibt auf dessen letztem Release
```

Auf npm folgt `@bauer-group/accessibility-widget@^2` der Linie 2.x. `v1/` wechselt nie von selbst auf 2.x; das Update beschreibt [migration.md](./migration.md#update-von-1x-auf-20). Die Linie 1.x bekommt keine neuen Features ([SECURITY.md](../SECURITY.md#unterstützte-versionen)). Ein unveränderlicher `<x.y.z>/`-Pfad ist der stabile Weg: Seine Bytes ändern sich nie ([versioning.md](./versioning.md#-deutsch)).

### Integrationen

Fertige Framework-/CMS-/Shop-Integrationen liegen in einem **separaten Repository**: [bauer-group/SaaS-AccessibilityWidgetIntegrations](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations). Um eine zu bauen, mit [authoring-integrations.md](./authoring-integrations.md) starten.
