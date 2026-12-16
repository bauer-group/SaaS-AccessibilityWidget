import { describe, it, expect } from 'vitest';
import { applyProfile, isProfileApplied, revertProfile } from '../src/features/profile.js';
import { createDefaultState } from '../src/shared/state.js';
import type { WidgetState } from '../src/types/index.js';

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

// FEAT-04: a profile is a toggle that takes back exactly what it changed.
describe('profile toggles (applyProfile + revertProfile)', () => {
  const base = (): WidgetState => ({
    ...createDefaultState(),
    features: { ...createDefaultState().features, fontSize: true, grayscale: true },
    fontSizeLevel: 1.2,
  });

  it('remembers only the settings the activation changed, with their old values', () => {
    const next = applyProfile(base(), 'visionImpaired');
    expect(next.profileUndo?.visionImpaired).toEqual({
      contrast: false,
      highlightLinks: false,
      focusOutline: false,
      bigCursor: false,
      fontSizeLevel: 1.2,
      contrastMode: 'off',
    });
  });

  it('revert restores exactly the previous settings, levels included', () => {
    const before = base();
    const reverted = revertProfile(applyProfile(before, 'visionImpaired'), 'visionImpaired');
    expect(reverted.features).toEqual(before.features);
    expect(reverted.fontSizeLevel).toBe(1.2);
    expect(reverted.contrastMode).toBe('off');
    expect(reverted.profileUndo?.visionImpaired).toBeUndefined();
  });

  it('leaves changes made after the activation alone', () => {
    const applied = applyProfile(base(), 'motor');
    const later = { ...applied, features: { ...applied.features, readingGuide: true } };
    const reverted = revertProfile(later, 'motor');
    expect(reverted.features.readingGuide).toBe(true);
    expect(reverted.features.bigCursor).toBe(false);
  });

  it('applying an applied profile changes nothing and keeps the record', () => {
    const once = applyProfile(base(), 'motor');
    const twice = applyProfile(once, 'motor');
    expect(twice).toEqual(once);
    expect(twice).not.toBe(once);
  });

  it('a press after one of its settings changed keeps the first record', () => {
    // Regression: the second press replaced the record with the one setting
    // it changed, so the next press took back only that setting and left
    // contrast, link highlighting, focus outline and big cursor on.
    const start = createDefaultState();
    const applied = applyProfile(start, 'visionImpaired');
    const stepped = { ...applied, fontSizeLevel: 1.2 };
    expect(isProfileApplied(stepped, 'visionImpaired')).toBe(false);
    const again = applyProfile(stepped, 'visionImpaired');
    expect(isProfileApplied(again, 'visionImpaired')).toBe(true);
    const off = revertProfile(again, 'visionImpaired');
    expect(off.features).toEqual(start.features);
    expect(off.contrastMode).toBe('off');
    // The level it replaced on the second press: the visitor's own choice.
    expect(off.fontSizeLevel).toBe(1.2);
    expect(isProfileApplied(off, 'visionImpaired')).toBe(false);
  });

  it('keeps the settings another applied profile also uses', () => {
    const both = applyProfile(applyProfile(createDefaultState(), 'visionImpaired'), 'motor');
    const reverted = revertProfile(both, 'visionImpaired');
    expect(isProfileApplied(reverted, 'motor')).toBe(true);
    expect(isProfileApplied(reverted, 'visionImpaired')).toBe(false);
    expect(reverted.features.bigCursor).toBe(true);
    expect(reverted.features.highlightLinks).toBe(false);
    expect(reverted.fontSizeLevel).toBe(1);
  });

  it('without a record (settings chosen one by one) reverts to the defaults', () => {
    const manual = {
      ...createDefaultState(),
      features: { ...createDefaultState().features, pauseAnimations: true, grayscale: true },
    };
    expect(isProfileApplied(manual, 'seizureSafe')).toBe(true);
    const reverted = revertProfile(manual, 'seizureSafe');
    expect(reverted.features.pauseAnimations).toBe(false);
    expect(reverted.features.grayscale).toBe(false);
  });

  it('skips features the host disabled, and their levels', () => {
    const disabled = new Set(['fontSize'] as const);
    const next = applyProfile(createDefaultState(), 'visionImpaired', disabled);
    expect(next.features.fontSize).toBe(false);
    expect(next.fontSizeLevel).toBe(1);
    expect(next.features.contrast).toBe(true);
    expect(isProfileApplied(next, 'visionImpaired', disabled)).toBe(true);
    expect(isProfileApplied(next, 'visionImpaired')).toBe(false);
  });

  it('a profile whose features the host all disabled is never applied', () => {
    // Regression: every() of no settings is true, so its button showed as
    // pressed for every visitor and a press only announced "Off".
    const disabled = new Set(['pauseAnimations', 'grayscale'] as const);
    expect(isProfileApplied(createDefaultState(), 'seizureSafe', disabled)).toBe(false);
  });

  it('never mutates its input', () => {
    const input = applyProfile(base(), 'cognitive');
    const snapshot = JSON.stringify(input);
    revertProfile(input, 'cognitive');
    applyProfile(input, 'adhd');
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
