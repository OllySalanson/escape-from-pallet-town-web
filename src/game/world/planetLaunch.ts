import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { DRESS_FALLS_MS } from './planetGranny';

/**
 * What becomes of TEAM PLANET's pair, beaten: they go into orbit, and leave it.
 *
 * It is the joke they have been telling since the first mission without knowing
 * it. They wobble, come up off the ground at whoever is looking down on them,
 * bigger and bigger, go round each other faster and faster on a tipped gold ring
 * - the one on their hats, and round their ship - and are let go of, up and away
 * over the country, smaller and smaller, to a star each.
 * MEOWTH stays where it was, watches them out of sight, looks at the player, and
 * walks off after them.
 *
 * Everything here is where somebody is so many milliseconds in, in whole pixels
 * and quarter turns, so no pixel of anybody is ever half of one.
 */
export const WOBBLE_MS = 420;
export const ORBIT_MS = 1150;
export const AWAY_MS = 780;
/** He is let go of a beat after she is, and is a star a beat after. */
export const BEHIND_MS = 130;
export const STAR_MS = 620;
export const LETS_GO_AT_MS = WOBBLE_MS + ORBIT_MS;
/** When they are heard: as she is a star. Where they went up from, their words were over the player, who had not said it. */
export const WORDS_AT_MS = LETS_GO_AT_MS + AWAY_MS;
/** When the last of them is out of sight. */
export const LAUNCHED_MS = LETS_GO_AT_MS + AWAY_MS + BEHIND_MS + STAR_MS;

/** How many times round, and how wide and how high the ring is by the end of it, in pixels from its middle. */
const TURNS = 2.5;
const RING = { from: TILE_SIZE / 2, wide: 38, high: 15, tilt: -0.22 } as const;
/** How far off the ground the ring is by the end of it. */
const RING_LIFT = 30;
/** Tumbling: a quarter turn every so often. */
const QUARTER_MS = 85;

export type FlungSize = 'closest' | 'close' | 'near' | 'further' | 'far';

export interface Flung {
  /** Where their middle is, in pixels from the middle of the ground between them. */
  readonly x: number;
  readonly y: number;
  /** How they are drawn: on their feet still, or flung, at one of its sizes, or the star they went out as. */
  readonly as: 'standing' | FlungSize | 'star';
  /** Quarter turns, for flung. */
  readonly turn: 0 | 1 | 2 | 3;
  /** How far off the ground, for the shadow left on it: 0 on it, 1 as high as their ring. */
  readonly risen: number;
  /** Whether they are on the far side of their ring, and so behind whoever is on the near side. */
  readonly behind: boolean;
}

export const quarter = (ms: number, who: 0 | 1): 0 | 1 | 2 | 3 => ((Math.floor(Math.max(0, ms) / QUARTER_MS) * (who === 0 ? 1 : 3)) % 4) as 0 | 1 | 2 | 3;

/** How long they take to be drawn on to their ring from where they stood. */
const DRAWN_IN_MS = 240;

/** His star, from hers. */
export const HIS_STAR = { x: 25, y: 13 } as const;

/** From the middle of the ground between them, in pixels. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Where on the ring, `share` of the way through it: round once slowly and then not slowly. `from` is where they stood. */
function onTheRing(share: number, from: Spot): Spot & { readonly behind: boolean } {
  const angle = Math.atan2(from.y, from.x) + TURNS * 2 * Math.PI * share ** 2;
  const wide = RING.from + (RING.wide - RING.from) * share;
  const high = RING.high * Math.min(1, share * 1.6);
  const across = Math.cos(angle) * wide;
  const down = Math.sin(angle) * high;
  return { x: across, y: down + across * RING.tilt * share - RING_LIFT * share ** 1.4, behind: down < 0 };
}

/** `flown` of the way from where they left to where they are a star: off fast, and slower the further away they are, as anything going away looks. */
export function goingAway(flown: number, left: Spot, end: Spot): Spot & { readonly as: FlungSize } {
  const gone = 1 - (1 - flown) ** 2.6;
  return {
    x: Math.round(left.x + (end.x - left.x) * gone),
    y: Math.round(left.y + (end.y - left.y) * gone),
    as: flown < 0.1 ? 'closest' : flown < 0.22 ? 'close' : flown < 0.45 ? 'near' : flown < 0.74 ? 'further' : 'far',
  };
}

/**
 * Where one of the pair is, `ms` in, having stood at `from`: she is 0 and he is
 * 1. `star` is where she goes out, and he goes out beside it. Undefined once gone.
 */
export function flungAt(ms: number, who: 0 | 1, from: Spot, star: Spot): Flung | undefined {
  if (ms < WOBBLE_MS) {
    // On their feet, only just: a pixel either way.
    const sway = ms < 60 ? 0 : (Math.floor(ms / 70) + who) % 2 === 0 ? 1 : -1;
    return { x: from.x + sway, y: from.y, as: 'standing', turn: 0, risen: 0, behind: false };
  }
  const round = ms - WOBBLE_MS;
  const letGo = ORBIT_MS + (who === 0 ? 0 : BEHIND_MS);
  if (round < letGo) {
    const share = Math.min(1, round / ORBIT_MS);
    // He goes on round while he waits to be let go of.
    const at = onTheRing(round <= ORBIT_MS ? share : 1 + (round - ORBIT_MS) / ORBIT_MS / 2, from);
    const start = onTheRing(0, from);
    const left = Math.max(0, 1 - round / DRAWN_IN_MS);
    return {
      x: Math.round(at.x + (from.x - start.x) * left),
      y: Math.round(at.y + (from.y - start.y) * left),
      // Up is nearer, looked down on.
      as: share < 0.26 ? 'near' : share < 0.52 ? 'close' : 'closest',
      turn: quarter(round, who),
      risen: Math.min(1, share ** 1.4),
      behind: at.behind,
    };
  }
  const flown = (round - letGo) / AWAY_MS;
  const end = { x: star.x + (who === 0 ? 0 : HIS_STAR.x), y: star.y + (who === 0 ? 0 : HIS_STAR.y) };
  if (flown < 1) {
    return { ...goingAway(flown, onTheRing(who === 0 ? 1 : 1 + BEHIND_MS / ORBIT_MS / 2, from), end), turn: quarter(round, who), risen: 1, behind: false };
  }
  return round - letGo < AWAY_MS + STAR_MS ? { ...end, as: 'star', turn: 0, risen: 1, behind: false } : undefined;
}

