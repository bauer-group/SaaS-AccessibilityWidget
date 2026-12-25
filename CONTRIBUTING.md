# Mitwirken

<a id="english"></a>

> How to contribute to the BAUER GROUP Accessibility Widget — CLA, setup, branch strategy, commits, bundle-size budget, i18n and releases.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

Thank you for wanting to contribute to the Accessibility Widget.

## License & Contributor License Agreement (CLA)

The widget is **dual-licensed** — GNU **AGPL-3.0-only** OR a commercial license (see [LICENSING.md](./LICENSING.md)). So that BAUER GROUP can also offer contributions under the commercial license, **every contributor must sign the [CLA](./CLA.md) once**. On your first pull request the CLA bot comments automatically; you sign directly in the PR via a comment:

> `I have read the CLA Document and I hereby sign the CLA`

Without a signature the PR cannot be merged. The grant is a **license, not** a copyright transfer — you keep all rights to your contribution.

## Setup

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
```

## Branch strategy

- `main` — release-ready; CI must be green
- Feature branches: `feat/<short-description>`, `fix/<short-description>`

## Commits (Conventional Commits, English, past tense)

```
type(scope): past-tense subject (max 50 chars)

Body: what was changed and why.

Closes #123
```

See the BAUER GROUP standards (`bg-commits.md`) for details.

## Pull Requests

- 1 PR = 1 logical change
- Tests for new features + regression tests for bug fixes
- Coverage ≥ 80 % for critical modules (widget loader, profiles, state)
- No new dependencies without justification (the widget must stay small)

## Testing locally

```bash
pnpm --filter @bauer-group/accessibility-widget test
pnpm test:browser   # Chromium, Firefox, WebKit — install the browsers first, see TESTING.md
pnpm --filter @bauer-group/accessibility-widget-demo dev
```

Test layers, helpers and the CI gates are described in [TESTING.md](./TESTING.md).

## Monorepo layout

This repo contains **only the core + the demo**:

| Zone                         | Content                    | Workspace? | Released?                 |
| ---------------------------- | -------------------------- | ---------- | ------------------------- |
| **Core** (`packages/widget`) | The actual widget          | ✅         | ✅ npm + CDN              |
| **Demo** (`apps/demo`)       | Live demo + scanner target | ✅         | ❌ private (GitHub Pages) |

The root scripts (`pnpm build`, `pnpm dev`, `pnpm test`, `pnpm typecheck`) run across **core + demo**.

> **Integrations have moved.** The framework wrappers (React/Vue/Angular/Svelte/Next/Nuxt/Astro) and the CMS/shop plugins (WordPress, TYPO3, Drupal, Shopify, Shopware, Magento) now live in their own repo: **[bauer-group/SaaS-AccessibilityWidgetIntegrations](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations)**. If you want to build or change an integration, work there — contract + guide in [docs/authoring-integrations.md](./docs/authoring-integrations.md).

## Bundle-size budget

The widget has **hard size budgets** (gzip, enforced by `scripts/measure-size.ts`). Current sizes:

- Loader: ~8.5 KB gzip
- Core: ~24 KB gzip (`de` and `en` and the widget CSS embedded — `accessibility-widget-core.min.js`)
- Locale packs: ~1–2 KB gzip each, at most 2.5 KB (`i18n/<code>.json`, one per further locale)

The budgets differ on purpose. The loader, which every page view loads, and the render-blocking prepaint script have budgets close to their size. The core loads only on demand, so its budget is a round cap that leaves room for new features; it still stops a stray dependency.

Every build prints the sizes at the end (`scripts/measure-size.ts`) and writes them to `packages/widget/dist/size.json`. Sizes quoted in README, docs or the demo must stay within 15 % of that file; `pnpm docs:check` (CI) fails otherwise. If you make a feature PR that exceeds the budget, a discussion is due **before** any code is merged.

## i18n (39 locales)

Policy: every official EU language ships. Other languages qualify with at least ~8 million speakers and a script that renders with the standard system fonts of current browsers; 15 of them have a locale so far, and [CONTRIBUTIONS-WANTED.md](./CONTRIBUTIONS-WANTED.md) names candidates for more. Currently supported (39 locales):
`de`, `en`, `fr`, `es`, `it`, `pl`, `tr`, `ar`, `zh`, `hi`, `pt`, `bn`, `ru`, `ja`, `ko`, `vi`, `fa`, `ur`, `th`, `id`, `he`, `nl`, `sv`, `cs`, `el`, `hu`, `ro`, `uk`, `lv`, `bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`.

**Translation quality:** `bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk` and `sl` (new in 1.7) are translated without native-speaker review — corrections welcome. No native-speaker review is on record for the other locales either, except `de` and `en` (the project's source languages) and `lv` (a community contribution); corrections are just as welcome there. See [CONTRIBUTIONS-WANTED.md](./CONTRIBUTIONS-WANTED.md).

RTL locales: `ar`, `fa`, `ur`, `he` (the panel flips automatically via `isRtl()`).

Add a new locale:

1. `packages/widget/src/types/locale.ts` — add the locale code to `SUPPORTED_LOCALES`
2. `packages/widget/src/i18n/` — new file `<code>.ts` following the pattern of `de.ts`, with every string of `en.ts` translated
3. `packages/widget/src/i18n/all.ts` — register it; the build writes its pack `dist/i18n/<code>.json` (only `de` and `en` are embedded in the core, `index.ts`)
4. `packages/widget/src/loader.ts` (`LABELS`, the FAB's name, in the order of `SUPPORTED_LOCALES`) and `packages/widget/src/util/language-names.ts` (the native name for the language switcher); `pnpm typecheck` fails until both have the locale
5. Tests: add the FAB name to `FAB_LABELS` in `packages/widget/test/loader.test.ts`. `test/i18n.test.ts` (missing strings, untranslated sentences) and the all-locales layout test in `test/browser/layout.browser.test.ts` pick the locale up by themselves
6. The demo's language lists: `apps/demo/src/main.ts` and `apps/demo/configuration.html`

## Accessibility self-test

This widget must **hold itself to its own standards**. Before every release:

- Test the demo manually with a screen reader (NVDA/VoiceOver)
- All features reachable by keyboard
- FAB + panel meet WCAG 2.1 AA contrast (4.5:1)

CI runs axe-core (WCAG 2.2 A/AA, EN 301 549 tags) on the FAB and the open panel in Chromium, Firefox and WebKit, and on every built demo page except the scanner target under `/test/` (`pnpm e2e:demo`); see [TESTING.md](./TESTING.md).

## Release (semantic-release, Conventional Commits)

The **core widget** `@bauer-group/accessibility-widget` is released automatically via [semantic-release](https://semantic-release.gitbook.io/) — driven by [Conventional Commits](https://www.conventionalcommits.org/). The demo and the monorepo root stay private (`"private": true`).

The seven JS integrations are **not** published from this repo — they have moved to [their own repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations) and get their own release pipeline there (npm, WordPress.org, Packagist, …).

### Process

1. **Commits following the Conventional Commits scheme** on `main` (or via PR). The type determines the SemVer bump: `fix:` / `perf:` / `refactor:` / `revert:` → patch, `feat:` → minor, `feat!:` / `BREAKING CHANGE:` → major. `docs:` / `chore:` / `test:` / `style:` / `build:` / `ci:` do not trigger a release. The scopes `demo`, `ci` and `deps` never release the widget, whatever the type (e.g. `fix(demo):`, `fix(deps):`) — only a breaking change still does. Rules: [.github/config/release/semantic-release.json](.github/config/release/semantic-release.json).
2. **CI handles the rest** ([.github/workflows/nodejs-release.yml](.github/workflows/nodejs-release.yml)): on push to `main`, build + test run, then semantic-release. It determines the next version from the commits, bumps `packages/widget/package.json`, writes the CHANGELOG, commits, tags `vX.Y.Z` and creates a GitHub release. The `publish-npm` job then publishes the core package **tokenless via OIDC Trusted Publishing** to npm (npm attaches a SLSA provenance attestation by itself, since the repo is public).
3. **CDN deploy** ([.github/workflows/deploy-cdn.yml](.github/workflows/deploy-cdn.yml)) runs as the `deploy-cdn` job of the release workflow, only when a new version was released: it builds that release tag and uploads it to the immutable `<x.y.z>/` path and the floating `v<major>/` alias (see [deploy/zones.json](deploy/zones.json)). The `<x.y.z>/` path is write-once — a deploy that would change an already-published version fails instead of overwriting it.

No manual versioning, no hand-written `version` commits — just clean Conventional Commits.

### Local dry run

```bash
pnpm cdn:build        # builds the widget incl. dist/integrity.json
pnpm cdn:deploy:dry   # shows what would be uploaded to the CDN paths (no writes)
```

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Wie Sie zum BAUER GROUP Accessibility Widget beitragen — CLA, Setup, Branch-Strategie, Commits, Bundle-Size-Budget, i18n und Releases.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Danke, dass Sie zum Accessibility Widget beitragen wollen.

### Lizenz & Contributor License Agreement (CLA)

Das Widget ist **dual-lizenziert** — GNU **AGPL-3.0-only** ODER eine kommerzielle Lizenz (siehe [LICENSING.md](./LICENSING.md)). Damit BAUER GROUP Beiträge auch unter der kommerziellen Lizenz anbieten kann, muss **jede:r Mitwirkende einmalig das [CLA](./CLA.md) signieren**. Beim ersten Pull Request kommentiert der CLA-Bot automatisch; signiert wird direkt im PR per Kommentar:

> `I have read the CLA Document and I hereby sign the CLA`

Ohne Signatur kann der PR nicht gemergt werden. Der Grant ist eine **Lizenz, keine** Copyright-Übertragung — du behältst alle Rechte an deinem Beitrag.

### Setup

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
```

