import { nextTileFromDirection, type Direction, type GridPosition } from '../movement/gridMovement';

/**
 * RUFUS lost the final, ran off with the CHAMPION BELT and swore the referee
 * blinked. Beaten, he was gone: his last words came out of thin air, and that
 * was the end of the only person in the vale with a grudge.
 *
 * Now he stays, says them to your face, and stamps off, as far as he can bear
 * to go. Then he throws himself flat on his face and
 * drums his fists and his feet, in his good suit, in the dust, with tears
 * flying out of him. Every so often he stops and turns his head to see whether
 * you are still looking, and then he starts again. He is still at it whenever
 * you come by.
 *
 * It holds nobody up: it starts as the belt leaves his hands and goes on behind
 * whatever is being said. With less motion asked for he is simply face down.
 * Pure: `ui/Tantrum.ts` draws it. `TANTRUM` false is him gone, as he was.
 */
export const TANTRUM: boolean = true;

/** Stamped off a couple of tiles, where he can be seen. */
export const STAMPS_OFF_TILES = 2;
export const STAMPS_OFF_MS = 190;
const STAMP_MS = 170;
const STAMPS = 3;
const LEAP_MS = 280;
/** From the first stamp until he is on the ground. */
export const FLAT_AT_MS = STAMP_MS * STAMPS + LEAP_MS;
/** One fist and the other foot, and then the other way about. */
export const BEAT_MS = 95;
/** The first go at it, before he looks round, and how long he looks for. */
export const DRUMS_MS = 2_850;
export const PEEKS_MS = 800;
const TEAR_MS = 460;
const TEARS = [
  { at: 0, out: 9, up: 13 },
  { at: 150, out: -7, up: 11 },
  { at: 300, out: 13, up: 8 },
] as const;

export interface Tear {
  /** From the middle of his head. */
  readonly x: number;
  readonly y: number;
}

export interface TantrumNow {
  /** Which way his figure is drawn, and which of its four frames: the walk's two steps are what kicks. */
  readonly facing: Direction;
  readonly column: 0 | 1 | 2 | 3;
  readonly flat: boolean;
  /** How far off the ground, or down into it, in whole pixels. */
  readonly up: number;
  readonly tears: readonly Tear[];
  /** Which beat of the drumming this is, or null when he is not. */
  readonly beat: number | null;
}

const NOBODY_LOOKING = { tears: [], beat: null } as const;

export interface StampingOff {
  /** How much of the way he has gone, 0 to 1. */
  readonly along: number;
  readonly column: 0 | 1 | 3;
  readonly up: number;
  /** How many tiles he has set off across. */
  readonly step: number;
}

const EITHER_WAY = { left: ['left', 'right'], right: ['right', 'left'], up: ['right', 'left'], down: ['right', 'left'] } as const;

/**
 * Where he goes to have it, from `from`, with whoever beat him in front of him
 * and `off` straight away from them. Across the screen if he can: straight up
 * it he is behind their head, and behind the belt they are holding over it.
 * Never past them, never through anything shut (`isOpen`), and only to ground
 * he can lie on without shutting a way (`mayLie`). Undefined with none of it.
 */
export function stampsOffTo(from: GridPosition, off: Direction, isOpen: (tile: GridPosition) => boolean, mayLie: (tile: GridPosition) => boolean): GridPosition | undefined {
  const [first, second] = EITHER_WAY[off];
  const ways = [first, ...(first === off ? ([] as const) : ([second, off] as const))].map((way) => {
    const tiles: GridPosition[] = [];
    for (let at = from; tiles.length < STAMPS_OFF_TILES; tiles.push(at)) {
      at = nextTileFromDirection(at, way);
      if (!isOpen(at)) {
        break;
      }
    }
    return tiles;
  });
  // As far as he can go one of the ways, before nearer by on another; failing it all, where he stands.
  for (let step = STAMPS_OFF_TILES - 1; step >= 0; step -= 1) {
    const tile = ways.flatMap((tiles) => tiles.slice(step, step + 1)).find(mayLie);
    if (tile) {
      return tile;
    }
  }
  return isOpen(from) && mayLie(from) ? from : undefined;
}

/** Him on his way off `tiles` tiles, a foot at a time, or null once he is there. */
export function stampingOff(ms: number, tiles: number): StampingOff | null {
  if (ms >= tiles * STAMPS_OFF_MS) {
    return null;
  }
  const step = Math.floor(ms / STAMPS_OFF_MS);
  const share = (ms % STAMPS_OFF_MS) / STAMPS_OFF_MS;
  return { along: ms / (tiles * STAMPS_OFF_MS), column: share < 0.2 ? 0 : step % 2 === 0 ? 1 : 3, up: Math.round(2 * Math.sin(Math.PI * share)), step };
}

/** Him `ms` after he has got to where he has it. */
export function tantrumAt(ms: number, still = false): TantrumNow {
  if (still) {
    return { facing: 'up', column: 0, flat: true, up: 0, ...NOBODY_LOOKING };
  }
  if (ms < STAMP_MS * STAMPS) {
    const share = (ms % STAMP_MS) / STAMP_MS;
    return { facing: 'down', column: Math.floor(ms / STAMP_MS) % 2 === 0 ? 1 : 3, flat: false, up: Math.round(4 * Math.sin(Math.PI * share)), ...NOBODY_LOOKING };
  }
  if (ms < FLAT_AT_MS) {
    const share = (ms - STAMP_MS * STAMPS) / LEAP_MS;
    return { facing: share < 0.45 ? 'down' : 'up', column: 1, flat: share >= 0.45, up: Math.round(11 * Math.sin(Math.PI * share)), ...NOBODY_LOOKING };
  }
  const at = (ms - FLAT_AT_MS) % (DRUMS_MS + PEEKS_MS);
  if (at >= DRUMS_MS) {
    // His face comes round to you, and he is as still as anything.
    return { facing: 'down', column: 0, flat: true, up: 0, ...NOBODY_LOOKING };
  }
  const beat = Math.floor(at / BEAT_MS);
  return { facing: 'up', column: beat % 2 === 0 ? 1 : 3, flat: true, up: beat % 2, tears: tearsAt(at), beat };
}

/** Out of him in arcs, a few at a time. */
function tearsAt(ms: number): readonly Tear[] {
  return TEARS.flatMap(({ at, out, up }) => {
    const share = ((ms - at) % TEAR_MS) / TEAR_MS;
    return ms < at ? [] : [{ x: Math.round(out * share), y: Math.round(-up * 4 * share * (1 - share)) }];
  });
}
