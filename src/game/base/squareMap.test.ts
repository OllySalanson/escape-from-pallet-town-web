import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { SQUARE_MAP, squareMapLines } from './baseMap';
import { CLOUD_BANK_COUNT, cloudBankIndex, isUnderCloud } from './harbourCloud';

/** The board as read once this many banks of the harbour's cloud have lifted. */
const readWith = (lifted: number): string => squareMapLines((tile: GridPosition) => !isUnderCloud(tile, lifted)).join(' ');

/**
 * HARBOUR SQUARE's town map board read out twenty places in four boxes, nearly
 * all of them under the cloud, and split "S.S." from "ANNE.": Bev was
 * overwhelmed by "a map with no picture", Mo stopped after three boxes, and
 * Hana kept one fact of twenty (the usability re-test, 15 Dec 2026).
 */
describe('the town map board on HARBOUR SQUARE', () => {
  it('can first be read once HARBOUR SQUARE is out of the cloud, and then names only what can be walked to', () => {
    const square = cloudBankIndex('bolthole');
    expect(isUnderCloud(SQUARE_MAP, square)).toBe(true);
    expect(isUnderCloud(SQUARE_MAP, square + 1)).toBe(false);
    expect(squareMapLines((tile) => !isUnderCloud(tile, square + 1))).toEqual([
      'HARBOUR SQUARE - a map of THE HARBOUR.',
      'THE RAID ARENA: north, up FOSSIL AVENUE. JOY and THE BOLTHOLE: along KEEPERS’ ROW.',
    ]);
  });

  it('names a place the homecoming its cloud lifts, and one at a time', () => {
    const lab = cloudBankIndex('lab');
    expect(readWith(lab)).not.toContain('OAK');
    expect(readWith(lab + 1)).toContain('OAK: west, on THE QUAY.');
    expect(readWith(cloudBankIndex('workshop') + 1)).toContain('OAK and BROCK: west, on THE QUAY.');
    expect(readWith(cloudBankIndex('long-pier'))).not.toContain('S.S. ANNE');
    expect(readWith(cloudBankIndex('long-pier') + 1)).toContain('THE LONG PIER and the S.S. ANNE: south.');
  });

  it('only ever grows as the cloud goes, and names the whole harbour once it has all gone', () => {
    const words = (text: string): Set<string> => new Set(text.split(/\s+/).map((word) => word.replace(/[.,:]+$/, '')));
    for (let lifted = 2; lifted < CLOUD_BANK_COUNT; lifted += 1) {
      const after = words(readWith(lifted + 1));
      for (const word of words(readWith(lifted))) expect(after.has(word), `${word}, ${lifted} banks lifted`).toBe(true);
    }
    expect(squareMapLines(() => true)).toEqual(SQUARE_MAP.lines);
    // Never a way split over two boxes, and never a box that is a paragraph (Olly, 22 Dec 2026).
    expect(SQUARE_MAP.lines).toEqual([
      'HARBOUR SQUARE - a map of THE HARBOUR.',
      'THE RAID ARENA: north, up FOSSIL AVENUE. JOY and THE BOLTHOLE: along KEEPERS’ ROW.',
      'OAK, BROCK, BILL and the SEAGALLOP: west, on THE QUAY. THE LONG PIER and the S.S. ANNE: south.',
      'THE HARBOUR BOUTIQUE and THE COVE: east, along THE DOCKS.',
      'THE GREEN and THE GREAT LIBRARY: past THE BOLTHOLE.',
      'Past THE GREEN, on THE PROMENADE: the BATTLE ARENA, the GAME CORNER, THE GARDENS and THE POINT.',
    ]);
  });
});
