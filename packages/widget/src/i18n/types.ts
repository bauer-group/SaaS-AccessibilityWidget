import type { FeatureId, ProfileId, ContrastMode, Position } from '../types/index.js';
import type { Landmark } from '../features/structure-nav.js';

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
  profiles: { h: string } & Record<ProfileId, string>;
  features: { h: string } & Record<FeatureId, string>;
  /**
   * Per-feature descriptions, shown as tooltip and aria-describedby (as
   * text in XL mode). Every locale has all of them (FEAT-10): an English
   * one in another language's panel was shown without lang markup.
   */
  featureDescriptions: Record<FeatureId, string>;
  /**
   * The align text label on a right-to-left page; `features.textAlign`
   * names the left edge. The setting aligns running text to the start of
   * the page's direction, whatever the panel language (WCAG 2.4.6).
   */
  textAlignRight: string;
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
  /** Link to report a barrier (FEAT-12), shown with `config.feedbackUrl`. */
  feedbackLink: string;
  /**
   * Link to the site's easy-to-read information (FEAT-12), by the name the
   * format has in the language, e.g. "Leichte Sprache", "Facile à lire".
   */
  easyLanguageLink: string;
  /** Link to the site's sign language information (FEAT-12). */
  signLanguageLink: string;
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
   * headings or landmarks.
   */
  structureNavEmpty: string;
}
