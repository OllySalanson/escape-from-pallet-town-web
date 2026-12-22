import { PokemonType } from '../pokemon/PokemonType';
import type { MoveBit } from './moveMotion';

/**
 * A wild Pokemon turns up. "Wild PIDGEY appeared!" is the start of every fight
 * there is, and the PIDGEY was standing there when the lights came up, as if it
 * had been waiting: a slide in had been written for it and could not be seen
 * (`BattleScene.advanceSlides` says why).
 *
 * Now it comes at you as a dark shape and lands in its own colours, by its own
 * way in: up out of the grass with the leaves flying, down on its wings, on a
 * thread, out of the water, up through the ground, or out of thin air; and the
 * field shakes under a heavy one. Yours strides in to meet it, and their plates
 * slide in behind them.
 *
 * It is over before its line has been read, nothing waits for it, and any press
 * stands everybody where they belong at once. With less motion asked for they
 * are simply there, as they were. Pure: `ui/ComingOn.ts` draws it.
 * `WILD_APPEARS` false is everybody standing there as the lights come up.
 */
export const WILD_APPEARS: boolean = true;

/** `strides` is yours, on from the left, and `marches` a trainer's, on from the right. */
export type WayIn = 'springs' | 'thumps' | 'swoops' | 'drops' | 'splashes' | 'digs' | 'drifts' | 'strides' | 'marches';

/** When all of it is over, whichever way they came. */
export const APPEARED_MS = 640;

/** How one stands on its way in, from its own seat and in its own pixels. */
export interface OnTheWay {
  readonly x: number;
  readonly up: number;
  /** How much of it is still behind the ground, 0 to 1. */
  readonly hidden: number;
  /** Stretched from its feet. */
  readonly wide: number;
  readonly tall: number;
  readonly seen: number;
  /** Still only a dark shape. */
  readonly dark: boolean;
}

/** Caterpillars and cocoons, which come down on a thread. */
const ON_A_THREAD: ReadonlySet<number> = new Set([10, 11, 13, 14]);
/** Birds that cannot fly. */
const ON_FOOT: ReadonlySet<number> = new Set([84, 85]);

/** What shakes the field as it comes down, in FireRed's hectograms: ARCANINE and up. */
const HEAVY_HG = 1_000;
/** When each comes down on the ground, for those whose feet do. */
const COMES_DOWN_MS: Readonly<Partial<Record<WayIn, number>>> = { thumps: 430, splashes: 460, digs: 520 };

/** When the field shakes under this one, or null for one it does not. */
export function shakesAt(way: WayIn, weightHg: number): number | null {
  return weightHg >= HEAVY_HG ? (COMES_DOWN_MS[way] ?? null) : null;
}

