import { zedsAt } from './snorlaxSleeps';

/**
 * Lying down in your own bed is seen, and so is the dream. The screen went black
 * for a second and a half with the player stood beside the bed, and a line of
 * words said what they had dreamed.
 *
 * Now they hop in, their partner after them, the covers come up and the lights go
 * down. The dream is over the bed as its line is read: the next hunter after them,
 * one step behind, or the jump, for somebody who has been nowhere yet. When the
 * line has got to waking up it pops, they are bolt upright, and they hop out to
 * the last of the words.
 *
 * It is shorter than the dark was: the words are up in `WORDS_AT_MS`, and nothing
 * after that waits on it. With less motion asked for they are in bed, the dream is
 * a picture, and they are up. It never heals, and says so as it always did.
 * Pure: `base/bedtimeView.ts` draws it. `BEDTIME` false is the black.
 */
export const BEDTIME: boolean = true;

export const HOP_MS = 320;
export const HOPS = 15;
/** The partner after them. */
export const PARTNER_AFTER_MS = 170;
const COVERS_MS = 200;
/** In, and the covers up to the chin. */
export const TUCKED_MS = HOP_MS + COVERS_MS;
/** The first of the words. */
export const WORDS_AT_MS = 620;
const NIGHT_FROM_MS = 300;
const NIGHT_MS = 700;
/** Eyes shut on a face just over the covers. */
export const NODS_OFF_MS = TUCKED_MS + 160;
const ZEDS_FROM_MS = NODS_OFF_MS + 60;

/** The three little bubbles of it, one after another, and then the big one. */
export const PUFFS = 3;
const PUFF_EVERY_MS = 110;
const DREAM_OPENS_MS = 230;
/** The dream at its worst: whoever it is, one step behind. */
export const CAUGHT_UP_MS = 2300;
const FAR_BEHIND = 40;
export const ONE_STEP_BEHIND = 15;
/** Read, and a breath, and they are awake. */
export const WAKES_AFTER_MS = 260;

export const POPS_MS = 170;
const LIGHTS_UP_MS = 260;
const STARTLE_MS = 300;
/** Awake this long before they get up, however quickly the words were read. */
export const UP_AFTER_MS = 420;

const clamp = (share: number): number => Math.min(1, Math.max(0, share));
const easeOut = (share: number): number => 1 - (1 - share) ** 2;

/** Somebody going from one place to another in a hop: how far along, and how high off the straight line. */
export interface Hop {
  readonly share: number;
  readonly lift: number;
}

export function hopAt(ms: number): Hop {
  const share = clamp(ms / HOP_MS);
  return { share, lift: Math.round(HOPS * Math.sin(Math.PI * share)) };
}

export interface InBed {
  readonly player: Hop;
  readonly partner: Hop;
  /** How far up the covers are, 0 to 1. */
  readonly covers: number;
  readonly night: number;
  readonly eyesShut: boolean;
  /** What the covers go up and down by, in whole pixels. */
  readonly breath: 0 | 1;
  /** Since the first Z could go up, or null for awake. */
  readonly asleepMs: number | null;
}

/** Getting in and nodding off, `ms` from the press. */
export function inBedAt(ms: number): InBed {
  const asleepMs = ms - ZEDS_FROM_MS;
  return {
    player: hopAt(ms),
    partner: hopAt(ms - PARTNER_AFTER_MS),
    covers: easeOut(clamp((ms - HOP_MS) / COVERS_MS)),
    night: clamp((ms - NIGHT_FROM_MS) / NIGHT_MS),
    eyesShut: ms >= NODS_OFF_MS,
    breath: asleepMs > 0 && Math.sin((asleepMs / 2800) * Math.PI * 2) > 0 ? 1 : 0,
    asleepMs: asleepMs >= 0 ? asleepMs : null,
  };
}

/** SNORLAX breathes in before his first Z, and there are only so many words to sleep through. */
const BREATHES_IN_MS = 1150;

/** The Zs off a sleeper as small as this: SNORLAX's own, and never his biggest. */
export const smallZedsAt = (asleepMs: number): ReturnType<typeof zedsAt> => zedsAt(asleepMs + BREATHES_IN_MS).map((zed) => ({ ...zed, x: Math.round(zed.x * 0.6), y: Math.round(zed.y * 0.6), size: zed.size === 0 ? 0 : 1 }));

export interface Dream {
  /** How many of the little bubbles are up. */
  readonly puffs: number;
  /** How far the big one has opened, 0 to 1. */
  readonly open: number;
  /** How far behind the player whoever it is runs, in pixels. */
  readonly behind: number;
  /** How far the ground has gone by under them. */
  readonly gone: number;
  /** Which picture of a run each is in. */
  readonly step: number;
}

/** The dream, `ms` from when its line went up. */
export function dreamAt(ms: number): Dream {
  const closing = easeOut(clamp((ms - PUFFS * PUFF_EVERY_MS) / (CAUGHT_UP_MS - PUFFS * PUFF_EVERY_MS)));
  return {
    puffs: Math.min(PUFFS, Math.floor(ms / PUFF_EVERY_MS) + 1),
    open: easeOut(clamp((ms - PUFFS * PUFF_EVERY_MS) / DREAM_OPENS_MS)),
    behind: Math.round(FAR_BEHIND + (ONE_STEP_BEHIND - FAR_BEHIND) * closing),
    gone: Math.round(ms * 0.085),
    step: Math.floor(ms / 95),
  };
}

export interface Awake {
  /** How far the dream has burst, 0 to 1. */
  readonly popped: number;
  /** What is left of the dark, 0 to 1. */
  readonly night: number;
  /** How high they are off the bed with the fright of it. */
  readonly startle: number;
}

/** `ms` from waking. */
export function awakeAt(ms: number): Awake {
  return {
    popped: clamp(ms / POPS_MS),
    night: 1 - clamp(ms / LIGHTS_UP_MS),
    startle: Math.round(7 * Math.sin(Math.PI * clamp(ms / STARTLE_MS))) + 0,
  };
}
