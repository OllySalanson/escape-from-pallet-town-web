import { describe, expect, it } from 'vitest';
import { getWorldMap } from '../worldMap';
import type { ChartSheet } from './chart';
import { groundPatch, PATCH_FADE, patchShows, type PatchFrame } from './groundPatch';
import type { TileLayer } from './tiles';

const FRAME: PatchFrame = { width: 112, height: 64, middle: 44 };

/** Two tiles: 100 solid green, and 101 red on its left half and clear on its right. */
function sheet(): ChartSheet {
  const data = new Uint8ClampedArray(32 * 16 * 4);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 32; x += 1) {
      if (x < 16) data.set([0, 200, 0, 255], (y * 32 + x) * 4);
      else if (x < 24) data.set([255, 0, 0, 255], (y * 32 + x) * 4);
    }
  }
  return { firstIndex: 100, columns: 2, rows: 1, width: 32, data };
}

const layer = (put: (x: number, y: number) => number, flipped = false): TileLayer => {
  const grid = <T,>(of: (x: number, y: number) => T): T[][] => Array.from({ length: 20 }, (_, y) => Array.from({ length: 20 }, (__, x) => of(x, y)));
  return { tiles: grid(put), tints: grid(() => -1), flips: grid(() => flipped) };
};
const none = layer(() => -1);
const fell = { x: 9, y: 8 };
const layers = (flipped = false) => ({ ground: layer(() => 100), overlay: layer((x, y) => (x === fell.x && y === fell.y ? 101 : -1), flipped), detail: none, canopy: none, brim: none });
const at = ({ data, width }: { data: Uint8ClampedArray; width: number }, x: number, y: number): number[] => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];

describe('the ground where a raid was lost', () => {
  it('stands the tile they fell on in the middle, at the size a raid draws it', () => {
    const patch = groundPatch(layers(), [sheet()], fell, FRAME);
    const left = FRAME.width / 2 - 8;
    const top = FRAME.middle - 8;
    expect(at(patch, left, top)).toEqual([255, 0, 0, 255]);
    expect(at(patch, left + 7, top + 15)).toEqual([255, 0, 0, 255]);
    // The clear half shows the ground under it, and so does the next tile along.
    expect(at(patch, left + 8, top)).toEqual([0, 200, 0, 255]);
    expect(at(patch, left - 1, top)).toEqual([0, 200, 0, 255]);
  });

  it('draws a tile the map turns left for right turned', () => {
    const patch = groundPatch(layers(true), [sheet()], fell, FRAME);
    expect(at(patch, FRAME.width / 2 - 8, FRAME.middle)).toEqual([0, 200, 0, 255]);
    expect(at(patch, FRAME.width / 2 + 7, FRAME.middle)).toEqual([255, 0, 0, 255]);
  });

  it('is whole in the middle and broken away at its edges, never a line', () => {
    const shown = (x: number): number => Array.from({ length: FRAME.height - PATCH_FADE * 2 }, (_, y) => patchShows(x, y + PATCH_FADE, FRAME)).filter(Boolean).length;
    expect(shown(0)).toBeLessThan(shown(PATCH_FADE / 2));
    expect(shown(PATCH_FADE / 2)).toBeLessThan(shown(PATCH_FADE));
    expect(shown(PATCH_FADE)).toBe(FRAME.height - PATCH_FADE * 2);
    expect(patchShows(0, 0, FRAME)).toBe(false);
  });

  it('draws what there is of a place at the very edge of its map', () => {
    const map = getWorldMap('greystone-vale');
    const patch = groundPatch(map.layers, [sheet()], { x: 0, y: 0 }, FRAME);
    expect(patch.data).toHaveLength(FRAME.width * FRAME.height * 4);
    expect(at(patch, 20, 20)[3]).toBe(0);
  });
});
