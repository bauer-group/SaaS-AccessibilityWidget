import {
  CONTRAST_MODES,
  FEATURE_IDS,
  POSITIONS,
  PROFILE_IDS,
  SUPPORTED_LOCALES,
  isLocale,
  isRtl,
  type ContrastMode,
  type FeatureId,
  type Locale,
  type Position,
  type ProfileId,
  type WidgetState,
} from '../types/index.js';
import type { ResolvedConfig } from '../config.js';
import { make, prefersReducedMotion } from '../util/dom.js';
import { safeUrl } from '../util/url.js';
import { buildIcon, ICON_CLOSE } from '../util/svg.js';
import {
  FEATURE_ICONS,
  ICON_CHECK,
  ICON_CHEVRON,
  ICON_GLOBE,
  ICON_GRIP,
  ICON_INFO,
  ICON_MAXIMIZE,
  ICON_RESET,
} from '../util/feature-icons.js';
import { LANGUAGE_NAMES } from '../util/language-names.js';
import { isSheet, makeDraggable } from './drag.js';
import { en, t, translations, type PanelProfileId, type Translation } from '../i18n/index.js';
import { loadLocale } from '../i18n/load.js';
import { applyState } from '../features/apply.js';
import { applyProfile, isProfileApplied, presetOf, revertProfile } from '../features/profile.js';
import {
  readableText,
  ttsActive,
  ttsPause,
  ttsPaused,
  ttsRate,
  ttsStart,
  ttsStop,
  ttsSupported,
} from '../features/tts.js';
import { jumpTo, pageStructure, type StructureEntry } from '../features/structure-nav.js';
import { saveState } from '../state.js';
import { createDefaultState, STEPS, TTS_RATES } from '../shared/state.js';

/**
 * Multi-level features: the state field of their level and its steps. The
 * panel shows them as steppers (A11Y-04): a labelled group with decrease and
 * increase buttons and the visible value, no wrap-around.
 */
const LEVELS = {
  fontSize: ['fontSizeLevel', STEPS.fontSize],
  lineHeight: ['lineHeightLevel', STEPS.lineHeight],
  letterSpacing: ['letterSpacingLevel', STEPS.letterSpacing],
  // FEAT-14: lower, off (the default, STEPS.saturation[0]), higher.
  saturation: ['saturationLevel', [0.5, 1, 2]],
} as const;
type LevelFeature = keyof typeof LEVELS;

const levelOf = (id: FeatureId): (typeof LEVELS)[LevelFeature] | undefined =>
  LEVELS[id as LevelFeature];

/** The step a multi-level feature shows while off: its default (shared/state.ts). */
const baseOf = (id: LevelFeature): number => STEPS[id][0];

/** Index of the active step of a multi-level feature: its default's while it is off. */
function stepIndex(id: LevelFeature, state: WidgetState): number {
  const [key, steps] = LEVELS[id];
  const v = state.features[id] ? state[key] : baseOf(id);
  return Math.max(0, (steps as readonly number[]).indexOf(v));
}

/**
 * The contrast mode in force: "off" while the feature is off, whatever mode
 * is stored (`set('contrast', false)` keeps it for the next switch-on).
 */
const contrastOf = (state: WidgetState): ContrastMode =>
  state.features.contrast ? state.contrastMode : 'off';

/** The value a feature shows: its level, its contrast mode, or On / Off. */
function valueText(id: FeatureId, state: WidgetState, T: Translation): string {
  const level = levelOf(id);
  if (id === 'contrast') return T.contrastLabels[contrastOf(state)];
  if (level && state.features[id]) return String(state[level[0]]);
  return onOff(state.features[id], T);
}

/** FAB corners in left-to-right reading order of the position control's 2×2 grid. */
const CORNERS = [...POSITIONS].reverse();

/** The keyboard path of the drag handle (panel/drag.ts). */
const MOVE_KEYS = 'Ctrl+Shift+←↑→↓';

function onOff(on: boolean | undefined, T: Translation): string {
  return on ? T.values.on : T.values.off;
}

/** Check the radio whose `data-v` is `value`; only it takes Tab focus (roving tabindex). */
function check(radios: HTMLElement[], value: unknown): void {
  for (const radio of radios) {
    const on = radio.getAttribute('data-v') === String(value);
    radio.setAttribute('aria-checked', String(on));
    radio.tabIndex = on ? 0 : -1;
  }
}

/** Whether the page runs right to left (its <body>), whatever the panel language. */
const pageRtl = (): boolean => getComputedStyle(document.body).direction === 'rtl';

/**
 * A feature's label. "Align text" names the edge it moves running text to,
 * the start of the page's direction, from which a configured or chosen
 * panel language can differ (WCAG 2.4.6).
 */
function featureName(id: FeatureId, T: Translation): string {
  return id === 'textAlign' && pageRtl() ? T.textAlignRight : T.features[id];
}

/**
 * Status line for a setting changed from outside the panel, e.g.
 * "Grayscale: On" or "Contrast: Dark". A script call moves no focus, so the
 * live region names the control together with the value its badge shows.
 */
export function settingStatus(
  id: FeatureId | 'oversized',
  state: WidgetState,
  T: Translation,
): string {
  if (id === 'oversized') return `${T.aria.oversized}: ${onOff(state.oversized, T)}`;
  return `${featureName(id, T)}: ${valueText(id, state, T)}`;
}

