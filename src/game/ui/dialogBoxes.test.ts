import { describe, expect, it } from 'vitest';
import { librarianLines } from '../base/rooms';
import { getItemById } from '../items/items';
import { SECRETS_BOOK_LOCKED_LINES } from '../library/secretsBookLock';
import {
  BOTTLE_FOUND_LINES,
  CHART_PIECES,
  CHART_ROOM_ARRIVAL_LINES,
  chestOpenedLines,
  marlowLibraryLines,
  marlowRoomLines,
  NO_TREASURE_HUNT,
  pinnedLines,
  WHOLE_CHART_LINES,
  type HuntStage,
} from '../treasure/treasureMap';
import { RUMOURS } from '../world/rumours';
import { SECRETS } from '../world/secrets';
import { keepingNamesWhole, shareLine, STRAY_BOX_CHARACTERS, withNamesWhole, withoutWidow } from './dialogBoxes';

/**
 * The harbour's dialogue box, as words: two rows of about 38 characters
 * (`hub/errands.test.ts` has the same measure), wrapped a whole word at a time
 * as Phaser wraps them.
 */
const ROWS = 2;
const ROW_LETTERS = 38;

function wrap(text: string): string[] {
  const rows: string[] = [];
  for (const word of text.split(' ')) {
    const last = rows[rows.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= ROW_LETTERS) {
      rows[rows.length - 1] = `${last} ${word}`;
    } else {
      rows.push(word);
    }
  }
  return rows.length > 0 ? rows : [''];
}

