import type { TextSizeMode, WidgetState } from '../types/index.js';
import { applyHostEffects } from '../shared/host-effects.js';
import { motionApply } from './motion.js';
import { readingMaskApply } from './reading-mask.js';
import { readingGuideApply } from './reading-guide.js';

/** Apply `state` to the page; `textSizeMode` from the resolved config. */
export function applyState(state: WidgetState, textSizeMode?: TextSizeMode): void {
  // Same projection the loader applies before first paint.
  applyHostEffects(state, textSizeMode === 'rem');
  const f = state.features;
  // After the attributes: the CSS duration reset must already apply.
  motionApply(f.pauseAnimations);
  readingMaskApply(f.readingMask);
  readingGuideApply(f.readingGuide);
}
