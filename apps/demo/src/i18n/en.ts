/**
 * English page-chrome dictionary — the canonical source of keys AND the
 * runtime fallback for any unknown browser language. Keep `de.ts` in structural
 * lockstep (the `: Dict` annotation there enforces it at typecheck time).
 *
 * Values used with `data-i18n-html` may contain trusted inline markup
 * (`<strong>`, `<code>`, `<a>`); values used with `data-i18n` are plain text.
 */
export const en = {
  meta: {
    // One <title> per page (WCAG 2.4.2), set via data-i18n on its <title>.
    titles: {
      home: 'Accessibility Widget — accessibility settings for your visitors',
      configuration: 'Configuration — Accessibility Widget',
      api: 'Runtime API — Accessibility Widget',
      events: 'Events — Accessibility Widget',
      playground: 'Playground — Accessibility Widget',
      statement: 'Accessibility statement — Accessibility Widget',
      impressum: 'Legal notice — Accessibility Widget',
      easyRead: 'Easy read — Accessibility Widget',
      signLanguage: 'Sign language — Accessibility Widget',
      scanner: 'Scanner test target — Accessibility Widget',
    },
    description:
      'Accessibility settings for your visitors: a lazy-loading widget that complements — never replaces — the accessibility of your website. 39 languages, ~8.5 KB loader, no tracking, no DOM/ARIA overrides of the host page. Try the live demo.',
  },

  nav: {
    home: 'Home',
    api: 'API',
    github: 'GitHub',
    skip: 'Skip to main content',
    configuration: 'Configuration',
    events: 'Events',
    playground: 'Playground',
    langLabel: 'Page language',
    mainLabel: 'Main navigation',
  },

  hero: {
    eyebrow: 'Accessibility settings for your visitors',
    title: 'Complements your site’s accessibility —',
    titleAccent: 'never replaces it',
    lede: 'A lazy-loading widget that lets visitors adjust contrast, text size, spacing, reading aids and more: ~8.5 KB loader, ~24 KB core, <strong>39 languages</strong>, no cookies, no tracking, no DOM/ARIA override of your page. Conformance with the BFSG or WCAG still comes from your own accessible code.',
    codeCaption: 'Embed it with one script tag:',
    copy: 'Copy',
    copied: 'Copied ✓',
    openBtn: 'Open the widget',
    resetBtn: 'Reset settings',
    hint: 'Or use the keyboard shortcut <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>K</kbd> — or the button in the bottom-right corner.',
  },

  facts: {
    label: 'Quick facts',
    loaderT: 'Loader',
    loaderV: '~8.5 KB',
    loaderU: 'gzip',
    coreT: 'Core',
    coreV: '~24 KB',
    coreU: 'gzip',
    localesT: 'Locales',
    localesV: '39',
    localesU: 'languages',
    depsT: 'Dependencies',
    depsV: '0',
    depsU: 'zero runtime',
  },

  features: {
    heading: 'Why this widget',
    lead: 'An honest preference layer — not a magic compliance button. Built to add real value for users without touching your markup.',
    onelineT: 'One line to integrate',
    onelineB:
      'A single <code>&lt;script&gt;</code> tag, deferred. No build step, no framework lock-in. The core loads only when needed: when the panel opens, when your script changes a setting, or in idle time when a visitor’s settings call for it.',
    nodomT: 'No DOM/ARIA override',
    nodomB:
      'The widget never rewrites your markup or ARIA. It layers user preferences on top — so it can never break a page that is already accessible.',
    privacyT: 'Zero tracking, zero cookies',
    privacyB:
      'No analytics, no cookies, no tracking requests. Preferences live in <code>localStorage</code> on the visitor’s device. With the CDN embed the browser loads the widget files from our CDN — self-host them to avoid that request.',
    i18nT: '39 languages, RTL-ready',
    i18nB:
      'Auto-detects the page or browser language and renders the panel accordingly, in English where neither is supported — including full right-to-left layout for Arabic, Hebrew, Persian and Urdu. Every official EU language is included; most translations have had no native-speaker review yet — corrections welcome.',
    profilesT: 'Curated profiles',
    profilesB:
      'Five one-click presets, each named for what it does, bundle the right features for real needs.',
    lightT: 'Lightweight by design',
    lightB:
      'A ~8.5 KB loader — smaller than most analytics snippets. The heavier core is lazy-loaded on demand and budget-enforced at build time.',
    links:
      'Your own offers in the panel: links to your accessibility statement, to report a barrier, and to your easy-read and sign language pages. This demo sets all four; each shows only if you <a href="/configuration.html#cfg-legal">configure</a> it.',
    explore:
      'Explore the widget: <a href="/configuration.html">Configuration</a> · <a href="/api.html">API</a> · <a href="/events.html">Events</a> · <a href="/playground.html">Playground</a>.',
  },

  profiles: {
    heading: 'Try a profile',
    groupLabel: 'Profile presets',
    lead: 'One click activates a curated set of features via <code>AccessibilityWidget.applyProfile()</code>. Changes are <strong>visible immediately</strong> on this page and persist.',
    footnote:
      'No matching profile? <button type="button" class="link-btn" data-action="open">Pick every feature individually →</button>',
    seeLabel: 'Easier to see',
    seeHint: 'Larger text · High contrast · Highlight links · Thick focus · Big cursor',
    operateLabel: 'Easier to operate',
    operateHint: 'Big cursor · Animations paused · Thick focus',
    readLabel: 'Easier to read',
    readHint: 'Readable font · Line spacing · Letter spacing · Reading guide',
    motionLabel: 'Reduce motion',
    motionHint: 'Animations paused · Grayscale',
    distractLabel: 'Fewer distractions',
    distractHint: 'Reading mask · Animations paused · Thick focus',
  },

  trial: {
    heading: 'Language & reset',
    lead: 'Every change is persisted in <code>localStorage</code> and applied again on every page load, as soon as the page is parsed.',
    localeKicker: 'Live; “Auto” reloads',
    localeTitle: 'Switch language',
    localeBody:
      '39 languages available, most of them translated without native-speaker review. The panel re-renders live via <code>AccessibilityWidget.setLocale()</code>, persisted in widget state. “Auto” reloads the page, as 2.x has no runtime switch back to auto-detection.',
    localeLabel: 'Widget language',
    resetKicker: 'Back to zero',
    resetTitle: 'Clear preferences',
    resetBody:
      'Calls <code>AccessibilityWidget.reset()</code>: clears the <code>localStorage</code> key and returns the page to its <em>never-configured</em> state in place, without a reload.',
    resetBtn: 'Reset all settings',
  },

  sample: {
    heading: 'Sample content',
    lead: 'This text reacts to every widget setting. Toggle font size, contrast or reading aids and watch it change here.',
    legalTitle: 'Legal background',
    legalBody1:
      'Since 28 June 2025, the German <a href="https://www.gesetze-im-internet.de/bfsg/" rel="noopener">Accessibility Strengthening Act (BFSG)</a> has required accessibility for certain products and consumer services — including e-commerce; micro-enterprises providing services are exempt. It implements Directive (EU) 2019/882 (European Accessibility Act, EAA). The technical benchmark is EN 301 549, whose web requirements build on <a href="https://www.w3.org/TR/WCAG22/" rel="noopener">WCAG</a> (WCAG 2.2 AA since V4.1.1).',
    legalBody2:
      'A widget never replaces clean code. But a well-built preference layer (contrast, font size, focus ring, TTS) is a real win for users — and a visible commitment from the operator.',
    animTitle: 'Animation test',
    animBody:
      'This dot pulses until you turn on <em>Pause animations</em> in the widget. When your system asks for less motion (<code>prefers-reduced-motion</code>), this page stops the dot itself, and the widget switches off all of its own transitions.',
  },

  quickstart: {
    heading: 'Install',
    lead: 'One script tag covers 95 % of cases. For build tools and 13 framework/CMS/shop integrations, see the options below.',
    cdnKicker: 'Recommended',
    cdnTitle: 'CDN — one line',
    cdnBody:
      'The <code>v2</code> alias always serves the latest 2.x release; <code>v1</code> stays on the last 1.x release. Auto-detects language, renders the FAB bottom-right, persists preferences. Upgrading from 1.x? Read the <a href="https://github.com/bauer-group/SaaS-AccessibilityWidget/blob/main/docs/migration.md#upgrading-from-1x-to-20" rel="noopener">migration guide</a>.',
    prodTitle: 'Production: pin a version + SRI',
    prodBody:
      'Pin an immutable <code>…/&lt;version&gt;/…</code> path and secure it with Subresource Integrity. Replace <code>2.x.y</code> and <code>sha384-…</code> with the current version and loader hash from <a href="https://widgets.professional-hosting.com/accessibility-widget/v2/integrity.json" rel="noopener"><code>…/v2/integrity.json</code></a>.',
    npmKicker: 'Bundlers',
    npmTitle: 'npm',
    npmBody:
      'Install <code>@bauer-group/accessibility-widget</code> for typed config and asset paths in your build pipeline.',
    integrationsKicker: '13 integrations',
    integrationsTitle: 'Frameworks, CMS & shops',
    integrationsBody:
      'React · Vue · Angular · Svelte · Next.js · Nuxt · Astro · WordPress · TYPO3 · Drupal · Shopify · Shopware · Magento — maintained in their own repo.',
    integrationsLink: 'Open the integrations repo →',
  },

  api: {
    heading: 'Runtime API — live',
    lead: 'Every method and property of <code>window.AccessibilityWidget</code>, one click away — only <code>on()</code> is covered on the <a href="/events.html">Events</a> page. The result of the last call appears under “Result”.',
    controlHeading: 'Control',
    lifecycleHeading: 'Lifecycle',
    lifecycleHint:
      'After <code>destroy()</code>, every call that shows or changes settings — <code>open()</code>, <code>set()</code>, <code>applyProfile()</code>, <code>setLocale()</code>, <code>setPosition()</code>, <code>reset()</code> — mounts the widget again first, as <code>mount()</code> does.',
    featuresHeading: 'Features & profiles',
    langHeading: 'Language',
    posHeading: 'FAB position',
    inspectHeading: 'Inspection',
    resultHeading: 'Result',
    resultPlaceholder: 'Click an API method to see its result and return value here.',
    // Screen-reader status after a call: "open(): done", "applyProfile(…): true".
    statusDone: 'done',
    statusShown: 'result shown under Result',
    statusFailed: 'failed, see Result',
    statusNotLoaded: 'widget not loaded yet',
    methodsTitle: 'Methods and properties',
    colMethod: 'Method',
    colSignature: 'Signature',
    colPurpose: 'Purpose',
    mOpen: 'Open the panel (loads the core on demand)',
    mClose: 'Close the panel',
    mReset: 'Reset all settings in place, without reloading the page',
    mSet: 'Toggle a single feature',
    mApply: 'Apply a profile preset',
    mLocale: 'Switch language at runtime (persistent, panel re-renders live)',
    mPosition: 'Move the FAB to { x, y } or back to the anchor with null',
    mState: 'Read the persisted state synchronously',
    mMount:
      'Mount the widget again after destroy(), with the stored settings; changes nothing while it is mounted',
    mDestroy: 'Remove the widget from the page; stored settings and on() subscriptions stay',
    mOn: 'Subscribe to an event, returns an unsubscribe function',
    mVersion: 'Version of the loader, read-only',
    eventsTitle: 'Events',
    colEvent: 'Event',
    colPayload: 'Payload',
    colFires: 'Fires on',
    eStateChange: 'Every state change (feature, profile, locale, reset)',
    eOpen: 'The panel opens',
    eClose: 'The panel closes',
    eProfile: 'A profile preset is applied',
    eLocale: 'The locale changes',
    eReset: 'All preferences are cleared',
    eError:
      'A widget file fails to load: the core (phase core-load) or a language pack (locale-load); or the page’s CSP does not allow the widget’s Trusted Types policy (trusted-types). source is always loader',
  },

  events: {
    heading: 'Event stream',
    lead: 'Live log of all <code>AccessibilityWidget</code> events (CustomEvents on <code>document</code> under <code>accessibility-widget:*</code>). Privacy-friendly: payloads stay here, never sent anywhere.',
    clear: 'Clear log',
    cleared: 'Log cleared. New events appear here.',
    empty:
      'No events yet. Open the panel on this page — every change there appears here. The log covers this page load only.',
    refLead:
      'Subscribe with <code>AccessibilityWidget.on(name, cb)</code> — it returns an unsubscribe function. A change fires the same events from the panel and the API; <code>source</code> says which: <code>panel</code>, <code>api</code> or <code>loader</code>.',
  },

  state: {
    heading: 'Live state',
    hint: 'JSON dump of the persisted widget state — updates live',
    note: 'Source: <code>window.AccessibilityWidget.getState()</code> — poll interval 500 ms.',
  },

  compliance: {
    heading: 'Compliance',
    lead: 'The rules your website itself has to meet. The widget complements that work — it does not deliver conformance:',
    bfsgBody:
      'Accessibility Strengthening Act — Germany’s implementation of the EAA. Since 28 June 2025 it covers certain products and consumer services, e.g. e-commerce; micro-enterprises providing services are exempt.',
    bfsgLink: 'Legal text →',
    enBody:
      'European standard for ICT accessibility. Its web requirements follow WCAG; V4.1.1 (published 2 September 2026) aligns them with WCAG 2.2 AA.',
    enLink: 'ETSI document →',
    wcagBody:
      'Web Content Accessibility Guidelines by the W3C. The de-facto global standard for accessible web design.',
    wcagLink: 'W3C Recommendation →',
  },

  faq: {
    heading: 'FAQ',
    q1: 'Does the widget make my site automatically compliant?',
    a1: 'No — and any vendor that promises automatic compliance is misleading you. No widget can repair broken markup or supply missing semantics. What it does add is a genuine, user-facing preference layer — contrast, text size, spacing, focus, reading aids and text-to-speech — on top of the accessible code you still own. Treat it as a complement to conformance work, never a replacement for it.',
    q2: 'Does it change my HTML or ARIA?',
    a2: 'No. The widget never rewrites your DOM or your ARIA attributes. Every preference is applied through its own isolated layer — data attributes on the root element and a scoped stylesheet — so it cannot break an already-accessible page or interfere with assistive technology.',
    q3: 'How big is it really?',
    a3: 'The loader is ~8.5 KB gzip — smaller than most analytics snippets — and that is all that ships on first paint. The ~24 KB core is fetched on demand: when the panel opens, when your script changes a setting through the API, and when the browser is idle if a returning visitor saved settings with a feature on, or if the reading mask, reading guide or paused animations are on (they need the core). Size budgets for both are enforced automatically at build time, so they cannot grow unnoticed.',
    q4: 'Is there any tracking or cookies?',
    a4: 'No tracking, no analytics, no cookies, no fingerprinting — and the widget itself sends nothing anywhere: preferences are stored only in localStorage on the visitor’s device. One caveat: with the CDN embed, the visitor’s browser loads the widget files from widgets.professional-hosting.com (served via Cloudflare), which — like any web request — transmits the IP address. Self-hosting the files avoids that. Read-aloud uses a voice on the device; only if it has none for the page’s language does it use a network voice, which can send the text to the browser or OS vendor.',
    q5: 'Is it GDPR-compliant? Do I need a consent banner?',
    a5: 'The widget sets no cookies and stores only the settings a visitor actively chooses, locally in localStorage. In our assessment that is strictly necessary for the function the visitor requested (§ 25(2) no. 2 TDDDG), so the widget itself generally needs no consent banner. Mention it in your privacy policy, including the CDN request (IP address) — or self-host. Never forward widget events such as profile IDs to analytics: they can reveal health data (Art. 9 GDPR). Details and a model text: <a href="https://github.com/bauer-group/SaaS-AccessibilityWidget/blob/main/docs/privacy.md" rel="noopener">privacy guide</a>.',
    q6: 'What does it cost and how is it licensed?',
    a6: 'It is free to use: anyone may embed the widget on any website at no cost. It is dual-licensed. As long as you just embed it — or publish any changes you make to the code — the AGPL-3.0-only applies (copyleft: modifications must be released under the same license). Only if you want to build the widget or modified code into your own closed-source or proprietary product without disclosing the source do you need a commercial license. Contact BAUER GROUP for commercial terms and support.',
  },

  scanner: {
    heading: 'Scanner test target',
    lead: 'This page serves automated scanners (axe-core, pa11y, Lighthouse, Playwright-AxE) as a target. In a real product these barriers would be fixed — here they exist as stable test cases:',
    v1: '<code>&lt;img&gt;</code> without an <code>alt</code> attribute',
    v2: 'Link text “click here” (not contextual)',
    v3: 'Button with contrast &lt; 4.5:1',
    v4: 'Form <code>&lt;input&gt;</code> without a label',
    note: 'Preview URL for the scanner: <code>http://localhost:4173/test/scanner-target.html</code> (after <code>pnpm demo:build &amp;&amp; pnpm demo:preview</code>).',
    imgMore: 'click here',
    imgMoreSuffix: ' for more.',
    grayBtn: 'Gray action',
    inputPh: 'Name',
    submit: 'Submit',
  },

  footer: {
    license: 'AGPL-3.0-only / commercial',
    versionLabel: 'Version',
    sri: 'SRI hashes',
    npmLink: 'Source (npm)',
    statement: 'Accessibility statement',
    impressum: 'Legal notice',
    easyRead: 'Easy read',
    signLanguage: 'Sign language',
  },

  statement: {
    title: 'Accessibility statement',
    back: '← Back to the demo',
    intro:
      'This statement covers the demo and documentation website <strong>accessibility.widget.professional-hosting.com</strong> run by BAUER GROUP. It is structured along Annex 3 (Anlage 3) of the German Accessibility Strengthening Act (BFSG).',
    serviceTitle: 'Description of the service',
    serviceBody:
      'The website presents the open-source Accessibility Widget: a live demo, reference pages for configuration, API and events, a playground, and legal pages. It is free to use without registration; no contracts are concluded and nothing is sold.',
    useTitle: 'How the website is used',
    useBody:
      'All content is available directly in the browser. The page language can be switched between German and English in the header. The interactive areas (profiles, API explorer, configuration, playground) control the widget only in your browser — your input and settings stay there. You open the widget with the button in the bottom-right corner or with <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>K</kbd>.',
    requirementsTitle: 'How the accessibility requirements are met',
    requirementsBody:
      '<p>The benchmark is WCAG 2.2 level AA, on which the web requirements of EN 301 549 are based. Measures include:</p><ul><li>semantic HTML with landmarks, a heading hierarchy and a skip link to the main content,</li><li>the page language is marked up with <code>lang</code>, also after switching languages,</li><li>a visible keyboard focus,</li><li>light and dark colour schemes that follow the system setting, and respect for reduced-motion preferences.</li></ul><p>The widget is an <em>additional</em> offer with individual display and reading aids. It does not replace any of these measures and does not by itself make the website accessible.</p>',
    conformanceTitle: 'Conformance status and known barriers',
    conformanceBody:
      '<p>This website is <strong>partially conformant</strong> with WCAG 2.2 level AA. Known barriers:</p><ul><li>The test page <code>/test/scanner-target.html</code> <em>intentionally</em> contains barriers as a target for automated testing tools: an image without a text alternative, non-descriptive link text (“click here”), a button with insufficient contrast (&lt; 4.5:1) and an input without a label. They are kept on purpose. The page is not linked from this website and is excluded from search engines.</li></ul>',
    contactTitle: 'Feedback and contact',
    contactBody:
      'Please report barriers, feedback or accessibility requests to:<br /><strong>BAUER GROUP</strong><br />3 Ana Politkovskaia Street<br />Building 6<br />0186 Tbilisi<br />Georgia<br /><br />Phone: <a href="tel:+995322501220">+995 32 250 12 20</a><br />E-Mail: <a href="mailto:info@ge.bauer-group.com">info@ge.bauer-group.com</a>',
    enforcementTitle: 'Conciliation procedure',
    enforcementBody:
      '<p>If you believe that this service does not meet the accessibility requirements and we cannot resolve your concern satisfactorily, you can apply for conciliation under § 34 BFSG at the conciliation body under § 16 of the German Disability Equality Act (BGG):</p><p>Schlichtungsstelle nach dem Behindertengleichstellungsgesetz<br />bei dem Beauftragten der Bundesregierung für die Belange von Menschen mit Behinderungen<br />Mauerstraße 53<br />10117 Berlin<br />Phone: <a href="tel:+4930185272805">+49 30 18527-2805</a><br />E-Mail: <a href="mailto:info@schlichtungsstelle-bgg.de">info@schlichtungsstelle-bgg.de</a><br />Web: <a href="https://www.schlichtungsstelle-bgg.de" rel="noopener">www.schlichtungsstelle-bgg.de</a></p>',
    authorityTitle: 'Competent market surveillance authority',
    authorityBody:
      'Marktüberwachungsstelle der Länder für die Barrierefreiheit von Produkten und Dienstleistungen (MLBF AöR)<br />Carl-Miller-Straße 6<br />39112 Magdeburg<br />Phone: <a href="tel:+4939128923023">+49 391 289 230 23</a><br />E-Mail: <a href="mailto:kontakt@mlbf-barrierefrei.de">kontakt@mlbf-barrierefrei.de</a><br />Web: <a href="https://www.mlbf-barrierefrei.de" rel="noopener">www.mlbf-barrierefrei.de</a>',
    createdTitle: 'Preparation of this statement',
    createdBody:
      'Created on 21 April 2026. Last reviewed: 21 June 2026. Revised and restructured along Annex 3 BFSG on 15 December 2026. Updated on 24 December 2026.',
  },

  impressum: {
    title: 'Legal notice',
    back: '← Back to the demo',
    address:
      '<strong>BAUER GROUP</strong><br />3 Ana Politkovskaia Street<br />Building 6<br />0186 Tbilisi<br />Georgia<br /><br />Phone: <a href="tel:+995322501220">+995 32 250 12 20</a><br />E-Mail: <a href="mailto:info@ge.bauer-group.com">info@ge.bauer-group.com</a>',
  },

  easyRead: {
    title: 'Information about this website in easy read',
    back: '← Back to the demo',
    body: '<p>This is a website about a small program.<br />The program is called <strong>Accessibility Widget</strong>.<br />Accessibility means: everyone can use a website well.<br />A widget is a small program on a website.<br />From now on we call the program: the widget.</p><h2>What does the widget do?</h2><p>Some people find websites hard to read.<br />The widget can change how a website looks.<br />For example:</p><ul><li>You can make the text bigger.</li><li>You can change the colours.</li><li>You can stop things that move.</li></ul><p>The widget can also read the text to you.</p><h2>How do I open the widget?</h2><p>There is a round button at the bottom right of your screen.<br />The button is blue.<br />On the button there is a picture of a person.<br />Press the button.<br />Then a window opens.<br />The settings are in the window.<br />With the settings you change how the website looks.<br />For example: you make the text bigger.<br />Only you see the changes.<br />Some buttons change more than 1 setting.<br />For example the button: <strong>Easier to read</strong>.</p><h2>How can I listen to the text?</h2><p>Further down in the window there is a button with the words: <strong>Read aloud</strong>.<br />Press the button.<br />Then you hear the text of the page.<br />Keep the window open.<br />Do you want to stop the reading?<br />Then press the button again.</p><h2>How do I close the window?</h2><p>There is an X at the top right of the window.<br />Press the X.<br />Then the window closes.<br />Your settings stay.</p><h2>How do I change everything back?</h2><p>Further down in the window there is a button: <strong>Reset all settings</strong>.<br />Reset means: everything is like it was at the start.<br />Press the button.<br />Then the website looks the same as before.</p><h2>Is something hard to use?</h2><p>Please tell us.<br />We are the company BAUER GROUP.<br />Write an e-mail to: <a href="mailto:info@ge.bauer-group.com">info@ge.bauer-group.com</a><br />Or call us: <a href="tel:+995322501220">+995 32 250 12 20</a><br />This is a phone number in the country Georgia.<br />The call may cost a lot of money.</p><h2>More information</h2><p>We also have a text about the accessibility of this website.<br />That text is harder to read.<br />You can find the text here: <a href="/barrierefreiheit.html">accessibility statement</a>.<br />Accessibility means: everyone can use a website well.<br />The accessibility statement says: This website follows many rules for accessibility.<br />But this website does <strong>not</strong> follow all the rules.<br />1 test page has mistakes on purpose.<br />The accessibility statement also has the address of the conciliation body.<br />The conciliation body helps when people do not agree about accessibility.<br />The other pages of this website are also harder to read.<br />Only the text on this page is in easy read.</p>',
    note: 'For website owners: this page is the target of <code>easyLanguageUrl</code> in this demo. Its text is based on the usual rules for easy read. People with intellectual disabilities have not checked it, and it has no pictures to support the text. For your own page, plan both: the check and the pictures.',
  },

  signLanguage: {
    title: 'Sign language',
    back: '← Back to the demo',
    body: '<p>This demo has <strong>no sign language video</strong>. The page shows where the link “Sign language” in the widget’s panel leads: to a page of your own website with your videos.</p><h2>What belongs on such a page</h2><p>German federal public bodies must explain on their start page, in German Sign Language and in Leichte Sprache, the German form of easy read (§ 4 of the <a href="https://www.gesetze-im-internet.de/bitv_2_0/" rel="noopener">BITV 2.0</a>, German text):</p><ul><li>the main content of the website,</li><li>how to find your way around it,</li><li>the main points of the accessibility statement,</li><li>where the website offers more in German Sign Language and Leichte Sprache.</li></ul><p>For other websites this is a good starting point, too.</p><h2>What the widget does</h2><p>It shows the link when <code>signLanguageUrl</code> is set. It translates nothing itself and shows no avatar: a sign language is a language of its own and needs people who sign it.</p>',
  },

  config: {
    kicker: 'Reference · interactive',
    heading: 'Configuration',
    lead: 'Every option of <code>window.AccessibilityWidgetConfig</code>, end to end (only the ignored 1.x keys <code>cssPath</code> and <code>cssIntegrity</code> are left out). Change a control to build the snippet live, preview panel-affecting options instantly, or <strong>Apply &amp; reload</strong> to see load-time options take effect.',
    badgeLive: 'live',
    legendLive: '— applies instantly',
    badgeReload: 'reload',
    legendReload: '— applies after “Apply & reload”',
    snippetTitle: 'Your config',
    snippetEmpty: 'Defaults only — change a control to build your config.',
    preview: 'Preview in panel',
    apply: 'Apply & reload',
    reset: 'Reset',
    note: 'The form starts from the config this page runs with. “Apply & reload” stashes what you changed in sessionStorage and reloads, so even load-time options take effect across the demo. “Your config” lists only what you set, never the demo’s own settings.',
    grp: {
      assets: 'Asset loading',
      locale: 'Localization',
      branding: 'UI & branding',
      persistence: 'Persistence',
      features: 'Feature gating',
      legal: 'Legal & compliance',
      behavior: 'Behaviour',
    },
    f: {
      corePath: { l: 'Core path', d: 'URL of the on-demand core bundle.' },
      coreIntegrity: {
        l: 'Core SRI hash',
        d: 'Subresource-Integrity hash for the core bundle (sha384-…).',
      },
      locale: {
        l: 'Widget locale',
        d: 'Panel language. “auto” detects from the page/browser, else uses the fallback locale. A fixed locale switches live; “auto” runs “Apply & reload”, as 2.x has no runtime switch back to auto-detection.',
      },
      fallbackLocale: {
        l: 'Fallback locale',
        d: 'Language when neither the page nor the browser language is supported. Default en; de keeps the fallback of 1.x.',
      },
      position: { l: 'FAB position', d: 'Anchor corner of the button.' },
      offset: { l: 'Offset x / y (px)', d: 'Distance from the anchor corner.', y: 'Offset y (px)' },
      zIndex: {
        l: 'z-index',
        d: 'Stacking order of the FAB. Default is one below max int32.',
      },
      primaryColor: { l: 'Primary colour', d: 'FAB background colour.' },
      buttonLabel: {
        l: 'Button label',
        d: 'Override the FAB aria-label. Empty → localized default.',
      },
      storageKey: { l: 'Storage key', d: 'localStorage key for user preferences.' },
      initialFeatures: {
        l: 'Initial features',
        d: 'Enabled for first-time visitors (before any saved state).',
      },
      disabledFeatures: {
        l: 'Disabled features',
        d: 'Removed from the panel entirely (also blocked from profiles).',
      },
      statementUrl: {
        l: 'Statement URL',
        d: 'Link to your accessibility statement (rendered in the footer). Default: no link. javascript:/data: are rejected.',
      },
      feedbackUrl: {
        l: 'Feedback URL',
        d: 'Link “Report a barrier” in the footer: a form or a mailto: address. Default: no link.',
      },
      easyLanguageUrl: {
        l: 'Easy read URL',
        d: 'Link to your own easy-to-read page in the footer. Default: no link.',
      },
      signLanguageUrl: {
        l: 'Sign language URL',
        d: 'Link to your own sign language page or video in the footer. Default: no link.',
      },
      disclaimer: { l: 'Disclaimer', d: 'Free-form footer text (plain text — no HTML).' },
      hidePoweredBy: {
        l: 'Hide “Powered by”',
        d: 'White-label: suppress the attribution line.',
      },
      draggableFab: {
        l: 'Draggable FAB',
        d: 'Let end users move the button (pointer or Shift+Arrow).',
      },
      keyboardShortcut: {
        l: 'Keyboard shortcut',
        d: 'Combo to open the panel, e.g. alt+shift+k, f2. Clear the field to disable the shortcut (false).',
      },
      hideOnPrint: { l: 'Hide on print', d: 'Hide the FAB in @media print.' },
      textSizeMode: {
        l: 'Text size mode',
        d: 'How the Font size setting scales the page: zoom (default) scales everything, like browser zoom, but can offset overlays that scripts place from getBoundingClientRect(); rem scales the root font size, so only text in rem, em or % grows and nothing is offset.',
      },
      debug: { l: 'Debug', d: 'console.warn normally-silent failures.' },
    },
  },
};
