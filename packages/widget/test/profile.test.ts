import { describe, it, expect } from 'vitest';
import { applyProfile } from '../src/features/profile.js';
import { createDefaultState } from '../src/state.js';

describe('applyProfile', () => {
  it('visionImpaired enables relevant features and raises fontSize', () => {
    const next = applyProfile(createDefaultState(), 'visionImpaired');
    expect(next.features.fontSize).toBe(true);
    expect(next.features.contrast).toBe(true);
    expect(next.features.highlightLinks).toBe(true);
    expect(next.fontSizeLevel).toBe(1.4);
    expect(next.contrastMode).toBe('high');
  });

  it('seizureSafe enables pauseAnimations and grayscale', () => {
    const next = applyProfile(createDefaultState(), 'seizureSafe');
    expect(next.features.pauseAnimations).toBe(true);
    expect(next.features.grayscale).toBe(true);
  });

  it('preserves non-feature prefs and features the preset does not touch', () => {
    // Regression: the result was rebuilt from scratch, dropping locale,
    // oversized (XL) mode and the dragged FAB position.
    const input = {
      ...createDefaultState(),
      features: { ...createDefaultState().features, grayscale: true },
      oversized: true,
      fabPosition: { x: 12, y: 34 },
      locale: 'ja',
    };
    const next = applyProfile(input, 'visionImpaired');
    expect(next.locale).toBe('ja');
    expect(next.oversized).toBe(true);
    expect(next.fabPosition).toEqual({ x: 12, y: 34 });
    expect(next.features.grayscale).toBe(true);
    expect(next.lineHeightLevel).toBe(input.lineHeightLevel);
    expect(next.features.fontSize).toBe(true);
  });

  it('profiles do not mutate input', () => {
    const input = createDefaultState();
    const snapshot = JSON.stringify(input);
    applyProfile(input, 'motor');
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
