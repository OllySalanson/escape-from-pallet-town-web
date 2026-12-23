import type { Point } from '../base/partnerSendOut';
import type { Direction } from '../movement/gridMovement';

/**
 * "Mind the bookcase. It sticks." There is a secret room behind it, and it was
 * a cut to black and a line to say it had swung open.
 *
 * Now it sticks. While that line is up MARLOW puts his shoulder to it, and dust
 * comes down and nothing else does. Read on, and your own Pokemon has seen
 * enough: it backs off, runs at it, goes over your head and through it, and
 * there is a hole in the library's wall with nobody in it. A thud. Then a light
 * comes on, and there it is in the secret doorway, looking back at you.
 *
 * The shoving is beside the words and takes no time. The rest is under two
 * seconds where a line of its own used to be read, and any press is straight
 * through. With nobody at the player's heel it gives to MARLOW's last shove.
 * With less motion asked for it stands open, a still picture. Pure:
 * `ui/BookcaseGives.ts` draws it. `BOOKCASE_GIVES` false is the cut and the line.
 *
 * Everything here is in the bookcase's own pixels, from its top left.
 */
export const BOOKCASE_GIVES: boolean = true;

/** How wide the case is shut, and how much of it is seen swung in. */
export const CASE_PX = 32;
export const SWUNG_PX = 11;
/** Inside its arch: the wall of the room behind, and where somebody in the doorway stands. */
export const ARCH = { x: 2, y: 5, wide: 17, high: 26 } as const;
export const DOORWAY: Point = { x: 10, y: 30 };

/** The words are up, and then he tries it. */
const FIRST_SHOVE_MS = 950;
const SHOVE_EVERY_MS = 780;
export const SHOVES = 3;
/** Up to it, and off it again. */
const LEAN_MS = 90;
const OFF_IT_MS = 200;
const LEAN_PX = 4;
const SHUDDER_MS = 150;
const DUST_MS = 420;
/** It falls the height of the case. */
const FALLS_PX = 26;
const GRAINS = 7;

/** When each shove of his meets it. */
export const shoveMeets = (index: number): number => FIRST_SHOVE_MS + index * SHOVE_EVERY_MS + LEAN_MS;

/** It backs off to get a run at it, and you get out of the way. */
const BACKS_OFF_MS = 280;
const BACKS_OFF_PX = 12;
const RUNS_AT_MS = 380;
const LEAPS_MS = 480;
export const HITS_MS = 760;
/** With nobody to wait for, MARLOW is up against it again this far in. */
export const NOBODY_FROM_MS = 420;
/** Over your head. */
const LEAP_PX = 24;
const STEPS_ASIDE_MS = 240;
/** The case swings in, hits the wall behind it, and comes to rest. */
const SWINGS_MS = 130;
const REBOUND_MS = 160;
const REBOUND_PX = 5;
/** Into the dark, and then the thud of it. */
const GONE_IN_MS = 90;
export const THUD_MS = 1_010;
/** Nothing. And then somebody finds the light. */
export const LIGHT_MS = 1_330;
const HOP_MS = 230;
const HOP_PX = 5;
export const GIVEN_MS = LIGHT_MS + HOP_MS * 2 + 120;
/** With less motion, how long it is seen standing open. */
export const STANDS_OPEN_MS = 1_100;

/** A bit of dust: where, and how big. */
export interface Grain {
  readonly x: number;
  readonly y: number;
  readonly size: 1 | 2;
}

const held = (share: number): number => Math.max(0, Math.min(1, share));
const between = (from: number, to: number, share: number): number => Math.round(from + (to - from) * held(share));
const scattered = (index: number): number => {
  const roll = Math.sin((index + 1) * 78.233) * 43_758.5;
  return roll - Math.floor(roll);
};
/** Up to it and off it again, `ms` after setting off. */
const leaning = (ms: number): number => (ms <= 0 ? 0 : ms < LEAN_MS ? ms / LEAN_MS : held(1 - (ms - LEAN_MS) / OFF_IT_MS));

export interface Shoving {
  /** How far up against it he is. */
  readonly lean: number;
  /** How far over the case is knocked. */
  readonly shudder: 0 | 1;
  readonly dust: readonly Grain[];
}

/** MARLOW with his shoulder to it, `ms` after he says that it sticks. */
export function shovingAt(ms: number): Shoving {
  const index = Math.max(0, Math.min(SHOVES - 1, Math.floor((ms - FIRST_SHOVE_MS) / SHOVE_EVERY_MS)));
  const since = ms - shoveMeets(index);
  return {
    lean: Math.round(LEAN_PX * leaning(ms - FIRST_SHOVE_MS - index * SHOVE_EVERY_MS)),
    shudder: since >= 0 && since < SHUDDER_MS && Math.floor(since / 38) % 2 === 0 ? 1 : 0,
    dust: dustDown(since, index),
  };
}

