import { THUNDER_FLASH_AT_MS } from './farAir';
import type { FarPlace } from '../world/farPlaces';

/**
 * The first time a save ever comes to a far place, its name is made out of the
 * place's own air: the snow over Frostreef blows together into nine letters,
 * they stand for a breath, and the wind has them. Before, it was a small board
 * in the corner, the same one that names a duck pond.
 *
 * It is over the world and in nobody's way. The raid goes on under it, nothing
 * waits for it and no press is needed, and it comes once in a save's life. With
 * less motion asked for the name is there, and then it is not.
 *
 * Pure: `ui/FirstSight.ts` draws it. `FIRST_SIGHT` false is the board alone.
 */
export const FIRST_SIGHT: boolean = true;

/** One bit of a letter on its way, and how long after the first of them the last sets out, along the name and at random. */
const FLIES_MS = 460;
const ALONG_MS = 520;
const LOOSE_MS = 160;
/** All of it standing. */
export const NAME_STANDS_MS = ALONG_MS + LOOSE_MS + FLIES_MS;
/** When the wind takes the first of it, and when the last is gone. */
export const NAME_GOES_MS = 2_900;
const GOES_ALONG_MS = 260;
const GOES_MS = 420;
export const FIRST_SIGHT_MS = NAME_GOES_MS + GOES_ALONG_MS + GOES_MS;

interface Made {
  /** Where its bits come from, in letters' pixels, and where they go. */
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
  /** The name's colours, top row to bottom, and what is round it. */
  readonly inks: readonly [number, number, number, number];
  readonly edge: number;
  /** How long it waits before the first of it. */
  readonly after: number;
}

export const NAMES_MADE_OF: Readonly<Record<FarPlace, Made>> = {
  // Snow, down out of the wind.
  frostreef: { from: { x: 46, y: -76 }, to: { x: -84, y: 26 }, inks: [0xffffff, 0xe8f6ff, 0xc0e0fa, 0x94c4ec], edge: 0x1c3860, after: 250 },
  // Sparks, up off the ground.
  'ember-isle': { from: { x: -14, y: 78 }, to: { x: 22, y: -84 }, inks: [0xfff4b8, 0xffd060, 0xf89038, 0xe05420], edge: 0x340c08, after: 250 },
  // Petals, along on the breeze.
  'lost-garden': { from: { x: 110, y: -22 }, to: { x: -110, y: 18 }, inks: [0xfffaf4, 0xffe0ea, 0xf8b4cc, 0xe888ac], edge: 0x3c1c34, after: 250 },
  // Mist, drawing together.
  'moor-chapel': { from: { x: -52, y: 6 }, to: { x: 52, y: -10 }, inks: [0xf4faff, 0xd0e2ff, 0xa4c0f4, 0x7894d8], edge: 0x141c3c, after: 250 },
  // By the first flash of the storm, all of it at once.
  stormcrown: { from: { x: 0, y: -10 }, to: { x: 0, y: 34 }, inks: [0xffffff, 0xfff4b0, 0xf8dc58, 0xe0a828], edge: 0x141a30, after: THUNDER_FLASH_AT_MS },
};

export interface BitNow {
  readonly x: number;
  readonly y: number;
  readonly alpha: number;
}

const SET: BitNow = { x: 0, y: 0, alpha: 1 };

/**
 * Where one bit of a letter is, out from where it belongs, `ms` into the name:
 * `along` 0 to 1 is how far down the name it is, and `loose` 0 to 1 its own.
 * Null before it is there and once it has gone.
 */
export function bitNow(place: FarPlace, ms: number, along: number, loose: number, still: boolean): BitNow | null {
  const { from, to, after } = NAMES_MADE_OF[place];
  const at = ms - after;
  if (still) {
    return at >= 0 && at < NAME_GOES_MS ? SET : null;
  }
  // Lightning does not write a name out: it is dark, and then it is there.
  const flies = place === 'stormcrown' ? 90 : FLIES_MS;
  const comes = (at - (place === 'stormcrown' ? 0 : along * ALONG_MS + loose * LOOSE_MS)) / flies;
  if (comes < 0) {
    return null;
  }
  if (comes < 1) {
    const out = (1 - comes) ** 2;
    const curl = Math.sin(comes * Math.PI) * (loose - 0.5) * 26;
    return { x: Math.round(from.x * out + curl), y: Math.round(from.y * out + curl * 0.5), alpha: Math.min(1, comes * 3) };
  }
  const goes = (at - NAME_GOES_MS - along * GOES_ALONG_MS) / GOES_MS;
  if (goes < 0) {
    return SET;
  }
  if (goes >= 1) {
    return null;
  }
  const gone = goes ** 2 * (0.7 + loose * 0.6);
  return { x: Math.round(to.x * gone), y: Math.round(to.y * gone + (loose - 0.5) * 18 * goes), alpha: 1 - goes };
}

/** Whether every bit of it is where it belongs: nothing to draw again. */
export function nameStands(place: FarPlace, ms: number): boolean {
  const at = ms - NAMES_MADE_OF[place].after;
  return at >= NAME_STANDS_MS && at < NAME_GOES_MS;
}

export const firstSightOver = (place: FarPlace, ms: number): boolean => ms - NAMES_MADE_OF[place].after >= FIRST_SIGHT_MS;

/** The gust it comes on, in pixels carried: a push as the name is made, dying away. */
export function gustAt(place: FarPlace, ms: number): number {
  const at = Math.min(1, Math.max(0, ms / 1_500));
  return Math.sign(NAMES_MADE_OF[place].to.x) * 90 * (1 - (1 - at) ** 3);
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * How far down a name goes: where it would like to be, or under whatever stands
 * in its way. On a small phone THE MOOR CHAPEL is nearly as wide as the glass,
 * and the compass is in the corner of it.
 */
export function nameTop(name: Box, inTheWay: readonly Box[], gap: number): number {
  return [...inTheWay]
    .sort((one, other) => one.y - other.y)
    .reduce((top, box) => {
      const beside = name.x + name.width + gap <= box.x || box.x + box.width + gap <= name.x;
      const apart = top + name.height + gap <= box.y || box.y + box.height + gap <= top;
      return beside || apart ? top : box.y + box.height + gap;
    }, name.y);
}

/** How far across a name goes to stand beside what is in its way, on its own rows, rather than under it. */
export function nameAside(name: Box, inTheWay: readonly Box[], gap: number): number {
  const besideIt = inTheWay.filter((box) => name.y < box.y + box.height + gap && box.y < name.y + name.height + gap);
  return Math.min(name.x, ...besideIt.map((box) => box.x - gap - name.width));
}
