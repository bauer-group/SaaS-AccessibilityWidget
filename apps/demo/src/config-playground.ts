/**
 * Interactive configuration playground (configuration.html).
 *
 * Every `AccessibilityWidgetConfig` field is exposed as a real control. The
 * page reads all `[data-cfg]` inputs, builds a config object, and:
 *
 *   1. renders a live, copyable `window.AccessibilityWidgetConfig = {…}` snippet
 *      (always the single source of truth — this is the "documentation"),
 *   2. previews panel-affecting options instantly via `open({ config })`,
 *   3. applies the WIDGET locale instantly via the runtime `setLocale()` API
 *      ("auto" can only apply with a reload, see forgetPinnedLocale()),
 *   4. applies *everything* reliably via "Apply & reload" — what the visitor
 *      changed is stashed in sessionStorage and the inline head bootstrap
 *      merges it back over the base config before the loader boots.
 *
 * The form starts from the config the page runs with (the base config with
 * the stash merged in, and the widget language in force), so it never shows
 * defaults the widget does not use. The snippet, though, lists only what the
 * visitor set (changed here or applied before), so the demo's own settings
 * (debug, statementUrl, draggableFab …) never end up in a copied config.
 *
 * Most fields (assets, colour, position, offset, z-index, storageKey,
 * initial/disabled features, keyboard shortcut, debug …) only take effect at
 * load time, so they carry a "reload" badge; `locale` is the only true-live
 * field and carries a "live" badge. The reload path makes all of them
 * genuinely interactive without over-promising per-option live hacks.
 */

export const DEMO_CONFIG_KEY = 'aw-demo-config';
/** The widget language picked on the playground; every page's head bootstrap configures it. */
export const DEMO_LOCALE_KEY = 'aw-demo-locale';

