import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget, nextFrame, type Host } from './helpers.js';

const BODY = '<main><button id="start">Host button</button></main>';

/** Focus a host control, so real key presses go to the host page. */
function focusHost(host: Host): void {
  host.doc.getElementById('start')!.focus();
}

/** Dispatch a keydown in the host page as a browser would for this layout. */
function keydown(host: Host, init: KeyboardEventInit): KeyboardEvent {
  const ev = new host.win.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  host.doc.getElementById('start')!.dispatchEvent(ev);
  return ev;
}

// ARCH-05: the default moved off Ctrl+Alt+A (VoiceOver's "read all").
describe('open shortcut in a real browser', () => {
  it('Alt+Shift+K opens the panel from anywhere on the page', async () => {
    const host = await mountWidget({ body: BODY });
    expect(host.fab.getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+K');
    focusHost(host);
    await userEvent.keyboard('{Alt>}{Shift>}K{/Shift}{/Alt}');
    await expect.poll(() => host.panel(), { timeout: 10_000 }).not.toBeNull();
  });

  it('matches the physical key when the layout types another character', async () => {
    const host = await mountWidget({ body: BODY });
    // Russian layout: the K key types "Л"; macOS Option+Shift+K types "".
    const ev = keydown(host, { key: 'Л', code: 'KeyK', altKey: true, shiftKey: true });
    expect(ev.defaultPrevented).toBe(true);
    await expect.poll(() => host.panel(), { timeout: 10_000 }).not.toBeNull();
  });

  it('leaves Ctrl+Alt+A to the screen reader', async () => {
    const host = await mountWidget({ body: BODY });
    focusHost(host);
    let prevented: boolean | undefined;
    host.doc.addEventListener('keydown', (e) => (prevented = e.defaultPrevented));
    await userEvent.keyboard('{Control>}{Alt>}a{/Alt}{/Control}');
    await nextFrame(host.win);
    expect(prevented).toBe(false);
    expect(host.fab.getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps an explicit ctrl+alt+a, but never for an AltGr character', async () => {
    const host = await mountWidget({ body: BODY, config: { keyboardShortcut: 'ctrl+alt+a' } });
    // Windows reports AltGr as Ctrl+Alt: AltGr+A types "ą" on Polish keyboards.
    expect(
      keydown(host, { key: 'ą', code: 'KeyA', ctrlKey: true, altKey: true }).defaultPrevented,
    ).toBe(false);
    expect(
      keydown(host, { key: 'a', code: 'KeyA', ctrlKey: true, altKey: true }).defaultPrevented,
    ).toBe(true);
    await expect.poll(() => host.panel(), { timeout: 10_000 }).not.toBeNull();
  });
});
