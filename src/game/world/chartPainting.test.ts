import { describe, expect, it } from 'vitest';
import { foggedChart, paintChart, tileCells, type ChartSheet } from './chart';
import { packChart, paintPacked } from './chartPainting';
import type { MapLayers, TileLayer } from './tiles';

/** A sheet of two 16x16 tiles: tile 0 red on its left half and clear on its right, tile 1 solid blue. */
function sheet(): ChartSheet {
  const width = 32;
  const data = new Uint8ClampedArray(width * 16 * 4);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 32; x += 1) {
      const at = (y * width + x) * 4;
      if (x < 8) {
        data.set([255, 0, 0, 255], at);
      } else if (x >= 16) {
        data.set([0, 0, 200, 255], at);
      }
    }
  }
  return { firstIndex: 100, columns: 2, rows: 1, width, data };
}

function layer(tiles: number[][], flips?: boolean[][]): TileLayer {
  return { tiles, tints: tiles.map((row) => row.map(() => -1)), flips: flips ?? tiles.map((row) => row.map(() => false)) };
}

describe("THE MAP's pictures painted from a packed place, as a worker paints them", () => {
  // A ragged place: rows of different lengths, a flipped tile, empty cells and
  // every layer in use, so the flat copy has to stand in for each of them.
  const layers = {
    ground: layer([[101, 101, 101], [101, 101]]),
    overlay: layer([[100, -1, 100], [-1, 100, -1]], [[false, false, true], [false, true, false]]),
    detail: layer([[-1, 100, -1]]),
    canopy: layer([[-1, -1, -1], [100, -1, -1]], [[false, false, false], [true, false, false]]),
    brim: layer([[], [-1, -1, 101]]),
  } as unknown as MapLayers;
  const rect = { x: 0, y: 0, width: 3, height: 2 };

  it('are the very pictures the map itself paints', () => {
    const colour = paintChart({ layers }, rect, tileCells([sheet()]));
    const { packed } = packChart(layers, { width: 3, height: 2 }, rect, [sheet()]);
    const painted = paintPacked(packed);
    expect(painted.colour).toEqual(colour);
    expect(painted.fogged).toEqual(foggedChart(colour, rect));
  });

  it("copies the page's sheets rather than handing them over, and hands over the rest", () => {
    const sheets = [sheet()];
    const { packed, transfer } = packChart(layers, { width: 3, height: 2 }, rect, sheets);
    expect(packed.sheets[0].data).not.toBe(sheets[0].data);
    expect(transfer).not.toContain(sheets[0].data.buffer);
    expect(transfer).toContain(packed.layers.ground.tiles.buffer);
    expect(transfer).toContain(packed.sheets[0].data.buffer);
  });
});
