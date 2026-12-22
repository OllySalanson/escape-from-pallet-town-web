import { chance, DITHER, ink, lerp, smooth, type Picture } from './pixels';

/**
 * The portal's cloud as a film pours it: soft lumps, lit from the top left and
 * snapped to five colours.
 *
 * What a pixel of cloud looks like is worked out once, into two tiles the
 * drift slides about, so all a frame does for each pixel is look it up twice
 * and ask how much cloud is over that place. That is what keeps a whole screen
 * of it moving on a phone.
 */

const TILE = 256;
const WRAP = TILE - 1;

interface CloudTile {
  /** How high the cloud stands here, and how brightly it is lit, each to its share of the whole. */
  readonly height: Float32Array;
  readonly light: Float32Array;
}

/** Noise that meets itself at the tile's edges, as so many lumps across and half as much of twice as many, and so on. */
function noise(firstLumps: number, octaves: number, salt: number): Float32Array {
  const sum = new Float32Array(TILE * TILE);
  let lumps = firstLumps;
  let strength = 1;
  for (let octave = 0; octave < octaves; octave += 1) {
    const corners = Float32Array.from({ length: lumps * lumps }, (_corner, index) => chance(index, salt + octave));
    for (let y = 0; y < TILE; y += 1) {
      const v = (y * lumps) / TILE;
      const top = Math.floor(v) * lumps;
      const below = ((Math.floor(v) + 1) % lumps) * lumps;
      const down = smooth(v - Math.floor(v));
      for (let x = 0; x < TILE; x += 1) {
        const u = (x * lumps) / TILE;
        const left = Math.floor(u);
        const right = (left + 1) % lumps;
        const across = smooth(u - left);
        sum[y * TILE + x] +=
          strength * lerp(lerp(corners[top + left], corners[top + right], across), lerp(corners[below + left], corners[below + right], across), down);
      }
    }
    lumps *= 2;
    strength *= 0.52;
  }
  let low = Infinity;
  let high = -Infinity;
  for (const value of sum) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  return sum.map((value) => (value - low) / (high - low));
}

/** A tile of it, `part` of the whole height: lit where it is higher than what is up and to the left of it. */
function tile(lumps: number, octaves: number, salt: number, part: number, reach: number): CloudTile {
  const height = noise(lumps, octaves, salt);
  const light = new Float32Array(TILE * TILE);
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      const at = y * TILE + x;
      const above = height[((y - reach) & WRAP) * TILE + ((x - reach) & WRAP)];
      light[at] = part * ((height[at] - above) * 2.3 + (height[at] - 0.5) * 1.35);
    }
  }
  return { height: height.map((value) => value * part), light };
}

let tiles: { readonly banks: CloudTile; readonly wisps: CloudTile } | null = null;
/** Made the first time a film wants them, and kept. */
const cloudTiles = (): NonNullable<typeof tiles> => (tiles ??= { banks: tile(3, 5, 11, 0.64, 6), wisps: tile(9, 4, 47, 0.36, 3) });

/** Cloud from its darkest to its brightest. */
export type CloudColours = readonly [number, number, number, number, number];
const colours = (...hex: readonly string[]): CloudColours => hex.map(ink) as unknown as CloudColours;

/** At dusk, and where TEAM PLANET's gold falls on it: gold and never red, which is TEAM ROCKET's. */
export const DUSK_CLOUD = colours('#2b2350', '#483d78', '#7468a8', '#aca2d0', '#e4def4');
export const GOLD_CLOUD = colours('#4c3450', '#8c5c48', '#cc9038', '#f4c850', '#fff2b4');
export const DAY_CLOUD = colours('#6f86c4', '#9db2de', '#c6d5f0', '#e6eefa', '#ffffff');

