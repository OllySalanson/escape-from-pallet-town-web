/**
 * The third wobble of a thrown ball, in slow motion: the field goes dark round
 * the ball, it leans one way, hangs, leans the other, hangs, and comes upright -
 * and then it clicks shut, or it does not.
 *
 * Every wobble used to be the same fifth of a second and the catch was the line
 * after it, so the one moment that decides a catch looked like the two before.
 * It is slow whenever a ball gets that far, caught or not: slow only for a
 * catch, it would give the answer away.
 *
 * A press reads the line on as it always did, so nobody waits for it who does
 * not want to, and a fight costs the raid's clock nothing. Reduced motion gets
 * the wobble as it was. Pure, and timed by the milliseconds it is handed;
 * `BattleScene` draws it. `LAST_WOBBLE` false is every wobble as it was.
 */
export const LAST_WOBBLE = true;

/** Which wobble is the last a ball can have. */
export const LAST_WOBBLE_COUNT = 3;

/** How far it leans, in degrees, and how far it rolls doing it, in game pixels. */
const LEAN = 34;
const ROLL_PX = 7;

/** The wobble, leg by leg: where it leans to, how long it takes to get there, and how long it hangs. */
const LEGS = [
  { lean: -1, ms: 240, hangMs: 90 },
  { lean: 1, ms: 300, hangMs: 130 },
  { lean: 0, ms: 200, hangMs: 60 },
] as const;

/** From the first lean to upright and still. */
export const LAST_WOBBLE_MS = LEGS.reduce((sum, leg) => sum + leg.ms + leg.hangMs, 0);
/** When the second lean begins, which knocks again as the first did with its line. */
export const SECOND_LEAN_MS = LEGS[0].ms + LEGS[0].hangMs;
/** The click's own moment, before the line that says it was caught. */
export const CLICK_MS = 340;

/** How long the line stands: to the answer, and through the click if that is what it was. */
export function lastWobbleLineMs(caught: boolean): number {
  return LAST_WOBBLE_MS + (caught ? CLICK_MS : 0);
}

/** The dark round the ball: how much of it there is, in the GBA's sixteenths, and how fast it comes and goes. */
const DARK_SIXTEENTHS = 9;
const DARK_IN_MS = 180;
const DARK_OUT_MS = 160;

export interface WobblePose {
  readonly angle: number;
  /** From where the ball lies, in whole game pixels. */
  readonly x: number;
  readonly y: number;
  /** How dark the field is, 0 to 1. */
  readonly dark: number;
  /** Whether it has clicked shut. */
  readonly clicked: boolean;
}

const eased = (share: number): number => share * share * (3 - 2 * share);
const sixteenths = (share: number): number => Math.round(share * DARK_SIXTEENTHS) / 16;

export function wobblePose(elapsedMs: number, caught: boolean): WobblePose {
  const at = Math.max(0, elapsedMs);
  if (at >= LAST_WOBBLE_MS) {
    const since = at - LAST_WOBBLE_MS;
    return {
      angle: 0,
      x: 0,
      // The latch: down a pixel as it shuts, and up.
      y: caught && since < 60 ? 1 : 0,
      dark: sixteenths(Math.max(0, 1 - since / DARK_OUT_MS)),
      clicked: caught,
    };
  }
  let from = 0;
  let left = at;
  let lean = 0;
  for (const leg of LEGS) {
    if (left < leg.ms) {
      lean = from + (leg.lean - from) * eased(left / leg.ms);
      break;
    }
    left -= leg.ms;
    lean = leg.lean;
    if (left < leg.hangMs) {
      break;
    }
    left -= leg.hangMs;
    from = leg.lean;
  }
  return {
    angle: lean * LEAN,
    x: Math.round(lean * ROLL_PX),
    y: 0,
    dark: sixteenths(Math.min(1, at / DARK_IN_MS)),
    clicked: false,
  };
}

export interface ClickStar {
  /** From the middle of the ball, in whole game pixels. */
  readonly x: number;
  readonly y: number;
}

/** How long the stars of a click are up: FireRed's three, over the ball and down either side. */
const STARS_MS = 320;
const STARS_ACROSS = 17;
const STARS_UP = 20;

export function clickStars(elapsedMs: number, caught: boolean): readonly ClickStar[] {
  const since = elapsedMs - LAST_WOBBLE_MS;
  if (!caught || since < 0 || since >= STARS_MS) {
    return [];
  }
  const share = since / STARS_MS;
  return [-1, 0, 1].map((side) => ({
    x: Math.round(side * STARS_ACROSS * share),
    y: -Math.round(6 + STARS_UP * Math.sin(Math.PI * Math.min(1, 0.15 + share * 0.75))) - (side === 0 ? 5 : 0),
  }));
}

/** The pool of light the ball lies in while the field is dark: lit to the first ring, half lit to the second. */
const POOL_PX = 24;
const POOL_EDGE_PX = 35;

export interface DarkBand {
  /** From the middle of the ball, in whole game pixels. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** How much of the dark it has, 0 to 1. */
  readonly share: number;
}

/** The dark with the pool left out of it, reaching `far` every way: drawn once, and faded in and out whole. */
export function darkRoundThePool(far: number): readonly DarkBand[] {
  const half = (radius: number, y: number): number => (Math.abs(y + 0.5) < radius ? Math.round(Math.sqrt(radius * radius - (y + 0.5) ** 2)) : 0);
  const bands: DarkBand[] = [
    { x: -far, y: -far, width: far * 2, height: far - POOL_EDGE_PX, share: 1 },
    { x: -far, y: POOL_EDGE_PX, width: far * 2, height: far - POOL_EDGE_PX, share: 1 },
  ];
  for (let y = -POOL_EDGE_PX; y < POOL_EDGE_PX; y += 1) {
    const lit = half(POOL_PX, y);
    const edge = half(POOL_EDGE_PX, y);
    bands.push({ x: -far, y, width: far - edge, height: 1, share: 1 }, { x: edge, y, width: far - edge, height: 1, share: 1 });
    bands.push({ x: -edge, y, width: edge - lit, height: 1, share: 0.5 }, { x: lit, y, width: edge - lit, height: 1, share: 0.5 });
  }
  return bands.filter(({ width }) => width > 0);
}
