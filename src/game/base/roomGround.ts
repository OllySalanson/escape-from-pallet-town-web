import { dithered, scatter } from './arenaHall';
import type { Box, Feet } from './roomMeasures';

/**
 * The ground a painted room stands on, a pixel at a time: the very tile under
 * the player with a light on it, the shade under whoever is stood there, and
 * boards for where no ground can be read. The raid's bag, LEARN A MOVE, FAVOURS
 * and SETTINGS are each on it. Phaser-free.
 */

export type Rgb = readonly [number, number, number];

/** A tile of the map, sixteen pixels square, four bytes a pixel. */
export type GroundTile = Uint8ClampedArray;
export const GROUND_TILE = 16;

/** A pool of light on the ground, and the picture it is in. */
export interface LitGround {
  readonly width: number;
  readonly height: number;
  /** All that is lit. */
  readonly light: Box;
  /** The ground goes from edge to edge, with nothing of the place round it. */
  readonly whole: boolean;
}

/** How far out of the light a point is: 0 in the middle of it, 1 where it is gone. It is fuller than a ring, as they stand along the sides of it. */
function outOfTheLight({ width, height, light, whole }: LitGround, x: number, y: number): number {
  const across = Math.abs(x + 0.5 - (light.x + light.width / 2)) / (whole ? width * 0.8 : light.width / 2 + 12);
  const down = Math.abs(y + 0.5 - (light.y + light.height / 2)) / (whole ? height * 0.72 : light.height / 2 + 22);
  return Math.cbrt(across ** 3 + down ** 3);
}

export type Put = (x: number, y: number, ink: Rgb) => void;

export const putInto =
  (into: Uint8ClampedArray, { width, height }: { readonly width: number; readonly height: number }): Put =>
  (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return;
    }
    const at = (y * width + x) * 4;
    into[at] = r;
    into[at + 1] = g;
    into[at + 2] = b;
    into[at + 3] = 255;
  };

/** Grass, for where the ground cannot be read. */
const PLAIN: Rgb = [112, 200, 120];
/** How bright the ground is from the dark at the edge to the middle of the light. */
const LIGHT = [0.3, 0.44, 0.6, 0.76, 0.9, 1, 1.06] as const;

/** The ground somebody is on with a light on it, made of the very tile under them. What is left clear is whatever was there before. */
export function paintLitGround(into: Uint8ClampedArray, lit: LitGround, tile?: GroundTile): void {
  const { width, height, whole } = lit;
  const put = putInto(into, lit);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const out = outOfTheLight(lit, x, y);
      // Its edge breaks up, as the light in the hall does, rather than being cut round.
      if (!whole && (out >= 1 || (out > 0.8 && !dithered((1 - out) / 0.2, x, y)))) {
        continue;
      }
      const from = ((y % GROUND_TILE) * GROUND_TILE + (x % GROUND_TILE)) * 4;
      const ink: Rgb = tile && tile[from + 3] > 0 ? [tile[from], tile[from + 1], tile[from + 2]] : PLAIN;
      const level = Math.max(0, Math.min(LIGHT.length - 1.001, (1 - out * 0.86) * (LIGHT.length - 1) + 0.6 + (scatter(x >> 1, y >> 1) - 0.5) * 0.3));
      const by = LIGHT[Math.floor(level) + (dithered(level - Math.floor(level), x, y) ? 1 : 0)];
      put(x, y, [Math.min(255, ink[0] * by), Math.min(255, ink[1] * by), Math.min(255, ink[2] * by)]);
    }
  }
}

/** The shade under somebody or something stood on it, `wide` pixels out each way from their feet. */
export function shadeUnder(into: Uint8ClampedArray, { width, height }: Pick<LitGround, 'width' | 'height'>, feet: Feet, wide: number): void {
  for (let y = -2; y <= 2; y += 1) {
    for (let x = -wide; x <= wide; x += 1) {
      const [px, py] = [Math.round(feet.x) + x, Math.round(feet.y) - 1 + y];
      const out = (x / wide) ** 2 + (y / 2.4) ** 2;
      if (px < 0 || py < 0 || px >= width || py >= height || out > 1 || (out > 0.75 && !dithered(0.5, px, py))) {
        continue;
      }
      const at = (py * width + px) * 4;
      into[at] *= 0.6;
      into[at + 1] *= 0.58;
      into[at + 2] *= 0.66;
    }
  }
}

const INK: Rgb = [34, 29, 30];
const WHITE: Rgb = [255, 255, 255];
/** So much of the other in the one. */
export const mixed = (one: Rgb, other: Rgb, share: number): Rgb => [0, 1, 2].map((at) => Math.round(one[at] + (other[at] - one[at]) * share)) as unknown as Rgb;

/** Boards, for a room at base, whose own floor is not to hand under a screen. */
export function floorboards(): GroundTile {
  const tile = new Uint8ClampedArray(GROUND_TILE * GROUND_TILE * 4);
  const boards: readonly Rgb[] = [[168, 116, 72], [152, 104, 64]];
  for (let y = 0; y < GROUND_TILE; y += 1) {
    for (let x = 0; x < GROUND_TILE; x += 1) {
      const board = y >> 3;
      const along = (x + board * 7) % GROUND_TILE;
      // Long boards with no joints in them: a joint every sixteen pixels is a wall of bricks.
      const grain = (y % 8 === 2 && along > 3 && along < 12) || (y % 8 === 5 && (along < 5 || along > 13));
      const ink = y % 8 === 7 ? [116, 76, 50] : y % 8 === 0 ? mixed(boards[board], WHITE, 0.14) : grain ? mixed(boards[board], INK, 0.1) : boards[board];
      tile.set([...ink, 255], (y * GROUND_TILE + x) * 4);
    }
  }
  return tile;
}
