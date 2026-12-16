import type { FeatureId, ProfileId, ContrastMode, Position } from '../types/index.js';
import type { Landmark } from '../features/structure-nav.js';

/** Profiles the panel offers: all but the deprecated `blind` (FEAT-04). */
export type PanelProfileId = Exclude<ProfileId, 'blind'>;

export interface Translation {
  title: string;
  close: string;
  reset: string;
  resetDone: string;
  /**
   * Announced while a locale pack loads (ARCH-09), in the language the panel
   * shows until it has: the one before, or English.
   */
  loading: string;
  profiles: { h: string } & Record<PanelProfileId, string>;
  features: { h: string } & Record<FeatureId, string>;
  /**
   * Optional per-feature descriptions shown as tooltip / aria-describedby.
   * Not all locales must fully translate these; consumers fall back to
   * English when a key is missing. Keeping this decoupled from `features`
   * avoids forcing 17×29 brand-new translations on every locale.
   */
  featureDescriptions?: Partial<Record<FeatureId, string>>;
  values: { off: string; on: string };
  contrastLabels: Record<ContrastMode, string>;
  aria: {
    dialog: string;
    /** Stepper buttons of the multi-level features (A11Y-04). */
    decrease: string;
    increase: string;
    dragHandle: string;
    oversized: string;
    language: string;
  };
  /**
   * Position control (A11Y-11), a single-pointer alternative to dragging:
   * one label per FAB corner and the reset button. Its heading is
   * `aria.dragHandle`.
   */
  position: { reset: string } & Record<Position, string>;
  /**
   * Connector phrase for the "Powered by BAUER GROUP Accessibility-Widget"
   * footer line. Localised per language; the brand name is never translated.
   * The panel concatenates this with the untranslated brand + link, e.g.
   * `"Bereitgestellt von BAUER GROUP Accessibility-Widget"`.
   */
  poweredBy: string;
  statementLink: string;
  /**
   * Read-aloud controls, shown while reading (PLAT-09): the pause toggle
   * and the name of the speed radiogroup (0.75× … 1.5×).
   */
  speech: { pause: string; speed: string };
  /** Back from the structure navigation view to the settings (PLAT-10). */
  back: string;
  /** Landmark types listed by the structure navigation view (PLAT-10). */
  landmarks: Record<Landmark, string>;
  /**
   * Shown in the structure navigation view when the page exposes no
   * headings or landmarks. Optional like {@link featureDescriptions}:
   * locales that omit it fall back to the English string.
   */
  structureNavEmpty?: string;
}