const SENTENCE_END = /[.!?…]["'’”)]*$/;

/** The boxes of a line that are a stray tail: short, and the end of a sentence another box began. */
function strayBoxes(line: string): string[] {
  const boxes = shareLine(line, ROWS, wrap);
  return boxes.filter((box, index) => {
    const startsSentence = index === 0 || SENTENCE_END.test(boxes[index - 1]);
    return box.length < STRAY_BOX_CHARACTERS && !(startsSentence && SENTENCE_END.test(box));
  });
}

describe('a line shared out between dialogue boxes', () => {
  it('stays one box when it fits one', () => {
    expect(shareLine('Somebody ought to.', ROWS, wrap)).toEqual(['Somebody ought to.']);
  });

  it('takes no more boxes than cutting a whole box of rows at a time did, and keeps every word in order', () => {
    const line = 'MARLOW: Cliffs, a cove under them, a little boat shed... and the line ends at a mark. Somebody drew it in a hurry, and somebody else tore it.';
    const boxes = shareLine(line, ROWS, wrap);
    expect(boxes).toHaveLength(Math.ceil(wrap(line).length / ROWS));
    expect(boxes.join(' ')).toBe(line);
    for (const box of boxes) expect(wrap(box).length).toBeLessThanOrEqual(ROWS);
  });

  it('cuts at a sentence end rather than leaving the last word of the line in a box of its own', () => {
    // The golden plinth (playtest 51, finding 4): cut a box of rows at a time, its second box was "spine.".
    const [line] = SECRETS_BOOK_LOCKED_LINES;
    expect(wrap(line).length).toBe(3);
    expect(shareLine(line, ROWS, wrap)).toEqual(['A golden book, chained shut to its plinth.', 'VALE SECRETS, it says on the spine.']);
  });

  it('shares the words of one long sentence evenly when it has nowhere better to pause', () => {
    const line = 'The bottle rolled up the sand past the huts and the deckchairs and the ice cream cart and stopped by the rocks';
    const boxes = shareLine(line, ROWS, wrap);
    expect(boxes.join(' ')).toBe(line);
    expect(Math.min(...boxes.map((box) => box.length))).toBeGreaterThanOrEqual(STRAY_BOX_CHARACTERS);
  });

  it('never cuts a name in two', () => {
    // Oak's board (AI playtests, 22 Nov 2026) read 'SEALED DISPATCH: Carry the
    // dispatch case in Greystone' and then 'Vale out through Deer Gap. ...'.
    const line = 'SEALED DISPATCH: Find the dispatch case in Greystone Vale and carry it out. Only DEER GAP takes it home. The hunter is tougher.';
    const boxes = shareLine(line, ROWS, wrap);
    expect(boxes.join(' ')).toBe(line);
    for (const [first, second] of [['Greystone', 'Vale'], ['Deer', 'Gap.'], ['DEER', 'GAP']]) {
      expect(boxes.some((box) => box.endsWith(first) && boxes[boxes.indexOf(box) + 1]?.startsWith(second))).toBe(false);
    }
  });

  it('keeps a way out named in capitals whole on the board (the harbour critic tour)', () => {
    const line = 'SEALED DISPATCH: Find the dispatch case in Greystone Vale and carry it out. Only CHARCOAL TRACK takes it home. The hunter is tougher. Reward: 2× Parts Crate and a Lv 7 Pikachu, waiting at base.';
    const boxes = shareLine(line, ROWS, wrap);
    expect(boxes.join(' ')).toBe(line);
    expect(boxes.some((box) => box.endsWith('CHARCOAL'))).toBe(false);
  });

  it('pauses at a colon before a comma', () => {
    // Nurse Joy's welcome (AI playtest, 22 Nov 2026) read 'Poison, paralysis,' in a box of its own.
    const line = "Poison, paralysis, a burn: they stay on till they're treated, so do come and see me.";
    const boxes = shareLine(line, ROWS, wrap);
    expect(boxes.join(' ')).toBe(line);
    expect(boxes[0]).not.toBe('Poison, paralysis,');
    expect(boxes[0].endsWith('a burn:')).toBe(true);
  });

  it('never leaves a box ending on a word that leans on the next', () => {
    // THE BEACH's ice cream seller (AI playtest, 22 Nov 2026) read 'The lad with the' as a box.
    const line = 'The lad with the cart before me went out on a raid and never came back for it.';
    const boxes = shareLine(line, ROWS, wrap);
    expect(boxes.join(' ')).toBe(line);
    expect(boxes[0].split(' ').at(-1)).not.toBe('the');
  });

  it('never ends a sentence at the stops of a name\'s initials', () => {
    // The harbour's map board read "THE LONG PIER out to the S.S." and then
    // "ANNE. East along THE DOCKS: ..." (the usability re-test, 15 Dec 2026).
    const line = 'Past the lamps: THE LONG PIER and the S.S. ANNE. East: the fish stall and THE COVE.';
    expect(shareLine(line, ROWS, keepingNamesWhole(wrap))).toEqual(['Past the lamps: THE LONG PIER and the S.S. ANNE.', 'East: the fish stall and THE COVE.']);
    // Nor a pause: a box never ends on them, and the name runs on to its comma.
    expect(shareLine('Down the lamps to THE LONG PIER and the S.S. ANNE, then east along THE DOCKS.', ROWS, keepingNamesWhole(wrap))[0]).toBe(
      'Down the lamps to THE LONG PIER and the S.S. ANNE,',
    );
  });

  it('keeps a line with its own breaks as it was written', () => {
    const line = 'ONE\nTWO\nTHREE';
    expect(shareLine(line, ROWS, (text) => text.split('\n'))).toEqual(['ONE\nTWO', 'THREE']);
  });
});

describe('the treasure hunt, the library and the secrets', () => {
  const name = (itemId: string): string => getItemById(itemId)?.displayName ?? itemId;
  const stages: readonly HuntStage[] = ['no-chart', 'first-chart', 'pinning', 'whole', 'chest', 'done'];
  const pinnedOne = { ...NO_TREASURE_HUNT, roomOpen: true, pinned: [CHART_PIECES[0].id] };
  const lines: readonly string[] = [
    ...BOTTLE_FOUND_LINES,
    ...CHART_ROOM_ARRIVAL_LINES,
    ...WHOLE_CHART_LINES,
    ...stages.flatMap((stage) => [...marlowLibraryLines(stage), ...marlowRoomLines(stage, pinnedOne)]),
    ...CHART_PIECES.flatMap((piece, index) =>
      pinnedLines(piece, { ...pinnedOne, pinned: CHART_PIECES.slice(0, index + 1).map((each) => each.id) }, name(piece.itemId), 'CHARMANDER'),
    ),
    ...chestOpenedLines(name, 'CHARMANDER'),
    ...librarianLines(false),
    ...librarianLines(true),
    ...SECRETS_BOOK_LOCKED_LINES,
    ...SECRETS.map((secret) => secret.foundLine),
    ...RUMOURS.map((rumour) => rumour.line),
  ];

  it('are many, so this asks something', () => {
    expect(lines.length).toBeGreaterThan(40);
  });

  it.each(lines)('never leaves a box holding one stray word: %s', (line) => {
    expect(strayBoxes(line)).toEqual([]);
  });
});

describe('a box never ends on a word alone', () => {
  // The fresh-player playtest of 2 Dec 2026: "Dispatch case in hand. Only
  // TAILRACE PATH will take" and then "it." on a row of its own.
  it('carries the word before down to keep the last one company', () => {
    // The battle and raid box is wider than the harbour's: about 52 letters a row.
    const wide = (text: string): string[] =>
      text.split(' ').reduce<string[]>((rows, word) => {
        const last = rows.at(-1);
        if (last !== undefined && `${last} ${word}`.length <= 52) rows[rows.length - 1] = `${last} ${word}`;
        else rows.push(word);
        return rows;
      }, []);
    const line = 'Dispatch case in hand. Only TAILRACE PATH will take it.';
    expect(wide(line).at(-1)).toBe('it.');
    expect(withoutWidow(line, wide).split('\n')).toEqual(['Dispatch case in hand. Only TAILRACE PATH will', 'take it.']);
  });

  it('leaves a box alone that ends on two words, fits one row, or was broken by hand', () => {
    expect(withoutWidow('Go on, then. The lad is waiting by the pier for you.', wrap)).toBe('Go on, then. The lad is waiting by the pier for you.');
    expect(withoutWidow('Go on.', wrap)).toBe('Go on.');
    expect(withoutWidow('One line\nand another.', wrap)).toBe('One line\nand another.');
  });

  it('leaves the row above at least two words', () => {
    // Carried down, "abcdefghijklmnopqrstuvwxyz abcdefghij" would be left one word.
    const line = 'abcdefghijklmnopqrstuvwxyz abcdefghij end.';
    expect(wrap(line)).toEqual(['abcdefghijklmnopqrstuvwxyz abcdefghij', 'end.']);
    expect(withoutWidow(line, wrap)).toBe(line);
  });
});

describe('a row never breaks inside a name', () => {
  // The gardener's ask read "I left it by the beans at THE / KITCHEN GARDEN."
  // and the reader's "back from THE / HERMIT'S GLADE." (the AI-stank hunt, 7 Dec 2026).
  it('keeps a place and its THE on one row', () => {
    const line = 'I left it by the beans at THE KITCHEN GARDEN.';
    expect(wrap(line)).toEqual(['I left it by the beans at THE KITCHEN', 'GARDEN.']);
    expect(withNamesWhole(line, wrap).split('\n')).toEqual(['I left it by the beans at', 'THE KITCHEN GARDEN.']);
  });

  it('keeps a name after a lower-case the, and its possessive', () => {
    const line = "Bring it all the way home, back to the BATTLE ARENA's door.";
    expect(wrap(line)[0]).toBe('Bring it all the way home, back to the');
    expect(withNamesWhole(line, wrap).split('\n')).toEqual(['Bring it all the way home, back to', "the BATTLE ARENA's door."]);
  });

  it('keeps the S.S. of the S.S. ANNE on the row with the rest of her name', () => {
    const line = 'We polished every porthole on the S.S. ANNE today.';
    expect(wrap(line)).toEqual(['We polished every porthole on the S.S.', 'ANNE today.']);
    expect(withNamesWhole(line, wrap).split('\n')).toEqual(['We polished every porthole on', 'the S.S. ANNE today.']);
  });

  it('runs a name on past no pause', () => {
    // "OAK:" ends on a colon, and "SUN," on a comma: neither is joined to the word after it.
    const line = 'Last seen by THE HONESTY BOX, OAK: GULL STRAND or MILLBROOK.';
    const rows = keepingNamesWhole(wrap)(line).map((row) => row.trim());
    expect(rows.join(' ')).toBe(line);
    expect(rows.every((row) => !/THE$|HONESTY$|GULL$/.test(row))).toBe(true);
  });

  it('leaves a box alone whose names already sit whole, or that was broken by hand', () => {
    expect(withNamesWhole("He's hiding at THE GREY STONES!", wrap)).toBe("He's hiding at THE GREY STONES!");
    expect(withNamesWhole('Go to THE\nKITCHEN GARDEN.', wrap)).toBe('Go to THE\nKITCHEN GARDEN.');
  });

  it('breaks as it always did where keeping a name whole would not fit', () => {
    const line = `Go to THE ${'A'.repeat(40)} now.`;
    expect(keepingNamesWhole(wrap)(line)).toEqual(wrap(line));
    expect(withNamesWhole(line, wrap)).toBe(line);
  });

  it('never takes a line another row', () => {
    // Kept whole, "THE KITCHEN GARDEN" would push "today." to a third row; the plain wrap fits two.
    const line = 'abcdefghijklmnopqrst uvwxyz at THE KITCHEN GARDEN fine today.';
    const plain = wrap(line);
    expect(plain).toHaveLength(2);
    expect(keepingNamesWhole(wrap)(line).length).toBeLessThanOrEqual(plain.length);
  });

  it('shares a long line into boxes with its names whole', () => {
    const line = 'The hermit borrowed a LIBRARY BOOK forty years ago, and never brought it back from THE HERMIT\'S GLADE at all.';
    for (const box of shareLine(line, ROWS, keepingNamesWhole(wrap))) {
      const rows = withNamesWhole(box, wrap).split('\n');
      expect(rows.every((row) => !/(?:THE|LIBRARY)$/.test(row.trim())), rows.join(' | ')).toBe(true);
    }
  });

  it('never carries the end of a name down away from the rest of it', () => {
    const line = 'Somebody walked a long way up to THE GREY STONES it.';
    const rows = withoutWidow(line, keepingNamesWhole(wrap)).split('\n');
    expect(rows.some((row) => /^STONES/.test(row))).toBe(false);
  });
});
