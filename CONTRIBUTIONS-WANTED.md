# Wo Ihr Beitrag am meisten bewirkt

<a id="english"></a>

> The three areas where your real-world expertise (a11y testing, international legal contexts, real shop/CMS setups) makes the biggest difference.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

The widget has a solid technical foundation. In **three areas** your hands-on knowledge (a11y testing, international legal jurisdictions, real-world shop/CMS setups) makes the decisive difference.

---

## 🟢 Contribution 1 — Native review of the i18n locales or additional locales

**File**: `packages/widget/src/i18n/` (one file per locale, then import in `all.ts`)

**Currently supported** (39: every official EU language plus 15 other languages with at least ~8 million speakers each): `de`, `en`, `fr`, `es`, `it`, `pl`, `tr`, `ar`, `zh`, `hi`, `pt`, `bn`, `ru`, `ja`, `ko`, `vi`, `fa`, `ur`, `th`, `id`, `he`, `nl`, `sv`, `cs`, `el`, `hu`, `ro`, `uk`, `lv`, `bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`.

**Where you have impact**:

1. **Native review** of every locale except `de`, `en` and `lv`: none of them has a native-speaker review on record. The ten EU languages added in 1.7 — `bg` (Bulgarian), `hr` (Croatian), `da` (Danish), `et` (Estonian), `fi` (Finnish), `ga` (Irish), `lt` (Lithuanian), `mt` (Maltese), `sk` (Slovak), `sl` (Slovenian) — are translated without native-speaker review; corrections welcome. A11y terminology ("screen reader", "focus ring", "contrast mode", "reading mask", "structure navigation") has an established form in every language that only a native speaker with a11y experience reliably gets right. Patch PRs for individual strings are welcome.
2. **Further languages with > 8 million speakers** have no locale yet, for example `ta` (Tamil), `te` (Telugu), `mr` (Marathi), `gu` (Gujarati), `pa` (Punjabi), `ms` (Malay), `ha` (Hausa), `yo` (Yoruba), `sw` (Swahili), `my` (Burmese) and `am` (Amharic). Some of their scripts (Tamil, Telugu, Gujarati, Gurmukhi, Myanmar, Ethiopic) need a check first that they render with the standard system fonts of current browsers.

**Effort**: ~30 minutes for a native review per locale, ~45 minutes for a new locale file (all strings, 1:1 port from `de.ts` or `en.ts`).

**Template**:

```ts
// packages/widget/src/i18n/nl.ts
import type { Translation } from './types.js';

export const nl: Translation = {
  title: 'Toegankelijkheidsinstellingen',
  close: 'Sluiten',
  // … übersetzen Sie die Strings aus de.ts
};
```

Register it as [CONTRIBUTING.md](./CONTRIBUTING.md) describes (locale list, `all.ts`, FAB name, native name); the tests in `test/i18n.test.ts` pick it up by themselves.

**Trade-offs**: The 20 locales added under the 8-million rule and the ten EU languages added in 1.7 were translated without native-speaker review, and none is on record for `fr`, `es`, `it`, `pl`, `tr` and `ar` either — technical terms preserve meaning but are not guaranteed to be idiomatic. This is exactly where your contribution helps the most.

---

## 🟢 Contribution 2 — New framework/platform integration

**Repo**: [bauer-group/SaaS-AccessibilityWidgetIntegrations](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations) (`packages/js`, `packages/cms`, `packages/shop`) — guide in [docs/authoring-integrations.md](./docs/authoring-integrations.md)

**Currently present**:

- **JS frameworks** (7): React, Vue, Angular, Svelte, Next.js, Nuxt, Astro
- **CMS** (3): WordPress, TYPO3, Drupal
- **Shops** (3): Shopify, Shopware, Magento

**Possible additions**:

