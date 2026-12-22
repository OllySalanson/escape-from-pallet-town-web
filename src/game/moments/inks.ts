import type { HarbourWash } from '../base/harbourLight';
import { ink, into } from '../homeward/homewardInks';
import type { Pixels } from '../homeward/homewardTown';

/** A picture as a canvas holds one: a number to a pixel, and nothing where it is clear. */
export interface Inked {
  readonly width: number;
  readonly height: number;
  readonly inks: Uint32Array;
}

/**
 * A picture's pixels as inks, under the raid's own wash if it is out of the
 * daylight (`base/harbourLight.ts`): the very shade the raid's night lays over the
 * same art, so the map can take over from a picture of it with nothing changing.
 */
export function inked(pixels: Pixels, wash: HarbourWash | null = null): Inked {
  return cutInked(pixels, wash, 0, 0, pixels.width, pixels.height);
}

/** The same of a piece cut out of a bigger picture: a tile of its sheet. */
export function cutInked(pixels: Pixels, wash: HarbourWash | null, left: number, top: number, width: number, height: number): Inked {
  const { data } = pixels;
  const inks = new Uint32Array(width * height);
  const [red, green, blue] = washed(wash);
  for (let y = 0, at = 0; y < height; y += 1) {
    for (let x = 0, from = ((top + y) * pixels.width + left) * 4; x < width; x += 1, at += 1, from += 4) {
      if (data[from + 3] >= 128) {
        inks[at] = ink(red[data[from]], green[data[from + 1]], blue[data[from + 2]]);
      }
    }
  }
  return { width, height, inks };
}

/** The same of a picture that is inks already. */
export function underWash(picture: Inked, wash: HarbourWash | null): Inked {
  const [red, green, blue] = washed(wash);
  return wash ? { ...picture, inks: picture.inks.map((each) => (each === 0 ? 0 : ink(red[each & 255], green[(each >> 8) & 255], blue[(each >> 16) & 255]))) } : picture;
}

/** A colour with this much of it gone, in sixteenths, as a raid's last seconds leave it (`feel/lastSeconds.ts`). */
export function faded(colour: number, gone: number): number {
  if (gone <= 0) {
    return colour;
  }
  const grey = ((colour & 255) * 77 + ((colour >>> 8) & 255) * 150 + ((colour >>> 16) & 255) * 29) >>> 8;
  return into(colour, 0xff000000 | (grey << 16) | (grey << 8) | grey, gone);
}

/** The same of a whole picture. */
export const fadedInks = (inks: Uint32Array, gone: number): Uint32Array => (gone > 0 ? inks.map((each) => (each === 0 ? 0 : faded(each, gone))) : inks);

/** What each strength of each colour comes to under each wash there is, kept: it is asked for every tile. */
const TABLES = new Map<HarbourWash | null, readonly Uint8ClampedArray[]>();

function washed(wash: HarbourWash | null): readonly Uint8ClampedArray[] {
  let tables = TABLES.get(wash);
  if (!tables) {
    const { colour, alpha } = wash ?? { colour: 0, alpha: 0 };
    tables = [16, 8, 0].map((shift) => Uint8ClampedArray.from({ length: 256 }, (_, strength) => strength * (1 - alpha) + ((colour >> shift) & 255) * alpha));
    // One raid's light at a time is all anybody asks for.
    TABLES.clear();
    TABLES.set(wash, tables);
  }
  return tables;
}

/** A picture laid over another, each pixel as strongly as it was painted: a window's glow over a wall. */
export function laidOver(under: Inked, over: Pixels, left: number, top: number): Inked {
  const inks = under.inks.slice();
  for (let y = Math.max(0, -top); y < over.height && top + y < under.height; y += 1) {
    for (let x = Math.max(0, -left); x < over.width && left + x < under.width; x += 1) {
      const from = (y * over.width + x) * 4;
      const at = (top + y) * under.width + left + x;
      const share = over.data[from + 3] / 255;
      if (share > 0 && inks[at] !== 0) {
        const held = inks[at];
        const mixed = (shift: number, channel: number): number => ((held >> shift) & 255) * (1 - share) + over.data[from + channel] * share;
        inks[at] = ink(mixed(0, 0), mixed(8, 1), mixed(16, 2));
      }
    }
  }
  return { ...under, inks };
}
