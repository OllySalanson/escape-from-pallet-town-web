import { describe, expect, it } from 'vitest';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { ledgeMark, watchTileMark } from './groundMarks';
import type { PaintedPicture } from './minimap';

type Rgb = readonly [number, number, number];

/** A rect laid in a tile, as a Graphics' `fillStyle` then `fillRect` laid it. */
interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly ink: number;
  readonly alpha: number;
}

/** A sand road, a lawn and a dark floor. */
const GROUNDS: readonly Rgb[] = [
  [0xe0, 0xc8, 0x90],
  [0x70, 0xc0, 0x60],
  [0x20, 0x30, 0x40],
];

/** The rects laid on plain ground one at a time, each over what is under it: the screen before the marks were pictures. */
function drawnOnto(ground: Rgb, rects: readonly Rect[]): Rgb[] {
  const pixels: Rgb[] = Array.from({ length: TILE_SIZE * TILE_SIZE }, () => ground);
  for (const { x, y, width, height, ink, alpha } of rects) {
    const colour = [(ink >> 16) & 0xff, (ink >> 8) & 0xff, ink & 0xff];
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) {
        const at = row * TILE_SIZE + column;
        pixels[at] = pixels[at].map((channel, index) => channel * (1 - alpha) + colour[index] * alpha) as unknown as Rgb;
      }
    }
  }
  return pixels;
}

/** The picture laid on plain ground once, as the screen draws it now. */
function laidOnto(ground: Rgb, picture: PaintedPicture): Rgb[] {
  return Array.from({ length: picture.width * picture.height }, (_, at) => {
    const alpha = picture.data[at * 4 + 3] / 255;
    return ground.map((channel, index) => channel * (1 - alpha) + picture.data[at * 4 + index] * alpha) as unknown as Rgb;
  });
}

/** The furthest apart two tiles' pixels are on any channel, in whole steps of the screen's 256. */
function furthestApart(a: readonly Rgb[], b: readonly Rgb[]): number {
  return Math.max(...a.flatMap((pixel, at) => pixel.map((channel, index) => Math.abs(Math.round(channel) - Math.round(b[at][index])))));
}

/** A watched tile's rects exactly as `WorldScene.paintWatchShading` drew them as a Graphics (main before 9 Dec 2026). */
function watchRectsAsDrawn(tile: GridPosition, watched: ReadonlySet<string>): Rect[] {
  const rects: Rect[] = [{ x: 0, y: 0, width: TILE_SIZE, height: TILE_SIZE, ink: 0xf87171, alpha: 0.16 }];
  const x = tile.x * TILE_SIZE;
  const y = tile.y * TILE_SIZE;
  for (let row = 0; row < TILE_SIZE; row += 1) {
    const first = (6 - ((x + y + row) % 6)) % 6;
    for (let column = first; column < TILE_SIZE; column += 6) {
      rects.push({ x: column, y: row, width: 1, height: 1, ink: 0x171717, alpha: 0.34 });
    }
  }
  const edges: Array<readonly [number, number, number, number]> = [];
  if (!watched.has(`${tile.x},${tile.y - 1}`)) {
    edges.push([0, 0, TILE_SIZE, 1]);
  }
  if (!watched.has(`${tile.x},${tile.y + 1}`)) {
    edges.push([0, TILE_SIZE - 1, TILE_SIZE, 1]);
  }
  if (!watched.has(`${tile.x - 1},${tile.y}`)) {
    edges.push([0, 0, 1, TILE_SIZE]);
  }
  if (!watched.has(`${tile.x + 1},${tile.y}`)) {
    edges.push([TILE_SIZE - 1, 0, 1, TILE_SIZE]);
  }
  for (const [ink, alpha] of [
    [0x171717, 0.6],
    [0xf87171, 0.42],
  ] as const) {
    for (const [ex, ey, width, height] of edges) {
      rects.push({ x: ex, y: ey, width, height, ink, alpha });
    }
  }
  return rects;
}

/** A brow tile's rects exactly as `WorldScene.paintLedgeMark` drew them as a Graphics (main before 9 Dec 2026). */
function ledgeRectsAsDrawn(drop: Direction): Rect[] {
  const turn = (x: number, y: number): [number, number] =>
    drop === 'down' ? [x, y] : drop === 'up' ? [x, TILE_SIZE - 1 - y] : drop === 'right' ? [y, x] : [TILE_SIZE - 1 - y, x];
  const rects: Rect[] = [];
  for (const shade of [true, false]) {
    for (const top of [6, 10]) {
      for (let step = 0; step < 4; step += 1) {
        for (const x of [4 + step, 11 - step]) {
          const [px, py] = turn(x, top + step + (shade ? 1 : 0));
          rects.push({ x: px, y: py, width: 1, height: 1, ink: shade ? 0x1c2733 : 0xd6e4f0, alpha: shade ? 0.5 : 1 });
        }
      }
    }
  }
  return rects;
}

/**
 * Every shape a watched tile can take: where the hatch starts in it (three
 * ways, as a tile's map pixels fall) and which of its four sides end the watch.
 */
const WATCHED_TILES = [0, 1, 2].flatMap((across) =>
  Array.from({ length: 16 }, (_, sides) => {
    const tile = { x: 10 + across, y: 20 };
    const neighbours = [
      { x: tile.x, y: tile.y - 1 },
      { x: tile.x, y: tile.y + 1 },
      { x: tile.x - 1, y: tile.y },
      { x: tile.x + 1, y: tile.y },
    ].filter((_neighbour, side) => (sides & (1 << side)) !== 0);
    return { tile, watched: new Set([tile, ...neighbours].map((each) => `${each.x},${each.y}`)) };
  }),
);

describe('the marks painted on the ground', () => {
  it('paints a watched tile as the screen drew its rects one at a time, to a step in 256 on any ground', () => {
    for (const { tile, watched } of WATCHED_TILES) {
      const picture = watchTileMark(tile, watched).paint();
      for (const ground of GROUNDS) {
        expect(furthestApart(laidOnto(ground, picture), drawnOnto(ground, watchRectsAsDrawn(tile, watched)))).toBeLessThanOrEqual(1);
      }
    }
  });

  it('paints a ledge brow as the screen drew its chevrons one at a time, whichever way the drop goes', () => {
    for (const drop of ['up', 'down', 'left', 'right'] as const) {
      const picture = ledgeMark(drop).paint();
      for (const ground of GROUNDS) {
        expect(furthestApart(laidOnto(ground, picture), drawnOnto(ground, ledgeRectsAsDrawn(drop)))).toBeLessThanOrEqual(1);
      }
    }
  });

  it('keeps one picture for every tile that looks the same, so a whole map needs at most 48 of a watch and 4 of a brow', () => {
    const keys = new Set(WATCHED_TILES.map(({ tile, watched }) => watchTileMark(tile, watched).key));
    expect(keys.size).toBe(48);
    // Three tiles further along, the hatch starts where it did: the same picture.
    const lone = { x: 4, y: 7 };
    const along = { x: 7, y: 7 };
    expect(watchTileMark(lone, new Set(['4,7'])).key).toBe(watchTileMark(along, new Set(['7,7'])).key);
    expect(new Set((['up', 'down', 'left', 'right'] as const).map((drop) => ledgeMark(drop).key)).size).toBe(4);
  });
});
