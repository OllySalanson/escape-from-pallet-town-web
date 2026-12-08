import { bakedGlyph } from './bakedGlyphs';
import { GAME_FONT } from './gameFont';
import { runsPath, type PixelRun } from './touchPadArt';

/**
 * A rubber stamp's impression, as pixels: HOME on a mission come home and DONE
 * on a job banked (`scenes/ExtractionScene.ts`).
 *
 * It was the word in a cream box with a red line round it, the same flat red
 * everywhere - a badge, not a stamp. A stamp is a rubber block inked and
 * pressed: its rule doubled, one thick and one thin, the ink full where the
 * hand pressed and thin where it pressed less, on a slip that lifts off what
 * it lies on. It stays square to the grid, as everything FireRed draws does:
 * turned a few degrees, a box of pixels either smears or breaks into steps.
 *
 * The letters are the game's own face (`bakedGlyphs.ts`, at 12px), so the word
 * is the one every other box sets. Everything here is a pure function of the
 * word: the same word is the same stamp on every machine, and is tested
 * without a canvas.
 */

/** A byte a pixel, row by row: 0 bare, else `PAPER`, `INK` or `THIN`. */
export interface InkBitmap {
  readonly width: number;
  readonly height: number;
  readonly ink: Uint8Array;
}

/** What a pixel is: the slip the stamp is inked on, ink, or ink that came out thin. */
export const PAPER = 1;
export const INK = 2;
export const THIN = 3;

/** The face the word is set in: the 12px of every box. */
const FONT = `12px ${GAME_FONT}`;
/** Paper between the letters and the inner rule. */
const PADDING_X = 2;
const PADDING_Y = 1;
/** The inner rule is one pixel, then a gap of one, then the outer rule of two. */
const INNER_RULE = 1;
const RULE_GAP = 1;
const OUTER_RULE = 2;
/** Paper showing round the outer rule. */
const MARGIN = 1;
function blank(width: number, height: number): InkBitmap {
  return { width, height, ink: new Uint8Array(width * height) };
}

/** The word in the game's 12px face, cropped to its ink. */
export function setWord(word: string): InkBitmap {
  const placed: { x: number; y: number; glyph: NonNullable<ReturnType<typeof bakedGlyph>> }[] = [];
  let pen = 0;
  for (const char of word) {
    const glyph = bakedGlyph(FONT, char, 'fill', 0);
    if (!glyph) {
      throw new Error(`inkStamp: the game's face has no 12px "${char}"`);
    }
    placed.push({ x: pen - glyph.inkLeft - glyph.left, y: -glyph.top, glyph });
    pen += glyph.advance;
  }
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const { x, y, glyph } of placed) {
    for (let gy = 0; gy < glyph.height; gy += 1) {
      for (let gx = 0; gx < glyph.width; gx += 1) {
        if (glyph.mask[gy * glyph.width + gx]) {
          left = Math.min(left, x + gx);
          right = Math.max(right, x + gx);
          top = Math.min(top, y + gy);
          bottom = Math.max(bottom, y + gy);
        }
      }
    }
  }
  if (!Number.isFinite(left)) {
    return blank(0, 0);
  }
  const out = blank(right - left + 1, bottom - top + 1);
  for (const { x, y, glyph } of placed) {
    for (let gy = 0; gy < glyph.height; gy += 1) {
      for (let gx = 0; gx < glyph.width; gx += 1) {
        if (glyph.mask[gy * glyph.width + gx]) {
          out.ink[(y + gy - top) * out.width + (x + gx - left)] = INK;
        }
      }
    }
  }
  return out;
}

/** The word inside a double rule, one thin and one thick a pixel apart, inked on a slip. */
export function framed(letters: InkBitmap): InkBitmap {
  const border = MARGIN + OUTER_RULE + RULE_GAP + INNER_RULE;
  const width = letters.width + 2 * (PADDING_X + border);
  const height = letters.height + 2 * (PADDING_Y + border);
  const out = blank(width, height);
  out.ink.fill(PAPER);
  const ring = (inset: number, thickness: number): void => {
    for (let y = inset; y < height - inset; y += 1) {
      for (let x = inset; x < width - inset; x += 1) {
        const fromEdge = Math.min(x - inset, y - inset, width - 1 - inset - x, height - 1 - inset - y);
        if (fromEdge < thickness) {
          out.ink[y * width + x] = INK;
        }
      }
    }
  };
  ring(MARGIN, OUTER_RULE);
  ring(MARGIN + OUTER_RULE + RULE_GAP, INNER_RULE);
  for (let y = 0; y < letters.height; y += 1) {
    for (let x = 0; x < letters.width; x += 1) {
      if (letters.ink[y * letters.width + x]) {
        out.ink[(y + PADDING_Y + border) * width + (x + PADDING_X + border)] = INK;
      }
    }
  }
  return out;
}

