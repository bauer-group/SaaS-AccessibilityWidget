# Changelog

All notable changes to this project are documented here. This file is maintained
automatically by [semantic-release](https://github.com/semantic-release/semantic-release)
on every release to `main`.

## [2.1.3](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v2.1.2...v2.1.3) (2026-12-27)

### 🐛 Bug Fixes

* **demo:** removed the phone number as a help contact ([07aab78](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/07aab7874c7f7649d83ddde0219d5665c1ee5b2a))
* **state:** gave features with levels an effect when only switched on ([37fbcfe](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/37fbcfe3216abd143b4577f0097994e202988797))

## [2.1.2](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v2.1.1...v2.1.2) (2026-12-26)

### 🐛 Bug Fixes

* **demo:** reworked the easy read page ([d07c8e4](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/d07c8e48c88fd3f8dc28a1881b6eb99f4332b896))
* **i18n:** corrected wording in 34 languages ([7e8f9c6](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/7e8f9c6f07c6f320c6f9bec297ea0b13996458a0))

## [2.1.1](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v2.1.0...v2.1.1) (2026-12-26)

### 🐛 Bug Fixes

* **demo:** removed the note about integrations on widget 1.x ([b1b9faf](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/b1b9fafe617b9ba872817bcd41e8f958b593f680))
* **panel:** announced the value with every status ([3b47b61](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/3b47b616029af7848c305b0ca6005caabe350580))
* **panel:** exposed the structure view as a list in Safari ([a730ff9](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/a730ff980cafc4f25e6ab8b580dc4f921ed0c3a8))

## [2.1.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v2.0.1...v2.1.0) (2026-12-26)

### 🚀 Features

* **config:** added links for feedback, easy read and sign language ([3f93d23](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/3f93d231e001ef4dba80814c47bd792653c5889a))

### 🔧 Maintenance

* **deps:** bump the npm-minor-and-patch group with 5 updates ([#35](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/35)) ([21f01c3](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/21f01c332594c8ae0abf6e15ac450b2b657477f0))

## [2.0.1](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v2.0.0...v2.0.1) (2026-12-24)

### 🚀 Features

* **demo:** showed the full 2.0 API, events and config options ([1e6cfb9](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/1e6cfb981291b31dc36f3c91eafa745071de4bfe))

### 🐛 Bug Fixes

* **demo:** corrected claims that no longer match the 2.0 widget ([fd5612d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/fd5612dbca926d323556d0a650aff64cca08c956))
* **demo:** kept the config snippet from widening the page on phones ([bc2814a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/bc2814a8983ce2effa1a231e2ea60ffe352c09ab))
* **demo:** kept the widget language and the config form in step ([2978d5a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/2978d5a1d59f9597cd94834b5cd8f718f80725d1))
* **demo:** localized accessible names and added status messages ([9fff172](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/9fff172940de8aa990eebd4bad005d4c618b1897))
* **demo:** localized the reload and live badges of the config rows ([4665077](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/46650774520706e2ea8ec922c1a67e6ee95b0afe))
* **demo:** named the API result panel instead of pointing at it ([052e97a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/052e97a1e15e6db6853efb12a1b572b3e8951b79))
* **panel:** switched off every transition under reduced motion ([217c568](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/217c56838edb31835ae0edf60591ef91499c1d34))

### 🔧 Maintenance

* **demo:** removed the dead tabs code and unused i18n keys ([81fed95](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/81fed959294a222188afa04d20a2031ef20d52e3))
* **deps:** updated @aws-sdk/client-s3 and playwright ([6242abf](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/6242abf271cc271376d0c6a48dfe433e0cf685aa)), closes [#34](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/34)

## [2.0.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.7.0...v2.0.0) (2026-12-23)

### ⚠ BREAKING CHANGES

* **ui:** FAB, panel and reading aids live in a shadow root.
  Host CSS for .aw-* classes or `#aw-panel` no longer applies and
  document queries for them return null: style the widget through its
  config fields (docs/theming.md) and query inside
  document.querySelector('accessibility-widget-root').shadowRoot. The
  widget CSS is part of the core: accessibility-widget.min.css and the
  ./styles export are removed, so self-hosting copies the loader, the
  core and the i18n/ folder; cssPath and cssIntegrity are ignored. The
  error event drops phase 'css-load', and integrity.json replaces
  criticalCssHash with styleHashes for hash-based policies.
* **events:** profileApplied, localeChanged and reset now also fire
  for changes the visitor makes in the panel, and every event detail has
  a source field (close and reset carry { source } instead of {}). A
  listener that should react only to its own API calls checks
  detail.source === 'api'. setPosition() now returns a promise, loads
  the core and applies once it has loaded: await it before reading the
  button's position. setPosition(null) also forgets the dragged panel
  position.
* **core:** reset() no longer reloads the page. It resets in
  place and returns a promise; a page that relied on the reload updates
  itself on the reset or stateChange event instead. With
  initialFeatures, the panel's reset button now brings them back
  instead of storing them off, and it returns the panel to the
  configured language.
* **profiles:** the profile "blind" no longer exists. applyProfile('blind')
  resolves false and switches nothing, ProfileId no longer includes
  "blind", and a stored profileUndo.blind record is dropped. Replace the
  call with the settings you need, e.g. set('highlightLinks', true) and
  set('focusOutline', true).
* **profiles:** the profile presets have new IDs. easierToSee,
  easierToOperate, easierToRead, reduceMotion and fewerDistractions
  replace visionImpaired, motor, cognitive, seizureSafe and adhd.
  applyProfile() still accepts the old IDs as deprecated aliases, but the
  profileApplied event reports the new ID, getState().profileUndo is
  keyed by the new IDs and the ProfileId type contains only them. Update
  event listeners, state readers, TypeScript code and tests that use the
  old IDs.
* **types:** the type export DEFAULT_STATE is removed, so
  TypeScript code that imports it fails to compile (TS2305). Use the
  WidgetState type in its place; nothing changes at runtime.
* **config:** WidgetConfig no longer has respectReducedMotion, so
  TypeScript code that sets it in a typed config no longer compiles.
  Remove the key; it never had an effect, so nothing changes for
  visitors.
* **i18n:** with locale 'auto' (the default), a page whose
  language and whose visitor's browser language the widget does not
  support now shows the button label and the panel in English instead of
  German. Set fallbackLocale: 'de' in window.AccessibilityWidgetConfig to
  keep the German fallback of 1.x.

### 🚀 Features

* **config:** removed the deprecated respectReducedMotion key ([a3d5456](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/a3d54564369cfb0e0eb559a5b53bd96c9b8443f9))
* **demo:** showed the 2.x embed and the fallback language ([b48af5c](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/b48af5cbe868ec34fb73da6757e28f23567ad315))
* **events:** emitted the same events for panel and API changes ([8ef68b1](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/8ef68b1135c93ea33eed6855ed3f3cf301711feb))
* **i18n:** fell back to English for unsupported languages ([fcbe536](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/fcbe536187dbe85153a54de2349e3c45dd66d9b6))
* **panel:** named a profile's settings in its tooltip ([0055bef](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/0055befa68dd7a86ad3638d1076b05526bb5b7fb))
* **profiles:** removed the deprecated blind profile ([a48b6fe](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/a48b6feeda0d6c2079453e50ca7e77b727b6c79b))
* **profiles:** renamed the presets after what they do ([35f5e84](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/35f5e84f7c7a225cd8d9faaded66e2de8c27ec5a))
* **types:** removed the deprecated DEFAULT_STATE declaration ([de8b497](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/de8b4979546fbcc7a6be17a34eb0bc5048c25e4c))
* **ui:** moved FAB and panel into a shadow root ([521de59](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/521de5990b686c873134cc0295ee68004888ea3c))

### 🐛 Bug Fixes

* **core:** reset the page in place without reload ([2880af7](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/2880af7801e83388b13cfa5ccffd8c2c5abddb93))
* **loader:** checked the language of a localeChanged event ([df54bcc](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/df54bcc283deb50813e0642c5368a0f8caf1498d))
* **loader:** named the FAB in the language in force ([33c6d8a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/33c6d8aac5481e6c06e7ec81dc37d8cb7b630c37))
* **panel:** defined the panel's hover colours inside its shadow root ([e7bba80](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/e7bba8008422b511dc6d5b218933befdf19395a4))
* **panel:** kept a reset message when two requests await one pack ([bc8b11f](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/bc8b11f8d9498d5d0e128dce2b00e8889f70a9ef))
* **panel:** kept Option+Tab inside the full-screen sheet ([9102c6f](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/9102c6ff00440f3a546f9737262aa12e13cbaf6d))
* **panel:** kept Tab inside the full-screen sheet in WebKit ([0d8f51b](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/0d8f51b053a23229aba57e6a311fae367d8041d7))
* **panel:** kept the fill of a hovered on tile ([57b2c9a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/57b2c9a5afcc9d9de743159fe022165667284c45))
* **panel:** kept the Profiles summary in the sheet's Tab order ([1555603](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/15556030b625008e8ba875e599d9c5c3ec3a9e5d))
* **panel:** kept the reset message when the reset changes the language ([155e1dc](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/155e1dce39aa6ce1661847b08bc5ed66e93946a3))
* **panel:** said a status at once while a language pack loads ([05fe50d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/05fe50da3d7573476e4bdcec1b5efc8f153488ae))
* **panel:** said the newest status once a loading pack arrives ([85fefe1](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/85fefe16d925eb3993f7cd8de938a7905f9093f0))
* **panel:** silenced a pack's arrival only over a pending status ([a7c6ebf](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/a7c6ebfb9483d882ce16b169de7c36934258c2aa))

### ♻️ Code Refactoring

* **core:** routed panel and API through dispatch() ([6b7c791](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/6b7c791befebc2ee7dc088be65c3eb28669bc801))

## [1.7.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.6.0...v1.7.0) (2026-12-23)

### 🚀 Features

* **config:** added textSizeMode 'rem' for text size without zoom ([eaa40d6](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/eaa40d67fb41968629c184970e604fd53f672d39))
* **core:** added destroy() and mount() for single-page apps ([894a9c2](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/894a9c2d1ed9262f54f0a1d85862da29d2450ba7))
* **core:** synced settings across tabs ([b025762](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/b02576231591124bd3ccc736542f6ef9fcb8788c))
* **features:** added a hide images setting ([81710dc](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/81710dc11b31275933adac3e60c1a17a165d4304))
* **features:** added a saturation setting ([3974b11](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/3974b11002aa26969dbb79c6bc5b2291e6298019))
* **features:** added an align text setting ([5d87309](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/5d873097764064477d3e825022cf799586955f9f))
* **i18n:** added the remaining EU official languages as packs ([e8da925](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/e8da9256fefc53cf84ffcc7145cda53d2cc1bdc7)), references [#18](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/18)
* **i18n:** loaded locales other than de and en as packs ([359b736](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/359b7369bf722e9f6e4295c0b7338b35562ec4c7))
* **loader:** added an optional prepaint script for first paint ([e39ce82](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/e39ce82a0e37f65481ed4213ab45e1f2a31a7065))
* **package:** added ESM init() and export entries ([07ed0cd](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/07ed0cd3fdd43e3b2f1b074bcd10b98e14eeebca))
* **panel:** anchored the panel to the FAB ([6dee648](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/6dee6487841a912e0d932b295d6fe002a3581662))
* **panel:** opened the panel as a non-modal popover ([a53683b](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/a53683bae96e94f66d399ecd46d1f35761407892))
* **types:** declared the global API and events ([739f095](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/739f0959486d6611e15f071d7020cf0ac0795fd9))

### 🐛 Bug Fixes

* **config:** deprecated respectReducedMotion, which had no effect ([38c0159](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/38c01595fa56dbd3dc6918e6d61b9af82554b546))
* **config:** rejected substitution functions in primaryColor ([619972e](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/619972e00f87e080011cb766a1183f7c900a2a92)), references [#0058a3](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/0058a3)
* **i18n:** corrected landmark terms and two tooltips in five locales ([e415fad](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/e415fada970c786bbcdc1e30dadcd5396e505c61))
* **i18n:** translated the feature descriptions into every locale ([b451a23](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/b451a235d36b05cfaa5cfa1d41f275e8764ff61e))
* **loader:** applied primaryColor only when it parses as a colour ([5ffac71](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/5ffac713ae0d32a5c3c4d6b88e6d93efbdf6feda)), references [#0058a3](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/0058a3)
* **loader:** applied stored settings as soon as the loader runs ([27099e8](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/27099e8c25c68f65e74e99675b5f97e5fdf70d4d))
* **loader:** opened the panel only after its stylesheet settled ([c24982b](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/c24982b2d7b10a0a9e85fda14f93c0c532b9103d))
* **loader:** re-applied core-only settings when mounted again ([f4cb3e5](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/f4cb3e51c74aee8015e3584fc34d5aac905a897a))
* **loader:** re-attached the widget after body replacement ([e8531c0](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/e8531c09d1056c3ffc3f76d097ac1faaeec7e8e0))
* **loader:** re-read the root font size once the page's styles apply ([15aafe3](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/15aafe3919f2660b0122310d318440a44d391ed5))
* **loader:** read its flag globals as own properties of window ([d8be05c](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/d8be05c5e6c9d687d6d5c53a52a13a6314b85af4))
* **loader:** resolved storageKey and position as the core does ([16645d8](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/16645d8f6999d3fe1809ee9d8ea0fbaa2c5f7d7c))
* **loader:** validated persisted state before applying it ([fd2b5c0](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/fd2b5c0f8025beb74f2ae6aef5ae4aaaff3fe0a5))
* **panel:** kept the full-screen sheet modal ([f7fbb6b](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/f7fbb6b6128499aeb391d7b45b0833e00f8263cc))
* **panel:** marked structure view names with the page's language ([b85666c](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/b85666ce145152c8e65917e793186fdf0d2b2a61))
* **panel:** named the align text edge from the page's direction ([4b2d001](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/4b2d001ef5ec19121932f2800874d4385ba90cd5))
* **styles:** stacked the stepper value above its buttons where needed ([81c6d01](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/81c6d010701076d7e359fb2628907c72c52dd980))
* **types:** restored DEFAULT_STATE as a deprecated type export ([eae3134](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/eae31347c1ba80aff42560e0f051c6d374cd6dc7))

### ♻️ Code Refactoring

* **shared:** moved the stored-state model into src/shared ([55f887a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/55f887a381f98e97242b5d4745c8c43fb7d9754f))
* **widget:** removed dead helpers and reused onceIdle in loader ([077f425](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/077f425490a4673fb6c773fa8f54ea5ebbc767a5))

### 🔧 Maintenance

* **deps:** bump the npm-minor-and-patch group with 8 updates ([#33](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/33)) ([a065be3](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/a065be301c880fbea3fddb58913b8a1040a02fe5))
* **lint:** ignored local worktrees in ESLint and Prettier ([54fd95f](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/54fd95f243dec82427a0f01636f1fe49abf8179b))

## [1.6.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.5.2...v1.6.0) (2026-12-16)

### 🚀 Features

* **features:** added text spacing preset for WCAG 1.4.12 ([be23898](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/be23898eb69e93e8b5edec8c47db3186fe32ddcc))
* **loader:** added a Trusted Types policy for the core script ([c7f2ce2](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/c7f2ce2d9d71e35203e1ba179a0b71e62765d2ce))
* **panel:** added corner buttons as an alternative to dragging ([3a3e121](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/3a3e1213770cfa85f70bcf3e0fb856ca99cd44bf))
* **panel:** replaced level sliders with steppers and a radiogroup ([5b0e146](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/5b0e146b92c27e0b54147714566fa0d6a9700aa0))
* **profiles:** made profiles toggles and deprecated the blind profile ([2b9cce9](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/2b9cce99c7d3c2797111085ffde0fd7ae6985356))
* **tts:** added pause and rate controls to read aloud ([ac54038](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/ac5403864b00b6d4f10407187f1fdb2c261a5533))

### 🐛 Bug Fixes

* **config:** rejected non-string URL values in safeUrl ([8a865dd](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/8a865ddcb1266de552fe2a84e6111f784ba6c01f))
* **demo:** moved the scanner target to /test/ and fixed demo barriers ([3b62789](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/3b62789fccacccef5781aa88c651721860a8f3f2))
* **features:** let paused animations reach their end state ([84922d5](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/84922d50f0be75560e0bc15ea992945bf819e079))
* **features:** turned the dyslexia font into a readable font ([cf7c765](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/cf7c76571a3f5312261f3c3248a5132dd17b1c95))
* **loader:** ignored a DOM-clobbered AccessibilityWidgetConfig ([2316161](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/2316161f5f9e3e26cda943f5e3a6b18b455684a5))
* **loader:** kept initialFeatures in memory until the first change ([8f37a63](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/8f37a639aa0f736007bb2ec93f2e4f36b232cfd6))
* **loader:** kept markup and pollution from choosing the core URL ([ae886e5](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/ae886e5cbbc30272c6de1b5e64746dca3576f34b))
* **loader:** made a second loader tag a full no-op ([2ea7690](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/2ea76908fd008bf3454cd59984b08e92544c62c8))
* **loader:** made the critical CSS static and CSP-safe ([9a37d84](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/9a37d8410aef32503dafbe8e5e043e50711849de))
* **loader:** marked the FAB's built-in name with its language ([1668b2b](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/1668b2b57d633b3f1aace48f02fbe65869f4746d))
* **loader:** matched the FAB locale to the core's for odd values ([843bfa8](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/843bfa8977e3bc5ddccb8b18f9285a157fc8cbf9))
* **loader:** moved the default shortcut off VoiceOver's read-all keys ([b94a3a7](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/b94a3a7069e3b233087921a4195df7396732c87f))
* **loader:** restored reading mask and guide after a reload ([c41daed](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/c41daedc4f3328a902182ff7a2cf975c38afe7c2))
* **loader:** stopped key-less keydown events from opening the panel ([4f32a8c](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/4f32a8cf9a8b3cffb12cc249385c1b690491d2ab))
* **panel:** kept the panel inside small and short viewports ([e814379](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/e814379b6a592360931d7ef6900aa23851913cdb))
* **panel:** made feature tooltips hoverable and dismissable ([2cd343d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/2cd343db92332b67ddbf7366dcb43b644b5c729d))
* **panel:** marked up languages, landmarks and profile states ([08959df](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/08959dfc57adface7d4fce4bd726b84a51bdcaf2))
* **panel:** opened the panel beside the FAB on RTL pages ([1147c55](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/1147c55f0671cd52beb782f4e9db0cc9e656b408))
* **panel:** put the corner buttons in their own corners right to left ([68b597d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/68b597d7290fe1e4c57dec0afadac80df59b6aa6))
* **panel:** showed contrast as off after set('contrast', false) ([e95e483](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/e95e483c361b5c15ea70ff5f7a1d9d9d2dff090c))
* **panel:** stopped the open panel from undoing API changes ([36cd951](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/36cd951c99b675ee47f2ca5c5265174f1cd2f8f9))
* **profiles:** kept the undo record of a profile pressed again ([7a9e321](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/7a9e3211c2c1bc0b5096b0afe3d6d718e9f2e6b6))
* **profiles:** left out profiles whose features the host all disabled ([f7c180a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/f7c180a6efc2998e287ed9be0705c07a5a0abe51))
* **state:** kept read aloud and structure navigation out of storage ([9718407](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/97184077c49ca3bd33809f7131e76ec95fe01a2a))
* **structure-nav:** moved structure navigation into the panel dialog ([9367229](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/93672295526cd8b41892c12b678440de3f009783))
* **styles:** applied host typography only for active features ([ad893ac](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/ad893acc86322387aa97bba9ee98b35649c10d8d))
* **styles:** combined the colour features into one filter chain ([7703fa0](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/7703fa07a3abf80c2ac3b5861c9cf96951959017)), references [#999](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/999) [#a2a2a2](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/a2a2a2) [#999](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/999) [#767676](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/767676) [#e00000](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/e00000) [#555](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/555) [#222](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/222)
* **styles:** gave widget controls a two-colour focus ring ([1457365](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/1457365cf9e0dbf90fc898c0fa8c3c0806fd3543)), references [#595959](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/595959)
* **styles:** kept hand and text cursors with the big cursor ([0182336](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/0182336de5c3114bea9db3d8ad3a88e2b19f90b9))
* **styles:** kept panel text uncut under a visitor's text spacing ([79fbca3](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/79fbca3192c3808aee41371e6f89578ef7952d6d))
* **styles:** kept stepper focus rings visible in forced colours ([e9b7cdb](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/e9b7cdb81e6e6bbbf15d9dd3092c4f6d10756243))
* **styles:** kept the feature grid inside the panel in every language ([9ea7a67](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/9ea7a6796547c3c9408e768f362f18c963da0da9))
* **styles:** kept the panel readable in forced-colours mode ([9b7f3c9](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/9b7f3c9353bcbdbe863a173f53f42a79a4762cf7))
* **styles:** raised the contrast of dark-mode value badges ([7842b61](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/7842b6106a658939aae47126e5d031b716884b3e)), references [#6ea8e6](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/6ea8e6) [#3b3b3b](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/3b3b3b) [#222](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/222)
* **styles:** raised the dark-mode contrast of close, link and focus ([ff80784](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/ff807845e51004564f8faa96d77c90d7335763e0)), closes [#444](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/444) [#1b1b1b](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/1b1b1b), references [#ccc](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/ccc) [#0058a3](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/0058a3) [#6ea8e6](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/6ea8e6) [#333](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/333) [#2c2c2c](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/2c2c2c)
* **tts:** used the page language and turned off when speech ended ([f2cb5aa](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/f2cb5aaeefd23fd49ff53f153c2d5bbd95165fab))

### ♻️ Code Refactoring

* **i18n:** removed translations the panel never shows ([3bd40a5](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/3bd40a55c4daf2152cda6db9cf1946c2b63ad872))
* **panel:** built the panel once and updated controls in place ([4736730](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/47367303c1aed042f48b50d50d35630aa0508b74))

## [1.5.2](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.5.1...v1.5.2) (2026-12-15)

### 🐛 Bug Fixes

* **config:** closed the placeholder-host gap in statementUrl checks ([530ddd5](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/530ddd50ed74f802f9ac10cfe23c3aded7e6aa3a))

### 🔧 Maintenance

* **deps:** bump the npm-minor-and-patch group across 1 directory with 7 updates ([#32](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/32)) ([d5091fc](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/d5091fc65a9ea55beaae7658c09fe11a5bf3ef23))

## [1.5.1](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.5.0...v1.5.1) (2026-12-15)

### 🐛 Bug Fixes

* **config:** kept relative statementUrl links on non-http pages ([dc839fb](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/dc839fb02288686b46a2661aa392ce462c31f6cb))
* **config:** rejected scheme-relative statementUrl values ([0164336](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/0164336e85654a39f1cfd64484cb66ddb7b55f70))
* **config:** validated statementUrl against a scheme allowlist ([1570048](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/1570048fc9d0adb3ef41371af36b2fce5190c1d7))
* **demo:** labelled the legal pages' skip links as skip links ([f331d8f](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/f331d8fe10444a022632208946050f7dff68661a)), references [#main](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/main)
* **loader:** limited baked SRI to the immutable CDN version roots ([24b1a7b](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/24b1a7bfd777884ad95bd7215149df22e11e7da0))
* **loader:** resolved core and CSS relative to the loader script ([7982433](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/79824331a5bc3d8ab6b3a8d863ea1f0c37942a39))
* **loader:** retried a failed stylesheet after the core had loaded ([090bcfc](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/090bcfc0b8620a1056fa500a3cc9fb68daa9526e))
* **panel:** kept the status live region across panel re-renders ([c04597c](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/c04597c2a611a16493a72f2a543f29032b111314))
* **profile:** preserved locale, XL mode and FAB position on profiles ([d263ca0](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/d263ca0b566b6e8aa87426031f70cfb95ffeb950))

### 🔧 Maintenance

* **demo:** removed redundant core and CSS paths from demo pages ([dc542a4](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/dc542a40e46d2c7eefafa03a69c2bc66f5c5f1eb))
* **deps:** removed unused @types/jsdom ([b4a9324](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/b4a93243d3dccf04b63288021928506c7cc6a3e0))
* **package:** replaced conformance claims in package descriptions ([bf1a83d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/bf1a83da1a13f0ecdec581870c0044d3762eb51c))

## [1.5.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.4.8...v1.5.0) (2026-12-15)

### 🚀 Features

* **i18n:** added Latvian language ([4b231e7](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/4b231e774704ea7417ea58107e6b46f79b91ad97)), references [#18](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/18)

### 💄 UI/UX Improvements

* **ci:** formatted dependabot.yml with Prettier ([62890ba](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/62890bafeecf3f7e6575009eed8013f4efd4d3f2)), references [#24](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/24)

### 🔧 Maintenance

* **ci:** bump actions/setup-node from 6 to 7 ([f6a061e](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/f6a061e083d81957c1f5bd841c69b724cf33b9fa))
* **deps:** added minimatch override for 11.0.10 ([6ae0b75](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/6ae0b7552d0883fe738c33dea6e406398afe9520))
* **deps:** added terser override for 5.51.3 ([7e47409](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/7e4740975c9081cbfefa925490cdb016bb66166c))
* **deps:** bump @aws-sdk/client-s3 ([#27](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/27)) ([021124e](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/021124ed5a84455d799c78bcd2a7fd00587f1456))
* **deps:** bump the dev-dependencies group with 15 updates ([73f5e06](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/73f5e0633e1f71b77a3527ad4ebcad0cc35bf245))
* **deps:** bump the npm-minor-and-patch group across 1 directory with 6 updates ([6c9fb59](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/6c9fb59e2ecae5167e1d2ed6f64757cfa614207d))
* **deps:** bump the npm-minor-and-patch group with 6 updates ([#29](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/29)) ([03babd0](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/03babd077acb1697a69b7c17486130cd73e441af))
* **deps:** bump vite from 8.0.16 to 8.1.6 ([165d1b2](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/165d1b230d5aa88e23979a82234556d6a9845a6c))
* **deps:** updated cross-spawn to 7.1.2 ([bad3bfe](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/bad3bfe4c079557f92d392c7c567e4cd2c15cc20))

## [1.4.8](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.4.7...v1.4.8) (2026-10-11)

### 🐛 Bug Fixes

* **deps:** updated source-map-js to 1.2.2 via lockfile refresh ([eb647c4](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/eb647c47fea80108785441af32a40b8eccc54224))

## [1.4.7](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.4.6...v1.4.7) (2026-10-10)

### 🐛 Bug Fixes

* **ci:** added the missing permissions block ([c7ede59](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/c7ede59609c911f06b84f9a53dbf6afbb0cd78cb))
* **deps:** patched vulnerable dev dependencies ([#20](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/20)) ([6b2eede](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/6b2eedee9d66bd1ca1e915af1f938ace15bc0712))

### 🔧 Maintenance

* **ci:** removed issue AI summary workflow ([e918c52](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/e918c52b8a0e62acbb654c1a8b3b0b96ce2da066)), references [bauer-group/automation-templates#105](https://github.com/bauer-group/automation-templates/issues/105)
* **ci:** removed redundant teams notification ([790582c](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/790582cb8b06f44f10c2688d7db61f3682bd76ec))

## [1.4.6](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.4.5...v1.4.6) (2026-06-23)

### 🐛 Bug Fixes

* **widget:** kept panel scroll steady on toggle ([94d37b0](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/94d37b03bf8b294e8645bbf8198aa0f8fd6584b1))

## [1.4.5](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.4.4...v1.4.5) (2026-06-23)

### 🐛 Bug Fixes

* **widget:** anchored panel to moved FAB corner ([88ac2a4](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/88ac2a4bcbf708be9487f8e1e200baf2cf5696cf))

## [1.4.4](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.4.3...v1.4.4) (2026-06-21)

### 🐛 Bug Fixes

* **widget:** kept panel and FAB immune to font scaling ([7e4da3f](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/7e4da3ff9a9c3d634ee71b96c6ddbfbbb041abeb))

## [1.4.3](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.4.2...v1.4.3) (2026-06-21)

### 🐛 Bug Fixes

* update contact email to ge.bauer-group.com in various files ([553b4ce](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/553b4ce2e9dfe1b41d7da22dafb7a9d1a2dd5db6))
* update contact information and review date in demo pages ([2754d01](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/2754d01de517c5a04f193075eaf01c46673652f2))

## [1.4.2](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.4.1...v1.4.2) (2026-06-21)

### 🐛 Bug Fixes

* **demo:** moved hero install snippet below the grid ([84ecbfc](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/84ecbfcd64812970b10ccffb866b86288ad8a53a))

## [1.4.1](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.4.0...v1.4.1) (2026-06-21)

### 🐛 Bug Fixes

* **ui:** kept feature-tile labels clear of the icon and status ([8f2d709](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/8f2d709adce3e7dae285528d92c713d4d4f1e1af))

## [1.4.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.3.0...v1.4.0) (2026-06-21)

### 🚀 Features

* **demo:** trimmed install + professionalized the FAQ ([1c1fc4c](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/1c1fc4cf630707f38893d5cfb4aa7eea34697486))

### 🐛 Bug Fixes

* **demo:** rehydrated config playground after "Apply & reload" ([770c065](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/770c065b4b2cce2966af5a50823a4115db9af26d))
* **ui:** reduced the powered-by attribution to 8px ([db888db](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/db888dbfc58a45d75996b69b8c8849d61ef4d6ec))

### ♻️ Refactoring

* **demo:** centralized topbar + footer chrome ([33400b1](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/33400b18f9a819f7ff36ed0a824f195c1190078c))

## [1.3.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.2.0...v1.3.0) (2026-06-21)

### 🚀 Features

* **demo:** split the demo into focused multi-page sections ([b407c9d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/b407c9d503c426e133d578b6969b7363262eaac5))

## [1.2.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.1.2...v1.2.0) (2026-06-21)

### 🚀 Features

* **demo:** added interactive Configuration reference page ([7d3110d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/7d3110d8daaaaaf9a29fa5d28581e175c72ce538))

## [1.1.2](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.1.1...v1.1.2) (2026-06-21)

### 🐛 Bug Fixes

* **ui:** toned down the powered-by attribution ([cf7f972](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/cf7f972b13f3b5c8a00e7af4c43041b985011bcd)), closes [#999](https://github.com/bauer-group/SaaS-AccessibilityWidget/issues/999)

## [1.1.1](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.1.0...v1.1.1) (2026-06-21)

### 🐛 Bug Fixes

* **core:** whitelisted the keys core.set() may write ([73b6e82](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/73b6e825955a72e1204df5de5214a3d680a0134d))
* **state:** validated persisted state on load ([bedf9fe](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/bedf9fe4ad97240284b178484f3eaf683138be9f))
* **structure-nav:** handled pages without headings ([9e25cfb](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/9e25cfb062da1a28575efd54892d8a6bec267eef))
* **tts:** stopped speech when the panel closes ([1a1bf54](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/1a1bf54fb15326c6c01745857dd0b28f1f4e2332))

### ♻️ Refactoring

* **panel:** adopted AbortController and rAF-throttling ([f140642](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/f140642e8e3c3b94ae655f419ca034233916e8b4))

## [1.1.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.0.5...v1.1.0) (2026-06-21)

### 🚀 Features

* **demo:** rebuilt demo as product landing page ([a8d048c](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/a8d048ca59148bd75583af4d8608b762afbe34ea))

## [1.0.5](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.0.4...v1.0.5) (2026-06-21)

### 🐛 Bug Fixes

* **license:** corrected stale MIT notices to AGPL ([b85f99c](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/b85f99cb8b3e703a72adb7845a62ad50c22928dc))

## [1.0.4](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.0.3...v1.0.4) (2026-06-20)

### ♻️ Refactoring

* **repo:** split integrations into a dedicated repo ([9fe8fd0](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/9fe8fd014570deed6e6279629e5180c08e284292))

## [1.0.3](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.0.2...v1.0.3) (2026-06-20)

### ⚖️ License

* **Relicensed from MIT to GNU AGPL-3.0-only (dual-licensed).** Open-source use under the [GNU AGPL-3.0](./LICENSE); a separate commercial license is available via `info@ge.bauer-group.com` (see [LICENSING.md](./LICENSING.md)). Contributions now require a signed [CLA](./CLA.md). No runtime or behavior change.

## [1.0.2](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.0.1...v1.0.2) (2026-06-20)

_Wartungs-Release (erzwungen) — keine Code-Änderungen._

## [1.0.1](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v1.0.0...v1.0.1) (2026-06-20)

### 🐛 Bug Fixes

* **ci:** dropped --provenance (private repo) ([cfba96a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/cfba96afd2cbc5dbc42e7bc364bacb1ca7c5c51d))

## [1.0.0](https://github.com/bauer-group/SaaS-AccessibilityWidget/compare/v0.0.0...v1.0.0) (2026-06-20)

### ⚠ BREAKING CHANGES

* **widget:** replaced BFSG-referencing disclaimer with configurable footer
* **widget:** changed default keyboard shortcut to Ctrl+Alt+A
* **workspace:** Integration-Pakete müssen ab jetzt eigenständig
installiert werden (cd integrations/js/<name> && pnpm install). Konsumenten
aus dem Registry sind nicht betroffen — @bauer-group/accessibility-widget
wird über Caret-Version referenziert statt workspace:*.
* **naming:** renamed all BFSG identifiers to AccessibilityWidget

### 🚀 Features

* **cdn:** added R2 hosting and release pipeline ([980a3dc](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/980a3dc7a36d75f43c1fc8c368461d2b7a99b6ec))
* **demo:** professionalized landing page + live-dev middleware + build pipeline ([d5ea796](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/d5ea796a4b7dfd6abff6a4a9e682b78a54fc5315))
* **demo:** runtime-API showcase — profile quick-actions, API explorer, event stream ([04fb6bd](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/04fb6bd727f13f23a451a2d7106e7c66717c2af5))
* **i18n:** added 20 new locales (>=8M speakers) + RTL helpers ([79301dd](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/79301dda14a8ef78b6f215e4a83230a97db8708a))
* **monorepo:** scaffolded accessibility widget repository ([08c6b19](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/08c6b1973fd8a74206852c61a3762e0a75e15281))
* **pages:** added GitHub Pages demo deployment ([ac007ef](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/ac007ef999348c857a6d4eec6b823c164797834c))
* **widget:** changed default keyboard shortcut to Ctrl+Alt+A ([12ebb65](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/12ebb651c583bd9e0f32334f463bd1400af31147))
* **widget:** made the FAB keyboard shortcut configurable + disableable ([8468ea1](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/8468ea18d68944d750ebf11d49116a3257c8dd50))
* **widget:** modernized panel with icons + drag ([bd7a4a6](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/bd7a4a6f09dc4d425fa1c4f1671ae698691efbd8))
* **widget:** opened external statementUrl links in a new tab ([05c832a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/05c832aaf5650a02691c8d5386c020992ae172e9))
* **widget:** opt-in draggable FAB with state-persisted position ([a5a13d1](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/a5a13d1e1048958bd9ce8fcc945c828c7cec38f8))
* **widget:** professional WidgetConfig API with validation + 6 new fields ([fea54ff](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/fea54fff3f130b2ade2b9c23367acf3d733000b1))
* **widget:** replaced BFSG-referencing disclaimer with configurable footer ([eba657f](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/eba657f0a4f3c175897f936c918bb5ed71829370))
* **widget:** runtime API — applyProfile, setLocale, setPosition, events ([77fdfef](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/77fdfef53fca44b248d5ad15e8be8114c566c1d1))
* **widget:** set runtime version from the build ([4834641](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/4834641737157a3d2fdb8f2364542d6164cfb03c))

### 🐛 Bug Fixes

* **ci:** fixed pnpm setup in CI workflows ([2f04660](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/2f0466032670f6caaf860efe47dc0b708a791456))
* **ci:** pinned pnpm, dropped packageManager field ([d5e6d0d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/d5e6d0d5ad9815025f77e5aa875b365ec9006ea2))
* **ci:** self-hosted build/test for pnpm+turbo ([59c3bd3](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/59c3bd386dac27a8843c3fe87230bc09ae8f9381))
* **ci:** used the shared nodejs-build reusable (pnpm) ([861797d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/861797d3078b21a711a8458f3cc32040dedb8c78))
* **integrations:** completed BFSG→AccessibilityWidget rename ([80946eb](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/80946ebca4fecd95d1b9d9cab7e0241fea4b37fd))
* **scripts:** fixed bootstrap spawn on Windows ([907e8fa](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/907e8fa997c42d90aa9243fe152d58a8e5e02026))
* **scripts:** handled pnpm's literal -- separator ([0ee6b9e](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/0ee6b9e30330419b4f7c45e2f953154ce2d2a01e))
* updated author email format across multiple package and composer files ([46772bc](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/46772bcd8b1897ec3d44ad72e2f9938bb52de670))
* **widget:** addressed panel drag, tooltip, FAB toggle, locale persistence ([d43a39e](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/d43a39e9c0470dafbba9e3ce9c4b3d1f616b46c9))
* **widget:** aligned Powered-by link domain ([cb334d9](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/cb334d928ad482f87dfd9316b597b3147ee65c1e))
* **widget:** extended LOCALE_TO_BCP47 map to all 28 supported locales ([7bad014](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/7bad014e31a9b9d4a255496025274d9353f7b39f))
* **widget:** stopped edge-column tooltips from overflowing + triggering jump ([112fd6a](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/112fd6ac5a93a280d74a0c5eae4c31d380f80d24))
* **widget:** surfaced silent-fail catches + fixed state.test happy-dom ([5ba57d7](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/5ba57d7e356340640d38e19f68c508fa646b3ce4))

### ⏪ Reverts

* kept the SaaS-AccessibilityWidget repo URL ([a03051b](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/a03051b348aedafc6ea72cef3ac1911d8caee325))

### ♻️ Refactoring

* **monorepo:** decoupled integrations from core dev/release path ([918e6bf](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/918e6bf3382454a41d679234916ac3b3f4482eb1))
* **naming:** renamed all BFSG identifiers to AccessibilityWidget ([ebbd608](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/ebbd608ae251dc77443564bb33095ea60a8ca4e0))
* **naming:** renamed npm packages bfsg-widget to accessibility-widget ([990b32d](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/990b32de3eab4b54d8259b246117108bfae565d5))
* **workspace:** detached integrations from pnpm workspace ([69f23b6](https://github.com/bauer-group/SaaS-AccessibilityWidget/commit/69f23b62dca2b6cba3ff154f14e97a06f82e3ba1))

# Changelog

Alle nennenswerten Änderungen an diesem Projekt werden in dieser Datei dokumentiert. Das Format basiert auf [Conventional Commits](https://www.conventionalcommits.org/); die Einträge ab v1.0.0 werden automatisch von [semantic-release](https://semantic-release.gitbook.io/) gepflegt, die Versionierung folgt [SemVer](https://semver.org/lang/de/).
