import type { Dict } from './index';

/**
 * German page-chrome dictionary. Declared `: Dict` so a missing or renamed key
 * fails `typecheck` — DE/EN parity is enforced against the canonical `en.ts`.
 */
export const de: Dict = {
  meta: {
    titles: {
      home: 'Accessibility Widget — Barrierefreiheits-Einstellungen für deine Besucher:innen',
      configuration: 'Konfiguration — Accessibility Widget',
      api: 'Runtime-API — Accessibility Widget',
      events: 'Events — Accessibility Widget',
      playground: 'Playground — Accessibility Widget',
      statement: 'Erklärung zur Barrierefreiheit — Accessibility Widget',
      impressum: 'Impressum — Accessibility Widget',
      easyRead: 'Leichte Sprache — Accessibility Widget',
      signLanguage: 'Gebärdensprache — Accessibility Widget',
      scanner: 'Scanner-Testziel — Accessibility Widget',
    },
    description:
      'Barrierefreiheits-Einstellungen für deine Besucher:innen: ein lazy-loading Widget, das die Barrierefreiheit deiner Website ergänzt — nicht ersetzt. 39 Sprachen, ~8,5 KB Loader, kein Tracking, kein DOM/ARIA-Override der Host-Seite. Jetzt die Live-Demo ausprobieren.',
  },

  nav: {
    home: 'Startseite',
    api: 'API',
    github: 'GitHub',
    skip: 'Zum Hauptinhalt springen',
    configuration: 'Konfiguration',
    events: 'Events',
    playground: 'Playground',
    langLabel: 'Seitensprache',
    mainLabel: 'Hauptnavigation',
  },

  hero: {
    eyebrow: 'Barrierefreiheits-Einstellungen für deine Besucher:innen',
    title: 'Ergänzt die Barrierefreiheit deiner Website —',
    titleAccent: 'ersetzt sie nicht',
    lede: 'Ein lazy-loading Widget, mit dem Besucher:innen Kontrast, Schriftgröße, Abstände, Lesehilfen u. v. m. anpassen: ~8,5 KB Loader, ~24 KB Core, <strong>39 Sprachen</strong>, keine Cookies, kein Tracking, kein DOM/ARIA-Override deiner Seite. Konformität mit BFSG oder WCAG entsteht weiterhin durch deinen eigenen barrierefreien Code.',
    codeCaption: 'Einbinden mit einem Script-Tag:',
    copy: 'Kopieren',
    copied: 'Kopiert ✓',
    openBtn: 'Widget öffnen',
    resetBtn: 'Einstellungen zurücksetzen',
    hint: 'Oder nutze das Tastaturkürzel <kbd>Alt</kbd> + <kbd>Umschalt</kbd> + <kbd>K</kbd> — oder den Button unten rechts.',
  },

  facts: {
    label: 'Kurzfakten',
    loaderT: 'Loader',
    loaderV: '~8,5 KB',
    loaderU: 'gzip',
    coreT: 'Core',
    coreV: '~24 KB',
    coreU: 'gzip',
    localesT: 'Sprachen',
    localesV: '39',
    localesU: 'Locales',
    depsT: 'Dependencies',
    depsV: '0',
    depsU: 'zero runtime',
  },

  features: {
    heading: 'Warum dieses Widget',
    lead: 'Eine ehrliche Präferenz-Ebene — kein magischer Compliance-Knopf. Gebaut, um Nutzer:innen echten Mehrwert zu geben, ohne dein Markup anzufassen.',
    onelineT: 'Eine Zeile zur Integration',
    onelineB:
      'Ein einziges <code>&lt;script&gt;</code>-Tag, deferred. Kein Build-Schritt, kein Framework-Lock-in. Der Core lädt nur bei Bedarf: wenn sich das Panel öffnet, wenn dein Skript eine Einstellung ändert, oder im Leerlauf des Browsers, wenn die Einstellungen der Besucher:innen es erfordern.',
    nodomT: 'Kein DOM/ARIA-Override',
    nodomB:
      'Das Widget schreibt dein Markup oder ARIA nie um. Es legt Nutzer-Präferenzen darüber — und kann so nie eine bereits barrierefreie Seite kaputtmachen.',
    privacyT: 'Kein Tracking, keine Cookies',
    privacyB:
      'Keine Analytics, keine Cookies, keine Tracking-Requests. Präferenzen liegen im <code>localStorage</code> auf dem Gerät der Besucher:innen. Bei Einbindung über das CDN lädt der Browser die Widget-Dateien von unserem CDN — per Self-Hosting entfällt dieser Request.',
    i18nT: '39 Sprachen, RTL-fähig',
    i18nB:
      'Erkennt die Seiten- oder Browsersprache automatisch und rendert das Panel entsprechend, auf Englisch, wo keine davon unterstützt wird — inklusive vollständigem Rechts-nach-Links-Layout für Arabisch, Hebräisch, Persisch und Urdu. Alle EU-Amtssprachen sind dabei; die meisten Übersetzungen hatten noch kein Muttersprachler-Review — Korrekturen willkommen.',
    profilesT: 'Kuratierte Profile',
    profilesB:
      'Fünf Ein-Klick-Presets, jedes nach seiner Wirkung benannt, bündeln die passenden Features für echte Bedürfnisse.',
    lightT: 'Leichtgewichtig per Design',
    lightB:
      'Ein ~8,5 KB Loader — kleiner als die meisten Analytics-Snippets. Der schwerere Core wird bei Bedarf nachgeladen und ist beim Build budget-gedeckelt.',
    links:
      'Deine eigenen Angebote im Panel: Links zu deiner Barrierefreiheitserklärung, zum Melden einer Barriere und zu deinen Seiten in Leichter Sprache und Gebärdensprache. Diese Demo setzt alle vier; jeder erscheint nur, wenn du ihn <a href="/configuration.html#cfg-legal">konfigurierst</a>.',
    explore:
      'Entdecke das Widget: <a href="/configuration.html">Konfiguration</a> · <a href="/api.html">API</a> · <a href="/events.html">Events</a> · <a href="/playground.html">Playground</a>.',
  },

  profiles: {
    heading: 'Profil ausprobieren',
    groupLabel: 'Profil-Presets',
    lead: 'Ein Klick aktiviert ein kuratiertes Set aus Features via <code>AccessibilityWidget.applyProfile()</code>. Änderungen sind <strong>sofort sichtbar</strong> auf dieser Seite und persistieren.',
    footnote:
      'Kein passendes Profil? <button type="button" class="link-btn" data-action="open">Alle Features einzeln wählen →</button>',
    seeLabel: 'Besser sehen',
    seeHint: 'Größere Schrift · Hoher Kontrast · Links hervorheben · Dicker Fokus · Großer Cursor',
    operateLabel: 'Leichter bedienen',
    operateHint: 'Großer Cursor · Animationen pausiert · Dicker Fokus',
    readLabel: 'Besser lesen',
    readHint: 'Lesefreundliche Schrift · Zeilenabstand · Buchstabenabstand · Leseführung',
    motionLabel: 'Weniger Bewegung',
    motionHint: 'Animationen pausiert · Graustufen',
    distractLabel: 'Weniger Ablenkung',
    distractHint: 'Lesemaske · Animationen pausiert · Dicker Fokus',
  },

  trial: {
    heading: 'Sprache & Zurücksetzen',
    lead: 'Alle Änderungen werden im <code>localStorage</code> persistiert und bei jedem Seitenaufruf erneut angewendet, sobald die Seite geparst ist.',
    localeKicker: 'Live; „Auto“ lädt neu',
    localeTitle: 'Sprache wechseln',
    localeBody:
      '39 Sprachen verfügbar, die meisten ohne Muttersprachler-Review übersetzt. Das Panel rerendert live via <code>AccessibilityWidget.setLocale()</code>, persistiert im Widget-State. „Auto“ lädt die Seite neu, weil 2.x zur Laufzeit nicht zur automatischen Erkennung zurückschalten kann.',
    localeLabel: 'Widget-Sprache',
    resetKicker: 'Alles zurück',
    resetTitle: 'Präferenzen löschen',
    resetBody:
      'Ruft <code>AccessibilityWidget.reset()</code> auf: löscht den <code>localStorage</code>-Key und bringt die Seite ohne Neuladen zurück in den <em>niemals-konfigurierten</em> Zustand.',
    resetBtn: 'Alle Einstellungen zurücksetzen',
  },

  sample: {
    heading: 'Beispielinhalt',
    lead: 'Dieser Text reagiert auf alle Widget-Einstellungen. Aktiviere Schriftgröße, Kontrast oder Lesehilfen und beobachte die Veränderung hier.',
    legalTitle: 'Rechtlicher Hintergrund',
    legalBody1:
      'Seit dem 28. Juni 2025 verlangt das <a href="https://www.gesetze-im-internet.de/bfsg/" rel="noopener">Barrierefreiheitsstärkungsgesetz (BFSG)</a> Barrierefreiheit für bestimmte Produkte und Dienstleistungen für Verbraucher:innen — u. a. im elektronischen Geschäftsverkehr; Kleinstunternehmen, die Dienstleistungen erbringen, sind ausgenommen. Es setzt die Richtlinie (EU) 2019/882 (European Accessibility Act, EAA) um. Technischer Maßstab ist die EN 301 549, deren Web-Anforderungen auf den <a href="https://www.w3.org/TR/WCAG22/" rel="noopener">WCAG</a> aufbauen (WCAG 2.2 AA seit V4.1.1).',
    legalBody2:
      'Ein Widget ersetzt keinen sauberen Code. Aber eine gut implementierte Präferenz-Ebene (Kontrast, Schriftgröße, Fokusrahmen, TTS) ist ein echter Gewinn für Nutzer:innen — und ein sichtbares Bekenntnis des Betreibers.',
    animTitle: 'Animations-Test',
    animBody:
      'Dieser Punkt pulsiert, bis du im Widget <em>Animationen pausieren</em> aktivierst. Wenn dein System weniger Bewegung anfordert (<code>prefers-reduced-motion</code>), stoppt diese Seite den Punkt selbst, und das Widget schaltet alle eigenen Übergänge ab.',
  },

  quickstart: {
    heading: 'Integration',
    lead: 'Ein Script-Tag deckt 95 % der Fälle ab. Für Build-Tools und 13 Framework-/CMS-/Shop-Integrationen siehe die Optionen unten.',
    cdnKicker: 'Empfohlen',
    cdnTitle: 'CDN — eine Zeile',
    cdnBody:
      'Der <code>v2</code>-Alias liefert immer das neueste Release von 2.x; <code>v1</code> bleibt auf dem letzten Release von 1.x. Erkennt die Sprache automatisch, rendert den FAB unten rechts, persistiert Präferenzen. Update von 1.x? Lies den <a href="https://github.com/bauer-group/SaaS-AccessibilityWidget/blob/main/docs/migration.md#update-von-1x-auf-20" rel="noopener">Migrationsleitfaden</a>.',
    prodTitle: 'Produktion: Version pinnen + SRI',
    prodBody:
      'Pinne einen unveränderlichen <code>…/&lt;version&gt;/…</code>-Pfad und sichere ihn mit Subresource Integrity. Ersetze <code>2.x.y</code> und <code>sha384-…</code> durch die aktuelle Version und den Loader-Hash aus <a href="https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json" rel="noopener"><code>…/v2/integrity.json</code></a>.',
    npmKicker: 'Bundler',
    npmTitle: 'npm',
    npmBody:
      'Installiere <code>@bauer-group/accessibility-widget</code> für typisierte Config und Asset-Pfade in deiner Build-Pipeline.',
    integrationsKicker: '13 Integrationen',
    integrationsTitle: 'Frameworks, CMS & Shops',
    integrationsBody:
      'React · Vue · Angular · Svelte · Next.js · Nuxt · Astro · WordPress · TYPO3 · Drupal · Shopify · Shopware · Magento — gepflegt im eigenen Repo.',
    integrationsLink: 'Integrations-Repo öffnen →',
  },

  api: {
    heading: 'Runtime-API — live',
    lead: 'Jede Methode und Eigenschaft von <code>window.AccessibilityWidget</code> mit einem Klick — nur <code>on()</code> behandelt die Seite <a href="/events.html">Events</a>. Die Rückgabe des letzten Aufrufs erscheint unter „Ergebnis“.',
    controlHeading: 'Kontrolle',
    lifecycleHeading: 'Lebenszyklus',
    lifecycleHint:
      'Nach <code>destroy()</code> hängt jeder Aufruf, der Einstellungen zeigt oder ändert — <code>open()</code>, <code>set()</code>, <code>applyProfile()</code>, <code>setLocale()</code>, <code>setPosition()</code>, <code>reset()</code> — das Widget zuerst wieder ein, wie <code>mount()</code>.',
    featuresHeading: 'Features & Profile',
    langHeading: 'Sprache',
    posHeading: 'FAB-Position',
    inspectHeading: 'Inspektion',
    resultHeading: 'Ergebnis',
    resultPlaceholder: 'Klicke eine API-Methode, um hier Ergebnis & Rückgabewert zu sehen.',
    statusDone: 'erledigt',
    statusShown: 'angezeigt unter „Ergebnis“',
    statusFailed: 'fehlgeschlagen, siehe „Ergebnis“',
    statusNotLoaded: 'Widget noch nicht geladen',
    methodsTitle: 'Methoden und Eigenschaften',
    colMethod: 'Methode',
    colSignature: 'Signatur',
    colPurpose: 'Zweck',
    mOpen: 'Panel öffnen (lädt den Core bei Bedarf)',
    mClose: 'Panel schließen',
    mReset: 'Alle Einstellungen ohne Neuladen der Seite zurücksetzen',
    mSet: 'Einzelnes Feature umschalten',
    mApply: 'Profil-Preset anwenden',
    mLocale: 'Sprache zur Laufzeit wechseln (persistent, Panel rerendert live)',
    mPosition: 'FAB auf { x, y } setzen oder mit null zum Anker zurück',
    mState: 'Den persistierten Zustand synchron lesen',
    mMount:
      'Das Widget nach destroy() mit den gespeicherten Einstellungen wieder einhängen; ändert nichts, solange es eingehängt ist',
    mDestroy:
      'Das Widget von der Seite entfernen; gespeicherte Einstellungen und on()-Abos bleiben',
    mOn: 'Ein Event abonnieren, gibt eine Unsubscribe-Funktion zurück',
    mVersion: 'Version des Loaders, nur lesbar',
    eventsTitle: 'Events',
    colEvent: 'Event',
    colPayload: 'Payload',
    colFires: 'Feuert bei',
    eStateChange: 'Jeder Zustandsänderung (Feature, Profil, Locale, Reset)',
    eOpen: 'Öffnen des Panels',
    eClose: 'Schließen des Panels',
    eProfile: 'Anwenden eines Profil-Presets',
    eLocale: 'Wechsel der Sprache',
    eReset: 'Löschen aller Präferenzen',
    eError:
      'Ladefehler einer Widget-Datei: des Cores (phase core-load) oder eines Sprachpakets (locale-load); oder wenn die CSP der Seite die Trusted-Types-Policy des Widgets nicht erlaubt (trusted-types). source ist immer loader',
  },

  events: {
    heading: 'Event-Stream',
    lead: 'Live-Log aller <code>AccessibilityWidget</code>-Events (CustomEvents auf <code>document</code> unter <code>accessibility-widget:*</code>). Privacy-friendly: die Payloads bleiben hier, werden nirgends gesendet.',
    clear: 'Log leeren',
    cleared: 'Log geleert. Neue Events erscheinen hier.',
    empty:
      'Noch keine Events. Öffne das Panel auf dieser Seite — jede Änderung dort erscheint hier. Das Log umfasst nur diesen Seitenaufruf.',
    refLead:
      'Abonniere mit <code>AccessibilityWidget.on(name, cb)</code> — es gibt eine Unsubscribe-Funktion zurück. Eine Änderung sendet aus dem Panel und über die API dieselben Events; <code>source</code> sagt, woher: <code>panel</code>, <code>api</code> oder <code>loader</code>.',
  },

  state: {
    heading: 'Live-State',
    hint: 'JSON-Dump des persistierten Widget-Zustands — aktualisiert sich live',
    note: 'Quelle: <code>window.AccessibilityWidget.getState()</code> — Poll-Intervall 500 ms.',
  },

  compliance: {
    heading: 'Compliance',
    lead: 'Die Regeln, die deine Website selbst erfüllen muss. Das Widget ergänzt diese Arbeit — Konformität liefert es nicht:',
    bfsgBody:
      'Barrierefreiheitsstärkungsgesetz — deutsche Umsetzung des EAA. Gilt seit dem 28.06.2025 für bestimmte Produkte und Dienstleistungen für Verbraucher:innen, z. B. im elektronischen Geschäftsverkehr; Kleinstunternehmen, die Dienstleistungen erbringen, sind ausgenommen.',
    bfsgLink: 'Gesetzestext →',
    enBody:
      'Europäische Norm für die Barrierefreiheit von IKT. Ihre Web-Anforderungen folgen den WCAG; V4.1.1 (veröffentlicht am 02.09.2026) richtet sie an WCAG 2.2 AA aus.',
    enLink: 'ETSI-Dokument →',
    wcagBody:
      'Web Content Accessibility Guidelines des W3C. De-facto globaler Standard für barrierefreies Web-Design.',
    wcagLink: 'W3C-Recommendation →',
  },

  faq: {
    heading: 'FAQ',
    q1: 'Macht das Widget meine Seite automatisch konform?',
    a1: 'Nein — und wer automatische Konformität verspricht, ist unseriös. Kein Widget kann fehlerhaftes Markup reparieren oder fehlende Semantik ergänzen. Was es hinzufügt, ist eine echte nutzerseitige Präferenz-Ebene — Kontrast, Schriftgröße, Abstände, Fokus, Lesehilfen und Vorlesefunktion — zusätzlich zu dem barrierefreien Code, der weiterhin in deiner Verantwortung liegt. Verstehe es als Ergänzung zur Konformitätsarbeit, niemals als Ersatz.',
    q2: 'Verändert es mein HTML oder ARIA?',
    a2: 'Nein. Das Widget schreibt weder deinen DOM noch deine ARIA-Attribute um. Jede Präferenz wird über eine eigene, isolierte Ebene angewendet — Daten-Attribute am Wurzelelement und ein gekapseltes Stylesheet. Eine bereits barrierefreie Seite kann es so nicht beschädigen und assistive Technologien nicht stören.',
    q3: 'Wie groß ist es wirklich?',
    a3: 'Der Loader ist ~8,5 KB gzip — kleiner als die meisten Analytics-Snippets — und mehr wird beim ersten Laden nicht ausgeliefert. Der ~24 KB große Core wird bei Bedarf nachgeladen: wenn sich das Panel öffnet, wenn dein Skript über die API eine Einstellung ändert, und im Leerlauf des Browsers, wenn wiederkehrende Besucher:innen Einstellungen mit einem aktiven Feature gespeichert haben oder wenn Lesemaske, Leseführung oder pausierte Animationen aktiv sind (sie brauchen den Core). Für beide erzwingt der Build automatisch ein Größenbudget, sie können also nicht unbemerkt anwachsen.',
    q4: 'Gibt es Tracking oder Cookies?',
    a4: 'Kein Tracking, keine Analytics, keine Cookies, kein Fingerprinting — und das Widget selbst sendet nichts: Präferenzen liegen ausschließlich im localStorage auf dem Gerät der Besucher:innen. Eine Einschränkung: Bei Einbindung über das CDN lädt der Browser die Widget-Dateien von widgets.professional-hosting.com (ausgeliefert über Cloudflare); dabei wird — wie bei jedem Web-Request — die IP-Adresse übertragen. Self-Hosting der Dateien vermeidet das. Die Vorlesefunktion nutzt eine Stimme auf dem Gerät; nur wenn es für die Sprache der Seite keine hat, nutzt sie eine Netzwerk-Stimme, die den Text an den Browser- bzw. Betriebssystem-Anbieter übertragen kann.',
    q5: 'Ist es DSGVO-konform? Brauche ich ein Consent-Banner?',
    a5: 'Das Widget setzt keine Cookies und speichert nur die Einstellungen, die Besucher:innen aktiv wählen, lokal im localStorage. Nach unserer Einschätzung ist das für die gewünschte Funktion unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG); für das Widget selbst ist daher in der Regel kein Consent-Banner nötig. Erwähne es in deiner Datenschutzerklärung, einschließlich des CDN-Requests (IP-Adresse) — oder hoste selbst. Widget-Events wie Profil-IDs nie an Analytics weitergeben: Sie können Gesundheitsdaten offenlegen (Art. 9 DSGVO). Details und Mustertext: <a href="https://github.com/bauer-group/SaaS-AccessibilityWidget/blob/main/docs/privacy.md#-deutsch" rel="noopener">Datenschutz-Leitfaden</a>.',
    q6: 'Was kostet es und wie ist es lizenziert?',
    a6: 'Die Nutzung ist kostenlos: Jede:r darf das Widget gratis auf jeder Website einbinden. Es ist dual-lizenziert. Solange du es nur einbindest oder Änderungen am Code selbst wieder offenlegst, gilt die AGPL-3.0-only (Copyleft — Anpassungen müssen unter derselben Lizenz veröffentlicht werden). Erst wenn du das Widget oder geänderten Code in ein eigenes Closed-Source- bzw. proprietäres Produkt einbauen willst, ohne den Quellcode offenzulegen, brauchst du eine kommerzielle Lizenz. Für kommerzielle Konditionen und Support die BAUER GROUP kontaktieren.',
  },

  scanner: {
    heading: 'Scanner-Testziel',
    lead: 'Diese Seite dient automatisierten Scannern (axe-core, pa11y, Lighthouse, Playwright-AxE) als Ziel. In einem Produktivsystem wären diese Barrieren behoben — hier existieren sie als stabile Testfälle:',
    v1: '<code>&lt;img&gt;</code> ohne <code>alt</code>-Attribut',
    v2: 'Link-Text „hier klicken“ (nicht kontextbezogen)',
    v3: 'Button mit Kontrast &lt; 4.5:1',
    v4: 'Formular-<code>&lt;input&gt;</code> ohne Label',
    note: 'Preview-URL für den Scanner: <code>http://localhost:4173/test/scanner-target.html</code> (nach <code>pnpm demo:build &amp;&amp; pnpm demo:preview</code>).',
    imgMore: 'hier klicken',
    imgMoreSuffix: ' für mehr.',
    grayBtn: 'Graue Aktion',
    inputPh: 'Name',
    submit: 'Absenden',
  },

  footer: {
    license: 'AGPL-3.0-only / kommerziell',
    versionLabel: 'Version',
    sri: 'SRI-Hashes',
    npmLink: 'Quellcode (npm)',
    statement: 'Erklärung zur Barrierefreiheit',
    impressum: 'Impressum',
    easyRead: 'Leichte Sprache',
    signLanguage: 'Gebärdensprache',
  },

  statement: {
    title: 'Erklärung zur Barrierefreiheit',
    back: '← Zurück zur Demo',
    intro:
      'Diese Erklärung gilt für die Demo- und Dokumentationswebsite <strong>accessibility.widget.professional-hosting.com</strong> der BAUER GROUP. Sie ist nach Anlage 3 des Barrierefreiheitsstärkungsgesetzes (BFSG) gegliedert.',
    serviceTitle: 'Beschreibung des Angebots',
    serviceBody:
      'Die Website stellt das Open-Source-Widget „Accessibility Widget“ vor: eine Live-Demo, Referenzseiten zu Konfiguration, API und Events, einen Playground sowie Rechtstexte. Die Nutzung ist kostenlos und ohne Registrierung möglich; es werden keine Verträge geschlossen und nichts verkauft.',
    useTitle: 'Nutzung der Website',
    useBody:
      'Alle Inhalte sind direkt im Browser abrufbar. Die Seitensprache lässt sich in der Kopfzeile zwischen Deutsch und Englisch umschalten. Die interaktiven Bereiche (Profile, API-Explorer, Konfiguration, Playground) steuern das Widget nur in deinem Browser — deine Eingaben und Einstellungen bleiben dort. Das Widget öffnest du über den Button unten rechts oder mit <kbd>Alt</kbd> + <kbd>Umschalt</kbd> + <kbd>K</kbd>.',
    requirementsTitle: 'Wie die Barrierefreiheitsanforderungen erfüllt werden',
    requirementsBody:
      '<p>Maßstab sind die WCAG 2.2 Stufe AA, auf denen die Web-Anforderungen der EN 301 549 aufbauen. Umgesetzt sind unter anderem:</p><ul><li>semantisches HTML mit Landmarks, Überschriftenhierarchie und Sprunglink zum Hauptinhalt,</li><li>die Seitensprache ist per <code>lang</code> ausgezeichnet, auch nach dem Umschalten,</li><li>ein sichtbarer Tastaturfokus,</li><li>helles und dunkles Farbschema nach Systemeinstellung sowie Berücksichtigung reduzierter Bewegung.</li></ul><p>Das Widget ist ein <em>zusätzliches</em> Angebot mit individuellen Anzeige- und Lesehilfen. Es ersetzt keine dieser Maßnahmen und macht die Website nicht von sich aus barrierefrei.</p>',
    conformanceTitle: 'Stand der Vereinbarkeit und bekannte Barrieren',
    conformanceBody:
      '<p>Diese Website ist <strong>teilweise konform</strong> mit den WCAG 2.2 Stufe AA. Bekannte Barrieren:</p><ul><li>Die Testseite <code>/test/scanner-target.html</code> enthält <em>absichtlich</em> Barrieren als Testziel für automatisierte Prüfwerkzeuge: ein Bild ohne Textalternative, einen nicht aussagekräftigen Linktext („hier klicken“), einen Button mit zu geringem Kontrast (&lt; 4,5:1) und ein Eingabefeld ohne Beschriftung. Sie bleiben bewusst bestehen. Die Seite ist von dieser Website aus nicht verlinkt und von Suchmaschinen ausgeschlossen.</li></ul>',
    contactTitle: 'Feedback und Kontakt',
    contactBody:
      'Barrieren, Feedback oder Anfragen zur Barrierefreiheit richtest du bitte an:<br /><strong>BAUER GROUP</strong><br />3 Ana Politkovskaia Street<br />Building 6<br />0186 Tbilisi<br />Georgien<br /><br />Telefon: <a href="tel:+995322501220">+995 32 250 12 20</a><br />E-Mail: <a href="mailto:info@ge.bauer-group.com">info@ge.bauer-group.com</a>',
    enforcementTitle: 'Schlichtungsverfahren',
    enforcementBody:
      '<p>Wenn du der Ansicht bist, dass dieses Angebot die Barrierefreiheitsanforderungen nicht erfüllt, und wir dein Anliegen nicht zufriedenstellend lösen können, kannst du nach § 34 BFSG ein Schlichtungsverfahren bei der Schlichtungsstelle nach § 16 des Behindertengleichstellungsgesetzes (BGG) beantragen:</p><p>Schlichtungsstelle nach dem Behindertengleichstellungsgesetz<br />bei dem Beauftragten der Bundesregierung für die Belange von Menschen mit Behinderungen<br />Mauerstraße 53<br />10117 Berlin<br />Telefon: <a href="tel:+4930185272805">+49 30 18527-2805</a><br />E-Mail: <a href="mailto:info@schlichtungsstelle-bgg.de">info@schlichtungsstelle-bgg.de</a><br />Web: <a href="https://www.schlichtungsstelle-bgg.de" rel="noopener">www.schlichtungsstelle-bgg.de</a></p>',
    authorityTitle: 'Zuständige Marktüberwachungsbehörde',
    authorityBody:
      'Marktüberwachungsstelle der Länder für die Barrierefreiheit von Produkten und Dienstleistungen (MLBF AöR)<br />Carl-Miller-Straße 6<br />39112 Magdeburg<br />Telefon: <a href="tel:+4939128923023">+49 391 289 230 23</a><br />E-Mail: <a href="mailto:kontakt@mlbf-barrierefrei.de">kontakt@mlbf-barrierefrei.de</a><br />Web: <a href="https://www.mlbf-barrierefrei.de" rel="noopener">www.mlbf-barrierefrei.de</a>',
    createdTitle: 'Erstellung dieser Erklärung',
    createdBody:
      'Erstellt am 21. April 2026. Letzte Bewertung: 21. Juni 2026. Überarbeitet und nach Anlage 3 BFSG gegliedert am 15. Dezember 2026. Aktualisiert am 24. Dezember 2026.',
  },

  impressum: {
    title: 'Impressum',
    back: '← Zurück zur Demo',
    address:
      '<strong>BAUER GROUP</strong><br />3 Ana Politkovskaia Street<br />Building 6<br />0186 Tbilisi<br />Georgien<br /><br />Telefon: <a href="tel:+995322501220">+995 32 250 12 20</a><br />E-Mail: <a href="mailto:info@ge.bauer-group.com">info@ge.bauer-group.com</a>',
  },

  easyRead: {
    title: 'Infos über diese Website in Leichter Sprache',
    back: '← Zurück zur Demo',
    body: '<p>Das ist eine Website über ein kleines Programm.<br />Website ist ein anderes Wort für: Internet-Seite.<br />Das Programm heißt: <strong>Accessibility Widget</strong>.<br />Der Name ist Englisch.<br />Das spricht man so: Äk-ses-si-bi-li-ti Wid-schet.<br />Accessibility heißt auf Deutsch: Barriere-Freiheit.<br />Im Text steht ab jetzt nur: Widget.<br />Ein Widget ist ein kleines Programm auf einer Website.</p><h2>Was macht das Widget?</h2><p>Manche Menschen können Websites schlecht lesen.<br />Das Widget kann das Aussehen von einer Website ändern.<br />Zum Beispiel:</p><ul><li>Sie können die Schrift größer machen.</li><li>Sie können die Farben ändern.</li><li>Sie können Bewegungen auf der Website anhalten.</li></ul><p>Das Widget kann Ihnen auch den Text vorlesen.</p><h2>Wie öffne ich das Widget?</h2><p>Unten rechts auf dem Bildschirm ist ein runder Knopf.<br />Der Knopf ist blau.<br />Auf dem Knopf ist ein Bild von einem Menschen.<br />Drücken Sie auf den Knopf.<br />Dann geht ein Fenster auf.<br />In dem Fenster sind die Einstellungen.<br />Mit den Einstellungen ändern Sie das Aussehen von der Website.<br />Zum Beispiel: Sie machen die Schrift größer.<br />Nur Sie sehen die Änderungen.<br />Es gibt auch Knöpfe für mehrere Einstellungen zusammen.<br />Zum Beispiel den Knopf: <strong>Besser lesen</strong>.</p><h2>Wie kann ich den Text hören?</h2><p>Weiter unten in dem Fenster ist ein Knopf mit dem Wort: <strong>Vorlesen</strong>.<br />Drücken Sie auf den Knopf.<br />Dann hören Sie den Text von der Website.<br />Lassen Sie das Fenster dabei offen.<br />Wollen Sie das Vorlesen beenden?<br />Dann drücken Sie noch einmal auf den Knopf.</p><h2>Wie schließe ich das Fenster?</h2><p>Oben rechts in dem Fenster ist ein X.<br />Drücken Sie auf das X.<br />Dann geht das Fenster zu.<br />Ihre Einstellungen bleiben.</p><h2>Wie mache ich alles wieder normal?</h2><p>Weiter unten in dem Fenster ist ein Knopf: <strong>Alle Einstellungen zurücksetzen</strong>.<br />Zurücksetzen heißt: Alles ist wieder wie am Anfang.<br />Drücken Sie auf den Knopf.<br />Dann sieht die Website wieder so aus wie vorher.</p><h2>Haben Sie ein Problem mit der Website?</h2><p>Bitte sagen Sie uns das.<br />Wir sind die Firma BAUER GROUP.<br />Schreiben Sie eine E-Mail an: <a href="mailto:info@ge.bauer-group.com">info@ge.bauer-group.com</a><br />Oder rufen Sie an: <a href="tel:+995322501220">+995 32 250 12 20</a><br />Die Telefon-Nummer ist aus dem Land Georgien.<br />Der Anruf kostet vielleicht viel Geld.</p><h2>Mehr Informationen</h2><p>Es gibt auch eine Erklärung in schwerer Sprache.<br />Sie finden die Erklärung hier: <a href="/barrierefreiheit.html">Erklärung zur Barriere-Freiheit</a>.<br />Barriere-Freiheit heißt: Alle Menschen können eine Website gut benutzen.<br />In der Erklärung steht: Die Website erfüllt viele Regeln für Barriere-Freiheit.<br />Aber die Website erfüllt <strong>nicht</strong> alle Regeln.<br />Eine Test-Seite hat mit Absicht Fehler.<br />In der Erklärung steht auch die Adresse von der Schlichtungs-Stelle.<br />Die Schlichtungs-Stelle hilft bei Streit über Barriere-Freiheit.<br />Auch die anderen Texte auf dieser Website sind in schwerer Sprache.<br />Nur dieser Text ist in Leichter Sprache.</p>',
    note: 'Für Website-Betreiber: Diese Seite ist in dieser Demo das Ziel von <code>easyLanguageUrl</code>. Der Text orientiert sich an den Regeln für Leichte Sprache. Menschen mit Lernschwierigkeiten haben ihn nicht geprüft, und erklärende Bilder fehlen. Plane für deine eigene Seite beides ein: die Prüfung und die Bilder.',
  },

  signLanguage: {
    title: 'Gebärdensprache',
    back: '← Zurück zur Demo',
    body: '<p>In dieser Demo gibt es <strong>kein Video in Gebärdensprache</strong>. Die Seite zeigt, wohin der Link „Gebärdensprache“ im Panel des Widgets führt: auf eine Seite deiner eigenen Website mit deinen Videos.</p><h2>Was auf eine solche Seite gehört</h2><p>Öffentliche Stellen des Bundes müssen auf ihrer Startseite in Deutscher Gebärdensprache und in Leichter Sprache erläutern (§ 4 der <a href="https://www.gesetze-im-internet.de/bitv_2_0/" rel="noopener">BITV 2.0</a>):</p><ul><li>die wesentlichen Inhalte der Website,</li><li>wie man sich auf ihr zurechtfindet,</li><li>die wesentlichen Inhalte der Erklärung zur Barrierefreiheit,</li><li>wo es auf der Website weitere Inhalte in Deutscher Gebärdensprache und in Leichter Sprache gibt.</li></ul><p>Auch für andere Websites ist das ein guter Anfang.</p><h2>Was das Widget macht</h2><p>Es zeigt den Link, wenn <code>signLanguageUrl</code> gesetzt ist. Es übersetzt selbst nichts und zeigt keinen Avatar: Gebärdensprachen sind eigenständige Sprachen. Für gute Videos braucht es Menschen, die gebärden.</p>',
  },

  config: {
    kicker: 'Referenz · interaktiv',
    heading: 'Konfiguration',
    lead: 'Jede Option von <code>window.AccessibilityWidgetConfig</code>, lückenlos (nur die ignorierten 1.x-Schlüssel <code>cssPath</code> und <code>cssIntegrity</code> fehlen). Ändere ein Steuerelement, um das Snippet live zu erzeugen, sieh dir Panel-relevante Optionen sofort an oder klicke <strong>Anwenden &amp; neu laden</strong>, damit auch Lade-Optionen greifen.',
    badgeLive: 'live',
    legendLive: '— wirkt sofort',
    badgeReload: 'neu laden',
    legendReload: '— wirkt nach „Anwenden & neu laden“',
    snippetTitle: 'Deine Konfiguration',
    snippetEmpty: 'Nur Standardwerte — ändere ein Steuerelement, um deine Konfiguration zu bauen.',
    preview: 'Im Panel ansehen',
    apply: 'Anwenden & neu laden',
    reset: 'Zurücksetzen',
    note: 'Das Formular startet mit der Konfiguration, mit der diese Seite läuft. „Anwenden & neu laden“ legt deine Änderungen in sessionStorage ab und lädt neu, sodass auch Lade-Optionen in der gesamten Demo greifen. „Deine Konfiguration“ zeigt nur, was du eingestellt hast, nie die Einstellungen der Demo selbst.',
    grp: {
      assets: 'Asset-Laden',
      locale: 'Lokalisierung',
      branding: 'UI & Branding',
      persistence: 'Persistenz',
      features: 'Feature-Steuerung',
      legal: 'Recht & Compliance',
      behavior: 'Verhalten',
    },
    f: {
      corePath: { l: 'Core-Pfad', d: 'URL des On-Demand-Core-Bundles.' },
      coreIntegrity: {
        l: 'Core-SRI-Hash',
        d: 'Subresource-Integrity-Hash für das Core-Bundle (sha384-…).',
      },
      locale: {
        l: 'Widget-Sprache',
        d: 'Panel-Sprache. „auto“ erkennt anhand von Seite/Browser, sonst gilt die Fallback-Sprache. Eine feste Sprache wechselt live; „auto“ führt „Anwenden & neu laden“ aus, weil 2.x zur Laufzeit nicht zur automatischen Erkennung zurückschalten kann.',
      },
      fallbackLocale: {
        l: 'Fallback-Sprache',
        d: 'Sprache, wenn weder die Seiten- noch die Browsersprache unterstützt wird. Standard en; de behält den Fallback von 1.x.',
      },
      position: { l: 'FAB-Position', d: 'Ankerecke des Buttons.' },
      offset: { l: 'Offset x / y (px)', d: 'Abstand zur Ankerecke.', y: 'Offset y (px)' },
      zIndex: {
        l: 'z-index',
        d: 'Stapelreihenfolge des FAB. Standard ist eins unter max int32.',
      },
      primaryColor: { l: 'Primärfarbe', d: 'Hintergrundfarbe des FAB.' },
      buttonLabel: {
        l: 'Button-Label',
        d: 'Überschreibt das aria-label des FAB. Leer → lokalisierter Standard.',
      },
      storageKey: { l: 'Storage-Key', d: 'localStorage-Schlüssel für Nutzereinstellungen.' },
      initialFeatures: {
        l: 'Initiale Features',
        d: 'Für Erstbesucher aktiviert (vor jedem gespeicherten Zustand).',
      },
      disabledFeatures: {
        l: 'Deaktivierte Features',
        d: 'Komplett aus dem Panel entfernt (auch in Profilen gesperrt).',
      },
      statementUrl: {
        l: 'Statement-URL',
        d: 'Link zu deiner Barrierefreiheitserklärung (im Footer gerendert). Standard: kein Link. javascript:/data: werden abgelehnt.',
      },
      feedbackUrl: {
        l: 'Feedback-URL',
        d: 'Link „Barriere melden“ im Footer: ein Formular oder eine mailto:-Adresse. Standard: kein Link.',
      },
      easyLanguageUrl: {
        l: 'URL Leichte Sprache',
        d: 'Link zu deiner eigenen Seite in Leichter Sprache im Footer. Standard: kein Link.',
      },
      signLanguageUrl: {
        l: 'URL Gebärdensprache',
        d: 'Link zu deiner eigenen Seite oder deinem Video in Gebärdensprache im Footer. Standard: kein Link.',
      },
      disclaimer: { l: 'Disclaimer', d: 'Freier Footer-Text (reiner Text — kein HTML).' },
      hidePoweredBy: {
        l: '„Bereitgestellt von“ ausblenden',
        d: 'White-Label: blendet die Attributionszeile aus.',
      },
      draggableFab: {
        l: 'Verschiebbarer FAB',
        d: 'Endnutzer können den Button verschieben (Zeiger oder Shift+Pfeil).',
      },
      keyboardShortcut: {
        l: 'Tastenkürzel',
        d: 'Kombination zum Öffnen des Panels, z. B. alt+shift+k, f2. Leere das Feld, um das Kürzel zu deaktivieren (false).',
      },
      hideOnPrint: { l: 'Im Druck ausblenden', d: 'Blendet den FAB in @media print aus.' },
      textSizeMode: {
        l: 'Textgrößen-Modus',
        d: 'Wie die Einstellung Schriftgröße die Seite skaliert: zoom (Standard) skaliert alles wie der Browser-Zoom, kann aber Overlays versetzen, die Skripte nach getBoundingClientRect() platzieren; rem skaliert die Root-Schriftgröße, sodass nur Text in rem, em oder % wächst und nichts versetzt wird.',
      },
      debug: { l: 'Debug', d: 'console.warn für sonst stille Fehler.' },
    },
  },
};
