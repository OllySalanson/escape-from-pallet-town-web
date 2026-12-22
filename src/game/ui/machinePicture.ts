import { scatter } from '../base/arenaHall';
import type { FigurePixels } from './fineFigure';
import { drawFixture, fixtureArt } from './fixturePicture';

/**
 * What BROCK can build, as his workshop shows it: the very thing the yard will
 * have (`ui/fixturePicture.ts`), in chalk while it is only an idea and in its
 * own colours for as much of it as there are parts for. On his slate it is the
 * yard's own size, or half of it on a small phone, and on his floor it is twice
 * the size, drawn again with its corners taken off rather than blown up.
 *
 * Whole pixels and none in between. Phaser-free, and everything but
 * `machinePictures` is asked without a browser.
 */

/** The chalk of his floor and his slate. */
const CHALK = [232, 228, 208, 255] as const;
/** How far apart two neighbours' brightness must be for a line to be drawn between them, out of 255: `scripts/draw-chalk-outlines.mjs` asks the same. */
const EDGE = 74;
/**
 * A thing with next to no such edges in it - RESCUE's old plank doors, the
 * healing stall's striped awning - is
 * drawn by softer ones, and by the shadow down a gap between two planks, or it
 * would be an empty box.
 */
const SOFT = { edge: 30, gap: 26 } as const;
/** The most of a thing that may be left bare: no line within so many pixels of it, fewer when it is drawn small. */
const BARE = 0.1;
const REACH = { yard: 3, small: 2 } as const;

const blank = (width: number, height: number): FigurePixels => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });

const solid = ({ width, height, data }: FigurePixels, x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] >= 128;

function brightness(picture: FigurePixels, x: number, y: number): number {
  const at = (y * picture.width + x) * 4;
  return 0.3 * picture.data[at] + 0.59 * picture.data[at + 1] + 0.11 * picture.data[at + 2];
}

function drawnBy(picture: FigurePixels, edge: number, gap = edge): FigurePixels {
  const { width, height } = picture;
  const lines = blank(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!solid(picture, x, y)) {
        continue;
      }
      const outline = !solid(picture, x + 1, y) || !solid(picture, x - 1, y) || !solid(picture, x, y + 1) || !solid(picture, x, y - 1);
      const here = brightness(picture, x, y);
      if (
        outline ||
        Math.abs(brightness(picture, x + 1, y) - here) >= edge ||
        Math.abs(brightness(picture, x, y + 1) - here) >= edge ||
        here - brightness(picture, x + 1, y) >= gap
      ) {
        lines.data.set(CHALK, (y * width + x) * 4);
      }
    }
  }
  return lines;
}

/** How much of a thing a drawing of it says nothing about. */
function bareness(picture: FigurePixels, lines: FigurePixels, reach: number): number {
  let [all, bare] = [0, 0];
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (!solid(picture, x, y)) {
        continue;
      }
      all += 1;
      let near = false;
      for (let dy = -reach; dy <= reach && !near; dy += 1) {
        for (let dx = -reach; dx <= reach && !near; dx += 1) {
          near = solid(lines, x + dx, y + dy);
        }
      }
      bare += near ? 0 : 1;
    }
  }
  return bare / Math.max(1, all);
}

/** Its outline and the hard edges inside it, in chalk, and nothing else of it. */
export function chalked(picture: FigurePixels, size: keyof typeof REACH = 'yard'): FigurePixels {
  const hard = drawnBy(picture, EDGE);
  return bareness(picture, hard, REACH[size]) <= BARE ? hard : drawnBy(picture, SOFT.edge, SOFT.gap);
}

/** Twice the size: every pixel as four, its corners rounded into a neighbour's colour where two of them agree. */
export function twiceTheSize(picture: FigurePixels): FigurePixels {
  const { width, height, data } = picture;
  const big = blank(width * 2, height * 2);
  const at = (x: number, y: number): number => {
    const from = (y * width + x) * 4;
    return solid(picture, x, y) ? (data[from] << 16) | (data[from + 1] << 8) | data[from + 2] : -1;
  };
  const put = (x: number, y: number, colour: number): void => {
    if (colour >= 0) {
      big.data.set([colour >> 16, (colour >> 8) & 255, colour & 255, 255], (y * big.width + x) * 4);
    }
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [own, up, right, left, down] = [at(x, y), at(x, y - 1), at(x + 1, y), at(x - 1, y), at(x, y + 1)];
      put(x * 2, y * 2, left === up && left !== down && up !== right ? up : own);
      put(x * 2 + 1, y * 2, up === right && up !== left && right !== down ? right : own);
      put(x * 2, y * 2 + 1, down === left && down !== right && left !== up ? left : own);
      put(x * 2 + 1, y * 2 + 1, right === down && right !== up && down !== left ? down : own);
    }
  }
  return big;
}

