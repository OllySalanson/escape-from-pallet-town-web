/**
 * The biggest thing that ever happens to a partner was its back going white and
 * throbbing in the corner for three seconds, and then a line saying what it was
 * now.
 *
 * Now the field goes dark. It comes out into the middle, turns round to face
 * you, and turns to light. Its shadow stands over it on the dark, three times
 * its size, and the shadow is the first to change: it has the new shape while
 * the partner still has the old. The two of them trade shapes, faster and
 * faster, until it is one white light - and there it stands, in its colours,
 * with its new shadow behind it.
 *
 * It takes exactly the time it took before (`EVOLVES_MS` is the wait the fight
 * already had), what it is now is shown under the line that says so, and B
 * stops it as it always has. With less motion asked for nothing turns, trades
 * or flashes: it is lit on the dark as it was, and then as it is.
 * Pure: `ui/Evolves.ts` draws it. `EVOLVES` false is the back going white.
 */
export const EVOLVES: boolean = true;

export const EVOLVES_MS = 3_200;
/** Out to the middle, its back to you still for the first half of it. */
export const COMES_OUT_MS = 420;
/** Facing you, going white. */
const LIGHTS_MS = 280;
/** The shadow has the new shape from here, and it is alone in it until the first trade. */
export const SHADOW_FIRST_MS = 780;
const TRADES_FROM_MS = 1_280;
/** The last of the trading: from here it is one light. */
export const ONE_LIGHT_MS = 2_900;
/** How long the first shape is kept, and the last. */
const SLOWEST_MS = 330;
const FASTEST_MS = 90;

export type Shape = 'was' | 'is';

export interface Mote {
  /** From its middle, in whole pixels. */
  readonly x: number;
  readonly y: number;
  readonly size: 1 | 2 | 3;
}

export interface EvolvingNow {
  /** How dark the field is, 0 to 1. */
  readonly dark: number;
  /** How far it has come from where it fought to the middle, 0 to 1. */
  readonly out: number;
  /** Seen from behind still, as it fights. */
  readonly back: boolean;
  /** How wide it is drawn, as a share: narrow as it turns round. */
  readonly wide: number;
  /** How far it has gone to light, 0 to 1. */
  readonly white: number;
  readonly shape: Shape;
  /** Its size, 1 as it stands. */
  readonly swell: number;
  readonly shadow: { readonly shape: Shape; readonly strength: number };
  /** Light drawn in to it. */
  readonly motes: readonly Mote[];
  /** The one white light, as a share of the size it bursts at. */
  readonly bloom: number;
}

/** When it changes shape, each time sooner than the last. */
export const TRADES: readonly number[] = (() => {
  const at: number[] = [];
  for (let ms = TRADES_FROM_MS; ms < ONE_LIGHT_MS; ) {
    at.push(ms);
    const share = (ms - TRADES_FROM_MS) / (ONE_LIGHT_MS - TRADES_FROM_MS);
    ms += Math.round(SLOWEST_MS + (FASTEST_MS - SLOWEST_MS) * Math.min(1, share * 1.15) ** 0.7);
  }
  return at;
})();

const smooth = (share: number): number => {
  const held = Math.max(0, Math.min(1, share));
  return held * held * (3 - 2 * held);
};

const MOTES = 34;
/** A streak of it, brightest at the front: how far behind each bit is, and how big. */
const STREAK = [
  { behind: 0.07, size: 1 },
  { behind: 0.035, size: 2 },
  { behind: 0, size: 3 },
] as const;
const MOTE_MS = 620;

/** Anywhere from 0 to 1, and always the same for the same one: in step, they came in as the arms of a cross. */
const scattered = (index: number): number => {
  const roll = Math.sin((index + 1) * 127.1) * 43_758.5;
  return roll - Math.floor(roll);
};

