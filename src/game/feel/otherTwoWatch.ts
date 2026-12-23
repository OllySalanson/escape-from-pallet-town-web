/**
 * The two that were not chosen, out of their balls on THE RAID ARENA's rail to
 * see who was. They stand on the gate's sill, small, while the one that was
 * leaps up at the player; they hop as it comes down to the player's heel, and
 * look on for a second. Then OAK's goes along the sill to him, and BLUE's down
 * to BLUE when he comes for it, each white and into its ball as it gets there.
 *
 * Nobody waits for it: it is all behind the box about the partner and BLUE's
 * walk up the hall. Pure: `ui/TheOtherTwo.ts` draws it.
 */

/** White for this long as each comes out of its ball. */
const LIT_MS = 110;
/** How long they look on, from the partner landing at the player's heel. */
export const WATCH_MS = 1000;
const CHEER_MS = 240;
const CHEER_HIGH = 5;
/** Over to whoever is taking it. */
export const GOES_MS = 420;
const GOES_HIGH = 14;
const WHITE_AGAIN_MS = 130;
/** One foot and then the other, as everything standing about in FireRed does. */
const STEP_MS = 360;

export interface OtherNow {
  /** How far it is from the sill to whoever is taking it, 0 to 1. */
  readonly along: number;
  /** Off the ground, in whole pixels. */
  readonly lift: number;
  readonly lit: boolean;
  readonly pose: 0 | 1;
}

/** One of them, `ms` after YES; `cheeredAt` is when the partner landed and `wentAt` when it was called over, if they have been. Null once it is in its ball. `still` is for somebody who has asked for less motion: it stands there and looks on, and is gone when it is called. */
export function otherAt(ms: number, cheeredAt: number | null, wentAt: number | null, still = false): OtherNow | null {
  if (still) {
    return wentAt === null ? { along: 0, lift: 0, lit: false, pose: 0 } : null;
  }
  if (wentAt !== null) {
    const share = (ms - wentAt) / GOES_MS;
    return share >= 1 ? null : { along: share, lift: Math.round(Math.sin(share * Math.PI) * GOES_HIGH), lit: ms - wentAt > GOES_MS - WHITE_AGAIN_MS, pose: 1 };
  }
  const cheering = cheeredAt === null ? 1 : (ms - cheeredAt) / CHEER_MS;
  const lift = cheering < 1 ? Math.round(Math.sin(cheering * Math.PI) * CHEER_HIGH) : 0;
  return { along: 0, lift, lit: ms < LIT_MS, pose: lift > 0 || Math.floor(ms / STEP_MS) % 2 ? 1 : 0 };
}
