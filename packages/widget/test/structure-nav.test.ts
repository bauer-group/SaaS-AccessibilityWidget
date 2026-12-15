import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { structureNavToggle } from '../src/features/structure-nav.js';

const LABEL = 'Structure navigation';
const EMPTY = 'No headings found on this page.';

describe('structureNavToggle', () => {
  beforeEach(() => document.body.replaceChildren());
  afterEach(() => vi.useRealTimers());

  it('builds a heading list and reports open', () => {
    document.body.innerHTML = '<h1>One</h1><h2>Two</h2><p>x</p><h3>Three</h3>';
    const opened = structureNavToggle(LABEL, EMPTY);
    expect(opened).toBe(true);
    const links = document.querySelectorAll('#aw-struct-nav ul a');
    expect(links.length).toBe(3);
    expect((links[0] as HTMLAnchorElement).getAttribute('href')).toBe('#aw-h-0');
    expect(document.querySelector('.aw-struct-nav__empty')).toBeNull();
  });

  it('a second call closes the overlay and reports closed', () => {
    document.body.innerHTML = '<h1>One</h1>';
    expect(structureNavToggle(LABEL, EMPTY)).toBe(true);
    expect(structureNavToggle(LABEL, EMPTY)).toBe(false);
    expect(document.getElementById('aw-struct-nav')).toBeNull();
  });

  it('renders the empty-state message instead of an empty list when no headings exist', () => {
    const opened = structureNavToggle(LABEL, EMPTY);
    expect(opened).toBe(true);
    expect(document.querySelector('#aw-struct-nav ul')).toBeNull();
    const empty = document.querySelector('.aw-struct-nav__empty');
    expect(empty?.textContent).toBe(EMPTY);
    // The close control is still present so the user is never trapped.
    expect(document.querySelector('.aw-struct-nav__close')).not.toBeNull();
  });

  it('keeps existing heading ids and focuses the first link', () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<h2 id="intro">Intro</h2><h3>Details</h3>';
    structureNavToggle(LABEL, EMPTY);
    const links = document.querySelectorAll<HTMLAnchorElement>('#aw-struct-nav ul a');
    expect(links[0]?.getAttribute('href')).toBe('#intro');
    expect(links[1]?.closest('li')?.dataset.level).toBe('3');
    vi.advanceTimersByTime(10);
    expect(document.activeElement).toBe(links[0]);
  });

  it('closes shortly after a heading link is followed', () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<h1>One</h1>';
    structureNavToggle(LABEL, EMPTY);
    document.querySelector<HTMLAnchorElement>('#aw-struct-nav a')!.click();
    expect(document.getElementById('aw-struct-nav')).not.toBeNull();
    vi.advanceTimersByTime(150);
    expect(document.getElementById('aw-struct-nav')).toBeNull();
  });

  it('the close button removes the overlay', () => {
    structureNavToggle(LABEL, EMPTY);
    document.querySelector<HTMLButtonElement>('.aw-struct-nav__close')!.click();
    expect(document.getElementById('aw-struct-nav')).toBeNull();
  });
});
