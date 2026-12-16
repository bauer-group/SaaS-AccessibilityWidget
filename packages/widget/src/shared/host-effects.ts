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
 * go into attributes and custom properties as they are.
 */
export function applyHostEffects(s: HostState): void {
  const html = document.documentElement;
  const f = s.features;
  const font = f.fontSize ? s.fontSizeLevel : 0;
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
  const filter = inverted ? 'invert' : (!!contrast || f.grayscale) && '1';

  // [attribute / property suffix, value or false]. The first three also set
  // the custom property of the same name.
  const effects: [string, string | false][] = [
    ['font-scale', font > 1 && String(font)],
    ['line-height', lineHeight > 0 && String(lineHeight)],
    ['letter-spacing', letterSpacing > 0 && letterSpacing + 'em'],
    ['text-spacing', on('textSpacing')],
    ['contrast', contrast],
    ['grayscale', on('grayscale')],
    ['invert', on('invertColors')],
    ['filter', filter],
    ['dyslexia', on('dyslexiaFont')],
    ['highlight-links', on('highlightLinks')],
    ['pause-animations', on('pauseAnimations')],
    ['big-cursor', on('bigCursor')],
    ['focus', on('focusOutline')],
  ];
  effects.forEach(([name, value], i) => {
    if (value) html.setAttribute('data-aw-' + name, value);
    else html.removeAttribute('data-aw-' + name);
    if (i > 2) return;
    if (value) html.style.setProperty('--aw-' + name, value);
    else html.style.removeProperty('--aw-' + name);
  });
}
