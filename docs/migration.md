# Migration guide

<a id="english"></a>

> What to check when updating the widget: deprecations and changes in behaviour that integrators can notice. Minor and patch releases keep the public API working; only a major release removes what is deprecated.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

## 1.7.0

### `getState()` returns a validated state

`AccessibilityWidget.getState()` used to return the stored JSON unchanged until the core had loaded. It now returns the state the core reads from it, checked by the same rules: every feature as a boolean, unknown keys dropped, an invalid level at its default, an invalid locale, corner, speed or FAB position left out, read aloud and structure navigation off, a letter spacing of 0.1 em (1.5 and earlier) as 0.12 em. It still returns `null` when nothing is stored and no `initialFeatures` are configured.

Before first paint the loader now applies only checked values as well. A hand-edited or malformed stored value used to show on the page until the core loaded and dropped it; now it never shows.

### `storageKey` and `position` resolved like the core

The loader now resolves both as the core always did: `storageKey` trimmed, a blank one replaced by the default; a `position` that is not one of the four corners replaced by `bottom-right`. Before, the loader read such a key as it was, so it missed the settings the core had stored under the trimmed or default key, and gave the FAB the class of an unknown corner, which no style places.

### Optional prepaint script

A new, optional file, `accessibility-widget-prepaint.min.js`, applies a returning visitor's stored settings before first paint when you load it synchronously in `<head>`, in front of the deferred loader. Nothing changes unless you add it. If you self-host the widget and want it, copy it next to the loader. Trade-off and snippets: [usage.md](./usage.md#3-settings-before-first-paint-optional-prepaint-script).

### The loader applies stored settings as soon as it runs

The loader used to wait for `DOMContentLoaded` before it did anything. It now applies the critical CSS and the stored settings as soon as it runs and renders the button at `DOMContentLoaded`. With the recommended `defer` tag the timing stays the same, because a deferred script runs after the document is parsed. A loader tag without `defer` in `<head>` now applies the settings before the body is parsed, so before first paint.

### The panel opens once its stylesheet has loaded

The loader loads the core and the stylesheet in parallel and used to open the panel as soon as the core had loaded, so a core that arrived first showed the panel unstyled for a moment. Now the panel opens once the stylesheet has loaded or failed, at the latest 3 s after the loader requested it. A click on the button and `AccessibilityWidget.open()` can therefore take up to 3 s longer while the stylesheet is slow; the promise `open()` returns still resolves when the panel opens. A failed stylesheet is still requested again on the next attempt.

### Languages other than German and English load as packs

The core used to embed all 29 panel languages; it now embeds German and English and fetches every other language when the panel shows it: `i18n/<code>.json` next to the core, checked against the SRI digest baked into the core. The core shrinks from ~34 KB to ~18 KB gzip; a pack adds one small request. Until the pack has loaded, the panel shows its strings in English (or in the language it showed before), dims its settings after 0.2 s and announces that it is loading.

