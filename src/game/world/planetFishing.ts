import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import type { StandoffGround } from './planetStandoff';

/**
 * TEAM PLANET gone fishing, with the ANGLER's own lures: the fifth mission, and the
 * last of most people's first sitting.
 *
 * The three of them sit in a row at the end of the boards with their backs to
 * everybody, and the ANGLER's TACKLE BOX is open behind them. MEOWTH has the rod, and
 * keeps putting a paw back into the box for another lure without looking. So whoever
 * comes for it sees them long before they are seen, and can walk right up behind them
 * and take it. Then the paw comes back for a lure: a pat where the box was, another,
 * and a pat on whoever is stood there instead. They turn round. And that is when the
 * float goes under, because something three tiles long has it: MEOWTH is off up the
 * river backwards, PLUTO has hold of MEOWTH and VENUS has hold of PLUTO, all of them
 * still looking at who has their box. Their boots stay where they were sat.
 *
 * It went off the moment they came on the screen, and was over before anybody had seen
 * what they were at (scored 3 and 3 of the second half, 23 Dec 2026).
 *
 * Nobody is fought. They sit where they sit until the box is taken or one of them is
 * spoken to, and are walked round until then. Where they are and what moves when is
 * here; `planetFishingView.ts` draws it.
 */
export const PLANET_FISHING_ERRAND = 'tackle-box';

export interface PlanetFishing {
  readonly mapId: WorldMapId;
  /** Where MEOWTH sits, at the water's edge, and the way its line goes out. */
  readonly cat: GridPosition;
  readonly out: Direction;
  /** Where she sits, and he, one either side of it. */
  readonly her: GridPosition;
  readonly him: GridPosition;
  /** Where the box is, right behind MEOWTH. */
  readonly start: GridPosition;
  /** How many tiles of open water there are to be towed over. */
  readonly water: number;
}

const WAYS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const SIDES: Readonly<Record<Direction, readonly Direction[]>> = { up: ['right', 'left'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] };
const step = (from: GridPosition, way: Direction, by = 1): GridPosition => ({ x: from.x + DIRECTION_DELTAS[way].x * by, y: from.y + DIRECTION_DELTAS[way].y * by });
/** How far from the thing they are looked for, how little water they can be towed off over, and how much is any use. */
const WITHIN = 12;
const LEAST_WATER = 9;
const MOST_WATER = 22;

/** The tiles they are on, which nobody walks through while they are on them. */
export const fishingTiles = ({ cat, her, him }: Pick<PlanetFishing, 'cat' | 'her' | 'him'>): GridPosition[] => [cat, her, him];

const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;

/**
 * Whether somebody off the landing can get to `box` without going through any of
 * `sat`: back along the way they would come, a step nearer the landing each time,
 * until they are nearer to it than any of the three.
 */
function canBeGotTo(box: GridPosition, sat: readonly GridPosition[], steps: (tile: GridPosition) => number): boolean {
  const past = Math.min(...sat.map(steps).filter((away) => away >= 0));
  let from: readonly GridPosition[] = [box];
  for (let away = steps(box); from.length > 0 && away >= 0; away -= 1) {
    if (away < past) {
      return true;
    }
    from = from
      .flatMap((tile) => WAYS.map((way) => step(tile, way)))
      .filter((tile, at, all) => steps(tile) === away - 1 && !sat.some((each) => same(each, tile)) && all.findIndex((each) => same(each, tile)) === at);
  }
  return false;
}

/**
 * Where they fish: side by side at the end of some boards or along a bank near the
 * thing, with a long straight run of water in front and room behind MEOWTH for the box.
 * Up the screen is the best way to be towed, since it is their backs that are come up
 * behind, and then the nearest to the thing is. `steps` is how far a tile is on foot
 * from the landing. Undefined where there is no such water.
 */
