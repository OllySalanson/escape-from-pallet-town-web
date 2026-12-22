/**
 * Your Pokemon is nearly down, and its health bar says so like a heart: two
 * quick beats and a rest, the red going pale and the bar's edge lighting red.
 *
 * The alarm sounded once as it fell that low, and then the plate stood as still
 * as a full one. Now a player choosing what to do next can feel it without
 * reading a number. It is on yours alone; a foe's bar is red and still, because
 * that is good news. It costs nothing and holds nothing up, and with less motion
 * asked for the bar is only red. Pure. `LOW_HEALTH_BEATS` false is the still bar.
 */
export const LOW_HEALTH_BEATS: boolean = true;

/** The share of its health the alarm sounds at (FireRed's red). */
export const LOW_HEALTH = 0.2;

/** From one pair of beats to the next, the second beat after the first, and how long each takes to fade. */
const PAIR_MS = 1150;
const SECOND_MS = 210;
const FADE_MS = 190;

export const isLow = (hp: number, maxHp: number): boolean => hp > 0 && hp <= maxHp * LOW_HEALTH;

/** How lit the bar is, 0 to 1 in quarters as the GBA steps a palette, this long after the alarm. */
export function lowBeat(ms: number): number {
  const at = ms % PAIR_MS;
  const since = at < SECOND_MS ? at : at - SECOND_MS;
  const strength = (1 - since / FADE_MS) * (at < SECOND_MS ? 1 : 0.7);
  return Math.max(0, Math.ceil(strength * 4) / 4);
}
