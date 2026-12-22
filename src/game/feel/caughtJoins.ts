import { BREAK_OUT_MS, breakingOut, brokenBits, type Glow, type Spot } from './ballThrow';
import type { MoveBit } from './moveMotion';

/**
 * The one you caught comes over to your side. "Gotcha! PIDGEY was caught!" was
 * read over a ball lying on an empty field, and so was the question of what to
 * call it.
 *
 * Now the ball hops back across to you, opens beside your partner, and there it
 * stands, facing the way you face. The two of them jump for joy.
 *
 * It starts with the line that says so and nothing waits for it: a press reads
 * on as it always did, and it goes on behind whatever is asked next. With less
 * motion asked for it is simply there beside you. Pure: `ui/JoinsYou.ts` draws
 * it. `CAUGHT_JOINS` false is the ball left lying.
 */
export const CAUGHT_JOINS: boolean = true;

/** The ball lies there a beat, and is over at your side by the second of these. */
const HOPS_MS = 150;
export const OPENS_MS = 540;
const OUT_MS = OPENS_MS + BREAK_OUT_MS;
/** The two of them, up twice. */
const JOY_MS = 210;
export const JOY_FROM_MS = OUT_MS - 60;
export const JOINED_MS = JOY_FROM_MS + JOY_MS * 2 + 300;

/** How high the ball goes over the field, and how far round. */
const ARC = 52;
const TURNS = -540;

export interface Joining {
  /** The ball, between where it lay and where it opens; null once it has opened. */
  readonly ball: (Spot & { readonly angle: number }) | null;
  /** Whoever was in it. Null before it opens. */
  readonly friend: { readonly size: number; readonly lit: boolean } | null;
  /** How far the two of them are stretched up: from the ground, for a back picture has no feet to lift. */
  readonly joy: number;
  /** The ball's light as it opens, from where it does. */
  readonly light: readonly Glow[];
  /** Gold, thrown up round the new one, from its own feet in its own pixels. */
  readonly gold: readonly MoveBit[];
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** `ms` after the line that says it is caught. */
export function joining(ms: number, lay: Spot, opens: Spot): Joining {
  if (ms < OPENS_MS) {
    const share = clamp01((ms - HOPS_MS) / (OPENS_MS - HOPS_MS));
    return {
      ball: {
        x: Math.round(lay.x + (opens.x - lay.x) * share),
        y: Math.round(lay.y + (opens.y - lay.y) * share - ARC * Math.sin(Math.PI * share)),
        angle: Math.round(TURNS * share) || 0,
      },
      friend: null,
      joy: 0,
      light: [],
      gold: [],
    };
  }
  const since = ms - OPENS_MS;
  const jumping = (ms - JOY_FROM_MS) / JOY_MS;
  return {
    ball: null,
    friend: breakingOut(since),
    joy: jumping > 0 && jumping < 2 ? Math.abs(Math.sin(Math.PI * jumping)) * (jumping < 1 ? 1 : 0.6) : 0,
    light: brokenBits(since),
    gold: goldAt(since),
  };
}

const GOLD = 10;
const GOLD_MS = 620;

function goldAt(ms: number): readonly MoveBit[] {
  return Array.from({ length: GOLD }, (_each, index) => {
    const share = (ms - 60 - (index % 4) * 40) / GOLD_MS;
    const side = index % 2 ? 1 : -1;
    const out = 8 + ((index * 7) % 5) * 7;
    const high = 34 + ((index * 3) % 4) * 9;
    return { share, bit: { art: 'chip', frame: 0, x: side * Math.round(out * (0.5 + 0.5 * share)), y: Math.round(-18 - high * share * (2 - share)) } as const };
  }).flatMap(({ share, bit }) => (share > 0 && share < 1 ? [bit] : []));
}
