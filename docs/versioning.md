# Versioning & the CDN path scheme

<a id="english"></a>

> How releases are versioned via semantic-release and served through the dual immutable / floating CDN path scheme.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

## SemVer via semantic-release

The core is versioned **automatically**: every merge to `main` runs through [semantic-release](https://semantic-release.gitbook.io/), which derives the next [SemVer](https://semver.org/) version from the [Conventional Commits](https://www.conventionalcommits.org/) since the last release:

| Commit type                                                | Bump           | Example       |
| ---------------------------------------------------------- | -------------- | ------------- |
| `fix:` / `perf:` / `refactor:` / `revert:`                 | **patch**      | 1.0.5 → 1.0.6 |
| `feat:`                                                    | **minor**      | 1.0.5 → 1.1.0 |
| `feat!:` / `BREAKING CHANGE:`                              | **major**      | 1.0.5 → 2.0.0 |
| `docs:` / `chore:` / `test:` / `style:` / `build:` / `ci:` | — (no release) |               |

The scopes `demo`, `ci` and `deps` never release the widget, whatever the type (e.g. `fix(demo):`, `fix(deps):`) — only a breaking change still does. Rules: [semantic-release.json](../.github/config/release/semantic-release.json).

The same version is published to **npm** and deployed to the **CDN** — the npm version and the CDN path always carry the identical version number.

## The dual CDN path scheme

Every release is published under **two** roots:

| Path          | Example                          | Cache-Control                            | Purpose                                                |
| ------------- | -------------------------------- | ---------------------------------------- | ------------------------------------------------------ |
| **Immutable** | `…/accessibility-widget/2.x.y/…` | `public, max-age=31536000, immutable`    | **SRI-pinnable**, never changes                        |
| **Floating**  | `…/accessibility-widget/v2/…`    | `public, max-age=300, s-maxage=31536000` | auto patch/minor within the major; purged each release |

- **Immutable** `…/<x.y.z>/…` — content is frozen for that version. Safe to pin with SRI. Never overwritten. The deploy clears this path from the CDN cache once, so that a 404 cached before the release does not hide the files.
- **Floating** `…/v<major>/…` — always points at the newest release of that major. This path is cleared from the CDN cache on each release. **Do not** pin it with SRI (its content changes).
- A loader served from `…/v<major>/…` loads the core (since 2.0 with the widget CSS in it; 1.x also a stylesheet) from the immutable `…/<version>/…` directory of **its own** release, verified against the SRI hashes baked into it. A browser-cached older floating loader therefore never pairs with a newer core.

### Major versions

2.x is the current major: `…/v2/…` on the CDN, `^2` on npm. A release refreshes only the alias of its own major, so `…/v1/…` stays on the last 1.x release and never switches to 2.x by itself; move to `v2` deliberately with the [migration guide](./migration.md#upgrading-from-1x-to-20). The 1.x line gets no new features ([SECURITY.md](../SECURITY.md#supported-versions)). Pinning an immutable `…/<x.y.z>/…` path with its SRI hashes is the stable way on any major: those bytes never change.

### Which URL for what?

| Goal                                         | URL         | SRI?                             |
| -------------------------------------------- | ----------- | -------------------------------- |
| Stay current (patches applied automatically) | `…/v2/…`    | no                               |
| Reproducible + tamper-evident                | `…/2.x.y/…` | **yes** (required in production) |

## SRI (Subresource Integrity)

Each release carries an `integrity.json` next to the bundles (`2.x.y` is a placeholder for a real version). The floating [`…/v2/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json) always names the **current** version and its hashes — use it to fill in a pinned snippet:

```text
https://widgets.professional-hosting.com/accessibility-widget/2.x.y/integrity.json
```

```json
{
  "version": "2.x.y",
  "algorithm": "sha384",
  "files": {
    "accessibility-widget-loader.min.js": "sha384-…",
    "accessibility-widget-core.min.js": "sha384-…",
    "accessibility-widget-prepaint.min.js": "sha384-…",
    "i18n/fr.json": "sha384-…"
  },
  "styleHashes": ["sha256-…", "sha256-…", "sha256-…"]
}
```

`files` lists every shipped file, the locale packs included; `styleHashes` are the CSP hashes of the `<style>` fallbacks ([csp.md](./csp.md)). Up to 1.x `files` also listed `accessibility-widget.min.css`, and one `criticalCssHash` stood in for `styleHashes`.

**Rule:** only set SRI hashes against the immutable `…/<version>/…` URL. The loader hash goes into the `<script integrity>` attribute; the core hash goes (optionally) into `coreIntegrity` in the config (see [configuration.md](./configuration.md)). A hash pinned against the floating `v2` URL would break on the next patch.

## Upgrades

- Pinned to `v2` → nothing to do; patches/minors arrive automatically.
- Pinned to an immutable version → bump the URL **and** the SRI hashes to the new version (hashes from its `integrity.json`).
- Major change (`v1` → `v2`) → migrate deliberately with the [migration guide](./migration.md#upgrading-from-1x-to-20); every release's changes are in the [CHANGELOG](../CHANGELOG.md).

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Wie Releases per semantic-release versioniert und über das duale CDN-Pfadschema (immutable / floating) ausgeliefert werden.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

### SemVer via semantic-release

Der Core wird **automatisch** versioniert: Jeder Merge nach `main` läuft durch [semantic-release](https://semantic-release.gitbook.io/), das die nächste [SemVer](https://semver.org/)-Version aus den [Conventional Commits](https://www.conventionalcommits.org/) seit dem letzten Release ableitet:

| Commit-Typ                                                 | Bump             | Beispiel      |
| ---------------------------------------------------------- | ---------------- | ------------- |
| `fix:` / `perf:` / `refactor:` / `revert:`                 | **Patch**        | 1.0.5 → 1.0.6 |
| `feat:`                                                    | **Minor**        | 1.0.5 → 1.1.0 |
| `feat!:` / `BREAKING CHANGE:`                              | **Major**        | 1.0.5 → 2.0.0 |
| `docs:` / `chore:` / `test:` / `style:` / `build:` / `ci:` | — (kein Release) |               |

Die Scopes `demo`, `ci` und `deps` lösen nie ein Widget-Release aus, egal welcher Typ (z. B. `fix(demo):`, `fix(deps):`) — nur ein Breaking Change tut es weiterhin. Regeln: [semantic-release.json](../.github/config/release/semantic-release.json).

Dieselbe Version wird auf **npm** veröffentlicht und auf das **CDN** deployt — die npm-Version und der CDN-Pfad tragen stets dieselbe Versionsnummer.

### Das duale CDN-Pfadschema

Jedes Release wird unter **zwei** Roots veröffentlicht:

| Pfad          | Beispiel                         | Cache-Control                            | Zweck                                                       |
| ------------- | -------------------------------- | ---------------------------------------- | ----------------------------------------------------------- |
| **Immutable** | `…/accessibility-widget/2.x.y/…` | `public, max-age=31536000, immutable`    | **SRI-pinnbar**, ändert sich nie                            |
| **Floating**  | `…/accessibility-widget/v2/…`    | `public, max-age=300, s-maxage=31536000` | autom. Patch/Minor innerhalb des Majors; je Release gepurgt |

- **Immutable** `…/<x.y.z>/…` — der Inhalt ist für diese Version eingefroren. Sicher per SRI pinnbar. Wird nie überschrieben. Das Deploy leert diesen Pfad einmal im CDN-Cache, damit ein vor dem Release gecachter 404 die Dateien nicht verdeckt.
- **Floating** `…/v<major>/…` — zeigt stets auf das neueste Release dieses Majors. Dieser Pfad wird bei jedem Release im CDN-Cache geleert. **Nicht** per SRI pinnen (ihr Inhalt ändert sich).
- Ein von `…/v<major>/…` geladener Loader holt den Core (seit 2.0 mit dem Widget-CSS darin; 1.x zusätzlich ein Stylesheet) aus dem unveränderlichen `…/<version>/…`-Verzeichnis **seines eigenen** Releases, geprüft gegen die in ihn eingebackenen SRI-Hashes. Ein im Browser gecachter älterer Floating-Loader passt dadurch nie zu einem neueren Core.

#### Major-Versionen

2.x ist das aktuelle Major: `…/v2/…` auf dem CDN, `^2` auf npm. Ein Release aktualisiert nur den Alias seines eigenen Majors; `…/v1/…` bleibt also auf dem letzten Release von 1.x und wechselt nie von selbst auf 2.x. Wechsle bewusst auf `v2`, mit dem [Migrationsleitfaden](./migration.md#update-von-1x-auf-20). Die Linie 1.x bekommt keine neuen Features ([SECURITY.md](../SECURITY.md#unterstützte-versionen)). Ein unveränderlicher `…/<x.y.z>/…`-Pfad mit seinen SRI-Hashes ist in jedem Major der stabile Weg: Diese Bytes ändern sich nie.

#### Welche URL wofür?

| Ziel                                             | URL         | SRI?                                |
| ------------------------------------------------ | ----------- | ----------------------------------- |
| Aktuell bleiben (Patches automatisch angewendet) | `…/v2/…`    | nein                                |
| Reproduzierbar + manipulationssicher             | `…/2.x.y/…` | **ja** (in Produktion erforderlich) |

### SRI (Subresource Integrity)

Jedes Release trägt eine `integrity.json` neben den Bundles (`2.x.y` steht als Platzhalter für eine echte Version). Die gleitende [`…/v2/integrity.json`](https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json) nennt stets die **aktuelle** Version samt Hashes — daraus ein gepinntes Snippet befüllen:

```text
https://widgets.professional-hosting.com/accessibility-widget/2.x.y/integrity.json
```

```json
{
  "version": "2.x.y",
  "algorithm": "sha384",
  "files": {
    "accessibility-widget-loader.min.js": "sha384-…",
    "accessibility-widget-core.min.js": "sha384-…",
    "accessibility-widget-prepaint.min.js": "sha384-…",
    "i18n/fr.json": "sha384-…"
  },
  "styleHashes": ["sha256-…", "sha256-…", "sha256-…"]
}
```

`files` nennt jede ausgelieferte Datei, die Sprachpakete eingeschlossen; `styleHashes` sind die CSP-Hashes der `<style>`-Fallbacks ([csp.md](./csp.md#-deutsch)). Bis 1.x nannte `files` außerdem `accessibility-widget.min.css`, und ein `criticalCssHash` stand anstelle von `styleHashes`.

**Regel:** SRI-Hashes nur gegen die immutable `…/<version>/…`-URL setzen. Der Loader-Hash gehört in das `<script integrity>`-Attribut; der Core-Hash geht (optional) in `coreIntegrity` in der Config (siehe [configuration.md](./configuration.md)). Ein gegen die floating `v2`-URL gepinnter Hash würde beim nächsten Patch brechen.

### Upgrades

- Auf `v2` gepinnt → nichts zu tun; Patches/Minors kommen automatisch.
- Auf eine immutable Version gepinnt → die URL **und** die SRI-Hashes auf die neue Version anheben (Hashes aus deren `integrity.json`).
- Major-Wechsel (`v1` → `v2`) → bewusst migrieren, mit dem [Migrationsleitfaden](./migration.md#update-von-1x-auf-20); die Änderungen jedes Releases stehen im [CHANGELOG](../CHANGELOG.md).
