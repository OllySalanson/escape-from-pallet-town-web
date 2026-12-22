import type { WindowLight } from '../base/homeClock';
import type { SoundEffectName } from '../audio/soundEffects';
import type { Inked } from './inks';
import { layPlate, type HunterPlate } from './hunterPlate';
import { eased, type GroundLaid, type GroundShadow, type LandFigure, type Screen, type Spot } from './landPaint';

/**
 * What every hunter's way in is made of (`hunterEntrance.ts`), and the beat they all
 * keep: something of theirs sets off, it gets to you, the picture jumps and their name
 * is up. Phaser-free, like the look it is played in.
 */

/** When whatever it is sets off, when it gets to you, and when their name goes again. */
export const SETS_OFF_MS = 480;
export const GETS_THERE_MS = 1_000;
/** When their name is all the way across: anybody still watching has met them. */
export const NAMED_MS = GETS_THERE_MS + 170;
const NAME_GOES_MS = 1_560;
/** How long the picture jumps for as it lands, how far, and how long each jump is. */
const JOLT_MS = 132;
const JOLT = 2;
const JOLT_STEP_MS = 33;

/** Off where somebody stands, in pixels of the map: to one side, and up off the ground. */
export interface Moved {
  readonly aside: number;
  readonly lift: number;
}
export const STILL: Moved = { aside: 0, lift: 0 };

/** The same of the hunter, who may be anywhere. */
export interface MovedAbout extends Moved {
  /** How far down into the ground they are, 0 to 1. */
  readonly sunk?: number;
  /** Where they are, if it is not where they stand, and whether they are looking back the way they came. */
  readonly at?: Spot;
  readonly turned?: boolean;
}

/** What is on the ground of the raid's own map as the look ends, going as you run (`ui/LeftOnTheGround.ts`). */
export interface LeftBehind extends Spot {
  readonly width: number;
  readonly height: number;
  /** It is a light, and is not in the raid's night. */
  readonly shines: boolean;
  /** Paints all of it with this much of it gone, 0 to 1. */
  readonly paint: (inks: Uint32Array, gone: number) => void;
}

/** Something still over the raid as the look ends: where its shadow is, which way it is going, and how far through its beat its wings are (`ui/WingsOver.ts`). */
export interface FliesOn extends Spot {
  readonly yaw: number;
  readonly ms: number;
}

/** Something of a hunter's own in the look through their eyes. */
export interface Entrance {
  /** What is on the ground by now, and what is standing on it. */
  readonly ground: (ms: number) => GroundLaid | readonly GroundLaid[] | null;
  readonly standing: (ms: number) => readonly LandFigure[];
  /** The shadow of something over it all. */
  readonly shade?: (ms: number) => GroundShadow | null;
  /** Where whoever it came for is by now, and where they are themselves. */
  readonly you: (ms: number) => Moved;
  readonly them?: (ms: number) => MovedAbout;
  /** Over the whole of the picture, with where your feet are in it. */
  readonly over: (inks: Uint32Array, ms: number, you: (Spot & { readonly scale: number }) | null) => void;
  /** When the "!" over your head goes, if something of theirs is up there. */
  readonly unmarked?: number;
  /** What is heard, and when. */
  readonly sounds: readonly (readonly [number, SoundEffectName])[];
  /** What is still on the ground once the raid's own map is back, or still over it. */
  readonly left: LeftBehind | FliesOn;
}

export interface EntranceKit {
  readonly screen: Screen;
  readonly light: WindowLight;
  readonly name: string;
  readonly face: Inked;
  readonly plate: HunterPlate;
  readonly hunter: Spot;
  readonly you: Spot;
  /** Whether a tile is ground that something could be laid on. */
  readonly open: (x: number, y: number) => boolean;
}

/** Their face and their name across the picture, from when it gets to you. */
export function nameUp(inks: Uint32Array, { screen: { width, height }, name, face, plate }: EntranceKit, ms: number): void {
  const open = eased(ms, GETS_THERE_MS, GETS_THERE_MS + 70) * (1 - eased(ms, NAME_GOES_MS, NAME_GOES_MS + 90));
  if (open > 0) {
    const comes = 1 - eased(ms, GETS_THERE_MS + 40, NAMED_MS);
    layPlate({ width, height, data: inks }, name, face, plate, Math.round(height * 0.115), { open, out: Math.round(comes * width * 0.4 - (ms - GETS_THERE_MS) / 140), slide: Math.floor(ms / 9) });
  }
}

/** The whole picture jumping as something lands, this long since it did. */
export function jolt(inks: Uint32Array, width: number, since: number, far = JOLT, lasts = JOLT_MS): void {
  if (since < 0 || since >= lasts) {
    return;
  }
  const by = Math.ceil(far * (1 - since / lasts)) * width;
  if (Math.floor(since / JOLT_STEP_MS) % 2 === 0) {
    inks.copyWithin(0, by);
  } else {
    inks.copyWithin(by, 0, inks.length - by);
  }
}

const TILE = 16;

/** The ground between two spots and some way round it: which way it lies, and a way to go over it a pixel at a time. */
export interface GroundBetween {
  /** The top left of it on the map, and its size. */
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  /** How far it is from one to the other, and which way. */
  readonly long: number;
  readonly alongX: number;
  readonly alongY: number;
  /** Whether a pixel of the map is ground that something can be laid on. */
  readonly lies: (x: number, y: number) => boolean;
}

export function groundBetween(them: Spot, you: Spot, margin: number, open: (x: number, y: number) => boolean): GroundBetween {
  const long = Math.max(1, Math.hypot(you.x - them.x, you.y - them.y));
  const left = Math.floor(Math.min(them.x, you.x)) - margin;
  const top = Math.floor(Math.min(them.y, you.y)) - margin;
  const known = new Map<number, boolean>();
  return {
    left,
    top,
    width: Math.ceil(Math.max(them.x, you.x)) + margin - left,
    height: Math.ceil(Math.max(them.y, you.y)) + margin - top,
    long,
    alongX: (you.x - them.x) / long,
    alongY: (you.y - them.y) / long,
    lies: (x, y) => {
      const [tileX, tileY] = [Math.floor(x / TILE), Math.floor(y / TILE)];
      const tile = tileY * 4_096 + tileX;
      let is = known.get(tile);
      if (is === undefined) {
        is = open(tileX, tileY);
        known.set(tile, is);
      }
      return is;
    },
  };
}

/** The same numbers every time, 0 to 1, for something that is ragged. */
const RAGGED = Uint8Array.from({ length: 64 }, (_, each) => ((each * 73 + 41) * (each + 7)) % 101);
export const ragged = (at: number): number => RAGGED[Math.floor(at) & 63] / 100;

/** A picture drawn as rows of letters, each a colour, and anything else nothing. */
export const drawn = (rows: readonly string[], colours: Readonly<Record<string, number>>): Inked => ({
  width: rows[0].length,
  height: rows.length,
  inks: Uint32Array.from(rows.join(''), (each) => colours[each] ?? 0),
});

/** Lays a picture on another with its foot in the middle of here, as many of its rows as are up out of the ground. */
export function layFoot(inks: Uint32Array, width: number, { width: wide, inks: from }: Inked, x: number, foot: number, rows: number): void {
  const left = Math.round(x - wide / 2);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      const at = (foot - rows + row) * width + left + column;
      if (from[row * wide + column] !== 0 && at >= 0 && at < inks.length && left + column >= 0 && left + column < width) {
        inks[at] = from[row * wide + column];
      }
    }
  }
}