/** Light coming in from all round it, on a curve, thicker as it goes. */
function drawnIn(ms: number): readonly Mote[] {
  if (ms < COMES_OUT_MS) {
    return [];
  }
  return Array.from({ length: MOTES }, (_mote, index) => index).flatMap((index) => {
    // Every other one waits until it is nearly done.
    const from = COMES_OUT_MS + scattered(index) * MOTE_MS + (index % 2) * 900;
    if (ms < from) {
      return [];
    }
    const share = ((ms - from) % MOTE_MS) / MOTE_MS;
    return STREAK.flatMap(({ behind, size }) => {
      const at = share - behind;
      const angle = (index / MOTES) * Math.PI * 2 + at * 1.5;
      const far = 150 * (1 - at) ** 1.4;
      return at < 0 || share > 0.9 ? [] : [{ x: Math.round(Math.cos(angle) * far), y: Math.round(Math.sin(angle) * far * 0.72), size }];
    });
  });
}

/** It, `ms` into the line that says it is evolving. */
export function evolvingAt(ms: number, still = false): EvolvingNow {
  if (still) {
    return { dark: 1, out: 1, back: false, wide: 1, white: 0, shape: 'was', swell: 1, shadow: { shape: 'was', strength: 0 }, motes: [], bloom: 0 };
  }
  const coming = Math.min(1, ms / COMES_OUT_MS);
  const lit = Math.max(0, Math.min(1, (ms - COMES_OUT_MS) / LIGHTS_MS));
  const trades = TRADES.filter((at) => at <= ms).length;
  const last = TRADES[trades - 1] ?? 0;
  const next = TRADES[trades] ?? ONE_LIGHT_MS;
  const blooming = Math.max(0, Math.min(1, (ms - ONE_LIGHT_MS) / (EVOLVES_MS - ONE_LIGHT_MS)));
  // It draws itself in, and out again as it changes.
  const through = trades === 0 ? 0 : Math.min(1, (ms - last) / Math.max(1, next - last));
  const shape = trades % 2 === 1 || blooming > 0 ? 'is' : 'was';
  return {
    dark: smooth(ms / COMES_OUT_MS),
    out: smooth(coming),
    back: coming < 0.5,
    wide: Math.max(0.08, Math.abs(1 - 2 * coming)),
    white: lit,
    shape,
    swell: 1 + 0.12 * Math.sin(Math.PI * through) + 0.25 * blooming,
    // Whatever it is, its shadow is the other, from before it has changed at all.
    shadow: { shape: ms >= SHADOW_FIRST_MS && shape === 'was' ? 'is' : 'was', strength: lit * (1 - blooming) },
    motes: blooming > 0 ? [] : drawnIn(ms),
    bloom: blooming,
  };
}

/** How long the light takes to go off it, and how long it stands there as it is now. */
export const LIGHT_GOES_MS = 520;
/** Back to where it fought, once its line is read. */
export const GOES_BACK_MS = 320;

export interface EvolvedNow {
  /** How much of the white is left over everything, 1 to 0, and over it. */
  readonly light: number;
  readonly swell: number;
  /** How strong the rays behind it are, and how far round they have turned. */
  readonly rays: number;
  readonly turned: number;
  readonly shadow: number;
  /** Bits of light coming down round it. */
  readonly motes: readonly Mote[];
}

const FALLING = 30;

/** It as it is now, `ms` after the light burst. */
export function evolvedAt(ms: number, still = false): EvolvedNow {
  if (still) {
    return { light: 0, swell: 1, rays: 1, turned: 0, shadow: 1, motes: [] };
  }
  const gone = Math.min(1, ms / LIGHT_GOES_MS);
  // It lands: over its size, under it, and there.
  const settles = Math.min(1, ms / 360);
  return {
    light: (1 - gone) ** 2,
    swell: 1 + 0.25 * (1 - settles) * Math.cos(settles * Math.PI * 1.5),
    rays: Math.min(1, ms / 240),
    turned: ms / 9_000,
    shadow: Math.min(1, ms / 500),
    motes: Array.from({ length: FALLING }, (_mote, index) => index).flatMap((index) => {
      const from = (index + 1) * 55;
      if (ms < from) {
        return [];
      }
      const fall = 1_500 + (index % 5) * 260;
      const share = ((ms - from) % fall) / fall;
      const across = (((index * 47) % 100) / 100 - 0.5) * 230;
      return [{ x: Math.round(across + Math.sin(share * 5 + index) * 5), y: Math.round(-92 + share * 190), size: index % 3 === 0 ? 2 : 1 } as const];
    }),
  };
}
