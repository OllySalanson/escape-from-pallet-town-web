import type { SoundEffectName } from '../audio/soundEffects';
import type { HunterRivalId } from './hunters';

/** What each can put on the edge of the screen. */
export type HunterEdgeKind = 'frost' | 'rocks' | 'eyes' | 'finder';

/**
 * What says which hunter is near before you have seen them: a sound that is only
 * theirs, and the edge of the screen going the way they make it, on the side they
 * are on (LORELEI's frost, BRUNO's rocks, the eyes round AGATHA,
 * BLUE's finder: `ui/HunterEdge.ts`). It is what is left, ever after, of the
 * look they got of you the first time (`moments/hunterEntrance.ts`), and it stops
 * nobody. A hunter with no row here comes as all of them did.
 */
export interface HunterSign {
  readonly sound: SoundEffectName;
  readonly edge?: HunterEdgeKind;
  /** The shadow of something with wings goes over you from that side instead (`ui/WingsOver.ts`). */
  readonly wings?: true;
  /** It is over the look through their eyes as well, and is still there as that ends. */
  readonly inLook?: boolean;
  /** The raid's music goes out for as long as it is there: what is near is worse with nothing playing (`raidMusic.ts`). */
  readonly hushes?: true;
}

export const HUNTER_SIGNS: Readonly<Partial<Record<HunterRivalId, HunterSign>>> = {
  blue: { sound: 'blueNear', edge: 'finder' },
  lorelei: { sound: 'loreleiNear', edge: 'frost', inLook: true },
  bruno: { sound: 'brunoNear', edge: 'rocks' },
  agatha: { sound: 'agathaNear', edge: 'eyes', hushes: true },
  lance: { sound: 'lanceNear', wings: true },
};

/**
 * How near one of them comes before it is given, in steps: further off than either
 * edge of a laptop's screen, so it is heard before anybody is seen. Then not again
 * until they have been a good way further off.
 */
export const HUNTER_SIGN_STEPS = 15;
export const HUNTER_SIGN_AGAIN_STEPS = 24;
/** Nor heard twice in this long, for one who sees you just after. */
export const HUNTER_SIGN_RESTS_MS = 7_000;

/** Whether a hunter this far off gives theirs, and whether it is still given, from whether it was. */
export function signFrom(given: boolean, steps: number): { readonly gives: boolean; readonly given: boolean } {
  const gives = !given && steps <= HUNTER_SIGN_STEPS;
  return { gives, given: gives || (given && steps <= HUNTER_SIGN_AGAIN_STEPS) };
}
