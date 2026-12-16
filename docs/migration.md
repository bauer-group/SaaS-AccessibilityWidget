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

#### `respectReducedMotion` veraltet

Das Widget hat diese Option nie gelesen, sie hatte also nie eine Wirkung. Das Widget folgt `prefers-reduced-motion` auch ohne sie: Der FAB und die Kacheln und Buttons des Panels verlieren ihre Übergänge, und die Strukturnavigation springt, statt sanft zu scrollen. Die Option wird weiterhin akzeptiert und in 2.0 entfernt. Entferne sie aus deiner Konfiguration; für Besucher:innen ändert sich nichts.
