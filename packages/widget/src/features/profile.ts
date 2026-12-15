import { PROFILES, type ProfileId, type WidgetState } from '../types/index.js';

export function applyProfile(state: WidgetState, profileId: ProfileId): WidgetState {
  const preset = PROFILES[profileId];
  // Start from the full state and change only what the preset defines, so
  // non-feature prefs (locale, oversized/XL mode, fabPosition) survive.
  return {
    ...state,
    features: { ...state.features, ...preset.features },
    fontSizeLevel: preset.fontSizeLevel ?? state.fontSizeLevel,
    lineHeightLevel: preset.lineHeightLevel ?? state.lineHeightLevel,
    letterSpacingLevel: preset.letterSpacingLevel ?? state.letterSpacingLevel,
    contrastMode: preset.contrastMode ?? state.contrastMode,
  };
}