/** `floats` is whether FireRed draws it off the ground (`BATTLE_PIC_COORDS`). */
export function wayIn(dexId: number, types: readonly (PokemonType | undefined)[], floats: boolean, weightHg = 0): WayIn {
  const is = (type: PokemonType): boolean => types.includes(type);
  if (ON_A_THREAD.has(dexId)) return 'drops';
  if (is(PokemonType.Water)) return 'splashes';
  if ((is(PokemonType.Flying) && !ON_FOOT.has(dexId)) || (is(PokemonType.Bug) && floats)) return 'swoops';
  if (is(PokemonType.Rock) || is(PokemonType.Ground)) return 'digs';
  if (floats || is(PokemonType.Ghost) || (is(PokemonType.Psychic) && !is(PokemonType.Grass))) return 'drifts';
  return weightHg >= HEAVY_HG ? 'thumps' : 'springs';
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const between = (ms: number, from: number, to: number): number => clamp01((ms - from) / (to - from));
const easeOut = (share: number): number => 1 - (1 - share) ** 3;
/** Up and down again between `from` and `to`, `high` at the top. */
const hop = (ms: number, from: number, to: number, high: number): number => Math.round(high * Math.sin(Math.PI * between(ms, from, to)));
/** Flat as it lands, then itself. */
const squashed = (ms: number, lands: number, by: number): { readonly wide: number; readonly tall: number } => {
  const flat = ms < lands ? 0 : by * (1 - between(ms, lands, lands + 120));
  return { wide: 1 + flat, tall: 1 - flat };
};

/** Out of the ground at `from`, all of it at `to`, over the top and down at `lands`. */
const leap = (ms: number, from: number, to: number, lands: number, high: number): Partial<OnTheWay> => {
  const risen = easeOut(between(ms, from, to));
  const falling = between(ms, to, lands);
  return { hidden: 1 - risen, up: ms < to ? Math.round(high * risen) : Math.round(high * (1 - falling * falling)), ...squashed(ms, lands, 0.16) };
};

/** How far down a thread comes, which is past the top of any field. */
const THREAD = 84;
/** How far off yours strides in from. */
const STRIDE = 118;

const POSES: Readonly<Record<WayIn, (ms: number) => Partial<OnTheWay>>> = {
  springs: (ms) => ({ ...leap(ms, 120, 290, 430, 15), dark: ms < 300 }),
  // It does not leap: it heaves itself up out of the grass, and comes down.
  thumps: (ms) => ({ ...leap(ms, 100, 350, 430, 7), dark: ms < 340 }),
  splashes: (ms) => ({ ...leap(ms, 110, 300, 460, 22), dark: ms < 310 }),
  // Two heaves with its head out, and then the rest of it.
  digs: (ms) => {
    const out = 0.3 * between(ms, 100, 150) + 0.3 * between(ms, 230, 280) + 0.4 * easeOut(between(ms, 360, 440));
    return { hidden: 1 - out, x: ms > 100 && ms < 360 ? (Math.floor(ms / 35) % 2 ? 1 : -1) : 0, up: hop(ms, 400, 520, 5), dark: ms < 360, ...squashed(ms, 520, 0.12) };
  },
  // Down from behind you, under its own height, and up on to its spot.
  swoops: (ms) => {
    const along = between(ms, 70, 430);
    const left = 1 - along;
    return {
      x: Math.round(92 * left * left - 2 * 26 * along * left),
      up: Math.round(66 * left * left - 2 * 22 * along * left) + hop(ms, 430, 560, 5),
      tall: ms < 520 && Math.floor(ms / 60) % 2 ? 0.88 : 1,
      wide: ms < 520 && Math.floor(ms / 60) % 2 ? 1.07 : 1,
      dark: ms < 300,
    };
  },
  drops: (ms) => {
    const fallen = between(ms, 80, 300);
    // Caught by its thread just off the ground, a bob, and down.
    return { up: ms < 300 ? Math.round(THREAD - (THREAD - 5) * fallen * fallen) : ms < 480 ? 5 + hop(ms, 300, 420, 9) : Math.round(5 * (1 - between(ms, 480, 530))), dark: ms < 290, ...squashed(ms, 530, 0.12) };
  },
  drifts: (ms) => {
    const come = between(ms, 60, 520);
    return { x: Math.round(24 * (1 - easeOut(come)) * Math.cos(come * 9)), up: Math.round(8 * (1 - come)), seen: Math.min(1, Math.ceil(between(ms, 60, 330) * 4) / 4), dark: ms < 330 };
  },
  // Two strides, down and never up: a back picture ends in a straight cut, which the box hides.
  strides: (ms) => {
    const come = between(ms, 110, 450);
    return { x: Math.round(-STRIDE * (1 - come) * (1 - come * 0.4)) + hop(ms, 450, 590, 6), up: ms > 110 && ms < 450 ? -Math.round(8 * Math.abs(Math.sin(come * Math.PI * 2))) : 0 };
  },
  // The same two strides from their side, and up, since a front picture has feet.
  marches: (ms) => {
    const come = between(ms, 90, 430);
    return { x: Math.round(STRIDE * (1 - come) * (1 - come * 0.4)) - hop(ms, 430, 560, 4), up: ms > 90 && ms < 430 ? Math.round(6 * Math.abs(Math.sin(come * Math.PI * 2))) : 0 };
  },
};

export function onTheWay(way: WayIn, ms: number): OnTheWay {
  return { x: 0, up: 0, hidden: 0, wide: 1, tall: 1, seen: 1, dark: false, ...(ms >= APPEARED_MS ? {} : POSES[way](Math.max(0, ms))) };
}

/** How much of its own width a plate is still off the screen by, 1 to 0, with a touch over. */
export function plateOff(ms: number): number {
  const come = between(ms, 330, 500);
  return come < 1 ? (1 - come) ** 2 : -0.02 * Math.sin(Math.PI * between(ms, 500, 600));
}

/** A handful thrown up from its feet: out and up, and down again under its own weight. */
function thrown(ms: number, from: number, lasts: number, count: number, high: number, each: (index: number, share: number) => Pick<MoveBit, 'art' | 'frame'>): readonly MoveBit[] {
  return Array.from({ length: count }, (_one, index) => {
    const share = between(ms, from + (index % 3) * 22, from + (index % 3) * 22 + lasts);
    const side = index % 2 ? 1 : -1;
    const [out, tall] = [10 + ((index * 7) % 6) * 6, high * (0.55 + ((index * 5) % 4) * 0.15)];
    return { share, bit: { ...each(index, share), x: side * Math.round(4 + out * easeOut(share)), y: Math.round(-4 * tall * share * (1 - share) + 6 * share), flipX: side > 0, flipY: (index + Math.floor(share * 5)) % 2 === 1 } };
  }).flatMap(({ share, bit }) => (share > 0 && share < 1 ? [bit] : []));
}

const LEAVES = (index: number, share: number): Pick<MoveBit, 'art' | 'frame'> => ({ art: (index + Math.floor(share * 6)) % 2 ? 'leafFlat' : 'leaf', frame: 0 });
const DROPS = (index: number): Pick<MoveBit, 'art' | 'frame'> => ({ art: index % 4 === 0 ? 'bubble' : index % 3 === 0 ? 'bubbleSmall' : 'drop', frame: 0 });
const GRAINS = (index: number): Pick<MoveBit, 'art' | 'frame'> => ({ art: 'grain', frame: index % 2 });

const BITS: Readonly<Record<WayIn, (ms: number) => readonly MoveBit[]>> = {
  // The grass moves first: that is what you see before you see it.
  springs: (ms) => [...thrown(ms, 20, 260, 4, 10, LEAVES), ...thrown(ms, 130, 420, 10, 34, LEAVES)],
  // The most of it as it lands, thrown out wide and low.
  thumps: (ms) => [...thrown(ms, 20, 260, 4, 10, LEAVES), ...thrown(ms, 110, 300, 8, 22, LEAVES), ...thrown(ms, 430, 165, 12, 14, LEAVES)],
  splashes: (ms) => [...thrown(ms, 20, 260, 4, 8, DROPS), ...thrown(ms, 120, 420, 12, 40, DROPS), ...thrown(ms, 450, 180, 6, 9, DROPS)],
  digs: (ms) => [...thrown(ms, 90, 240, 8, 16, GRAINS), ...thrown(ms, 225, 240, 8, 20, GRAINS), ...thrown(ms, 360, 270, 14, 32, GRAINS)],
  // Its wind, across the ground it came in low over.
  swoops: (ms) => [
    ...thrown(ms, 250, 340, 6, 14, LEAVES),
    ...[0, 1].flatMap((index): readonly MoveBit[] => {
      const share = between(ms, 210 + index * 70, 420 + index * 70);
      return share > 0 && share < 1 ? [{ art: 'gust', frame: share < 0.6 ? 0 : 1, x: Math.round(34 - 74 * share), y: -4 - index * 7, flipX: true }] : [];
    }),
  ],
  // The thread it hangs by, drawn up again once it is let go of.
  drops: (ms) => {
    const { up } = onTheWay('drops', ms);
    const from = Math.round(up + 30 + THREAD * between(ms, 480, 620));
    return ms < 80 || ms > 620 ? [] : Array.from({ length: 26 }, (_one, index): MoveBit => ({ art: 'thread', frame: 0, x: 0, y: -from - index * 4 }));
  },
  drifts: () => [],
  strides: () => [],
  marches: () => [],
};

/** Its way in's own pictures, from where its feet will be, in its own pixels. */
export function wayInBits(way: WayIn, ms: number): readonly MoveBit[] {
  return ms >= APPEARED_MS ? [] : BITS[way](Math.max(0, ms));
}
