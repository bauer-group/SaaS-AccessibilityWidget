import { describe, it, expect, beforeEach, vi } from 'vitest';
import { jumpTo, pageStructure } from '../src/features/structure-nav.js';

/** Entries as compact strings: "h2 Name" or "navigation Name". */
function outline(): string[] {
  return pageStructure().map((e) => `${e.role ?? `h${e.level}`} ${e.name}`.trim());
}

describe('pageStructure', () => {
  beforeEach(() => document.body.replaceChildren());

  it('lists headings h1–h6 and landmarks in document order', () => {
    document.body.innerHTML =
      '<header>Logo</header><nav aria-label="Main menu"><a href="/">Home</a></nav>' +
      '<main><h1>Title</h1><h4>Deep</h4><h6>Deepest</h6>' +
      '<aside><h2>Related</h2></aside></main>' +
      '<search><input></search><footer>© 2026</footer>';
    expect(outline()).toEqual([
      'banner',
      'navigation Main menu',
      'main',
      'h1 Title',
      'h4 Deep',
      'h6 Deepest',
      'complementary',
      'h2 Related',
      'search',
      'contentinfo',
    ]);
  });

  it('honours explicit roles and aria-level', () => {
    document.body.innerHTML =
      '<div role="banner">B</div><div role="navigation">N</div><div role="main">' +
      '<div role="heading" aria-level="3">Role heading</div><div role="heading">Default level</div>' +
      '<h2 role="presentation">Not a heading</h2><nav role="tablist">Not a landmark</nav>' +
      '<form role="search"><input></form></div><div role="contentinfo">F</div>';
    expect(outline()).toEqual([
      'banner',
      'navigation',
      'main',
      'h3 Role heading',
      'h2 Default level',
      'search',
      'contentinfo',
    ]);
  });

  it('header and footer inside sectioning content are no landmarks', () => {
    document.body.innerHTML =
      '<article><header>Article header</header><footer>Article footer</footer></article>' +
      '<main><header>Main header</header></main><section aria-label="S"><footer>x</footer></section>';
    expect(outline()).toEqual(['main', 'region S']);
  });

  it('lists regions and forms only with a name', () => {
    document.body.innerHTML =
      '<section>No name</section><section aria-label="Named">x</section>' +
      '<span id="lbl">Contact</span><form aria-labelledby="lbl"><input></form><form><input></form>' +
      '<div role="region" title="Titled">x</div><div role="form">x</div>';
    expect(outline()).toEqual(['region Named', 'form Contact', 'region Titled']);
  });

  it('names: aria-labelledby (several ids), aria-label, text, title', () => {
    document.body.innerHTML =
      '<span id="a">First</span><span id="b">Second</span>' +
      '<nav aria-labelledby="a b missing" aria-label="ignored">x</nav>' +
      '<nav aria-labelledby="missing" aria-label="Fallback label">x</nav>' +
      '<h2 aria-label="Label wins">Text</h2><h3>  Spaced\n   text  </h3><nav title="By title">x</nav>';
    expect(outline()).toEqual([
      'navigation First Second',
      'navigation Fallback label',
      'h2 Label wins',
      'h3 Spaced text',
      'navigation By title',
    ]);
  });

  it('skips the widget, aria-hidden content, empty headings and invisible elements', () => {
    document.body.innerHTML =
      '<h1>Page</h1><h2></h2><div aria-hidden="true"><h2>Hidden</h2><nav>x</nav></div>' +
      '<h2 id="gone">Gone</h2>';
    // The widget's own headings, in its shadow root (PLAT-04).
    const ui = document.body
      .appendChild(document.createElement('div'))
      .attachShadow({ mode: 'open' });
    ui.innerHTML = '<div role="dialog"><h2>Accessibility</h2><h3>Profiles</h3></div>';
    const gone = document.getElementById('gone')!;
    Object.defineProperty(gone, 'checkVisibility', { value: () => false });
    expect(outline()).toEqual(['h1 Page']);
  });

  it('reads the page only: no ids and no attributes are written', () => {
    document.body.innerHTML = '<main><h1>Title</h1><nav>x</nav></main>';
    const before = document.body.innerHTML;
    pageStructure();
    expect(document.body.innerHTML).toBe(before);
  });
});

describe('jumpTo', () => {
  beforeEach(() => {
    document.body.innerHTML = '<h2 id="h">Target</h2><button id="other">Other</button>';
  });

  function target(): HTMLElement {
    const el = document.getElementById('h')!;
    el.scrollIntoView = vi.fn();
    return el;
  }

  it('focuses via a temporary tabindex and scrolls it into view', () => {
    const el = target();
    const hash = location.hash;
    jumpTo(el, true);
    expect(document.activeElement).toBe(el);
    expect(el.getAttribute('tabindex')).toBe('-1');
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(location.hash).toBe(hash);
    // Leaving it removes the tabindex again.
    document.getElementById('other')!.focus();
    expect(el.hasAttribute('tabindex')).toBe(false);
  });

  it('scrolls without animation when asked to', () => {
    const el = target();
    jumpTo(el, false);
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('keeps a tabindex the page set itself', () => {
    const el = target();
    el.tabIndex = 0;
    jumpTo(el, false);
    expect(document.activeElement).toBe(el);
    document.getElementById('other')!.focus();
    expect(el.getAttribute('tabindex')).toBe('0');
  });
});