interface PanelContext {
  config: ResolvedConfig;
  locale: Locale;
  state: WidgetState;
  statementUrl?: string;
  onClose: () => void;
  onStateChange: (s: WidgetState) => void;
}

export interface PanelHandle {
  root: HTMLDivElement;
  destroy(): void;
  /**
   * Adopt `next` — the state the core API just persisted and applied, or
   * that another tab stored (PLAT-11) — and re-sync every control in
   * place, the language and the corner too. The panel keeps no older copy,
   * so its next toggle builds on this change instead of reverting it.
   * `message` yields the status to announce in the panel's current
   * language; without it nothing is announced. Stores nothing.
   */
  update(next: WidgetState, message?: (T: Translation) => string): void;
  /**
   * Put the panel back next to the FAB and show it again, after the host
   * replaced or emptied <body> (PLAT-11). No-op while it is in the page.
   */
  attach(): void;
  /**
   * Swap the active locale while the panel stays open. Silently no-ops
   * when the locale is already active or not supported.
   */
  setLocale(next: Locale): void;
}

/**
 * Pick the viewport corner nearest to a point. Used to anchor the panel to the
 * same corner the FAB occupies after the user drags it or calls `setPosition()`
 * — without this a moved FAB and the panel land on opposite sides (FAB
 * bottom-left, panel bottom-right). Exact-center ties resolve to bottom/right,
 * matching the configured default.
 */
export function cornerForPoint(cx: number, cy: number, vw: number, vh: number): Position {
  const vertical = cy < vh / 2 ? 'top' : 'bottom';
  const horizontal = cx < vw / 2 ? 'left' : 'right';
  return `${vertical}-${horizontal}`;
}

/**
 * Resolve the corner the panel should anchor to. When the FAB has been moved to
 * a free pixel position (drag / `setPosition()` → `data-aw-fab-pos="custom"`),
 * follow it to the nearest corner; otherwise honor the configured anchor. The
 * FAB's live bounding rect is the source of truth — it reflects the clamped,
 * actually-rendered position regardless of how it got there.
 */
function resolvePanelAnchor(configured: Position): Position {
  const fab = document.querySelector<HTMLElement>('[data-aw-fab][data-aw-fab-pos="custom"]');
  if (!fab) return configured;
  const r = fab.getBoundingClientRect();
  // A degenerate all-zero rect (e.g. jsdom without layout) carries no position
  // signal — fall back to the configured corner rather than forcing top-left.
  if (!r.width && !r.height && !r.left && !r.top) return configured;
  return cornerForPoint(
    r.left + r.width / 2,
    r.top + r.height / 2,
    window.innerWidth,
    window.innerHeight,
  );
}

/**
 * Render model: the panel DOM is built ONCE per open. Every control is kept
 * by reference; a state change only rewrites attributes, classes and texts
 * (`sync`), a locale switch only rewrites strings (`localize`). Nodes are
 * never replaced, so focus, scroll position, the open/closed state of
 * `<details>` and the status live region survive every interaction without
 * any restore step. One delegated click listener on the root dispatches on
 * the `data-feature` / `data-profile` / `data-aw-action` attributes.
 */
