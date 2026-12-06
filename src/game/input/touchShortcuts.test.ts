import { describe, expect, it } from 'vitest';
import { hasTouchShortcuts, letterShortcut, sameShortcuts, shortcutsInHint, spaceInHint, withMoment } from './touchShortcuts';

describe('the screen\'s own keys on the touch pad', () => {
  it('reads every letter and digit key a hint line names, with its words', () => {
    expect(shortcutsInHint('[H] DECORATE')).toEqual([{ code: 'KeyH', label: 'DECORATE' }]);
    expect(shortcutsInHint('[R] TURN   [X] PUT AWAY')).toEqual([
      { code: 'KeyR', label: 'TURN' },
      { code: 'KeyX', label: 'PUT AWAY' },
    ]);
    expect(shortcutsInHint('[1] OVER HERE!\n[2] HELP!')).toEqual([
      { code: 'Digit1', label: 'OVER HERE!' },
      { code: 'Digit2', label: 'HELP!' },
    ]);
  });

  it('leaves the keys that are the pad\'s own buttons to the pad', () => {
    expect(shortcutsInHint('[SPACE] FISH')).toEqual([]);
    expect(shortcutsInHint('[ARROWS] WALK   [ESC] SKIP')).toEqual([]);
    expect(shortcutsInHint('[DOWN] OUT')).toEqual([]);
    expect(shortcutsInHint('')).toEqual([]);
  });

  it('keeps a standing key in its place, dead, when the moment takes its letter, and adds the moment\'s after', () => {
    const standing = [letterShortcut('L', 'LOOK'), letterShortcut('X', 'DEX')];
    expect(withMoment(standing, [letterShortcut('L', 'LEAD'), letterShortcut('H', 'DECORATE')])).toEqual([
      { code: 'KeyL', label: 'LOOK', inert: true },
      { code: 'KeyX', label: 'DEX' },
      { code: 'KeyL', label: 'LEAD', extra: true },
      { code: 'KeyH', label: 'DECORATE', extra: true },
    ]);
    // The same key named the same way is one key, where it stands.
    expect(withMoment(standing, [letterShortcut('L', 'LOOK')])).toEqual(standing);
  });

  it('knows a scene that offers keys and two lists that draw the same', () => {
    expect(hasTouchShortcuts({ touchShortcuts: () => [] })).toBe(true);
    expect(hasTouchShortcuts({})).toBe(false);
    expect(hasTouchShortcuts(null)).toBe(false);
    expect(sameShortcuts([letterShortcut('B', 'PACK')], [letterShortcut('B', 'PACK')])).toBe(true);
    expect(sameShortcuts([letterShortcut('B', 'PACK')], [letterShortcut('B', 'THINGS')])).toBe(false);
    // A key that starts to ring, or stops shaking, is drawn again.
    expect(sameShortcuts([letterShortcut('O', 'OAK')], [{ ...letterShortcut('O', 'OAK'), ringing: 'ring' }])).toBe(false);
    expect(sameShortcuts([{ ...letterShortcut('O', 'OAK'), ringing: 'lit' }], [{ ...letterShortcut('O', 'OAK'), ringing: 'ring' }])).toBe(false);
    expect(sameShortcuts([{ ...letterShortcut('O', 'OAK'), ringing: 'lit' }], [{ ...letterShortcut('O', 'OAK'), ringing: 'lit' }])).toBe(true);
  });
});

describe('what SPACE does, for the controls bar and the touch pad', () => {
  it('reads the moment\'s SPACE and its words, as a key named for the thing, which the pad offers as well as the bar', () => {
    // On a phone it is a key on the tray that presses OK: OK alone never said what it would work on (the phone hunt, 6 Dec 2026).
    expect(spaceInHint("[SPACE] MEOWTH'S HOARD")).toEqual([{ code: 'Space', label: "MEOWTH'S HOARD", extra: true }]);
    expect(spaceInHint('[SPACE] FIGHT MEOWTH Lv 3')).toEqual([{ code: 'Space', label: 'FIGHT MEOWTH Lv 3', extra: true }]);
  });

  it('is nothing where the line names no SPACE, and the pad\'s reading still leaves it out', () => {
    expect(spaceInHint('GASTLY Lv 12 GUARDS SAILORS\u2019 REST')).toEqual([]);
    expect(spaceInHint('')).toEqual([]);
    expect(shortcutsInHint("[SPACE] MEOWTH'S HOARD")).toEqual([]);
  });
});
