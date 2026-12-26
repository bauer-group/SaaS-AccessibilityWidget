# Testing-Strategie

<a id="english"></a>

> How the BAUER GROUP Accessibility Widget is tested — the unit project with its coverage gate, the real-browser project in three engines, the cross-origin CDN end-to-end check, how to run each locally and what CI gates on.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

## Overview

| Layer           | Runner                                                        | Location (`packages/widget/`)    | Command              |
| --------------- | ------------------------------------------------------------- | -------------------------------- | -------------------- |
| Unit            | Vitest project `unit`, jsdom                                  | `test/*.test.ts`                 | `pnpm test`          |
| Unit + coverage | same, with the v8 coverage thresholds                         | `test/*.test.ts`                 | `pnpm test:coverage` |
| Real browser    | Vitest project `browser`, Playwright: Chromium/Firefox/WebKit | `test/browser/*.browser.test.ts` | `pnpm test:browser`  |
| CDN end-to-end  | Playwright Chromium + two local HTTP servers                  | `scripts/e2e-cdn.ts`             | `pnpm e2e:cdn`       |
| Demo pages axe  | Playwright Chromium + axe-core, built `apps/demo/dist`        | `apps/demo/scripts/e2e-a11y.ts`  | `pnpm e2e:demo`      |
| Screen readers  | NVDA and VoiceOver on GitHub's runners, through Guidepup      | `scripts/e2e-screenreader.ts`    | workflow, by hand    |
| Deploy scripts  | `node:test`                                                   | `scripts/**/*.test.mjs` (root)   | `pnpm test:scripts`  |

All commands run from the repo root. Both Vitest projects live in [`packages/widget/vitest.config.ts`](packages/widget/vitest.config.ts). The demo has one check of its own, `e2e:demo` (below); its scanner target `/test/scanner-target.html` deliberately contains WCAG violations for external scanners (see [apps/demo/README.md](apps/demo/README.md)). The framework and CMS integrations are tested in their [own repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations).

## Unit project (jsdom)

- Logic tests: config resolution, state, loader, core API, panel rendering, events, i18n, feature modules.
- [`test/setup.ts`](packages/widget/test/setup.ts) installs a spec-compliant in-memory `localStorage` before every test and polyfills `PointerEvent`, `CSS.escape` and `innerText` (as the text content), which jsdom lacks.
- FAB, panel and reading aids live in the widget's shadow root (PLAT-04). [`test/ui.ts`](packages/widget/test/ui.ts) finds it (`widgetUi()`, `fabOf()`, `panelOf()`, `activeEl()` for focus inside it) and makes a fresh one (`makeUi()`), which the core tests hand over with `core.mount(root)`, as the loader does once the core has loaded.
- Platform APIs jsdom lacks or cannot drive for real (Web Speech, animation frames, Web Animations, media playback) are stubbed per test, e.g. in `reading-aids.test.ts` and `motion.test.ts`; [`test/speech-stub.ts`](packages/widget/test/speech-stub.ts) records the utterances of read aloud. The reading aids, the pause-animations feature and the text read aloud also run for real in the browser project.
- **Coverage gate:** `pnpm test:coverage` fails below the thresholds in `vitest.config.ts`. Only `src/i18n/**`, `src/styles/**`, `src/globals.d.ts` and `src/index.ts` are excluded (data, CSS strings, types, re-exports). Thresholds follow the rule written next to them; raise them as coverage grows, never lower them to get a change through.

## Browser project (Chromium, Firefox, WebKit)

