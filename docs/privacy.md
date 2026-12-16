# Privacy & data protection

<a id="english"></a>

> What the widget stores, what is transmitted, and what to put into your privacy policy.

**🇬🇧 English** · [🇩🇪 Deutsch](#-deutsch)

> This page describes the widget's technical behaviour. It is not legal advice — check the result against your overall setup with your data protection officer.

## Summary

- **No cookies, no tracking, no analytics, no fingerprinting.** The widget sends no data anywhere.
- **Settings stay on the device:** the visitor's choices are stored only in the browser's `localStorage`.
- **CDN embed:** the visitor's browser loads the widget files from `widgets.professional-hosting.com` (served via Cloudflare). Like every web request, this transmits the visitor's IP address. **Self-hosting** the files avoids this request.
- **Read-aloud (TTS):** uses the browser's speech synthesis with a voice on the device. Only when the device has no voice for the page's language does it use a network voice, which can send the text read aloud to the browser or OS vendor.
- **Never forward widget events or state to analytics** — see [Analytics and events](#analytics-and-events).

## What is stored

Everything lives in the visitor's `localStorage` on their own device. Nothing is transmitted.

| Key                                                    | Contents                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `accessibility-widget` (configurable via `storageKey`) | JSON with the chosen settings: features on/off, font-size / line-height / letter-spacing level, contrast mode, enlarged controls, FAB position (only after dragging) or the FAB corner chosen in the panel, chosen widget language, read-aloud speed, and per applied profile its ID with the values it replaced (`profileUndo`) |
| `accessibility-widget-pos` (`<storageKey>-pos`)        | Panel position (x/y) — only after the visitor dragged the panel                                                                                                                                                                                                                                                                  |

- No expiry: the entries persist until the visitor resets the widget (panel reset or `AccessibilityWidget.reset()`) or clears the site data in the browser.
- **Applied profiles are stored:** the ID of each applied profile (e.g. `seizureSafe`) with the values its activation replaced (`profileUndo`), so that pressing the profile again takes it back. The record goes when the profile is taken back or the widget is reset. Like the feature combination itself, the IDs allow inferences about health (see the warning below); they stay on the device.
- **`initialFeatures`** apply without anything being stored: the entry is written only when the visitor changes a setting.
- Read aloud and structure navigation are not stored: they are off again after a reload.

## What is transmitted

| Embedding                                    | Requests to third parties                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CDN** (`widgets.professional-hosting.com`) | The browser fetches the loader on page load and core + CSS when the panel opens (right after page load for a visitor with saved settings or with reading mask, reading guide or pause animations on). Each request necessarily transmits the IP address plus technical data such as time, requested file and user agent. The CDN sets no cookies. |
| **Self-hosted** (npm / own `dist/`)          | None — the files come from your own origin.                                                                                                                                                                                                                                                                                                       |

Apart from loading its own files, the widget makes **no** network requests (no beacons, no telemetry, no error reporting).

## Text-to-speech (Web Speech API)

The read-aloud feature uses the browser's built-in [Web Speech API](https://developer.mozilla.org/docs/Web/API/SpeechSynthesis). It reads the selected text, or else the page's main content, in the language the page declares for it, and chooses the voice itself:

- **Local voices** synthesise the text on the device. The widget always takes a local voice for the page's language when the device has one.
- **Network / cloud voices** (offered by some browsers, e.g. some voices in Chrome) send the text to the browser or OS vendor for synthesis. The widget uses one only when the device has no local voice for the page's language.
- Visitors who want to rule this out can install a local voice for the language in their operating system. As the host, mention it in your privacy policy, or turn the feature off with `disabledFeatures: ['tts']`.

## Analytics and events

The runtime API (`AccessibilityWidget.on(…)`, `accessibility-widget:*` events, `getState()`) exists so your page can **react locally** — e.g. move a chat bubble while the panel is open.

> [!WARNING]
> **Do not send profile IDs, feature state or other widget events to analytics.** Profile IDs such as `blind`, `visionImpaired` or `seizureSafe` — also those in `getState().profileUndo` — and even feature combinations allow inferences about a visitor's health or disability. Such data is special-category data under Art. 9 GDPR, which the CJEU interprets broadly (judgment of 4 October 2024, C-21/23, _Lindenapotheke_). Do not process it without an explicit legal basis under Art. 9(2) GDPR.

## Consent

The widget sets no cookies. Storing the settings a visitor actively chooses serves the function the visitor explicitly requested; in our assessment this falls under § 25(2) no. 2 TDDDG and needs no consent banner. What remains to check yourself is anything your own page does with widget events.

## Model text for your privacy policy

A German model text (_Mustertext_) for the host's privacy policy is in the [German section](#mustertext-für-ihre-datenschutzerklärung).

---

<a id="-deutsch"></a>

## 🇩🇪 Deutsch

> Was das Widget speichert, was übertragen wird und was in deine Datenschutzerklärung gehört.

[🇬🇧 English](#english) · **🇩🇪 Deutsch**

> Diese Seite beschreibt das technische Verhalten des Widgets. Sie ist keine Rechtsberatung — gleiche das Ergebnis mit deinem Gesamt-Setup und deiner bzw. deinem Datenschutzbeauftragten ab.

### Zusammenfassung

- **Keine Cookies, kein Tracking, keine Analytics, kein Fingerprinting.** Das Widget sendet keine Daten.
- **Einstellungen bleiben auf dem Gerät:** Die Auswahl der Besucher:innen liegt ausschließlich im `localStorage` des Browsers.
- **Einbindung über das CDN:** Der Browser der Besucher:innen lädt die Widget-Dateien von `widgets.professional-hosting.com` (ausgeliefert über Cloudflare). Wie bei jedem Web-Request wird dabei die IP-Adresse übertragen. **Self-Hosting** der Dateien vermeidet diesen Request.
- **Vorlesefunktion (TTS):** nutzt die Sprachausgabe des Browsers mit einer Stimme auf dem Gerät. Nur wenn das Gerät keine Stimme für die Sprache der Seite hat, nutzt sie eine Netzwerk-Stimme, die den vorgelesenen Text an den Browser- bzw. Betriebssystem-Anbieter übertragen kann.
- **Widget-Events oder -Zustand nie an Analytics weitergeben** — siehe [Analytics und Events](#analytics-und-events).

### Was gespeichert wird

Alles liegt im `localStorage` auf dem eigenen Gerät der Besucher:innen. Nichts wird übertragen.

| Schlüssel                                                 | Inhalt                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `accessibility-widget` (konfigurierbar über `storageKey`) | JSON mit den gewählten Einstellungen: Features an/aus, Stufe für Schriftgröße / Zeilenabstand / Zeichenabstand, Kontrastmodus, vergrößerte Bedienelemente, FAB-Position (nur nach Verschieben) oder die im Panel gewählte FAB-Ecke, gewählte Widget-Sprache, Vorlesetempo und je angewendetem Profil dessen ID mit den Werten, die es ersetzt hat (`profileUndo`) |
| `accessibility-widget-pos` (`<storageKey>-pos`)           | Panel-Position (x/y) — nur nachdem das Panel verschoben wurde                                                                                                                                                                                                                                                                                                     |

- Kein Ablaufdatum: Die Einträge bleiben, bis das Widget zurückgesetzt wird (Reset im Panel oder `AccessibilityWidget.reset()`) oder die Websitedaten im Browser gelöscht werden.
- **Angewendete Profile werden gespeichert:** die ID jedes angewendeten Profils (z. B. `seizureSafe`) mit den Werten, die seine Aktivierung ersetzt hat (`profileUndo`), damit ein erneuter Klick das Profil zurücknimmt. Der Eintrag verschwindet, wenn das Profil zurückgenommen oder das Widget zurückgesetzt wird. Wie die Feature-Kombination selbst lassen die IDs Rückschlüsse auf die Gesundheit zu (siehe Warnhinweis unten); sie bleiben auf dem Gerät.
- **`initialFeatures`** wirken, ohne dass etwas gespeichert wird: Der Eintrag entsteht erst, wenn Besucher:innen eine Einstellung ändern.
- Vorlesen und Strukturnavigation werden nicht gespeichert: Nach einem Neuladen sind sie wieder aus.

### Was übertragen wird

| Einbindung                                   | Requests an Dritte                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CDN** (`widgets.professional-hosting.com`) | Der Browser lädt den Loader beim Seitenaufruf und Core + CSS beim Öffnen des Panels (schon direkt nach dem Laden der Seite, wenn Einstellungen gespeichert oder Lesemaske, Leseführung oder „Animationen pausieren“ an sind). Jeder Request überträgt technisch zwingend die IP-Adresse sowie technische Daten wie Zeitpunkt, angeforderte Datei und User-Agent. Das CDN setzt keine Cookies. |
| **Self-Hosted** (npm / eigenes `dist/`)      | Keine — die Dateien kommen vom eigenen Origin.                                                                                                                                                                                                                                                                                                                                                |

Abgesehen vom Laden seiner eigenen Dateien stellt das Widget **keine** Netzwerk-Requests (keine Beacons, keine Telemetrie, kein Error-Reporting).

### Vorlesefunktion (Web Speech API)

Die Vorlesefunktion nutzt die eingebaute [Web Speech API](https://developer.mozilla.org/de/docs/Web/API/SpeechSynthesis) des Browsers. Sie liest den markierten Text, sonst den Hauptinhalt der Seite, in der Sprache, die die Seite dafür angibt, und wählt die Stimme selbst:

- **Lokale Stimmen** erzeugen die Sprachausgabe auf dem Gerät. Das Widget nimmt immer eine lokale Stimme für die Sprache der Seite, wenn das Gerät eine hat.
- **Netzwerk-/Cloud-Stimmen** (bieten manche Browser an, z. B. einige Stimmen in Chrome) senden den Text zur Sprachsynthese an den Browser- bzw. Betriebssystem-Anbieter. Das Widget nutzt sie nur, wenn das Gerät keine lokale Stimme für die Sprache der Seite hat.
- Wer das ausschließen möchte, installiert im Betriebssystem eine lokale Stimme für die Sprache. Als Betreiber:in erwähnst du das in der Datenschutzerklärung oder schaltest die Funktion mit `disabledFeatures: ['tts']` ab.

### Analytics und Events

Die Runtime-API (`AccessibilityWidget.on(…)`, `accessibility-widget:*`-Events, `getState()`) ist dafür da, dass deine Seite **lokal reagieren** kann — z. B. eine Chat-Bubble verschieben, solange das Panel offen ist.

> [!WARNING]
> **Profil-IDs, Feature-Zustände oder andere Widget-Events nicht an Analytics senden.** Profil-IDs wie `blind`, `visionImpaired` oder `seizureSafe` — auch die in `getState().profileUndo` — und schon Kombinationen von Features lassen Rückschlüsse auf Gesundheit bzw. Behinderung der Besucher:innen zu. Das sind besondere Kategorien personenbezogener Daten nach Art. 9 DSGVO, die der EuGH weit auslegt (Urteil vom 4. Oktober 2024, C-21/23, _Lindenapotheke_). Ohne ausdrückliche Rechtsgrundlage nach Art. 9 Abs. 2 DSGVO dürfen sie nicht verarbeitet werden.

### Einwilligung

Das Widget setzt keine Cookies. Das Speichern der Einstellungen, die Besucher:innen aktiv wählen, dient der von ihnen ausdrücklich gewünschten Funktion; nach unserer Einschätzung fällt das unter § 25 Abs. 2 Nr. 2 TDDDG und braucht kein Consent-Banner. Selbst zu prüfen ist, was deine eigene Seite mit Widget-Events macht.

### Mustertext für Ihre Datenschutzerklärung

Ohne Gewähr — an das eigene Setup anpassen. Den CDN-Absatz nur bei Einbindung über das CDN übernehmen, den Vorlese-Absatz nur, wenn die Vorlesefunktion aktiv ist. Platzhalter stehen in `[eckigen Klammern]`.

```text
Barrierefreiheits-Einstellungen

Auf unserer Website bieten wir ein Widget an, mit dem Sie die Darstellung
an Ihre Bedürfnisse anpassen können (z. B. Schriftgröße, Kontrast,
Zeilenabstand, Lesehilfen, Vorlesefunktion). Das Widget setzt keine
Cookies und führt kein Tracking durch.

Speicherung auf Ihrem Endgerät: Die von Ihnen gewählten Einstellungen,
auch angewendete Profile, werden ausschließlich lokal im Speicher Ihres
Browsers (localStorage, Schlüssel „[accessibility-widget]") abgelegt,
damit sie beim nächsten Besuch wieder angewendet werden. Diese Daten
werden weder an uns noch an Dritte übermittelt. Die Speicherung ist
unbedingt erforderlich, um die von Ihnen ausdrücklich gewünschte
Funktion bereitzustellen (§ 25 Abs. 2 Nr. 2 TDDDG). Sie können die
Einstellungen jederzeit über „Zurücksetzen" im Widget oder durch
Löschen der Websitedaten in Ihrem Browser entfernen.

Auslieferung der Widget-Dateien: Die Programmdateien des Widgets werden
von widgets.professional-hosting.com geladen und über das
Content-Delivery-Network von Cloudflare ausgeliefert. Dabei überträgt Ihr
Browser technisch bedingt Ihre IP-Adresse sowie Angaben wie Datum und
Uhrzeit, die angeforderte Datei und den Browsertyp. Rechtsgrundlage ist
unser berechtigtes Interesse an einer schnellen und zuverlässigen
Auslieferung der Website (Art. 6 Abs. 1 lit. f DSGVO). [Angaben zu
Empfängern und ggf. Drittlandübermittlung ergänzen.]

Vorlesefunktion: Die Vorlesefunktion nutzt die Sprachausgabe Ihres
Browsers bzw. Betriebssystems (Web Speech API) und wählt dafür eine
Stimme, die den Text auf Ihrem Gerät verarbeitet. Nur wenn Ihr Gerät für
die Sprache der Seite keine solche Stimme hat, nutzt sie eine Online-
bzw. Cloud-Stimme; dabei kann der vorzulesende Text zur Sprachsynthese an
den Anbieter Ihres Browsers oder Betriebssystems übertragen werden. Auf
diese Verarbeitung haben wir keinen Einfluss. Lokale Stimmen können Sie
in den Einstellungen Ihres Betriebssystems installieren.
```