export function fishingSeat(
  thing: GridPosition,
  ground: Pick<StandoffGround, 'open' | 'inGrass'>,
  isWater: (tile: GridPosition) => boolean,
  steps: (tile: GridPosition) => number,
): Omit<PlanetFishing, 'mapId'> | undefined {
  let best: Omit<PlanetFishing, 'mapId'> | undefined;
  let bestScore = -Infinity;
  // The box is lifted off its own tile to be put behind them, so that is as good as any.
  const fits = (tile: GridPosition): boolean => (ground.open(tile) || same(tile, thing)) && !ground.inGrass(tile);
  for (let y = thing.y - WITHIN; y <= thing.y + WITHIN; y += 1) {
    for (let x = thing.x - WITHIN; x <= thing.x + WITHIN; x += 1) {
      const cat = { x, y };
      if (!fits(cat)) {
        continue;
      }
      for (const out of WAYS) {
        const [her, him] = SIDES[out].map((side) => step(cat, side));
        const start = step(cat, out, -1);
        if (!isWater(step(cat, out)) || ![her, him, start].every(fits)) {
          continue;
        }
        let water = 0;
        while (water < MOST_WATER && isWater(step(cat, out, water + 1))) {
          water += 1;
        }
        const score = (out === 'up' ? 6 : 0) + Math.min(water, 14) - Math.hypot(x - thing.x, y - thing.y);
        if (water >= LEAST_WATER && score > bestScore && canBeGotTo(start, [cat, her, him], steps)) {
          best = { cat, out, her, him, start, water };
          bestScore = score;
        }
      }
    }
  }
  return best;
}

export type Paw = {
  /** How far back behind MEOWTH the paw is, and how far across from its middle, in pixels: at rest, 0 and 0. */
  readonly back: number;
  readonly across: number;
  /** Whether there is a lure in it. */
  readonly lure: boolean;
};
const AT_REST: Paw = { back: 0, across: 0, lure: false };

/** Nobody about: a cast, a while of nothing, and back into the box for another lure. */
export const CAST_EVERY_MS = 3000;
const REELS_IN = 1100;
const REACHES = 1300;
const RUMMAGES = 1460;
const HAS_ONE = 2060;
export const CASTS = 2260;
const LANDS = 2560;
/** From MEOWTH's feet to the middle of the box behind it. */
const THE_BOX = 7;
const between = (from: number, to: number, share: number): number => from + (to - from) * Math.min(1, Math.max(0, share));

/** Where the paw is while they fish: it goes back, has a rummage without looking, and brings a lure round to the front. */
export function rummaging(ms: number, still: boolean): Paw {
  const now = ms % CAST_EVERY_MS;
  if (still || now < REACHES || now >= CASTS) {
    return AT_REST;
  }
  if (now < RUMMAGES) {
    return { back: Math.round(between(0, THE_BOX, (now - REACHES) / (RUMMAGES - REACHES))), across: 0, lure: false };
  }
  if (now < HAS_ONE) {
    const pat = Math.floor((now - RUMMAGES) / 100) % 2;
    return { back: THE_BOX - pat * 2, across: [0, 0, 2, 2, -2, -2][Math.floor((now - RUMMAGES) / 100) % 6], lure: false };
  }
  return { back: Math.round(between(THE_BOX, 0, (now - HAS_ONE) / (CASTS - HAS_ONE))), across: 0, lure: true };
}

/** How far out the float is, as a share, and how high over the water: in for a new lure, and out in an arc again. */
export function castOut(ms: number, still: boolean): { readonly out: number; readonly high: number } {
  const now = ms % CAST_EVERY_MS;
  if (still || now < REELS_IN || now >= LANDS) {
    return { out: 1, high: 0 };
  }
  if (now < CASTS) {
    return { out: between(1, 0, (now - REELS_IN) / (REACHES - REELS_IN)), high: 0 };
  }
  const share = (now - CASTS) / (LANDS - CASTS);
  return { out: share, high: Math.round(10 * Math.sin(Math.PI * share)) };
}

/**
 * From the box being taken: the paw comes back for a lure. A pat where the box was,
 * and one beside it, and then two on whoever is stood there; and then it stops.
 */