| Target                                         | Why it makes sense                          | Effort                       |
| ---------------------------------------------- | ------------------------------------------- | ---------------------------- |
| **Remix** / **SolidStart** / **Qwik**          | Growing meta-frameworks                     | 30 min (template: React)     |
| **SvelteKit** (separate from Svelte)           | SSR routing differs                         | 30 min                       |
| **Laravel** Blade component                    | Largest PHP framework community             | 60 min (template: TYPO3-PHP) |
| **Symfony** Twig extension                     | Enterprise PHP                              | 60 min                       |
| **Rails** Engine / Hotwire Stimulus            | Rails community has an a11y gap             | 90 min                       |
| **Django** template tag                        | Python web dev, surprisingly large segment  | 60 min                       |
| **Hugo** / **Eleventy** / **Jekyll** shortcode | Static-site generators are often overlooked | 20 min                       |
| **Joomla** / **Craft CMS**                     | Traditional CMS niches                      | 60 min                       |

**Pattern** (JS): the wrappers share the generated `loadWidget()` and only connect it to their framework — look at `packages/js/react/src/AccessibilityWidget.tsx` in the [integrations repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations) and port the pattern.

**Trade-offs**:

- Peer dependency vs. bundled: we peer the host framework deps (smaller bundle)
- SSR safety: the widget is client-side — always use `typeof window` guards

---

## 🟢 Contribution 3 — Refine accessibility profiles

**File**: `packages/widget/src/types/widget.ts` — the `PROFILES` object

There are currently 5 profiles, named for what they do (since 2.0): `easierToSee`, `easierToOperate`, `easierToRead`, `reduceMotion`, `fewerDistractions`. Each is an **opinion**: which features get activated automatically + which levels are set?

**What you can bring**:

If you work daily with affected users (occupational therapy, support group, rehab clinic, association for the blind…), **you know better than we do** which feature combination really helps.

**Examples of open questions**:

- **`easierToRead`**: `dyslexiaFont` is a "readable font" switch (Atkinson Hyperlegible where installed, else Verdana) since 1.6 — dedicated dyslexia fonts such as OpenDyslexic have no proven benefit. Which typeface helps your users most?
- **`fewerDistractions`**: `readingMask` (dimmed rest) — cure or crutch?
- **Missing a profile?** Name it for what it does, not for a condition, e.g. `largerTargets` (larger click targets, not just `bigCursor`)

**Trade-off**: Every additional profile increases the cognitive load in the panel. The limit is ~8 profiles — beyond that it feels overloaded.

**Patch form**:

```ts
export const PROFILES: Record<ProfileId, ProfilePreset> = {
  // existierende …
  largeText: {
    features: {
      fontSize: true,
      contrast: true,
      focusOutline: true,
      // TODO: Ihre Einschätzung — was noch?
    },
    fontSizeLevel: 1.6,
    contrastMode: 'high',
  },
};
```

Plus extend PROFILE_IDS in `widget.ts` and the translations in `i18n/*.ts`.

---

## How to contribute

1. Branch: `feat/i18n-<code>` or `feat/integration-<target>` or `feat/profile-<id>`
2. Add code, write tests/snapshot
3. Check the bundle-size budget (`pnpm --filter @bauer-group/accessibility-widget size`)
4. PR with brief context: **why** this locale/integration/profile?
5. On your first PR, sign the **[CLA](./CLA.md)** (the bot prompts automatically) — required because of the dual licensing (AGPL-3.0 / commercial). This does not apply to integrations: they are MIT-licensed (the Drupal module GPL-2.0-or-later) and only need [signed-off commits](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/CLA.md).

Each of these contributions makes the widget better for real users — and that is exactly the difference between a "1-click compliance overlay" and a **real** accessibility tool.

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Die drei Stellen, an denen Ihr Praxis-Wissen (A11y-Testing, internationale Rechtsräume, realweltliche Shop/CMS-Setups) den entscheidenden Unterschied macht.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Das Widget hat eine solide technische Basis. An **drei Stellen** macht Ihr Praxis-Wissen (A11y-Testing, internationale Rechtsräume, realweltliche Shop/CMS-Setups) den entscheidenden Unterschied.

---

### 🟢 Beitrag 1 — Native-Review der i18n-Locales oder zusätzliche Locales

**Datei**: `packages/widget/src/i18n/` (pro Locale eine Datei, dann Import in `all.ts`)

**Aktuell unterstützt** (39: alle EU-Amtssprachen plus 15 weitere Sprachen mit jeweils mindestens ~8 Mio. Sprechern): `de`, `en`, `fr`, `es`, `it`, `pl`, `tr`, `ar`, `zh`, `hi`, `pt`, `bn`, `ru`, `ja`, `ko`, `vi`, `fa`, `ur`, `th`, `id`, `he`, `nl`, `sv`, `cs`, `el`, `hu`, `ro`, `uk`, `lv`, `bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`.