/** Every pixel as four of itself: a line of chalk drawn with the stick's own width. */
export function doubled({ width, height, data }: FigurePixels): FigurePixels {
  const big = blank(width * 2, height * 2);
  for (let y = 0; y < big.height; y += 1) {
    for (let x = 0; x < big.width; x += 1) {
      const from = ((y >> 1) * width + (x >> 1)) * 4;
      big.data.set(data.subarray(from, from + 4), (y * big.width + x) * 4);
    }
  }
  return big;
}

/** Half the size: of each four, the one nearest to what the four come to between them. */
export function halfTheSize({ width, height, data }: FigurePixels): FigurePixels {
  const small = blank(Math.floor(width / 2), Math.floor(height / 2));
  for (let y = 0; y < small.height; y += 1) {
    for (let x = 0; x < small.width; x += 1) {
      const four = [0, 1, width, width + 1]
        .map((step) => data.subarray(((y * 2 * width + x * 2 + step) * 4), (y * 2 * width + x * 2 + step) * 4 + 4))
        .filter((each) => each[3] >= 128);
      if (four.length < 2) {
        continue;
      }
      const mean = [0, 1, 2].map((channel) => four.reduce((sum, each) => sum + each[channel], 0) / four.length);
      const away = (each: Uint8ClampedArray): number => Math.hypot(each[0] - mean[0], each[1] - mean[1], each[2] - mean[2]);
      const near = four.reduce((best, each) => (away(each) < away(best) ? each : best));
      small.data.set([near[0], near[1], near[2], 255], (y * small.width + x) * 4);
    }
  }
  return small;
}

/** The chalk on his floor round where a machine stands: this far out either side of it, behind its foot and in front. */
export const BAY = { beside: 9, behind: 10, before: 6 } as const;

/** The bay for a machine this wide on the floor, a little wider at the front than at the back. */
export function bayInChalk(wide: number): FigurePixels {
  const bay = blank(wide + BAY.beside * 2, BAY.behind + BAY.before);
  for (let y = 0; y < bay.height; y += 1) {
    const from = Math.floor((bay.height - 1 - y) / 2);
    for (let x = from; x < bay.width - from; x += 1) {
      const side = Math.min(x - from, bay.width - from - 1 - x) < 2;
      const end = y === 0 || y >= bay.height - 2;
      // Drawn with the flat of the stick: it breaks where the slats do.
      if ((side || end) && scatter(x * 5 + 1, y * 7 + 3) > 0.18) {
        bay.data.set(CHALK, (y * bay.width + x) * 4);
      }
    }
  }
  return bay;
}

/** One machine, each way the workshop draws it, as pictures for the page. */
export interface MachinePictures {
  /** As the yard has it. */
  readonly width: number;
  readonly height: number;
  /** On the slate: in its colours and in chalk, and both at half the size. */
  readonly colour: string;
  readonly chalk: string;
  readonly smallColour: string;
  readonly smallChalk: string;
  /** On the floor, at twice the size. */
  readonly nearColour: string;
  readonly nearChalk: string;
  /** And the chalk round it there. */
  readonly bay: string;
}

const NONE = 'data:,';
const made = new Map<string, MachinePictures>();

function addressOf(picture: FigurePixels): string {
  const canvas = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height });
  const context = canvas.getContext('2d');
  const image = context?.createImageData(picture.width, picture.height);
  if (!context || !image) {
    return NONE;
  }
  image.data.set(picture.data);
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/** One of BROCK's machines, drawn once and kept: `image` is the sheet a texture key names, as the game holds it. */
export function machinePictures(upgradeId: string, image: (textureKey: string) => CanvasImageSource | undefined): MachinePictures {
  const known = made.get(upgradeId);
  if (known) {
    return known;
  }
  const art = fixtureArt(upgradeId);
  const { width, height } = art ?? { width: 32, height: 32 };
  const canvas = typeof document === 'undefined' ? undefined : Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas?.getContext?.('2d', { willReadFrequently: true });
  if (!art || !canvas || !context) {
    return { width, height, colour: NONE, chalk: NONE, smallColour: NONE, smallChalk: NONE, nearColour: NONE, nearChalk: NONE, bay: NONE };
  }
  drawFixture(canvas, art, image);
  const yard = context.getImageData(0, 0, width, height);
  const small = halfTheSize(yard);
  const pictures: MachinePictures = {
    width,
    height,
    colour: addressOf(yard),
    chalk: addressOf(chalked(yard)),
    smallColour: addressOf(small),
    smallChalk: addressOf(chalked(small, 'small')),
    nearColour: addressOf(twiceTheSize(yard)),
    nearChalk: addressOf(doubled(chalked(yard))),
    bay: addressOf(bayInChalk(width * 2)),
  };
  made.set(upgradeId, pictures);
  return pictures;
}
