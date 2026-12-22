/**
 * A miss is a miss because the other one moved. The attacker leaned, nothing
 * happened, and a line said it had missed; now the one it was after skips back
 * out of the way as the blow comes, leaving a faint one of itself where it was,
 * and steps in again. A miss reads as somebody
 * being quick, on both sides of the field.
 *
 * It is on the attack's own clock and nothing waits for it. With less motion
 * asked for nobody moves. Pure. `SIDESTEP` false is the lean and the line.
 */
export const SIDESTEP: boolean = true;

const OUT_MS = 80;
const HELD_MS = 130;
const BACK_MS = 170;
export const SIDESTEP_MS = OUT_MS + HELD_MS + BACK_MS;
const FAR_PX = 34;
const HOP_PX = 12;

/** How far out of its place it is, away from the blow (`x`, to be turned the right way) and off the ground (`up`). */
export function sidestepAt(ms: number): { readonly x: number; readonly up: number } {
  if (ms <= 0 || ms >= SIDESTEP_MS) {
    return { x: 0, up: 0 };
  }
  if (ms < OUT_MS) {
    const share = ms / OUT_MS;
    return { x: Math.round(FAR_PX * (1 - (1 - share) ** 2)), up: Math.round(HOP_PX * Math.sin(Math.PI * share)) };
  }
  const share = Math.max(0, ms - OUT_MS - HELD_MS) / BACK_MS;
  return { x: Math.round(FAR_PX * (1 - share * share * (3 - 2 * share))), up: 0 };
}

/** How much is left to see of the one it left behind. */
export const leftBehind = (ms: number): number => (ms <= 0 || ms >= OUT_MS + HELD_MS ? 0 : 0.6 * (1 - ms / (OUT_MS + HELD_MS)));
