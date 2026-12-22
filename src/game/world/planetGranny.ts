import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';

/**
 * TEAM PLANET's plan for the boutique's pattern book, the seventh mission: they
 * have made themselves a dress out of it, and are one old lady. She has a gold
 * ring round her hat, four feet, and a hump with eyes in it.
 *
 * Underneath she is the pair stood in the way as they are on the fourth mission
 * (`planetStandoff.ts`), and everything about that is the same but what is seen:
 * found out, she comes in two and the dress goes up in the air, and the two of
 * them are stood there. What goes up comes down: they are beaten and gone, and
 * the dress lands on MEOWTH, who goes after them in it.
 *
 * What moves when is here; `planetGrannyView.ts` draws it.
 */
/** Her, the dress and MEOWTH in it, one after the other (`scripts/draw-planet-granny.mjs`): each a square this wide, her feet on the bottom of it. */
export const PLANET_GRANNY_TEXTURE = 'planetGranny';
export const PLANET_GRANNY_PATH = 'assets/planet-granny.png';
export const PLANET_GRANNY_CELL = 48;
export const GRANNY_FRAMES = { stood: [0, 1], found: 2, dress: 3, catSat: 4, catOff: [5, 6] } as const;

export const GRANNY_NAME = 'OLD LADY';
/** Spoken to from the side, which is asking her to fight: she is having none of it. */
export const GRANNY_SAYS = `${GRANNY_NAME}: "I am ONE old lady, dear!"`;

type Spot = { readonly x: number; readonly y: number };

/** On one pair of her feet and then the other, never quite together, `ms` into standing there. */
const SHUFFLE: readonly (0 | 1)[] = [0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0];
const SHUFFLE_MS = 170;
export const shuffle = (ms: number): 0 | 1 => SHUFFLE[Math.floor(ms / SHUFFLE_MS) % SHUFFLE.length];

/** Found out, she shakes for this long and comes in two: just before a trainer who has seen the player sets off (`APPROACH_ALERT_MS`). */
export const COMES_IN_TWO_MS = 440;
const THROWN_MS = 620;
/** Farther up than the tallest phone shows over anybody. */
const THROWN_HIGH = 420;
const CAUGHT_MS = 480;
const CAUGHT_LIFT = 30;

/**
 * Where the dress is `ms` after she was found out, from where she stood, or
 * undefined while she is in it and once it is gone: up out of sight, or across to
 * MEOWTH at `cat` when they run for it.
 */
export function dressAt(ms: number, cat?: Spot): Spot | undefined {
  const share = (ms - COMES_IN_TWO_MS) / (cat ? CAUGHT_MS : THROWN_MS);
  if (share < 0 || share >= 1) {
    return undefined;
  }
  return cat
    ? { x: Math.round(cat.x * share), y: Math.round(cat.y * share - CAUGHT_LIFT * Math.sin(Math.PI * share)) }
    : { x: Math.round(10 * Math.sin(share * 9)), y: Math.round(-THROWN_HIGH * share) };
}
/** When MEOWTH has it on, in a run for it. */
export const CAUGHT_AT_MS = COMES_IN_TWO_MS + CAUGHT_MS;

const FALLS_MS = 1700;
const SWAYS = 15;
/** The dress coming down again on whoever is under it, `ms` into the fall and from `high` over them: side to side, as a leaf does. */
export function dressFalling(ms: number, high: number): (Spot & { readonly landed: boolean }) {
  const share = Math.min(1, Math.max(0, ms) / FALLS_MS);
  return { x: Math.round(SWAYS * Math.sin(share * Math.PI * 4) * (1 - share)), y: Math.round(-high * (1 - share)), landed: share >= 1 };
}
export const DRESS_FALLS_MS = FALLS_MS;

/** The middle of the two tiles she stands on, at her feet; and whether hers is the right-hand end of her. */
export function grannyStands([her, him]: readonly [GridPosition, GridPosition]): Spot & { readonly turned: boolean } {
  return { x: ((her.x + him.x + 1) / 2) * TILE_SIZE, y: (Math.max(her.y, him.y) + 1) * TILE_SIZE, turned: her.x > him.x };
}
