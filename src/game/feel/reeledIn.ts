import type { Point, Ring } from './theCast';

/**
 * In THE HARBOUR a bite is reeled in, named and let go, and all of that was a
 * line of words: you never saw what you had caught.
 *
 * Now the rod bends and something dark leaps, as it does on a raid
 * (`feel/theCast.ts`), and with the line that names it, it comes flying out of
 * the water in its own colours and into your hands, kicking. You hold it up. A
 * kind the ANGLER's book has never had is held up in the light, and one it has
 * is not, so you know before you have read it. Then it jumps back in.
 *
 * It is only drawn: the book is written before any of it. With less motion
 * asked for it is a still picture over your head while its line is up.
 * Pure: `ui/ReeledIn.ts` draws it. `REELED_IN` false is the words.
 */
export const REELED_IN: boolean = true;

/** It kicks, a picture every so often, for as long as it is held. */
const KICKS_MS = 130;
export const DIVES_MS = 460;
/** And until the last of the water has settled. */
export const LET_GO_MS = DIVES_MS + 520;
const DIVES_UP_PX = 16;

/** Which of its two pictures it is, `up` since it was caught. */
export function kicks(up: number): 0 | 1 {
  return up > 0 && Math.floor(up / KICKS_MS) % 2 === 1 ? 1 : 0;
}

export interface LetGoNow {
  /** Where the middle of it is, and how far over it has gone, in degrees; null once it is under. */
  readonly fish: (Point & { readonly angle: number }) | null;
  readonly rings: readonly Ring[];
  /** Water thrown up, from where it went in. */
  readonly drops: readonly Point[];
}

/** `ms` since it was let go of at `from`, to go in at `water`, or null once there is nothing of it left. */
export function letGoAt(ms: number, from: Point, water: Point): LetGoNow | null {
  if (ms >= LET_GO_MS) {
    return null;
  }
  const share = ms / DIVES_MS;
  if (share < 1) {
    const way = water.x === from.x ? 1 : Math.sign(water.x - from.x);
    return {
      fish: {
        x: Math.round(from.x + (water.x - from.x) * share),
        // Up out of your hands first, and down faster than it went up.
        y: Math.round(from.y + (water.y - from.y) * share ** 2 - DIVES_UP_PX * 4 * share * (1 - share)),
        angle: Math.round(way * 100 * share ** 1.5),
      },
      rings: [],
      drops: [],
    };
  }
  const since = (ms - DIVES_MS) / (LET_GO_MS - DIVES_MS);
  return {
    fish: null,
    rings: [{ spread: since, aside: 0 }, ...(since > 0.3 ? [{ spread: since - 0.3, aside: 0 }] : [])],
    drops: Array.from({ length: 9 }, (_drop, index) => {
      const across = (index - 4) / 4;
      const rise = (14 - 6 * Math.abs(across)) * (0.6 + 0.4 * ((index * 5) % 9) / 9);
      return { x: Math.round(across * (3 + 9 * since)), y: -Math.round(4 * rise * since * (1 - since)) };
    }),
  };
}
