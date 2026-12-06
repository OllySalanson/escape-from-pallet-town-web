/**
 * The map maker by touch: one finger draws, as a pen does, and two move the
 * map and pinch it closer or further, as every drawing app on a phone does.
 * A finger has no middle button and no Space bar, so without this a phone
 * could move a big map only by its overview (the phone hunt, 6 Dec 2026).
 *
 * Pure: the scene hands in where the fingers are and where the window was
 * scrolled when the second one came down, and is told where to scroll it and
 * whether the pinch has gone far enough for a zoom step.
 */

export interface Finger {
  readonly x: number;
  readonly y: number;
}

/** Two fingers taking hold of the map: where they were, and where the window was. */
export interface TwoFingerHold {
  /** The point half way between them, in client pixels. */
  readonly mid: Finger;
  /** How far apart they were, in client pixels; never zero. */
  readonly spread: number;
  readonly left: number;
  readonly top: number;
}

/**
 * How much wider or narrower than at the hold the fingers must be for one
 * zoom step. `MAKER_ZOOMS` doubles a step, so a pinch to half or to double
 * is a step's worth; this is a little short of it, so a step comes while the
 * fingers are still moving rather than at the end of a long reach.
 */
export const PINCH_STEP = 1.5;

export function takeHold(a: Finger, b: Finger, left: number, top: number): TwoFingerHold {
  return { mid: middle(a, b), spread: Math.max(1, apart(a, b)), left, top };
}

/**
 * Where the window goes for fingers now at `a` and `b`: the map moves with
 * the point between them, as it does under one finger in a photo viewer.
 * `zoom` is +1 once they have spread `PINCH_STEP` times wider than at the
 * hold, -1 once they have closed by as much, 0 otherwise; after a step the
 * scene takes a fresh hold, so a long pinch steps again.
 */
export function moveHeld(
  hold: TwoFingerHold,
  a: Finger,
  b: Finger,
): { readonly left: number; readonly top: number; readonly zoom: -1 | 0 | 1 } {
  const mid = middle(a, b);
  const ratio = Math.max(1, apart(a, b)) / hold.spread;
  return {
    left: hold.left - (mid.x - hold.mid.x),
    top: hold.top - (mid.y - hold.mid.y),
    zoom: ratio >= PINCH_STEP ? 1 : ratio <= 1 / PINCH_STEP ? -1 : 0,
  };
}

export function middle(a: Finger, b: Finger): Finger {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function apart(a: Finger, b: Finger): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
