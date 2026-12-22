import { describe, expect, it } from 'vitest';
import {
  FRESH_SEARCH,
  SEARCH_OPEN_MS,
  SEARCH_ROWS,
  cacheEmptied,
  pieceSearchMs,
  piecesRevealed,
  piecesToTake,
  searchDurationMs,
  searchFinished,
  searchOn,
  searchPieces,
  searchRows,
  searchFooter,
  takePiece,
  openedCacheLine,
  isPrizeFind,
} from './cacheSearch';
import { MAP_FILE_LANDMARKS } from './mapFile';
import { WORLD_POIS } from './pois';
import { trainersOn } from './mapTrainers';
import { HUNTER_KITS, kitFor, rollBagContents } from './trainerBags';

const HIDE = searchPieces(MAP_FILE_LANDMARKS.hide.reward);
const STRONGROOM = searchPieces(MAP_FILE_LANDMARKS.strongroom.reward);

describe('searching a cache', () => {
  it('pieces a cache out a unit at a time, and pays exactly what it held', () => {
    // "A crate that has two Poke Balls" is two things to find.
    expect(HIDE.map((piece) => piece.itemId)).toEqual(['poke-ball', 'poke-ball']);
    for (const poi of WORLD_POIS) {
      const pieces = searchPieces(poi.reward);
      for (const { itemId, quantity } of poi.reward) {
        expect(pieces.filter((piece) => piece.itemId === itemId)).toHaveLength(
          poi.reward.filter((row) => row.itemId === itemId).reduce((sum, row) => sum + row.quantity, 0),
        );
        expect(quantity).toBeGreaterThan(0);
      }
    }
  });

  it('shows nothing until the lid is up, then one piece at a time', () => {
    expect(piecesRevealed(HIDE, 0)).toBe(0);
    expect(piecesRevealed(HIDE, SEARCH_OPEN_MS)).toBe(0);
    const first = SEARCH_OPEN_MS + pieceSearchMs(HIDE[0]);
    expect(piecesRevealed(HIDE, first - 1)).toBe(0);
    expect(piecesRevealed(HIDE, first)).toBe(1);
    expect(piecesRevealed(HIDE, searchDurationMs(HIDE))).toBe(2);
  });

  it('is quick for a small cache, longer for a big one, and never a chore', () => {
    expect(searchDurationMs(HIDE)).toBeLessThanOrEqual(1_600);
    expect(searchDurationMs(STRONGROOM)).toBeGreaterThan(searchDurationMs(HIDE) * 2);
    // The biggest cache in the game, shipped or drawn by a maker, is under five seconds.
    const every = [...WORLD_POIS.map((poi) => poi.reward), ...Object.values(MAP_FILE_LANDMARKS).map((kind) => kind.reward)];
    for (const reward of every) {
      expect(searchDurationMs(searchPieces(reward))).toBeLessThanOrEqual(5_000);
    }
    // A bigger thing takes longer to turn up than a small one.
    const crate = searchPieces([{ itemId: 'parts-crate', quantity: 1 }])[0];
    const potion = searchPieces([{ itemId: 'potion', quantity: 1 }])[0];
    expect(pieceSearchMs(crate)).toBeGreaterThan(pieceSearchMs(potion));
  });

  it('lets a piece be taken only once it has come to light, and only once', () => {
    let state = searchOn(FRESH_SEARCH, HIDE, SEARCH_OPEN_MS + pieceSearchMs(HIDE[0]));
    expect(takePiece(state, HIDE, 1)).toBeNull();
    state = takePiece(state, HIDE, 0)!;
    expect(state.taken).toEqual([0]);
    expect(takePiece(state, HIDE, 0)).toBeNull();
    expect(piecesToTake(state, HIDE)).toEqual([]);
    expect(cacheEmptied(state, HIDE)).toBe(false);
  });

  it('carries on where it stopped, and never past the end', () => {
    const half = searchOn(FRESH_SEARCH, STRONGROOM, 1_000);
    const resumed = searchOn(half, STRONGROOM, 100_000);
    expect(resumed.searchedMs).toBe(searchDurationMs(STRONGROOM));
    expect(searchFinished(resumed, STRONGROOM)).toBe(true);
    // Unchanged state is the same object, so a frame with nothing new redraws nothing.
    expect(searchOn(resumed, STRONGROOM, 16)).toBe(resumed);
  });

  it('is spent once every piece is taken, whatever order they went in', () => {
    let state = searchOn(FRESH_SEARCH, HIDE, searchDurationMs(HIDE));
    state = takePiece(state, HIDE, 1)!;
    state = takePiece(state, HIDE, 0)!;
    expect(cacheEmptied(state, HIDE)).toBe(true);
  });

  it('says what has come to light by name and number, and keeps the rest a question', () => {
    const rows = searchRows(searchOn(FRESH_SEARCH, HIDE, SEARCH_OPEN_MS + pieceSearchMs(HIDE[0])), HIDE);
    // Two Poke Balls are one row: the first by name, the second still being searched for.
    expect(rows.map((row) => [row.key, row.text, row.status])).toEqual([['1', 'POKÉ BALL', 'found']]);
    expect(searchRows(searchOn(FRESH_SEARCH, HIDE, 10_000), HIDE).map((row) => [row.key, row.text])).toEqual([['1', 'POKÉ BALL x2']]);
    const taken = searchRows(takePiece(searchOn(FRESH_SEARCH, HIDE, 10_000), HIDE, 0)!, HIDE);
    expect(taken.map((row) => [row.key, row.text, row.status, row.takes])).toEqual([['1', 'POKÉ BALL', 'found', [1]]]);
    expect(searchRows(FRESH_SEARCH, STRONGROOM).slice(1).every((row) => row.text === '???')).toBe(true);
  });

  it('gives every row room for each way it will read, so the panel never jumps as a thing is taken', () => {
    const states = [FRESH_SEARCH, searchOn(FRESH_SEARCH, HIDE, SEARCH_OPEN_MS + pieceSearchMs(HIDE[0])), searchOn(FRESH_SEARCH, HIDE, 10_000)];
    const allTaken = takePiece(takePiece(searchOn(FRESH_SEARCH, HIDE, 10_000), HIDE, 0)!, HIDE, 1)!;
    const said = [...states, allTaken].map((state) => searchRows(state, HIDE)[0]);
    expect(said.map((row) => row.text)).toEqual(['SEARCHING.', 'POKÉ BALL', 'POKÉ BALL x2', 'POKÉ BALL x2 - TAKEN']);
    // Each row it was, keys and all, is no longer than one of the words it made room for from the start.
    const room = said[0].room.map((words) => (words.key ? `[${words.key}] ${words.text}` : words.text));
    for (const row of said) {
      const words = row.key ? `[${row.key}] ${row.text}` : row.text;
      expect(Math.max(...room.map((each) => each.length))).toBeGreaterThanOrEqual(words.length);
    }
    expect(room).toContain('POKÉ BALL x2 - TAKEN');
  });

  it('says money as one sum as it comes to light, as the line that hands it over does (the missions tester, 6 Dec 2026)', () => {
    const purse = searchPieces([{ itemId: 'money', quantity: 10 }]);
    const after = (pieces: number) => searchRows(searchOn(FRESH_SEARCH, purse, SEARCH_OPEN_MS + pieceSearchMs(purse[0]) * pieces), purse);
    expect(after(1)[0].text).toBe('₽1');
    expect(after(3)[0].text).toBe('₽3');
    expect(after(10)[0].text).toBe('₽10');
    const allTaken = purse.reduce((state, _, index) => takePiece(state, purse, index)!, searchOn(FRESH_SEARCH, purse, 10_000));
    expect(searchRows(allTaken, purse)[0].text).toBe('₽10 - TAKEN');
  });
});

