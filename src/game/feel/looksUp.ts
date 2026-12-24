import type { Direction } from '../movement/gridMovement';
import type { Point, Ring } from './theCast';

/**
 * Half of all casts catch nothing, and the game said "Not even a nibble..." over
 * an empty pond.
 *
 * Now, some of the times, what you were after comes up where your float was. Its
 * head is out of the water, it has a good look at you, it grins, and it is gone.
 *
 * It takes no time of its own: it is there beside the words, and ducks the moment
 * they are read. Not every time, or it is a clock and not a cheek. With less
 * motion asked for it stays down. Pure: `ui/TheCast.ts` draws it, for a raid and
 * the harbour alike. `LOOKS_UP` false is the empty pond.
 */
export const LOOKS_UP: boolean = true;

/** The first cast that nothing takes, and one in so many after it. */
const EVERY = 3;
/** Once the float is back in the hand (`COMES_IN_MS`): nobody looks at two things at once. */
export const UP_AT_MS = 300;
const RISES_MS = 150;
/** It has its look first, and then it finds you funny. */
export const GRINS_AT_MS = UP_AT_MS + 520;
/** Left alone it does not wait to be read. */
export const DUCKS_AT_MS = 2_300;
export const DUCKS_MS = 110;
/** The last ring it leaves. */
const SETTLES_MS = 620;

/** How much of it is out of the water, in pixels from the top of its head: the eyes, and no more. */
export const HEAD_PIXELS = 11;
/** It comes up a little too far, and sits back. */
const BOBS_PIXELS = 2;
const TREADS_MS = 420;

export const isItsTurn = (missedBefore: number): boolean => missedBefore % EVERY === 0;

/**
 * Which way it looks: at whoever cast. From under them that would be the back of
 * its head, so there it looks out of the picture instead.
 */
export const looksBack = (facing: Direction): Direction => (facing === 'left' ? 'right' : facing === 'right' ? 'left' : 'down');

export interface LookNow {
  /** Pixels of it out of the water. */
  readonly shown: number;
  readonly pose: 0 | 1;
  readonly grins: boolean;
  readonly rings: readonly Ring[];
  readonly drops: readonly Point[];
}

const ringOf = (ms: number): readonly Ring[] => (ms >= 0 && ms < SETTLES_MS ? [{ spread: ms / SETTLES_MS, aside: 0 }] : []);

/** Drops off it either side as it breaks the water, up and down again. */
function dropsOf(ms: number): readonly Point[] {
  const share = ms / 320;
  if (share < 0 || share >= 1) {
    return [];
  }
  return [-7, -5, 5, 8].map((across, index) => ({ x: Math.round(across * (0.7 + 0.6 * share)), y: -Math.round((14 + index * 3) * share * (1 - share)) }));
}

/** `ms` after nothing took it; `readAt` is when that was read, if it has been. Null once there is nothing left to see. */
export function looksUp(ms: number, readAt: number | null): LookNow | null {
  const down = { shown: 0, pose: 0, grins: false, rings: [], drops: [] } as const;
  const ducksAt = Math.min(DUCKS_AT_MS, readAt ?? DUCKS_AT_MS);
  // Read before it was up: it never comes.
  if (ducksAt <= UP_AT_MS) {
    return ms < ducksAt ? down : null;
  }
  if (ms < UP_AT_MS) {
    return down;
  }
  const since = ms - UP_AT_MS;
  if (ms < ducksAt) {
    const share = Math.min(1, since / RISES_MS);
    const settled = Math.min(1, Math.max(0, since - RISES_MS) / RISES_MS);
    return {
      shown: Math.round((HEAD_PIXELS + BOBS_PIXELS) * share - BOBS_PIXELS * settled),
      pose: Math.floor(since / TREADS_MS) % 2 === 0 ? 0 : 1,
      grins: ms >= GRINS_AT_MS,
      rings: ringOf(since % 1_100),
      drops: dropsOf(since),
    };
  }
  const gone = ms - ducksAt;
  if (gone >= SETTLES_MS) {
    return null;
  }
  return { ...down, shown: Math.round(HEAD_PIXELS * Math.max(0, 1 - gone / DUCKS_MS)), rings: ringOf(gone), drops: dropsOf(gone) };
}
