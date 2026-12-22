import { stampedWords, type StampStyle } from '../film/letters';
import { lay, type Picture } from '../film/pixels';
import { ink } from '../homeward/homewardInks';
import type { HunterRivalId } from '../world/hunters';
import { trainerFrontPicTextureKey } from '../pokemon/battle/trainerFrontPics';
import { cutInked, type Inked } from './inks';
import type { PixelReader } from './pixelReader';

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
  bruno: {
    band: ink(104, 56, 32),
    light: ink(144, 84, 44),
    line: ink(255, 232, 184),
    letters: { fill: ['#fff8e8', '#ffe0a8', '#f8b060', '#d87830'], rim: '#883810', depth: '#501c08', edge: '#200c08', depthPx: 3 },
    face: { x: 7, y: 7, width: 53, height: 33 },
  },
  agatha: {
    band: ink(56, 24, 88),
    light: ink(84, 44, 124),
    line: ink(232, 208, 255),
    letters: { fill: ['#ffffff', '#f0e0ff', '#d0a8f8', '#a870e0'], rim: '#5c2898', depth: '#301058', edge: '#140424', depthPx: 3 },
    face: { x: 17, y: 5, width: 31, height: 33 },
  },
  blue: {
    band: ink(176, 24, 40),
    light: ink(216, 48, 56),
    line: ink(255, 255, 255),
    letters: { fill: ['#ffffff', '#d8f0ff', '#90d0ff', '#50a0f8'], rim: '#1850b8', depth: '#0c2870', edge: '#081030', depthPx: 3 },
    face: { x: 17, y: 5, width: 26, height: 33 },
  },
  lance: {
    band: ink(24, 16, 32),
    light: ink(48, 32, 60),
    line: ink(232, 56, 64),
    letters: { fill: ['#ffffff', '#ffe0d8', '#ff9080', '#e83840'], rim: '#901828', depth: '#480818', edge: '#140408', depthPx: 3 },
    face: { x: 3, y: 2, width: 51, height: 33 },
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
