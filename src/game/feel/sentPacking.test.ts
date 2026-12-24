import { describe, expect, it } from 'vitest';
import { FLAT_MS, OFF_AT_MS, PACKING_TILE_MS, SEES_MS, UP_MS, packingAt } from './sentPacking';

describe('a guard beaten, on its way', () => {
  it('is on its back, up, sees who it is, gets nowhere, and is off, in that order', () => {
    const seen = Array.from({ length: OFF_AT_MS + 200 }, (_each, ms) => packingAt(ms, null).doing);
    expect(seen.filter((doing, at) => doing !== seen[at - 1])).toEqual(['flat', 'up', 'sees', 'whirs', 'runs']);
  });

  it('kicks its legs on its back, and is the right way up before it lands', () => {
    expect(new Set(Array.from({ length: FLAT_MS }, (_each, ms) => packingAt(ms, null).pose))).toEqual(new Set([0, 1]));
    expect(packingAt(FLAT_MS + UP_MS * 0.4, null)).toMatchObject({ onItsBack: true });
    expect(packingAt(FLAT_MS + UP_MS * 0.6, null)).toMatchObject({ onItsBack: false });
    expect(packingAt(FLAT_MS + UP_MS / 2, null).lift).toBe(9);
    expect(packingAt(FLAT_MS + UP_MS + SEES_MS / 2, null)).toEqual({ doing: 'sees', pose: 0, lift: 0, onItsBack: false, steps: 0 });
  });

  it.each([0, 100, FLAT_MS + 40, OFF_AT_MS - 1])('is off there and then, its line read at %i ms', (readAt) => {
    expect(packingAt(readAt, readAt)).toMatchObject({ doing: 'runs', steps: 0, lift: 0, onItsBack: false });
    expect(packingAt(readAt + PACKING_TILE_MS * 4, readAt).steps).toBeCloseTo(4);
  });

  it('is not held back by a line read late', () => {
    expect(packingAt(OFF_AT_MS + PACKING_TILE_MS * 3, 9000)).toEqual(packingAt(OFF_AT_MS + PACKING_TILE_MS * 3, null));
  });
});
