import type { GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import { seatBesideTheWalk, tilesFrom } from './planetHole';
import type { StandoffGround } from './planetStandoff';

/**
 * TEAM PLANET hiding from the kid off the poster: the eighth mission, the first
 * after their faces are all over the harbour, which had nothing of theirs in it (two
 * new players, 22 Dec 2026: it was where the twelve year old stopped wondering).
 *
 * There is nowhere to hide by GARDENER IVY's watering can, so they are scarecrows.
 * They are leaning on their poles when somebody comes; then their arms go out, their
 * faces go blank, and only their eyes move. Birds sit on them. The can taken, they are
 * found out, and they hop off over whatever is in the way, still on their poles, with
 * the birds still sat on them.
 *
 * Nobody is fought, and they are a step out of anybody's way. Where they stand and
 * what moves when is here; `planetScarecrowsView.ts` draws it.
 */
export const PLANET_SCARECROWS_ERRAND = 'watering-can';

/** The tiles they and their arms take up: two each, side by side. */
export const CROWS_WIDE = 4;

export interface PlanetScarecrows {
  readonly mapId: WorldMapId;
  /** The left of their tiles: she is on the first two, and he on the others. */
  readonly position: GridPosition;
  /** Where MEOWTH sits, looking up at the birds. */
  readonly cat: GridPosition;
}

export const crowTiles = (at: GridPosition): GridPosition[] => tilesFrom(at, CROWS_WIDE, 1);
export const scarecrowSeat = (walk: readonly GridPosition[], ground: StandoffGround): Pick<PlanetScarecrows, 'position' | 'cat'> | undefined => seatBesideTheWalk(walk, ground, CROWS_WIDE, 1);

/** As somebody comes: they know that face. And what each says to somebody who asks a scarecrow. */
export const ACT_NATURAL = 'The KID!\nAct natural!';
export const CROWS_SAY = ['VENUS: "We are scarecrows."', 'PLUTO: "...Caw."'] as const;

export type CrowPose = 'lean' | 'scratch' | 'left' | 'you' | 'right' | 'aghast';

const LEANS_MS = 1500;
const SCRATCHES_MS = 320;
/** Nobody looking: each has a lean on the pole, and a scratch now and then, not both at once. */
export function idling(ms: number, who: 0 | 1, still: boolean): CrowPose {
  const now = (ms + who * 1100) % (LEANS_MS + SCRATCHES_MS * 3);
  return still || now < LEANS_MS || Math.floor((now - LEANS_MS) / SCRATCHES_MS) === 1 ? 'lean' : 'scratch';
}

/** From somebody being seen: she is a scarecrow at once, and he a moment after he has seen that she is. */
export const FREEZES_AT_MS = [260, 620] as const;
const STRETCH_MS = 160;
/** How far a freeze lifts them off the ground, and puts them down again. */
export const startOf = (ms: number, who: 0 | 1): number => {
  const share = (ms - FREEZES_AT_MS[who]) / STRETCH_MS;
  return share <= 0 || share >= 1 ? 0 : Math.round(4 * Math.sin(Math.PI * share));
};

/** From the can being taken: a look at each other, and then a hop at a time, he never quite in step. */
export const FOUND_OUT_MS = 620;
const HE_IS_BEHIND_MS = 130;
export const HOP_MS = 250;
export const HOP_PIXELS = 26;
export const HOP_HIGH = 13;
/** By then the slower of them is off the widest screen there is from anywhere on it. */
export const HOPPED_OFF_MS = FOUND_OUT_MS + HE_IS_BEHIND_MS + HOP_MS * 14;

export interface Hopping {
  /** How far they have gone, in pixels along, and how high they are off the ground. */
  readonly along: number;
  readonly high: number;
  /** Which hop this is, from 0, or -1 before the first. */
  readonly hop: number;
}
export function hopping(ms: number, who: 0 | 1): Hopping {
  const since = ms - FOUND_OUT_MS - who * HE_IS_BEHIND_MS;
  if (since < 0) {
    return { along: 0, high: 0, hop: -1 };
  }
  const hop = Math.floor(since / HOP_MS);
  const share = (since % HOP_MS) / HOP_MS;
  return { along: Math.round((hop + share) * HOP_PIXELS), high: Math.round(HOP_HIGH * Math.sin(Math.PI * share)), hop };
}

/** Where the birds sit, on the picture of whoever they are on: the crown of his hat, his glove, and hers. */
export const PERCHES = [
  { who: 1, x: 16, y: 3 },
  { who: 0, x: 4, y: 21 },
  { who: 1, x: 29, y: 21 },
] as const;
const PECK_EVERY_MS = 2300;
/** What a bird sat on one of them is doing: looking about, and pecking whoever it is. */
export const perched = (ms: number, bird: number, still: boolean): 'stand' | 'peck' => {
  const now = (ms + bird * 870) % PECK_EVERY_MS;
  return !still && (now < 140 || (now > 260 && now < 400)) ? 'peck' : 'stand';
};