/** The stashed config override, `{}` when there is none. */
function readStash(): Record<string, unknown> {
  try {
    const value = JSON.parse(sessionStorage.getItem(DEMO_CONFIG_KEY) ?? 'null') as unknown;
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const DEFAULT_STORAGE_KEY = 'accessibility-widget';

/** The widget's storage key, resolved as the widget does (storageKeyOf, shared/config.ts). */
function widgetStorageKey(): string {
  const key = window.AccessibilityWidgetConfig?.storageKey;
  return (key === undefined ? '' : String(key).trim()) || DEFAULT_STORAGE_KEY;
}

/** The widget state stored under `key`, `null` when there is none. */
function readWidgetState(key = widgetStorageKey()): Record<string, unknown> | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * The language setLocale() stored in the widget state (picked in the panel or
 * through the API), which wins over `config.locale`; `null` when there is
 * none. Callers then fall back to `window.AccessibilityWidgetConfig.locale`,
 * which already holds the playground's pick or a stashed locale.
 */
export function pinnedLocale(): string | null {
  const stored = readWidgetState()?.locale;
  return typeof stored === 'string' ? stored : null;
}

/**
 * Let the next page load detect the widget language again. 2.x has no public
 * API to go back to auto-detection: setLocale('auto') is rejected, and the
 * language setLocale() stored in the widget state wins over `config.locale`.
 * So this drops that stored language (under the running storage key and the
 * default one, which applies again once a stashed `storageKey` is gone), the
 * playground's pick and a stashed `locale`; the caller reloads.
 */
export function forgetPinnedLocale(): void {
  try {
    localStorage.removeItem(DEMO_LOCALE_KEY);
    for (const key of new Set([widgetStorageKey(), DEFAULT_STORAGE_KEY])) {
      const state = readWidgetState(key);
      if (state && 'locale' in state) {
        delete state.locale;
        localStorage.setItem(key, JSON.stringify(state));
      }
    }
    const stash = readStash();
    if ('locale' in stash) {
      delete stash.locale;
      sessionStorage.setItem(DEMO_CONFIG_KEY, JSON.stringify(stash));
    }
  } catch {
    /* disabled storage — nothing is pinned then either */
  }
}

/**
 * The 19 feature ids — kept in sync with `FEATURE_IDS` in
 * `packages/widget/src/types/widget.ts` (same convention as the LOCALES map in
 * main.ts: the widget bundle ships no value export, so the demo mirrors it).
 */
const FEATURE_IDS = [
  'fontSize',
  'lineHeight',
  'letterSpacing',
  'textSpacing',
  'textAlign',
  'contrast',
  'grayscale',
  'saturation',
  'invertColors',
  'dyslexiaFont',
  'highlightLinks',
  'pauseAnimations',
  'hideImages',
  'bigCursor',
  'focusOutline',
  'readingMask',
  'readingGuide',
  'tts',
  'structureNav',
] as const;

/** Fill each `data-cfg-type="features"` fieldset with one checkbox per feature id. */
function populateFeatureFieldsets(root: ParentNode): void {
  for (const set of root.querySelectorAll<HTMLElement>('[data-cfg-type="features"]')) {
    if (set.childElementCount > 0) continue; // idempotent
    const name = set.getAttribute('data-cfg') ?? 'features';
    for (const id of FEATURE_IDS) {
      const label = document.createElement('label');
      label.className = 'cfg-feature';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.value = id;
      box.name = `${name}[]`;
      const span = document.createElement('span');
      span.textContent = id;
      label.append(box, span);
      set.appendChild(label);
    }
  }
}

type CfgType = 'string' | 'number' | 'boolean' | 'color' | 'select' | 'features';

interface CfgValue {
  key: string;
  type: CfgType;
  /** Dotted path for nested fields, e.g. `offset.x`. */
  path: string[];
  value: unknown;
  isDefault: boolean;
}

/** Read one `[data-cfg]` control into a typed value + whether it equals its default. */
function readControl(el: HTMLElement): CfgValue | null {
  const key = el.getAttribute('data-cfg');
  const type = el.getAttribute('data-cfg-type') as CfgType | null;
  if (!key || !type) return null;
  const path = key.split('.');

  if (type === 'features') {
    // A fieldset of feature checkboxes → { featureId: true, … } (only checked),
    // or with data-cfg-shape="list" the checked ids (disabledFeatures).
    const ids = Array.from(
      el.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:checked'),
      (box) => box.value,
    );
    const value =
      el.getAttribute('data-cfg-shape') === 'list'
        ? ids
        : Object.fromEntries(ids.map((id) => [id, true]));
    return { key, type, path, value, isDefault: ids.length === 0 };
  }

  if (type === 'boolean') {
    const box = el as HTMLInputElement;
    const def = box.getAttribute('data-cfg-default') === 'true';
    return { key, type, path, value: box.checked, isDefault: box.checked === def };
  }

  const input = el as HTMLInputElement | HTMLSelectElement;
  const raw = input.value.trim();
  const def = (input.getAttribute('data-cfg-default') ?? '').trim();

  if (type === 'number') {
    if (raw === '') return { key, type, path, value: undefined, isDefault: true };
    const num = Number(raw);
    return {
      key,
      type,
      path,
      value: Number.isFinite(num) ? num : undefined,
      isDefault: raw === def,
    };
  }

  // string | color | select; a cleared field with data-cfg-empty="false" is
  // `false` (keyboardShortcut: false disables the shortcut).
  const empty = input.getAttribute('data-cfg-empty') === 'false' ? false : undefined;
  return { key, type, path, value: raw === '' ? empty : raw, isDefault: raw === def };
}

function setDeep(target: Record<string, unknown>, path: string[], value: unknown): void {
  let node = target;
  for (let i = 0; i < path.length - 1; i++) {
    const part = path[i]!;
    if (typeof node[part] !== 'object' || node[part] === null) node[part] = {};
    node = node[part] as Record<string, unknown>;
  }
  node[path[path.length - 1]!] = value;
}

function deleteDeep(target: Record<string, unknown>, path: string[]): void {
  const parent = path.length > 1 ? getDeep(target, path.slice(0, -1)) : target;
  if (parent && typeof parent === 'object') {
    delete (parent as Record<string, unknown>)[path[path.length - 1]!];
  }
}

function getDeep(obj: Record<string, unknown>, path: string[]): unknown {
  let node: unknown = obj;
  for (const part of path) {
    if (node && typeof node === 'object' && part in (node as object)) {
      node = (node as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return node;
}

/**
 * Reflect a config into the form controls. Called on load with the config the
 * page runs with, so the form shows what the widget actually booted with —
 * otherwise the fresh HTML loads at the widget's defaults.
 */
function applyConfigToForm(root: ParentNode, cfg: Record<string, unknown>): void {
  for (const el of root.querySelectorAll<HTMLElement>('[data-cfg]')) {
    const key = el.getAttribute('data-cfg');
    const type = el.getAttribute('data-cfg-type');
    if (!key || !type) continue;
    const value = getDeep(cfg, key.split('.'));
    if (value === undefined) continue;
    if (type === 'features') {
      for (const box of el.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')) {
        box.checked = Array.isArray(value)
          ? value.includes(box.value)
          : Boolean((value as Record<string, unknown>)[box.value]);
      }
    } else if (type === 'boolean') {
      (el as HTMLInputElement).checked = Boolean(value);
    } else {
      (el as HTMLInputElement | HTMLSelectElement).value = value === false ? '' : String(value);
    }
  }
}

/** Build the *full* config (every set field) — used for apply + panel preview. */
function collectConfig(root: ParentNode): Record<string, unknown> {
  const cfg: Record<string, unknown> = {};
  for (const el of root.querySelectorAll<HTMLElement>('[data-cfg]')) {
    const read = readControl(el);
    if (!read || read.value === undefined) continue;
    if (read.type === 'features' && read.isDefault) continue;
    setDeep(cfg, read.path, read.value);
  }
  return cfg;
}

/** Each control's value as JSON, to tell later what the visitor changed. */
function snapshot(root: ParentNode): Map<HTMLElement, string | undefined> {
  const values = new Map<HTMLElement, string | undefined>();
  for (const el of root.querySelectorAll<HTMLElement>('[data-cfg]')) {
    values.set(el, JSON.stringify(readControl(el)?.value));
  }
  return values;
}

/**
 * The stash for "Apply & reload": the current one with only the controls the
 * visitor changed since `initial` written over it. A cleared control (or an
 * emptied feature set) drops its key, so the base config applies again.
 */
function changedStash(
  root: ParentNode,
  initial: Map<HTMLElement, string | undefined>,
): Record<string, unknown> {
  const stash = readStash();
  for (const el of root.querySelectorAll<HTMLElement>('[data-cfg]')) {
    const read = readControl(el);
    if (!read || JSON.stringify(read.value) === initial.get(el)) continue;
    if (read.value === undefined || (read.type === 'features' && read.isDefault)) {
      deleteDeep(stash, read.path);
    } else {
      setDeep(stash, read.path, read.value);
    }
  }
  return stash;
}

/**
 * Build the *minimal* config for the snippet: the controls the visitor set —
 * changed since `initial` or kept in the `stashed` override — minus widget
 * defaults. The demo's base config is not the visitor's, so it stays out.
 */
function collectChanged(
  root: ParentNode,
  initial: Map<HTMLElement, string | undefined>,
  stashed: Record<string, unknown>,
): Record<string, unknown> {
  const cfg: Record<string, unknown> = {};
  for (const el of root.querySelectorAll<HTMLElement>('[data-cfg]')) {
    const read = readControl(el);
    if (!read || read.isDefault || read.value === undefined) continue;
    const isSet =
      JSON.stringify(read.value) !== initial.get(el) || getDeep(stashed, read.path) !== undefined;
    if (isSet) setDeep(cfg, read.path, read.value);
  }
  return cfg;
}

/** Pretty-print a config object as a JS assignment for copy/paste. */
function renderSnippet(cfg: Record<string, unknown>, emptyHint: string): string {
  if (Object.keys(cfg).length === 0) {
    return `// ${emptyHint}\nwindow.AccessibilityWidgetConfig = {};`;
  }
  const body = JSON.stringify(cfg, null, 2)
    // JSON → JS object literal: unquote simple keys for a more idiomatic snippet.
    .replace(/^(\s*)"([A-Za-z_$][\w$]*)":/gm, '$1$2:');
  return `window.AccessibilityWidgetConfig = ${body};`;
}

export function wireConfigPlayground(t: (k: string) => string): void {
  const form = document.getElementById('cfg-form');
  const snippetEl = document.getElementById('cfg-snippet');
  if (!form || !snippetEl) return; // not on this page

  populateFeatureFieldsets(form);

  // Show the config the page runs with (set by the head bootstrap: the base
  // config with the stash merged in), and remember it: "Apply & reload"
  // stashes only what the visitor changes from here. The language comes from
  // pinnedLocale() as on the playground: one picked in the panel or through
  // setLocale() wins over config.locale, and only then is "auto" a change.
  // The form has autocomplete="off": a browser that restores form values on
  // reload or back/forward would otherwise put values the widget does not run
  // with into the form before this snapshot.
  const running = window.AccessibilityWidgetConfig;
  const localeSelect = form.querySelector<HTMLSelectElement>('[data-cfg="locale"]');
  applyConfigToForm(form, { ...running, locale: pinnedLocale() ?? running?.locale });
  const initial = snapshot(form);
  const stashed = readStash();

  const applyAndReload = (): void => {
    try {
      sessionStorage.setItem(DEMO_CONFIG_KEY, JSON.stringify(changedStash(form, initial)));
    } catch {
      /* private mode — preview still works, reload simply won't persist */
    }
    location.reload();
  };

  const refresh = (): void => {
    snippetEl.textContent = renderSnippet(
      collectChanged(form, initial, stashed),
      t('config.snippetEmpty'),
    );
  };

  // Live snippet on any change.
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);

  // Instant WIDGET-locale swap (the one genuinely-live field). "auto" has no
  // runtime switch in 2.x, so it forgets the pinned language and applies.
  // "auto" is the base config's own value once nothing pins a language, so
  // it stays out of the stash: a stashed "auto" would override the
  // playground's later pick on every page.
  localeSelect?.addEventListener('change', () => {
    const v = localeSelect.value;
    if (v === 'auto') {
      forgetPinnedLocale();
      initial.set(localeSelect, JSON.stringify(v));
      applyAndReload();
    } else if (v) {
      void window.AccessibilityWidget?.setLocale(v);
    }
  });

  // A language picked in the panel is in force now, and after reset(), which
  // forgets it, the config's again: show it and take it as the starting
  // point, as a reload would, so the snippet stays right and picking "auto"
  // is a change again. The form's own setLocale() arrives here with the
  // select already showing its language.
  const followLocale = (locale: string | undefined): void => {
    if (!localeSelect || !locale || locale === localeSelect.value) return;
    if (!Array.from(localeSelect.options).some((opt) => opt.value === locale)) return;
    localeSelect.value = locale;
    initial.set(localeSelect, JSON.stringify(locale));
    refresh();
  };
  document.addEventListener('accessibility-widget:localeChanged', (e) =>
    followLocale(e.detail.locale),
  );
  document.addEventListener('accessibility-widget:reset', () => followLocale(running?.locale));

  // Preview panel-affecting options instantly without a reload.
  document.getElementById('cfg-preview')?.addEventListener('click', () => {
    void window.AccessibilityWidget?.open({ config: collectConfig(form) });
  });

  // Apply the changes: stash → reload (head bootstrap merges it before boot).
  document.getElementById('cfg-apply')?.addEventListener('click', applyAndReload);

  // Reset: clear the stash and any pinned widget language, then reload to the
  // demo's base config with the language auto-detected again.
  document.getElementById('cfg-reset')?.addEventListener('click', () => {
    forgetPinnedLocale();
    try {
      sessionStorage.removeItem(DEMO_CONFIG_KEY);
    } catch {
      /* ignore */
    }
    location.reload();
  });

  refresh();
}
