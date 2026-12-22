/*!
 * BAUER GROUP Accessibility Widget — Prepaint (IIFE)
 * SPDX-License-Identifier: AGPL-3.0-only · © 2026 BAUER GROUP
 * AGPL-3.0-only or commercial (info@ge.bauer-group.com) — see LICENSE / LICENSING.md
 */
/*
 * (Regular comment, not part of the shipped `/*!` license banner.)
 * Optional companion of the loader for a synchronous <script> in <head>
 * (ARCH-03). The recommended loader tag is deferred, so it runs after the
 * document is parsed, and a returning visitor can see the page without
 * their settings first. This script applies them before first paint: the
 * host rules of the critical CSS and the stored state's host effects, with
 * the loader's code (src/shared/). The loader of the same build sees the
 * flag it sets and adds only the FAB.
 *
 * Kept to what first paint needs, as it blocks rendering:
 *   - the config only through readGlobalConfig() (SEC-02), for storageKey,
 *     initialFeatures and textSizeMode; it must be set before this script
 *     runs;
 *   - no element, no request: no nonce and no Trusted Types policy needed;
 *   - constructable stylesheets only. Without them (Chromium < 99,
 *     Firefox < 101, Safari < 16.4) it does nothing and sets no flag; the
 *     loader then applies everything, as without this script.
 */
import { HOST_CSS } from './styles/critical.js';
import { applyHostEffects } from './shared/host-effects.js';
import { readStored, sanitizeHostState } from './shared/state.js';
import { storageKeyOf } from './shared/config.js';
import { readGlobalConfig } from './util/global-config.js';

const cfg = readGlobalConfig();
try {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(HOST_CSS);
  // Throws where the array is frozen (Chromium < 99).
  document.adoptedStyleSheets.push(sheet);
  const stored = readStored(storageKeyOf(cfg.storageKey), () => {});
  if (stored || cfg.initialFeatures) {
    applyHostEffects(sanitizeHostState(stored, cfg.initialFeatures), cfg.textSizeMode === 'rem');
  }
  window.__accessibilityWidgetPrepaint = __AW_VERSION__;
} catch {
  // No constructable stylesheets: the loader applies everything.
}