`pnpm test:browser` builds `dist/` (esbuild only) and runs every `*.browser.test.ts` headless in all three engines via [`@vitest/browser-playwright`](https://vitest.dev/guide/browser/). The tests use the **built** loader and core: `dist/` is the project's `publicDir`, served unmodified, so the tests exercise what ships.

[`test/browser/helpers.ts`](packages/widget/test/browser/helpers.ts) provides the building blocks:

| Helper                            | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mountWidget(opts)`               | Fresh host page in a same-origin `<iframe>` with the documented loader tag; options for `config`, persisted `state`, host `head`/`body` markup, `lang`, `dir`, `viewport`, the prepaint script in `<head>` (`prepaint`) and a synchronous loader tag in `<head>` (`loaderInHead`). `host.headProbe` holds what `<html>` carried at the end of `<head>`, before the body was parsed, and the markup of `<head>`. Removed after the test. Its storage key (`host.storageKey`) is unique across test files, which run in parallel and share one `localStorage`. |
| `host.input`, `host.locate()`     | Real Playwright input (click, hover, keys) inside the host page; Playwright's locators enter the widget's open shadow root.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `host.ui`, `host.active()`        | The widget's shadow root (PLAT-04), where FAB (`host.fab`), panel (`host.panel()`) and reading aids live, and the focused element inside it (`document.activeElement` is the shadow host then). Hit tests use `host.ui.elementFromPoint()`: the document's retargets to the host.                                                                                                                                                                                                                                                                            |
| `host.openPanel()`                | Clicks the FAB, waits for the panel and for the widget CSS the core adopts into the shadow root.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `host.liveText()`                 | Current text of the panel's status live region.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `host.setViewport()`, `VIEWPORTS` | Resize the host page; the matrix 320×256, 375×667, 768×1024, 1280×505, 1366×768.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `runAxe(host, context, rules?)`   | axe-core inside the host page, limited to the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `EN-301-549` or to the axe `rules` given; waits for running transitions first.                                                                                                                                                                                                                                                                                                                                                                    |
| `insideViewport()`                | Whether a rect lies fully inside the host viewport.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `emulateMedia()`                  | Dark mode, forced colours, print or reduced motion for one test, via Playwright media emulation (custom browser command in `vitest.config.ts`).                                                                                                                                                                                                                                                                                                                                                                                                              |
| `stubSpeech(host)`                | Records read-aloud utterances in the host page instead of speaking them (headless engines have no dependable voices); the test ends them as an engine would.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `contrast()`                      | WCAG contrast ratio of two computed colours.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

The browser locale is pinned to `en-US`, so results do not depend on the machine's language.

**Style isolation (PLAT-04):** [`isolation.browser.test.ts`](packages/widget/test/browser/isolation.browser.test.ts) mounts the widget on a page whose CSS would wreck it (`!important` rules for `*`, `button`, `.aw-*`, `body > *`, `::part()`) and expects FAB and panel unchanged, a shadow host without a box and without parts, and host effects that change the page but not the widget's UI. [`clobbering.browser.test.ts`](packages/widget/test/browser/clobbering.browser.test.ts) adds page elements with the widget's IDs and a look-alike host with a declarative shadow root: the widget's ARIA relations must still point to its own elements.

**Accessibility gate (FEAT-11):** [`a11y.browser.test.ts`](packages/widget/test/browser/a11y.browser.test.ts) runs axe on the FAB and the open panel in 27 states, in all three engines: the languages `en`, `de`, `fr`, `ja` and the right-to-left `ar` and `he`; each contrast mode; dark mode; features on with steppers at their end and a profile pressed; every profile pressed; XL mode, also right to left; a tooltip opened by hover and one by focus; the read-aloud controls; the structure view (left to right, right to left, empty page); the footer with the host's links and disclaimer, in light and dark mode; and the full-screen sheet at 320×256 and 375×667. axe checks colour contrast only for text in view, so it runs again on every further screen of the scrolling panel. Any violation fails the run. No rule is disabled. A sanity test first proves that axe reports a violation planted inside the shadow root. The results are the automated evidence of the [Accessibility Conformance Report](docs/acr.md).

**Known defects** are pinned with `it.fails` and a comment naming the audit item. Such a test turns red as soon as the defect is fixed — then switch it back to `it`.

Failure screenshots land in `packages/widget/.vitest/` (git-ignored).

## CDN end-to-end (`e2e:cdn`)

[`scripts/e2e-cdn.ts`](packages/widget/scripts/e2e-cdn.ts) needs a built `dist/` (`pnpm build`) and builds nothing itself. It starts two `node:http` servers on different origins — a CDN stand-in serving `dist/` under the floating alias of the build's major (`/accessibility-widget/v<major>/`) and `/<version>/` with `Access-Control-Allow-Origin: *`, and a host whose pages contain only the documented loader tag — and checks in headless Chromium that clicking the FAB opens the panel, styled from the moment it opens and without a stylesheet request (the core carries the widget CSS), with no HTTP error, failed request, console error or `accessibility-widget:error` event. Scenarios: floating `v<major>/`, the SRI-pinned versioned snippet, the official CDN origin (routed to the local server) with the loader's baked SRI, and a tampered core that SRI must block. The `csp-*` scenarios serve the host page with a strict Content Security Policy and Trusted Types enforcement — nonce plus CDN origin, `'strict-dynamic'` with nonces only, the `<style>` fallbacks in `<head>` and in the shadow root allowed by the three `styleHashes` from `integrity.json` (constructed stylesheets removed from the document and from shadow roots), and a refused policy name with a default policy — and also expect no CSP violation, a styled FAB and a feature that applies (see [docs/csp.md](docs/csp.md)). Five scenarios open the panel in a language from a locale pack — French on the official origin, there also through `init()`, Arabic in the versioned snippet, Japanese and Hebrew under the nonce and `'strict-dynamic'` policies with the CDN in `connect-src` — and expect the pack from the core's directory, checked against the digest baked into the core. The `prepaint-*` scenarios add the prepaint script to `<head>` for a visitor with stored settings — both tags SRI-pinned to one version, and under the nonce-only policy — and expect the settings on `<html>` before the body is parsed and only the FAB rules added by the loader, to the shadow root. The `esm-*` scenarios have no loader tag: a module script calls `init()` from the built `dist/esm.js`, once with its defaults, where the loader must come from the official origin pinned with the digest baked into `esm.js`, and once with its own URL and a nonce under `'strict-dynamic'` and Trusted Types, where the loader must pass the nonce on to the core.

## Demo pages (`e2e:demo`)

[`apps/demo/scripts/e2e-a11y.ts`](apps/demo/scripts/e2e-a11y.ts) needs a built demo (`pnpm build`). It serves `apps/demo/dist` locally and runs axe (the same tags as the widget gate) on every page except `/test/`, in both page languages and both colour schemes, in headless Chromium. It fails on any violation, on two pages sharing a title (WCAG 2.4.2) and on a link to `/test/`. The scanner target itself must still be flagged by axe and keep its `noindex`. axe audits the widget's FAB in its open shadow root with the page; one run on the FAB alone proves that it reaches in.

## Screen readers (`screen-reader.yml`)

[`scripts/e2e-screenreader.ts`](packages/widget/scripts/e2e-screenreader.ts) walks through the FAB and the panel with a real screen reader, by keyboard, and compares what the reader says with the focused control: name, role and state of every stop, the dialog's name, the new value after a change by the visitor or by a script, headings, structure view, focus return and reset. [`screen-reader.yml`](.github/workflows/screen-reader.yml) runs it with NVDA in Chrome and Firefox and with VoiceOver in Safari and Playwright's WebKit, in about six minutes:

```bash
gh workflow run screen-reader.yml --ref main
```

- The summary of the run lists the failed checks; the transcript of each combination is an artifact of the run. Read it before you call a failure a defect: speech comes late or overlaps now and then, and a second run settles it.
- It is started by hand and does not gate releases. Run it before a release that changes the panel, and update the reader and browser versions in [docs/acr.md](docs/acr.md).
- The script takes over keyboard and focus, so do not run it with a reader on a machine you work on. `DRY=1` runs the same walk headless without a reader and without checks: `DRY=1 pnpm --filter @bauer-group/accessibility-widget exec tsx scripts/e2e-screenreader.ts chrome` (after `pnpm build`).
- It shows what is announced, not whether the panel is pleasant to use with a screen reader. JAWS, Narrator and screen readers on phones are not covered.

## Running locally

```bash
pnpm install
# once per machine: Playwright's browsers (Linux: add --with-deps)
pnpm --filter @bauer-group/accessibility-widget exec playwright install chromium firefox webkit

pnpm test               # unit project (fast)
pnpm test:coverage      # unit project + coverage thresholds (as in CI)
pnpm test:browser       # builds dist/, then Chromium + Firefox + WebKit
pnpm build && pnpm e2e:cdn
pnpm e2e:demo          # after pnpm build

# one engine only, or watch mode for unit tests
pnpm --filter @bauer-group/accessibility-widget test:browser --browser.name=chromium
pnpm --filter @bauer-group/accessibility-widget test:watch
```

## CI

[`nodejs-pr.yml`](.github/workflows/nodejs-pr.yml) and [`nodejs-release.yml`](.github/workflows/nodejs-release.yml) both call the reusable [`build-test.yml`](.github/workflows/build-test.yml), so they run the same gates in this order: lint, format check, typecheck, build, `test:coverage`, size budget, `pnpm check:package`, `pnpm docs:check`, Playwright browser install, `test:browser`, `e2e:cdn`, `e2e:demo`. A release is only cut when all of them pass. `docs:check` verifies the docs against the code (every `WidgetConfig` field documented in `docs/configuration.md` and the package README, English and German; every bundle size quoted in README, docs and demo within 15 % of `packages/widget/dist/size.json`), and a separate PR-only job checks the links of the Markdown docs with [lychee](https://github.com/lycheeverse/lychee-action) (exclusions in `.lycheeignore`).

## Expectations for contributions

- New feature: tests required; logic in the unit project, layout/focus/CSS/platform behaviour in the browser project.
- Bug fix: regression test required.
- New locale: at least one `i18n.test.ts` case.

## Manual checks before a release

Automation covers opening the panel, Escape with focus return, the focus order of the non-modal panel and use of the page while it is open, its anchoring to the FAB, the live region, the reading aids, the viewport matrix and axe on the widget UI. Still manual:

- [ ] Panel changed? Run the screen reader check ([above](#screen-readers-screen-readeryml)) and read its transcripts.
- [ ] Is `prefers-reduced-motion` respected?
- [ ] Does the RTL layout (`ar`, `he`) work?
- [ ] Does persistence survive a reload? (That `reset()` and the panel's reset button restore a fresh page is checked by `reset.browser.test.ts`.)
- [ ] Safari on macOS/iOS and a real mobile device (WebKit in CI is not Safari).

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Wie das BAUER GROUP Accessibility Widget getestet wird — das Unit-Projekt mit Coverage-Gate, das Echt-Browser-Projekt in drei Engines, der Cross-Origin-CDN-End-to-End-Check, wie man alles lokal ausführt und worauf die CI prüft.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

### Überblick

| Ebene           | Runner                                                        | Ort (`packages/widget/`)         | Befehl               |
| --------------- | ------------------------------------------------------------- | -------------------------------- | -------------------- |
| Unit            | Vitest-Projekt `unit`, jsdom                                  | `test/*.test.ts`                 | `pnpm test`          |
| Unit + Coverage | dasselbe, mit den v8-Coverage-Schwellen                       | `test/*.test.ts`                 | `pnpm test:coverage` |
| Echter Browser  | Vitest-Projekt `browser`, Playwright: Chromium/Firefox/WebKit | `test/browser/*.browser.test.ts` | `pnpm test:browser`  |
| CDN-End-to-End  | Playwright Chromium + zwei lokale HTTP-Server                 | `scripts/e2e-cdn.ts`             | `pnpm e2e:cdn`       |
| Demo-Seiten-axe | Playwright Chromium + axe-core, gebautes `apps/demo/dist`     | `apps/demo/scripts/e2e-a11y.ts`  | `pnpm e2e:demo`      |
| Screenreader    | NVDA und VoiceOver auf den Runnern von GitHub, über Guidepup  | `scripts/e2e-screenreader.ts`    | Workflow, von Hand   |
| Deploy-Skripte  | `node:test`                                                   | `scripts/**/*.test.mjs` (Root)   | `pnpm test:scripts`  |

Alle Befehle laufen im Repo-Root. Beide Vitest-Projekte stehen in [`packages/widget/vitest.config.ts`](packages/widget/vitest.config.ts). Die Demo hat eine eigene Prüfung, `e2e:demo` (unten); ihr Scanner-Testziel `/test/scanner-target.html` enthält bewusst WCAG-Verstöße für externe Scanner (siehe [apps/demo/README.md](apps/demo/README.md)). Die Framework- und CMS-Integrationen werden in ihrem [eigenen Repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations) getestet.

### Unit-Projekt (jsdom)

- Logik-Tests: Config-Auflösung, State, Loader, Core-API, Panel-Rendering, Events, i18n, Feature-Module.
- [`test/setup.ts`](packages/widget/test/setup.ts) installiert vor jedem Test ein spezifikationstreues In-Memory-`localStorage` und ergänzt `PointerEvent`, `CSS.escape` und `innerText` (als Textinhalt), die jsdom fehlen.
- FAB, Panel und Lesehilfen liegen im Shadow Root des Widgets (PLAT-04). [`test/ui.ts`](packages/widget/test/ui.ts) findet ihn (`widgetUi()`, `fabOf()`, `panelOf()`, `activeEl()` für den Fokus darin) und legt einen frischen an (`makeUi()`), den die Core-Tests mit `core.mount(root)` übergeben, wie es der Loader tut, sobald der Core geladen ist.
- Plattform-APIs, die jsdom fehlen oder die es nicht echt ausführt (Web Speech, Animation Frames, Web Animations, Medienwiedergabe), werden pro Test gestubbt, z. B. in `reading-aids.test.ts` und `motion.test.ts`; [`test/speech-stub.ts`](packages/widget/test/speech-stub.ts) zeichnet die Äußerungen der Vorlesefunktion auf. Die Lesehilfen, „Animationen pausieren“ und der vorgelesene Text laufen zusätzlich echt im Browser-Projekt.
- **Coverage-Gate:** `pnpm test:coverage` schlägt unterhalb der Schwellen in `vitest.config.ts` fehl. Ausgenommen sind nur `src/i18n/**`, `src/styles/**`, `src/globals.d.ts` und `src/index.ts` (Daten, CSS-Strings, Typen, Re-Exports). Die Schwellen folgen der Regel, die daneben steht; mit wachsender Coverage anheben, nie senken, um eine Änderung durchzubringen.

### Browser-Projekt (Chromium, Firefox, WebKit)

`pnpm test:browser` baut `dist/` (nur esbuild) und führt jede `*.browser.test.ts` headless in allen drei Engines über [`@vitest/browser-playwright`](https://vitest.dev/guide/browser/) aus. Die Tests nutzen den **gebauten** Loader und Core: `dist/` ist das `publicDir` des Projekts und wird unverändert ausgeliefert, getestet wird also, was ausgeliefert wird.

[`test/browser/helpers.ts`](packages/widget/test/browser/helpers.ts) liefert die Bausteine:

| Helper                            | Zweck                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mountWidget(opts)`               | Frische Host-Seite in einem same-origin-`<iframe>` mit dem dokumentierten Loader-Tag; Optionen für `config`, gespeicherten `state`, Host-Markup in `head`/`body`, `lang`, `dir`, `viewport`, das Prepaint-Skript im `<head>` (`prepaint`) und ein synchrones Loader-Tag im `<head>` (`loaderInHead`). `host.headProbe` hält fest, was `<html>` am Ende des `<head>` trug, bevor der Body geparst war, und das Markup des `<head>`. Wird nach dem Test entfernt. Sein Storage-Key (`host.storageKey`) ist über alle Testdateien eindeutig, die parallel laufen und sich ein `localStorage` teilen. |
| `host.input`, `host.locate()`     | Echte Playwright-Eingaben (Klick, Hover, Tasten) in der Host-Seite; die Locators von Playwright gehen in den offenen Shadow Root des Widgets hinein.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `host.ui`, `host.active()`        | Der Shadow Root des Widgets (PLAT-04), in dem FAB (`host.fab`), Panel (`host.panel()`) und Lesehilfen liegen, und das fokussierte Element darin (`document.activeElement` ist dann der Shadow-Host). Treffertests nutzen `host.ui.elementFromPoint()`: Der des Dokuments liefert den Host.                                                                                                                                                                                                                                                                                                        |
| `host.openPanel()`                | Klickt den FAB, wartet auf das Panel und auf das Widget-CSS, das der Core in den Shadow Root übernimmt.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `host.liveText()`                 | Aktueller Text der Status-Live-Region des Panels.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `host.setViewport()`, `VIEWPORTS` | Host-Seite skalieren; die Matrix 320×256, 375×667, 768×1024, 1280×505, 1366×768.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `runAxe(host, context, rules?)`   | axe-core in der Host-Seite, beschränkt auf die Tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `EN-301-549` oder auf die angegebenen axe-`rules`; wartet vorher laufende Transitions ab.                                                                                                                                                                                                                                                                                                                                                                                             |
| `insideViewport()`                | Ob ein Rechteck vollständig im Host-Viewport liegt.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `emulateMedia()`                  | Dark Mode, Forced Colors, Druck oder reduzierte Bewegung für einen Test, über die Medien-Emulation von Playwright (eigenes Browser-Kommando in `vitest.config.ts`).                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `stubSpeech(host)`                | Zeichnet die Äußerungen der Vorlesefunktion in der Host-Seite auf, statt sie zu sprechen (Headless-Engines haben keine verlässlichen Stimmen); der Test beendet sie wie eine Engine.                                                                                                                                                                                                                                                                                                                                                                                                              |
| `contrast()`                      | WCAG-Kontrastverhältnis zweier berechneter Farben.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Die Browser-Locale ist auf `en-US` festgelegt, damit Ergebnisse nicht von der Systemsprache abhängen.

**Style-Isolation (PLAT-04):** [`isolation.browser.test.ts`](packages/widget/test/browser/isolation.browser.test.ts) bindet das Widget in eine Seite ein, deren CSS es zerlegen würde (`!important`-Regeln für `*`, `button`, `.aw-*`, `body > *`, `::part()`), und erwartet FAB und Panel unverändert, einen Shadow-Host ohne Box und ohne Parts und Host-Effekte, die die Seite verändern, aber nicht die Oberfläche des Widgets. [`clobbering.browser.test.ts`](packages/widget/test/browser/clobbering.browser.test.ts) ergänzt Seitenelemente mit den IDs des Widgets und einen nachgeahmten Host mit deklarativem Shadow Root: Die ARIA-Beziehungen des Widgets müssen weiter auf seine eigenen Elemente zeigen.

**Barrierefreiheits-Gate (FEAT-11):** [`a11y.browser.test.ts`](packages/widget/test/browser/a11y.browser.test.ts) prüft FAB und offenes Panel mit axe in 27 Zuständen, in allen drei Engines: die Sprachen `en`, `de`, `fr`, `ja` und die rechtsläufigen `ar` und `he`; jeden Kontrastmodus; Dark Mode; eingeschaltete Funktionen mit Steppern am Anschlag und gedrücktem Profil; alle Profile gedrückt; XL-Modus, auch rechts nach links; einen per Hover und einen per Fokus geöffneten Tooltip; die Vorlese-Steuerung; die Strukturansicht (links nach rechts, rechts nach links, leere Seite); den Footer mit den Links der Host-Seite und Hinweis, im hellen und im Dark Mode; und das Vollbild-Sheet bei 320×256 und 375×667. axe prüft Farbkontraste nur für sichtbaren Text, deshalb läuft die Prüfung auf jedem weiteren Bildschirm des scrollenden Panels erneut. Jeder Verstoß lässt den Lauf scheitern. Keine Regel ist abgeschaltet. Ein Plausibilitätstest weist vorher nach, dass axe einen im Shadow Root platzierten Verstoß meldet. Die Ergebnisse sind der automatisierte Nachweis des [Konformitätsberichts (ACR)](docs/acr.md#-deutsch).

**Bekannte Fehler** sind mit `it.fails` und einem Kommentar mit der Audit-ID markiert. Ein solcher Test wird rot, sobald der Fehler behoben ist — dann zurück auf `it` stellen.

Fehler-Screenshots landen in `packages/widget/.vitest/` (git-ignoriert).

### CDN-End-to-End (`e2e:cdn`)

[`scripts/e2e-cdn.ts`](packages/widget/scripts/e2e-cdn.ts) braucht ein gebautes `dist/` (`pnpm build`) und baut selbst nichts. Es startet zwei `node:http`-Server auf verschiedenen Origins — einen CDN-Ersatz, der `dist/` unter dem gleitenden Alias des Majors des Builds (`/accessibility-widget/v<major>/`) und `/<version>/` mit `Access-Control-Allow-Origin: *` ausliefert, und einen Host, dessen Seiten nur das dokumentierte Loader-Tag enthalten — und prüft in headless Chromium, dass ein Klick auf den FAB das Panel öffnet, gestylt vom ersten Moment an und ohne Stylesheet-Request (der Core bringt das Widget-CSS mit), ohne HTTP-Fehler, fehlgeschlagene Requests, Konsolenfehler oder `accessibility-widget:error`-Event. Szenarien: floating `v<major>/`, das SRI-gepinnte Versions-Snippet, der offizielle CDN-Origin (auf den lokalen Server geroutet) mit dem eingebackenen SRI des Loaders und ein manipulierter Core, den SRI blockieren muss. Die `csp-*`-Szenarien liefern die Host-Seite mit strikter Content Security Policy und Trusted Types aus — Nonce plus CDN-Origin, `'strict-dynamic'` nur mit Nonces, die `<style>`-Fallbacks im `<head>` und im Shadow Root über die drei `styleHashes` aus `integrity.json` (konstruierte Stylesheets im Dokument und in Shadow Roots entfernt) und ein abgelehnter Policy-Name mit Default-Policy — und erwarten zusätzlich keine CSP-Verletzung, einen gestylten FAB und ein Feature, das greift (siehe [docs/csp.md](docs/csp.md#-deutsch)). Fünf Szenarien öffnen das Panel in einer Sprache aus einem Sprachpaket — Französisch auf dem offiziellen Origin, dort auch über `init()`, Arabisch im Versions-Snippet, Japanisch und Hebräisch unter den Policies mit Nonce und `'strict-dynamic'`, mit dem CDN in `connect-src` — und erwarten das Paket aus dem Verzeichnis des Cores, geprüft gegen den in den Core eingebackenen Digest. Die `prepaint-*`-Szenarien setzen für Besucher:innen mit gespeicherten Einstellungen das Prepaint-Skript in den `<head>` — beide Tags per SRI auf eine Version gepinnt, und unter der Policy nur mit Nonces — und erwarten die Einstellungen auf `<html>`, bevor der Body geparst ist, und vom Loader nur die FAB-Regeln, im Shadow Root. Die `esm-*`-Szenarien haben kein Loader-Tag: Ein Modul-Skript ruft `init()` aus dem gebauten `dist/esm.js` auf, einmal mit seinen Standardwerten, wobei der Loader vom offiziellen Origin kommen muss, gepinnt mit dem in `esm.js` eingebackenen Digest, und einmal mit eigener URL und Nonce unter `'strict-dynamic'` und Trusted Types, wobei der Loader die Nonce an den Core weiterreichen muss.

### Demo-Seiten (`e2e:demo`)

[`apps/demo/scripts/e2e-a11y.ts`](apps/demo/scripts/e2e-a11y.ts) braucht eine gebaute Demo (`pnpm build`). Es liefert `apps/demo/dist` lokal aus und prüft jede Seite außer `/test/` mit axe (dieselben Tags wie das Widget-Gate), in beiden Seitensprachen und beiden Farbschemata, in Headless-Chromium. Es schlägt fehl bei jedem Verstoß, bei zwei Seiten mit demselben Titel (WCAG 2.4.2) und bei einem Link auf `/test/`. Das Scanner-Testziel selbst muss weiterhin von axe beanstandet werden und sein `noindex` behalten. axe prüft den FAB des Widgets in seinem offenen Shadow Root mit der Seite; ein Lauf nur auf dem FAB weist nach, dass es hineinreicht.

### Screenreader (`screen-reader.yml`)

[`scripts/e2e-screenreader.ts`](packages/widget/scripts/e2e-screenreader.ts) geht mit einem echten Screenreader und der Tastatur durch FAB und Panel und vergleicht die Ansage mit dem fokussierten Element: Name, Rolle und Zustand an jeder Station, der Name des Dialogs, der neue Wert nach einer Änderung durch Besuchende oder ein Skript, Überschriften, Strukturansicht, Fokus-Rückgabe und Zurücksetzen. [`screen-reader.yml`](.github/workflows/screen-reader.yml) startet es mit NVDA in Chrome und Firefox und mit VoiceOver in Safari und Playwrights WebKit, in etwa sechs Minuten:

```bash
gh workflow run screen-reader.yml --ref main
```

- Die Zusammenfassung des Laufs nennt die fehlgeschlagenen Prüfungen; das Protokoll jeder Kombination hängt als Artefakt am Lauf. Erst das Protokoll lesen, dann von einem Fehler sprechen: Ansagen kommen gelegentlich zu spät oder überlagern sich, ein zweiter Lauf klärt das.
- Der Workflow wird von Hand gestartet und blockiert kein Release. Vor einem Release starten, das das Panel ändert, und danach die Versionen von Screenreader und Browser in [docs/acr.md](docs/acr.md) aktualisieren.
- Das Skript übernimmt Tastatur und Fokus, also nicht mit Screenreader auf einem Rechner starten, an dem gerade jemand arbeitet. `DRY=1` führt denselben Ablauf headless ohne Screenreader und ohne Prüfungen aus: `DRY=1 pnpm --filter @bauer-group/accessibility-widget exec tsx scripts/e2e-screenreader.ts chrome` (nach `pnpm build`).
- Es zeigt, was angesagt wird, nicht ob sich das Panel mit einem Screenreader angenehm bedienen lässt. JAWS, Narrator und Screenreader auf Smartphones sind nicht abgedeckt.

### Lokal ausführen

```bash
pnpm install
# einmal pro Rechner: die Browser von Playwright (Linux: --with-deps ergänzen)
pnpm --filter @bauer-group/accessibility-widget exec playwright install chromium firefox webkit

pnpm test               # Unit-Projekt (schnell)
pnpm test:coverage      # Unit-Projekt + Coverage-Schwellen (wie in der CI)
pnpm test:browser       # baut dist/, dann Chromium + Firefox + WebKit
pnpm build && pnpm e2e:cdn
pnpm e2e:demo          # nach pnpm build

# nur eine Engine, oder Watch-Modus für Unit-Tests
pnpm --filter @bauer-group/accessibility-widget test:browser --browser.name=chromium
pnpm --filter @bauer-group/accessibility-widget test:watch
```

### CI

[`nodejs-pr.yml`](.github/workflows/nodejs-pr.yml) und [`nodejs-release.yml`](.github/workflows/nodejs-release.yml) rufen beide den wiederverwendbaren Workflow [`build-test.yml`](.github/workflows/build-test.yml) auf und prüfen so dieselben Gates in dieser Reihenfolge: Lint, Format-Check, Typecheck, Build, `test:coverage`, Size-Budget, `pnpm check:package`, `pnpm docs:check`, Installation der Playwright-Browser, `test:browser`, `e2e:cdn`, `e2e:demo`. Ein Release entsteht nur, wenn alle bestehen. `docs:check` gleicht die Doku mit dem Code ab (jedes `WidgetConfig`-Feld in `docs/configuration.md` und im Package-README dokumentiert, Englisch und Deutsch; jede in README, Doku und Demo genannte Bundle-Größe höchstens 15 % neben `packages/widget/dist/size.json`), und ein eigener, nur für PRs laufender Job prüft die Links der Markdown-Doku mit [lychee](https://github.com/lycheeverse/lychee-action) (Ausnahmen in `.lycheeignore`).

### Erwartung an Beiträge

- Neues Feature: Tests erforderlich; Logik im Unit-Projekt, Layout/Fokus/CSS/Plattform-Verhalten im Browser-Projekt.
- Bugfix: Regressionstest erforderlich.
- Neue Locale: mindestens ein `i18n.test.ts`-Case.

### Manuelle Prüfungen vor einem Release

Automatisiert sind das Öffnen des Panels, Escape mit Fokus-Rückgabe, die Fokusreihenfolge des nicht-modalen Panels und die Bedienung der Seite, während es offen ist, seine Verankerung am FAB, die Live-Region, die Lesehilfen, die Viewport-Matrix und axe auf der Widget-UI. Weiterhin manuell:

- [ ] Panel geändert? Die Screenreader-Prüfung ([oben](#screenreader-screen-readeryml)) starten und ihre Protokolle lesen.
- [ ] Wird `prefers-reduced-motion` respektiert?
- [ ] Funktioniert das RTL-Layout (`ar`, `he`)?
- [ ] Übersteht die Persistenz einen Reload? (Dass `reset()` und der Reset-Button im Panel eine frische Seite herstellen, prüft `reset.browser.test.ts`.)
- [ ] Safari auf macOS/iOS und ein echtes Mobilgerät (WebKit in der CI ist kein Safari).
