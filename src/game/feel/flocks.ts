import type { GridPosition } from '../movement/gridMovement';
import type { Material } from '../world/tileset/materials';

/**
 * Little birds about the vale, pecking at the open ground, that go up all at
 * once as somebody runs at them. The raid was still: its people keep a beat,
 * but nothing out there minded the player going by.
 *
 * They are scenery and nothing else. They stand on no tile, stop nobody and
 * cannot be caught, and where they are is worked out from the raid's seed a
 * patch at a time as the player comes near, so a map of any size costs what is
 * round the screen. A hunter puts them up as the player does: birds going up
 * off the edge of a square with nobody there is somebody coming.
 *
 * Pure: `ui/Flocks.ts` draws them. `FLOCKS` false is a raid without them.
 */
export const FLOCKS = true;

/** Ground a small bird stands about on: open, and dry. */
export const BIRD_GROUND: ReadonlySet<Material> = new Set(['grass', 'turf', 'earth', 'sand', 'beach', 'paving']);

/** One patch of map a flock may stand in, a side, in tiles; and how many patches in ten have one. */
export const PATCH_TILES = 14;
const PATCHES_IN_TEN = 5;
/** How near somebody comes before they go up. */
export const STARTLE_TILES = 3;
/** Where in a patch is tried before it is left without. */
const TRIES = 6;

/** A small whole-number hash: the same patch of the same raid, the same birds. */
function hash(...parts: readonly number[]): number {
  let value = 0x811c9dc5;
  for (const part of parts) {
    value = Math.imul(value ^ (part | 0), 0x01000193);
    value ^= value >>> 13;
  }
  return value >>> 0;
}

export interface Bird {
  /** From the middle of the flock's own tile, in pixels. */
  readonly x: number;
  readonly y: number;
  readonly flipX: boolean;
  /** Its own place in the pecking and the going up, so no two move as one. */
  readonly beat: number;
}

export interface Flock {
  readonly tile: GridPosition;
  readonly birds: readonly Bird[];
}

/** The flock in a patch, or null for one with none, or nowhere open enough to stand. */
export function flockIn(patchX: number, patchY: number, seed: number, open: (tile: GridPosition) => boolean): Flock | null {
  if (!FLOCKS || hash(patchX, patchY, seed) % 10 >= PATCHES_IN_TEN) {
    return null;
  }
  for (let attempt = 0; attempt < TRIES; attempt += 1) {
    const roll = hash(patchX, patchY, seed, attempt + 1);
    const tile = { x: patchX * PATCH_TILES + (roll % PATCH_TILES), y: patchY * PATCH_TILES + ((roll >>> 8) % PATCH_TILES) };
    if (open(tile)) {
      const count = 3 + ((roll >>> 16) % 3);
      return {
        tile,
        birds: Array.from({ length: count }, (_bird, index) => {
          const own = hash(roll, index);
          return { x: ((index * 11 + (own % 5)) % 34) - 17, y: ((index * 13 + ((own >>> 4) % 5)) % 24) - 12, flipX: own % 2 === 0, beat: (own >>> 8) % 1000 };
        }),
      };
    }
  }
  return null;
}

/** How long a bird takes to be gone, and the most any waits before it follows the first. */
export const FLIGHT_MS = 1500;
const LAST_UP_MS = 160;

export type BirdFrame = 'stand' | 'peck' | 'up' | 'down';

export interface BirdNow {
  readonly frame: BirdFrame;
  /** Where on the ground it is over, from the flock's tile, and how high above it. */
  readonly x: number;
  readonly y: number;
  readonly height: number;
  readonly flipX: boolean;
}

/** A bird on the ground: still, and now and then a peck or two. */
export function birdPecking(bird: Bird, nowMs: number, still: boolean): BirdNow {
  const at = (nowMs + bird.beat * 3) % 2600;
  const pecking = !still && (at < 140 || (at >= 280 && at < 420) || (bird.beat % 3 === 0 && at >= 560 && at < 700));
  return { frame: pecking ? 'peck' : 'stand', x: bird.x, y: bird.y, height: 0, flipX: bird.flipX };
}

/** A bird `sinceMs` after the flock went up, away along `away`; null once it has gone. */
export function birdFlying(bird: Bird, sinceMs: number, away: { readonly x: number; readonly y: number }): BirdNow | null {
  const since = sinceMs - (bird.beat / 1000) * LAST_UP_MS;
  if (since < 0) {
    return { frame: 'stand', x: bird.x, y: bird.y, height: 0, flipX: bird.flipX };
  }
  if (since >= FLIGHT_MS) {
    return null;
  }
  const share = since / FLIGHT_MS;
  // Up hard, then away: each on a heading a little of its own.
  const turn = (bird.beat / 1000 - 0.5) * 1.1;
  const heading = { x: away.x * Math.cos(turn) - away.y * Math.sin(turn), y: away.x * Math.sin(turn) + away.y * Math.cos(turn) };
  const out = 190 * share ** 1.4;
  return {
    frame: Math.floor(since / 65) % 2 === 0 ? 'up' : 'down',
    x: Math.round(bird.x + heading.x * out),
    y: Math.round(bird.y + heading.y * out * 0.7),
    height: Math.round(130 * share ** 0.75),
    // Drawn facing left.
    flipX: heading.x > 0,
  };
}

/** The way a flock goes from whoever startled it: straight away from them. */
export function awayFrom(flock: GridPosition, from: GridPosition): { readonly x: number; readonly y: number } {
  const [dx, dy] = [flock.x - from.x, flock.y - from.y];
  const far = Math.hypot(dx, dy);
  return far === 0 ? { x: 0, y: -1 } : { x: dx / far, y: dy / far };
}

const INK: Readonly<Record<string, string>> = { d: '#503820', b: '#a87040', c: '#f0d8a0', p: '#e09070', k: '#181010', w: '#f8f0e0' };
/** Small birds, in Pidgey's own browns. */
export const BIRD_ART: Readonly<Record<BirdFrame, readonly string[]>> = {
  stand: ['..ddd.....', '.dbbbd....', 'pdkbbd....', '.dccbbdd..', '.dccbbbbd.', '..dccbbbdd', '...dddddd.', '...p..p...'],
  peck: ['..........', '....dddd..', '...dbbbbd.', '.dddcbbbdd', 'dbbccbbdd.', 'dkbdddd...', 'pdd.......', 'p..p..p...'],
  up: ['.....dd...', '....dbd...', '....dbbd..', '.ddddbbd..', 'dbkbbbbbd.', 'pdccbbbbdd', '..dccbddd.', '...ddd....'],
  down: ['..........', '..........', '.ddd......', 'dbkbdddddd', 'pdcbbbbbd.', '..dbbbbd..', '..dbbdd...', '...dd.....'],
};
export const BIRD_WIDTH = 10;
export const BIRD_HEIGHT = 8;

export function paintBird(frame: BirdFrame, paint: (x: number, y: number, ink: string) => void): void {
  BIRD_ART[frame].forEach((row, y) => [...row].forEach((letter, x) => letter !== '.' && paint(x, y, INK[letter])));
}
