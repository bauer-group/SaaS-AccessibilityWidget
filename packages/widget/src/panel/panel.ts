import {
  CONTRAST_MODES,
  FEATURE_IDS,
  PROFILE_IDS,
  SUPPORTED_LOCALES,
  isLocale,
  isRtl,
  type FeatureId,
  type Locale,
  type Position,
  type ProfileId,
  type WidgetState,
} from '../types/index.js';
import type { ResolvedConfig } from '../config.js';
import { createFocusTrap } from '../focus-trap.js';
import { make } from '../util/dom.js';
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
import { makeDraggable } from './drag.js';
import { t, translations, type Translation } from '../i18n/index.js';
import { applyState } from '../features/apply.js';
import { applyProfile } from '../features/profile.js';
import { collectReadableText, ttsActive, ttsStart, ttsStop } from '../features/tts.js';
import { structureNavToggle } from '../features/structure-nav.js';
import { cycleStep, saveState, STEPS } from '../state.js';

interface CycleDescriptor {
  readonly steps: readonly (number | string)[];
  readonly index: number;
  readonly max: number;
  readonly label: string;
}

function indexIn<T extends number | string>(steps: readonly T[], value: T): number {
  const i = (steps as readonly unknown[]).indexOf(value);
  return i < 0 ? 0 : i;
}

function describeCycle(id: FeatureId, state: WidgetState, T: Translation): CycleDescriptor | null {
  switch (id) {
    case 'fontSize':
      return {
        steps: STEPS.fontSize,
        index: state.features.fontSize ? indexIn(STEPS.fontSize, state.fontSizeLevel as never) : 0,
        max: STEPS.fontSize.length - 1,
        label: state.features.fontSize ? String(state.fontSizeLevel) : T.values.off,
      };
    case 'lineHeight':
      return {
        steps: STEPS.lineHeight,
        index: state.features.lineHeight
          ? indexIn(STEPS.lineHeight, state.lineHeightLevel as never)
          : 0,
        max: STEPS.lineHeight.length - 1,
        label: state.features.lineHeight ? String(state.lineHeightLevel) : T.values.off,
      };
    case 'letterSpacing':
      return {
        steps: STEPS.letterSpacing,
        index: state.features.letterSpacing
          ? indexIn(STEPS.letterSpacing, state.letterSpacingLevel as never)
          : 0,
        max: STEPS.letterSpacing.length - 1,
        label: state.features.letterSpacing ? String(state.letterSpacingLevel) : T.values.off,
      };
    case 'contrast':
      return {
        steps: STEPS.contrast,
        index: indexIn(STEPS.contrast, state.contrastMode),
        max: STEPS.contrast.length - 1,
        label: T.contrastLabels[state.contrastMode],
      };
    default:
      return null;
  }
}

function featureDescription(id: FeatureId, T: Translation): string {
  return T.featureDescriptions?.[id] ?? translations.en.featureDescriptions?.[id] ?? '';
}

