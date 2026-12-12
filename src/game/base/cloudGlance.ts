import { ARENA_CENTRE, PIT_MAP_CENTRE } from './arenaHall';

/**
 * Oak's "Our town's under cloud. Grab it back!" at the rail, shown as it is
 * said. Five fresh players of 12 Dec 2026 could not read the line - "grab
 * what?", "which town? what cloud?" - and every one of them got it the moment
 * the cloud rolled off the P.C. after their first raid, six minutes later. The
 * idea worked once it was seen; the line came before the picture.
 *
 * So while Oak's box is up, the view glides from the rail out over the pit,
 * holds on the cloud lying over the vale - the harbour's own cloud, the one
 * the whole game is about (`base/pitHeldCloud.ts`) - and glides back, and
 * only then can the box be moved on. No new words: the line is the same, and
 * the cloud it names is on the screen while it is read.
 *
 * The usability report asked for the camera to go up the harbour's carpet to
 * the clouded P.C. instead, but the line is said in the great hall, a room
 * with no harbour in it, and building the harbour under its cloud for the
 * first time froze a phone-speed browser for about 3.4 seconds
 * (`docs/screens/oak-cloud-glance/`), so the hall's own cloud is what is shown.
 *
 * It is the first look's move (`hallOpening.ts`) run out and back, the pit's
 * rings sliding for where it is seen from, eased off and eased in, in whole
 * pixels. A new game hears the line once, and reduced motion never sees it.
 *
 * Phaser-free: `BaseScene` asks `cloudGlanceFrame` once a frame and draws it.
 */

type Point = { readonly x: number; readonly y: number };

/** Out from the rail to over the pit's middle. */
export const GLANCE_OUT_MS = 600;
/** Held on the cloud: long enough to see what it is. */
export const GLANCE_HOLD_MS = 800;
/** Back to the rail, where it was. */
export const GLANCE_BACK_MS = 600;
/** The whole of it: two seconds. */
export const GLANCE_MS = GLANCE_OUT_MS + GLANCE_HOLD_MS + GLANCE_BACK_MS;

/** Whether the line is shown: in the hall with the pit, to a player who has not asked for less motion. */
export function glancesAtTheCloud(hall: { readonly hasPit: boolean; readonly still: boolean }): boolean {
  return hall.hasPit && !hall.still;
}

/** Eased off and eased in, 0 to 1. */
function eased(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5 ? 4 * clamped * clamped * clamped : 1 - (-2 * clamped + 2) ** 3 / 2;
}

/** How far out over the pit the view is, 0 at the rail to 1 over its middle, `ms` in. */
export function glanceShare(ms: number): number {
  if (ms < GLANCE_OUT_MS) {
    return eased(ms / GLANCE_OUT_MS);
  }
  if (ms < GLANCE_OUT_MS + GLANCE_HOLD_MS) {
    return 1;
  }
  return 1 - eased((ms - GLANCE_OUT_MS - GLANCE_HOLD_MS) / GLANCE_BACK_MS);
}

/** Where the glance leaves from and comes back to: the hall's view as Oak's box went up. */
export interface GlanceRest {
  /** The middle of the camera's view, in hall pixels. */
  readonly view: Point;
  /** The middle of the player's figure, which the pit's rings are slid for at the rail. */
  readonly eye: Point;
}

export interface GlanceFrame {
  /** The middle of the camera's view this frame, in whole hall pixels. */
  readonly view: Point;
  /** Where the pit is seen from this frame, for its rings' slide. */
  readonly eye: Point;
  /** Whether the view is back where it left from, and the box may be moved on. */
  readonly done: boolean;
}

/**
 * The glance `ms` in. It leaves from and comes back to exactly the view it was
 * handed, so the frame after it is the frame before; over the pit it looks
 * straight down from over its middle, as the hall's first look does.
 */
export function cloudGlanceFrame(ms: number, rest: GlanceRest): GlanceFrame {
  const share = glanceShare(ms);
  const along = (from: Point, to: Point): Point => ({
    x: Math.round(from.x + (to.x - from.x) * share),
    y: Math.round(from.y + (to.y - from.y) * share),
  });
  return { view: along(rest.view, PIT_MAP_CENTRE), eye: along(rest.eye, ARENA_CENTRE), done: ms >= GLANCE_MS };
}
