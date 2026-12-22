/**
 * The small things a raid does back when something happens to it: a shake of
 * the head, a thump, a stamp, a number knocked off the clock.
 *
 * The captain, 22 Dec 2026: "when you click on something, there's a little
 * rumble and stuff like that". They stand where a box of words stood, so each
 * says its one thing at a glance and is over: about a third of a second
 * (`REACTION_MS`), on the scene's clock and never the raid's, with no key to
 * press and nothing held up behind it. A new reaction is made of these before
 * it is made of anything else, so the whole game shakes its head the same way.
 *
 * Every offset is whole game pixels, and `still` is reduced motion
 * (`reducedMotion.ts`): the colour and the words change, and nothing moves.
 */

/** The longest a reaction moves for. */
export const REACTION_MS = 330;

/** How long each way a shake of the head goes. */
const SHAKE_STEP_MS = 60;

/** How far to one side a thing shaking its head stands: -1, 0 or 1 pixel. No, there is no room; no, not without the key. */
export function headShake(ageMs: number, lengthMs = REACTION_MS, still = false): -1 | 0 | 1 {
  if (still || ageMs < 0 || ageMs >= lengthMs) {
    return 0;
  }
  return Math.floor(ageMs / SHAKE_STEP_MS) % 2 === 0 ? -1 : 1;
}

/** A heart's two beats, the second the smaller: how many pixels a chip stands out past its own edge, a sixth of the thump at a time. */
const THUMP: readonly (0 | 1 | 2)[] = [2, 1, 0, 1, 1, 0];

/** How far a chip that thumps swells each way, in pixels. */
export function thumpSwell(ageMs: number, still = false): 0 | 1 | 2 {
  if (still || ageMs < 0 || ageMs >= REACTION_MS) {
    return 0;
  }
  return THUMP[Math.floor((ageMs / REACTION_MS) * THUMP.length)];
}

/** How many times the clock's digits change as a price comes off them. */
const CLOCK_DROPS = 6;

/** How long the price is on the screen once it has been knocked off the clock, falling at first. */
export const PRICE_SHOWN_MS = 1_000;

/** The bounce as it lands: how long, and how far back up of the way it fell. */
const PRICE_BOUNCE_MS = 90;
const PRICE_BOUNCE = 0.05;

/** The clock as time is knocked off it. */
export interface KnockedClock {
  /** The time to show, running down from what it was to what it is. */
  readonly shownMs: number;
  /** Whether the digits are red: from the first drop until the price has gone. */
  readonly red: boolean;
  /** How far the price has fallen, from 0 on the clock to 1 at rest under the corner; null before it is off the clock, and after it has gone. */
  readonly fallen: number | null;
}

/**
 * The clock `ageMs` after `costMs` was taken off it: what it stood at, then
 * the digits running down to what is left with the price dropping out from
 * under them. Before it starts - the world still coming up from black after the
 * fight it was paid in - the clock shows what it stood at, so the drop is seen.
 */
export function knockedClock(remainingMs: number, costMs: number, ageMs: number, still = false): KnockedClock {
  if (ageMs < 0) {
    return { shownMs: remainingMs + costMs, red: false, fallen: null };
  }
  if (ageMs >= PRICE_SHOWN_MS) {
    return { shownMs: remainingMs, red: false, fallen: null };
  }
  const along = still ? 1 : Math.min(1, ageMs / REACTION_MS);
  const dropped = Math.min(CLOCK_DROPS, Math.floor(along * CLOCK_DROPS) + 1) / CLOCK_DROPS;
  return {
    shownMs: remainingMs + costMs * (1 - dropped),
    red: true,
    // Dropped, not slid: slow off the clock, quick at the end, and a bounce.
    fallen: along < 1 ? along * along : !still && ageMs < REACTION_MS + PRICE_BOUNCE_MS ? 1 - PRICE_BOUNCE : 1,
  };
}
