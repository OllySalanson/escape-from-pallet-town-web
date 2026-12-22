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

/** How long the picture of what would open a thing stands over it. */
export const WANTED_SHOWN_MS = 900;

/** A nod: a pixel down and up again, twice. Yes, that is the one. */
export function headNod(ageMs: number, still = false): 0 | 1 {
  if (still || ageMs < 0 || ageMs >= REACTION_MS) {
    return 0;
  }
  return Math.floor(ageMs / SHAKE_STEP_MS) % 2 === 0 ? 1 : 0;
}

/** How long a crate takes from the press to its lid standing open, when what is in it comes up beside it. */
export const CRATE_OPEN_MS = 240;

/** How long a Lockpick is in the lock before it turns and snaps, and the lid can go. */
export const PICK_TURNS_MS = 90;

/** A crate on its way open: how far off the ground it is, and how its lid stands. */
export interface CratePose {
  readonly rise: number;
  readonly lid: 'shut' | 'ajar' | 'open';
}

/** The hop: up with a jolt, the lid coming away at the top, and down with it open. */
const CRATE_HOP: readonly (CratePose & { readonly untilMs: number })[] = [
  { untilMs: 40, rise: 2, lid: 'shut' },
  { untilMs: 80, rise: 4, lid: 'ajar' },
  { untilMs: 130, rise: 5, lid: 'ajar' },
  { untilMs: 170, rise: 3, lid: 'open' },
];

/** When the crate is back on the ground, for its thud and its dust. */
export const CRATE_LANDS_MS = 170;

/** The crate `ageMs` after it was opened. */
export function crateOpening(ageMs: number, still = false): CratePose {
  const at = still ? undefined : CRATE_HOP.find((step) => ageMs < step.untilMs);
  return at && ageMs >= 0 ? { rise: at.rise, lid: at.lid } : { rise: 0, lid: ageMs < 0 ? 'shut' : 'open' };
}

/** One small thing in the air, in whole pixels off where it started. */
export interface Loose {
  readonly x: number;
  readonly y: number;
}

/** How long leaves shaken out of a tree take to come down. */
export const LEAVES_MS = 420;

/** Where each leaf leaves the crown, how long after the shake begins, and which way it drifts. */
const LEAVES: readonly { readonly x: number; readonly y: number; readonly afterMs: number; readonly drift: -1 | 1 }[] = [
  { x: -6, y: -2, afterMs: 0, drift: -1 },
  { x: 5, y: -4, afterMs: 30, drift: 1 },
  { x: -2, y: 1, afterMs: 60, drift: 1 },
  { x: 7, y: 1, afterMs: 90, drift: -1 },
  { x: 1, y: -5, afterMs: 120, drift: -1 },
];
const LEAF_FALL_PX = 15;

/** The leaves coming down off a tree that was shaken, off the middle of its crown: rocking from side to side as they go. */
export function shakenLeaves(ageMs: number, still = false): readonly (Loose & { readonly light: boolean })[] {
  if (still) {
    return [];
  }
  return LEAVES.flatMap((leaf, index) => {
    const along = (ageMs - leaf.afterMs) / (LEAVES_MS - 120);
    if (along < 0 || along >= 1) {
      return [];
    }
    return [{
      x: leaf.x + Math.round(Math.sin(along * Math.PI * 2) * 2) * leaf.drift,
      y: leaf.y + Math.round(along * LEAF_FALL_PX),
      light: index % 2 === 0,
    }];
  });
}

/** How long the two halves of a snapped Lockpick are in the air. */
export const SNAP_MS = 300;

/** The halves of a pick that has just snapped, off where it stood in the lock: up a little, out, and down. */
export function snappedHalves(ageMs: number, still = false): { readonly left: Loose; readonly right: Loose } | null {
  if (ageMs < 0 || ageMs >= SNAP_MS) {
    return null;
  }
  const along = still ? 0 : ageMs / SNAP_MS;
  const out = still ? 2 : Math.round(2 + along * 9);
  const y = Math.round(along * along * 26 - along * 12);
  return { left: { x: -out, y }, right: { x: out, y } };
}
