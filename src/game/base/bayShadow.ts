import { TILE_SIZE } from '../worldMap';
import type { CloudBankId } from './harbourCloud';

/**
 * The big one that took the ANGLER's float, and TEAM PLANET with it
 * (`world/planetFishing.ts`), in THE COVE. It brings the three of them down the river
 * and round the rock in the bay as the cloud comes off the place
 * (`film/homecoming.ts`), and it has lived there ever since, with the float still
 * going along behind it: up out of the deep, round the rock, and away again.
 *
 * Nobody says a word about it. It is only a shadow under the water, on no tile and in
 * nobody's way. Where it goes and what shape it is are here, for the film and the
 * harbour both; `bayShadowView.ts` draws the harbour's.
 */
export const BAY_SHADOW_BANK: CloudBankId = 'cove';

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The middle of the rock it goes round, which is planted on 49,48 (`baseMap.ts`), in pixels. */
export const THE_ROCK: Point = { x: 50 * TILE_SIZE, y: 49 * TILE_SIZE };
/** How wide it goes round it: clear of the boats at their moorings, the jetty and the other rock. */
export const ROUND_IT = 36;
/** Where it comes up from, along the way in and the way out alike: as far west as the bay is open water. */
const UP_FROM = 38 * TILE_SIZE + 10;
const RUN_IN = THE_ROCK.x - UP_FROM;
/** Nose to tail. */
export const BAY_SHADOW_LONG = 46;

/** How long the whole way is, once in and out again and `laps` times round and a half. */
export const bayWay = (laps: number): number => RUN_IN * 2 + Math.PI * ROUND_IT * (2 * laps + 1);

/**
 * Where it is `along` pixels of its way in: in from the west over the top of the rock,
 * round it the way a clock goes, `laps` times and half a time more, and out west again
 * under it.
 */
export function onTheBayWay(along: number, laps: number): Point {
  if (along <= RUN_IN) {
    return { x: UP_FROM + along, y: THE_ROCK.y - ROUND_IT };
  }
  const round = Math.PI * ROUND_IT * (2 * laps + 1);
  if (along >= RUN_IN + round) {
    return { x: THE_ROCK.x - (along - RUN_IN - round), y: THE_ROCK.y + ROUND_IT };
  }
  const turn = (along - RUN_IN) / ROUND_IT;
  return { x: THE_ROCK.x + Math.sin(turn) * ROUND_IT, y: THE_ROCK.y - Math.cos(turn) * ROUND_IT };
}

/** Half as wide as it is there, in pixels, `share` from 1 at its nose to -1 at its tail: fat behind the head, and a tail to it. */
export function halfAsWide(share: number, long: number): number {
  const wide = Math.round(long * 0.36);
  return share < -0.62 ? wide * 0.5 * Math.abs(Math.sin((share + 0.62) * 5)) + 1 : (wide / 2) * Math.sqrt(Math.max(0, 1 - ((share - 0.15) / 0.86) ** 2));
}

export interface Run {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

const HALF = 40;
/**
 * The shape of it, bent as its way bends, in runs of pixels that never lie over one
 * another: it is drawn as one thickness of dark. `spine` is where it is so far back
 * from its nose.
 */
export function shadowRuns(spine: (back: number) => Point, long = BAY_SHADOW_LONG): Run[] {
  const middle = spine(long / 2);
  const [left, top, side] = [Math.round(middle.x) - HALF, Math.round(middle.y) - HALF, HALF * 2];
  const dark = new Uint8Array(side * side);
  for (let back = 0; back <= long; back += 1) {
    const half = halfAsWide(1 - (2 * back) / long, long);
    const at = spine(back);
    for (let y = Math.ceil(at.y - half); y <= at.y + half; y += 1) {
      const across = Math.sqrt(Math.max(0, half * half - (y - at.y) ** 2));
      for (let x = Math.ceil(at.x - across); x <= at.x + across; x += 1) {
        const [column, row] = [x - left, y - top];
        if (column >= 0 && column < side && row >= 0 && row < side) {
          dark[row * side + column] = 1;
        }
      }
    }
  }
  const runs: Run[] = [];
  for (let row = 0; row < side; row += 1) {
    for (let column = 0; column < side; column += 1) {
      if (dark[row * side + column] === 0) {
        continue;
      }
      let width = 1;
      while (column + width < side && dark[row * side + column + width] === 1) {
        width += 1;
      }
      runs.push({ x: left + column, y: top + row, width });
      column += width;
    }
  }
  return runs;
}

// -- in the harbour ----------------------------------------------------------

/** In no hurry: pixels a millisecond, a little over a tile a second. */
const GOES = 0.021;
const LAPS = 1;
/** How long it is down in the deep between one time and the next. */
const AWAY_MS = 14_000;
const THERE_MS = bayWay(LAPS) / GOES;
/** It is on its way in as the player comes out: nobody has to stand and wait for the first of it. */
const ALREADY = 90;
/** Up out of the deep, and down into it, over this much of its way. */
const RISES = 56;
/** How far behind its nose the float comes, and how much of its line is out. */
export const FLOAT_BEHIND = 60;

export interface BaySeen {
  readonly along: number;
  /** How plain it is, 0 to 1. */
  readonly plain: number;
}

/** Where it is `ms` after the player came out into the harbour, or null while it is down in the deep. */
export function bayShadowAt(ms: number): BaySeen | null {
  const along = ((ms + ALREADY / GOES) % (THERE_MS + AWAY_MS)) * GOES;
  const way = bayWay(LAPS);
  return along >= way ? null : { along, plain: Math.min(1, along / RISES, (way - along) / RISES) };
}

export const onItsRound = (along: number): Point => onTheBayWay(along, LAPS);
