import type { WidgetState } from '../types/index.js';
import { applyHostEffects } from './host-effects.js';
import { readingMaskApply } from './reading-mask.js';
import { readingGuideApply } from './reading-guide.js';

export function applyState(state: WidgetState): void {
  // Same projection the loader applies before first paint.
  applyHostEffects(state);
  const f = state.features;
  readingMaskApply(f.readingMask);
  readingGuideApply(f.readingGuide);
}
