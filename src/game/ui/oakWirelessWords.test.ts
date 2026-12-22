import { describe, expect, it } from 'vitest';
import { bakedGlyph } from './bakedGlyphs';
import { GAME_FONT } from './gameFont';
import { WIRELESS_WINDOW } from './oakWirelessArt';
import {
  WIRELESS_LONGEST_SAY,
  WIRELESS_ROWS,
  WIRELESS_TEAM_WIDTH,
  WIRELESS_WORDS_WIDTH,
  oakSpeaksBig,
  wirelessFarLabel,
  wirelessFits,
  wirelessLaidOut,
  wirelessRows,
  wirelessSays,
  wirelessStepsLabel,
  wirelessTextWidth,
} from './oakWirelessWords';
import { BIG_SPEECH } from './speechBox';

/** The room the wireless's window has for words (`oakWirelessWords.ts`). */
describe("the wireless window's words", () => {
  it('measures a line in the shipped letters: every one known, a longer line wider', () => {
    const line = "Her best is Lv 9. Yours is Lv 5. Keep away! ₽1,250 - 'OAK'S PARCEL'?";
    // No letter of it fell back to the guess for one the file lacks.
    for (const size of [12, 14]) {
      expect([...line].filter((char) => bakedGlyph(`${size}px ${GAME_FONT}`, char, 'fill', 0) === undefined)).toEqual([]);
    }
    expect(wirelessTextWidth('north-west')).toBeGreaterThan(wirelessTextWidth('north'));
    expect(wirelessTextWidth('WAY HOME', '12px')).toBeLessThan(wirelessTextWidth('WAY HOME'));
  });

  it('wraps at spaces, and counts the rows', () => {
    expect(wirelessRows('RUN!', WIRELESS_WORDS_WIDTH)).toBe(1);
    expect(wirelessRows('In the woods to the south-east. Go and get it, quick!', WIRELESS_WORDS_WIDTH)).toBe(2);
    expect(wirelessRows('one two three', wirelessTextWidth('three'))).toBe(3);
    expect(WIRELESS_WORDS_WIDTH).toBeLessThan(WIRELESS_WINDOW.width);
  });

  it('says a thing the fullest way that sits in two rows', () => {
    const long = 'At the power station to the north-west. Find my post and touch it! Then come home the way you went.';
    expect(wirelessRows(long, WIRELESS_WORDS_WIDTH)).toBeGreaterThan(WIRELESS_ROWS);
    expect(wirelessSays([long, 'To the north-west. Touch my post!'])).toBe('To the north-west. Touch my post!');
    expect(wirelessSays(['Short and full.', 'Short.'])).toBe('Short and full.');
    // Beside a hunter's team there is less room.
    const beside = 'Somebody is hunting you. Far off, north-west.';
    expect(wirelessFits(beside)).toBe(true);
    expect(wirelessSays([long, beside], true)).toBe(beside);
    // And a hunter a short walk off, the longest way it is said.
    const close = 'Somebody is hunting you. Close by, north-west.';
    expect(wirelessSays([long, close], true)).toBe(close);
  });

  it('speaks big on a phone, in rows broken where the window breaks them, and in a third before it is ever smaller', () => {
    // The smallest phone's box, inside its paper.
    const room = 292;
    expect(oakSpeaksBig('By the river to the south. Go and get it!', room)).toBe('By the river to the south.\nGo and get it!');
    for (const row of oakSpeaksBig('Their best is Lv 12. Yours is Lv 5. Not yet!', room).split('\n')) {
      expect(wirelessTextWidth(row, BIG_SPEECH)).toBeLessThanOrEqual(room);
    }
    // The longest he says at once is three rows there, left for the canvas to wrap.
    const longest = 'It went off to the north-east with the whole crate. Go round by the mill!'.slice(0, WIRELESS_LONGEST_SAY);
    expect(wirelessRows(longest, room, BIG_SPEECH)).toBeLessThanOrEqual(3);
    expect(wirelessFarLabel(1)).toBe('1 step away');
    expect(wirelessFarLabel(35)).toBe('35 steps away');
    expect(wirelessFarLabel(undefined)).toBe('');
  });

  it('breaks two rows between sentences, the evenest way, and never leaves a word alone', () => {
    // One row is left as it is.
    expect(wirelessLaidOut('RUN!')).toBe('RUN!');
    expect(wirelessLaidOut('Your bag is empty, so far')).toBe('Your bag is empty, so far');
    // The canvas alone set this one "quick!" on a row by itself.
    expect(wirelessLaidOut('By the river to the south-east. Go and get it, quick!')).toBe('By the river to the south-east.\nGo and get it, quick!');
    // Two sentences short enough for one row have a row each all the same.
    expect(wirelessLaidOut('By the river to the south. Go and get it!')).toBe('By the river to the south.\nGo and get it!');
    expect(wirelessLaidOut('Their best is Lv 12. Yours is Lv 5. Not yet!')).toBe('Their best is Lv 12.\nYours is Lv 5. Not yet!');
    // No sentence ends where both rows would be whole: a word comes down to keep the last company.
    const run = 'Somebody is hunting you from the far north-east today';
    const rows = wirelessLaidOut(run).split('\n');
    expect(rows).toHaveLength(2);
    expect(rows.join(' ')).toBe(run);
    expect(rows[1].split(' ').length).toBeGreaterThan(1);
    for (const row of rows) {
      expect(wirelessTextWidth(row)).toBeLessThanOrEqual(WIRELESS_WORDS_WIDTH);
    }
    // Beside a hunter's team the rows are the narrower window's.
    for (const row of wirelessLaidOut('Their best is Lv 4. Yours is Lv 5. A fair fight!', true).split('\n')) {
      expect(wirelessTextWidth(row)).toBeLessThanOrEqual(WIRELESS_WORDS_WIDTH - WIRELESS_TEAM_WIDTH);
    }
  });

  it('says how far beside a name, shorter beside a long one, and not at all where there is no room', () => {
    const shows = { picture: true, pin: true };
    expect(wirelessStepsLabel('WAY HOME', 12, shows)).toBe('12 steps away');
    expect(wirelessStepsLabel('WAY HOME', 1, shows)).toBe('1 step away');
    expect(wirelessStepsLabel('WAY HOME', undefined, shows)).toBe('');
    expect(wirelessStepsLabel('BEHIND THE BROKEN GATE', 123, shows)).toBe('123 steps');
    expect(wirelessStepsLabel('THE GLASSHOUSE COURT IN THE RAIN', 123, shows)).toBe('');
  });
});