/** FireRed's ordered dither: a 4 x 4 Bayer square, each cell a sixteenth. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
/** The most of the ink that comes out thin, in the corner pressed least. */
const MOST_THIN = 0.75;

/**
 * The ink as a rubber stamp leaves it: full where the hand pressed, and
 * thinner towards the corner it pressed less (the top right), drawn in the
 * game's own ordered dither as every glow in it is - thin ink a sixteenth at
 * a time, never noise. Only the rule thins: the word stays whole, so it reads
 * at the size of a box's.
 */
export function worn(source: InkBitmap): InkBitmap {
  const out = blank(source.width, source.height);
  const rule = MARGIN + OUTER_RULE + RULE_GAP + INNER_RULE;
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      const at = y * source.width + x;
      out.ink[at] = source.ink[at];
      const fromEdge = Math.min(x, y, source.width - 1 - x, source.height - 1 - y);
      if (source.ink[at] !== INK || fromEdge >= rule) {
        continue;
      }
      // 0 at the bottom-left corner, 1 at the top-right.
      const along = (x / Math.max(1, source.width - 1) + (1 - y / Math.max(1, source.height - 1))) / 2;
      const thin = Math.min(1, Math.max(0, (along - 0.5) * 2)) * MOST_THIN;
      if (BAYER[(y % 4) * 4 + (x % 4)] < Math.round(thin * 16)) {
        out.ink[at] = THIN;
      }
    }
  }
  return out;
}

/** The whole impression of a word: set, framed and inked. */
export function stampImpression(word: string): InkBitmap {
  return worn(framed(setWord(word)));
}

/** The pixels `wanted` picks, as runs along each row, for an SVG path. */
export function runsWhere(bitmap: InkBitmap, wanted: (pixel: number) => boolean): PixelRun[] {
  const runs: PixelRun[] = [];
  for (let y = 0; y < bitmap.height; y += 1) {
    let start = -1;
    for (let x = 0; x <= bitmap.width; x += 1) {
      const on = x < bitmap.width && wanted(bitmap.ink[y * bitmap.width + x]);
      if (on && start < 0) {
        start = x;
      } else if (!on && start >= 0) {
        runs.push({ x: start, y, width: x - start });
        start = -1;
      }
    }
  }
  return runs;
}

const markupByWord = new Map<string, string>();

/**
 * The stamp as markup: the slip, the shadow it casts a pixel down and right,
 * and the ink, each one SVG path on a grid of game pixels
 * (`shape-rendering: crispEdges`), sized by CSS to a whole number of screen
 * pixels each - with the word itself beside it for anyone reading rather than
 * looking.
 */
export function inkStampMarkup(word: string): string {
  let markup = markupByWord.get(word);
  if (markup === undefined) {
    const stamp = stampImpression(word);
    const slip = runsWhere(stamp, (pixel) => pixel !== 0);
    const ink = runsWhere(stamp, (pixel) => pixel === INK);
    const thin = runsWhere(stamp, (pixel) => pixel === THIN);
    const width = stamp.width + 1;
    const height = stamp.height + 1;
    markup =
      `<svg class="ink-stamp-art" viewBox="0 0 ${width} ${height}" style="--stamp-w:${width};--stamp-h:${height}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">` +
      `<path class="ink-stamp-shadow" d="${runsPath(slip, 1, 1)}"/><path class="ink-stamp-paper" d="${runsPath(slip)}"/><path class="ink-stamp-ink" d="${runsPath(ink)}"/><path class="ink-stamp-thin" d="${runsPath(thin)}"/></svg>` +
      `<span class="visually-hidden">${word}</span>`;
    markupByWord.set(word, markup);
  }
  return markup;
}
