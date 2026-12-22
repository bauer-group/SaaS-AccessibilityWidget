# FAQ

<a id="-deutsch"></a>

> Häufige Fragen von Website-Betreiber:innen zum Accessibility Widget: Recht, Datenschutz, Technik, Sprachen.

**🇩🇪 Deutsch** · [🇬🇧 English](#english)

Diese Antworten beschreiben, was das Widget tut und was nicht. Sie sind keine Rechtsberatung.

## Macht das Widget meine Website BFSG-konform?

**Nein.** Das Barrierefreiheitsstärkungsgesetz (BFSG) stellt Anforderungen an die Dienstleistung selbst, also an deine Website oder deinen Shop. Ein Widget, das zusätzlich eingebunden wird, erfüllt sie nicht an ihrer Stelle.

- **Für wen das BFSG gilt:** unter anderem für Dienstleistungen im elektronischen Geschäftsverkehr, die Verbraucher:innen nach dem 28. Juni 2025 erbracht werden (§ 1 Abs. 3 Nr. 5 BFSG). Für Kleinstunternehmen, die Dienstleistungen anbieten oder erbringen, gilt die Barrierefreiheitspflicht des § 3 Abs. 1 BFSG nicht (§ 3 Abs. 3 BFSG). Ob und wie weit das Gesetz für dein Angebot gilt, prüfst du selbst.
- **Was § 14 BFSG verlangt:** Eine Dienstleistung darf nur angeboten werden, wenn sie die Barrierefreiheitsanforderungen der Verordnung nach § 3 Abs. 2 BFSG (BFSGV) erfüllt und wenn die Informationen nach Anlage 3 Nr. 1 BFSG erstellt und der Allgemeinheit in barrierefreiem Format zugänglich gemacht sind (§ 14 Abs. 1). Die Anforderungen sind fortlaufend zu erfüllen, auch wenn sich die Dienstleistung, die Anforderungen oder die Normen ändern (§ 14 Abs. 3).
- **Die Erklärung nach Anlage 3:** in den AGB oder auf andere deutlich wahrnehmbare Weise, mindestens mit einer allgemeinen Beschreibung der Dienstleistung, den Erläuterungen, die zum Verständnis ihrer Durchführung nötig sind, der Beschreibung, wie sie die Barrierefreiheitsanforderungen erfüllt, und der zuständigen Marktüberwachungsbehörde. Eine Vorlage dafür: [accessibility-statement-template.md](./accessibility-statement-template.md). Im Widget verlinkst du sie mit `statementUrl`.
- **Konformität entsteht auf der Website selbst:** durch barrierefreies Markup, Inhalte (z. B. Alternativtexte, Überschriften, Formularbeschriftungen), Tastaturbedienbarkeit und Kontraste, geprüft z. B. gegen EN 301 549 und WCAG 2.2 AA. Das Widget repariert nichts davon: Es verändert die Semantik und die ARIA-Attribute deiner Seite bewusst nicht.
- **Was das Widget ist:** ein zusätzliches Angebot. Besucher:innen stellen Textgröße, Abstände, Kontrast, Lesehilfen und Vorlesen nach ihrem Bedarf ein. Nenne es in deiner Erklärung höchstens als zusätzliches Angebot, nie als Maßnahme, mit der du die Anforderungen erfüllst.

## Welche Daten verarbeitet das Widget? Brauche ich ein Consent-Banner?

Das Widget setzt keine Cookies, trackt nicht und sendet selbst keine Daten. Die gewählten Einstellungen liegen im `localStorage` auf dem Gerät der Besucher:innen. Bei Einbindung über das CDN lädt der Browser die Widget-Dateien von `widgets.professional-hosting.com`; dabei wird wie bei jedem Request die IP-Adresse übertragen, Self-Hosting vermeidet das. Die Vorlesefunktion nutzt eine Stimme auf dem Gerät und nur, wenn es für die Sprache keine hat, eine Netzwerk-Stimme. Widget-Events und -Zustand nie an Analytics weitergeben: Profil-IDs lassen Rückschlüsse auf Gesundheit zu (Art. 9 DSGVO). Einwilligung, Details und ein Mustertext für die Datenschutzerklärung: [privacy.md](./privacy.md#-deutsch).

## Funktioniert das Widget mit einer strengen Content Security Policy?

Ja, ohne `'unsafe-inline'` und `'unsafe-eval'`. Es gibt Rezepte für Nonce, Hash und Self-Hosting, für `connect-src` (Sprachpakete) und für Trusted Types (Policy `accessibility-widget`): [csp.md](./csp.md#-deutsch).

## Funktioniert es in Single-Page-Apps (React, Vue, Next.js, Nuxt, Astro, Turbo, htmx)?

Ja, ohne Framework-Paket: den Loader einmal pro Seitenaufruf laden, Navigationen brauchen nichts weiter. Ersetzt ein Router den `<body>`, setzt das Widget sich selbst wieder ein; `AccessibilityWidget.destroy()` und `mount()` nehmen es auf einzelnen Ansichten heraus und bringen es zurück. Snippets je Framework: [spa.md](./spa.md#-deutsch).

## Kann ich das Widget selbst hosten?

Ja. Installiere `@bauer-group/accessibility-widget` und kopiere das ganze `dist/`-Verzeichnis eines Builds (mit dem Ordner `i18n/` der Sprachpakete) in einen statisch ausgelieferten Ordner; der Loader findet Core und Stylesheet neben sich. Dann gehen keine Requests an das CDN, Updates spielst du aber selbst ein. Anleitung: [usage.md](./usage.md#2-npm--self-hosted); was sich beim Update ändert: [migration.md](./migration.md#update-von-14-oder-15).

## Ist das Widget selbst barrierefrei?

Für seine eigene Oberfläche, den Button und das Panel, gibt es einen Konformitätsbericht nach VPAT 2.5 EU, geprüft gegen EN 301 549 V4.1.1: [acr.md](./acr.md#-deutsch-zusammenfassung). Er nennt für jedes Kriterium das Ergebnis und die Begründung, auch was noch aussteht (Tests mit Screenreadern). Er gilt nur für das Widget, nicht für deine Website.

## Wie gut sind die Übersetzungen?

Das Panel gibt es in 39 Sprachen: alle EU-Amtssprachen und alle Sprachen mit mindestens ~8 Mio. Sprechern, deren Schrift mit Standard-Systemschriften dargestellt wird. Die meisten sind ohne Muttersprachler-Review übersetzt; Ausnahmen sind nur Deutsch und Englisch, die Ausgangssprachen des Projekts, und Lettisch, ein Community-Beitrag. Die zehn in 1.7 hinzugekommenen EU-Sprachen (`bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`) sind ebenfalls ohne Review übersetzt. Korrekturen sind willkommen: [CONTRIBUTIONS-WANTED.md](../CONTRIBUTIONS-WANTED.md#-deutsch).

## Kann ich das Aussehen anpassen?

Die Farbe des Buttons (`primaryColor`), seine Ecke, den Abstand und den z-index; das Panel behält seine geprüfte Palette, hell oder dunkel nach Einstellung der Besucher:innen. Was öffentlich ist und was nicht: [theming.md](./theming.md#-deutsch).

---

<a id="english"></a>

## 🇬🇧 English

> Frequent questions from website operators about the Accessibility Widget: law, privacy, technology, languages.

[🇩🇪 Deutsch](#-deutsch) · **🇬🇧 English**

These answers describe what the widget does and does not do. They are not legal advice.

### Does the widget make my website conform to the BFSG?

**No.** The German Accessibility Strengthening Act (Barrierefreiheitsstärkungsgesetz, BFSG) sets requirements for the service itself, that is, your website or shop. A widget embedded on top does not meet them in its place.

- **Whom the BFSG applies to:** among others, e-commerce services provided to consumers after 28 June 2025 (§ 1(3) no. 5 BFSG). The accessibility obligation of § 3(1) BFSG does not apply to micro-enterprises that offer or provide services (§ 3(3) BFSG). Whether and how far the act applies to your offer is yours to check.
- **What § 14 BFSG requires:** a service may only be offered if it meets the accessibility requirements of the ordinance under § 3(2) BFSG (the BFSGV) and if the information under Annex 3 no. 1 BFSG has been prepared and made available to the public in an accessible format (§ 14(1)). The requirements must be met continuously, also when the service, the requirements or the standards change (§ 14(3)).
- **The statement under Annex 3:** in the terms and conditions or in another clearly noticeable way, with at least a general description of the service, the explanations needed to understand how it is carried out, a description of how it meets the accessibility requirements, and the competent market surveillance authority. A German template: [accessibility-statement-template.md](./accessibility-statement-template.md). Link it in the widget with `statementUrl`.
- **Conformance comes from the website itself:** accessible markup, content (e.g. text alternatives, headings, form labels), keyboard operation and contrast, checked e.g. against EN 301 549 and WCAG 2.2 AA. The widget repairs none of this: by design it does not change your page's semantics or ARIA attributes.
- **What the widget is:** an additional offer. Visitors adjust text size, spacing, contrast, reading aids and read aloud to their needs. Mention it in your statement as an additional offer at most, never as a measure by which you meet the requirements.

### What data does the widget process? Do I need a consent banner?

The widget sets no cookies, does not track and sends no data itself. The chosen settings stay in the visitor's `localStorage`. With the CDN embed, the browser loads the widget files from `widgets.professional-hosting.com`, which transmits the IP address like every request; self-hosting avoids that. Read aloud uses a voice on the device, and a network voice only when the device has none for the language. Never forward widget events or state to analytics: profile IDs allow inferences about health (Art. 9 GDPR). Consent, details and a model text for your privacy policy: [privacy.md](./privacy.md).

### Does the widget work with a strict Content Security Policy?

Yes, without `'unsafe-inline'` and `'unsafe-eval'`. There are recipes for a nonce, a hash and self-hosting, for `connect-src` (locale packs) and for Trusted Types (policy `accessibility-widget`): [csp.md](./csp.md).

### Does it work in single-page apps (React, Vue, Next.js, Nuxt, Astro, Turbo, htmx)?

Yes, without a framework package: load the loader once per page load; navigation needs nothing else. When a router replaces `<body>`, the widget puts itself back; `AccessibilityWidget.destroy()` and `mount()` take it off single views and bring it back. Snippets per framework: [spa.md](./spa.md).

### Can I host the widget myself?

Yes. Install `@bauer-group/accessibility-widget` and copy the whole `dist/` directory of one build (with the `i18n/` folder of locale packs) into a statically served folder; the loader finds core and stylesheet next to itself. No request then goes to the CDN, but you install updates yourself. How: [usage.md](./usage.md#2-npm--self-hosted); what changes on an update: [migration.md](./migration.md#upgrading-from-14-or-15).

### Is the widget itself accessible?

Its own user interface, the button and the panel, has a conformance report in the VPAT 2.5 EU format, evaluated against EN 301 549 V4.1.1: [acr.md](./acr.md). It gives the result and the reasoning for every criterion, including what is still pending (screen-reader tests). It covers the widget only, not your website.

### How good are the translations?

The panel comes in 39 languages: every official EU language and every language with at least ~8 million speakers whose script renders with standard system fonts. Most are translated without native-speaker review; the only exceptions are German and English, the project's source languages, and Latvian, a community contribution. The ten EU languages added in 1.7 (`bg`, `hr`, `da`, `et`, `fi`, `ga`, `lt`, `mt`, `sk`, `sl`) are translated without review as well. Corrections are welcome: [CONTRIBUTIONS-WANTED.md](../CONTRIBUTIONS-WANTED.md).

### Can I change how it looks?

The button's colour (`primaryColor`), its corner, its offset and its z-index; the panel keeps its tested palette, light or dark by the visitor's setting. What is public and what is not: [theming.md](./theming.md).
