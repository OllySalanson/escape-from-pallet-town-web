/**
 * SNORLAX is asleep, and then he is not. He lay in the bee wood on one picture
 * that never moved, and the POKé FLUTE, eight hundred tickets at THE GAME
 * CORNER, was a line about a tune with a fight after it.
 *
 * He lies on his back now with his belly going up and down, and snores. A press
 * gets a wobble and a louder one. To the flute the notes go over to him one by
 * one, the snoring stops, he shakes, and up he leaps, half as big again as
 * anybody in the wood: the ground jumps, the leaves come down and the birds go
 * up, and he stamps.
 *
 * It is all under the words the meeting always had, and holds nobody: a press
 * has him up at once, and the fight starts when the words are read, as before.
 */
export const SNORLAX_SLEEPS: boolean = true;

export const BREATH_MS = 2800;
/** In for this much of it, with his paws up. */
const IN_SHARE = 0.42;
const WOBBLE_STEP_MS = 55;
const WOBBLE = [2, -2, 2, -1, 1, 0] as const;

/** Which of his two pictures it is: 1 with his chest full. */
export function breathAt(ms: number): 0 | 1 {
  return ms % BREATH_MS < BREATH_MS * IN_SHARE ? 1 : 0;
}

/** How far he rocks since he was prodded, in pixels. */
export function wobbleAt(ms: number): number {
  return ms < 0 ? 0 : (WOBBLE[Math.floor(ms / WOBBLE_STEP_MS)] ?? 0);
}

export type ZedSize = 0 | 1 | 2;

export interface Zed {
  /** From his head, up being less. */
  readonly x: number;
  readonly y: number;
  readonly size: ZedSize;
  readonly alpha: number;
}

const ZEDS = 3;
const ZED_LIVES_MS = 2100;
/** The first goes as he starts to breathe out, and the others after it. */
const ZED_EVERY_MS = 380;

/** The Zs over him: they go on up after the breath they came with, so the last ones of a breath are still there in the next. */
export function zedsAt(ms: number): readonly Zed[] {
  const zeds: Zed[] = [];
  const breath = Math.floor(ms / BREATH_MS);
  for (const each of [breath - 1, breath]) {
    for (let index = 0; index < ZEDS && each >= 0; index += 1) {
      const since = ms - (each * BREATH_MS + BREATH_MS * IN_SHARE + index * ZED_EVERY_MS);
      if (since < 0 || since >= ZED_LIVES_MS) {
        continue;
      }
      const share = since / ZED_LIVES_MS;
      zeds.push({
        x: Math.round(4 + 12 * share + 2 * Math.sin(share * 9 + index)),
        y: Math.round(-24 * share) + 0,
        size: share < 0.25 ? 0 : share < 0.6 ? 1 : 2,
        alpha: share < 0.8 ? 1 : 0.5,
      });
    }
  }
  return zeds;
}

/** The tune's own notes (`SOUND_EFFECTS.pokeFlute`): when each is blown. */
export const NOTES_MS = [0, 120, 240, 360, 480, 600] as const;
const NOTE_FLIES_MS = 440;
/** The tune is over: he has heard it. */
export const STIRS_MS = 980;
export const JUMPS_MS = 1360;
export const LANDS_MS = 1660;
const JUMP_HIGH = 20;
const STAMP_MS = 170;

export interface Note {
  /** From whoever blew it (0) to him (1), and over the straight way there. */
  readonly along: number;
  readonly over: number;
  readonly isTwo: boolean;
}

export function notesAt(ms: number): readonly Note[] {
  return NOTES_MS.flatMap((from, index) => {
    const share = (ms - from) / NOTE_FLIES_MS;
    return share < 0 || share >= 1 ? [] : [{ along: share, over: Math.round(10 * Math.sin(Math.PI * share) + 2 * Math.sin(share * 12)) + 0, isTwo: index % 2 === 1 }];
  });
}

export interface Waking {
  readonly isUp: boolean;
  readonly dx: number;
  /** Off the ground. */
  readonly lift: number;
  /** Which foot, once he is up. */
  readonly pose: 0 | 1;
}

/** What he is doing, `ms` after the first note. */
export function wakingAt(ms: number): Waking {
  if (ms < STIRS_MS) {
    return { isUp: false, dx: 0, lift: 0, pose: 0 };
  }
  if (ms < JUMPS_MS) {
    const hard = ms < (STIRS_MS + JUMPS_MS) / 2 ? 1 : 2;
    return { isUp: false, dx: Math.floor((ms - STIRS_MS) / 45) % 2 === 0 ? hard : -hard, lift: 0, pose: 0 };
  }
  if (ms < LANDS_MS) {
    const share = (ms - JUMPS_MS) / (LANDS_MS - JUMPS_MS);
    return { isUp: true, dx: 0, lift: Math.round(JUMP_HIGH * 4 * share * (1 - share)), pose: 0 };
  }
  const stamp = (ms - LANDS_MS) / STAMP_MS;
  return { isUp: true, dx: 0, lift: stamp >= 1 && stamp % 1 < 0.4 ? 2 : 0, pose: Math.floor(stamp) % 2 === 0 ? 0 : 1 };
}

export interface Bit {
  readonly x: number;
  readonly y: number;
}

const DUST_MS = 380;

/** The dust he comes down in, from between his feet: out along the ground both ways. Its size is the second of the pair. */
export function dustAt(sinceLanded: number): readonly (Bit & { readonly size: number })[] {
  if (sinceLanded < 0 || sinceLanded >= DUST_MS) {
    return [];
  }
  const share = sinceLanded / DUST_MS;
  const out = 1 - (1 - share) ** 2;
  return [-1, 1].flatMap((way) =>
    [0, 1, 2].map((index) => ({
      x: Math.round(way * (9 + (10 + index * 4) * out)),
      y: Math.round(-index * 3 * out - 1),
      size: share < 0.35 ? 3 : share < 0.7 ? 2 : 1,
    })),
  );
}

export const LEAVES = 18;
const LEAF_LATEST_MS = 260;
const LEAF_FALLS = 34;
export const LEAVES_MS = 1500;

export interface Leaf extends Bit {
  /** Which of the crowns round him it is off. */
  readonly crown: number;
  readonly isLight: boolean;
}

/** The leaves he shakes down, each from the foot of its crown. */
export function leavesAt(sinceLanded: number, crowns: number): readonly Leaf[] {
  if (crowns === 0) {
    return [];
  }
  return Array.from({ length: LEAVES }, (_, index) => index).flatMap((index) => {
    const since = sinceLanded - ((index * 97) % LEAF_LATEST_MS);
    const falls = 800 + ((index * 53) % 400);
    if (since < 0 || since >= falls) {
      return [];
    }
    const share = since / falls;
    return [{
      crown: index % crowns,
      x: Math.round(((index * 41) % 15) + 3 * Math.sin(share * 8 + index)),
      y: Math.round(LEAF_FALLS * share),
      isLight: index % 3 !== 0,
    }];
  });
}