export const PATS_AT_MS = [240, 520, 820, 1020] as const;
export const STOPS_AT_MS = 1180;
/** MEOWTH looks round, and the others look to see what it is looking at. */
export const TURNS_AT_MS = 1320;
export const THEY_TURN_AT_MS = [1560, 1460] as const;
/** One look between them, and the float goes, a shadow comes up under it, and MEOWTH is off: he has hold of it as it goes, and she of him. */
export const FLOAT_GOES_AT_MS = 1950;
export const SHADOW_AT_MS = FLOAT_GOES_AT_MS + 120;
export const TOWED_AT_MS = FLOAT_GOES_AT_MS + 620;
export const HOLD_ON_AT_MS = [TOWED_AT_MS + 230, TOWED_AT_MS + 110] as const;
export const HOLD_ON_MS = 120;
/** Once the last of them is past where it comes up, so the words are never over anybody. */
export const SHOUT_AT_MS = TOWED_AT_MS + 480;
/** When the find is told, unless somebody presses for it: they have gone, and the river is quiet again. */
export const THEY_ARE_OFF_MS = TOWED_AT_MS + 900;

/** Where each pat lands, back from MEOWTH and across: twice on the boards the box was on, and then, if somebody is stood there, on top of their head. */
const PATTED = { ground: [[THE_BOX, 0], [THE_BOX + 2, 8], [THE_BOX, -6], [THE_BOX, -6]], head: [[THE_BOX + 5, 11], [THE_BOX + 1, 10], [-4, 3], [-4, 3]] } as const;
const LIFTS = 5;

/** Where the paw is from the box being taken until MEOWTH looks round, `onHead` with somebody stood where the box was. */
export function groping(ms: number, onHead: boolean, still: boolean): Paw {
  if (ms >= TURNS_AT_MS) {
    return AT_REST;
  }
  const spots = PATTED[onHead ? 'head' : 'ground'];
  const next = PATS_AT_MS.findIndex((at) => ms < at);
  if (still || next === -1) {
    const [back, across] = spots[spots.length - 1];
    return { back, across, lure: false };
  }
  const [[fromBack, fromAcross], [back, across]] = [next === 0 ? [0, 0] : spots[next - 1], spots[next]];
  const since = next === 0 ? 0 : PATS_AT_MS[next - 1];
  const share = (ms - since) / (PATS_AT_MS[next] - since);
  return { back: Math.round(between(fromBack, back, share) - LIFTS * Math.sin(Math.PI * share)), across: Math.round(between(fromAcross, across, share)), lure: false };
}

/** How far out the float is, in pixels from the middle of MEOWTH's tile, and how far behind each is the next one holding on. */
export const FLOAT_OUT = 34;
export const BETWEEN = 11;

/** How far they have been towed by then, in pixels: a jerk, and then faster and faster. */
export const towedBy = (ms: number): number => {
  const since = Math.max(0, ms - TOWED_AT_MS);
  return Math.round(since * 0.07 + (since * since) / 5200);
};
/** When the last of them is off the end of `water` tiles. */
export function towedOffMs(water: number): number {
  let ms = TOWED_AT_MS;
  while (towedBy(ms) < water * 16) {
    ms += 10;
  }
  return ms;
}
/** Skipping over the water as a flat stone does, each of them a beat behind the last: how many pixels up. */
export const skipping = (ms: number, who: number): number => (ms < TOWED_AT_MS ? 0 : Math.round(4 * Math.abs(Math.sin((ms - TOWED_AT_MS) / 95 - who * 0.9))));
/** How long the shadow under the float is, in pixels. */
export const shadowLong = (ms: number): number => Math.round(Math.min(1, Math.max(0, ms - SHADOW_AT_MS) / 420) * 46);
/** The float while nothing has it: a pixel up and a pixel down. */
export const floatBobs = (ms: number): number => Math.round(Math.sin(ms / 330));
