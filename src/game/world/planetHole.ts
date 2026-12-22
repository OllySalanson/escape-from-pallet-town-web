import type { GridPosition } from '../movement/gridMovement';
import { canBeWalkedRound, type StandoffGround } from './planetStandoff';
import type { WorldMapId } from '../worldMap';

/**
 * TEAM PLANET's plan for BILL's amber, the sixth mission: a hole for the player to
 * fall in, with a cover of leaves and a POKe BALL hung over it for bait. They
 * are in it. Two hats stick out, MEOWTH sits at the edge, and the amber is lying
 * there for anybody to take.
 *
 * Nobody fights and nothing is asked of the player. It is seen first and read after:
 * they jump for the edge and miss, and as somebody comes she hides and he waves.
 * The amber taken, THE BOSS is on their radio, PLUTO lets go of the edge to salute
 * him, and that is the end of the pair of them: a star each, from below.
 *
 * Where it is and who does what when is here; `planetHoleView.ts` draws it.
 */
export const PLANET_HOLE_ERRAND = 'old-amber';

/** The tiles it lies on, which nobody walks over: this many across, and down. */
export const HOLE_WIDE = 3;
export const HOLE_HIGH = 2;

export interface PlanetHole {
  readonly mapId: WorldMapId;
  /** Its top left tile. */
  readonly position: GridPosition;
  /** Where MEOWTH sits, at the edge of it. */
  readonly cat: GridPosition;
}

/** What each says to somebody who looks in, and what there is to see once they have gone. */
export const HOLE_SAYS = ['VENUS: "You did NOT see this!"', 'PLUTO: "Mind the hole!"'] as const;
export const HOLE_AFTER = ['Two little stars are twinkling, a long way down.'] as const;
/** This is the sixth thing home: half the ring but one, and the first anybody hears that he has noticed. */
export const BOSS_SAYS = 'THE BOSS: Six pieces!\nWho IS this kid?';

/** So many tiles across and down, from the top left one. */
export const tilesFrom = ({ x, y }: GridPosition, wide: number, high: number): GridPosition[] =>
  Array.from({ length: wide * high }, (_each, at) => ({ x: x + (at % wide), y: y + Math.floor(at / wide) }));
export const holeTiles = (at: GridPosition): GridPosition[] => tilesFrom(at, HOLE_WIDE, HOLE_HIGH);

const apart = (a: GridPosition, b: GridPosition): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** How far it is from the thing: as near as it may be, the best, and as far as the two are one picture on the smallest phone. */
const NEAREST = 2;
const BEST = 3;
const FARTHEST = 5;

/**
 * Where something of theirs so many tiles across and down is: within a few steps of
 * the thing, beside the walk the compass leads by and never on it, on open ground
 * with a way all round it, and out of the tall grass where it can be. Undefined
 * where there is no room, and then there is no such thing. `cat` is at the edge of it.
 */
export function seatBesideTheWalk(walk: readonly GridPosition[], ground: StandoffGround, wide: number, high: number): Pick<PlanetHole, 'position' | 'cat'> | undefined {
  const thing = walk.at(-1);
  if (!thing) {
    return undefined;
  }
  const trodden = (tile: GridPosition): boolean => walk.some((each) => each.x === tile.x && each.y === tile.y);
  // Nothing stood on the tile below to be drawn over the front of it: a berry bush hid MEOWTH to the ears (22 Dec 2026).
  const inSight = ({ x, y }: GridPosition): boolean => ground.walked({ x, y: y + 1 });
  const nearest = (tiles: readonly GridPosition[], to: GridPosition): number => Math.min(...tiles.map((tile) => apart(tile, to)));
  let best: Pick<PlanetHole, 'position' | 'cat'> | undefined;
  let bestScore = -Infinity;
  for (let y = thing.y - FARTHEST - high + 1; y <= thing.y + FARTHEST; y += 1) {
    for (let x = thing.x - FARTHEST - wide + 1; x <= thing.x + FARTHEST; x += 1) {
      const tiles = tilesFrom({ x, y }, wide, high);
      const from = nearest(tiles, thing);
      if (from < NEAREST || !tiles.every((tile) => ground.open(tile) && !trodden(tile))) {
        continue;
      }
      const edge = [x - 1, x + wide].flatMap((column) => Array.from({ length: high }, (_each, up) => ({ x: column, y: y + high - 1 - up }))).filter((tile) => ground.open(tile) && inSight(tile));
      const offTheWalk = edge.filter((tile) => !trodden(tile));
      const cat = offTheWalk.find((tile) => !ground.inGrass(tile)) ?? offTheWalk[0] ?? edge[0];
      const besideTheWalk = Math.min(...walk.map((step) => nearest(tiles, step)));
      const score = -Math.abs(from - BEST) - (besideTheWalk - 1) * 1.5 - (offTheWalk.length > 0 ? 0 : 1) - tiles.filter(ground.inGrass).length / 2 - tiles.slice(-wide).filter((tile) => !inSight(tile)).length;
      if (cat && score > bestScore && canBeWalkedRound(tiles, ground)) {
        best = { position: { x, y }, cat };
        bestScore = score;
      }
    }
  }
  return best;
}
export const holeSeat = (walk: readonly GridPosition[], ground: StandoffGround): Pick<PlanetHole, 'position' | 'cat'> | undefined => seatBesideTheWalk(walk, ground, HOLE_WIDE, HOLE_HIGH);

