import {
  CHART_LAYERS,
  foggedChart,
  paintChart,
  tileCells,
  type ChartLayer,
  type ChartPicture,
  type ChartRect,
  type ChartSheet,
} from './chart';
import type { MapLayers } from './tiles';

/**
 * THE MAP's two pictures of a place - in colour, and under fog - painted off
 * the main thread (`ui/chartWorker.ts`).
 *
 * Painting Greystone Vale's are some 300 milliseconds of arithmetic over 2.4
 * million cells, and on the main thread the first M of a raid froze the screen
 * for that long (6 Dec 2026, `frameSurvey.mjs --only=switches`). A worker is
 * handed the place flat - each layer one typed array, its rows views of it - so
 * the hand-over is a copy of buffers rather than a clone of 1.5 million numbers
 * in arrays, and hands back the pictures' buffers outright.
 */

/** One layer, flat: `width` tiles a row, -1 where nothing is drawn, and 1 where a tile is flipped. */
export interface PackedLayer {
  readonly tiles: Int32Array<ArrayBuffer>;
  readonly flips: Uint8Array<ArrayBuffer>;
}

/** Everything a worker needs to paint a place's chart. */
export interface PackedChart {
  readonly width: number;
  readonly height: number;
  readonly rect: ChartRect;
  readonly layers: Readonly<Record<(typeof CHART_LAYERS)[number], PackedLayer>>;
  readonly sheets: readonly ChartSheet[];
}

/** A place's two pictures. */
export interface PaintedPictures {
  readonly colour: ChartPicture;
  readonly fogged: ChartPicture;
}

/** The place and its sheets, flat, and the buffers to hand over rather than copy. */
export function packChart(
  layers: Pick<MapLayers, (typeof CHART_LAYERS)[number]>,
  size: { readonly width: number; readonly height: number },
  rect: ChartRect,
  sheets: readonly ChartSheet[],
): { readonly packed: PackedChart; readonly transfer: ArrayBuffer[] } {
  const { width, height } = size;
  const flat = (layer: Pick<MapLayers, 'ground'>['ground']): PackedLayer => {
    const tiles = new Int32Array(width * height).fill(-1);
    const flips = new Uint8Array(width * height);
    for (let y = 0; y < height; y += 1) {
      const row = layer.tiles[y];
      const flipped = layer.flips[y];
      if (!row) {
        continue;
      }
      for (let x = 0; x < width; x += 1) {
        tiles[y * width + x] = row[x] ?? -1;
        flips[y * width + x] = flipped?.[x] ? 1 : 0;
      }
    }
    return { tiles, flips };
  };
  const packedLayers = Object.fromEntries(CHART_LAYERS.map((name) => [name, flat(layers[name])])) as PackedChart['layers'];
  // The sheets are copied, not handed over: the page keeps its own for the next place.
  const packedSheets = sheets.map((sheet) => ({ ...sheet, data: new Uint8ClampedArray(sheet.data) }));
  return {
    packed: { width, height, rect, layers: packedLayers, sheets: packedSheets },
    transfer: [
      ...CHART_LAYERS.flatMap((name) => [packedLayers[name].tiles.buffer, packedLayers[name].flips.buffer]),
      ...packedSheets.map((sheet) => sheet.data.buffer),
    ],
  };
}

/** Paints a packed place: what the worker runs, and what runs in its place where there are no workers. */
export function paintPacked(packed: PackedChart): PaintedPictures {
  const rows = (layer: PackedLayer): ChartLayer => {
    const tiles: Int32Array[] = [];
    const flips: Uint8Array[] = [];
    for (let y = 0; y < packed.height; y += 1) {
      tiles.push(layer.tiles.subarray(y * packed.width, (y + 1) * packed.width));
      flips.push(layer.flips.subarray(y * packed.width, (y + 1) * packed.width));
    }
    return { tiles, flips };
  };
  const layers = Object.fromEntries(CHART_LAYERS.map((name) => [name, rows(packed.layers[name])])) as Record<
    (typeof CHART_LAYERS)[number],
    ChartLayer
  >;
  const colour = paintChart({ layers }, packed.rect, tileCells(packed.sheets));
  return { colour, fogged: foggedChart(colour, packed.rect) };
}
