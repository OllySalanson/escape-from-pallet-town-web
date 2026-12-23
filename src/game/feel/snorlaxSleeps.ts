/**
 * SNORLAX is asleep, and then he is not. He lay in the bee wood on one picture
 * that never moved, and the POKé FLUTE, eight hundred tickets at THE GAME
 * CORNER, was a line about a tune with a fight after it.
 *
 * He lies on his back now with his belly going up and down, and snores. A press
 * gets a wobble and a louder one. To the flute the snoring stops, he shakes, and
 * up he leaps - and comes down so hard that everybody in the wood goes up in the
 * air: the player, whoever is at heel, the woodsman, the bees. The leaves come
 * down, the birds go up, and he does it twice more.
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

export interface Bit {
  readonly x: number;
  readonly y: number;
}

export type ZedSize = 0 | 1 | 2;

/** From his head, up being less. */
export interface Zed extends Bit {
  readonly size: ZedSize;
  readonly alpha: number;
}

const ZEDS = 3;
const ZED_LIVES_MS = 2100;
/** The first goes as he starts to breathe out, and the others after it. */
const ZED_EVERY_MS = 640;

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
        x: Math.round(4 + 14 * share + 3 * Math.sin(share * 7 + index * 2)),
        y: Math.round(-34 * share) + 0,
        size: share < 0.25 ? 0 : share < 0.6 ? 1 : 2,
        alpha: share < 0.8 ? 1 : 0.5,
      });
    }
  }
  return zeds;
}

/** The tune's own notes (`SOUND_EFFECTS.pokeFlute`): when each is blown. */
export const NOTES_MS = [0, 120, 240, 360, 480, 600] as const;
const NOTE_FLIES_MS = 760;
/** The tune is over: he has heard it. */
export const STIRS_MS = 980;

/** One jump of his. */
export interface Stomp {
  readonly at: number;
  readonly ms: number;
  readonly high: number;
  /** How far up whoever is beside him goes as he comes down, in pixels. */
  readonly throws: number;
  /** How hard the screen shakes, as Phaser's camera takes it. */
  readonly shakes: number;
}

export const STOMPS: readonly Stomp[] = [
  { at: 1360, ms: 340, high: 30, throws: 11, shakes: 0.007 },
  { at: 2020, ms: 260, high: 14, throws: 7, shakes: 0.004 },
  { at: 2560, ms: 220, high: 9, throws: 4, shakes: 0.0025 },
];
export const JUMPS_MS = STOMPS[0].at;
export const LANDS_MS = STOMPS[0].at + STOMPS[0].ms;
const STAMP_MS = 170;
/** The jolt goes out from him this long to a tile, and is so much less at every one. */
const JOLT_TILE_MS = 28;
const LESS_A_TILE = 0.75;
const THROWN_MS = 280;

/** How far off the ground somebody `tiles` from him is. */
export function thrownAt(ms: number, tiles: number): number {
  return Math.max(...STOMPS.map(({ at, ms: long, throws }) => {
    const share = (ms - at - long - Math.max(0, tiles - 1) * JOLT_TILE_MS) / THROWN_MS;
    const high = throws - Math.max(0, tiles - 1) * LESS_A_TILE;
    return share <= 0 || share >= 1 || high < 1 ? 0 : Math.round(high * 4 * share * (1 - share));
  }));
}

export interface Note extends Bit {
  readonly isTwo: boolean;
}

/** The tune in the air, from the top of the head of whoever is playing: a note goes up on one side of it, and the next on the other. */
export function notesAt(ms: number): readonly Note[] {
  return NOTES_MS.flatMap((from, index) => {
    const share = (ms - from) / NOTE_FLIES_MS;
    const side = index % 2 === 0 ? -1 : 1;
    return share < 0 || share >= 1
      ? []
      : [{ x: Math.round(side * (7 + 9 * share + 2 * Math.sin(share * 11))) + 0, y: Math.round(2 - 26 * share) + 0, isTwo: index % 3 === 1 }];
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
  const jump = STOMPS.find(({ at, ms: long }) => ms >= at && ms < at + long);
  if (jump) {
    const share = (ms - jump.at) / jump.ms;
    return { isUp: true, dx: 0, lift: Math.round(jump.high * 4 * share * (1 - share)), pose: 0 };
  }
  // One foot and then the other in between, and for as long as he is left to it.
  return { isUp: true, dx: 0, lift: 0, pose: Math.floor((ms - LANDS_MS) / STAMP_MS) % 2 === 0 ? 1 : 0 };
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