**Wo Sie Wirkung haben**:

1. **Native-Review** aller Locales außer `de`, `en` und `lv`: Für keine von ihnen ist ein Muttersprachler-Review belegt. Die zehn in 1.7 hinzugekommenen EU-Sprachen — `bg` (Bulgarisch), `hr` (Kroatisch), `da` (Dänisch), `et` (Estnisch), `fi` (Finnisch), `ga` (Irisch), `lt` (Litauisch), `mt` (Maltesisch), `sk` (Slowakisch), `sl` (Slowenisch) — sind ohne Muttersprachler-Review übersetzt; Korrekturen willkommen. A11y-Fachterminologie („Screenreader", „Fokusrahmen", „Kontrastmodus", „Lesemaske", „Strukturnavigation") hat in jeder Sprache eine etablierte Form, die nur ein Muttersprachler mit A11y-Erfahrung sicher trifft. Patch-PRs für einzelne Strings sind willkommen.
2. **Weitere Sprachen mit > 8 Mio. Sprechern** haben noch keine Locale, zum Beispiel `ta` (Tamil), `te` (Telugu), `mr` (Marathi), `gu` (Gujarati), `pa` (Punjabi), `ms` (Malaiisch), `ha` (Hausa), `yo` (Yoruba), `sw` (Swahili), `my` (Burmesisch) und `am` (Amharisch). Bei einigen ihrer Schriften (Tamil, Telugu, Gujarati, Gurmukhi, Myanmar, Äthiopisch) ist vorher zu prüfen, ob sie mit den Standard-Systemschriften aktueller Browser dargestellt werden.

**Aufwand**: ~30 Minuten für native Review je Locale, ~45 Minuten für eine neue Locale-Datei (alle Strings, 1:1 Port von `de.ts` oder `en.ts`).

**Template**:

```ts
// packages/widget/src/i18n/nl.ts
import type { Translation } from './types.js';

export const nl: Translation = {
  title: 'Toegankelijkheidsinstellingen',
  close: 'Sluiten',
  // … übersetzen Sie die Strings aus de.ts
};
```

Registrieren, wie es [CONTRIBUTING.md](./CONTRIBUTING.md#-deutsch) beschreibt (Locale-Liste, `all.ts`, FAB-Name, Name in der eigenen Sprache); die Tests in `test/i18n.test.ts` erfassen sie von selbst.

**Trade-offs**: Die 20 unter der 8-Millionen-Regel hinzugekommenen Locales und die zehn in 1.7 hinzugekommenen EU-Sprachen entstanden ohne Muttersprachler-Review, und auch für `fr`, `es`, `it`, `pl`, `tr` und `ar` ist keins belegt — Fachtermini sind sinnerhaltend, aber nicht garantiert idiomatisch. Genau hier hilft Ihr Beitrag am meisten.

---

### 🟢 Beitrag 2 — Neues Framework-/Plattform-Integration

**Repo**: [bauer-group/SaaS-AccessibilityWidgetIntegrations](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations) (`packages/js`, `packages/cms`, `packages/shop`) — Anleitung in [docs/authoring-integrations.md](./docs/authoring-integrations.md)

**Aktuell vorhanden**:

- **JS-Frameworks** (7): React, Vue, Angular, Svelte, Next.js, Nuxt, Astro
- **CMS** (3): WordPress, TYPO3, Drupal
- **Shops** (3): Shopify, Shopware, Magento

**Mögliche Ergänzungen**:

| Target                                         | Warum sinnvoll                             | Aufwand                     |
| ---------------------------------------------- | ------------------------------------------ | --------------------------- |
| **Remix** / **SolidStart** / **Qwik**          | Wachsende Meta-Frameworks                  | 30 min (Vorlage: React)     |
| **SvelteKit** (separate von Svelte)            | SSR-Routing unterscheidet sich             | 30 min                      |
| **Laravel** Blade-Component                    | Größte PHP-Framework-Community             | 60 min (Vorlage: TYPO3-PHP) |
| **Symfony** Twig-Extension                     | Enterprise-PHP                             | 60 min                      |
| **Rails** Engine / Hotwire Stimulus            | Rails-Community hat A11y-Lücke             | 90 min                      |
| **Django** Template-Tag                        | Python-Webdev, überraschend großes Segment | 60 min                      |
| **Hugo** / **Eleventy** / **Jekyll** Shortcode | Static-Site-Generators sind oft übersehen  | 20 min                      |
| **Joomla** / **Craft CMS**                     | Traditionelle CMS-Nischen                  | 60 min                      |

**Muster** (JS): Die Wrapper teilen sich das generierte `loadWidget()` und binden es nur an ihr Framework an — schauen Sie `packages/js/react/src/AccessibilityWidget.tsx` im [Integrations-Repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations) an und portieren Sie das Pattern.

**Trade-offs**:

- Peer-Dependency vs. gebündelt: Wir peeren die Host-Framework-Deps (kleiner Bundle)
- SSR-Safety: Das Widget ist clientseitig — immer `typeof window`-Guards nutzen

---

### 🟢 Beitrag 3 — Accessibility-Profiles verfeinern

**Datei**: `packages/widget/src/types/widget.ts` — `PROFILES`-Objekt

Aktuell gibt es 5 Profile, benannt nach ihrer Wirkung (seit 2.0): `easierToSee`, `easierToOperate`, `easierToRead`, `reduceMotion`, `fewerDistractions`. Jedes ist eine **Meinung**: welche Features werden automatisch aktiviert + welche Level gesetzt?

**Was Sie mitbringen können**:

Wenn Sie täglich mit betroffenen Nutzer:innen arbeiten (Ergotherapie, Selbsthilfegruppe, Rehaklinik, Blindenbund…), **wissen Sie besser als wir**, welche Feature-Kombination wirklich hilft.

**Beispiele für offene Fragen**:

- **`easierToRead`**: `dyslexiaFont` ist seit 1.6 ein Schalter für eine „lesefreundliche Schrift“ (Atkinson Hyperlegible, falls installiert, sonst Verdana) — spezielle Dyslexie-Schriften wie OpenDyslexic haben keinen belegten Nutzen. Welche Schrift hilft Ihren Nutzer:innen am meisten?
- **`fewerDistractions`**: `readingMask` (abgeblendeter Rest) — Heilung oder Krücke?
- **Fehlt ein Profil?** Benennen Sie es nach seiner Wirkung, nicht nach einer Erkrankung, z. B. `largerTargets` (größere Click-Targets, nicht nur `bigCursor`)

**Trade-off**: Jedes zusätzliche Profil erhöht die kognitive Last im Panel. Die Grenze ist ~8 Profile — darüber wirkt es überladen.

**Patch-Form**:

```ts
export const PROFILES: Record<ProfileId, ProfilePreset> = {
  // existierende …
  largeText: {
    features: {
      fontSize: true,
      contrast: true,
      focusOutline: true,
      // TODO: Ihre Einschätzung — was noch?
    },
    fontSizeLevel: 1.6,
    contrastMode: 'high',
  },
};
```

Plus PROFILE_IDS in `widget.ts` erweitern und Übersetzungen in `i18n/*.ts`.

---

### So tragen Sie bei

1. Branch: `feat/i18n-<code>` oder `feat/integration-<target>` oder `feat/profile-<id>`
2. Code ergänzen, Tests/Snapshot schreiben
3. Bundle-Size-Budget prüfen (`pnpm --filter @bauer-group/accessibility-widget size`)
4. PR mit kurzem Kontext: **Warum** diese Locale/Integration/dieses Profil?
5. Beim ersten PR das **[CLA](./CLA.md)** signieren (der Bot fordert automatisch auf) — nötig wegen der Dual-Lizenzierung (AGPL-3.0 / kommerziell). Für Integrationen gilt das nicht: Sie stehen unter MIT (das Drupal-Modul unter GPL-2.0-or-later) und brauchen nur [Commits mit Sign-off](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/CLA.md#-deutsch).

Jeder dieser Beiträge macht das Widget für reale Nutzer:innen besser — und genau das ist der Unterschied zwischen "1-Klick-Compliance-Overlay" und **echtem** Accessibility-Tool.
