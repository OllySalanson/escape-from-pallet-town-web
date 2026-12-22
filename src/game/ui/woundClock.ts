/**
 * The clock winding itself up, on the one raid where it grows.
 *
 * A save's first two raids run on 2:30 and the third on the full clock
 * (`hub/firstRaid.ts` `raidClockFor`). A longer clock that was simply there
 * would be missed, and a sentence about it skipped, so the time is seen to
 * arrive: "+2:30" pops up over the player's head as the raid becomes theirs,
 * flies into the clock as a find flies into the pack, and the clock takes it
 * in a notch at a time, clicking like a key turned in its back, up to 5:00.
 *
 * It runs on the scene's clock and never the raid's, over a player who can
 * already walk. `still` is reduced motion: the words stand over the player's
 * head without going anywhere, and the clock reads its new time at once.
 */

/** How long "+2:30" stands over the player's head before it goes. */
const GIFT_STANDS_MS = 480;
/** How long it is in the air. */
const GIFT_FLIES_MS = 420;
/** The notches the clock is wound by, and how long each takes. */
const NOTCHES = 10;
const NOTCH_MS = 60;
/** How long the clock stays in its new ink once it is wound. */
const SETTLES_MS = 500;

/** When the gift reaches the clock, and the winding is heard (`clockWound`). */
export const GIFT_LANDS_MS = GIFT_STANDS_MS + GIFT_FLIES_MS;

const WOUND_MS = GIFT_LANDS_MS + NOTCHES * NOTCH_MS;

/** How long the whole of it takes. */
export const CLOCK_WINDS_MS = WOUND_MS + SETTLES_MS;

/** How far the words rise as they pop up over the player's head, a step at a time, in whole pixels. */
const POP: readonly number[] = [0, 3, 6, 5];
const POP_STEP_MS = 50;

export interface WoundClock {
  /** The time the clock shows. */
  readonly shownMs: number;
  /** Whether its digits are in the gift's ink: from when it lands until it has settled. */
  readonly gained: boolean;
  /** How far the chip stands out past its own edge, in its own pixels: a click on every other notch, and a last one as it is full. */
  readonly swell: 0 | 1 | 2;
  /** The words on their way: how far up over the head they have popped, and how much of the flight is done, 0 to 1. Null once they are in the clock. */
  readonly gift: { readonly risen: number; readonly flown: number } | null;
}

/** The clock `ageMs` into being wound up by `gainMs` to `fullMs`; before it starts it stands where it stood on the raid before. */
export function woundClock(fullMs: number, gainMs: number, ageMs: number, still = false): WoundClock {
  const before = fullMs - gainMs;
  if (ageMs < 0) {
    return { shownMs: before, gained: false, swell: 0, gift: null };
  }
  if (still) {
    return { shownMs: fullMs, gained: ageMs < CLOCK_WINDS_MS, swell: 0, gift: ageMs < CLOCK_WINDS_MS ? { risen: 5, flown: 0 } : null };
  }
  if (ageMs < GIFT_LANDS_MS) {
    return {
      shownMs: before,
      gained: false,
      swell: 0,
      gift: {
        risen: POP[Math.min(POP.length - 1, Math.floor(ageMs / POP_STEP_MS))],
        flown: Math.max(0, (ageMs - GIFT_STANDS_MS) / GIFT_FLIES_MS),
      },
    };
  }
  const notch = Math.min(NOTCHES, Math.floor((ageMs - GIFT_LANDS_MS) / NOTCH_MS) + 1);
  const sinceWound = ageMs - WOUND_MS;
  return {
    shownMs: before + (gainMs * notch) / NOTCHES,
    gained: sinceWound < SETTLES_MS,
    swell: sinceWound >= 0 ? (sinceWound < NOTCH_MS ? 2 : sinceWound < NOTCH_MS * 2 ? 1 : 0) : notch % 2 === 1 ? 1 : 0,
    gift: null,
  };
}
