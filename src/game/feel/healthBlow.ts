/**
 * What a hit took, seen on the health bar: the piece that is gone turns white,
 * hangs there for a blink, and then runs out.
 *
 * The bar used to slide from the old number to the new at one pace, so a hit
 * that took half and a scratch looked the same until the sliding was over, and
 * nobody watching the Pokemon saw either. Now the size of the blow is on the
 * bar the moment it lands. A heal is the same the other way: what is coming
 * shows pale, and the bar fills up to it.
 *
 * It is over in the time the slide took, so nothing waits any longer than it
 * did. With less motion asked for the bar slides as before. Pure: handed how
 * long ago the blow was. `HEALTH_BLOW` false is the slide for everybody.
 */
export const HEALTH_BLOW = true;

/** How long the piece that is gone hangs there, and how long it takes to run out. */
const HANG_MS = 170;
const RUN_MS = 230;
export const HEALTH_BLOW_MS = HANG_MS + RUN_MS;

export const HEALTH_INK = { lost: 0xf8f8f8, coming: 0xa8e8b0 } as const;

export interface BarNow {
  /** Where the bar's own colour ends, in health. */
  readonly solid: number;
  /** Where the white, or the pale, ends beyond it. */
  readonly edge: number;
  /** The number to say. */
  readonly said: number;
}

export function healthBlow(from: number, to: number, ms: number): BarNow {
  const run = Math.max(0, Math.min(1, (ms - HANG_MS) / RUN_MS));
  // Away slowly and then all at once, as if it had been held.
  const moving = Math.round(from + (to - from) * run * run);
  return to < from ? { solid: to, edge: moving, said: moving } : { solid: moving, edge: to, said: moving };
}
