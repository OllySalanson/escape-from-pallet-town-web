import { COMES_OUT_MS, EVOLVES_MS, evolvingAt, type EvolvingNow, type Mote } from './evolves';

/**
 * A stone is the one evolution a player chooses, and it was two pictures
 * flickering on a menu for a second with a button under them.
 *
 * Now the bag goes, and it stands in the dark with everything it could be
 * standing over it: an EEVEE has three shadows, and nothing says which. The
 * stone comes down and hangs over its head, and bursts, in its own colour. Two
 * of the shadows go out. The third is what it becomes - and from there it is
 * the evolution a level brings (`feel/evolves.ts`), lit by the stone.
 *
 * Any press goes straight to what it is now, and the next one back to the bag.
 * With less motion asked for the shadows and the stone are one still picture,
 * and then what it is now is another.
 * Pure: `ui/StoneMoment.ts` draws it. `STONE_MOMENT` false is the flicker.
 */
export const STONE_MOMENT: boolean = true;

/** The stone is over its head from here, turning in the light. */
const HANGS_FROM_MS = 420;
/** It bursts, and all the shadows but one go out. */
export const BURSTS_MS = 1_000;
const GOES_IN_MS = 340;
/** What a level does from here, but for walking out to the middle: it is there. */
export const CHANGES_FROM_MS = BURSTS_MS + GOES_IN_MS;
export const STONE_MOMENT_MS = CHANGES_FROM_MS + EVOLVES_MS - COMES_OUT_MS;
/** With less motion: the shadows and the stone, and then what it is. */
export const STILL_MS = 1_400;
/** The press that used the stone may still be coming up, and so may the one that skipped to the end. */
export const PRESS_ARMING_MS = 350;
/** How far above where it hangs the stone comes down from. */
const FALLS_PX = 90;
const SHARDS = 22;
const SHARD_PX = 46;

export interface StoneNow {
  readonly dark: number;
  /** How far above where it hangs, and whether light is catching it; null once it has burst. */
  readonly stone: { readonly up: number; readonly glints: boolean } | null;
  /** Bits of the stone, from the middle of the one it is for. */
  readonly shards: readonly Mote[];
  /** What it could have been, and will not be. */
  readonly others: number;
  /** What it will be: how strong its shadow is, and how far it has come from its place among the others to the middle. */
  readonly becomes: { readonly strength: number; readonly middle: number };
  /** The stone's colour over it as the light goes in, 0 to 1. */
  readonly lit: number;
  readonly evolving: EvolvingNow;
}

const held = (share: number): number => Math.max(0, Math.min(1, share));
const eased = (share: number): number => 1 - (1 - held(share)) ** 3;
const scattered = (index: number): number => {
  const roll = Math.sin((index + 1) * 91.7) * 24_634.6;
  return roll - Math.floor(roll);
};

/** Out from the stone over its head, and in to it. */
function shardsAt(ms: number, hangs: number): readonly Mote[] {
  const share = (ms - BURSTS_MS) / GOES_IN_MS;
  if (share < 0 || share >= 1) {
    return [];
  }
  return Array.from({ length: SHARDS }, (_shard, index) => {
    const angle = ((index + scattered(index)) / SHARDS) * Math.PI * 2;
    const out = SHARD_PX * (0.6 + 0.4 * scattered(index + 50)) * Math.sin(Math.PI * Math.min(1, share * 1.1)) * (1 - share * 0.4);
    return {
      x: Math.round(Math.cos(angle) * out),
      y: Math.round(-hangs * (1 - share ** 2) + Math.sin(angle) * out * 0.8),
      size: index % 3 === 0 ? 3 : index % 3 === 1 ? 2 : 1,
    } as const;
  });
}

/** It, `ms` after the stone was given, which hangs `hangs` pixels above the middle of it. */
export function stoneAt(ms: number, hangs: number, still = false): StoneNow {
  if (still) {
    return { dark: 1, stone: { up: 0, glints: false }, shards: [], others: 1, becomes: { strength: 1, middle: 0 }, lit: 0, evolving: { ...evolvingAt(0, true), shadow: { shape: 'is', strength: 1 } } };
  }
  const evolving = evolvingAt(COMES_OUT_MS + Math.max(0, ms - CHANGES_FROM_MS));
  const since = held((ms - BURSTS_MS) / GOES_IN_MS);
  const shadows = eased((ms - 120) / 420);
  const isChanging = ms >= CHANGES_FROM_MS;
  return {
    dark: held(ms / 160),
    stone: ms >= BURSTS_MS ? null : { up: Math.round(FALLS_PX * (1 - eased(ms / HANGS_FROM_MS))) + (Math.floor(ms / 160) % 2), glints: ms >= HANGS_FROM_MS && Math.floor(ms / 110) % 2 === 0 },
    shards: shardsAt(ms, hangs),
    others: shadows * (1 - since),
    becomes: { strength: shadows * (1 - evolving.bloom), middle: eased(since) },
    lit: isChanging ? 0 : Math.sin(Math.PI * since),
    // Until it changes, the shadow it will have is one of those over it, and nothing about it says so.
    evolving: { ...evolving, ...(isChanging ? {} : { white: 0, motes: [] }), shadow: { ...evolving.shadow, shape: evolving.shape === 'was' ? 'is' : 'was' } },
  };
}

export type Press = 'waits' | 'goes to the end' | 'back to the bag';

/** What a press does `ms` in, or `ms` after it is what it is now. */
export function pressAt(ms: number, isDone: boolean): Press {
  return ms < PRESS_ARMING_MS ? 'waits' : isDone ? 'back to the bag' : 'goes to the end';
}