function dustDown(since: number, seed: number): readonly Grain[] {
  if (since < 0 || since >= DUST_MS) {
    return [];
  }
  return Array.from({ length: GRAINS }, (_, index) => {
    const roll = scattered(seed * GRAINS + index);
    const share = held((since / DUST_MS) * (0.75 + roll * 0.5));
    return { x: 2 + Math.floor(((index + roll) / GRAINS) * (CASE_PX - 4)), y: 2 + Math.round(FALLS_PX * share * share), size: roll > 0.6 ? 2 : 1 } as const;
  });
}

export interface GivesNow {
  /** Whoever ran at it, in the case's own pixels, on the ground and `up` off it; null while it is in the dark, or if nobody did. */
  readonly it: { readonly x: number; readonly y: number; readonly up: number; readonly facing: Direction; readonly pose: 0 | 1; readonly isInside: boolean } | null;
  /** How far MARLOW is up against it, or off his feet when it goes. */
  readonly lean: number;
  /** How far out of the way the player has stepped, as a share of a tile. */
  readonly aside: number;
  /** How much of the front of the case is seen. */
  readonly wide: number;
  readonly dust: readonly Grain[];
  /** Whether there is a light on in there. */
  readonly lit: boolean;
}

/** It gives, `ms` after the last of his words is read, to whoever stood at `from`. */
export function givesAt(ms: number, from: Point | null): GivesNow {
  return {
    it: from && ranAt(ms, from),
    lean: from ? hopped(ms - HITS_MS - 40) : Math.round(LEAN_PX * leaning(ms - HITS_MS + LEAN_MS)),
    aside: from ? held(ms / STEPS_ASIDE_MS) : 0,
    wide: caseAt(ms - HITS_MS),
    dust: dustOut(ms - HITS_MS),
    lit: ms >= LIGHT_MS,
  };
}

const hopped = (ms: number): number => (ms <= 0 || ms >= HOP_MS ? 0 : Math.round(HOP_PX * Math.sin((Math.PI * ms) / HOP_MS)));

function ranAt(ms: number, from: Point): GivesNow['it'] {
  const back = from.x - BACKS_OFF_PX;
  const stands = { up: 0, isInside: false } as const;
  if (ms < RUNS_AT_MS) {
    const pose = ms < BACKS_OFF_MS && Math.floor(ms / 70) % 2 === 1 ? 1 : 0;
    return { ...stands, x: between(from.x, back, ms / BACKS_OFF_MS), y: from.y, facing: 'right', pose };
  }
  if (ms < LEAPS_MS) {
    return { ...stands, x: between(back, from.x, (ms - RUNS_AT_MS) / (LEAPS_MS - RUNS_AT_MS)), y: from.y, facing: 'right', pose: Math.floor(ms / 50) % 2 === 1 ? 1 : 0 };
  }
  if (ms < HITS_MS) {
    const share = (ms - LEAPS_MS) / (HITS_MS - LEAPS_MS);
    return {
      x: between(from.x, DOORWAY.x, share),
      y: between(from.y, DOORWAY.y, share),
      up: Math.round(LEAP_PX * Math.sin(Math.PI * share)),
      facing: 'right',
      pose: 1,
      isInside: false,
    };
  }
  if (ms < HITS_MS + GONE_IN_MS) {
    return { x: DOORWAY.x, y: DOORWAY.y - between(0, 4, (ms - HITS_MS) / GONE_IN_MS), up: 0, facing: 'up', pose: 1, isInside: true };
  }
  if (ms < LIGHT_MS) {
    return null;
  }
  const since = ms - LIGHT_MS;
  return { ...DOORWAY, up: hopped(since % HOP_MS) * (since < HOP_MS * 2 ? 1 : 0), facing: 'down', pose: 0, isInside: true };
}

function caseAt(since: number): number {
  if (since <= 0) {
    return CASE_PX;
  }
  if (since < SWINGS_MS) {
    return between(CASE_PX, SWUNG_PX, since / SWINGS_MS);
  }
  const back = (since - SWINGS_MS) / REBOUND_MS;
  return SWUNG_PX + (back < 1 ? Math.round(REBOUND_PX * Math.sin(Math.PI * back)) : 0);
}

/** Sixty years of it, out of the arch and across the boards. */
function dustOut(since: number): readonly Grain[] {
  if (since < 0 || since >= DUST_MS) {
    return [];
  }
  const share = since / DUST_MS;
  return Array.from({ length: GRAINS * 2 }, (_, index) => {
    const roll = scattered(index + 40);
    const way = Math.PI * (index / (GRAINS * 2 - 1));
    const far = (8 + roll * 16) * (1 - (1 - share) * (1 - share));
    return {
      x: Math.round(DOORWAY.x + Math.cos(way) * far * 1.4),
      y: Math.round(DOORWAY.y - 3 + Math.sin(way) * far * 0.6 - 4 * Math.sin(Math.PI * share)),
      size: share < 0.6 && roll > 0.3 ? 2 : 1,
    } as const;
  });
}
