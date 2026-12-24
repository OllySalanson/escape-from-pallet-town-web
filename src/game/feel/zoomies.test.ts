import { describe, expect, it } from 'vitest';
import { placedPiece } from '../home/arrangement';
import type { GridPosition } from '../movement/gridMovement';
import { roundTheirLegs, ZOOM_TILE_MS, zoomiesWay } from './zoomies';

/** The front room as the key leaves it: the table on its rug, the bed at the rug's corner, the door at the foot. */
const TABLE = placedPiece({ id: 'dining-table', room: 'bolthole', x: 4, y: 3, facing: 0 })!;
const BED: GridPosition = { x: 3, y: 6 };
const DOOR: GridPosition = { x: 7, y: 8 };
const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;
const blocked = (tile: GridPosition): boolean =>
  tile.x < 0 || tile.x > 14 || tile.y < 2 || tile.y > 8 || same(tile, BED) || (tile.x >= 6 && tile.x <= 7 && tile.y >= 4 && tile.y <= 5);
const inside = { x: 7, y: 7 };
const way = zoomiesWay(DOOR, BED, [TABLE], blocked, inside)!;
const steps = (from: GridPosition, path: readonly GridPosition[]): readonly number[] =>
  path.map((tile, at) => Math.abs(tile.x - (path[at - 1] ?? from).x) + Math.abs(tile.y - (path[at - 1] ?? from).y));

describe('the first time it is let into the house', () => {
  it('goes right round the rug and onto its bed, a tile at a time, round the table and never through the player', () => {
    expect(new Set(steps(DOOR, way))).toEqual(new Set([1]));
    expect(way.at(-1)).toEqual(BED);
    expect(way.slice(0, -1).some((tile) => blocked(tile) || same(tile, inside))).toBe(false);
    for (const corner of [{ x: 4, y: 3 }, { x: 9, y: 3 }, { x: 9, y: 6 }]) {
      expect(way.filter((tile) => same(tile, corner))).toHaveLength(2);
    }
    // Quick to watch: over before they have looked round the room.
    expect(way.length * ZOOM_TILE_MS).toBeLessThan(2400);
  });

  it('trots to bed in a room with no rug, or with something stood on the edge of it', () => {
    expect(zoomiesWay(DOOR, BED, [], blocked, inside)).toBeNull();
    expect(zoomiesWay(DOOR, BED, [TABLE], (tile) => blocked(tile) || same(tile, { x: 9, y: 5 }), inside)).toBeNull();
  });

  it('goes round the legs of whoever steps into its way, wherever they step into it, and is on its bed at the end', () => {
    for (const at of way.keys()) {
      for (const ahead of [1, 2, 3, 4]) {
        const [here, rest, legs] = [way[at], way.slice(at + 1), way[at + ahead]];
        if (!legs || same(legs, BED) || same(legs, here)) {
          continue;
        }
        const round = roundTheirLegs(here, rest, [legs], blocked);
        expect(round, `at ${at}, ${ahead} ahead`).not.toBeNull();
        expect(new Set(steps(here, round!))).toEqual(new Set([1]));
        expect(round!.slice(0, 4).some((tile) => same(tile, legs))).toBe(false);
        expect(round!.at(-1)).toEqual(BED);
      }
    }
  });

  it('goes the way it was going with nobody in it', () => {
    expect(roundTheirLegs(way[0], way.slice(1), [{ x: 12, y: 7 }], blocked)).toBeNull();
    expect(roundTheirLegs(way[0], [], [way[0]], blocked)).toBeNull();
  });
});
