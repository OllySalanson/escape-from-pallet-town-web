import type { SoundEffectName } from '../audio/soundEffects';
import { stampedWords, type StampStyle } from '../film/letters';
import { lay, type Picture } from '../film/pixels';
import { ink, unit } from '../homeward/homewardInks';
import type { HunterRivalId } from '../world/hunters';
import type { CameraMoment } from './cameraMoments';
import { frostFor, layFrost } from './frost';
import { cutInked, type Inked } from './inks';
import { eased, type GroundLaid, type LandFigure, type Screen, type Spot } from './landPaint';
import type { PixelReader } from './pixelReader';
import { trainerFrontPicTextureKey } from '../pokemon/battle/trainerFrontPics';
import { crystalsUp, iceOnGround, layIce, type IceRun } from './loreleiIce';

/**
 * Who hunts you: the first time ever that a hunter sees you, the look through their
 * eyes (`hunterEyes.ts`) is theirs and nobody else's. Something of theirs comes along
 * the ground from them to you, and as it gets there the picture jumps and their name
 * is up, big, with their face, for a beat. The first of them is LORELEI; a hunter with
 * no way in of their own here has the look everybody had.
 *
 * It is played once for each of them and is as long as the look always was. After
 * that they never stop you for it again: what is left is the smallest part of it, over
 * the raid as you play, and mostly before you have seen them (`world/hunterSigns.ts`).
 *
 * New players asked who LORELEI was in three rounds running (22 Dec 2026), and the
 * game never said: the back of a head, and then a fight.
 */

/** When whatever it is sets off, when it gets to you, and when their name goes again. */
export const SETS_OFF_MS = 480;
export const GETS_THERE_MS = 1_000;
const NAME_GOES_MS = 1_560;
/** How long the picture jumps for as it lands, how far, and how long each jump is. */
const JOLT_MS = 132;
const JOLT = 2;
const JOLT_STEP_MS = 33;

/** How somebody's name and face are put up, wherever they are: in the look, and on the card at home. */
export interface HunterPlate {
  /** The band behind them, the slanting light across it, and the line along its top and bottom. */
  readonly band: number;
  readonly light: number;
  readonly line: number;
  readonly letters: StampStyle;
  /** As much of their picture in a fight as is seen: their head and shoulders. */
  readonly face: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}

export const HUNTER_PLATES: Readonly<Partial<Record<HunterRivalId, HunterPlate>>> = {
  lorelei: {
    band: ink(24, 56, 120),
    light: ink(44, 88, 164),
    line: ink(232, 250, 255),
    letters: { fill: ['#ffffff', '#e0f8ff', '#a8e0ff', '#70b8f0'], rim: '#2868b8', depth: '#103870', edge: '#081838', depthPx: 3 },
    face: { x: 12, y: 0, width: 42, height: 33 },
  },
};

/** How tall its band is, and all of it with their head over the top. */
export const PLATE_BAND = 52;
export const PLATE_TALL = 67;
const NAME_SIZE = 50;
/** Their face is twice the size it is in its picture, as their back is in the look. */
const FACE_TIMES = 2;
const FACE_GAP = 8;

/** As much of their picture in a fight as their plate shows, or null with none of it here to read. */
export function plateFace(reader: Pick<PixelReader, 'cell'>, who: HunterRivalId): Inked | null {
  const face = HUNTER_PLATES[who]?.face;
  const picture = face && reader.cell(trainerFrontPicTextureKey(who));
  return picture ? cutInked(picture, null, face.x, face.y, face.width, face.height) : null;
}

/** Lays somebody's plate across a picture, its band `open` of the way open, what is on it still `out` pixels off to either side, and all of that `aside` to the left. */
export function layPlate(to: Picture, name: string, face: Inked, plate: HunterPlate, top: number, { open = 1, out = 0, slide = 0, aside = 0 } = {}): void {
  const tall = Math.round(PLATE_BAND * open);
  const from = top + Math.round((PLATE_BAND - tall) / 2);
  for (let y = 0; y < tall; y += 1) {
    const row = (from + y) * to.width;
    if (from + y < 0 || from + y >= to.height) {
      continue;
    }
    if (y === 0 || y === tall - 1) {
      to.data.fill(plate.line, row, row + to.width);
      continue;
    }
    for (let x = 0; x < to.width; x += 1) {
      const across = (x + (from + y) * 2 + slide) & 63;
      to.data[row + x] = across < 9 || (across > 12 && across < 15) ? plate.light : plate.band;
    }
  }
  if (open < 1) {
    return;
  }
  const words = stampedWords(name, NAME_SIZE, plate.letters);
  const faceWide = face.width * FACE_TIMES;
  const left = Math.round((to.width - faceWide - FACE_GAP - words.width) / 2) - aside;
  lay(to, twice(face), left - out, top + PLATE_BAND - 1 - face.height * FACE_TIMES);
  lay(to, words, left + faceWide + FACE_GAP + out, top + Math.round((PLATE_BAND - words.height) / 2));
}