### Branch-Strategie

- `main` — release-ready; CI muss grün sein
- Feature-Branches: `feat/<kurzbeschreibung>`, `fix/<kurzbeschreibung>`

### Commits (Conventional Commits, deutsch, past tense)

```
type(scope): past-tense subject (max 50 chars)

Body: was wurde geändert und warum.

Closes #123
```

Siehe BAUER-GROUP-Standards (`bg-commits.md`) für Details.

### Pull Requests

- 1 PR = 1 logische Änderung
- Tests für neue Features + Regressionstests für Bugfixes
- Coverage ≥ 80 % für kritische Module (Widget-Loader, Profile, State)
- Keine neuen Dependencies ohne Begründung (das Widget muss klein bleiben)

### Lokal testen

```bash
pnpm --filter @bauer-group/accessibility-widget test
pnpm test:browser   # Chromium, Firefox, WebKit — Browser vorher installieren, siehe TESTING.md
pnpm --filter @bauer-group/accessibility-widget-demo dev
```

Testebenen, Helper und die CI-Gates beschreibt [TESTING.md](./TESTING.md#-deutsch).

### Monorepo-Layout

Dieses Repo enthält **nur den Core + die Demo**:

| Zone                         | Inhalt                          | Workspace? | Released?                |
| ---------------------------- | ------------------------------- | ---------- | ------------------------ |
| **Core** (`packages/widget`) | Das eigentliche Widget          | ✅         | ✅ npm + CDN             |
| **Demo** (`apps/demo`)       | Live-Demo + Scanner-Zielscheibe | ✅         | ❌ privat (GitHub Pages) |

Die Root-Scripts (`pnpm build`, `pnpm dev`, `pnpm test`, `pnpm typecheck`) laufen über **Core + Demo**.

> **Integrationen sind umgezogen.** Die Framework-Wrapper (React/Vue/Angular/Svelte/Next/Nuxt/Astro) und die CMS-/Shop-Plugins (WordPress, TYPO3, Drupal, Shopify, Shopware, Magento) leben jetzt in einem eigenen Repo: **[bauer-group/SaaS-AccessibilityWidgetIntegrations](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations)**. Wer eine Integration bauen oder ändern will, arbeitet dort — Vertrag + Anleitung in [docs/authoring-integrations.md](./docs/authoring-integrations.md).

### Bundle-Size-Budget

Das Widget hat **harte Größenbudgets** (gzip, erzwungen von `scripts/measure-size.ts`). Aktuelle Größen:

- Loader: ~8,5 KB gzip
- Core: ~24 KB gzip (`de`, `en` und das Widget-CSS eingebettet — `accessibility-widget-core.min.js`)
- Sprachpakete: je ~1–2 KB gzip, höchstens 2,5 KB (`i18n/<code>.json`, eines je weiterer Locale)

Die Budgets unterscheiden sich mit Absicht. Der Loader, den jeder Seitenaufruf lädt, und das render-blockierende Prepaint-Skript haben Budgets knapp über ihrer Größe. Der Core lädt nur bei Bedarf; sein Budget ist deshalb eine runde Obergrenze mit Luft für neue Features, die trotzdem eine versehentlich eingebundene Abhängigkeit stoppt.

Jeder Build zeigt die Größen am Ende (`scripts/measure-size.ts`) und schreibt sie nach `packages/widget/dist/size.json`. In README, Doku oder Demo genannte Größen dürfen höchstens 15 % davon abweichen; sonst schlägt `pnpm docs:check` (CI) fehl. Wenn Sie einen Feature-PR machen, der das Budget überschreitet, ist eine Diskussion fällig, **bevor** Code gemergt wird.

### i18n (39 Locales)

Grundsatz: Alle EU-Amtssprachen sind enthalten. Weitere Sprachen kommen infrage, wenn sie mindestens ~8 Mio. Sprecher haben und ihre Schrift mit den Standard-Systemschriften aktueller Browser dargestellt wird; 15 davon haben bisher eine Locale, Kandidaten für weitere nennt [CONTRIBUTIONS-WANTED.md](./CONTRIBUTIONS-WANTED.md#-deutsch). Aktuell unterstützt (39 Locales):
`de`, `en`, `fr`, `es`, `it`, `pl`, `tr`, `ar`, `zh`, `hi`, `pt`, `bn`, `ru`, `ja`, `ko`, `vi`, `fa`, `ur`, `th`, `id`, `he`, `nl`, `sv`, `cs`, `el`, `hu`, `ro`, `uk`, `lv`, `bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`.

**Übersetzungsqualität:** `bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk` und `sl` (neu in 1.7) sind ohne Muttersprachler-Review übersetzt — Korrekturen willkommen. Auch für die übrigen Locales ist kein Muttersprachler-Review belegt, außer für `de` und `en` (die Ausgangssprachen des Projekts) und `lv` (ein Community-Beitrag); Korrekturen sind dort ebenso willkommen. Siehe [CONTRIBUTIONS-WANTED.md](./CONTRIBUTIONS-WANTED.md#-deutsch).

RTL-Locales: `ar`, `fa`, `ur`, `he` (Panel dreht automatisch via `isRtl()`).

Neue Locale hinzufügen:

1. `packages/widget/src/types/locale.ts` — Locale-Code in `SUPPORTED_LOCALES` aufnehmen
2. `packages/widget/src/i18n/` — neue Datei `<code>.ts` nach dem Muster von `de.ts`, mit allen Strings aus `en.ts` übersetzt
3. `packages/widget/src/i18n/all.ts` — registrieren; der Build schreibt sein Paket `dist/i18n/<code>.json` (nur `de` und `en` stecken im Core, `index.ts`)
4. `packages/widget/src/loader.ts` (`LABELS`, der Name des FAB, in der Reihenfolge von `SUPPORTED_LOCALES`) und `packages/widget/src/util/language-names.ts` (der Name in der eigenen Sprache für die Sprachauswahl); `pnpm typecheck` schlägt fehl, bis beide die Locale haben
5. Tests: den FAB-Namen in `FAB_LABELS` in `packages/widget/test/loader.test.ts` eintragen. `test/i18n.test.ts` (fehlende Strings, unübersetzte Sätze) und der Layout-Test über alle Locales in `test/browser/layout.browser.test.ts` erfassen die Locale von selbst
6. Die Sprachlisten der Demo: `apps/demo/src/main.ts` und `apps/demo/configuration.html`

### Accessibility-Eigentest

Dieses Widget muss sich **an den eigenen Standards messen lassen**. Vor jedem Release:

- Demo manuell mit Screenreader testen (NVDA/VoiceOver)
- Alle Features per Tastatur erreichbar
- FAB + Panel passen WCAG 2.1 AA Kontrast (4.5:1)

Die CI prüft FAB und geöffnetes Panel mit axe-core (Tags für WCAG 2.2 A/AA und EN 301 549) in Chromium, Firefox und WebKit, dazu jede gebaute Demo-Seite außer dem Scanner-Testziel unter `/test/` (`pnpm e2e:demo`); siehe [TESTING.md](./TESTING.md#-deutsch).

### Release (semantic-release, Conventional Commits)

Das **Core-Widget** `@bauer-group/accessibility-widget` wird automatisiert via [semantic-release](https://semantic-release.gitbook.io/) released — gesteuert durch [Conventional Commits](https://www.conventionalcommits.org/). Demo und Monorepo-Root bleiben privat (`"private": true`).

Die sieben JS-Integrationen werden **nicht** aus diesem Repo publiziert — sie sind in [ein eigenes Repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations) umgezogen und bekommen dort ihre eigene Release-Pipeline (npm, WordPress.org, Packagist, …).

#### Ablauf

1. **Commits nach Conventional-Commits-Schema** auf `main` (bzw. via PR). Der Type bestimmt den SemVer-Bump: `fix:` / `perf:` / `refactor:` / `revert:` → Patch, `feat:` → Minor, `feat!:` / `BREAKING CHANGE:` → Major. `docs:` / `chore:` / `test:` / `style:` / `build:` / `ci:` lösen kein Release aus. Die Scopes `demo`, `ci` und `deps` releasen das Widget nie, egal welcher Type (z. B. `fix(demo):`, `fix(deps):`) — nur ein Breaking Change tut es weiterhin. Regeln: [.github/config/release/semantic-release.json](.github/config/release/semantic-release.json).
2. **CI übernimmt den Rest** ([.github/workflows/nodejs-release.yml](.github/workflows/nodejs-release.yml)): bei Push auf `main` laufen Build + Test, dann semantic-release. Es ermittelt die nächste Version aus den Commits, bumpt `packages/widget/package.json`, schreibt das CHANGELOG, committet, taggt `vX.Y.Z` und legt ein GitHub-Release an. Der `publish-npm`-Job publiziert anschließend das Core-Paket **tokenlos via OIDC Trusted Publishing** nach npm (npm hängt dabei selbst eine SLSA-Provenance-Attestierung an, da das Repo öffentlich ist).
3. **CDN-Deploy** ([.github/workflows/deploy-cdn.yml](.github/workflows/deploy-cdn.yml)) läuft als `deploy-cdn`-Job des Release-Workflows, nur wenn eine neue Version released wurde: baut genau diesen Release-Tag und lädt ihn in den unveränderlichen `<x.y.z>/`-Pfad und den floatenden `v<major>/`-Alias (siehe [deploy/zones.json](deploy/zones.json)). Der `<x.y.z>/`-Pfad ist write-once — ein Deploy, der eine bereits veröffentlichte Version verändern würde, schlägt fehl, statt sie zu überschreiben.

Kein manuelles Versionieren, keine `version`-Commits von Hand — nur saubere Conventional Commits.

#### Lokaler Trockenlauf

```bash
pnpm cdn:build        # baut das Widget inkl. dist/integrity.json
pnpm cdn:deploy:dry   # zeigt, was in die CDN-Pfade hochgeladen würde (keine Writes)
```
