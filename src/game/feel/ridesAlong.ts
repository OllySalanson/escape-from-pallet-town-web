import type { Direction } from '../movement/gridMovement';

/**
 * On the Bicycle your partner comes too. A small one jumps in the basket on the
 * front and sits there with its face in the wind; a big one gets up on the back,
 * and there is a good deal more of it than there is of the bicycle.
 *
 * It ran behind, as it does behind somebody walking, at twice the pace on the
 * same two frames. It is seated by its picture's own height, so every one of
 * them that follows has a seat. Nothing waits for it: ridden off at once, it
 * lands where the bicycle has got to. With less motion asked for it is simply
 * on. Pure. `RIDES_ALONG` false is the running behind.
 */
export const RIDES_ALONG: boolean = true;

export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Where its picture goes from the rider's, both of them 32 pixels square. */
export interface Seat extends Spot {
  readonly isInFront: boolean;
  /** Its head is over the rider's, where the rider's mark hangs. */
  readonly isOverHead: boolean;
}

/** The first painted row of one small enough for the basket: twenty pixels tall, or less. */
const SMALL_FROM_ROW = 10;
export const fitsTheBasket = (topPixelY: number): boolean => topPixelY >= SMALL_FROM_ROW;

/** The row of the rider's picture its cap starts on. */
const CAP_ROW = 7;
const OVER_THE_CAP = 6;

export function seatOn(facing: Direction, topPixelY: number): Seat {
  const isSmall = fitsTheBasket(topPixelY);
  if (facing === 'left' || facing === 'right') {
    const ahead = facing === 'left' ? -1 : 1;
    return { x: ahead * (isSmall ? 12 : -9), y: isSmall ? -8 : -6, isInFront: isSmall, isOverHead: false };
  }
  // The one nearer whoever is looking is seen whole, and the other over its head.
  const isNearer = isSmall === (facing === 'down');
  return isNearer
    ? { x: 0, y: isSmall ? -2 : -1, isInFront: true, isOverHead: false }
    : { x: 0, y: CAP_ROW - OVER_THE_CAP - topPixelY + (isSmall ? 0 : -2), isInFront: false, isOverHead: true };
}

export const LEAP_MS = 340;
const LEAP_HIGH = 16;

/** On its way up, or down again, in whole pixels. */
export function leapingAt(ms: number, from: Spot, to: Spot): Spot {
  const share = Math.min(1, Math.max(0, ms / LEAP_MS));
  return {
    x: Math.round(from.x + (to.x - from.x) * share) + 0,
    y: Math.round(from.y + (to.y - from.y) * share - LEAP_HIGH * 4 * share * (1 - share)) + 0,
  };
}

const SINKS_MS = 110;
const BUMP_EVERY_MS = 280;
const BUMP_MS = 100;

/** How far down it is in its seat `ms` after it leapt for it: it lands with a dip, and rides the bumps. */
export function sunkInSeat(ms: number, isMoving: boolean): number {
  const seated = ms - LEAP_MS;
  if (seated < 0) {
    return 0;
  }
  return seated < SINKS_MS ? 2 : isMoving && seated % BUMP_EVERY_MS < BUMP_MS ? -1 : 0;
}

/** The basket, drawn over whoever is in it: a letter to a pixel, and where it hangs from the rider's picture. Behind the rider it is not seen. */
export const BASKET_INKS: Readonly<Record<string, number>> = { d: 0x503020, l: 0xd8a860, m: 0xa87038 };
const FROM_THE_SIDE = ['ddddddddddd', 'dlmlmlmlmld', 'dmlmlmlmlmd', 'dlmlmlmlmld', 'dmlmlmlmlmd', '.ddddddddd.'];
const FROM_THE_FRONT = ['dddddddddddd', 'dlmlmlmlmlmd', 'dmlmlmlmlmld', 'dlmlmlmlmlmd', 'dmlmlmlmlmld', '.dddddddddd.'];

export function basketOn(facing: Direction): (Spot & { readonly rows: readonly string[] }) | null {
  switch (facing) {
    case 'left':
      return { x: -2, y: 18, rows: FROM_THE_SIDE };
    case 'right':
      return { x: 23, y: 18, rows: FROM_THE_SIDE };
    case 'down':
      return { x: 10, y: 21, rows: FROM_THE_FRONT };
    case 'up':
      return null;
  }
}