- **CDN embed:** nothing to do, unless your CSP restricts `connect-src` (or `default-src` without a `connect-src`): allow the CDN origin there, see [csp.md](./csp.md).
- **Self-hosted:** copy the new `i18n/` folder of `dist/` next to the core, best the whole `dist/` directory ([usage.md](./usage.md#2-npm--self-hosted)). From another origin, serve it with CORS headers.
- **A pack that cannot be loaded** — missing, blocked, or not matching its digest — leaves the panel in English for that page view, with `lang="en"` on the panel, and dispatches `accessibility-widget:error` with the new `phase: 'locale-load'`. The visitor's choice of language stays stored.

### Ten more panel languages

The panel now covers every official EU language: Bulgarian, Croatian, Danish, Estonian, Finnish, Irish, Lithuanian, Maltese, Slovak and Slovenian (`bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`) come as packs, translated without native-speaker review — corrections welcome. With `locale: 'auto'` (the default), a page or browser in one of these languages used to get the German panel, the fallback for unsupported languages; it now gets its own language, loaded as a pack as described above, and the button's name in that language. A host that sets `locale` gets the language it sets, as before.

- **Self-hosted:** the ten new packs are in `dist/i18n/`; copy the whole folder again.

### The panel is non-modal

The panel was marked as a modal dialog (`aria-modal="true"`) and kept keyboard focus inside with a focus trap, although the page behind it stayed clickable. It is now a non-modal dialog: visitors see the effect of each setting on the page and can keep using the page while the panel is open.

- Where the browser supports the popover API, the panel is a manual popover in the top layer: above every element of the page whatever its `z-index`, and it stays open when the visitor clicks the page. Without the popover API it is positioned as before, with `z-index: 2147483647`. `zIndex` still sets the button's z-index only.
- The panel follows the button in the focus order: Tab from the button enters the panel, Shift+Tab from its first control returns to the button, Tab after its last control goes on into the page. The panel element now comes right after the button in the DOM, not at the end of `<body>`.
- Escape still closes the panel wherever focus is, but no longer when a page control has already handled the key (`preventDefault()`). Focus returns to the button only from inside the panel; focus on the page stays where it is instead of moving to the button. The same applies to `AccessibilityWidget.close()`.

### The panel opens next to a moved button

Where the browser supports CSS anchor positioning, the panel is tethered to the button: above a button at the bottom, below one at the top, and flipped to the side with more room. A button moved with `draggableFab` or `setPosition()` used to take the panel to the viewport corner nearest to it; now the panel opens right next to the button and follows it while open. A panel the visitor dragged stays where it was put, and the full-screen view on small screens is unchanged. While the panel is open, the button no longer grows on hover or focus. Browsers without anchor positioning keep the placement of 1.6.

### `destroy()` and `mount()`

New: `AccessibilityWidget.destroy()` removes the widget from the page and leaves no trace of it there; the stored settings stay. `AccessibilityWidget.mount()` brings it back. Nothing changes unless you call them. After `destroy()`, a call of `open()`, `set()`, `applyProfile()` or `setLocale()` mounts the widget again first, and so does the loader script when it runs again; it used to do nothing on a page where the loader had run. Details: [package README](../packages/widget/README.md#runtime-api).

### The widget comes back after single-page navigation

When a single-page app replaced or emptied `<body>` (Turbo Drive, htmx, Astro view transitions), the button, an open panel and the reading aids went with it until the next full page load, and Astro's swap also removed the visitor's settings from `<html>`. The loader now watches the children of `<html>` and `<body>` and, in the next animation frame, puts back the button, the open panel, the reading aids, its attributes and custom properties on `<html>` and its stylesheet. If your page removes the button on purpose, call `AccessibilityWidget.destroy()` instead.

### Settings follow other tabs

A setting changed in one tab or window showed in the other tabs of your site only after a reload. Now they apply it at once, through the browser's `storage` event: the effects on the page, the button's corner and an open panel, also its language. They dispatch `stateChange` with the new state, so a `stateChange` listener now also runs for changes made in another tab. They store nothing themselves, so two tabs never echo each other's changes.

### Typed `window.AccessibilityWidget` and events

The package's types now declare the page globals: importing any type from `@bauer-group/accessibility-widget` types `window.AccessibilityWidget` as `AccessibilityWidgetApi`, `window.AccessibilityWidgetConfig` as `WidgetConfig` and the `accessibility-widget:*` events in `DocumentEventMap`. If your code declares `AccessibilityWidget` or `AccessibilityWidgetConfig` on `Window` itself with another type, TypeScript now reports error TS2717 ("Subsequent property declarations must have the same type"): remove your declaration and use the package's. Nothing changes at runtime.

### ESM entry `init()` and new package exports

New, for apps built with a bundler: `import { init } from '@bauer-group/accessibility-widget/esm'` merges the config and adds the loader tag, by default this version's loader from the CDN, pinned with its SRI digest. Importing it is safe in server-side rendering. The package's exports also gain `./i18n/<code>.json` (the locale packs), `./integrity.json` and `./package.json`, and `./loader` now has types. Existing imports resolve to the same files as before. Details: [usage.md](./usage.md#bundlers-init-from-esm).

### Panel text sized in px; text size can scale the root font size

The panel sized most of its text in `rem`, so it followed the page's root font size: on a page with `html { font-size: 62.5% }` its labels shrank to about 8 px. All its text sizes are now in px, from the panel's own 16 px base; on a page with the browser's 16 px root nothing changes. The panel also no longer follows a larger default font size set in the browser's settings; its own "Oversized widget" switch and browser zoom enlarge it.

New option `textSizeMode` (default `'zoom'`, unchanged): with `'rem'`, the text size setting scales the root font size instead of zooming `<body>`, so overlays that scripts place from `getBoundingClientRect()` (Bootstrap 5 tooltips, Popper 2, Floating UI up to 1.8.0) stay in place, but text sized in px keeps its size ([configuration.md](./configuration.md#all-fields)). Set it before the prepaint script if you use that.

### `respectReducedMotion` deprecated

The widget never read this option, so it never had an effect. The widget follows `prefers-reduced-motion` without it: the FAB and the panel's tiles and buttons lose their transitions, and structure navigation jumps instead of scrolling smoothly. The option is still accepted and is removed in 2.0. Remove it from your configuration; nothing changes for visitors.

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Was beim Update des Widgets zu prüfen ist: veraltete Optionen und Verhaltensänderungen, die Integratoren bemerken können. Minor- und Patch-Releases lassen die öffentliche API funktionieren; erst ein Major-Release entfernt, was veraltet ist.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

### 1.7.0

#### `getState()` liefert einen geprüften State

`AccessibilityWidget.getState()` lieferte bis zum Laden des Cores das gespeicherte JSON unverändert. Jetzt liefert es den State, den der Core daraus liest, nach denselben Regeln geprüft: jedes Feature als Boolean, unbekannte Schlüssel entfernt, eine ungültige Stufe auf ihrem Standard, eine ungültige Sprache, Ecke, Geschwindigkeit oder FAB-Position weggelassen, Vorlesen und Strukturnavigation aus, ein Zeichenabstand von 0,1 em (1.5 und früher) als 0,12 em. Es liefert weiterhin `null`, wenn nichts gespeichert und kein `initialFeatures` konfiguriert ist.

Vor dem ersten Paint wendet der Loader nun ebenfalls nur geprüfte Werte an. Ein von Hand geänderter oder fehlerhafter gespeicherter Wert erschien bisher auf der Seite, bis der Core lud und ihn verwarf; jetzt erscheint er nie.

#### `storageKey` und `position` wie im Core aufgelöst

Der Loader löst beide nun auf, wie es der Core schon immer tat: `storageKey` getrimmt, ein leerer durch den Standard ersetzt; eine `position`, die keine der vier Ecken ist, durch `bottom-right`. Bisher las der Loader einen solchen Schlüssel unverändert und übersah so die Einstellungen, die der Core unter dem getrimmten oder dem Standard-Schlüssel gespeichert hatte, und gab dem FAB die Klasse einer unbekannten Ecke, die kein Stil platziert.

#### Optionales Prepaint-Skript

Eine neue, optionale Datei, `accessibility-widget-prepaint.min.js`, wendet die gespeicherten Einstellungen wiederkehrender Besucher:innen vor dem ersten Paint an, wenn du sie synchron im `<head>` vor dem deferred Loader lädst. Ohne sie ändert sich nichts. Wer das Widget selbst hostet und sie nutzen will, kopiert sie neben den Loader. Abwägung und Snippets: [usage.md](./usage.md#3-einstellungen-vor-dem-ersten-paint-optionales-prepaint-skript).

#### Der Loader wendet gespeicherte Einstellungen an, sobald er läuft

Der Loader wartete bisher auf `DOMContentLoaded`, bevor er etwas tat. Jetzt wendet er das kritische CSS und die gespeicherten Einstellungen an, sobald er läuft, und rendert den Button bei `DOMContentLoaded`. Mit dem empfohlenen `defer`-Tag bleibt der Zeitpunkt gleich, weil ein Script mit `defer` erst nach dem Parsen des Dokuments läuft. Ein Loader-Tag ohne `defer` im `<head>` wendet die Einstellungen jetzt an, bevor der Body geparst ist, also vor dem ersten Paint.

#### Das Panel öffnet, sobald sein Stylesheet geladen ist

Der Loader lädt Core und Stylesheet parallel und öffnete das Panel bisher, sobald der Core geladen war; kam der Core zuerst an, erschien das Panel kurz ohne Stile. Jetzt öffnet das Panel, sobald das Stylesheet geladen oder fehlgeschlagen ist, spätestens 3 s, nachdem der Loader es angefordert hat. Ein Klick auf den Button und `AccessibilityWidget.open()` können daher bis zu 3 s länger dauern, solange das Stylesheet langsam ist; das Promise von `open()` erfüllt sich weiterhin, wenn das Panel öffnet. Ein fehlgeschlagenes Stylesheet wird beim nächsten Versuch weiterhin erneut angefordert.

#### Sprachen außer Deutsch und Englisch als nachgeladene Pakete

Der Core enthielt alle 29 Panel-Sprachen; jetzt enthält er Deutsch und Englisch und lädt jede andere Sprache nach, sobald das Panel sie zeigt: `i18n/<code>.json` neben dem Core, geprüft gegen den in den Core eingebackenen SRI-Digest. Der Core schrumpft von ~34 KB auf ~18 KB gzip; ein Paket kostet einen kleinen Request. Bis das Paket geladen ist, zeigt das Panel seine Texte auf Englisch (oder in der Sprache, die es vorher zeigte), blendet seine Einstellungen nach 0,2 s ab und sagt an, dass es lädt.

- **CDN-Einbindung:** nichts zu tun, außer deine CSP beschränkt `connect-src` (oder `default-src` ohne `connect-src`): dort den CDN-Origin erlauben, siehe [csp.md](./csp.md#-deutsch).
- **Self-Hosting:** den neuen Ordner `i18n/` aus `dist/` neben den Core kopieren, am besten das ganze `dist/`-Verzeichnis ([usage.md](./usage.md#-deutsch)). Von einem fremden Origin mit CORS-Headern ausliefern.
- **Ein Paket, das nicht geladen werden kann** — fehlend, blockiert oder mit abweichendem Digest —, lässt das Panel für diesen Seitenaufruf englisch, mit `lang="en"` am Panel, und dispatcht `accessibility-widget:error` mit der neuen `phase: 'locale-load'`. Die gewählte Sprache bleibt gespeichert.

#### Zehn weitere Panel-Sprachen

Das Panel deckt jetzt alle EU-Amtssprachen ab: Bulgarisch, Kroatisch, Dänisch, Estnisch, Finnisch, Irisch, Litauisch, Maltesisch, Slowakisch und Slowenisch (`bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`) kommen als Pakete hinzu, übersetzt ohne Muttersprachler-Review — Korrekturen willkommen. Mit `locale: 'auto'` (Standard) bekam eine Seite oder ein Browser in einer dieser Sprachen bisher das deutsche Panel, den Fallback für nicht unterstützte Sprachen; jetzt bekommt sie ihre eigene Sprache, als Paket geladen wie oben beschrieben, und den Namen des Buttons in dieser Sprache. Wer `locale` setzt, bekommt wie bisher die gesetzte Sprache.

- **Self-Hosting:** Die zehn neuen Pakete liegen in `dist/i18n/`; den ganzen Ordner erneut kopieren.

#### Das Panel ist nicht modal

Das Panel war als modaler Dialog ausgezeichnet (`aria-modal="true"`) und hielt den Tastaturfokus mit einer Fokusfalle fest, obwohl die Seite dahinter klickbar blieb. Jetzt ist es ein nicht-modaler Dialog: Besucher:innen sehen die Wirkung jeder Einstellung auf der Seite und können die Seite weiter bedienen, während das Panel offen ist.

- Wo der Browser die Popover-API unterstützt, ist das Panel ein manuelles Popover im Top Layer: über jedem Element der Seite, gleich welcher `z-index`, und es bleibt offen, wenn auf die Seite geklickt wird. Ohne Popover-API ist es wie bisher positioniert, mit `z-index: 2147483647`. `zIndex` setzt weiterhin nur den z-index des Buttons.
- Das Panel folgt dem Button in der Fokusreihenfolge: Tab vom Button führt ins Panel, Umschalt+Tab vom ersten Bedienelement zurück zum Button, Tab nach dem letzten geht auf der Seite weiter. Das Panel-Element steht jetzt im DOM direkt nach dem Button, nicht am Ende von `<body>`.
- Escape schließt das Panel weiterhin, wo auch immer der Fokus steht, aber nicht mehr, wenn ein Bedienelement der Seite die Taste schon behandelt hat (`preventDefault()`). Der Fokus kehrt nur aus dem Panel zum Button zurück; ein Fokus auf der Seite bleibt, wo er ist, statt zum Button zu springen. Dasselbe gilt für `AccessibilityWidget.close()`.

#### Das Panel öffnet neben einem verschobenen Button

Wo der Browser CSS Anchor Positioning unterstützt, hängt das Panel am Button: über einem Button unten, unter einem Button oben, und es wechselt auf die Seite mit mehr Platz. Ein mit `draggableFab` oder `setPosition()` verschobener Button brachte das Panel bisher in die ihm nächste Ecke des Viewports; jetzt öffnet das Panel direkt neben dem Button und folgt ihm, solange es offen ist. Ein von Besucher:innen verschobenes Panel bleibt, wo es abgelegt wurde, und die Vollbildansicht auf kleinen Bildschirmen bleibt unverändert. Solange das Panel offen ist, wird der Button bei Hover oder Fokus nicht mehr größer. Browser ohne Anchor Positioning behalten die Platzierung von 1.6.

#### `destroy()` und `mount()`

Neu: `AccessibilityWidget.destroy()` entfernt das Widget von der Seite und hinterlässt dort keine Spur; die gespeicherten Einstellungen bleiben. `AccessibilityWidget.mount()` bringt es zurück. Solange du sie nicht aufrufst, ändert sich nichts. Nach `destroy()` bindet ein Aufruf von `open()`, `set()`, `applyProfile()` oder `setLocale()` das Widget zuerst wieder ein, ebenso das Loader-Skript, wenn es erneut läuft; bisher tat es auf einer Seite, auf der der Loader schon gelaufen war, nichts. Details: [Package-README](../packages/widget/README.md#runtime-api).

#### Das Widget kommt nach Single-Page-Navigation zurück

Ersetzte oder leerte eine Single-Page-App den `<body>` (Turbo Drive, htmx, Astro View Transitions), verschwanden der Button, ein offenes Panel und die Lesehilfen bis zum nächsten vollständigen Seitenaufruf, und Astros Swap entfernte zudem die Einstellungen der Besucher:innen von `<html>`. Der Loader beobachtet jetzt die Kinder von `<html>` und `<body>` und setzt im nächsten Animation Frame den Button, das offene Panel, die Lesehilfen, seine Attribute und Custom Properties auf `<html>` und sein Stylesheet wieder ein. Entfernt deine Seite den Button absichtlich, ruf stattdessen `AccessibilityWidget.destroy()` auf.

#### Einstellungen folgen anderen Tabs

Eine in einem Tab oder Fenster geänderte Einstellung erschien in den anderen Tabs deiner Website erst nach einem Neuladen. Jetzt übernehmen sie sie sofort, über das `storage`-Event des Browsers: die Wirkung auf der Seite, die Ecke des Buttons und ein offenes Panel, auch seine Sprache. Sie senden `stateChange` mit dem neuen State, ein `stateChange`-Listener läuft also nun auch bei Änderungen in einem anderen Tab. Selbst speichern sie nichts, damit sich zwei Tabs nie gegenseitig ihre Änderungen zurückspielen.

#### Typisiertes `window.AccessibilityWidget` und Events

Die Typen des Pakets deklarieren jetzt die Seiten-Globals: Wer einen beliebigen Typ aus `@bauer-group/accessibility-widget` importiert, erhält `window.AccessibilityWidget` als `AccessibilityWidgetApi`, `window.AccessibilityWidgetConfig` als `WidgetConfig` und die `accessibility-widget:*`-Events in `DocumentEventMap` typisiert. Deklariert dein Code `AccessibilityWidget` oder `AccessibilityWidgetConfig` selbst auf `Window` mit einem anderen Typ, meldet TypeScript jetzt den Fehler TS2717 („Subsequent property declarations must have the same type“): die eigene Deklaration entfernen und die des Pakets verwenden. Zur Laufzeit ändert sich nichts.

#### ESM-Einstieg `init()` und neue Paket-Exports

Neu für Apps, die ein Bundler baut: `import { init } from '@bauer-group/accessibility-widget/esm'` übernimmt die Config und fügt den Loader-Tag ein, standardmäßig den Loader dieser Version vom CDN, gepinnt mit seinem SRI-Digest. Der Import ist beim Server-Side Rendering unbedenklich. Die Exports des Pakets enthalten außerdem `./i18n/<code>.json` (die Sprachpakete), `./integrity.json` und `./package.json`, und `./loader` hat jetzt Typen. Bestehende Imports lösen auf dieselben Dateien auf wie bisher. Details: [usage.md](./usage.md#bundler-init-aus-esm).

#### Panel-Text in px; die Textgröße kann die Root-Schriftgröße skalieren

Das Panel setzte den Großteil seines Texts in `rem` und folgte damit der Root-Schriftgröße der Seite: Auf einer Seite mit `html { font-size: 62.5% }` schrumpften seine Beschriftungen auf etwa 8 px. Alle seine Schriftgrößen sind jetzt in px, ausgehend von der eigenen Basis des Panels von 16 px; auf einer Seite mit dem Browser-Root von 16 px ändert sich nichts. Einer in den Browsereinstellungen vergrößerten Standardschrift folgt das Panel ebenfalls nicht mehr; vergrößern lässt es sich mit seinem eigenen Schalter „Vergrößerte Darstellung“ und mit dem Browser-Zoom.

Neue Option `textSizeMode` (Standard `'zoom'`, unverändert): Mit `'rem'` skaliert die Textgröße die Root-Schriftgröße, statt `<body>` zu zoomen. Overlays, die Skripte nach `getBoundingClientRect()` platzieren (Bootstrap-5-Tooltips, Popper 2, Floating UI bis 1.8.0), bleiben so an ihrem Platz, Text in px behält aber seine Größe ([configuration.md](./configuration.md#alle-felder)). Wer das Prepaint-Skript nutzt, setzt sie davor.

#### `respectReducedMotion` veraltet

Das Widget hat diese Option nie gelesen, sie hatte also nie eine Wirkung. Das Widget folgt `prefers-reduced-motion` auch ohne sie: Der FAB und die Kacheln und Buttons des Panels verlieren ihre Übergänge, und die Strukturnavigation springt, statt sanft zu scrollen. Die Option wird weiterhin akzeptiert und in 2.0 entfernt. Entferne sie aus deiner Konfiguration; für Besucher:innen ändert sich nichts.