// -- what they do in it ------------------------------------------------------

export type Look = 'left' | 'you' | 'right' | 'aghast';
export interface InTheHole {
  /** How many rows of them are over the edge, from the top of the hat. */
  readonly rows: number;
  readonly look: Look;
  /** What their hands are doing. */
  readonly hands: 'edge' | 'waving' | 'saluting' | 'none';
}

/** Chin on the edge; and hid, which is a hat. */
export const AT_REST_ROWS = 16;
export const HID_ROWS = 9;
/** How near somebody is, in tiles, when she hides and he waves. */
export const HIDES_WITHIN = 3;

const TRIES_EVERY_MS = 3400;
/** Each go at getting out: who, from when, for how long and how high. */
const TRIES = [
  { who: 0, at: 300, takes: 560, high: 10 },
  { who: 0, at: 940, takes: 380, high: 5 },
  { who: 1, at: 1900, takes: 520, high: 8 },
] as const;

/** One of them waiting, she 0 and he 1: `side` is where whoever they are watching is from them. */
export function inTheHole(ms: number, who: 0 | 1, side: Exclude<Look, 'aghast'>, near: boolean, still: boolean): InTheHole {
  if (near) {
    return who === 0 ? { rows: HID_ROWS, look: side, hands: 'edge' } : { rows: AT_REST_ROWS + 2, look: side, hands: 'waving' };
  }
  const now = ms % TRIES_EVERY_MS;
  const go = still ? undefined : TRIES.find((each) => each.who === who && now >= each.at && now < each.at + each.takes);
  const up = go ? Math.round(go.high * Math.sin((Math.PI * (now - go.at)) / go.takes)) : 0;
  return { rows: AT_REST_ROWS + up, look: up > 2 ? 'aghast' : side, hands: 'edge' };
}

/** From the thing being taken: THE BOSS is heard, PLUTO salutes, he goes, she goes, they land. */
export const HEARD_AT_MS = 150;
export const SALUTES_AT_MS = 1500;
export const HE_GOES_AT_MS = 1850;
export const SHE_GOES_AT_MS = 2300;
const GOES_IN_MS = 170;
export const THEY_LAND_AT_MS = 2650;
export const STARS_AT_MS = 2850;
export const LAST_WORDS_AT_MS = 3000;
/** MEOWTH looks in after them, looks at the player, and hops in. */
export const CAT_TURNS_AT_MS = 3900;
export const CAT_HOPS_AT_MS = 4700;
export const CAT_HOP_MS = 340;
export const ALL_GONE_MS = CAT_HOPS_AT_MS + CAT_HOP_MS;

/** One of them, `ms` after the thing was taken. */
export function goingDown(ms: number, who: 0 | 1, still: boolean): InTheHole {
  const goesAt = who === 0 ? SHE_GOES_AT_MS : HE_GOES_AT_MS;
  if (ms >= goesAt) {
    const left = still ? 0 : Math.max(0, 1 - (ms - goesAt) / GOES_IN_MS);
    return { rows: Math.round((AT_REST_ROWS + 3) * left), look: 'aghast', hands: 'none' };
  }
  if (ms < HEARD_AT_MS) {
    return { rows: AT_REST_ROWS, look: 'you', hands: 'edge' };
  }
  if (who === 1 && ms >= SALUTES_AT_MS) {
    return { rows: AT_REST_ROWS + 3, look: 'right', hands: 'saluting' };
  }
  // She sees him go.
  return { rows: AT_REST_ROWS + 3, look: who === 0 && ms >= SALUTES_AT_MS ? 'right' : 'aghast', hands: 'edge' };
}

/** How long the points of each star are, down in the dark: they open wide as they land, and go on twinkling. */
export function starInTheHole(ms: number, who: 0 | 1, still: boolean): number {
  const lit = ms - STARS_AT_MS - who * 160;
  if (lit < 0) {
    return 0;
  }
  if (lit < 420 && !still) {
    return 3 + Math.round(8 * Math.sin((Math.PI * lit) / 420));
  }
  return still ? 3 : 2 + Math.round(1 + Math.sin(lit / 260 + who * 2));
}