export function openPanel(ctx: PanelContext): PanelHandle {
  // The chosen locale, and the strings in force: English until the pack of
  // a locale other than de and en has loaded (ARCH-09), and for good when
  // it failed to.
  let locale = ctx.locale;
  let T = t(locale);
  /** The language of the strings in force. */
  const shownLang = (): Locale => (T === en ? 'en' : locale);
  let state = ctx.state;
  let liveTimer: ReturnType<typeof setTimeout> | undefined;
  // Owns the root and document listeners; destroy() is a single abort().
  const ac = new AbortController();
  const { signal } = ac;
  // Locale-dependent strings, re-applied by localize() on a language switch.
  const texts: (() => void)[] = [];
  // State-dependent attributes, classes and texts, re-applied by sync().
  const syncs: (() => void)[] = [];

  /** Bind a text (no `attr`) or attribute of `el` to the active translation. */
  function i18n<E extends Element>(el: E, get: (T: Translation) => string, attr?: string): E {
    texts.push(() => {
      if (attr) el.setAttribute(attr, get(T));
      else el.textContent = get(T);
    });
    return el;
  }

  // Follow a moved FAB to its nearest corner so the panel opens next to its
  // trigger, not at the configured default corner.
  const anchor = resolvePanelAnchor(state.fabCorner ?? ctx.config.position);
  const fab = document.querySelector<HTMLButtonElement>('[data-aw-fab]');
  // PLAT-06: a non-modal dialog, so the page stays usable and every effect
  // stays in view while the panel is open. A manual popover where the
  // browser has the API: in the top layer, above any z-index, and never
  // closed by a click on the page (light dismiss), only by the visitor.
  const popover = 'showPopover' in HTMLElement.prototype;
  // PLAT-13: tethered to a rendered FAB where CSS anchor positioning works
  // (widget.css); otherwise at the corner insets.
  const anchored = !!fab?.getClientRects().length && CSS.supports('position-area', 'top');

  // Status messages (WCAG 4.1.3). The root's first child, visually hidden.
  const liveEl = make('div', {
    class: 'aw-live',
    attrs: { 'aria-live': 'polite', 'aria-atomic': 'true' },
  });

  const root = make('div', {
    class: `aw-panel aw-panel--${anchor}${anchored ? ' aw-anchored' : ''}`,
    attrs: {
      id: 'aw-panel',
      role: 'dialog',
      'aria-labelledby': 'aw-panel-title',
      'data-aw-panel': '1',
      popover: popover && 'manual',
      // No Tab stop of its own: Firefox makes the scrolling panel one,
      // between the FAB and the close button, now no focus trap skips it.
      tabindex: -1,
    },
    children: [liveEl],
  });

  // Header ---------------------------------------------------------
  // Plain <div>s, not <header>/<footer>: inside a role=dialog <div> those
  // would add banner / contentinfo landmarks to the host page (A11Y-13).
  // The <h2> names the dialog.
  const closeBtn = i18n(
    make('button', {
      class: 'aw-close',
      attrs: { type: 'button', 'data-aw-action': 'close' },
      children: [buildIcon({ ...ICON_CLOSE, width: 20, height: 20 })],
    }),
    (T) => T.close,
    'aria-label',
  );
  const header = i18n(
    make('div', {
      class: 'aw-header',
      attrs: { 'data-aw-drag-handle': '1' },
      children: [
        make('span', {
          class: 'aw-drag-grip',
          attrs: { 'aria-hidden': 'true' },
          children: [buildIcon({ ...ICON_GRIP, width: 20, height: 20 })],
        }),
        i18n(make('h2', { class: 'aw-title', attrs: { id: 'aw-panel-title' } }), (T) => T.title),
        closeBtn,
      ],
    }),
    // The drag shortcut as tooltip of the drag handle (A11Y-11).
    (T) => `${T.aria.dragHandle} (${MOVE_KEYS})`,
    'title',
  );

  // Toolbar: language + oversized ---------------------------------
  const langSelect = i18n(
    make('select', {
      class: 'aw-lang',
      attrs: { 'data-aw-action': 'language' },
      children: SUPPORTED_LOCALES.map((loc) =>
        // Each endonym in its own language (WCAG 3.1.2), so a screen reader
        // reads "Français" as French, not in the panel's language.
        make('option', { attrs: { value: loc, lang: loc }, text: LANGUAGE_NAMES[loc] }),
      ),
      on: {
        change: () => {
          const next = langSelect.value;
          if (isLocale(next)) setActiveLocale(next);
        },
      },
    }),
    (T) => T.aria.language,
    'aria-label',
  );
  texts.push(() => {
    langSelect.value = locale;
    root.setAttribute('dir', isRtl(shownLang()) ? 'rtl' : 'ltr');
    root.setAttribute('lang', shownLang());
  });

  const oversizedBtn = i18n(
    make('button', {
      class: 'aw-tool aw-tool--oversize',
      attrs: { type: 'button', role: 'switch', 'data-aw-action': 'oversized' },
      children: [
        buildIcon({ ...ICON_MAXIMIZE, width: 18, height: 18 }),
        i18n(make('span'), (T) => T.aria.oversized),
      ],
    }),
    (T) => T.aria.oversized,
    'aria-label',
  );
  syncs.push(() => {
    const on = Boolean(state.oversized);
    root.classList.toggle('aw-panel--xl', on);
    oversizedBtn.classList.toggle('is-on', on);
    oversizedBtn.setAttribute('aria-checked', String(on));
  });

  const toolbar = i18n(
    make('div', {
      class: 'aw-toolbar',
      attrs: { role: 'group' },
      children: [
        make('label', {
          class: 'aw-tool aw-tool--lang',
          children: [buildIcon({ ...ICON_GLOBE, width: 18, height: 18 }), langSelect],
        }),
        oversizedBtn,
      ],
    }),
    (T) => T.title,
    'aria-label',
  );

  // Profiles -------------------------------------------------------
  // "blind" is deprecated (FEAT-04): API only, not offered here. Nor is a
  // profile whose features the host all disabled: it would change nothing.
  const profiles = PROFILE_IDS.filter(
    (id): id is PanelProfileId =>
      id !== 'blind' && presetOf(id, ctx.config.disabledFeatures).length > 0,
  );
  const profDetails = make('details', {
    class: 'aw-section aw-collapsible',
    attrs: { open: true },
    children: [
      make('summary', {
        class: 'aw-h3 aw-summary',
        children: [
          i18n(make('span'), (T) => T.profiles.h),
          buildIcon({ ...ICON_CHEVRON, width: 16, height: 16 }),
        ],
      }),
      i18n(
        make('div', {
          class: 'aw-profile-grid',
          attrs: { role: 'group' },
          children: profiles.map((id) => {
            const button = i18n(
              make('button', {
                class: 'aw-btn',
                attrs: { type: 'button', 'data-profile': id },
              }),
              (T) => T.profiles[id],
            );
            // Pressed while its settings are in force (A11Y-13); a press
            // then takes it back (FEAT-04).
            syncs.push(() => button.setAttribute('aria-pressed', String(profileApplied(id))));
            return button;
          }),
        }),
        (T) => T.profiles.h,
        'aria-label',
      ),
    ],
  });

  // Features -------------------------------------------------------
  // Contrast last: its modes take a whole row below the tiles. Read aloud
  // only where the browser can speak.
  const shown = [...FEATURE_IDS.filter((id) => id !== 'contrast'), 'contrast' as const].filter(
    (id) => !ctx.config.disabledFeatures.has(id) && (id !== 'tts' || ttsSupported()),
  );
  const featSection = make('div', {
    class: 'aw-section',
    children: [
      i18n(make('h3', { class: 'aw-h3' }), (T) => T.features.h),
      i18n(
        make('div', {
          class: 'aw-feat-grid',
          attrs: { role: 'group' },
          children: shown.map(buildFeature),
        }),
        (T) => T.features.h,
        'aria-label',
      ),
      shown.includes('tts') ? buildSpeechControls() : null,
    ],
  });

  // Position (A11Y-11, WCAG 2.5.7) --------------------------------
  // Single-pointer alternative to dragging FAB and panel: four corner
  // buttons laid out like the corners, and a reset that also forgets the
  // dragged panel position. The hint names the panel's move keys.
  const corners = CORNERS.map((corner) => {
    const button = i18n(
      make('button', {
        class: 'aw-btn',
        attrs: { type: 'button', 'data-aw-action': 'position', 'data-v': corner },
      }),
      (T) => T.position[corner],
    );
    // Pressed: the FAB sits in this corner (not dragged elsewhere).
    syncs.push(() =>
      button.setAttribute(
        'aria-pressed',
        String(!state.fabPosition && (state.fabCorner ?? ctx.config.position) === corner),
      ),
    );
    return button;
  });
  const posGrid = make('div', {
    class: 'aw-profile-grid',
    attrs: {
      role: 'group',
      'aria-labelledby': 'aw-pos-h',
      // The move keys do nothing on the full-screen sheet, so only a panel
      // that opens as a movable dialog names them (a resize across the
      // sheet query while it is open keeps the first answer).
      'aria-describedby': !isSheet() && 'aw-pos-hint',
    },
    children: [
      ...corners,
      i18n(
        make('button', {
          class: 'aw-btn aw-wide',
          attrs: { type: 'button', 'data-aw-action': 'position' },
        }),
        (T) => T.position.reset,
      ),
    ],
  });
  // Each button sits in its own corner in either direction: a right-to-left
  // grid swaps its columns, so each row goes in reverse order there.
  texts.push(() =>
    posGrid.prepend(...corners.map((_, i) => corners[isRtl(shownLang()) ? i ^ 1 : i]!)),
  );
  const posSection = make('div', {
    class: 'aw-section',
    children: [
      i18n(make('h3', { class: 'aw-h3', attrs: { id: 'aw-pos-h' } }), (T) => T.aria.dragHandle),
      posGrid,
      make('p', { class: 'aw-hint', attrs: { id: 'aw-pos-hint' }, text: MOVE_KEYS }),
    ],
  });

  // Footer ---------------------------------------------------------
  const footer = make('div', {
    class: 'aw-footer',
    children: [
      make('button', {
        class: 'aw-reset',
        attrs: { type: 'button', 'data-aw-action': 'reset' },
        children: [
          buildIcon({ ...ICON_RESET, width: 18, height: 18 }),
          i18n(make('span'), (T) => T.reset),
        ],
      }),
      buildStatementLink(),
      // Host-supplied disclaimer, no default. Kept as plain text so an
      // accidental HTML string doesn't become a markup injection vector.
      ctx.config.disclaimer
        ? make('p', { class: 'aw-disclaimer', text: ctx.config.disclaimer })
        : null,
      // "Powered by BAUER GROUP Accessibility-Widget" — localised connector +
      // untranslated brand + link back to the product page. Opens in a new tab
      // (external origin) with the usual rel-hardening. Hosts can suppress the
      // whole line via `config.hidePoweredBy: true` for white-label deployments.
      ctx.config.hidePoweredBy
        ? null
        : make('p', {
            class: 'aw-poweredby',
            children: [
              i18n(make('span'), (T) => `${T.poweredBy} `),
              make('a', {
                attrs: {
                  href: 'https://accessibility.widget.professional-hosting.com',
                  target: '_blank',
                  rel: 'noopener noreferrer',
                },
                text: 'BAUER GROUP Accessibility-Widget',
              }),
            ],
          }),
    ],
  });

  // Structure navigation (PLAT-10): a second view of this dialog, so its
  // Escape handling, focus order and name cover the list too.
  const backBtn = make('button', {
    class: 'aw-btn aw-back',
    attrs: { type: 'button', 'data-aw-action': 'back' },
    children: [
      buildIcon({ ...ICON_CHEVRON, width: 16, height: 16 }),
      i18n(make('span'), (T) => T.back),
    ],
  });
  const navList = make('ul', { class: 'aw-nav' });
  const navView = make('div', {
    attrs: { hidden: true, role: 'group', 'aria-labelledby': 'aw-nav-h' },
    children: [
      backBtn,
      i18n(
        make('h3', { class: 'aw-h3', attrs: { id: 'aw-nav-h' } }),
        (T) => T.features.structureNav,
      ),
      navList,
    ],
  });
  const mainView = make('div', {
    children: [toolbar, profiles.length ? profDetails : null, featSection, posSection, footer],
  });

  root.append(header, mainView, navView);
  localize();
  sync();
  if (!translations[locale]) showLocale();

  function tileOf(id: FeatureId): HTMLElement | null {
    return root.querySelector(`[data-feature="${id}"]`);
  }

  /**
   * Pause toggle and speed radiogroup of read aloud (PLAT-09), shown while
   * it reads. The speed is a stored setting; pausing is not.
   */
  function buildSpeechControls(): HTMLElement {
    const pause = i18n(
      make('button', { class: 'aw-btn', attrs: { type: 'button', 'data-aw-action': 'pause' } }),
      (T) => T.speech.pause,
    );
    const rates = TTS_RATES.map((rate) =>
      i18n(
        make('button', {
          class: 'aw-btn',
          attrs: { type: 'button', role: 'radio', 'data-aw-action': 'rate', 'data-v': rate },
        }),
        () => `${rate.toLocaleString(shownLang())}×`,
      ),
    );
    const row = make('div', {
      class: 'aw-tts',
      children: [
        pause,
        i18n(
          make('span', { class: 'aw-seg', attrs: { role: 'radiogroup' }, children: rates }),
          (T) => T.speech.speed,
          'aria-label',
        ),
      ],
    });
    syncs.push(() => {
      const reading = ttsActive();
      // The row hides when reading ends: keep focus in the panel.
      if (!reading && row.contains(document.activeElement)) tileOf('tts')?.focus();
      row.hidden = !reading;
      pause.setAttribute('aria-pressed', String(ttsPaused()));
      check(rates, state.ttsRate ?? 1);
    });
    return row;
  }

  /** Switch between the settings and the structure navigation view. */
  function showNav(on: boolean): void {
    mainView.hidden = on;
    navView.hidden = !on;
    if (!on) return tileOf('structureNav')?.focus();
    const entries = pageStructure();
    navList.replaceChildren(
      ...(entries.length ? entries.map(navEntry) : [make('li', { text: T.structureNavEmpty })]),
    );
    (navList.querySelector('button') ?? backBtn).focus();
  }

  /**
   * A heading ("H2" and its text) or a landmark (its type and name) as a
   * button that closes the dialog and moves focus there. The name is page
   * text: it carries the language of its place in the page, '' (unknown)
   * where the page names none, not the panel's (WCAG 3.1.2), and its own
   * direction.
   */
  function navEntry({ el, name, level, role }: StructureEntry): HTMLLIElement {
    const lang = el.closest('[lang]')?.getAttribute('lang') ?? '';
    const button = make('button', {
      class: 'aw-btn',
      attrs: { type: 'button' },
      children: [
        make('span', { class: 'aw-feat-badge', text: role ? T.landmarks[role] : `H${level}` }),
        name ? make('span', { text: name, attrs: { lang, dir: 'auto' } }) : null,
      ],
      on: {
        click: () => {
          ctx.onClose();
          jumpTo(el, !prefersReducedMotion() && !state.features.pauseAnimations);
        },
      },
    });
    const li = make('li', { children: [button] });
    // Headings indent by level.
    if (level) li.style.paddingInlineStart = `${level - 1}em`;
    return li;
  }

  function buildStatementLink(): HTMLAnchorElement | null {
    // Re-checked at the sink so no caller can hand an unvetted scheme to href.
    const href = safeUrl(ctx.statementUrl);
    if (!href) return null;
    // Absolute http(s) URLs point at a different origin; open those in a new
    // tab so the user doesn't lose their panel state when reading the
    // statement. rel=noopener+noreferrer is the standard hardening against
    // reverse-tabnabbing + referrer leakage on _blank.
    const isExternal = /^https?:\/\//i.test(href);
    return i18n(
      make('a', {
        class: 'aw-statement-link',
        attrs: {
          href,
          target: isExternal && '_blank',
          rel: isExternal && 'noopener noreferrer',
        },
      }),
      (T) => T.statementLink,
    );
  }

  /**
   * One feature tile. On/off features are a switch; the multi-level ones a
   * stepper group (decrease and increase with the value between or above
   * them; aria-disabled at the ends, no wrap-around); contrast a radiogroup of its modes with a roving tabindex
   * (A11Y-04). All are named by their visible label. Structure
   * navigation is a plain button that opens its view (PLAT-10).
   */
  function buildFeature(id: FeatureId): HTMLElement {
    const level = levelOf(id);
    const radios = id === 'contrast';
    const opens = id === 'structureNav';
    const labelId = `aw-lbl-${id}`;
    const valueId = `aw-val-${id}`;
    const descId = `aw-desc-${id}`;
    const badge = make('span', { class: 'aw-feat-badge', attrs: { id: valueId } });
    const dots = level ? level[1].map(() => make('span', { class: 'aw-stage-dot' })) : [];
    const stepButton = (step: number, glyph: string): HTMLButtonElement =>
      i18n(
        make('button', {
          class: 'aw-btn',
          text: glyph,
          attrs: { type: 'button', 'data-v': step, 'aria-describedby': valueId },
        }),
        (T) => (step < 0 ? T.aria.decrease : T.aria.increase),
        'aria-label',
      );
    const [down, up] = level ? [stepButton(-1, '−'), stepButton(1, '+')] : [];
    const options = radios
      ? CONTRAST_MODES.map((mode) =>
          i18n(
            make('button', {
              class: 'aw-btn',
              attrs: { type: 'button', role: 'radio', 'data-v': mode },
            }),
            (T) => T.contrastLabels[mode],
          ),
        )
      : [];

    const icon = make('span', {
      class: 'aw-feat-icon',
      children: [buildIcon({ ...FEATURE_ICONS[id], width: 28, height: 28 })],
    });
    // The align text icon shows the edge its label names.
    if (id === 'textAlign') texts.push(() => icon.classList.toggle('aw-mirror', pageRtl()));

    const tile = make(level || radios ? 'div' : 'button', {
      class: 'aw-feat',
      attrs: {
        type: !level && !radios && 'button',
        role: level ? 'group' : radios ? 'radiogroup' : !opens && 'switch',
        'data-feature': id,
        'aria-labelledby': labelId,
        'aria-describedby': descId,
      },
      children: [
        // Decorative: the description itself is the tile's aria-describedby.
        make('span', {
          class: 'aw-feat-info',
          attrs: { 'aria-hidden': 'true' },
          children: [buildIcon({ ...ICON_INFO, width: 14, height: 14 })],
        }),
        icon,
        i18n(make('span', { class: 'aw-feat-label', attrs: { id: labelId } }), (T) =>
          featureName(id, T),
        ),
        level
          ? make('span', {
              class: 'aw-stage-dots',
              attrs: { 'aria-hidden': 'true' },
              children: dots,
            })
          : null,
        level
          ? // Value last: it sits between the floated buttons, or above
            // them where it does not fit (widget.css).
            make('span', { class: 'aw-step', children: [down, up, badge] })
          : radios
            ? make('span', { class: 'aw-seg', children: options })
            : opens
              ? make('span', {
                  class: 'aw-fwd',
                  children: [buildIcon({ ...ICON_CHEVRON, width: 16, height: 16 })],
                })
              : badge,
        radios || opens
          ? null
          : make('span', {
              class: 'aw-feat-check',
              attrs: { 'aria-hidden': 'true' },
              children: [buildIcon({ ...ICON_CHECK, width: 14, height: 14 })],
            }),
      ],
    });

    syncs.push(() => {
      if (radios) return check(options, contrastOf(state));
      if (opens) return;
      // Read aloud is on while it reads, whatever an API call stored.
      const on = id === 'tts' ? ttsActive() : Boolean(state.features[id]);
      tile.classList.toggle('is-on', on);
      badge.textContent = level && on ? String(state[level[0]]) : onOff(on, T);
      if (!level) {
        tile.setAttribute('aria-checked', String(on));
        return;
      }
      const i = stepIndex(id as LevelFeature, state);
      down!.setAttribute('aria-disabled', String(i === 0));
      up!.setAttribute('aria-disabled', String(i === dots.length - 1));
      // The dots from the default to the active step: 1.2 fills two of font
      // size's four, a lower saturation the two left of its middle.
      const b = (level[1] as readonly number[]).indexOf(baseOf(id as LevelFeature));
      dots.forEach((dot, n) =>
        dot.classList.toggle('is-filled', i !== b && (n - b) * (n - i) <= 0),
      );
    });

    const item = make('div', {
      class: 'aw-feat-wrap',
      children: [
        tile,
        i18n(
          make('span', { class: 'aw-feat-tooltip', attrs: { id: descId, role: 'tooltip' } }),
          (T) => T.featureDescriptions[id],
        ),
      ],
    });
    // The contrast modes take a whole row of the grid.
    if (radios) item.classList.add('aw-wide');
    return item;
  }

  function localize(): void {
    for (const apply of texts) apply();
  }

  function sync(): void {
    for (const apply of syncs) apply();
  }

  function announce(text: string): void {
    // Clear now, write on a later task: setting the same text twice in a row
    // ("Grayscale", "Grayscale") is otherwise no change and stays silent.
    liveEl.textContent = '';
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      liveEl.textContent = text;
    }, 100);
  }

  function commit(next: WidgetState, message: string): void {
    state = next;
    applyState(state, ctx.config.textSizeMode);
    saveState(ctx.config.storageKey, state);
    ctx.onStateChange(state);
    sync();
    announce(message);
  }

  /** Presets skip the features the host has disabled. */
  function profileApplied(id: ProfileId): boolean {
    return isProfileApplied(state, id, ctx.config.disabledFeatures);
  }

  /** A profile button toggles: applies its preset, or takes it back. */
  function onProfileClick(id: PanelProfileId): void {
    if (profileApplied(id)) {
      commit(
        revertProfile(state, id, ctx.config.disabledFeatures),
        `${T.profiles[id]}: ${T.values.off}`,
      );
    } else {
      commit(applyProfile(state, id, ctx.config.disabledFeatures), T.profiles[id]);
    }
  }

  /**
   * Put the FAB in `corner` (null: the configured one) and the panel next
   * to it, forgetting where FAB and panel were dragged to (A11Y-11); with
   * `keep`, the stored panel position stays (it changed elsewhere).
   */
  function place(corner: Position | null, keep?: boolean): void {
    const c = corner ?? ctx.config.position;
    drag.reset(keep);
    root.className = root.className.replace(/aw-panel--(top|bottom)-\w+/, `aw-panel--${c}`);
    if (!fab) return;
    fab.removeAttribute('data-aw-fab-pos');
    fab.style.removeProperty('--aw-fab-x');
    fab.style.removeProperty('--aw-fab-y');
    fab.className = fab.className.replace(/aw-fab--\S+/, `aw-fab--${c}`);
  }

  /** A corner button, or the reset (no corner). */
  function onPosition(corner: Position | null): void {
    place(corner);
    const next: WidgetState = { ...state, fabPosition: null };
    if (corner) next.fabCorner = corner;
    else delete next.fabCorner;
    commit(next, `${T.aria.dragHandle}: ${T.position[corner ?? ctx.config.position]}`);
  }

  function onReset(): void {
    // User reset intent spans feature toggles AND positions: FAB and
    // panel return to the configured corner, dragged positions included.
    place(null);
    ttsStop();
    commit(createDefaultState(), T.resetDone);
  }

  function onFeatureClick(id: FeatureId, value: string | null): void {
    if (id === 'tts') {
      // Off on stop and at the end of the text alike: ttsStart's callback.
      if (ttsActive()) return ttsStop();
      const reading = (on: boolean): void => {
        const next = { ...state, features: { ...state.features, tts: on } };
        commit(next, settingStatus(id, next, T));
      };
      const [text, lang] = readableText(locale);
      if (ttsStart(text, lang, state.ttsRate ?? 1, () => reading(false))) reading(true);
      return;
    }
    if (id === 'structureNav') return showNav(true);
    const level = levelOf(id);
    if (level || id === 'contrast') {
      const next: WidgetState = { ...state, features: { ...state.features } };
      if (level) {
        // One step down or up (`value` is -1 or 1), clamped: no wrap-around.
        const [key, steps] = level;
        const i = stepIndex(id as LevelFeature, state) + Number(value);
        if (i < 0 || i >= steps.length) return;
        next[key] = steps[i]!;
        next.features[id] = steps[i] !== baseOf(id as LevelFeature);
      } else {
        next.contrastMode = value as ContrastMode;
        next.features.contrast = value !== 'off';
      }
      commit(next, settingStatus(id, next, T));
      return;
    }
    commit(
      { ...state, features: { ...state.features, [id]: !state.features[id] } },
      featureName(id, T),
    );
  }

  // The one click listener for every button (the language select reacts to
  // `change`, links navigate). A stepper or radio button names its value in
  // data-v; its tile names the feature. Buttons at a stepper's end are
  // aria-disabled (focusable, but inert).
  root.addEventListener(
    'click',
    (ev) => {
      const el = (ev.target as Element).closest('button');
      if (!el || el.getAttribute('aria-disabled') === 'true') return;
      const feature = el.closest('[data-feature]')?.getAttribute('data-feature');
      const profile = el.getAttribute('data-profile');
      const action = el.getAttribute('data-aw-action');
      if (feature) onFeatureClick(feature as FeatureId, el.getAttribute('data-v'));
      else if (profile) onProfileClick(profile as PanelProfileId);
      else if (action === 'close') ctx.onClose();
      else if (action === 'oversized')
        commit({ ...state, oversized: !state.oversized }, T.aria.oversized);
      else if (action === 'reset') onReset();
      else if (action === 'position') onPosition(el.getAttribute('data-v') as Position | null);
      else if (action === 'back') showNav(false);
      else if (action === 'pause') {
        ttsPause(!ttsPaused());
        sync();
      } else if (action === 'rate') {
        const rate = Number(el.getAttribute('data-v'));
        ttsRate(rate);
        commit({ ...state, ttsRate: rate }, `${T.speech.speed}: ${el.textContent}`);
      }
    },
    { signal },
  );

  // WCAG 1.4.13: Escape first dismisses an open tooltip, leaving pointer and
  // focus where they are, and closes the panel only when none is open. XL
  // mode shows the descriptions as text, not as tooltips. In the structure
  // view it returns to the settings. With focus on the page (the panel is
  // non-modal, PLAT-06) it closes the panel and leaves focus there, so a
  // page control the panel covers comes back into view (WCAG 2.4.11); not
  // when a page control has already handled the key.
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const tip = state.oversized
        ? null
        : root.querySelector('.aw-feat-wrap:not(.is-tip-off):is(:hover,:focus-within)');
      if (tip) tip.classList.add('is-tip-off');
      else if (!navView.hidden && root.contains(document.activeElement)) showNav(false);
      else ctx.onClose();
    },
    { signal },
  );
  // Radiogroup keys (APG): an arrow moves focus to the next / previous mode
  // and selects it, wrapping around; left and right follow the reading
  // direction. Tab leaves the group from the selected mode (roving tabindex).
  root.addEventListener(
    'keydown',
    (e) => {
      const radio = (e.target as Element).closest<HTMLElement>('[role=radio]');
      if (!radio || e.ctrlKey || e.altKey || e.metaKey) return;
      const rtl = root.dir === 'rtl';
      const k = e.key;
      const step =
        k === 'ArrowDown' || k === (rtl ? 'ArrowLeft' : 'ArrowRight')
          ? 1
          : k === 'ArrowUp' || k === (rtl ? 'ArrowRight' : 'ArrowLeft')
            ? -1
            : 0;
      if (!step) return;
      e.preventDefault();
      const all = Array.from(radio.parentElement!.children) as HTMLElement[];
      const next = all[(all.indexOf(radio) + step + all.length) % all.length]!;
      next.focus();
      next.click();
    },
    { signal },
  );
  // The full-screen sheet (A11Y-01: viewports of 520 px or less) covers the
  // whole page, so there the panel is modal: aria-modal, and Tab wraps
  // around inside it instead of moving on to the page controls it covers
  // (WCAG 2.4.3, 2.4.11). Escape and the close button still close it.
  // Elsewhere it stays non-modal (PLAT-06). Checked on every Tab and on
  // every resize.
  const modal = (): void => {
    if (isSheet()) root.setAttribute('aria-modal', 'true');
    else root.removeAttribute('aria-modal');
  };
  modal();
  window.addEventListener('resize', modal, { signal });
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Tab' || !isSheet()) return;
      // The close button is always one of them.
      const stops = [...root.querySelectorAll<HTMLElement>('button,a[href],select')].filter(
        (el) => el.tabIndex >= 0 && el.getClientRects().length,
      );
      const first = stops[0]!;
      const last = stops[stops.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey ? active === first || active === root : active === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    },
    { signal },
  );
  // A dismissed tooltip shows again once pointer or focus enter its tile anew.
  const rearm = (e: MouseEvent | FocusEvent): void => {
    const wrap = (e.target as Element).closest('.aw-feat-wrap');
    if (wrap && !wrap.contains(e.relatedTarget as Node | null)) wrap.classList.remove('is-tip-off');
  };
  root.addEventListener('pointerover', rearm, { signal });
  root.addEventListener('focusin', rearm, { signal });

  // Right after the FAB in the document and shown with the FAB as its
  // source (HTML: the popover's trigger), so the panel follows the FAB in
  // the focus order: Tab from the FAB enters it, Shift+Tab from its first
  // control returns to the FAB, Tab after its last goes on into the page.
  // Either one does it alone; the document order also serves browsers
  // without the `source` option or the popover API. (A popovertarget link
  // from the FAB would not: it orders focus only for a popover the FAB's
  // own click shows, and the loader handles that click itself.) Again
  // when the host removed it (PLAT-11): leaving the document hid it
  // without a toggle event.
  function attach(): void {
    if (root.isConnected) return;
    if (fab?.isConnected) fab.after(root);
    else document.body.appendChild(root);
    if (popover) root.showPopover(fab ? { source: fab } : undefined);
  }
  attach();
  if (popover) {
    // Hidden by anything but destroy() (a script hiding every popover):
    // close properly, so the FAB and the open state stay in step.
    root.addEventListener(
      'toggle',
      (e) => {
        if (e.newState === 'closed') ctx.onClose();
      },
      { signal },
    );
  }
  // Focus on the first control, the close button, as the APG dialog pattern
  // advises in general: it sits at the top, so the panel's start stays in
  // view, and the dialog's name is announced as focus enters it.
  closeBtn.focus({ preventScroll: true });
  const drag = makeDraggable({ root, handle: header, storageKey: ctx.config.storageKey });

  function setActiveLocale(next: Locale): void {
    if (next === locale || !isLocale(next)) return;
    locale = next;
    // Persist to state so the new locale survives page reload.
    state = { ...state, locale: next };
    saveState(ctx.config.storageKey, state);
    ctx.onStateChange(state);
    showLocale();
  }

  /**
   * Show the strings of `locale`: at once when they are in memory, else
   * after its pack has loaded (ARCH-09). Meanwhile the settings stay usable
   * in the language shown so far, marked busy (dimmed after 0.2 s by
   * widget.css, no layout change), and the live region, outside the busy
   * part, says so in that language. A pack that failed leaves English.
   */
  function showLocale(next = translations[locale]): void {
    const want = locale;
    if (!next) {
      langSelect.value = want;
      mainView.setAttribute('aria-busy', 'true');
      announce(T.loading);
      void loadLocale(want).then((loaded) => {
        if (locale === want && !signal.aborted) showLocale(loaded);
      });
      return;
    }
    mainView.removeAttribute('aria-busy');
    T = next;
    localize();
    // Badges carry translated values ("On", "High"), so re-sync them too.
    sync();
    announce(LANGUAGE_NAMES[shownLang()]);
  }

  return {
    root,
    destroy: () => {
      // Closing the panel must silence any in-progress speech — otherwise TTS
      // keeps reading after the only UI to stop it is gone.
      ttsStop();
      clearTimeout(liveTimer);
      drag.destroy();
      ac.abort();
      root.remove();
    },
    update: (next, message) => {
      // An API reset drops the chosen corner, and another tab can choose
      // one: follow it. The reset cleared the stored panel position, the
      // other tab its own.
      if (next.fabCorner !== state.fabCorner) place(next.fabCorner ?? null, true);
      // A language chosen in another tab (PLAT-11).
      const lang = next.locale !== state.locale && isLocale(next.locale) && next.locale;
      state = next;
      // set('tts', false) and reset() stop reading.
      if (!next.features.tts) ttsStop();
      sync();
      if (lang) {
        locale = lang;
        showLocale();
      }
      if (message) announce(message(T));
    },
    setLocale: setActiveLocale,
    attach,
  };
}
