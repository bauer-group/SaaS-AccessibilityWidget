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
import { en, t, translations, type Translation } from '../i18n/index.js';
import { loadLocale } from '../i18n/load.js';
import { isProfileApplied, presetOf } from '../features/profile.js';
import { ttsActive, ttsPause, ttsPaused, ttsStop, ttsSupported } from '../features/tts.js';
import { jumpTo, pageStructure, type StructureEntry } from '../features/structure-nav.js';
import { STEPS, TTS_RATES } from '../shared/state.js';
import type { Action } from '../action.js';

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
 * Status line for a changed setting, e.g. "Grayscale: On" or "Contrast:
 * Dark": the control together with the value its badge shows. A script call
 * moves no focus, and VoiceOver often speaks this line in place of the
 * control's own state.
 */
export function settingStatus(
  id: FeatureId | 'oversized',
  state: WidgetState,
  T: Translation,
): string {
  if (id === 'oversized') return `${T.aria.oversized}: ${onOff(state.oversized, T)}`;
  return `${featureName(id, T)}: ${valueText(id, state, T)}`;
}

/** A status line, in the strings and the language the panel shows. */
export type Message = (T: Translation, lang: Locale) => string;

/** True if `link` differs from the page's URL at most in the fragment. */
const samePage = (link: HTMLAnchorElement): boolean =>
  link.href.split('#')[0] === location.href.split('#')[0];

interface PanelContext {
  /**
   * The widget's shadow root (PLAT-04): the FAB is in it, the panel goes
   * next to it, and its IDs and ARIA relations stay inside it.
   */
  ui: ShadowRoot;
  config: ResolvedConfig;
  locale: Locale;
  state: WidgetState;
  statementUrl?: string;
  /**
   * Hand a visitor's action to the core (ARCH-07). The panel changes no
   * state itself: the core's dispatch() stores and applies the change and
   * shows it here through update().
   */
  dispatch: (action: Action) => void;
}

