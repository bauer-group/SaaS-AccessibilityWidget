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

#### `respectReducedMotion` veraltet

Das Widget hat diese Option nie gelesen, sie hatte also nie eine Wirkung. Das Widget folgt `prefers-reduced-motion` auch ohne sie: Der FAB und die Kacheln und Buttons des Panels verlieren ihre Übergänge, und die Strukturnavigation springt, statt sanft zu scrollen. Die Option wird weiterhin akzeptiert und in 2.0 entfernt. Entferne sie aus deiner Konfiguration; für Besucher:innen ändert sich nichts.
