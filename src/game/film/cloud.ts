import { chance, clamp, DITHER, ink, lerp, smooth, type Picture } from './pixels';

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

/** 1, in the whole numbers a pour is summed in. */
const ONE_BITS = 12;
const ONE = 1 << ONE_BITS;
/** What a light is kept above nought by, so the two halves of a cell never touch. */
const LIFT = 3 * ONE;
/**
 * How high the cloud stands here and how brightly it is lit, each to its share
 * of the whole: the height in the top half of the number and the light, `LIFT`
 * up, in the bottom, so one sum adds both.
 */
type CloudTile = Int32Array;

/** Noise that meets itself at the tile's edges, as so many lumps across and half as much of twice as many, and so on: a size of lump a step. */
function* noise(firstLumps: number, octaves: number, salt: number): Generator<void, Float32Array> {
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
    yield;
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
function* tile(lumps: number, octaves: number, salt: number, part: number, reach: number): Generator<void, CloudTile> {
  const height = yield* noise(lumps, octaves, salt);
  const light = new Float32Array(TILE * TILE);
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      const at = y * TILE + x;
      const above = height[((y - reach) & WRAP) * TILE + ((x - reach) & WRAP)];
      light[at] = part * ((height[at] - above) * 2.3 + (height[at] - 0.5) * 1.35);
    }
  }
  return Int32Array.from(height, (value, at) => (Math.round(value * part * ONE) << 16) | clamp(Math.round(light[at] * ONE) + LIFT, 0, 2 * LIFT));
}

let tiles: { readonly banks: CloudTile; readonly wisps: CloudTile } | null = null;
/**
 * What every pour of it looks up, got ready a sliver at a time for whoever has
 * a frame to keep: made once, and kept.
 */
export function* cloudInSteps(): Generator<void, NonNullable<typeof tiles>> {
  if (!tiles) {
    const banks = yield* tile(3, 5, 11, 0.64, 6);
    tiles = { banks, wisps: yield* tile(9, 4, 47, 0.36, 3) };
  }
  return tiles;
}

function cloudTiles(): NonNullable<typeof tiles> {
  if (tiles) {
    return tiles;
  }
  const steps = cloudInSteps();
  let step = steps.next();
  while (!step.done) {
    step = steps.next();
  }
  return step.value;
}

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

/** What the two tiles have to stand higher than before there is any cloud. */
const GROUND = 1.02 * ONE;
/** Under this there is no cloud at all, whatever the tiles say. */
const BARE = 0.01 * 1.55 * ONE - GROUND;
/** How deep its dithered edge is, and how deep it is as bright as it gets. */
const EDGE = Math.round(0.14 * ONE);
const DEEP = Math.round(0.4 * ONE);
const LIGHT = Math.round(0.4 * ONE) - 2 * LIFT;
const GRAINS = Int32Array.from(DITHER, (grain) => Math.round(grain * ONE));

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
  const bankColumns = new Int32Array(width);
  const wispColumns = new Int32Array(width);
  for (let x = 0; x < width; x += 1) {
    bankColumns[x] = (x * fine + bankX) & WRAP;
    wispColumns[x] = (x * fine + wispX) & WRAP;
  }
  // A whole screen of this is asked for on a phone, so it is sums in whole
  // numbers, `ONE` to 1, and it goes along in runs of `ASK` pixels: what is
  // over them, and how warm they are, only climbs or falls.
  const plain = Uint32Array.from(ground);
  const lights = Uint32Array.from(other);
  for (let y = 0; y < height; y += 1) {
    const row = ((y / ASK) | 0) * covers.columns;
    const down = (y % ASK) / ASK;
    const v = (y * fine * FLATTENED) | 0;
    const bankRow = ((v + bankY) & WRAP) * TILE;
    const wispRow = ((v + wispY) & WRAP) * TILE;
    const grains = (y & 7) << 3;
    for (let start = 0, cell = row; start < width; start += ASK, cell += 1) {
      const from = between(covers, cell, down);
      const to = between(covers, cell + 1, down);
      if (from <= 0.01 && to <= 0.01) {
        continue;
      }
      let over = (from * 1.55 * ONE - GROUND) | 0;
      const overStep = (((to - from) * 1.55 * ONE) / ASK) | 0;
      let warm = heat ? (between(heat, cell, down) * ONE) | 0 : 0;
      const warmStep = heat ? (((between(heat, cell + 1, down) - between(heat, cell, down)) * ONE) / ASK) | 0 : 0;
      const end = start + ASK < width ? start + ASK : width;
      for (let x = start, at = y * width + start; x < end; x += 1, at += 1, over += overStep, warm += warmStep) {
        // Both tiles' heights are summed in the top half of this, and both their lights in the bottom.
        const both = banks[bankRow + bankColumns[x]] + wisps[wispRow + wispColumns[x]];
        const depth = over + (both >>> 16);
        if (depth <= 0 || over <= BARE) {
          continue;
        }
        const grain = GRAINS[grains | (x & 7)];
        // Its edge is dithered away, a hard edge still.
        if (depth < EDGE && grain * EDGE > depth * ONE) {
          continue;
        }
        const light = ((LIGHT + (both & 0xffff) + (((depth < DEEP ? depth : DEEP) * 359) >> 10)) * 4 + grain) >> ONE_BITS;
        data[at] = (warm > grain ? lights : plain)[light < 0 ? 0 : light > 4 ? 4 : light];
      }
    }
  }
}

/** What was asked at the head of a cell, part way `down` to the one under it. */
function between({ columns, values }: ReturnType<typeof sampled>, cell: number, down: number): number {
  return values[cell] + (values[cell + columns] - values[cell]) * down;
}
