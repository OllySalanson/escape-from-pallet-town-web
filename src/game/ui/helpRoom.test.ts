import { describe, expect, it } from 'vitest';
import { FLOOR_KEYS, helpRoom } from '../base/helpRoomArt';
import { RAID_KEY_LETTERS, RAID_KEY_WORDS, YARD_KEY_WORDS } from '../input/keyBindings';
import { LIBRARY_CONTROLS } from '../library/controls';
import { letterShortcut } from '../input/touchShortcuts';
import { helpFoot, helpRoomMarkup, keysHere, noteOf, spells } from './helpRoom';
import type { FigureSheet } from './roomFigures';

const YARD = YARD_KEY_WORDS.filter(([id]) => id !== 'walk').map(([, key, word]) => letterShortcut(key, word));
const RAID = RAID_KEY_WORDS.map(([id, word]) => letterShortcut(RAID_KEY_LETTERS[id], word));
const SHEET: FigureSheet = { url: 'you.png', columns: 4, width: 16, height: 32, sheetHeight: 128, frame: () => 0 };
const words = (markup: string): string => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const page = (keys: ReturnType<typeof keysHere>): string => helpRoomMarkup(helpRoom({ width: 1280, height: 720, ratio: 1, world: 3 }), keys, { you: SHEET, partner: SHEET });

describe('which keys stand up', () => {
  it('are the ones that do something where you are: the yard has POKéDEX and FAVOURS, a raid has OAK', () => {
    const [yard, raid, title] = [keysHere(YARD, true), keysHere(RAID, true), keysHere([], true)];
    expect(yard.get('KeyX')?.word).toBe('POKéDEX');
    expect(yard.get('KeyO')?.word).toBe('FAVOURS');
    expect(raid.get('KeyO')?.word).toBe('OAK');
    expect(raid.has('KeyX')).toBe(false);
    expect(title.has('KeyB')).toBe(false);
  });

  it('has the keys that work everywhere up everywhere, on the letters the game has them on', () => {
    const everywhere = keysHere([], true);
    for (const code of ['Escape', 'Space', 'Enter', 'ArrowUp', 'KeyW', `Key${LIBRARY_CONTROLS.mute}`, `Key${LIBRARY_CONTROLS.feedback}`, 'AltLeft']) {
      expect(everywhere.has(code), code).toBe(true);
    }
    expect(everywhere.get(`Key${LIBRARY_CONTROLS.mute}`)?.word).toBe('SOUND');
    expect(everywhere.get(`Key${LIBRARY_CONTROLS.feedback}`)?.word).toBe('FEEDBACK');
    // A browser that cannot fill the screen has no key for it.
    expect(keysHere([], false).has('AltLeft')).toBe(false);
  });

  it('keeps a raid under a fight, whose keys are put away, lying flat', () => {
    expect(keysHere(RAID.map((key) => ({ ...key, inert: true, away: true })), true).size).toBe(keysHere([], true).size);
  });

  it('has room on the floor for every key the harbour and a raid have', () => {
    for (const { code } of [...YARD, ...RAID]) {
      expect(FLOOR_KEYS.some((key) => key.code === code), code).toBe(true);
    }
  });
});

describe('HELP', () => {
  it('has something sat on every key that opens something, and says nothing until one is pressed', () => {
    const markup = page(keysHere(YARD, true));
    for (const { code } of YARD) {
      expect(markup).toContain(`data-sits="${code}"`);
    }
    expect(markup).toMatch(/<section class="kit-foot"[^>]*><\/section>/);
    expect(markup.match(/data-close/g)).toHaveLength(1);
    expect(markup).toContain('aria-label="B: BAG"');
    expect(markup).toContain('aria-label="ARROWS: WALK"');
  });

  it('has a letter or a name on every key a hand looks for, whether it does anything or not', () => {
    expect(words(page(keysHere([], true)))).toBe('ESC Q W E R T Y U I O P A S D F G H J K L ENTER Z X C V B N M ALT SPACE');
  });

  it('says along the foot the key and one word for it, and nothing of a key that does nothing here', () => {
    const keys = keysHere(YARD, true);
    const foot = (code: string): string => words(helpFoot(code, keys.get(code)));
    expect(foot('KeyB')).toBe('B BAG');
    expect(foot('ArrowLeft')).toBe('ARROWS WALK');
    expect(foot('KeyD')).toBe('W A S D WALK');
    expect(foot('AltLeft')).toBe('ALT ENTER FULL SCREEN');
    expect(foot('KeyJ')).toBe('');
    expect(helpFoot(undefined, undefined)).toBe('');
  });
});

describe('the notes', () => {
  it('go up a scale from the left of the bottom row to the right of the top one, inside what the game sounds', () => {
    const along = (row: string): number[] => [...row].map((letter) => noteOf(`Key${letter}`));
    for (const row of ['ZXCVBNM', 'ASDFGHJKL', 'QWERTYUIOP']) {
      along(row).slice(1).forEach((note, at) => expect(note).toBeGreaterThan(along(row)[at]));
    }
    expect(noteOf('KeyZ')).toBe(1);
    expect(noteOf('KeyA')).toBeCloseTo(2);
    expect(noteOf('KeyQ')).toBeCloseTo(4);
    expect(131 * noteOf('KeyP')).toBeLessThan(1600);
    expect(noteOf('Space')).toBe(1);
  });
});

describe('a name spelt out on the keys', () => {
  it('is heard whatever came before it, and without what no key has on it', () => {
    expect(spells('XXPIDGEY', 'PIDGEY')).toBe(true);
    expect(spells('PIDGE', 'PIDGEY')).toBe(false);
    expect(spells('MRMIME', 'Mr. Mime')).toBe(true);
    expect(spells('ANYTHING', undefined)).toBe(false);
  });
});