export interface PanelHandle {
  root: HTMLDivElement;
  destroy(): void;
  /**
   * Adopt `next` — the state the core just stored and applied, or that
   * another tab stored (PLAT-11) — and re-sync every control in place, the
   * corner too, and the language when it changed or `lang` names one. The
   * panel keeps no older copy, so its next action builds on this change
   * instead of reverting it. `message` yields the status to announce: at
   * once, in place of a message held for a loading pack, or, with a switch
   * of the language, once its strings show. Without it only a switch of
   * the language is announced, by its name. Stores nothing.
   */
  update(next: WidgetState, message?: Message, lang?: Locale): void;
  /** Put the panel next to the FAB in `corner`, forgetting where it was dragged (A11Y-11). */
  place(corner: Position): void;
  /**
   * Show the panel again after the host replaced or emptied <body>, which
   * took the widget's shadow host and so hid the popover (PLAT-11). No-op
   * while it shows.
   */
  attach(): void;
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
function resolvePanelAnchor(configured: Position, fab: HTMLElement | null): Position {
  if (fab?.getAttribute('data-aw-fab-pos') !== 'custom') return configured;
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
  // The message of an action that switched the language, said once its
  // strings show (showLocale()).
  let said: Message | undefined;
  // What announce() writes next.
  let pending: Message | string | undefined;
  // showLocale() calls so far: a pack that arrives applies only for the
  // latest (a locale changes only through it).
  let shows = 0;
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

  // The FAB, in the widget's shadow root: never an element of the page.
  const { ui } = ctx;
  const fab = ui.querySelector<HTMLButtonElement>('[data-aw-fab]');
  // Follow a moved FAB to its nearest corner so the panel opens next to its
  // trigger, not at the configured default corner.
  const anchor = resolvePanelAnchor(state.fabCorner ?? ctx.config.position, fab);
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
        change: () => ctx.dispatch({ type: 'locale', locale: langSelect.value }),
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
  // Not offered: a profile whose features the host all disabled, which
  // would change nothing.
  const profiles = PROFILE_IDS.filter((id) => presetOf(id, ctx.config.disabledFeatures).length);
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
              i18n(
                make('button', {
                  class: 'aw-btn',
                  attrs: { type: 'button', 'data-profile': id },
                }),
                (T) => T.profiles[id],
              ),
              // FEAT-04: the settings it switches on, as tooltip and
              // accessible description, so a preset says what it does.
              (T) =>
                presetOf(id, ctx.config.disabledFeatures)
                  .map(([key]) => T.features[key as FeatureId])
                  .filter(Boolean)
                  .join(', '),
              'title',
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
      buildFooterLink(ctx.statementUrl, (T) => T.statementLink),
      buildFooterLink(ctx.config.feedbackUrl, (T) => T.feedbackLink),
      buildFooterLink(ctx.config.easyLanguageUrl, (T) => T.easyLanguageLink),
      buildFooterLink(ctx.config.signLanguageUrl, (T) => T.signLanguageLink),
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
  // role: WebKit takes a list without bullets for no list.
  const navList = make('ul', { class: 'aw-nav', attrs: { role: 'list' } });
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
      if (!reading && row.contains(ui.activeElement)) tileOf('tts')?.focus();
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
          ctx.dispatch({ type: 'close' });
          jumpTo(el, !prefersReducedMotion() && !state.features.pauseAnimations);
        },
      },
    });
    const li = make('li', { children: [button] });
    // Headings indent by level.
    if (level) li.style.paddingInlineStart = `${level - 1}em`;
    return li;
  }

  /** A link of the host (FEAT-12: statement, feedback, easy and sign language). */
  function buildFooterLink(
    url: string | null | undefined,
    label: (T: Translation) => string,
  ): HTMLAnchorElement | null {
    // Re-checked at the sink so no caller can hand an unvetted scheme to href.
    const href = safeUrl(url);
    if (!href) return null;
    // Absolute http(s) URLs point at a different origin; open those in a new
    // tab so the user doesn't lose their panel state when reading the
    // page. rel=noopener+noreferrer is the standard hardening against
    // reverse-tabnabbing + referrer leakage on _blank.
    const isExternal = /^https?:\/\//i.test(href);
    return i18n(
      make('a', {
        class: 'aw-footer-link',
        attrs: {
          href,
          target: isExternal && '_blank',
          rel: isExternal && 'noopener noreferrer',
        },
      }),
      label,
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

  function announce(text: Message | string): void {
    // Clear now, write on a later task: setting the same text twice in a row
    // ("Settings reset.") is otherwise no change and stays silent. A
    // message is put in words then, in the strings that show by that time,
    // so a pack arriving meanwhile gets its text in the panel's language.
    liveEl.textContent = '';
    clearTimeout(liveTimer);
    pending = text;
    liveTimer = setTimeout(() => {
      liveEl.textContent = typeof text == 'string' ? text : text(T, shownLang());
      pending = undefined;
    }, 100);
  }

  /** Presets skip the features the host has disabled. */
  function profileApplied(id: ProfileId): boolean {
    return isProfileApplied(state, id, ctx.config.disabledFeatures);
  }

  /** Put the panel at `corner`; the core cleared the stored position. */
  function place(corner: Position): void {
    drag.reset(true);
    root.className = root.className.replace(/aw-panel--(top|bottom)-\w+/, `aw-panel--${corner}`);
  }

  /**
   * A feature tile: a switch toggles, a stepper button moves one level
   * down or up (`value` -1 or 1, no wrap-around), a contrast mode is
   * chosen, structure navigation opens its view.
   */
  function onFeatureClick(id: FeatureId, value: string | null): void {
    if (id === 'structureNav') return showNav(true);
    const level = levelOf(id);
    if (level) {
      const [key, steps] = level;
      const i = stepIndex(id as LevelFeature, state) + Number(value);
      if (i >= 0 && i < steps.length) ctx.dispatch({ type: 'set', id: key, value: steps[i] });
    } else if (id === 'contrast') {
      ctx.dispatch({ type: 'set', id: 'contrastMode', value });
    } else {
      // Read aloud is on while it reads, whatever is stored.
      const on = id === 'tts' ? ttsActive() : state.features[id];
      ctx.dispatch({ type: 'set', id, value: !on });
    }
  }

  // The one click listener for every button (the language select reacts to
  // `change`, links navigate). A stepper or radio button names its value in
  // data-v; its tile names the feature. Buttons at a stepper's end are
  // aria-disabled (focusable, but inert).
  root.addEventListener(
    'click',
    (ev) => {
      const link = (ev.target as Element).closest('a');
      // A link into this page: the full-screen sheet would cover its target.
      // The link still navigates, and that moves the focus on from the FAB.
      if (link?.hash && !link.target && isSheet() && samePage(link))
        ctx.dispatch({ type: 'close' });
      const el = (ev.target as Element).closest('button');
      if (!el || el.getAttribute('aria-disabled') === 'true') return;
      const feature = el.closest('[data-feature]')?.getAttribute('data-feature');
      const profile = el.getAttribute('data-profile');
      const action = el.getAttribute('data-aw-action');
      const value = el.getAttribute('data-v');
      if (feature) onFeatureClick(feature as FeatureId, value);
      else if (profile) ctx.dispatch({ type: 'profile', id: profile, toggle: true });
      else if (action === 'close') ctx.dispatch({ type: 'close' });
      else if (action === 'oversized')
        ctx.dispatch({ type: 'set', id: 'oversized', value: !state.oversized });
      else if (action === 'reset') ctx.dispatch({ type: 'reset' });
      else if (action === 'position') ctx.dispatch({ type: 'position', to: value as Position });
      else if (action === 'back') showNav(false);
      else if (action === 'rate')
        ctx.dispatch({ type: 'set', id: 'ttsRate', value: Number(value) });
      else if (action === 'pause') {
        // A pause is no setting: nothing to store or announce.
        ttsPause(!ttsPaused());
        sync();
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
      else if (!navView.hidden && root.contains(ui.activeElement)) showNav(false);
      else ctx.dispatch({ type: 'close' });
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
  // every resize. In the sheet every Tab moves focus itself, through its
  // stops in tree order: WebKit's Tab skips links by default, so the last
  // stop it reached was a button, and the Tab from there left the sheet.
  // A Tab with Ctrl or Meta stays the browser's; Option+Tab, Safari's Tab
  // through links and buttons, moves through the stops too.
  const modal = (): void => {
    if (isSheet()) root.setAttribute('aria-modal', 'true');
    else root.removeAttribute('aria-modal');
  };
  modal();
  window.addEventListener('resize', modal, { signal });
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || !isSheet()) return;
      // The stops Tab reaches now, in tree order: natively focusable or
      // with a tabindex of 0 or more, the Profiles <summary> too; none that
      // is disabled, inert, not rendered or invisible, and nothing a closed
      // <details> folds away but its own <summary> (the engines keep boxes
      // for that content, but focus() does nothing there). The close button
      // is always one of them.
      const stops = [
        ...root.querySelectorAll<HTMLElement>(
          'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable]',
        ),
      ].filter(
        (el) =>
          (el.tabIndex >= 0 || (el.isContentEditable && !el.hasAttribute('tabindex'))) &&
          !el.matches(
            ':disabled,[inert],[inert] *,details:not([open])>:not(summary),details:not([open])>:not(summary) *',
          ) &&
          el.getClientRects().length &&
          getComputedStyle(el).visibility === 'visible',
      );
      const n = stops.length;
      // -1: the panel itself has focus, so Tab goes to the first stop and
      // Shift+Tab to the last.
      const i = stops.indexOf(ui.activeElement as HTMLElement);
      e.preventDefault();
      stops[i < 0 && e.shiftKey ? n - 1 : (i + (e.shiftKey ? n - 1 : 1)) % n]!.focus();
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

  // Right after the FAB in the widget's shadow root and shown with the FAB
  // as its source (HTML: the popover's trigger), so the panel follows the
  // FAB in the focus order: Tab from the FAB enters it, Shift+Tab from its
  // first control returns to the FAB, Tab after its last goes on into the
  // page. Either one does it alone; the tree order also serves browsers
  // without the `source` option or the popover API. (A popovertarget link
  // from the FAB would not: it orders focus only for a popover the FAB's
  // own click shows, and the loader handles that click itself.) Shown
  // again when the host returns to the page (PLAT-11): leaving the
  // document hid it without a toggle event. Not before: a popover outside
  // the document cannot show.
  function attach(): void {
    if (!root.parentNode) {
      if (fab) fab.after(root);
      else ui.appendChild(root);
    }
    if (popover && root.isConnected && !root.matches(':popover-open')) {
      root.showPopover(fab ? { source: fab } : undefined);
    }
  }
  attach();
  if (popover) {
    // Hidden by anything but destroy() (a script hiding every popover):
    // close properly, so the FAB and the open state stay in step.
    root.addEventListener(
      'toggle',
      (e) => {
        if (e.newState === 'closed') ctx.dispatch({ type: 'close' });
      },
      { signal },
    );
  }
  // Focus on the first control, the close button, as the APG dialog pattern
  // advises in general: it sits at the top, so the panel's start stays in
  // view, and the dialog's name is announced as focus enters it.
  closeBtn.focus({ preventScroll: true });
  const drag = makeDraggable({ root, handle: header, storageKey: ctx.config.storageKey });

  /**
   * Show the strings of `locale`: at once when they are in memory, else
   * after its pack has loaded (ARCH-09). Meanwhile the settings stay usable
   * in the language shown so far, marked busy (dimmed after 0.2 s by
   * widget.css, no layout change), and the live region, outside the busy
   * part, says so in that language, as it says a status meanwhile
   * (update()). A pack that failed leaves English.
   * Only the latest call applies a pack: two calls that wait for the same
   * one (load.ts hands both the same promise) applied it twice, and the
   * second said the language's name over the first one's message.
   */
  function showLocale(next = translations[locale]): void {
    const call = ++shows;
    if (!next) {
      langSelect.value = locale;
      mainView.setAttribute('aria-busy', 'true');
      announce(T.loading);
      void loadLocale(locale).then((loaded) => {
        if (call === shows && !signal.aborted) showLocale(loaded);
      });
      return;
    }
    mainView.removeAttribute('aria-busy');
    T = next;
    localize();
    // Badges carry translated values ("On", "High"), so re-sync them too.
    sync();
    // The action's message in place of the language's name: a pack that
    // arrived within announce()'s delay replaced "Settings reset." with
    // "Français" (ARCH-04, WCAG 4.1.3). No language's name while a status
    // still waits to be written: it is written in these strings. A held
    // message came after that status (a status drops it), so it wins.
    if (said || typeof pending != 'function') announce(said || LANGUAGE_NAMES[shownLang()]);
    said = undefined;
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
    update: (next, message, lang) => {
      // Another tab can choose a corner: follow it. That tab cleared the
      // stored panel position.
      if (next.fabCorner !== state.fabCorner) place(next.fabCorner ?? ctx.config.position);
      // A language chosen here or in another tab (PLAT-11).
      if (next.locale !== state.locale && isLocale(next.locale)) lang ||= next.locale;
      state = next;
      sync();
      if (lang && lang !== locale) {
        locale = lang;
        said = message;
        showLocale();
      } else if (message) {
        // At once, also while a pack loads, and in place of a message held
        // for it: said after this one, a reset's message read as if this
        // change were undone.
        said = undefined;
        announce(message);
      }
    },
    place,
    attach,
  };
}
