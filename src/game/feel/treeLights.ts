/**
 * The little tree in THE BOLTHOLE all December. "There is a POKé BALL where the
 * star should be", said the words, over a tree that did nothing.
 *
 * Now a press has its lights on, one after another from the bottom up and each
 * a note higher than the last. Then the ball on top rattles, opens, and there is
 * the star, up where it should be with the snow it came with, until the words
 * are read. The lights stay on and twinkle for as long as the player is home.
 *
 * It takes no time of its own: it is there beside the words, and a press past them
 * is a press past it. With less motion asked for the lights and the star are on.
 * Pure: `base/treeLightsView.ts` draws it. `TREE_LIGHTS` false is the words alone.
 */
export const TREE_LIGHTS: boolean = true;

export type BulbColour = 'red' | 'yellow' | 'blue';

export interface Bulb {
  readonly x: number;
  readonly y: number;
  readonly colour: BulbColour;
}

/** The bulbs drawn on `home.festiveTree`, in its own pixels, in the order they come on. */
export const BULBS: readonly Bulb[] = [
  { x: 6, y: 22, colour: 'yellow' },
  { x: 10, y: 22, colour: 'red' },
  { x: 4, y: 20, colour: 'red' },
  { x: 8, y: 19, colour: 'blue' },
  { x: 11, y: 18, colour: 'yellow' },
  { x: 7, y: 15, colour: 'yellow' },
  { x: 5, y: 13, colour: 'blue' },
  { x: 10, y: 12, colour: 'red' },
  { x: 6, y: 8, colour: 'red' },
  { x: 9, y: 7, colour: 'yellow' },
];

/** The middle of the ball on top of it. */
export const BALL_AT = { x: 8, y: 2 } as const;

export const FIRST_LIGHT_MS = 140;
export const LIGHT_EVERY_MS = 85;
export const LIGHTS_ON_MS = FIRST_LIGHT_MS + BULBS.length * LIGHT_EVERY_MS;
/** The ball rattles, twice. */
export const RATTLES_MS = LIGHTS_ON_MS + 110;
const RATTLE_MS = 380;
export const OPENS_MS = RATTLES_MS + RATTLE_MS;
const STAR_UP_MS = 260;
/** Just clear of the ball, so it is the tree's own star. */
const STAR_RISES = 4;
/** Down again and the ball shut on it, once it has been read about. */
export const STAR_DOWN_MS = 200;

const DIMS_MS = 420;
/** A bulb is at its brightest as it comes on, and settles. */
const BLOOMS_MS = 260;
const TWINKLE_MS = 1700;

/** Up a scale with no two notes in it that jar, one each: the last is all but the bell's own. */
const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21] as const;
export const noteOf = (bulb: number): number => 2 ** ((NOTES[Math.min(bulb, NOTES.length - 1)] - 24) / 12);

/** When bulb `index` comes on. */
export const lightAt = (index: number): number => FIRST_LIGHT_MS + index * LIGHT_EVERY_MS;

const clamp = (share: number): number => Math.min(1, Math.max(0, share));

/** How brightly a bulb shines, `ms` since it came on: 0 for not yet, 1 for as bright as they get. */
export function glowAt(index: number, ms: number): number {
  if (ms < 0) {
    return 0;
  }
  const bloom = 1 - clamp(ms / BLOOMS_MS);
  const twinkle = 0.55 + 0.2 * Math.sin((ms / TWINKLE_MS) * Math.PI * 2 + index * 2.4);
  return twinkle + (1 - twinkle) * bloom;
}

export interface TopOfTheTree {
  /** How far the ball leans, in pixels. */
  readonly rattle: -1 | 0 | 1;
  readonly isOpen: boolean;
  /** How far up the star is over the ball, in pixels, and how big, 0 to 1. Null for still in it. */
  readonly star: { readonly up: number; readonly size: number } | null;
}

/** The ball on top, `ms` from the press; `readMs` is how long ago the words were read, or null. */
export function topAt(ms: number, readMs: number | null): TopOfTheTree {
  const since = ms - RATTLES_MS;
  const rattle = since >= 0 && since < RATTLE_MS ? ([-1, 1, 0, -1, 1, 0] as const)[Math.floor((since / RATTLE_MS) * 6)] : 0;
  if (ms < OPENS_MS) {
    return { rattle, isOpen: false, star: null };
  }
  const share = clamp((ms - OPENS_MS) / STAR_UP_MS);
  // Up past where it stays, and back to it.
  const out = share + Math.sin(share * Math.PI) * 0.35;
  const back = readMs === null ? 0 : clamp(readMs / STAR_DOWN_MS);
  return back === 1 ? { rattle: 0, isOpen: false, star: null } : { rattle: 0, isOpen: true, star: { up: Math.round(STAR_RISES * out * (1 - back)), size: Math.min(1, share * 1.6) * (1 - back * 0.7) } };
}

/** How dark the room is for it, 0 to 1, `ms` from this press: down with the lights coming on, and up again once it is read. */
export const dimAt = (ms: number, readMs: number | null): number => clamp(ms / DIMS_MS) * (readMs === null ? 1 : 1 - clamp(readMs / DIMS_MS));

export interface Flake {
  readonly x: number;
  readonly y: number;
  readonly alpha: number;
}

const FLAKES = 18;
const FLAKES_UP_MS = 340;
/** Each falls at its own pace, so they are never a row: the quickest and the slowest, from the top to the floor. */
const FLAKES_FALL_MS = [1100, 2000] as const;
const FALLS = 40;
/** Scattered, and the same every time: where a flake goes says nothing of how fast it falls, or they come down in strings. */
const scatter = (index: number, of: number): number => {
  const far = Math.sin(index * 12.9898 + of * 78.233) * 43758.5453;
  return far - Math.floor(far);
};

/** The snow that came with it, from the ball: thrown up, and down past the tree. */
export function snowAt(ms: number): readonly Flake[] {
  const flakes: Flake[] = [];
  for (let index = 0; index < FLAKES; index += 1) {
    const across = (index + scatter(index, 1)) / FLAKES - 0.5;
    const pace = scatter(index, 2);
    const high = 5 + 13 * scatter(index, 3);
    const falls = FLAKES_FALL_MS[0] + (FLAKES_FALL_MS[1] - FLAKES_FALL_MS[0]) * pace;
    const since = ms - OPENS_MS - pace * 120;
    if (since < 0 || since >= FLAKES_UP_MS + falls) {
      continue;
    }
    const up = clamp(since / FLAKES_UP_MS);
    const down = clamp((since - FLAKES_UP_MS) / falls);
    flakes.push({
      x: Math.round(across * 38 * Math.sin((up * Math.PI) / 2) + 2 * down * Math.sin(down * 8 + index)),
      y: Math.round(-high * Math.sin((up * Math.PI) / 2) + FALLS * down),
      alpha: Math.min(1, (1 - down) * 4),
    });
  }
  return flakes;
}
