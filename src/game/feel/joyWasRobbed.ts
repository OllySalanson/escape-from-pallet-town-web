/**
 * JOY tells you what was done to her, and you see it. She said "TEAM PLANET took
 * our MEDICINE BAG!" standing as still as a post, with your partner grinning over
 * its POTION beside her, and she had given that POTION away without anything
 * leaving her hands.
 *
 * Now the shadow of their ship comes over the hall from the pit as she says it,
 * the same gold light as in the opening film falls on her, and her bag goes up it
 * out of her hands. She jumps for it, twice, and it is gone. Then she says where
 * they went, and the shadow goes that way, with everybody turned to watch it.
 *
 * It takes no time of its own: it is there beside her words, and a box read early
 * has it gone at once. With less motion asked for nobody but your partner moves,
 * and it only stops grinning. Pure: `base/joyWasRobbedView.ts` draws it.
 * `JOY_WAS_ROBBED` false is five people standing still.
 */
export const JOY_WAS_ROBBED: boolean = true;

/** The shadow is over all of them, in from the pit's side. */
export const SHADOW_IN_MS = 420;
/** The light comes on as it stops. */
export const BEAM_AT_MS = 360;
const BEAM_ON_MS = 90;
/** The bag leaves her hands: it is let be seen in them first. */
export const BAG_LEAVES_MS = 760;
/** The first jump for it, how long one is and how high, and when the second is. */
const JUMPS_AT_MS = [900, 1240] as const;
const JUMP_MS = 280;
const JUMP_HIGH = [7, 9] as const;
/** Out of reach and out of sight, and the light goes out after it. */
export const BEAM_OUT_MS = 1900;
const BEAM_FADES_MS = 160;
/** Then she looks down from where it went. */
export const LOOKS_BACK_MS = 2350;

/** Off the way they went, once she says where. */
export const SHADOW_OUT_MS = 760;
/** Read past, what is left of the light goes out in this. */
const CUT_SHORT_MS = 90;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** How the robbery stands, `ms` after she began to say it. */
export interface Robbed {
  /** How far over them the ship's shadow is: 0 is all the way back at the pit, 1 right over. */
  readonly shadow: number;
  /** How strong the light is, 0 to 1. */
  readonly beam: number;
  /** How far up out of her hands her bag is and how far it has swung to one side, in whole pixels, or null when there is none. */
  readonly bag: { readonly up: number; readonly aside: number } | null;
  /** How far off the floor she is, in whole pixels. */
  readonly jump: number;
  /** After it, or back at whoever she is telling. */
  readonly looksUp: boolean;
}

/** Comes to a stop, and starts from one. */
const settles = (share: number): number => 1 - (1 - share) ** 3;
const setsOff = (share: number): number => share * share;

/** Slowly at first, and then it is snatched. */
const upTo = (since: number): number => Math.round(since * 0.022 + (since * since) / 7200);

export function robbedAt(ms: number): Robbed {
  const since = ms - BAG_LEAVES_MS;
  const jumping = JUMPS_AT_MS.findIndex((at) => ms >= at && ms < at + JUMP_MS);
  return {
    shadow: settles(clamp01(ms / SHADOW_IN_MS)),
    beam: clamp01((ms - BEAM_AT_MS) / BEAM_ON_MS) * (1 - clamp01((ms - BEAM_OUT_MS) / BEAM_FADES_MS)),
    bag:
      ms < BEAM_AT_MS || ms >= BEAM_OUT_MS
        ? null
        : since < 0
          ? { up: 0, aside: 0 }
          : { up: upTo(since), aside: Math.round(Math.sin(since / 150) * Math.min(3, since / 120)) },
    jump: jumping < 0 ? 0 : Math.round(JUMP_HIGH[jumping] * Math.sin((Math.PI * (ms - JUMPS_AT_MS[jumping])) / JUMP_MS)),
    looksUp: ms >= BAG_LEAVES_MS && ms < LOOKS_BACK_MS,
  };
}

/** How it all goes, `ms` after she says where they went, from how it stood as she did. */
export function theyRanOff(was: Robbed, ms: number): Robbed {
  return {
    shadow: was.shadow * (1 - setsOff(clamp01(ms / SHADOW_OUT_MS))),
    beam: was.beam * (1 - clamp01(ms / CUT_SHORT_MS)),
    bag: null,
    jump: 0,
    looksUp: false,
  };
}