export interface Pour {
  readonly ms: number;
  /** How much cloud is over a pixel of the screen: 0 for none and 1 for shut. */
  readonly cover: (x: number, y: number) => number;
  /** Where the camera has got to, in pixels of the screen, so the cloud stays on the ground under it. */
  readonly eye?: { readonly x: number; readonly y: number };
  readonly colours?: CloudColours;
  /** Where the light on it is another colour, 0 to 1. */
  readonly lit?: { readonly colours: CloudColours; readonly amount: (x: number, y: number) => number };
  /** How much smaller the lumps are, for a place seen from far up: 2 for one drawn at half its size. */
  readonly fine?: number;
  readonly drift?: number;
}

/** As tall as it is wide would be a wall of it; flattened, it lies down. */
const FLATTENED = 1.35;

/** How far apart the places are that a cover is asked about: what is between is between. */
const ASK = 8;

/** Reads a function of the screen once every `ASK` pixels each way, and answers every pixel out of that. */
function sampled(width: number, height: number, ask: (x: number, y: number) => number): { readonly columns: number; readonly values: Float32Array } {
  const columns = Math.floor((width - 1) / ASK) + 2;
  const rows = Math.floor((height - 1) / ASK) + 2;
  const values = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      values[row * columns + column] = ask(column * ASK, row * ASK);
    }
  }
  return { columns, values };
}

export function pour(to: Picture, { ms, cover, eye = { x: 0, y: 0 }, colours: ground = DUSK_CLOUD, lit, fine = 1, drift = 1 }: Pour): void {
  const { banks, wisps } = cloudTiles();
  const { width, height, data } = to;
  const covers = sampled(width, height, cover);
  const heat = lit ? sampled(width, height, lit.amount) : null;
  const other = lit?.colours ?? ground;
  const seconds = (ms / 1000) * drift;
  const bankX = Math.round(eye.x * fine + seconds * 9);
  const bankY = Math.round(eye.y * fine * FLATTENED + seconds * 2);
  const wispX = Math.round(eye.x * fine - seconds * 7);
  const wispY = Math.round(eye.y * fine * FLATTENED + seconds * 4);
  // A whole screen of this is asked for on a phone, so it goes along in runs of
  // `ASK` pixels: what is over them, and how warm they are, only climbs or falls.
  for (let y = 0; y < height; y += 1) {
    const row = ((y / ASK) | 0) * covers.columns;
    const down = (y % ASK) / ASK;
    const v = (y * fine * FLATTENED) | 0;
    const bankRow = ((v + bankY) & WRAP) * TILE;
    const wispRow = ((v + wispY) & WRAP) * TILE;
    const grains = (y & 7) << 3;
    for (let start = 0, cell = row; start < width; start += ASK, cell += 1) {
      let over = between(covers, cell, down);
      const overStep = (between(covers, cell + 1, down) - over) / ASK;
      if (over <= 0.01 && over + overStep * ASK <= 0.01) {
        continue;
      }
      let warm = heat ? between(heat, cell, down) : 0;
      const warmStep = heat ? (between(heat, cell + 1, down) - warm) / ASK : 0;
      const end = start + ASK < width ? start + ASK : width;
      for (let x = start; x < end; x += 1, over += overStep, warm += warmStep) {
        const bank = bankRow + ((x * fine + bankX) & WRAP);
        const wisp = wispRow + ((x * fine + wispX) & WRAP);
        const depth = over * 1.55 + banks.height[bank] + wisps.height[wisp] - 1.02;
        if (depth <= 0 || over <= 0.01) {
          continue;
        }
        const grain = DITHER[grains | (x & 7)];
        // Its edge is dithered away, a hard edge still.
        if (depth < 0.14 && grain * 0.14 > depth) {
          continue;
        }
        const light = (0.4 + banks.light[bank] + wisps.light[wisp] + (depth < 0.4 ? depth : 0.4) * 0.35) * 4 + grain;
        data[y * width + x] = (warm > grain ? other : ground)[light < 0 ? 0 : light > 4 ? 4 : light | 0];
      }
    }
  }
}

/** What was asked at the head of a cell, part way `down` to the one under it. */
function between({ columns, values }: ReturnType<typeof sampled>, cell: number, down: number): number {
  return values[cell] + (values[cell + columns] - values[cell]) * down;
}
