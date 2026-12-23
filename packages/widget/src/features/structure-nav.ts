/**
 * Structure navigation (PLAT-10): the headings and landmarks of the host
 * page, for the panel's structure view. Reads the page only: it writes no
 * IDs and never touches location.hash; a jump target gets a temporary
 * tabindex that its blur removes again.
 */

export type Landmark =
  'main' | 'navigation' | 'banner' | 'contentinfo' | 'complementary' | 'region' | 'form' | 'search';

/** A heading (`level` 1–6) or a landmark (`role`), with its accessible name. */
export interface StructureEntry {
  el: HTMLElement;
  name: string;
  level?: number;
  role?: Landmark;
}

/** Implicit landmark role per element; its values are all the landmark roles. */
const IMPLICIT: Record<string, Landmark> = {
  main: 'main',
  nav: 'navigation',
  header: 'banner',
  footer: 'contentinfo',
  aside: 'complementary',
  section: 'region',
  form: 'form',
  search: 'search',
};
const LANDMARKS: readonly string[] = Object.values(IMPLICIT);

/** Sectioning content: a header or footer inside it is no page landmark. */
const SECTIONING =
  'article,aside,main,nav,section,[role=article],[role=complementary],[role=main],[role=navigation],[role=region]';

function roleOf(el: HTMLElement): string | undefined {
  const tag = el.localName;
  const role = el.getAttribute('role')?.trim().split(/\s+/)[0];
  if (role) return role;
  if (/^h[1-6]$/.test(tag)) return 'heading';
  if ((tag === 'header' || tag === 'footer') && el.parentElement?.closest(SECTIONING)) return;
  return IMPLICIT[tag];
}

/** Accessible name: aria-labelledby, aria-label, a heading's own text, title. */
function nameOf(el: HTMLElement, heading: boolean): string {
  const ids = el.getAttribute('aria-labelledby');
  const name =
    (ids ?? '')
      .split(/\s+/)
      .map((id) => (id && document.getElementById(id)?.textContent) || '')
      .join(' ')
      .trim() ||
    el.getAttribute('aria-label')?.trim() ||
    (heading && el.innerText) ||
    el.title;
  return name.replace(/\s+/g, ' ').trim();
}

/**
 * Headings and landmarks of the host page in document order. Skips hidden
 * and aria-hidden content, headings without text,
 * and regions and forms without a name (no landmarks then).
 */
export function pageStructure(): StructureEntry[] {
  const out: StructureEntry[] = [];
  const all = document.querySelectorAll<HTMLElement>(
    'h1,h2,h3,h4,h5,h6,main,nav,header,footer,aside,section,form,search,[role]',
  );
  for (const el of all) {
    // checkVisibility: no box (display:none, hidden), skipped content. The
    // widget's own headings are in its shadow root, out of this query.
    if (el.closest('[aria-hidden=true]') || el.checkVisibility?.() === false) {
      continue;
    }
    const role = roleOf(el);
    const heading = role === 'heading';
    if (!heading && !LANDMARKS.includes(role!)) continue;
    const name = nameOf(el, heading);
    if (heading) {
      // role=heading without aria-level is level 2 (WAI-ARIA).
      const level = Number(el.getAttribute('aria-level') || el.localName[1]) || 2;
      if (name) out.push({ el, name, level });
    } else if (name || (role !== 'region' && role !== 'form')) {
      out.push({ el, name, role: role as Landmark });
    }
  }
  return out;
}

/**
 * Scroll `el` into view and move focus there, without writing an ID or
 * the URL hash: an element that cannot take focus gets tabindex="-1"
 * until it loses focus again.
 */
export function jumpTo(el: HTMLElement, smooth: boolean): void {
  if (!el.hasAttribute('tabindex')) {
    el.tabIndex = -1;
    el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true });
  }
  el.focus({ preventScroll: true });
  el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
}
