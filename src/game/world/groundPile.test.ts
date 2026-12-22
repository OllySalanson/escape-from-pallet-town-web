import { describe, expect, it } from 'vitest';
import { SEARCH_TAP_WORDS, searchTakeKeys } from './cacheSearch';
import { touchWording } from '../input/touchWords';
import { isPile, pileFooter, pileName, pileRows, pileToTake, piecesOnTile } from './groundPile';
import type { WorldLoot } from './loot';

const AT = { x: 4, y: 7 };
const piece = (id: string, itemId: string, quantity = 1, position = AT) => ({ id, itemId, quantity, position }) as WorldLoot;

describe('a pile on the ground', () => {
  it('is two or more pieces still lying on one tile', () => {
    const ground = [piece('a', 'great-ball'), piece('b', 'poke-ball'), piece('c', 'potion', 1, { x: 5, y: 7 })];
    expect(piecesOnTile(ground, AT, new Set()).map((each) => each.id)).toEqual(['a', 'b']);
    expect(isPile(piecesOnTile(ground, AT, new Set()))).toBe(true);
    expect(isPile(piecesOnTile(ground, AT, new Set(['b'])))).toBe(false);
  });

  it('names money as a sum and anything else by name and how many', () => {
    expect(pileName(piece('m', 'money', 35))).toBe('₽35');
    expect(pileName(piece('p', 'potion', 2))).toBe('POTION x2');
    expect(pileName(piece('g', 'great-ball'))).toBe('GREAT BALL');
  });

  it('lists every piece with its own picture and key, and one picked up as TAKEN', () => {
    const rows = pileRows([
      { loot: piece('a', 'great-ball'), taken: true },
      { loot: piece('b', 'poke-ball'), taken: false },
    ]);
    expect(rows.map((row) => [row.key, row.itemId, row.text])).toEqual([
      [null, 'great-ball', 'GREAT BALL - TAKEN'],
      ['2', 'poke-ball', 'POKÉ BALL'],
    ]);
    expect(pileToTake([{ loot: piece('a', 'great-ball'), taken: true }, { loot: piece('b', 'poke-ball'), taken: false }])).toEqual([1]);
  });

  it('lists two of one thing lying apart as one row with how many, which one key takes', () => {
    const pile = [
      { loot: piece('a', 'repel'), taken: false },
      { loot: piece('b', 'potion'), taken: false },
      { loot: piece('c', 'repel'), taken: false },
      { loot: piece('d', 'money', 10), taken: false },
      { loot: piece('e', 'money', 25), taken: false },
    ];
    expect(pileRows(pile).map((row) => [row.key, row.text, row.takes])).toEqual([
      ['1', 'REPEL x2', [0, 2]],
      ['2', 'POTION', [1]],
      ['3', '₽35', [3, 4]],
    ]);
    const oneLeft = pile.map((each) => (each.loot.id === 'a' ? { ...each, taken: true } : each));
    expect(pileRows(oneLeft)[0]).toMatchObject({ key: '1', text: 'REPEL', takes: [2] });
    // Room for the whole of it struck through, from the first frame: the panel does not jump when it is.
    expect(pileRows(pile)[0].room.map((words) => words.text)).toEqual(['REPEL x2', 'REPEL x2 - TAKEN']);
    expect(pileFooter(pile, null, false)[0]).toBe('[1-3] take · [SPACE] take all');
  });

  it('says the keys as a crate does, and to tap a row on a phone', () => {
    const open = [
      { loot: piece('a', 'great-ball'), taken: false },
      { loot: piece('b', 'poke-ball'), taken: false },
    ];
    expect(pileFooter(open, null, false)).toEqual(['[1-2] take · [SPACE] take all', 'Walk away to leave']);
    expect(pileFooter(open, 'NO ROOM', true)).toEqual(['NO ROOM', `${SEARCH_TAP_WORDS} · [SPACE] take all`, 'Walk away to leave']);
    expect(searchTakeKeys([], true)).toBe('[SPACE] take all');
    // A phone draws the line as one text, so the two are parted by a dot:
    // "TAP ONE TO TAKE [OK] ALL" read as one sentence.
    expect(touchWording(searchTakeKeys([0, 1], true))).toBe('Tap one to take · [OK] take all');
  });
});
