import { describe, expect, it } from 'vitest';
import { letterShortcut, spaceInHint, withMoment } from '../input/touchShortcuts';
import { DPAD_DEAD_ZONE, chipFit, chipNeeds, trayFontSize, chipHeightIn, chipWordParts, padSmallTextSize, dpadDirection, trayOrder, padIconPixel, padPixel, padTextSize, padKeys, rowsFor, rowsWanted, shareKeys, shortcutsFrom, switchStep, SWITCH_MAX_BACKS, trayStands, typedLineForm } from './touchPad';

describe('the touch pad', () => {
  /** A fight's keys are the raid's, out of sight: it asks for no rows for them (`LOW_STAGE_HEIGHT`). */
  it('asks for a row in a fight only for a key that is drawn', () => {
    const raid = { touchShortcuts: () => ['KeyO', 'KeyL', 'KeyB', 'KeyP', 'KeyM'].map((code) => ({ code, label: code })) };
    const standing = padKeys([raid], [], '');
    expect(rowsWanted([raid], standing, 4)).toBe(2);

    const fight = { dimsTouchTray: true, givesUpTouchTray: true };
    const hidden = padKeys([raid, fight], standing, '');
    expect(hidden).toHaveLength(5);
    expect(rowsWanted([raid, fight], hidden, 4)).toBe(0);
    // The party up over it teaches keys of its own.
    expect(rowsWanted([raid, fight], padKeys([raid, fight], standing, 'L lead · G gear'), 4)).toBe(1);

    // A harbour minigame hides the yard's keys too, and keeps the tray's shape.
    const minigame = { dimsTouchTray: true };
    expect(rowsWanted([raid, minigame], padKeys([raid, minigame], standing, ''), 4)).toBe(2);
  });

  /**
   * 22 Dec 2026: a small phone's page closed in the middle of a fight and opened again.
   * There had been no keys and there were none, so the tray was left as it was, with
   * the room for two rows the page starts with, and the fight was drawn that much shorter.
   */
  it('asks for its rows again when no key is any different', () => {
    const fight = { dimsTouchTray: true, givesUpTouchTray: true };
    const none = padKeys([fight], [], '');
    const rows = rowsWanted([fight], none, 4);
    expect([none.length, rows]).toEqual([0, 0]);
    expect(trayStands({ keys: [], drawn: 0, rows: 2 }, { keys: none, placed: 0, rows })).toBe(false);
    expect(trayStands({ keys: [], drawn: 0, rows }, { keys: none, placed: 0, rows })).toBe(true);
    // And as ever for a key that is another, or is not drawn yet.
    const pack = [letterShortcut('B', 'PACK')];
    expect(trayStands({ keys: pack, drawn: 1, rows: 2 }, { keys: pack, placed: 1, rows: 2 })).toBe(true);
    expect(trayStands({ keys: pack, drawn: 0, rows: 2 }, { keys: pack, placed: 1, rows: 2 })).toBe(false);
    expect(trayStands({ keys: pack, drawn: 1, rows: 2 }, { keys: [letterShortcut('B', 'BAG')], placed: 1, rows: 2 })).toBe(false);
  });

  /**
   * The phone hunt, 7 Dec 2026: a first catch's nickname typed, and the pad's
   * OK did nothing. The line owns its keys, and the Space OK sends types
   * nothing and presses nothing there.
   */
  it("gives a typed line's words with OK, as ENTER does, and leaves a box of lines its ENTER", () => {
    const form = { requestSubmit: () => undefined };
    expect(typedLineForm({ tagName: 'INPUT', type: 'text', form })).toBe(form);
    expect(typedLineForm({ tagName: 'input', type: 'search', form })).toBe(form);
    // A line in no form has nothing to give its words to, and OK stays a key.
    expect(typedLineForm({ tagName: 'INPUT', type: 'text', form: null })).toBeNull();
    // FEEDBACK's box of lines keeps ENTER for a new line.
    expect(typedLineForm({ tagName: 'TEXTAREA', form })).toBeNull();
    // A button, or a box to tick, is OK's to press as ever.
    expect(typedLineForm({ tagName: 'BUTTON', type: 'submit', form })).toBeNull();
    expect(typedLineForm({ tagName: 'INPUT', type: 'checkbox', form })).toBeNull();
    expect(typedLineForm(null)).toBeNull();
  });

  it('reads a thumb on the d-pad by the axis it is further along, with a still middle', () => {
    expect(dpadDirection(50, 5, 100)).toBe('ArrowUp');
    expect(dpadDirection(50, 95, 100)).toBe('ArrowDown');
    expect(dpadDirection(5, 50, 100)).toBe('ArrowLeft');
    expect(dpadDirection(95, 50, 100)).toBe('ArrowRight');
    // A thumb rolled up and to the right is still more up than right.
    expect(dpadDirection(70, 10, 100)).toBe('ArrowUp');
    expect(dpadDirection(50 + 100 * DPAD_DEAD_ZONE * 0.9, 50, 100)).toBeNull();
    // Off the square, a held thumb keeps steering.
    expect(dpadDirection(-40, 50, 100)).toBe('ArrowLeft');
  });

  it('offers the keys of the topmost scene that has any', () => {
    const world = { touchShortcuts: () => [{ code: 'KeyB', label: 'PACK' }] };
    const battle = { touchShortcuts: () => [] };
    expect(shortcutsFrom([world, battle])).toEqual([{ code: 'KeyB', label: 'PACK' }]);
    expect(shortcutsFrom([world, { touchShortcuts: () => [{ code: 'KeyH', label: 'DECORATE' }] }])).toEqual([
      { code: 'KeyH', label: 'DECORATE' },
    ]);
    expect(shortcutsFrom([{}, {}])).toEqual([]);
    // A battle over a raid keeps the raid's keys in their places, dead and out of sight.
    const pack = { code: 'KeyB', label: 'PACK' };
    const drop = { code: 'KeyX', label: 'DROP', extra: true };
    expect(shortcutsFrom([{ dimsTouchTray: true }], [pack, drop])).toEqual([{ ...pack, inert: true, away: true }]);
  });

  /**
   * The phone hunt, 5 Dec 2026: POKéMON JUMP over the harbour showed the
   * yard's LOOK, THINGS and TEAM lit, every one dead, and its plate's
   * "[TAB] who plays" had no key on the pad at all.
   */
  it('puts the harbour\'s keys away under a minigame, and offers the game\'s own after them', () => {
    const look = { code: 'KeyL', label: 'LOOK' };
    const whoPlays = { code: 'Tab', label: 'WHO PLAYS' };
    const harbour = { touchShortcuts: () => [look] };
    const game = (keys: readonly (typeof whoPlays)[]) => ({ dimsTouchTray: true, touchShortcuts: () => keys });
    expect(shortcutsFrom([harbour, game([whoPlays])], [look])).toEqual([{ ...look, inert: true, away: true }, { ...whoPlays, extra: true }]);
    expect(shortcutsFrom([harbour, game([])], [look])).toEqual([{ ...look, inert: true, away: true }]);
    // The game's own key is never kept as a dead one once it goes.
    expect(shortcutsFrom([harbour, game([])], [{ ...look, inert: true, away: true }, { ...whoPlays, extra: true }])).toEqual([
      { ...look, inert: true, away: true },
    ]);
  });

  it('puts a screen of several levels away whole when a tray key asks for another screen', () => {
    // THE BATTLE ARENA's counter: BACK took it from who to bring to the bouts, and the bag never opened.
    expect(switchStep({ screenUp: true, changedSinceBack: true, backs: 1, waitedMs: 30 })).toBe('back');
    expect(switchStep({ screenUp: false, changedSinceBack: false, backs: 2, waitedMs: 60 })).toBe('open');
    // A question BACK does not change keeps the key from arriving, as before.
    expect(switchStep({ screenUp: true, changedSinceBack: false, backs: 1, waitedMs: 30 })).toBe('wait');
    expect(switchStep({ screenUp: true, changedSinceBack: false, backs: 1, waitedMs: 5000 })).toBe('give-up');
    // And it never presses BACK without end.
    expect(switchStep({ screenUp: true, changedSinceBack: true, backs: SWITCH_MAX_BACKS, waitedMs: 30 })).toBe('wait');
  });

  it('draws its art on whole device pixels', () => {
    expect(padPixel(2.2857, 2.625) * 2.625).toBeCloseTo(6, 9);
    expect(padPixel(4, 2)).toBe(4);
    expect(padPixel(0.1, 3)).toBeCloseTo(1 / 3, 9);
  });

  it('draws an icon no bigger than its square, however far the pad is zoomed', () => {
    // The chest card hunt (2 Dec 2026): at 1920x1080 by touch the pad's pixel
    // was 6, and SOUND, SETTINGS and FEEDBACK were 66 across in squares of 44,
    // over THE CHEST's name. Half the square is what a phone draws.
    expect(padIconPixel(6, 44, 1)).toBe(2);
    expect(padIconPixel(6, 44, 1) * 11 + padIconPixel(6, 44, 1) * 2).toBeLessThanOrEqual(44);
    // A phone's own pixel is smaller than that already, and is kept.
    expect(padIconPixel(1.5, 44, 2)).toBe(1.5);
    // A narrow square (a phone held upright gives less than 44) shrinks it, on whole device pixels.
    expect(padIconPixel(2, 36, 2.625) * 2.625).toBe(4);
    expect(padIconPixel(2, 10, 1)).toBe(1);
  });

  it('sets its words at a whole-device-pixel stem, near 18 CSS pixels', () => {
    for (const ratio of [1, 2, 2.625, 3]) {
      const size = padTextSize(ratio);
      expect(Number.isInteger(Math.round((size / 12.5) * ratio * 1e9) / 1e9)).toBe(true);
      expect(size).toBeGreaterThanOrEqual(16);
      expect(size).toBeLessThanOrEqual(26);
    }
  });

  it('offers what SPACE works on in a raid as a key named for it, which presses OK (the phone hunt, 6 Dec 2026)', () => {
    // OK alone never said what it would work on: the bar named MEOWTH'S HOARD and the tray did not.
    const standing = ['OAK', 'LOOK', 'PACK', 'TEAM', 'MAP'].map((label) => letterShortcut(label[0], label));
    const raid = { touchShortcuts: () => withMoment(standing, spaceInHint("[SPACE] MEOWTH'S HOARD")) };
    const keys = padKeys([raid], [], '');
    expect(keys.map(({ label }) => label)).toEqual(['OAK', 'LOOK', 'PACK', 'TEAM', 'MAP', "MEOWTH'S HOARD"]);
    expect(keys.at(-1)).toMatchObject({ code: 'Space', extra: true });
    // Facing nothing, there is no such key.
    expect(padKeys([{ touchShortcuts: () => withMoment(standing, spaceInHint('')) }], [], '').map(({ label }) => label)).toEqual(['OAK', 'LOOK', 'PACK', 'TEAM', 'MAP']);
  });

  it('never offers an arrow, which the d-pad beside it is', () => {
    const placing = { touchShortcuts: () => [{ code: 'ArrowLeft', label: 'PLACE' }, { code: 'ArrowRight', label: 'PLACE' }, { code: 'Enter', label: 'BUILD IT' }] };
    expect(padKeys([placing], [], '').map(({ label }) => label)).toEqual(['BUILD IT']);
  });

  it('keeps every standing key in its place, with the keys a moment adds after them', () => {
    const oak = { code: 'KeyO', label: 'OAK' };
    const look = { code: 'KeyL', label: 'LOOK' };
    const pack = { code: 'KeyB', label: 'PACK' };
    const team = { code: 'KeyP', label: 'TEAM' };
    const drop = { code: 'KeyX', label: 'DROP', extra: true };
    expect(shareKeys([oak, look, pack, team], 2)).toEqual([[oak, look], [pack, team]]);
    // DROP joins without moving PACK across the screen.
    expect(shareKeys([oak, look, pack, team, drop], 2)).toEqual([[oak, look], [pack, team, drop]]);
    expect(shareKeys([oak, drop, look], 1)).toEqual([[oak, look, drop]]);
    // THE CHEST on a phone on its side: six standing keys and five of its own.
    // All five on the right were four rows of slivers beside a left tray of
    // three; the right takes the last of them that fit its share and the left
    // the first, after the standing keys, which stay where they stand, so they
    // read in order across the screen (the phone hunt, 6 Dec 2026).
    const key = (label: string, extra = false) => ({ code: `Key${label}`, label, ...(extra ? { extra: true } : {}) });
    const standing = ['LOOK', 'BAG', 'TEAM', 'DEX', 'MAP', 'SAY'].map((label) => key(label));
    const own = ['OUT', 'LOCK', '<TAB', 'TAB>', 'POKEMON'].map((label) => key(label, true));
    const [left, right] = shareKeys([...standing, ...own], 2, 2);
    expect(left.map(({ label }) => label)).toEqual(['LOOK', 'BAG', 'TEAM', 'OUT', 'LOCK']);
    expect(right.map(({ label }) => label)).toEqual(['DEX', 'MAP', 'SAY', '<TAB', 'TAB>', 'POKEMON']);
  });
});

