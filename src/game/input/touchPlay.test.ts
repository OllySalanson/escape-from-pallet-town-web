import { afterEach, describe, expect, it } from 'vitest';
import {
  browserMenuWanted,
  isPhysicalKeyPress,
  onTouchPlayChange,
  padWanted,
  resetTouchPlay,
  touchPlay,
  watchTouchPlay,
  withholdBrowserMenu,
} from './touchPlay';

afterEach(() => resetTouchPlay());

const key = (fields: Partial<{ key: string; isTrusted: boolean; target: unknown }>) =>
  ({ key: 'b', isTrusted: true, target: null, ...fields }) as unknown as KeyboardEvent;

describe('whether the game is played by touch', () => {
  it('starts on a finger for a pointer, and follows the player from there', () => {
    const listeners = new Map<string, (event: Event) => void>();
    const host = {
      addEventListener: (type: string, listener: (event: Event) => void) => listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type),
      dispatchEvent: (event: { type: string; [field: string]: unknown }) => listeners.get(event.type)?.(event as unknown as Event),
    };
    const changes: boolean[] = [];
    onTouchPlayChange((playing) => changes.push(playing));
    const stop = watchTouchPlay(host, true);
    expect(touchPlay()).toBe(true);
    host.dispatchEvent({ type: 'keydown', key: 'ArrowUp', isTrusted: true, target: null });
    expect(touchPlay()).toBe(false);
    host.dispatchEvent({ type: 'pointerdown', pointerType: 'mouse' });
    expect(touchPlay()).toBe(false);
    host.dispatchEvent({ type: 'pointerdown', pointerType: 'touch' });
    expect(touchPlay()).toBe(true);
    expect(changes).toEqual([true, false, true]);
    stop();
  });

  it('keeps the pad on a finger-first device after a keyboard press, so the next tap of OK is taken', () => {
    // The navigation audit (25 Nov 2026): a keyboard press took the pad away,
    // and the next tap where OK had been landed on nothing.
    const listeners = new Map<string, (event: Event) => void>();
    const host = {
      addEventListener: (type: string, listener: (event: Event) => void) => listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type),
    };
    const stop = watchTouchPlay(host, true);
    listeners.get('keydown')?.({ key: 'ArrowDown', isTrusted: true, target: null } as unknown as Event);
    expect(touchPlay()).toBe(false);
    expect(padWanted(true)).toBe(true);
    // A mouse-first window has the pad only while it is played by touch.
    expect(padWanted(false)).toBe(false);
    listeners.get('pointerdown')?.({ pointerType: 'touch' } as unknown as Event);
    expect(padWanted(false)).toBe(true);
    stop();
  });

  it('starts without the pad where the pointer is a mouse', () => {
    const stop = watchTouchPlay(new EventTarget(), false);
    expect(touchPlay()).toBe(false);
    stop();
  });

  it('never counts the pad, a field, or a phone\'s own keyboard as a keyboard', () => {
    expect(isPhysicalKeyPress(key({}))).toBe(true);
    expect(isPhysicalKeyPress(key({ isTrusted: false }))).toBe(false);
    expect(isPhysicalKeyPress(key({ key: 'Unidentified' }))).toBe(false);
    expect(isPhysicalKeyPress(key({ key: 'Process' }))).toBe(false);
    // The buttons on a phone's side, and a headset's.
    expect(isPhysicalKeyPress(key({ key: 'AudioVolumeUp' }))).toBe(false);
    expect(isPhysicalKeyPress(key({ key: 'MediaPlayPause' }))).toBe(false);
    expect(isPhysicalKeyPress(key({ target: { tagName: 'INPUT' } }))).toBe(false);
    expect(isPhysicalKeyPress(key({ target: { tagName: 'textarea' } }))).toBe(false);
    expect(isPhysicalKeyPress(key({ target: { isContentEditable: true } }))).toBe(false);
    expect(isPhysicalKeyPress(key({ target: { tagName: 'BUTTON' } }))).toBe(true);
  });
});

/**
 * A long press on a menu's picture opened Android's menu for an image
 * (Download image, Share image) over the game: only the pad, the grids of
 * squares and a few drag sources cancelled it (the phone hunt, 7 Dec 2026).
 */
describe("the browser's own menu", () => {
  const picture = { tagName: 'IMG' };

  it('never answers a long press by touch or pen, on a picture or anything else', () => {
    expect(browserMenuWanted({ pointerType: 'touch', target: picture }, true)).toBe(false);
    expect(browserMenuWanted({ pointerType: 'touch', target: { tagName: 'BUTTON' } }, false)).toBe(false);
    expect(browserMenuWanted({ pointerType: 'pen', target: picture }, false)).toBe(false);
  });

  it("keeps a mouse's right-click, and the long press that pastes into a field", () => {
    expect(browserMenuWanted({ pointerType: 'mouse', target: picture }, true)).toBe(true);
    expect(browserMenuWanted({ pointerType: 'touch', target: { tagName: 'input' } }, true)).toBe(true);
    expect(browserMenuWanted({ pointerType: 'touch', target: { tagName: 'TEXTAREA' } }, true)).toBe(true);
    expect(browserMenuWanted({ pointerType: 'touch', target: { isContentEditable: true } }, true)).toBe(true);
  });

  it('reads an event that does not say what pressed it by whether the game is played by touch', () => {
    expect(browserMenuWanted({ target: picture }, true)).toBe(false);
    expect(browserMenuWanted({ target: picture }, false)).toBe(true);
    expect(browserMenuWanted({ pointerType: '', target: picture }, true)).toBe(false);
  });

  it('cancels the menu for a long press on the page, before any screen hears it, and lets go when stopped', () => {
    const listeners = new Map<string, { listener: (event: Event) => void; capture: boolean }>();
    const host = {
      addEventListener: (type: string, listener: (event: Event) => void, capture: boolean) => listeners.set(type, { listener, capture }),
      removeEventListener: (type: string) => listeners.delete(type),
    };
    const stop = withholdBrowserMenu(host);
    expect(listeners.get('contextmenu')?.capture).toBe(true);
    const press = (pointerType: string) => {
      let cancelled = false;
      listeners.get('contextmenu')?.listener({ pointerType, target: picture, preventDefault: () => (cancelled = true) } as unknown as Event);
      return cancelled;
    };
    expect(press('touch')).toBe(true);
    expect(press('mouse')).toBe(false);
    stop();
    expect(listeners.has('contextmenu')).toBe(false);
  });
});