const doubled = new WeakMap<Inked, Picture>();
function twice(face: Inked): Picture {
  let big = doubled.get(face);
  if (!big) {
    const width = face.width * FACE_TIMES;
    big = { width, height: face.height * FACE_TIMES, data: Uint32Array.from({ length: width * face.height * FACE_TIMES }, (_, at) => face.inks[Math.floor(Math.floor(at / width) / FACE_TIMES) * face.width + Math.floor((at % width) / FACE_TIMES)]) };
    doubled.set(face, big);
  }
  return big;
}

/** Something of a hunter's own in the look through their eyes. */
export interface Entrance {
  /** What is on the ground by now, and what is standing on it. */
  readonly ground: (ms: number) => GroundLaid | null;
  readonly standing: (ms: number) => readonly LandFigure[];
  /** How far to one side whoever it came for is, shivering. */
  readonly shiver: (ms: number) => number;
  /** Over the whole of the picture. */
  readonly over: (inks: Uint32Array, ms: number) => void;
  /** What is heard, and when. */
  readonly sounds: readonly (readonly [number, SoundEffectName])[];
  /** What is still on the ground once the raid's own map is back. */
  readonly left: IceRun;
}

export interface EntranceKit {
  readonly screen: Screen;
  readonly name: string;
  readonly face: Inked;
  readonly plate: HunterPlate;
  readonly hunter: Spot;
  readonly you: Spot;
  /** Whether a tile is ground that something could be laid on. */
  readonly open: (x: number, y: number) => boolean;
}

/** How far the ice has come, this far into the look. */
export const iceBy = ({ long, whole }: Pick<IceRun, 'long' | 'whole'>, ms: number): number =>
  ms < SETS_OFF_MS ? -1 : ms < GETS_THERE_MS ? eased(ms, SETS_OFF_MS, GETS_THERE_MS) * long : long + unit((ms - GETS_THERE_MS) / 170) * (whole - long);

/** LORELEI's: ice along the ground, bursting up round you, and their frost round the edge of the picture. */
export function loreleiEntrance({ screen, name, face, plate, hunter, you, open }: EntranceKit): Entrance {
  const { width, height } = screen;
  const ice = layIce(hunter, you, open);
  const frost = frostFor(screen);
  return {
    ground: (ms) => iceOnGround(ice, iceBy(ice, ms)),
    standing: (ms) => crystalsUp(ice, iceBy(ice, ms)),
    shiver: (ms) => (ms > GETS_THERE_MS ? Math.floor(ms / 60) % 2 : 0),
    over: (inks, ms) => {
      layFrost(inks, frost, eased(ms, SETS_OFF_MS, GETS_THERE_MS + 120));
      const opens = eased(ms, GETS_THERE_MS, GETS_THERE_MS + 70) * (1 - eased(ms, NAME_GOES_MS, NAME_GOES_MS + 90));
      if (opens > 0) {
        const comes = 1 - eased(ms, GETS_THERE_MS + 40, GETS_THERE_MS + 170);
        layPlate({ width, height, data: inks }, name, face, plate, Math.round(height * 0.115), { open: opens, out: Math.round(comes * width * 0.4 - (ms - GETS_THERE_MS) / 140), slide: Math.floor(ms / 9) });
      }
      jolt(inks, width, ms - GETS_THERE_MS);
    },
    sounds: [[SETS_OFF_MS, 'loreleiIce'], [GETS_THERE_MS, 'loreleiNear']],
    left: ice,
  };
}

/** The whole picture jumping as something lands. */
function jolt(inks: Uint32Array, width: number, since: number): void {
  if (since < 0 || since >= JOLT_MS) {
    return;
  }
  const by = JOLT * width;
  if (Math.floor(since / JOLT_STEP_MS) % 2 === 0) {
    inks.copyWithin(0, by);
  } else {
    inks.copyWithin(by, 0, inks.length - by);
  }
}

/** The hunters with a way in of their own, each counted under their own name in what a save has seen (`cameraMoments.ts`). */
export type OwnEntrance = Extract<HunterRivalId, CameraMoment>;
export const HUNTER_ENTRANCES: Readonly<Record<OwnEntrance, (kit: EntranceKit) => Entrance>> = { lorelei: loreleiEntrance };