const STAR_POINTS = 11;
/** From the middle of a star to the tail of what is said from it, clear of its points. */
export const UNDER_A_STAR = STAR_POINTS + 2;
/** The top of the tail of what they say, which hangs under their stars: `lower` for a third one, under his. */
export const wordsUnder = (star: Spot, lower = 0): Spot => ({ x: star.x + Math.round(HIS_STAR.x / 2), y: star.y + HIS_STAR.y + UNDER_A_STAR + lower });
/** The star one of them goes out as, `ms` after they do: how long its points are, in pixels. */
export function starPoints(ms: number): number {
  const share = Math.max(0, ms) / STAR_MS;
  return share >= 1 ? 0 : Math.max(1, Math.round(STAR_POINTS * Math.sin(Math.PI * Math.min(1, share * 1.15 + 0.1))));
}
/** How long one of them has been a star, `ms` in. */
export const starFor = (ms: number, who: 0 | 1): number => ms - LETS_GO_AT_MS - AWAY_MS - (who === 0 ? 0 : BEHIND_MS);

const RING_DOTS = 42;
/** The gold their ring is drawn in as they go round it: every so many degrees of it, in the pixels `flungAt` speaks. None before they are off the ground. */
export function ringDots(ms: number): readonly { readonly x: number; readonly y: number; readonly behind: boolean }[] {
  const round = ms - WOBBLE_MS;
  if (round < ORBIT_MS * 0.2 || round > ORBIT_MS + 220) {
    return [];
  }
  const share = Math.min(1, round / ORBIT_MS);
  // Let go of, it breaks up: every other dot, then every third.
  const every = round <= ORBIT_MS ? 1 : round <= ORBIT_MS + 110 ? 2 : 3;
  const wide = RING.from + (RING.wide - RING.from) * share;
  const high = RING.high * Math.min(1, share * 1.6);
  return Array.from({ length: RING_DOTS }, (_each, at) => (at / RING_DOTS) * 2 * Math.PI)
    .filter((_each, at) => at % every === 0)
    .map((angle) => {
      const across = Math.cos(angle) * wide;
      const down = Math.sin(angle) * high;
      return { x: Math.round(across), y: Math.round(down + across * RING.tilt * share - RING_LIFT * share ** 1.4), behind: down < 0 };
    });
}

const TRAIL_MS = 380;
const TRAIL_EVERY_MS = 17;
/**
 * The gold one of them leaves behind on the way out, the oldest of it first and
 * how wide each piece is: from their ring to their star, and gone into the star a
 * beat after they are.
 */
export function trailBehind(ms: number, who: 0 | 1, from: Spot, star: Spot): readonly (Spot & { readonly wide: number })[] {
  const leftAt = LETS_GO_AT_MS + (who === 0 ? 0 : BEHIND_MS);
  const pieces: (Spot & { readonly wide: number })[] = [];
  for (let ago = TRAIL_MS; ago > 0; ago -= TRAIL_EVERY_MS) {
    const then = ms - ago;
    const at = then >= leftAt && then <= leftAt + AWAY_MS ? flungAt(then, who, from, star) : undefined;
    if (at) {
      pieces.push({ x: at.x, y: at.y, wide: ago > TRAIL_MS * 0.66 ? 1 : ago > TRAIL_MS * 0.33 ? 2 : 3 });
    }
  }
  return pieces;
}

/** MEOWTH, left behind: it watches them up, and looks at the player for this long before it goes. */
export const CAT_LOOKS_AT_MS = LETS_GO_AT_MS + AWAY_MS + 600;
export const CAT_GOES_AT_MS = CAT_LOOKS_AT_MS + 900;
export const CAT_STEP_MS = 170;

/** And out of the sky after them, when they came in one, the dress (`planetGranny.ts`): on MEOWTH, who sits there in it a moment and is off. */
export const DRESS_FALLS_AT_MS = CAT_LOOKS_AT_MS - 200;
export const DRESS_LANDS_AT_MS = DRESS_FALLS_AT_MS + DRESS_FALLS_MS;
export const DRESSED_CAT_GOES_AT_MS = DRESS_LANDS_AT_MS + 1000;

/**
 * Where on the screen she goes out as a star, in the world's pixels: up it, on
 * the side the pair are not, clear of the clock and the compass at the right of
 * it and of the edges.
 */
export function starSeat(from: GridPosition, view: { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }): Spot {
  const width = view.right - view.left;
  const x = from.x * TILE_SIZE + TILE_SIZE / 2 - view.left < width / 2 ? 0.6 : 0.34;
  return { x: Math.round(view.left + width * x), y: Math.round(view.top + Math.min(46, (view.bottom - view.top) * 0.2)) };
}
