import { breakingOut, brokenBits, BREAK_OUT_MS, type Glow, type Spot } from './ballThrow';

/**
 * The next Pokemon comes out of a ball. "BUG CATCHER sent out WEEDLE!" and the
 * WEEDLE was simply there, as if it had been painted on; so was your own when
 * you switched. Now the ball drops in, opens in light, and it grows out of it:
 * the same light it breaks out of a ball in (`ballThrow.ts`), so the two are one
 * thing seen twice. One called back goes to light and down into its ball.
 *
 * It starts with the line that says so and nothing waits for it: a hit read
 * through to lands on a Pokemon that is there. With less motion asked for it is
 * simply there, as it was. Pure. `SEND_OUT` false is the old appearing.
 */
export const SEND_OUT: boolean = true;

/** The ball's drop on to the spot, before it opens. */
export const BALL_IN_MS = 150;
export const SEND_OUT_MS = BALL_IN_MS + BREAK_OUT_MS;
export const CALL_BACK_MS = 240;

export interface ComingOut {
  /** The ball, from the middle of where it opens; null once it has. */
  readonly ball: (Spot & { readonly angle: number }) | null;
  /** The Pokemon: how big it is, and whether it is still light. Null before the ball opens. */
  readonly out: { readonly size: number; readonly lit: boolean } | null;
  readonly bits: readonly Glow[];
}

/** `ms` after the line, thrown from the `from` side: -1 the player's, 1 the foe's. */
export function comingOut(ms: number, from: -1 | 1): ComingOut {
  if (ms < BALL_IN_MS) {
    const share = Math.max(0, ms) / BALL_IN_MS;
    const left = 1 - share;
    return { ball: { x: Math.round(from * 34 * left), y: Math.round(-30 * left - 14 * Math.sin(Math.PI * share)), angle: Math.round(-from * 300 * left) }, out: null, bits: [] };
  }
  const since = ms - BALL_IN_MS;
  return { ball: null, out: breakingOut(since), bits: brokenBits(since) };
}

/** One called back: how big it is still, and how far down into its ball it has gone. White for a beat, then all at once. */
export function goingBack(ms: number): { readonly size: number; readonly along: number } {
  const share = Math.min(1, Math.max(0, ms / CALL_BACK_MS));
  const gone = Math.max(0, (share - 0.2) / 0.8) ** 2;
  return { size: 1 - gone, along: gone };
}
