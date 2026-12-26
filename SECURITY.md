# Security Policy

<a id="english"></a>

> What this repository ships, how to report a vulnerability in it, which versions get fixes, and how to verify that the widget you load is the one we released.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

## Scope

This repository builds and delivers:

| Component                    | What it is                                                                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Widget package               | `@bauer-group/accessibility-widget` on npm: loader and core, which carries the widget CSS ([`packages/widget`](./packages/widget))                           |
| CDN delivery                 | `https://widgets.professional-hosting.com/accessibility-widget/` — the same files, plus `integrity.json`, built and uploaded by this repo's release workflow |
| Demo and documentation site  | `https://accessibility.widget.professional-hosting.com` ([`apps/demo`](./apps/demo)), static pages                                                           |
| Build, release, deploy tools | The GitHub Actions workflows and the scripts under [`scripts/`](./scripts) that publish to npm and the CDN                                                   |

Not in scope here: the framework, CMS and shop integrations (report to [their repository](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations)), the websites that embed the widget, and the deliberate WCAG barriers on the demo's scanner test page `/test/scanner-target.html`, which are test fixtures, not vulnerabilities.

## Supported versions

| Version | Status                                                          |
| ------- | --------------------------------------------------------------- |
| 2.x     | Supported: the latest 2.x release receives security fixes.      |
| 1.x     | No new features; security fixes at the maintainers' discretion. |

