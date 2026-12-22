/**
 * The last ten seconds of a raid. The colour goes out of the world, all but
 * the ground round the player and the way out, which glows; and every other
 * step is heard, louder and louder.
 *
 * It runs from the clock's 0:10 to 0:00 and on through the hunters' fifteen
 * seconds after it, when the world is as grey as it gets: the clock already said
 * the time was going, and this is the time going. Nothing is slowed, hidden or
 * asked of anybody, and the clock and the compass keep their own colours.
 *
 * The rest of a raid has the player's feet in it too (`ownFeet.ts`), further apart
 * and a good deal quieter, on purpose: these are the ones that are heard.
 *
 * Pure: `ui/ColourDrain.ts` and `WorldScene` draw it. `LAST_SECONDS` false is a
 * raid that ends as it did.
 */
export const LAST_SECONDS = true;

const FROM_MS = 10_000;
/** How far gone it is as the clock reads 0:00, with the hunters' time still to come. */
const GONE_AT_ZERO = 0.7;

export interface RaidEnd {
  readonly remainingMs: number;
  readonly enraged: boolean;
  readonly graceRemainingMs: number;
  readonly graceMs: number;
}

/** How near the end is: 0 until ten seconds are left, 1 as the raid is lost. */
export function lastSeconds(raid: RaidEnd): number {
  if (!LAST_SECONDS) {
    return 0;
  }
  if (raid.enraged) {
    const spent = raid.graceMs > 0 ? 1 - Math.max(0, Math.min(raid.graceMs, raid.graceRemainingMs)) / raid.graceMs : 1;
    return GONE_AT_ZERO + (1 - GONE_AT_ZERO) * spent;
  }
  return Math.max(0, 1 - raid.remainingMs / FROM_MS) * GONE_AT_ZERO;
}

/** How much of the world's colour is gone, in the GBA's sixteenths: most of it early, so it is seen going. */
export function colourGone(share: number): number {
  return Math.round(Math.max(0, Math.min(1, share)) ** 0.7 * 15) / 16;
}

/** How loud a step is, or null for one that is not heard. Every other one: a step a tile is a run's patter. */
export function stepHeard(share: number, stepsTaken: number): number | null {
  return share > 0 && stepsTaken % 2 === 0 ? 0.3 + 0.7 * Math.min(1, share) : null;
}

/** One breath of the way out's light. */
const BREATH_MS = 900;

/** How bright the way out is, in eighths: up with the end coming, and breathing, unless the player asked for less motion. */
export function wayOutLight(share: number, nowMs: number, still: boolean): number {
  if (share <= 0) {
    return 0;
  }
  const breath = still ? 1 : 0.8 + 0.2 * Math.sin((nowMs / BREATH_MS) * Math.PI * 2);
  return Math.round(Math.min(1, 0.35 + share) * breath * 8) / 8;
}

/** The light on the ground round a way out: an oval of this many game pixels, seen from above and in front as the ground is. */
export const WAY_OUT_GLOW = { width: 128, height: 92 } as const;
const GLOW_STEPS = 5;
const GLOW_ALPHA = 0.62;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/** How strong one pixel of that light is, 0 to 255: steps of the same gold, dithered from one to the next. */
export function wayOutGlowAt(x: number, y: number): number {
  const { width, height } = WAY_OUT_GLOW;
  const out = Math.hypot((x + 0.5 - width / 2) / (width / 2), (y + 0.5 - height / 2) / (height / 2));
  if (out >= 1) {
    return 0;
  }
  const step = Math.min(GLOW_STEPS, Math.floor((1 - out) * GLOW_STEPS + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16));
  return Math.round((step / GLOW_STEPS) * GLOW_ALPHA * 255);
}
