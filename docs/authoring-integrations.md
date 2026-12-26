# Building an integration

<a id="english"></a>

> The contract between the core and an integration — a thin wrapper that sets config, injects the loader idempotently, and never bundles core code.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

Integrations (framework wrappers, CMS/shop plugins) live in the **[integrations repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations)**. This document defines the **contract** between the core and an integration, so every new integration behaves consistently.

## The principle: a thin wrapper, no re-bundling

An integration **does not re-bundle** the widget. It does exactly two things:

1. Sets `window.AccessibilityWidgetConfig` **before** the loader runs.
2. Injects the loader `<script>` (CDN, preferred) — idempotently.

At runtime the loader fetches the core itself, which carries the widget CSS. Since 2.0 there is no stylesheet: an integration that injected the CSS `<link>` or set `cssPath` for 1.x drops both (a `<link>` to `accessibility-widget.min.css` of a 2.x version gets a 404). The widget renders into its own shadow root, so a component of the integration has no markup of the widget to wrap or style. The integration contains no code of the core and does not depend on its npm package. Its config and API types are its own, under its own license (see [Types](#types)).

## Default URL: the floating major path

An integration loads the loader from the floating path of its major version, so sites get fixes of the widget without an update of the integration:

```
https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js
```

- **No `integrity` on this tag:** the file behind the floating path changes with every release, and a fixed hash would block the next one. The loader checks the core against a hash built into it.
- **No `corePath` with the CDN:** the loader finds its core itself. Set `corePath` only for self-hosted files that are not next to the loader. Pass a `coreIntegrity` on only together with a `corePath`: it overrides the loader's built-in hash.
- **Self-hosting and pinning:** let the site owner set a loader URL of their own, for example an immutable `…/<version>/…` path.
- **JavaScript optimizers:** the loader finds the core through its own address. Tell CMS and shop users to exclude `accessibility-widget-loader` and the inline config from tools that combine, inline or rename scripts.

See [versioning.md](./versioning.md) and [usage.md](./usage.md).

## Types

An integration declares its own types for the config and the runtime API instead of importing them from `@bauer-group/accessibility-widget`: the integrations are MIT-licensed, the core is not. It must not declare `window.AccessibilityWidget` or `window.AccessibilityWidgetConfig` globally. The core's types already do, and TypeScript rejects a second declaration as soon as a project uses both. Export a typed accessor such as `getAccessibilityWidget()` instead.

## Idempotency & SSR

- **Inject idempotently:** before inserting, check whether the loader already exists (marker attribute `data-aw-loader`, or a tag the page has of its own). Multiple component mounts must not load it twice.
- **Clean up:** a component that can unmount calls `AccessibilityWidget.destroy()` when its last instance goes, but only if the integration added the loader. A later mount calls `mount()`.
- **SSR-safe:** always guard with `typeof window !== 'undefined'`; the widget is client-only.
- **Merge config without clobbering:** respect an existing `window.AccessibilityWidgetConfig` instead of overwriting it.

## Reference implementations

- **JS wrappers:** [`config/js/widget-runtime.ts`](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/config/js/widget-runtime.ts) in the integrations repo has the types and `loadWidget()`, which covers all rules above. A generator copies it into the wrappers; each wrapper only connects it to its framework, for example [`packages/js/react/src/AccessibilityWidget.tsx`](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/packages/js/react/src/AccessibilityWidget.tsx).
- **CMS/shop plugins** (PHP/Liquid): `packages/cms/*`, `packages/shop/*` — set `window.AccessibilityWidgetConfig` server-side and render the two tags. The shared [`config/php/ConfigBuilder.php`](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/config/php/ConfigBuilder.php) turns stored settings into the config.

## Checklist for a new integration

- [ ] Loads the loader from the floating `v<major>` CDN path by default, idempotently, without `integrity` and without `corePath`.
- [ ] Sets `window.AccessibilityWidgetConfig` before the loader, without overwriting an existing config.
- [ ] Own types, no dependency on `@bauer-group/accessibility-widget`, no `declare global` for its globals.
- [ ] SSR guards (`typeof window`).
- [ ] A smoke test (inject idempotency, config merge, clean-up): JS wrappers use the shared `test/js/wrapper-contract.ts`, PHP plugins `test/php/run.php`.
- [ ] Its own README with a usage example.
- [ ] Commits signed off (`git commit -s`). No CLA needed: integrations are MIT-licensed (the Drupal module GPL-2.0-or-later), see the [contribution terms](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/CLA.md).

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Der Vertrag zwischen Core und Integration — ein dünner Wrapper, der die Config setzt, den Loader idempotent injiziert und nie Code des Core bündelt.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

Integrationen (Framework-Wrapper, CMS-/Shop-Plugins) liegen im **[Integrations-Repo](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations)**. Dieses Dokument definiert den **Vertrag** zwischen Core und Integration, damit sich jede neue Integration konsistent verhält.

### Das Prinzip: ein dünner Wrapper, kein Re-Bundling

Eine Integration **bündelt das Widget nicht neu**. Sie tut genau zwei Dinge:

1. Setzt `window.AccessibilityWidgetConfig` **vor** dem Lauf des Loaders.
2. Injiziert das Loader-`<script>` (CDN, bevorzugt) — idempotent.

Zur Laufzeit holt der Loader den Core selbst, der das Widget-CSS mitbringt. Seit 2.0 gibt es kein Stylesheet: Eine Integration, die für 1.x das CSS-`<link>` eingefügt oder `cssPath` gesetzt hat, lässt beides weg (ein `<link>` auf `accessibility-widget.min.css` einer Version 2.x bekommt ein 404). Das Widget rendert in seinen eigenen Shadow Root; eine Komponente der Integration hat also kein Markup des Widgets, das sie umschließen oder gestalten könnte. Die Integration enthält keinen Code des Core und hängt nicht von dessen npm-Paket ab. Ihre Typen für Config und API sind eigene, unter eigener Lizenz (siehe [Typen](#typen)).

### Default-URL: der wandernde Major-Pfad

Eine Integration lädt den Loader über den wandernden Pfad ihrer Major-Version. So erhalten Websites Korrekturen des Widgets ohne Update der Integration:

```
https://widgets.professional-hosting.com/accessibility-widget/v2/accessibility-widget-loader.min.js
```

- **Kein `integrity` an diesem Tag:** Die Datei hinter dem wandernden Pfad ändert sich mit jedem Release, ein fester Hash würde das nächste blockieren. Der Loader prüft den Core gegen einen eingebauten Hash.
- **Kein `corePath` mit dem CDN:** Der Loader findet seinen Core selbst. `corePath` nur für selbst gehostete Dateien setzen, die nicht neben dem Loader liegen. `coreIntegrity` nur zusammen mit `corePath` weitergeben: Es ersetzt den eingebauten Hash des Loaders.
- **Self-Hosting und Pinning:** Website-Betreiber können eine eigene Loader-URL setzen, zum Beispiel einen immutable Pfad `…/<version>/…`.
- **JavaScript-Optimierung:** Der Loader findet den Core über seine eigene Adresse. CMS- und Shop-Nutzern sagen, dass sie `accessibility-widget-loader` und die Inline-Config von Werkzeugen ausnehmen, die Skripte zusammenfassen, einbetten oder umbenennen.

Siehe [versioning.md](./versioning.md) und [usage.md](./usage.md).

### Typen

Eine Integration deklariert eigene Typen für Config und Laufzeit-API, statt sie aus `@bauer-group/accessibility-widget` zu importieren: Die Integrationen stehen unter MIT, der Core nicht. Sie darf `window.AccessibilityWidget` und `window.AccessibilityWidgetConfig` nicht global deklarieren. Das tun schon die Typen des Core, und TypeScript lehnt eine zweite Deklaration ab, sobald ein Projekt beide nutzt. Stattdessen eine typisierte Funktion wie `getAccessibilityWidget()` exportieren.

### Idempotenz & SSR

- **Idempotent injizieren:** vor dem Einfügen prüfen, ob der Loader bereits existiert (Marker-Attribut `data-aw-loader` oder ein eigenes Tag der Seite). Mehrfaches Mounten von Komponenten darf nicht doppelt laden.
- **Aufräumen:** Eine Komponente, die ausgehängt werden kann, ruft mit ihrer letzten Instanz `AccessibilityWidget.destroy()` auf, aber nur, wenn die Integration den Loader eingefügt hat. Ein späteres Einhängen ruft `mount()` auf.
- **SSR-sicher:** immer mit `typeof window !== 'undefined'` absichern; das Widget ist client-only.
- **Config mergen ohne Überschreiben:** eine bestehende `window.AccessibilityWidgetConfig` respektieren statt sie zu überschreiben.

### Referenz-Implementierungen

- **JS-Wrapper:** [`config/js/widget-runtime.ts`](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/config/js/widget-runtime.ts) im Integrations-Repo enthält die Typen und `loadWidget()`, das alle Regeln oben abdeckt. Ein Generator kopiert die Datei in die Wrapper; jeder Wrapper bindet sie nur an sein Framework an, zum Beispiel [`packages/js/react/src/AccessibilityWidget.tsx`](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/packages/js/react/src/AccessibilityWidget.tsx).
- **CMS-/Shop-Plugins** (PHP/Liquid): `packages/cms/*`, `packages/shop/*` — `window.AccessibilityWidgetConfig` serverseitig setzen und die zwei Tags rendern. Der gemeinsame [`config/php/ConfigBuilder.php`](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/config/php/ConfigBuilder.php) macht aus gespeicherten Einstellungen die Config.

### Checkliste für eine neue Integration

- [ ] Lädt den Loader standardmäßig über den wandernden CDN-Pfad `v<major>`, idempotent, ohne `integrity` und ohne `corePath`.
- [ ] Setzt `window.AccessibilityWidgetConfig` vor dem Loader, ohne eine bestehende Config zu überschreiben.
- [ ] Eigene Typen, keine Abhängigkeit von `@bauer-group/accessibility-widget`, kein `declare global` für dessen Globals.
- [ ] SSR-Guards (`typeof window`).
- [ ] Ein Smoke-Test (Inject-Idempotenz, Config-Merge, Aufräumen): JS-Wrapper nutzen das gemeinsame `test/js/wrapper-contract.ts`, PHP-Plugins `test/php/run.php`.
- [ ] Ein eigenes README mit Verwendungsbeispiel.
- [ ] Commits mit Sign-off (`git commit -s`). Keine CLA nötig: Integrationen stehen unter MIT (das Drupal-Modul unter GPL-2.0-or-later), siehe die [Beitragsbedingungen](https://github.com/bauer-group/SaaS-AccessibilityWidgetIntegrations/blob/main/CLA.md#-deutsch).