describe('a sentence of a menu\'s help on the touch pad', () => {
  it('names the screen\'s letter keys by their tray words, and no other capital', async () => {
    const { namingTrayKeys } = await import('./menuWords');
    const keys = [{ code: 'KeyX', label: 'DROP' }];
    expect(namingTrayKeys('Restores 20 HP. X drops one Potion.', keys)).toBe('Restores 20 HP. DROP drops one Potion.');
    expect(namingTrayKeys('A stronger hunter.', keys)).toBe('A stronger hunter.');
    expect(namingTrayKeys('I will go.', keys)).toBe('I will go.');
  });

  it('names TAB by its tray word too: a phone has none, and FEEDBACK\'s typing help named it', async () => {
    const { namingTrayKeys } = await import('./menuWords');
    const { helpLineKeys } = await import('../input/touchWords');
    const { PANEL_HINTS } = await import('../feedback/feedbackWords');
    const keys = helpLineKeys(PANEL_HINTS);
    expect(namingTrayKeys('Type here. TAB takes you on to TALK and the buttons.', keys)).toBe(
      'Type here. BUTTONS takes you on to TALK and the buttons.',
    );
    // A screen with no TAB on its tray keeps the word.
    expect(namingTrayKeys('TAB takes you on.', [{ code: 'KeyX', label: 'DROP' }])).toBe('TAB takes you on.');
  });

  it('asks for a row for every four keys upright, and never fewer than two', () => {
    expect(rowsFor(0, 4)).toBe(2);
    expect(rowsFor(8, 4)).toBe(2);
    // The harbour's seven and YOUR THINGS' OUT, LOCK, < TAB and TAB >.
    expect(rowsFor(11, 4)).toBe(3);
  });

  it('draws keys smaller only when there is no room for their rows, never past the tray', () => {
    // Two rows of 48 and a gap: as designed.
    expect(chipHeightIn(104, 8, 4, 48)).toBe(48);
    // Three rows in the same tray, on a phone with no room above it.
    const squeezed = chipHeightIn(104, 11, 4, 48);
    expect(squeezed * 3 + 8 * 2).toBeLessThanOrEqual(104);
    expect(squeezed).toBeGreaterThanOrEqual(29);
    // Never taller than designed, however few.
    expect(chipHeightIn(400, 2, 2, 36)).toBe(36);
  });

  it('puts keys past two rows above them, so the first two rows never move', () => {
    const keys = ['LOOK', 'FAVOURS', 'BAG', 'TEAM', 'DEX', 'MAP', 'SAY', 'OUT', 'LOCK', '< TAB', 'TAB >'];
    expect(trayOrder(keys, 4, 3)).toEqual([
      'LOCK', '< TAB', 'TAB >', null,
      'LOOK', 'FAVOURS', 'BAG', 'TEAM',
      'DEX', 'MAP', 'SAY', 'OUT',
    ]);
    // A tray that got no third row (a short phone) keeps its order, drawn smaller.
    expect(trayOrder(keys, 4, 2)).toEqual(keys);
    expect(trayOrder(keys.slice(0, 8), 4, 2)).toEqual(keys.slice(0, 8));
  });

  it('fits a long word into its key on two lines, and a stem thinner only if two do not fit', () => {
    // A phone playtest (26 Nov 2026): FULL REPORT, TOSS A COIN, YOUR NAME and
    // SHELVES/BAR ran past their keys' edges on a 375-wide phone, cut off.
    const fits = (fitting: readonly string[]) => chipFit((tried) => !fitting.includes(tried));
    // A tray's keys are one size: FAVOURS a pixel too wide for its key drew
    // at half LOOK's size beside it (the fresh-phone hunt, 2 Dec 2026, finding
    // 16). The tray shrinks only as far as its widest word needs.
    expect(trayFontSize(25, 12.5, [])).toBe(25);
    expect(trayFontSize(25, 12.5, [{ room: 79, width: 82 }])).toBe(24);
    expect(trayFontSize(25, 12.5, [{ room: 79, width: 82 }, { room: 79, width: 300 }])).toBe(12.5);
    expect(fits(['line', 'wrap', 'small'])).toBe('line');
    expect(fits(['wrap', 'small'])).toBe('wrap');
    expect(fits(['small'])).toBe('small');
    // Two lines need somewhere to break: a slash is one.
    expect(chipWordParts('SHELVES/BAR')).toEqual(['SHELVES/', 'BAR']);
    expect(chipWordParts('FULL REPORT')).toEqual(['FULL REPORT']);
  });

  // The phone hunt, 6 Dec 2026: on a phone on its side THE CHEST names eight
  // keys, a tray draws them 18px tall, and a 19px word showed its top half.
  it('shrinks a tray\'s words to the height of its keys as well as their width', () => {
    const short = { clientWidth: 90, scrollWidth: 40, clientHeight: 14, scrollHeight: 21 };
    expect(trayFontSize(19.0476, 14.2857, chipNeeds(short))).toBe(14.2857);
    // A key tall enough keeps the designed size.
    expect(trayFontSize(19.0476, 14.2857, chipNeeds({ clientWidth: 90, scrollWidth: 40, clientHeight: 40, scrollHeight: 40 }))).toBe(19.0476);
  });

  it('draws the thinner words on whole device pixels, one stem under the pad\'s own', () => {
    for (const ratio of [1, 2, 2.625, 3]) {
      const small = padSmallTextSize(ratio);
      expect(small).toBeLessThan(padTextSize(ratio));
      expect(Number.isInteger(Math.round(((small / 12.5) * ratio) * 1e6) / 1e6)).toBe(true);
    }
    expect(padSmallTextSize(2)).toBe(12.5);
  });
});
