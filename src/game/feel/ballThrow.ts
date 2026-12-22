/**
 * A thrown ball that opens. It used to land at the foe's feet and the foe got
 * smaller; nothing said the one had taken the other.
 *
 * Now it is thrown at the Pokémon itself, leaving a trail; it opens where it
 * meets it, the Pokémon goes to light and is drawn in, specks of it after; and
 * the ball shuts, drops and bounces to where the shakes are watched. A Pokémon
 * that breaks out comes out of light, a little too big and then itself, with the
 * ball in two halves either side.
 *
 * It fits in the time the throw's own line always stood
 * (`BALL_THROWN_LINE_MS`), so nobody waits any longer to know. A press reads on
 * through it as it did. Reduced motion has the throw as it was.
 *
 * Pure: `BattleScene` draws it. `BALL_THROW` false is the throw as it was.
 */
export const BALL_THROW = true;

export const FLIGHT_MS = 340;
export const OPEN_MS = 250;
const DROP_MS = 130;
const BOUNCES = [
  { ms: 110, high: 7 },
  { ms: 60, high: 2 },
] as const;
/** The whole of it: thrown, opened, shut and still. */
export const THROW_MS = FLIGHT_MS + OPEN_MS + DROP_MS + BOUNCES.reduce((sum, { ms }) => sum + ms, 0);

const ARC_PX = 52;
const TURNS = 1.5;

export interface Spot {
  readonly x: number;
  readonly y: number;
}

export interface BallNow extends Spot {
  /** In degrees. */
  readonly angle: number;
}

/** The ball `ms` after it is thrown from `hand` at the Pokémon's `middle`, to end at its `feet`. */
export function ballAt(ms: number, hand: Spot, middle: Spot, feet: Spot): BallNow {
  if (ms < FLIGHT_MS) {
    const share = Math.max(0, ms) / FLIGHT_MS;
    return {
      x: Math.round(hand.x + (middle.x - hand.x) * share),
      y: Math.round(hand.y + (middle.y - hand.y) * share - Math.sin(Math.PI * share) * ARC_PX),
      angle: Math.round(share * TURNS * 360),
    };
  }
  let since = ms - FLIGHT_MS - OPEN_MS;
  if (since < 0) {
    return { ...middle, angle: 0 };
  }
  if (since < DROP_MS) {
    return { x: middle.x, y: Math.round(middle.y + (feet.y - middle.y) * (since / DROP_MS) ** 2), angle: 0 };
  }
  since -= DROP_MS;
  for (const { ms: long, high } of BOUNCES) {
    if (since < long) {
      return { x: feet.x, y: feet.y - Math.round(high * Math.sin((Math.PI * since) / long)), angle: 0 };
    }
    since -= long;
  }
  return { ...feet, angle: 0 };
}

/** The Pokémon while the ball takes it: how big it is still, and how far it is to the ball. Null until the ball opens. */
export function drawnIn(ms: number): { readonly size: number; readonly along: number } | null {
  if (ms < FLIGHT_MS) {
    return null;
  }
  const share = Math.min(1, (ms - FLIGHT_MS) / OPEN_MS);
  // White for a beat, and then all at once.
  const gone = Math.max(0, (share - 0.25) / 0.75) ** 2;
  return { size: 1 - gone, along: gone };
}

export interface Glow extends Spot {
  readonly size: number;
}

const ROUND = [0, 45, 90, 135, 180, 225, 270, 315].map((degrees) => (degrees * Math.PI) / 180);

/** Specks of light round the ball, from its middle: where it has flown, then what is drawn in after the Pokémon. */
export function throwGlow(ms: number): readonly Glow[] {
  if (ms < FLIGHT_MS || ms >= FLIGHT_MS + OPEN_MS) {
    return [];
  }
  const share = (ms - FLIGHT_MS) / OPEN_MS;
  const far = 34 * (1 - share) ** 1.4;
  return ROUND.map((angle, index) => ({
    x: Math.round(Math.cos(angle + share) * (far + (index % 2) * 6 * (1 - share))),
    y: Math.round(Math.sin(angle + share) * (far + (index % 2) * 6 * (1 - share)) * 0.8),
    size: share < 0.6 ? 3 : 2,
  }));
}

/** The ring the ball opens with, as its half width; null when there is none. */
export function openRing(ms: number): number | null {
  const since = ms - FLIGHT_MS;
  return since < 0 || since >= 130 ? null : Math.round(8 + since * 0.2);
}

export const BREAK_OUT_MS = 380;

/** A Pokémon breaking out `ms` after its line: how big it is, and whether it is still light. */
export function breakingOut(ms: number): { readonly size: number; readonly lit: boolean } {
  const share = Math.min(1, Math.max(0, ms / BREAK_OUT_MS));
  const grown = Math.min(1, share / 0.45);
  const over = share < 0.45 ? 0 : 0.12 * Math.sin((Math.PI * (share - 0.45)) / 0.55);
  return { size: 0.15 + 0.85 * grown + over, lit: share < 0.4 };
}

/** What flies off as it does, from the ball's middle: the two halves first, then specks. */
export function brokenBits(ms: number): readonly Glow[] {
  if (ms >= BREAK_OUT_MS) {
    return [];
  }
  const share = Math.max(0, ms) / BREAK_OUT_MS;
  const out = 1 - (1 - share) ** 2;
  return ROUND.map((angle, index) => ({
    x: Math.round(Math.cos(angle) * (10 + 34 * out)),
    y: Math.round(Math.sin(angle) * (6 + 24 * out) - 8 * Math.sin(Math.PI * share)),
    size: index % 2 === 0 ? 3 : 2,
  }));
}