describe('a cache opened and left', () => {
  it('says what is still inside it rather than that it was searched', () => {
    expect(openedCacheLine(1)).toBe('OPENED: 1 STILL INSIDE');
    expect(openedCacheLine(2)).not.toMatch(/SEARCHED/);
  });

  it("names a bag's rare find and its treasure as they come to light, and inks them apart", () => {
    const bag = searchPieces([
      { itemId: 'potion', quantity: 1 },
      { itemId: 'ranger-pack', quantity: 1, find: 'treasure' },
    ]);
    expect(bag.map(isPrizeFind)).toEqual([false, true]);
    expect(isPrizeFind(searchPieces([{ itemId: 'repel', quantity: 1, find: 'uncommon' }])[0])).toBe(false);
    expect(searchRows({ searchedMs: 0, taken: [] }, bag).map((row) => row.prize)).toEqual([undefined, undefined]);
    const rows = searchRows({ searchedMs: searchDurationMs(bag), taken: [] }, bag);
    expect(rows[1]).toMatchObject({ text: 'RANGER PACK - TREASURE!', prize: 'treasure' });
    expect(rows[0].prize).toBeUndefined();
  });

  it('lists a pair as one thing with how many, never the find and then a plain copy of it', () => {
    // The captain, 3 Dec 2026: "a repel, a rare find, and then another repel right afterwards".
    const pair = searchPieces([
      { itemId: 'oran-berry', quantity: 1 },
      { itemId: 'lockpick', quantity: 2, find: 'rare' },
    ]);
    expect(pair.map(isPrizeFind)).toEqual([false, true, false]);
    const whole = { searchedMs: searchDurationMs(pair), taken: [] };
    const rows = searchRows(whole, pair);
    expect(rows.map((row) => [row.key, row.text, row.prize, row.takes])).toEqual([
      ['1', 'ORAN BERRY', undefined, [0]],
      ['2', 'LOCKPICK x2 - RARE FIND', 'rare', [1, 2]],
    ]);
    expect(searchFooter(whole, pair, false, null)[0]).toBe('[1-2] take · [SPACE] take all');
    // The count goes up as the rest of it comes to light, and the prize is named the moment it does.
    const firstOfPair = { searchedMs: SEARCH_OPEN_MS + pieceSearchMs(pair[0]) + pieceSearchMs(pair[1]), taken: [] };
    expect(searchRows(firstOfPair, pair)[1]).toMatchObject({ text: 'LOCKPICK - RARE FIND', takes: [1] });
    // One taken leaves the other on the same row; both taken strike the row through.
    expect(searchRows({ ...whole, taken: [1] }, pair)[1]).toMatchObject({ key: '2', text: 'LOCKPICK - RARE FIND', takes: [2] });
    expect(searchRows({ ...whole, taken: [1, 2] }, pair)[1]).toMatchObject({ key: null, text: 'LOCKPICK x2 - TAKEN', status: 'taken' });
  });

  it('never lists one thing on two rows, in any cache or any bag, and its rows take every piece', () => {
    const owners = [
      ...trainersOn('greystone-vale').map((encounter) => ({
        id: encounter.trainer.id,
        name: encounter.trainer.name,
        kit: kitFor(encounter.design),
        standing: 'newcomer' as const,
      })),
      ...Object.entries(HUNTER_KITS).map(([id, kit]) => ({ id: `hunter-${id}`, name: id, kit, standing: 'hunter' as const })),
    ];
    const bags = owners.flatMap((owner) => Array.from({ length: 20 }, (_seed, seed) => rollBagContents(owner, seed * 7919)?.reward ?? []));
    for (const reward of [...WORLD_POIS.map((poi) => poi.reward), ...bags]) {
      const pieces = searchPieces(reward);
      const rows = searchRows({ searchedMs: searchDurationMs(pieces), taken: [] }, pieces);
      const named = rows.map((row) => row.itemId);
      expect(new Set(named).size).toBe(named.length);
      if (rows.length < SEARCH_ROWS) {
        expect(rows.flatMap((row) => row.takes)).toEqual(pieces.map((_piece, index) => index));
      }
    }
  });
});
