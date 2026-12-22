import type { FeatureId } from '../types/index.js';
import type { HostState } from './state.js';

/**
 * Project a state onto `<html>`: one `data-aw-*` attribute per ACTIVE effect,
 * plus the `--aw-*` custom property the critical CSS reads for the
 * value-carrying ones. Inactive effects remove both, so with everything off
 * the host page carries no widget attribute and no widget rule matches.
 *
 * The single source of truth for the prepaint script and the loader (the
 * persisted state when they run) and the core (every state change): all
 * three bundles import it. `s` must be valid (shared/state.ts): its values
 * go into attributes and custom properties as they are. `rem`: the host's
 * textSizeMode is 'rem'.
 */
export function applyHostEffects(s: HostState, rem?: boolean): void {
  const html = document.documentElement;
  const style = html.style;
  const f = s.features;
  const font = f.fontSize ? s.fontSizeLevel : 0;
  // textSizeMode 'rem' (PLAT-02): the root font size scales, from the
  // page's own, read before the scale applies to it (the loader has it
  // read again once the page is parsed, after the page's stylesheets).
  const remMode = !!rem && font > 1 && 'rem';
  if (!remMode) style.removeProperty('--aw-root-fs');
  else if (!style.getPropertyValue('--aw-root-fs')) {
    style.setProperty('--aw-root-fs', getComputedStyle(html).fontSize);
  }
  // The textSpacing preset guarantees the WCAG 1.4.12 values (line height
  // 1.5, letter 0.12 em; word and paragraph spacing in CSS); a larger
  // individual level wins.
  const ts = f.textSpacing;
  const lineHeight = Math.max(f.lineHeight ? s.lineHeightLevel : 0, ts ? 1.5 : 0);
  const letterSpacing = Math.max(f.letterSpacing ? s.letterSpacingLevel : 0, ts ? 0.12 : 0);
  const mode = s.contrastMode;
  const contrast = f.contrast && mode !== 'off' && mode;
  const on = (id: FeatureId): string | false => f[id] && '1';
  // Colour features share ONE filter chain (critical CSS); "invert" marks a
  // chain that inverts, so media gets re-inverted only then.
  const inverted = f.invertColors || contrast === 'dark' || contrast === 'invert';
  // Saturation (FEAT-14): a step of the same chain, lower or higher.
  const sat = s.saturationLevel;
  const saturation = f.saturation && sat !== 1 && (sat < 1 ? 'low' : 'high');
  const filter = inverted ? 'invert' : (!!contrast || f.grayscale || !!saturation) && '1';

  // [attribute / property suffix, value or false]. The first three also set
  // the custom property of the same name.
  const effects: [string, string | false][] = [
    ['font-scale', font > 1 && String(font)],
    ['line-height', lineHeight > 0 && String(lineHeight)],
    ['letter-spacing', letterSpacing > 0 && letterSpacing + 'em'],
    ['font-mode', remMode],
    ['text-spacing', on('textSpacing')],
    ['text-align', on('textAlign')],
    ['contrast', contrast],
    ['grayscale', on('grayscale')],
    ['saturation', saturation],
    ['invert', on('invertColors')],
    ['filter', filter],
    ['dyslexia', on('dyslexiaFont')],
    ['highlight-links', on('highlightLinks')],
    ['pause-animations', on('pauseAnimations')],
    ['hide-images', on('hideImages')],
    ['big-cursor', on('bigCursor')],
    ['focus', on('focusOutline')],
  ];
  effects.forEach(([name, value], i) => {
    if (value) html.setAttribute('data-aw-' + name, value);
    else html.removeAttribute('data-aw-' + name);
    if (i > 2) return;
    if (value) style.setProperty('--aw-' + name, value);
    else style.removeProperty('--aw-' + name);
  });
}