function onOff(on: boolean | undefined, T: Translation): string {
  return on ? T.values.on : T.values.off;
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
  return `${T.features[id]}: ${describeCycle(id, state, T)?.label ?? onOff(state.features[id], T)}`;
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
   * Adopt `next` — the state the core API just persisted and applied — and
   * re-sync every control in place. The panel keeps no older copy, so its
   * next toggle builds on this change instead of reverting it. `message`
   * yields the status to announce in the panel's current language.
   */
  update(next: WidgetState, message: (T: Translation) => string): void;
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
  return `${vertical}-${horizontal}` as Position;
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
  let locale = ctx.locale;
  let T = t(locale);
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
  const anchor = resolvePanelAnchor(ctx.config.position);

  // Status messages (WCAG 4.1.3). The root's first child, visually hidden.
  const liveEl = make('div', {
    class: 'aw-live',
    attrs: { 'aria-live': 'polite', 'aria-atomic': 'true' },
  });

  const root = make('div', {
    class: `aw-panel aw-panel--${anchor}`,
    attrs: {
      id: 'aw-panel',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'aw-panel-title',
      'data-aw-panel': '1',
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
    (T) => T.aria.dragHandle,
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
    root.setAttribute('dir', isRtl(locale) ? 'rtl' : 'ltr');
    root.setAttribute('lang', locale);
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
          children: PROFILE_IDS.map((id) => {
            const button = i18n(
              make('button', {
                class: 'aw-profile-btn',
                attrs: { type: 'button', 'data-profile': id },
              }),
              (T) => T.profiles[id],
            );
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
  const featSection = make('div', {
    class: 'aw-section',
    children: [
      i18n(make('h3', { class: 'aw-h3' }), (T) => T.features.h),
      i18n(
        make('div', {
          class: 'aw-feat-grid',
          attrs: { role: 'group' },
          children: FEATURE_IDS.filter((id) => !ctx.config.disabledFeatures.has(id)).map(
            buildFeature,
          ),
        }),
        (T) => T.features.h,
        'aria-label',
      ),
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

  root.append(header, toolbar, profDetails, featSection, footer);
  localize();
  sync();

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

  function buildFeature(id: FeatureId): HTMLElement {
    // Non-null exactly for the multi-stage features, whatever the state.
    const stages = describeCycle(id, state, T);
    const hasDescription = featureDescription(id, T) !== '';
    const descId = `aw-desc-${id}`;
    const dots = stages
      ? Array.from({ length: stages.max + 1 }, () => make('span', { class: 'aw-stage-dot' }))
      : [];
    const badge = make('span', { class: 'aw-feat-badge' });

    const button = i18n(
      make('button', {
        class: 'aw-feat',
        attrs: {
          type: 'button',
          'data-feature': id,
          'aria-describedby': hasDescription && descId,
          // Multi-stage control: slider semantics so screen readers announce
          // "step 2 of 3"; everything else is an on/off switch.
          role: stages ? 'slider' : 'switch',
          'aria-valuemin': stages && '0',
          'aria-valuemax': stages && String(stages.max),
        },
        children: [
          // Decorative: the description itself is the button's
          // aria-describedby, so the icon carries no name of its own.
          hasDescription
            ? make('span', {
                class: 'aw-feat-info',
                attrs: { 'aria-hidden': 'true' },
                children: [buildIcon({ ...ICON_INFO, width: 14, height: 14 })],
              })
            : null,
          make('span', {
            class: 'aw-feat-icon',
            children: [buildIcon({ ...FEATURE_ICONS[id], width: 28, height: 28 })],
          }),
          i18n(make('span', { class: 'aw-feat-label' }), (T) => T.features[id]),
          stages
            ? make('span', {
                class: 'aw-stage-dots',
                attrs: { 'aria-hidden': 'true' },
                children: dots,
              })
            : null,
          badge,
          make('span', {
            class: 'aw-feat-check',
            attrs: { 'aria-hidden': 'true' },
            children: [buildIcon({ ...ICON_CHECK, width: 14, height: 14 })],
          }),
        ],
      }),
      (T) => `${T.aria.switch} ${T.features[id]}`,
      'aria-label',
    );

    syncs.push(() => {
      const on = Boolean(state.features[id]);
      const cycle = describeCycle(id, state, T);
      button.classList.toggle('is-on', on);
      badge.textContent = cycle ? cycle.label : onOff(on, T);
      if (!cycle) {
        button.setAttribute('aria-checked', String(on));
        return;
      }
      button.setAttribute('aria-valuenow', String(cycle.index));
      button.setAttribute('aria-valuetext', cycle.label);
      dots.forEach((dot, i) =>
        dot.classList.toggle('is-filled', cycle.index > 0 && i <= cycle.index),
      );
    });

    if (!hasDescription) return button;
    return make('div', {
      class: 'aw-feat-wrap',
      children: [
        button,
        i18n(
          make('span', { class: 'aw-feat-tooltip', attrs: { id: descId, role: 'tooltip' } }),
          (T) => featureDescription(id, T),
        ),
      ],
    });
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
    applyState(state);
    saveState(ctx.config.storageKey, state);
    ctx.onStateChange(state);
    sync();
    announce(message);
  }

  /** The current state with profile `id` applied. */
  function withProfile(id: ProfileId): WidgetState {
    const next = applyProfile(state, id);
    // Strip features the host has disabled so profile presets can't re-enable them.
    for (const disabled of ctx.config.disabledFeatures) {
      next.features[disabled] = false;
    }
    return next;
  }

  /**
   * A profile is applied (aria-pressed, A11Y-13) while applying it again
   * would change nothing: all its settings are in force, whatever else is.
   */
  function profileApplied(id: ProfileId): boolean {
    const next = withProfile(id);
    return (
      FEATURE_IDS.every((f) => !next.features[f] === !state.features[f]) &&
      next.fontSizeLevel === state.fontSizeLevel &&
      next.lineHeightLevel === state.lineHeightLevel &&
      next.letterSpacingLevel === state.letterSpacingLevel &&
      next.contrastMode === state.contrastMode
    );
  }

  function onProfileClick(id: ProfileId): void {
    commit(withProfile(id), T.profiles[id]);
  }

  function onReset(): void {
    // Also clear any drag-dropped FAB position so it returns to its
    // config-defined anchor on next paint (user reset-intent spans
    // feature toggles AND visual overrides).
    const fab = document.querySelector<HTMLElement>('[data-aw-fab]');
    if (fab) {
      fab.removeAttribute('data-aw-fab-pos');
      fab.style.removeProperty('--aw-fab-x');
      fab.style.removeProperty('--aw-fab-y');
    }
    const fresh: WidgetState = {
      features: Object.fromEntries(FEATURE_IDS.map((id) => [id, false])) as WidgetState['features'],
      fontSizeLevel: 1,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'off',
      fabPosition: null,
    };
    ttsStop();
    commit(fresh, T.resetDone);
  }

  function onFeatureClick(id: FeatureId): void {
    const label = T.features[id];
    if (id === 'tts') {
      if (ttsActive()) {
        ttsStop();
        commit({ ...state, features: { ...state.features, tts: false } }, label);
      } else {
        const text = collectReadableText();
        ttsStart(text, ctx.locale);
        commit({ ...state, features: { ...state.features, tts: true } }, label);
      }
      return;
    }
    if (id === 'structureNav') {
      // `en` is the complete reference locale, so its string always exists.
      const emptyText = T.structureNavEmpty ?? translations.en.structureNavEmpty!;
      const opened = structureNavToggle(T.aria.dialog, emptyText);
      commit({ ...state, features: { ...state.features, structureNav: opened } }, label);
      return;
    }
    if (id === 'fontSize') {
      const { next, wrapped } = cycleStep(state.fontSizeLevel, STEPS.fontSize);
      commit(
        {
          ...state,
          fontSizeLevel: next,
          features: { ...state.features, fontSize: !wrapped },
        },
        label,
      );
      return;
    }
    if (id === 'lineHeight') {
      const { next, wrapped } = cycleStep(state.lineHeightLevel, STEPS.lineHeight);
      commit(
        {
          ...state,
          lineHeightLevel: next,
          features: { ...state.features, lineHeight: !wrapped },
        },
        label,
      );
      return;
    }
    if (id === 'letterSpacing') {
      const { next, wrapped } = cycleStep(state.letterSpacingLevel, STEPS.letterSpacing);
      commit(
        {
          ...state,
          letterSpacingLevel: next,
          features: { ...state.features, letterSpacing: !wrapped },
        },
        label,
      );
      return;
    }
    if (id === 'contrast') {
      const { next, wrapped } = cycleStep(state.contrastMode, CONTRAST_MODES);
      commit(
        {
          ...state,
          contrastMode: next,
          features: { ...state.features, contrast: !wrapped },
        },
        label,
      );
      return;
    }
    commit({ ...state, features: { ...state.features, [id]: !state.features[id] } }, label);
  }

  // The one click listener for every control. Clicks on the language select
  // carry data-aw-action="language" and fall through: it reacts to `change`.
  root.addEventListener(
    'click',
    (ev) => {
      const el = (ev.target as Element).closest('[data-feature],[data-profile],[data-aw-action]');
      if (!el) return;
      const feature = el.getAttribute('data-feature');
      const profile = el.getAttribute('data-profile');
      const action = el.getAttribute('data-aw-action');
      if (feature) onFeatureClick(feature as FeatureId);
      else if (profile) onProfileClick(profile as ProfileId);
      else if (action === 'close') ctx.onClose();
      else if (action === 'oversized')
        commit({ ...state, oversized: !state.oversized }, T.aria.oversized);
      else if (action === 'reset') onReset();
    },
    { signal },
  );

  // WCAG 1.4.13: Escape first dismisses an open tooltip, leaving pointer and
  // focus where they are, and closes the panel only when none is open. XL
  // mode shows the descriptions as text, not as tooltips.
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape') return;
      const tip = state.oversized
        ? null
        : root.querySelector('.aw-feat-wrap:not(.is-tip-off):is(:hover,:focus-within)');
      if (tip) tip.classList.add('is-tip-off');
      else ctx.onClose();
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

  document.body.appendChild(root);
  const trap = createFocusTrap(root);
  trap.activate();
  closeBtn.focus({ preventScroll: true });
  const drag = makeDraggable({ root, handle: header, storageKey: ctx.config.storageKey });

  function setActiveLocale(next: Locale): void {
    if (next === locale || !isLocale(next)) return;
    locale = next;
    T = t(locale);
    // Persist to state so the new locale survives page reload.
    state = { ...state, locale: next };
    saveState(ctx.config.storageKey, state);
    ctx.onStateChange(state);
    localize();
    // Badges carry translated values ("On", "High"), so re-sync them too.
    sync();
    announce(LANGUAGE_NAMES[locale]);
  }

  return {
    root,
    destroy: () => {
      // Closing the panel must silence any in-progress speech — otherwise TTS
      // keeps reading after the only UI to stop it is gone.
      ttsStop();
      clearTimeout(liveTimer);
      trap.deactivate();
      drag.destroy();
      ac.abort();
      root.remove();
    },
    update: (next, message) => {
      state = next;
      sync();
      announce(message(T));
    },
    setLocale: setActiveLocale,
  };
}
