/**
 * The weight of a landing in a raid: the view drops with the player, comes back
 * up past where it was and settles, and the partner, down a beat later, throws
 * a little dust of its own.
 *
 * The landing already had a ring of dust and a shake (`world/raidArrival.ts`).
 * The shake was Phaser's, which throws the picture a random few pixels in every
 * direction for as long as it runs: the same rattle whichever way something was
 * hit. A fall comes from above, so the view goes down and comes up, and nothing
 * goes sideways.
 *
 * It takes no time of its own: it is over before the landing hands the raid to
 * the player (`ARRIVAL_SETTLE_MS`), and it moves only the view, in whole game
 * pixels. A player who asks for reduced motion never sees a landing at all.
 *
 * `LANDING_DROP` false is the landing as it was, shake and all.
 */
export const LANDING_DROP = true;

/** How far down the view goes, how far back up past its place, and how long each leg takes. */
const DROP_PX = 7;
const REBOUND_PX = 2;
const DOWN_MS = 60;
const UP_MS = 110;
const SETTLE_MS = 90;
export const LANDING_DROP_MS = DOWN_MS + UP_MS + SETTLE_MS;

/** How far below its place the view is, this long after the player touched down: whole pixels, less than nothing on the rebound. */
export function landingDrop(sinceLanding: number): number {
  if (sinceLanding < 0 || sinceLanding >= LANDING_DROP_MS) {
    return 0;
  }
  if (sinceLanding < DOWN_MS) {
    // Fast at first and slowing: the ground stops it.
    const share = sinceLanding / DOWN_MS;
    return Math.round(DROP_PX * (1 - (1 - share) ** 2));
  }
  if (sinceLanding < DOWN_MS + UP_MS) {
    const share = (sinceLanding - DOWN_MS) / UP_MS;
    return Math.round(DROP_PX - (DROP_PX + REBOUND_PX) * share * share * (3 - 2 * share));
  }
  return -Math.round(REBOUND_PX * (1 - (sinceLanding - DOWN_MS - UP_MS) / SETTLE_MS));
}

/** How long the partner's dust hangs, how many puffs, and how far they go. */
export const PARTNER_DUST_MS = 200;
const PARTNER_PUFFS = 6;
const PARTNER_REACH_ACROSS = 13;
const PARTNER_REACH_UP = 5;

export interface PartnerPuff {
  /** From where the partner touched down, in whole pixels. */
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly light: boolean;
}

/** The partner's own ring of dust: a third of the player's, and gone sooner. */
export function partnerDustAt(sinceDown: number): readonly PartnerPuff[] {
  if (sinceDown < 0 || sinceDown >= PARTNER_DUST_MS) {
    return [];
  }
  const share = sinceDown / PARTNER_DUST_MS;
  const out = 1 - (1 - share) * (1 - share);
  return Array.from({ length: PARTNER_PUFFS }, (_each, index) => {
    const angle = ((index + 0.5) / PARTNER_PUFFS) * Math.PI * 2;
    return {
      x: Math.round(Math.cos(angle) * PARTNER_REACH_ACROSS * out),
      y: Math.round(Math.sin(angle) * PARTNER_REACH_UP * out),
      size: share < 0.6 ? 2 : 1,
      light: index % 2 === 0,
    };
  });
}
