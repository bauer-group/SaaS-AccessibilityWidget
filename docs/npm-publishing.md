# npm Publishing

<a id="english"></a>

> How the single widget package reaches npm — one manual bootstrap, then automatic OIDC Trusted Publishing on every release.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

## What ships to npm

Exactly **one** package: **`@bauer-group/accessibility-widget`** (`packages/widget`).
The monorepo root (`@bauer-group/accessibility-widget-workspace`) and the demo are
`"private": true` and are **never** published — the root carries the CDN/deploy
tooling (it ships the widget to Cloudflare R2 instead). The seven framework
wrappers move to a dedicated integrations repo and publish from there.

## Auth model

| When              | Mechanism                          | Secret/Token                   |
| ----------------- | ---------------------------------- | ------------------------------ |
| **First publish** | local `npm publish` (interactive)  | your npm login (2FA / passkey) |
| **Every release** | CI via **OIDC Trusted Publishing** | none (OIDC `id-token`)         |

> **Why the first publish is manual:** npm Trusted Publishing can only publish a
> package that **already exists** on the registry, and its "Trusted Publisher"
> settings page only appears once the package is listed. So the very first
> publish lists the package once, locally. The version doesn't matter — real
> versions follow via OIDC (semantic-release's first release is `1.0.0`).

## 1. First-time bootstrap (one-time, local)

```bash
npm login                                   # browser auth (2FA / passkey)
pnpm publish:bootstrap -- --package @bauer-group/accessibility-widget
```

`publish:bootstrap` ([scripts/publish-bootstrap.mjs](../scripts/publish-bootstrap.mjs))
builds the package with pnpm and runs `npm publish` (you complete 2FA in the
browser). It publishes the current placeholder version by default; pass
`--version x.y.z` to pin a first version (reverted afterwards so the committed
version stays the CI-managed placeholder). The script is reusable for any future
workspace package.

## 2. Configure the Trusted Publisher (npmjs.com)

Open the package page → **Settings → Trusted Publisher** → add a GitHub Actions
publisher:

- **Repository:** `bauer-group/SaaS-AccessibilityWidget`
- **Workflow filename:** `nodejs-release.yml`
- **Environment:** _(leave empty, or `npm-publish` to bind publishing to the job's
  GitHub environment)_

## 3. Ongoing releases (automatic, no token)

Every semantic-release version bump runs the `publish-npm` job in
[`.github/workflows/nodejs-release.yml`](../.github/workflows/nodejs-release.yml):

```yaml
environment: npm-publish
permissions:
  contents: read
  id-token: write # OIDC trusted publishing — the only job holding it
...
run: npm publish --access public # no NODE_AUTH_TOKEN — OIDC
```

The job checks out the release tag, not the commit that started the run: the
package is built from exactly the tagged source, with the version that
semantic-release committed to `packages/widget/package.json`. If that version
differs from the release, the job stops before publishing.

The job is **not** `continue-on-error`: a failed publish turns the release run
red, so a tag without its npm package cannot go unnoticed. The CDN deploy is a
separate job that only needs the release job, so npm never blocks it.

A release needs a releasable commit (`fix`/`perf`/`refactor`/`revert` → patch,
`feat` → minor, breaking → major; scopes `demo`, `ci` and `deps` never
release, see `.github/config/release/semantic-release.json`). **Actions → 🚀
Release & NPM Publish → Run workflow** re-runs the release for `main`; it
releases only if `main` holds releasable commits since the last tag. There is
no force option: the house semantic-release action ignores its `force-release`
input while the repo config defines `releaseRules`.

The release job releases the commit that build and test checked
(`github.sha`), not the tip of `main` when the job starts. If `main` moved on
during the run, that commit is behind the branch: semantic-release releases
nothing and the run stays green, and the run of the latest push releases
instead. A push made with `GITHUB_TOKEN` (Dependabot auto-merges, CLA
signatures) or one that touches only `paths-ignore` paths starts no run of its
own; for it the `rerun-for-main` job starts a run for `main`.

## Stumbling blocks

- **The package must exist** before Trusted Publishing is configurable → hence the
  one-time local bootstrap.
- **`id-token: write`** is mandatory (OIDC + provenance).
- **Re-running the old failed publish job doesn't help** — it uses the workflow
  state from back then. After registering the Trusted Publisher, trigger a **new**
  release (a releasable commit, see above).
- **Omit `publishConfig.registry`** — `setup-node`'s `registry-url` routes the
  publish; a hard-coded registry would override it.
- The placeholder version can be deprecated once a real version is `latest`:
  ```bash
  npm deprecate @bauer-group/accessibility-widget@0.1.0 "placeholder — use the latest version"
  ```

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Wie das einzelne Widget-Package nach npm gelangt — ein manueller Bootstrap, danach automatisches OIDC Trusted Publishing bei jedem Release.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

### Was nach npm geht

Genau **ein** Package: **`@bauer-group/accessibility-widget`** (`packages/widget`).
Die Monorepo-Root (`@bauer-group/accessibility-widget-workspace`) und die Demo sind
`"private": true` und werden **nie** veröffentlicht — die Root trägt das CDN-/Deploy-
Tooling (sie liefert das Widget stattdessen nach Cloudflare R2 aus). Die sieben
Framework-Wrapper ziehen in ein eigenes Integrations-Repo um und publishen von dort.

### Auth-Modell

| Wann               | Mechanismus                        | Secret/Token                   |
| ------------------ | ---------------------------------- | ------------------------------ |
| **Erster Publish** | lokal `npm publish` (interaktiv)   | dein npm-Login (2FA / Passkey) |
| **Jedes Release**  | CI via **OIDC Trusted Publishing** | keines (OIDC `id-token`)       |

> **Warum der erste Publish manuell ist:** npm Trusted Publishing kann nur ein
> Package veröffentlichen, das auf der Registry **bereits existiert**, und seine
> "Trusted Publisher"-Einstellungsseite erscheint erst, sobald das Package gelistet
> ist. Daher listet der allererste Publish das Package einmalig, lokal. Die Version
> ist egal — echte Versionen folgen via OIDC (das erste Release von semantic-release
> ist `1.0.0`).

### 1. Erstmaliger Bootstrap (einmalig, lokal)

```bash
npm login                                   # browser auth (2FA / passkey)
pnpm publish:bootstrap -- --package @bauer-group/accessibility-widget
```

`publish:bootstrap` ([scripts/publish-bootstrap.mjs](../scripts/publish-bootstrap.mjs))
baut das Package mit pnpm und führt `npm publish` aus (2FA schließt du im Browser
ab). Es veröffentlicht standardmäßig die aktuelle Platzhalter-Version; mit
`--version x.y.z` pinnst du eine erste Version (danach zurückgesetzt, damit die
committete Version der CI-verwaltete Platzhalter bleibt). Das Script ist für jedes
künftige Workspace-Package wiederverwendbar.

### 2. Trusted Publisher konfigurieren (npmjs.com)

Package-Seite öffnen → **Settings → Trusted Publisher** → einen GitHub-Actions-
Publisher hinzufügen:

- **Repository:** `bauer-group/SaaS-AccessibilityWidget`
- **Workflow filename:** `nodejs-release.yml`
- **Environment:** _(leer lassen, oder `npm-publish`, um das Publishing an das
  GitHub-Environment des Jobs zu binden)_

### 3. Laufende Releases (automatisch, ohne Token)

Jeder semantic-release-Versionssprung führt den `publish-npm`-Job in
[`.github/workflows/nodejs-release.yml`](../.github/workflows/nodejs-release.yml) aus:

```yaml
environment: npm-publish
permissions:
  contents: read
  id-token: write # OIDC trusted publishing — the only job holding it
...
run: npm publish --access public # no NODE_AUTH_TOKEN — OIDC
```

Der Job checkt den Release-Tag aus, nicht den Commit, der den Lauf gestartet
hat: das Paket entsteht genau aus dem getaggten Stand, mit der Version, die
semantic-release in `packages/widget/package.json` committet hat. Weicht diese
Version vom Release ab, bricht der Job vor dem Publish ab.

Der Job ist **nicht** `continue-on-error`: ein fehlgeschlagenes Publish färbt
den Release-Lauf rot, ein Tag ohne npm-Paket bleibt also nicht unbemerkt. Das
CDN-Deploy ist ein eigener Job, der nur den Release-Job braucht — npm blockiert es
also nie.

Ein Release braucht einen releasefähigen Commit (`fix`/`perf`/`refactor`/`revert`
→ Patch, `feat` → Minor, Breaking → Major; die Scopes `demo`, `ci` und `deps`
releasen nie, siehe `.github/config/release/semantic-release.json`). **Actions →
🚀 Release & NPM Publish → Run workflow** startet das Release für `main` erneut;
es releast nur, wenn `main` seit dem letzten Tag releasefähige Commits enthält.
Eine Force-Option gibt es nicht: die Haus-Action für semantic-release ignoriert
ihren Input `force-release`, solange die Repo-Config `releaseRules` setzt.

Der Release-Job releast den Commit, den Build und Test geprüft haben
(`github.sha`), nicht die Spitze von `main` beim Start des Jobs. Ist `main`
während des Laufs weitergezogen, liegt dieser Commit hinter dem Branch:
semantic-release releast nichts, der Lauf bleibt grün, und stattdessen releast
der Lauf des letzten Pushs. Ein Push mit `GITHUB_TOKEN` (Dependabot-Auto-Merges,
CLA-Signaturen) oder einer, der nur Pfade aus `paths-ignore` ändert, startet
keinen eigenen Lauf; für ihn startet der Job `rerun-for-main` einen Lauf für
`main`.

### Stolpersteine

- **Das Package muss existieren**, bevor Trusted Publishing konfigurierbar ist →
  daher der einmalige lokale Bootstrap.
- **`id-token: write`** ist zwingend (OIDC + Provenance).
- **Den alten fehlgeschlagenen Publish-Job erneut laufen zu lassen hilft nicht** —
  er nutzt den Workflow-Stand von damals. Nach dem Registrieren des Trusted
  Publishers ein **neues** Release auslösen (releasefähiger Commit, siehe
  oben).
- **`publishConfig.registry` weglassen** — die `registry-url` von `setup-node`
  routet den Publish; eine hartkodierte Registry würde sie überschreiben.
- Die Platzhalter-Version kann deprecated werden, sobald eine echte Version
  `latest` ist:
  ```bash
  npm deprecate @bauer-group/accessibility-widget@0.1.0 "placeholder — use the latest version"
  ```