Older versions stay available on npm and on their immutable CDN paths, unchanged; upgrade to the latest 2.x release to get a fix ([migration guide](./docs/migration.md#upgrading-from-1x-to-20)).

## Reporting a vulnerability

Do **not** open a public issue. Report privately, preferably through **[GitHub Private Vulnerability Reporting](https://github.com/bauer-group/SaaS-AccessibilityWidget/security/advisories/new)** (Security tab → "Report a vulnerability"), or by email to **[security@bauer-group.com](mailto:security@bauer-group.com)**. Please include:

- the affected component and version (`AccessibilityWidget.version` in the browser console shows it),
- a minimal reproduction,
- expected vs. actual behaviour,
- attack vector and impact.

We answer within 5 business days. We disclose publicly after the fix is released, plus 7 days.

## Security properties of the widget

- No network requests beyond loading its own files (CDN or self-hosted), no tracking, no cookies; settings stay in `localStorage` — see [docs/privacy.md](./docs/privacy.md).
- No configuration value becomes markup: `statementUrl`, `feedbackUrl`, `easyLanguageUrl` and `signLanguageUrl` accept only absolute `http(s)` / `mailto:` URLs and relative paths (checked again where the link is rendered), `disclaimer` is plain text, and the panel is built with DOM APIs, never `innerHTML`.
- Works under a strict Content Security Policy without `'unsafe-inline'` or `'unsafe-eval'`, and under Trusted Types with a policy that allows exactly the core URL — see [docs/csp.md](./docs/csp.md).
- From the official CDN's versioned paths, the loader loads the core with the SRI digest of its own build.
- No secrets in the repository: `.env` is git-ignored, `.env.example` documents the variables; npm publishing uses OIDC trusted publishing, no npm token.

## Verifying releases

**npm package.** Every release since 1.4.0 is published from this repository's GitHub Actions release workflow via npm trusted publishing, with a signed [SLSA provenance](https://docs.npmjs.com/generating-provenance-statements) attestation that names the workflow run and the commit.

```bash
# in your project, after installing: registry signatures + provenance attestations
npm audit signatures

# the provenance of one version
npm view @bauer-group/accessibility-widget@1.5.2 dist.attestations
```

**CDN files.** Each release is uploaded to an immutable directory, `…/accessibility-widget/<version>/`. The release deploy writes it once and refuses to overwrite it with a different build; it is served with `Cache-Control: public, max-age=31536000, immutable`. The floating `…/accessibility-widget/v2/` path always serves the latest `2.x` release, and `…/accessibility-widget/v1/` the latest `1.x` release. For production, pin a version and its SRI digests ([docs/usage.md](./docs/usage.md), [docs/versioning.md](./docs/versioning.md)). The digests are published as `integrity.json` in the version directory and in the npm package (`dist/integrity.json`); both list the same values. To check a file yourself:

```bash
V=1.5.2
curl -s https://widgets.professional-hosting.com/accessibility-widget/$V/integrity.json
curl -s https://widgets.professional-hosting.com/accessibility-widget/$V/accessibility-widget-loader.min.js \
  | openssl dgst -sha384 -binary | openssl base64 -A   # = the loader's sha384-… without the prefix
```

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Was dieses Repository ausliefert, wie Sie eine Sicherheitslücke darin melden, welche Versionen Fixes erhalten und wie Sie prüfen, dass das geladene Widget das von uns veröffentlichte ist.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

### Umfang

Dieses Repository baut und liefert:

| Komponente                        | Was es ist                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Widget-Paket                      | `@bauer-group/accessibility-widget` auf npm: Loader und Core, der das Widget-CSS mitbringt ([`packages/widget`](./packages/widget))                     |
| CDN-Auslieferung                  | `https://widgets.professional-hosting.com/accessibility-widget/` — dieselben Dateien plus `integrity.json`, gebaut und hochgeladen vom Release-Workflow |
| Demo- und Dokumentationsseite     | `https://accessibility.widget.professional-hosting.com` ([`apps/demo`](./apps/demo)), statische Seiten                                                  |
| Build-, Release- und Deploy-Tools | Die GitHub-Actions-Workflows und die Skripte unter [`scripts/`](./scripts), die nach npm und aufs CDN veröffentlichen                                   |

Nicht hier: die Framework-, CMS- und Shop-Integrationen (Meldung an [deren Repository](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations)), die Websites, die das Widget einbinden, und die absichtlichen WCAG-Barrieren der Scanner-Testseite `/test/scanner-target.html` der Demo — Testfälle, keine Schwachstellen.

### Unterstützte Versionen

| Version | Status                                                                  |
| ------- | ----------------------------------------------------------------------- |
| 2.x     | Unterstützt: Das jeweils neueste Release von 2.x erhält Security-Fixes. |
| 1.x     | Keine neuen Features; Security-Fixes nach Ermessen der Maintainer.      |

Ältere Versionen bleiben auf npm und unter ihren unveränderlichen CDN-Pfaden unverändert verfügbar; für einen Fix bitte auf das neueste Release von 2.x aktualisieren ([Migrationsleitfaden](./docs/migration.md#update-von-1x-auf-20)).

### Sicherheitslücke melden

Bitte **kein** öffentliches Issue. Melden Sie vertraulich, bevorzugt über **[GitHub Private Vulnerability Reporting](https://github.com/bauer-group/SaaS-AccessibilityWidget/security/advisories/new)** (Tab „Security“ → „Report a vulnerability“), oder per E-Mail an **[security@bauer-group.com](mailto:security@bauer-group.com)**. Bitte angeben:

- betroffene Komponente und Version (`AccessibilityWidget.version` in der Browser-Konsole zeigt sie),
- eine minimale Reproduktion,
- erwartetes vs. tatsächliches Verhalten,
- Angriffsvektor und Auswirkung.

Antwort innerhalb von 5 Werktagen. Öffentliche Offenlegung nach Veröffentlichung des Fixes plus 7 Tage.

### Sicherheitseigenschaften des Widgets

- Keine Netzanfragen außer zum Laden der eigenen Dateien (CDN oder Self-Hosting), kein Tracking, keine Cookies; Einstellungen bleiben im `localStorage` — siehe [docs/privacy.md](./docs/privacy.md#-deutsch).
- Kein Konfigurationswert wird zu Markup: `statementUrl`, `feedbackUrl`, `easyLanguageUrl` und `signLanguageUrl` akzeptieren nur absolute `http(s)`-/`mailto:`-URLs und relative Pfade (beim Rendern des Links erneut geprüft), `disclaimer` ist reiner Text, und das Panel entsteht über DOM-APIs, nie über `innerHTML`.
- Läuft unter einer strikten Content Security Policy ohne `'unsafe-inline'` oder `'unsafe-eval'` und unter Trusted Types mit einer Policy, die genau die Core-URL erlaubt — siehe [docs/csp.md](./docs/csp.md).
- Von den versionierten Pfaden des offiziellen CDN lädt der Loader den Core mit dem SRI-Digest seines eigenen Builds.
- Keine Secrets im Repository: `.env` ist git-ignoriert, `.env.example` dokumentiert die Variablen; npm-Publishing nutzt OIDC Trusted Publishing, kein npm-Token.

### Releases verifizieren

**npm-Paket.** Jedes Release seit 1.4.0 wird vom Release-Workflow dieses Repositorys über npm Trusted Publishing veröffentlicht, mit einer signierten [SLSA-Provenance](https://docs.npmjs.com/generating-provenance-statements)-Attestation, die Workflow-Lauf und Commit nennt.

```bash
# im eigenen Projekt, nach der Installation: Registry-Signaturen + Provenance-Attestations
npm audit signatures

# die Provenance einer Version
npm view @bauer-group/accessibility-widget@1.5.2 dist.attestations
```

**CDN-Dateien.** Jedes Release landet in einem unveränderlichen Verzeichnis, `…/accessibility-widget/<version>/`. Der Release-Deploy schreibt es einmal und verweigert das Überschreiben mit einem anderen Build; ausgeliefert wird es mit `Cache-Control: public, max-age=31536000, immutable`. Der floating Pfad `…/accessibility-widget/v2/` liefert immer das neueste `2.x`-Release, `…/accessibility-widget/v1/` das neueste `1.x`-Release. Für den Produktivbetrieb eine Version und ihre SRI-Digests pinnen ([docs/usage.md](./docs/usage.md#-deutsch), [docs/versioning.md](./docs/versioning.md#-deutsch)). Die Digests stehen als `integrity.json` im Versionsverzeichnis und im npm-Paket (`dist/integrity.json`); beide nennen dieselben Werte. Eine Datei selbst prüfen:

```bash
V=1.5.2
curl -s https://widgets.professional-hosting.com/accessibility-widget/$V/integrity.json
curl -s https://widgets.professional-hosting.com/accessibility-widget/$V/accessibility-widget-loader.min.js \
  | openssl dgst -sha384 -binary | openssl base64 -A   # = der sha384-…-Wert des Loaders ohne Präfix
```
