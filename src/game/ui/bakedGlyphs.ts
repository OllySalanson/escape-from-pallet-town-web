import { DRAWN_ARROWS, drawnArrow } from './drawnArrows';
import { GAME_FONT } from './gameFont';
import BAKED from './generated/orangeKidGlyphs.json';

/**
 * The game's lettering, cut once and shipped, so every screen draws the same
 * letters.
 *
 * `pixelText.ts` turns Orange Kid into one-bit glyphs, and it used to do that
 * on the player's own machine, out of whatever that browser's text rasteriser
 * handed it. Those differ: each system hints a small outline to its own grid
 * and antialiases it by its own gamma, and the cut is decided a pixel at a time
 * on exactly those shades. Chrome on Android differs from Chrome on a desktop,
 * and the cut tuned on one broke on the other - at 12px the `B` of `GRAB` lost
 * its stem and read as a backwards `3`, the bowl of `R` went, and stems doubled
 * (the captain on his phone, 3 Dec 2026: "the R's the wrong way around ... all
 * of the lettering is all deformed"). So the glyphs the desktop cut makes -
 * the ones every glyph sheet was judged on - are made once, by
 * `tools/pixelText/bakeGlyphs.mjs`, into `generated/orangeKidGlyphs.json`, and
 * a browser stamps those rather than cutting its own. A glyph, size or outline
 * width not in the file is still cut at run time, as before.
 *
 * This module is the file's reader and writer, and knows no canvas.
 */

/** Which drawing of a glyph: its body, or the outline round it. */
export type BakedPass = 'fill' | 'stroke';

/** One glyph as the game stamps it. */
export interface BakedGlyph {
  /** The mask's size; 0 x 0 for a glyph with no ink, a space. */
  readonly width: number;
  readonly height: number;
  /** Where the mask's top-left sits from the glyph's origin on the baseline. */
  readonly left: number;
  readonly top: number;
  /** The first inked column from the origin: the pen is set against it. */
  readonly inkLeft: number;
  /** Whole pixels the pen moves on after it. */
  readonly advance: number;
  /** The nudge the cut chose, for an outline the file lacks to be cut round it. */
  readonly dx: number;
  readonly dy: number;
  /** One byte a pixel, row by row: 1 ink, 0 paper. */
  readonly mask: Uint8Array;
}

/** A glyph as the file holds it: the numbers, then the mask's bits as base64. */
export type BakedRecord = readonly [number, number, number, number, number, number, number, number, string];

/** The file: the canvas `font` it was cut for, and its glyphs by `sizePx|pass|lineWidth`, then by character. */
export interface BakedFile {
  readonly font: string;
  readonly glyphs: Readonly<Record<string, Readonly<Record<string, BakedRecord>>>>;
}

/**
 * Every size the game sets Orange Kid in on a canvas: `screenType.ts`'s 12px
 * and 14px, the battle's 13px, and the big words - the title's 25px and 50px,
 * the arena's stake (20px), the trailer's 30px and 40px and the world's 32px.
 * `bakedGlyphs.test.ts` fails a size a scene names that is not here.
 */
export const BAKED_SIZES = [12, 13, 14, 20, 25, 30, 32, 40, 50] as const;

/**
 * The outlines scenes draw round their words (`strokeThickness`), by size: the
 * minigames' 3px and 4px over the game at 12px to 14px, and the world's 6px
 * round its 32px. `bakedGlyphs.test.ts` fails an outline a scene names that is
 * not here.
 */
export const BAKED_STROKES: Readonly<Record<number, readonly number[]>> = {
  12: [3, 4],
  13: [3, 4],
  14: [3, 4],
  32: [6],
};

/** The file's key for one size, pass and outline width. */
export function bakedKey(sizePx: number, pass: BakedPass, lineWidth: number): string {
  return `${sizePx}|${pass}|${pass === 'stroke' ? lineWidth : 0}`;
}

/** The size a canvas `font` asks for when it is exactly the game's face at a whole px size, else null. */
export function gameFontSize(font: string, gameFont = GAME_FONT): number | null {
  const match = /^(\d+)px (.+)$/.exec(font.trim());
  return match && match[2] === gameFont ? Number(match[1]) : null;
}

/** Packs a one-byte-a-pixel mask into bits, as base64. */
export function encodeMask(mask: ArrayLike<number>): string {
  const bytes = new Uint8Array(Math.ceil(mask.length / 8));
  for (let at = 0; at < mask.length; at += 1) {
    if (mask[at]) {
      bytes[at >> 3] |= 0x80 >> (at & 7);
    }
  }
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Unpacks `encodeMask`'s base64 into `length` one-byte pixels. */
export function decodeMask(encoded: string, length: number): Uint8Array {
  const binary = atob(encoded);
  const mask = new Uint8Array(length);
  for (let at = 0; at < length; at += 1) {
    mask[at] = (binary.charCodeAt(at >> 3) >> (7 - (at & 7))) & 1;
  }
  return mask;
}

/** One glyph as the file holds it. */
export function toRecord(glyph: BakedGlyph): BakedRecord {
  return [glyph.width, glyph.height, glyph.left, glyph.top, glyph.inkLeft, glyph.advance, glyph.dx, glyph.dy, encodeMask(glyph.mask)];
}

/** A record read back into a glyph. */
export function fromRecord(record: BakedRecord): BakedGlyph {
  const [width, height, left, top, inkLeft, advance, dx, dy, bits] = record;
  return { width, height, left, top, inkLeft, advance, dx, dy, mask: decodeMask(bits, width * height) };
}

/** An arrow drawn to fit the file's capital H at this size, or undefined. */
function drawnFor(file: BakedFile, size: number, char: string, pass: BakedPass, lineWidth: number): BakedGlyph | undefined {
  const capital = file.glyphs[bakedKey(size, 'fill', 0)]?.H;
  if (!DRAWN_ARROWS.includes(char) || !capital) {
    return undefined;
  }
  const [width, height, , top, , advance] = capital;
  return drawnArrow(char, { capHeight: height, capTop: top, gap: advance - width }, pass, lineWidth);
}

/** The shipped file. Typed by hand: inferred from the JSON, its type is every glyph in it. */
const SHIPPED = BAKED as unknown as BakedFile;

const decoded = new Map<string, BakedGlyph | null>();

/**
 * The shipped glyph for this canvas `font`, character, pass and outline width,
 * or undefined where the file has none and the glyph must be cut at run time.
 * The four arrows are never in the file, because no face of ours draws them,
 * and are drawn to the size's own capital H instead (`drawnArrows.ts`).
 */
export function bakedGlyph(
  font: string,
  char: string,
  pass: BakedPass,
  lineWidth: number,
  file: BakedFile = SHIPPED,
): BakedGlyph | undefined {
  const size = gameFontSize(font, file.font);
  if (size === null) {
    return undefined;
  }
  const key = `${bakedKey(size, pass, lineWidth)}|${char}`;
  if (file === SHIPPED && decoded.has(key)) {
    return decoded.get(key) ?? undefined;
  }
  const record = file.glyphs[bakedKey(size, pass, lineWidth)]?.[char];
  const glyph = record ? fromRecord(record) : (drawnFor(file, size, char, pass, lineWidth) ?? null);
  if (file === SHIPPED) {
    decoded.set(key, glyph);
  }
  return glyph ?? undefined;
}
