import { ARENA_CENTRE, PIT_MAP_CENTRE } from './arenaHall';

/**
 * A new game's first look at THE RAID ARENA. NEW GAME went to black and the
 * hall was simply there, Oak at the rail, so the first sight of the place the
 * whole game is played from was a cut (the first session's look, 7 Dec 2026).
 * Now the hall opens looking straight down the pit from over its middle - the
 * vale under its cloud, the rings of steps round it - and the view comes down
 * over the steps to the rail where Oak is waiting, and then he speaks.
 *
 * A first view that sells the world, never a trailer (firstmate, 7 Dec 2026,
 * after the captain took the Arena's trailer out on 1 Dec for being in the
 * way): never longer than `OPENING_MS`, any key or a tap is at the rail at
 * once, a new game only, and reduced motion never sees it. It is the hall's
 * own art at its own size: the pit's rings slide apart for where the view is
 * looking from, as they do for a player walking round the rail
 * (`arenaHall.parallaxShift`), which is what makes the drop read as one.
 *
 * Phaser-free: `BaseScene` asks `openingFrame` once a frame and draws it.
 */

type Point = { readonly x: number; readonly y: number };

/** How long it looks straight down before it moves: long enough to see what it is looking at. */
export const OPENING_HOLD_MS = 200;
/** The whole of it, look and move: the cap, a second. */
export const OPENING_MS = 1000;

/**
 * Whether the hall opens with the first look: a new game choosing its partner
 * (`choosing`), come into the hall fresh rather than built again under a view
 * it already had (`held`: the hall rebuilt on YES, or from a reload), in the hall
 * with the pit (`hasPit`), and a player who has not asked for less motion (`still`).
 */
export function opensWithAFirstLook(hall: {
  readonly choosing: boolean;
  readonly held: boolean;
  readonly hasPit: boolean;
  readonly still: boolean;
}): boolean {
  return hall.choosing && !hall.held && hall.hasPit && !hall.still;
}

/** How far from over the pit to the rail the view has come, 0 to 1, `ms` in: held, then eased off and eased in. */
export function openingShare(ms: number): number {
  const t = Math.max(0, Math.min(1, (ms - OPENING_HOLD_MS) / (OPENING_MS - OPENING_HOLD_MS)));
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Where the view comes down to: the hall's own view of a new game at the rail, and the player it is seen from. */
export interface OpeningRest {
  /** The middle of the camera's view, in hall pixels, as the hall's camera stands it. */
  readonly view: Point;
  /** The middle of the player's figure, which the pit's rings are slid for at the rail. */
  readonly eye: Point;
}

export interface OpeningFrame {
  /** The middle of the camera's view this frame, in whole hall pixels. */
  readonly view: Point;
  /** Where the pit is seen from this frame, for its rings' slide. */
  readonly eye: Point;
  /** Whether the view has come to rest at the rail, and Oak may speak. */
  readonly done: boolean;
}

/**
 * The opening `ms` in. It starts over the pit's middle and seen from the
 * hall's middle, where the rings stand round one another with nothing slid,
 * and it ends exactly where the hall's own camera stands a new game, so the
 * first frame after it is the frame before.
 */
export function openingFrame(ms: number, rest: OpeningRest): OpeningFrame {
  const share = openingShare(ms);
  const along = (from: Point, to: Point): Point => ({
    x: Math.round(from.x + (to.x - from.x) * share),
    y: Math.round(from.y + (to.y - from.y) * share),
  });
  return { view: along(PIT_MAP_CENTRE, rest.view), eye: along(ARENA_CENTRE, rest.eye), done: ms >= OPENING_MS };
}
