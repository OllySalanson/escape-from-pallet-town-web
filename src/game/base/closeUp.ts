/**
 * The hall's camera coming in close on somebody, and stepping back again.
 *
 * At the hall's own size a PIDGEY is twelve points across on a phone, and the
 * whole of THE RAID ARENA is round it: the best moment of the beginning
 * (`pidgeyFindsJoy.ts`) was there to be missed (the judge, on a small phone, 22
 * Dec 2026). So the view goes in until they fill it, follows whatever it is on
 * a little behind, as somebody watching does, and steps back when it is over.
 *
 * It rests only at a whole zoom, twice over or three times, and is part way
 * between two of them only while it is on its way. Phaser-free: `BaseScene`
 * asks `closeUpFrame` once a frame and draws what it says.
 */

interface Point {
  readonly x: number;
  readonly y: number;
}

/** What is always left in view, in the hall's own pixels: three people and some floor round them. */
const KEEPS_WIDE = 120;
const KEEPS_HIGH = 108;
/** Going in, and stepping back. */
export const COMES_IN_MS = 460;
/** How quickly it closes on what it follows, a millisecond: a tile or so behind something flying. */
const FOLLOW_RATE = 0.01;

export interface CloseUp {
  /** How far in it is, 0 to 1, before easing. */
  readonly share: number;
  /** What it is on, in hall pixels. */
  readonly at: Point;
}

/** What is drawn: how close, and the middle of the view. */
export interface CloseView {
  readonly zoom: number;
  readonly middle: Point;
}

/** How close it goes on a stage of this size. */
export const closestZoom = ({ width, height }: { readonly width: number; readonly height: number }): number =>
  Math.min(3, Math.max(2, Math.floor(Math.min(width / KEEPS_WIDE, height / KEEPS_HIGH))));

/** One frame on: in on `on`, or stepping back with nothing to be on. Null once it has. */
export function closeUpFrame(was: CloseUp | null, on: Point | null, deltaMs: number): CloseUp | null {
  if (!on) {
    const share = (was?.share ?? 0) - deltaMs / COMES_IN_MS;
    return was && share > 0 ? { ...was, share } : null;
  }
  const near = 1 - Math.exp(-FOLLOW_RATE * deltaMs);
  const at = was ? { x: was.at.x + (on.x - was.at.x) * near, y: was.at.y + (on.y - was.at.y) * near } : on;
  return { share: Math.min(1, (was?.share ?? 0) + deltaMs / COMES_IN_MS), at };
}

/**
 * What that looks like, from the place's own view of the same frame, which is
 * `own` times over (a phone's yard is twice, `harbourZoom.ts`). Moved in whole
 * pixels of the stage, so nothing in it shakes.
 */
export function closeUpView({ share, at }: CloseUp, hall: Point, closest: number, own = 1): CloseView {
  const eased = share * share * (3 - 2 * share);
  const whole = (from: number, to: number): number => Math.round((from + (to - from) * eased) * closest) / closest;
  return { zoom: own + (closest - own) * eased, middle: { x: whole(hall.x, at.x), y: whole(hall.y, at.y) } };
}
