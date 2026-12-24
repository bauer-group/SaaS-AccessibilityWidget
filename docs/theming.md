# Theming & stacking

<a id="english"></a>

> What a host page can adapt in the widget's look, what stays fixed and why, and how the widget stacks above the page.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

## Public theming API

The look of the widget is set through these config fields ([configuration.md](./configuration.md#all-fields)) and nothing else:

| Field           | What it changes                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| `primaryColor`  | Background of the floating button (FAB), [below](#primarycolor)                                      |
| `position`      | Corner of the FAB; the panel opens beside it                                                         |
| `offset`        | Distance of FAB and panel from that corner, in px, on top of the safe-area inset                     |
| `zIndex`        | z-index of the FAB, [below](#stacking-z-index-and-the-top-layer)                                     |
| `hideOnPrint`   | `false` keeps the FAB in print                                                                       |
| `buttonLabel`   | Accessible name of the FAB (not visible text)                                                        |
| `hidePoweredBy` | Hides the "Powered by" line in the panel footer                                                      |
| `textSizeMode`  | How the text size setting scales your page (`'zoom'` or `'rem'`); the widget's own UI keeps its size |

Visitors can enlarge the panel with its own "Oversized widget" switch and with browser zoom.

**Not public:** the `.aw-*` classes, the `data-aw-*` attributes (on `<html>` and on the widget's elements), the `--aw-*` custom properties and the panel's markup. They are implementation details and can change in any release, minor and patch included. Do not style or query them from your CSS or scripts; to react to the visitor's settings, use `getState()` and the `stateChange` event ([configuration.md](./configuration.md#runtime-api)). The one exception is the marker attribute `data-aw-loader` on the loader script, which integrations use to avoid loading the widget twice ([authoring-integrations.md](./authoring-integrations.md)); it is not a styling hook. Since 2.0 your CSS cannot reach the classes and the markup at all ([below](#shadow-dom)).

What you may see on `<html>` in the developer tools, for orientation only:

| Custom property                                                              | Comes from                                                                        |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `--aw-primary`, `--aw-z`, `--aw-ox`, `--aw-oy`, `--aw-print`                 | your `primaryColor`, `zIndex`, `offset` and `hideOnPrint: false`, only when valid |
| `--aw-font-scale`, `--aw-line-height`, `--aw-letter-spacing`, `--aw-root-fs` | the visitor's text settings, only while they are on                               |

The loader sets the first group through CSSOM instead of writing CSS text, so a strict Content Security Policy needs no `'unsafe-inline'` for them ([csp.md](./csp.md)). Setting these properties yourself bypasses the checks below.

## Shadow DOM

Since 2.0 the button, the panel and the reading aids live in an open shadow root of one element, `<accessibility-widget-root>`, which the loader adds at the end of `<body>`.

- **Your CSS does not reach the widget, and the widget's CSS does not reach your page.** Selectors such as `.aw-panel`, `#aw-panel` or `button` match nothing in the shadow root; rules of a 1.x page that restyled `.aw-*` classes stop working. The host element is reset from inside (`all: initial` and `display: contents`, with `!important`, which beats every rule of your page): it adds no box to your layout, so it is no flex or grid item and makes no stacking context, and inherited properties of your page such as `font`, `color`, `cursor` or `visibility` stop there. Custom properties still inherit: the button and the panel's position read the ones the loader sets on `<html>` (see above), while the panel's colours use custom properties the panel defines itself, which your values do not reach. The widget's `--aw-*` names are internal (see above).
- **No `::part()`:** the widget exposes no parts. Its colours, focus rings, sizes and forced-colours styles are checked by the axe gate and the browser tests in Chromium, Firefox and WebKit ([acr.md](./acr.md)), and styling them from outside could undo that. The config fields above are the theming API.
- **The visitor's settings change your page, not the widget.** Text size, spacing, readable font, highlighted links, big cursor, focus ring and the other effects are rules for your page, keyed on `data-aw-*` attributes of `<html>`. They do not reach into the shadow root, so the panel keeps its layout under them; it has its own size control, "Oversized widget". The colour filters on `<html>` still tint the FAB, and the panel as described [below](#dark-host-pages).
- **Open, not closed:** your end-to-end tests, axe audits and browser extensions can reach the widget, e.g. through `document.querySelector('accessibility-widget-root').shadowRoot`; Playwright's CSS locators enter open shadow roots. A closed root would not protect the widget from your page's scripts, which run with the same rights. Its markup is still not public: test what a visitor perceives (roles, names, the `stateChange` event), not `.aw-*` classes.
- **IDs stay inside:** IDs such as `aw-panel` are scoped to the shadow root. They do not clash with IDs of your page, and the button's `aria-controls` and the panel's `aria-labelledby` always point to the widget's own elements.

## `primaryColor`

`primaryColor` colours the FAB, and only the FAB: a 48 px circle with a white icon, a 2 px white border and a shadow. The default is `#0058a3`.

- **A plain CSS colour value:** a hex colour, a colour function such as `rgb()`, `hsl()` or `oklch()`, or a colour keyword, e.g. `'#c00000'` or `'rgb(192 0 0)'`. Loader and core accept the value only if the browser parses it as a colour (`CSS.supports('color', value)`); anything else is ignored and the default applies (with `debug: true`, the core logs a warning). Substitution functions such as `var()` and `env()` are rejected: they resolve only later, where the widget cannot check them. Pass the resolved colour, e.g. from your build or CMS.
- **Contrast:** the icon and the border are always white, so pick a colour with at least 3:1 contrast against white (WCAG 1.4.11, non-text contrast). The default reaches 7.18:1; `#767676` reaches 4.54:1, a grey lighter than about `#949494` (3.03:1) fails. Light brand colours such as yellow or light green fail; use a darker shade. The widget's tests check the default colour, not yours.
- **Why the panel ignores it:** the panel keeps its own palette, light (white, accent `#0058a3`) or dark (`#1b1b1b`, accent `#6ea8e6`). Its contrast is checked by the axe gate in Chromium, Firefox and WebKit in both modes ([acr.md](./acr.md)); a host colour inside the panel could break that.

## Dark host pages

- **The panel follows the visitor's colour scheme, not your page.** It turns dark with `prefers-color-scheme: dark` (the setting of the device or browser). A dark page on a device in light mode gets the light panel; a light page in dark mode gets the dark one. There is no option to force either. Checked in Chromium, Firefox and WebKit.
- **The FAB** keeps your `primaryColor` in both modes. Its white border sets it off from dark backgrounds.
- **The "Dark" and "Inverted" contrast modes and the "Invert colors" setting** invert the colours of the whole page (with `hue-rotate(180deg)`, and images, videos and canvases inverted back), the FAB included. On a page that is already dark they make it light. That is the visitor's choice: they pick the mode that works for them on your page. The open panel, in the top layer, keeps its own colours under these and the other colour settings in Chrome, Edge and Safari; Firefox applies the page's colour filter to it too ([migration.md](./migration.md)).

## Forced colours

In forced-colours mode (Windows contrast themes, `forced-colors: active`) the browser replaces the colours of the page and of the widget with the theme's system colours; `primaryColor` then has no effect, and the FAB takes the theme's button colours. In Chromium's forced-colours emulation the FAB rendered white with a black icon under a light theme and black with a white icon under a dark one. The panel adds system-colour borders, focus rings and `Highlight` fills, so its edges, focus and on / pressed states stay visible. There is nothing to configure.

## Stacking: z-index and the top layer

| Part          | How it stacks                                                                                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FAB           | `z-index` from `zIndex`, default `2147483646`                                                                                                            |
| Panel         | the browser's **top layer**, as a manual popover, where the popover API exists (Chrome and Edge 114, Firefox 125, Safari 17); else `z-index: 2147483647` |
| Reading mask  | `z-index: 2147483645`, fixed                                                                                                                             |
| Reading guide | `z-index: 2147483644`, fixed                                                                                                                             |

- **No stacking context of its own:** the shadow host has no box, so these values compare with the `z-index` of your page's elements as they did in 1.x.
- **The panel above everything:** in the top layer the panel is drawn above every element of the page, whatever its `z-index`; a fixed overlay with `z-index: 2147483647` stayed below it in Chromium, Firefox and WebKit. `zIndex` does not affect the panel.
- **Your own overlays above the FAB:** cookie banners, chat launchers and dialogs that you build with `z-index` stack above the FAB once you set `zIndex` below theirs. To move the FAB out of their way instead, use `position` and `offset`.
- **Modal dialogs of your page:** while a `<dialog>` opened with `showModal()` is open, the browser makes the rest of the page inert, the widget included: the FAB and an open panel stay visible but cannot be clicked or focused until the dialog closes. Checked in Chromium, Firefox and WebKit. Keep consent dialogs and similar modals short-lived, so visitors can reach the widget after them.

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Was eine Host-Seite am Aussehen des Widgets anpassen kann, was fest bleibt und warum, und wie das Widget über der Seite liegt.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

### Öffentliche Theming-API

Das Aussehen des Widgets wird über diese Config-Felder gesteuert ([configuration.md](./configuration.md#alle-felder)) und über nichts sonst:

| Feld            | Was es ändert                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| `primaryColor`  | Hintergrund des schwebenden Buttons (FAB), [siehe unten](#primarycolor-1)                                    |
| `position`      | Ecke des FAB; das Panel öffnet daneben                                                                       |
| `offset`        | Abstand von FAB und Panel zu dieser Ecke, in px, zusätzlich zum Safe-Area-Inset                              |
| `zIndex`        | z-index des FAB, [siehe unten](#stapelung-z-index-und-top-layer)                                             |
| `hideOnPrint`   | `false` behält den FAB im Druck                                                                              |
| `buttonLabel`   | Barrierefreier Name des FAB (kein sichtbarer Text)                                                           |
| `hidePoweredBy` | Blendet die „Powered by“-Zeile im Panel-Footer aus                                                           |
| `textSizeMode`  | Wie die Textgröße deine Seite skaliert (`'zoom'` oder `'rem'`); die Oberfläche des Widgets behält ihre Größe |

Besucher:innen können das Panel mit seinem eigenen Schalter „Vergrößerte Darstellung“ und mit dem Browser-Zoom vergrößern.

**Nicht öffentlich:** die `.aw-*`-Klassen, die `data-aw-*`-Attribute (an `<html>` und an den Elementen des Widgets), die `--aw-*`-Custom-Properties und das Markup des Panels. Sie sind Implementierungsdetails und können sich in jedem Release ändern, auch in Minor- und Patch-Releases. Gestalte oder lies sie nicht aus deinem CSS oder deinen Skripten; um auf die Einstellungen der Besucher:innen zu reagieren, nutze `getState()` und das Event `stateChange` ([configuration.md](./configuration.md#runtime-api-1)). Die einzige Ausnahme ist das Marker-Attribut `data-aw-loader` am Loader-Script, mit dem Integrationen doppeltes Laden vermeiden ([authoring-integrations.md](./authoring-integrations.md)); ein Styling-Hook ist es nicht. Seit 2.0 erreicht dein CSS die Klassen und das Markup gar nicht mehr ([siehe unten](#shadow-dom-1)).

Was du in den Entwicklerwerkzeugen an `<html>` sehen kannst, nur zur Orientierung:

| Custom Property                                                              | Stammt aus                                                                          |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `--aw-primary`, `--aw-z`, `--aw-ox`, `--aw-oy`, `--aw-print`                 | deinem `primaryColor`, `zIndex`, `offset` und `hideOnPrint: false`, nur wenn gültig |
| `--aw-font-scale`, `--aw-line-height`, `--aw-letter-spacing`, `--aw-root-fs` | den Texteinstellungen der Besucher:innen, nur solange sie an sind                   |

Der Loader setzt die erste Gruppe per CSSOM, statt CSS-Text zu schreiben; eine strikte Content Security Policy braucht dafür also kein `'unsafe-inline'` ([csp.md](./csp.md#-deutsch)). Wer diese Properties selbst setzt, umgeht die Prüfungen unten.

### Shadow DOM

Seit 2.0 liegen Button, Panel und Lesehilfen in einem offenen Shadow Root eines Elements, `<accessibility-widget-root>`, das der Loader ans Ende von `<body>` setzt.

- **Dein CSS erreicht das Widget nicht, und das CSS des Widgets erreicht deine Seite nicht.** Selektoren wie `.aw-panel`, `#aw-panel` oder `button` treffen im Shadow Root nichts; Regeln einer Seite aus 1.x, die `.aw-*`-Klassen umgestaltet haben, wirken nicht mehr. Das Host-Element wird von innen zurückgesetzt (`all: initial` und `display: contents`, mit `!important`, das jede Regel deiner Seite schlägt): Es fügt deinem Layout keine Box hinzu, ist also weder Flex- noch Grid-Item und bildet keinen Stapelkontext, und vererbte Eigenschaften deiner Seite wie `font`, `color`, `cursor` oder `visibility` enden dort. Custom Properties werden weiterhin vererbt: Der Button und die Position des Panels lesen die, die der Loader an `<html>` setzt (siehe oben), die Farben des Panels dagegen Custom Properties, die das Panel selbst definiert und die deine Werte nicht erreichen. Die `--aw-*`-Namen des Widgets sind intern (siehe oben).
- **Kein `::part()`:** Das Widget stellt keine Parts bereit. Seine Farben, Fokusrahmen, Größen und Forced-Colors-Stile prüfen das axe-Gate und die Browser-Tests in Chromium, Firefox und WebKit ([acr.md](./acr.md#-deutsch-zusammenfassung)), und Styling von außen könnte das zunichtemachen. Die Config-Felder oben sind die Theming-API.
- **Die Einstellungen der Besucher:innen verändern deine Seite, nicht das Widget.** Textgröße, Abstände, lesefreundliche Schrift, hervorgehobene Links, großer Cursor, Fokusrahmen und die übrigen Effekte sind Regeln für deine Seite, geknüpft an `data-aw-*`-Attribute von `<html>`. Sie reichen nicht in den Shadow Root, das Panel behält darunter also sein Layout; es hat seine eigene Größeneinstellung, „Vergrößerte Darstellung“. Die Farbfilter an `<html>` färben weiterhin den FAB, und das Panel wie [unten](#dunkle-host-seiten) beschrieben.
- **Offen, nicht geschlossen:** Deine End-to-End-Tests, axe-Prüfungen und Browser-Erweiterungen erreichen das Widget, etwa über `document.querySelector('accessibility-widget-root').shadowRoot`; die CSS-Locators von Playwright gehen in offene Shadow Roots hinein. Ein geschlossener Root würde das Widget nicht vor den Skripten deiner Seite schützen, die mit denselben Rechten laufen. Sein Markup bleibt trotzdem nicht öffentlich: Teste, was Besucher:innen wahrnehmen (Rollen, Namen, das Event `stateChange`), nicht `.aw-*`-Klassen.
- **IDs bleiben drinnen:** IDs wie `aw-panel` gelten nur im Shadow Root. Sie kollidieren nicht mit IDs deiner Seite, und `aria-controls` des Buttons und `aria-labelledby` des Panels zeigen immer auf die eigenen Elemente des Widgets.

### `primaryColor`

`primaryColor` färbt den FAB und nur den FAB: einen Kreis von 48 px mit weißem Icon, weißem Rand von 2 px und Schatten. Der Standard ist `#0058a3`.

- **Ein einfacher CSS-Farbwert:** eine Hex-Farbe, eine Farbfunktion wie `rgb()`, `hsl()` oder `oklch()` oder ein Farbname, z. B. `'#c00000'` oder `'rgb(192 0 0)'`. Loader und Core übernehmen den Wert nur, wenn der Browser ihn als Farbe versteht (`CSS.supports('color', value)`); alles andere wird ignoriert, und der Standard greift (mit `debug: true` schreibt der Core eine Warnung). Substitutionsfunktionen wie `var()` und `env()` werden abgelehnt: Sie werden erst später aufgelöst, wo das Widget sie nicht prüfen kann. Übergib die aufgelöste Farbe, z. B. aus deinem Build oder CMS.
- **Kontrast:** Icon und Rand sind immer weiß; wähle also eine Farbe mit mindestens 3:1 Kontrast zu Weiß (WCAG 1.4.11, Nicht-Text-Kontrast). Der Standard erreicht 7,18:1; `#767676` erreicht 4,54:1, ein Grau heller als etwa `#949494` (3,03:1) fällt durch. Helle Markenfarben wie Gelb oder Hellgrün fallen durch; nimm eine dunklere Abstufung. Die Tests des Widgets prüfen die Standardfarbe, nicht deine.
- **Warum das Panel sie ignoriert:** Das Panel behält seine eigene Palette, hell (Weiß, Akzent `#0058a3`) oder dunkel (`#1b1b1b`, Akzent `#6ea8e6`). Ihren Kontrast prüft das axe-Gate in Chromium, Firefox und WebKit in beiden Modi ([acr.md](./acr.md#-deutsch-zusammenfassung)); eine Host-Farbe im Panel könnte das zunichtemachen.

### Dunkle Host-Seiten

- **Das Panel folgt dem Farbschema der Besucher:innen, nicht deiner Seite.** Es wird mit `prefers-color-scheme: dark` dunkel (der Einstellung von Gerät oder Browser). Eine dunkle Seite auf einem Gerät im hellen Modus bekommt das helle Panel, eine helle Seite im dunklen Modus das dunkle. Eine Option, eines davon zu erzwingen, gibt es nicht. Geprüft in Chromium, Firefox und WebKit.
- **Der FAB** behält dein `primaryColor` in beiden Modi. Sein weißer Rand hebt ihn von dunklen Hintergründen ab.
- **Die Kontrastmodi „Dunkel“ und „Invertiert“ und die Einstellung „Farben invertieren“** kehren die Farben der ganzen Seite um (mit `hue-rotate(180deg)`; Bilder, Videos und Canvas werden zurückinvertiert), den FAB eingeschlossen. Eine bereits dunkle Seite wird damit hell. Das ist die Wahl der Besucher:innen: Sie wählen den Modus, der für sie auf deiner Seite funktioniert. Das offene Panel im Top Layer behält unter diesen und den anderen Farbeinstellungen in Chrome, Edge und Safari seine eigenen Farben; Firefox wendet den Farbfilter der Seite auch auf das Panel an ([migration.md](./migration.md#-deutsch)).

### Forced Colors

Im Forced-Colors-Modus (Windows-Kontrastdesigns, `forced-colors: active`) ersetzt der Browser die Farben der Seite und des Widgets durch die Systemfarben des Designs; `primaryColor` hat dann keine Wirkung, und der FAB nimmt die Button-Farben des Designs an. In der Forced-Colors-Emulation von Chromium erschien der FAB unter einem hellen Design weiß mit schwarzem Icon, unter einem dunklen schwarz mit weißem Icon. Das Panel ergänzt Rahmen, Fokusrahmen und `Highlight`-Füllungen in Systemfarben, damit seine Kanten, der Fokus und die Zustände „an“ / „gedrückt“ sichtbar bleiben. Zu konfigurieren gibt es nichts.

### Stapelung: z-index und Top Layer

| Teil       | Wie es gestapelt wird                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FAB        | `z-index` aus `zIndex`, Standard `2147483646`                                                                                                                |
| Panel      | der **Top Layer** des Browsers, als manuelles Popover, wo es die Popover-API gibt (Chrome und Edge 114, Firefox 125, Safari 17); sonst `z-index: 2147483647` |
| Lesemaske  | `z-index: 2147483645`, fest                                                                                                                                  |
| Leselineal | `z-index: 2147483644`, fest                                                                                                                                  |

- **Kein eigener Stapelkontext:** Der Shadow-Host hat keine Box; diese Werte stehen also wie in 1.x im Vergleich mit dem `z-index` der Elemente deiner Seite.
- **Das Panel über allem:** Im Top Layer liegt das Panel über jedem Element der Seite, gleich welcher `z-index`; ein fixiertes Overlay mit `z-index: 2147483647` blieb in Chromium, Firefox und WebKit darunter. `zIndex` wirkt nicht auf das Panel.
- **Eigene Overlays über dem FAB:** Cookie-Banner, Chat-Buttons und Dialoge, die du mit `z-index` baust, liegen über dem FAB, sobald du `zIndex` niedriger setzt als ihren. Um den FAB stattdessen aus dem Weg zu nehmen, nutze `position` und `offset`.
- **Modale Dialoge deiner Seite:** Solange ein mit `showModal()` geöffneter `<dialog>` offen ist, macht der Browser den Rest der Seite inert, das Widget eingeschlossen: Der FAB und ein offenes Panel bleiben sichtbar, lassen sich aber nicht anklicken oder fokussieren, bis der Dialog schließt. Geprüft in Chromium, Firefox und WebKit. Halte Consent-Dialoge und ähnliche Modals kurz, damit Besucher:innen danach das Widget erreichen.
