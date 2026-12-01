import { describe, expect, it } from 'vitest';
import { SEARCH_TAP_WORDS, searchTakeKeys } from './cacheSearch';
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

  it('says the keys as a crate does, and to tap a row on a phone', () => {
    const open = [
      { loot: piece('a', 'great-ball'), taken: false },
      { loot: piece('b', 'poke-ball'), taken: false },
    ];
    expect(pileFooter(open, null, false)).toEqual(['[1-2] TAKE [SPACE] ALL', 'WALK AWAY TO LEAVE']);
    expect(pileFooter(open, 'NO ROOM', true)).toEqual(['NO ROOM', `${SEARCH_TAP_WORDS} [SPACE] ALL`, 'WALK AWAY TO LEAVE']);
    expect(searchTakeKeys([], true)).toBe('[SPACE] ALL');
  });
});
