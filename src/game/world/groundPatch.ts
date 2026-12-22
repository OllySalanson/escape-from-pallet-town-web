import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { CHART_LAYERS, type ChartLayer, type ChartPicture, type ChartSheet } from './chart';

/**
 * The ground round one tile of a map, at the size a raid draws it: the very
 * place a lost raid ended, for its card to lay the player's bag on
 * (`run/lossMoment.ts`). THE MAP's picture (`world/chart.ts`) is the same
 * tiles a quarter the size, which is a place seen from the sky; this is the
 * place as they last stood in it.
 *
 * Its edges break up into whole pixels rather than stopping at a line, so it
 * is an island of light on the dark round it, as the cloud closing over the
 * vale leaves one.
 */
export interface PatchFrame {
  readonly width: number;
  readonly height: number;
  /** How far down the picture the middle of the tile stands. */
  readonly middle: number;
}

/** How many pixels in from its edge the ground is whole. */
export const PATCH_FADE = 12;

/** An ordered dither, four by four: how deep into the fade a pixel has to be to be drawn. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/** Whether a pixel of the patch is ground, or broken away to the dark round it. */
export function patchShows(x: number, y: number, { width, height }: PatchFrame): boolean {
  const across = Math.max(0, PATCH_FADE - Math.min(x, width - 1 - x));
  const down = Math.max(0, PATCH_FADE - Math.min(y, height - 1 - y));
  const within = 1 - Math.hypot(across, down) / PATCH_FADE;
  return within > (DITHER[(y % 4) * 4 + (x % 4)] + 0.5) / DITHER.length;
}

/** The ground round `tile`, every layer that is drawn there and nothing that walks. */
export function groundPatch(
  layers: Readonly<Record<(typeof CHART_LAYERS)[number], ChartLayer>>,
  sheets: readonly ChartSheet[],
  tile: GridPosition,
  frame: PatchFrame,
): ChartPicture {
  const { width, height, middle } = frame;
  const data = new Uint8ClampedArray(width * height * 4);
  const left = tile.x * TILE_SIZE + TILE_SIZE / 2 - Math.floor(width / 2);
  const top = tile.y * TILE_SIZE + TILE_SIZE / 2 - middle;
  for (let y = 0; y < height; y += 1) {
    const mapY = top + y;
    const row = Math.floor(mapY / TILE_SIZE);
    for (let x = 0; x < width; x += 1) {
      if (!patchShows(x, y, frame)) {
        continue;
      }
      const mapX = left + x;
      const column = Math.floor(mapX / TILE_SIZE);
      const to = (y * width + x) * 4;
      for (const name of CHART_LAYERS) {
        const index = layers[name].tiles[row]?.[column];
        const sheet = index === undefined || index < 0 ? undefined : sheets.find((each) => index >= each.firstIndex && index < each.firstIndex + each.columns * each.rows);
        if (index === undefined || !sheet) {
          continue;
        }
        const at = index - sheet.firstIndex;
        const inX = mapX - column * TILE_SIZE;
        const inY = mapY - row * TILE_SIZE;
        const sheetX = (at % sheet.columns) * TILE_SIZE + (layers[name].flips[row]?.[column] ? TILE_SIZE - 1 - inX : inX);
        const sheetY = Math.floor(at / sheet.columns) * TILE_SIZE + inY;
        const from = (sheetY * sheet.width + sheetX) * 4;
        const cover = sheet.data[from + 3] / 255;
        if (cover === 0) {
          continue;
        }
        for (let channel = 0; channel < 3; channel += 1) {
          data[to + channel] = Math.round(data[to + channel] * (1 - cover) + sheet.data[from + channel] * cover);
        }
        data[to + 3] = 255;
      }
    }
  }
  return { width, height, data };
}
