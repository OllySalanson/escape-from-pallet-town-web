/**
 * Makes every line of canvas text as hard-edged as the tiles it is drawn over.
 *
 * Phaser paints a `Text` object by handing the whole line to the browser's
 * `fillText`, and the browser rasterises it the way it rasterises a web page:
 * antialiased, and with each glyph placed at a fractional position along the
 * line. Orange Kid is a pixel *style* outline font rather than a bitmap - its
 * stems are 74 to 81 units of a 1000-unit em, on no regular grid - so there is
 * no size at which those outlines land on whole pixels. Every letter therefore
 * arrived as a grey-edged smear, and the stage scaler then enlarged that smear
 * three times with nearest-neighbour sampling, faithfully. Tiles and sprites
 * are one-bit art and come through that zoom with hard edges; the writing beside
 * them read as slightly out of focus.
 *
 * Thresholding the finished line does not fix it: a stem that straddles two
 * pixel columns comes out two pixels wide in one word and one in the next, so
 * the same letter is drawn differently each time it appears. The unit that has
 * to be made whole is the glyph. Each one is rasterised alone in one fixed ink,
 * at whichever sub-pixel nudge leaves it least grey, cut to one-bit coverage by
 * `inkMask`, coloured, and cached; a line is then set by stamping those bitmaps
 * ink-tight with one whole-pixel gap. That is a bitmap font, built at run time
 * from the face the game already ships - so a letter is the same shape in every
 * colour and everywhere it appears, and no scene has to know any of this
 * happened. What a scene does have to know is in `screenType.ts`: below 12px
 * the face does not survive being made one-bit, so nothing is set smaller.
 *
 * The arithmetic is kept apart from the canvas so it is testable without one.
 *
 * The cut is made from the coverage this browser's own text rasteriser hands
 * over, and that differs from one system to the next - so the game ships the
 * cut the desktop makes (`bakedGlyphs.ts`) and a browser cuts a glyph itself
 * only where the shipped file has none.
 */

import { bakedGlyph, type BakedGlyph, type BakedPass } from './bakedGlyphs';

/** A stem of the game's face, as a fraction of the em: 78 units of 1000. */
const ORANGE_KID_STEM_EM = 0.078;

/**
 * Coverage, of 255, a pixel needs to count as ink: a shade under half a stem.
 *
 * A letter has more than one stem and they are not a whole number of pixels
 * apart, so when the first is landed on a column the second lies across two.
 * The larger share of a stem is always at least half of it and the smaller at
 * most half, so a bar of half a stem inks exactly one column of every stem
 * wherever it falls - never none, which is how the bowl of a `P` went missing at
 * 12px and the plate read `HF:`, and never both, which is bold. The shade under
 * is for the antialiasing, which rounds down. Above a one-pixel stem the bar
 * stops at half a pixel: there the stem fills its column outright.
 */
export function inkThreshold(fontSizePx: number): number {
  const stemWidthPx = fontSizePx * ORANGE_KID_STEM_EM;
  return Math.round(Math.min(0.5, stemWidthPx * 0.62) * 255);
}

/**
 * How far to nudge a glyph so its leftmost ink starts on a pixel column rather
 * than part-way through one. A stem snapped this way covers one column almost
 * completely instead of two by halves.
 */
export function snapOffset(inkLeft: number): number {
  return Math.round(inkLeft) - inkLeft;
}

/**
 * The side bearings of the game's face, as a fraction of the em: a letter
 * advances 80 units further than its ink is wide, 40 either side.
 *
 * It said 125, which rounded to two clear columns at 12px and 14px where a menu
 * screen, set by the browser from the face itself, has one: the same words came
 * out a quarter longer in a fight, on a map and in a film than on every menu,
 * and read as a second typeface (Olly, 22 Dec 2026: writing that "reads
 * differently"; `docs/screens/one-lettering/`).
 */
const ORANGE_KID_BEARINGS_EM = 0.08;

/**
 * How far a pixel is from being either ink or paper. A glyph whose stems sit on
 * pixel columns is nearly all one or the other; one that straddles them is grey
 * down both sides of every stem, and thresholds to a stroke two pixels wide.
 */
export function greyness(coverage: number): number {
  return Math.min(coverage, 255 - coverage);
}

/**
 * The nudges tried for each glyph, first the one that lands its leftmost ink on
 * a column. That is right for a letter whose left edge *is* a stem, and wrong
 * for one that leads with something thinner - the flag of a `1` - which left the
 * stem behind it across two columns and drew HP `17/17` in bold. So each glyph
 * is tried at quarter-pixel steps and keeps whichever leaves the least grey.
 */
const SNAP_CANDIDATES = [0, 0.25, -0.25, 0.5] as const;

/**
 * Clear columns between one letter's ink and the next: what the face's own side
 * bearings come to at this size, and never less than a pixel.
 */
export function letterGap(fontSizePx: number): number {
  return Math.max(1, Math.round(fontSizePx * ORANGE_KID_BEARINGS_EM));
}

/**
 * The whole-pixel advance of a glyph.
 *
 * A glyph with ink is set tight: its own inked columns, then the gap. Rounding
 * the outline's advance instead left every pair of letters zero, one or two
 * pixels apart depending on where the fractions fell - `RIVAL` closed up into a
 * single shape at 11px while `dependable` came out as `dependa ble` - and at
 * these sizes a one-pixel difference is the whole of the letter spacing. A glyph
 * with no ink is a space, and keeps the width the face gives it.
 */
export function pixelAdvance(measuredWidth: number, inkWidth: number | null, gap: number): number {
  return inkWidth === null ? Math.max(1, Math.round(measuredWidth)) : inkWidth + gap;
}

/**
 * Which pixels of an antialiased glyph are ink.
 *
 * A pixel over the bar is ink. That alone loses every stroke that falls evenly
 * across two rows or two columns: each half is under the bar, so the crossbar
 * that closes a `P` or a `B` simply was not there, and no nudge of the whole
 * glyph fixes it because a letter's bars are not a whole number of pixels apart.
 * So a pixel with a fair share of coverage is also ink when it is the crest of
 * a stroke - heavier than the pixel on one side of it and no lighter than the
 * other - and the stroke carries on beside it. A stroke split in two therefore
 * comes out one pixel wide on its heavier side, never zero and never two. A
 * crest in both directions at once, touching no ink, is a dot, and is kept too.
 */
export function inkMask(
  coverage: Uint8Array,
  width: number,
  height: number,
  threshold: number,
  /** Only a glyph that has a dot may keep one: on any other, a lone crest is a blot on a diagonal. */
  dotted = false,
): Uint8Array {
  const faint = threshold / 2;
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= width || y >= height ? 0 : coverage[y * width + x];
  const mask = new Uint8Array(coverage.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const here = at(x, y);
      if (here >= threshold) {
        mask[y * width + x] = 1;
        continue;
      }
      if (here < faint) {
        continue;
      }
      // A crest must stand over paper on both sides, or it is only the soft
      // edge of a stroke that is already ink.
      const crest = (before: number, after: number): boolean =>
        before < threshold && after < threshold && here > before && here >= after;
      const runsAlong = (one: number, other: number): boolean => one >= faint && other >= faint;
      // The last pixel of a stroke runs along on one side only. Asking for both
      // lost the end of every short split stroke, and the shortest is the one
      // that tells an `S` from a `3`: at 12px its upper-left stroke is under two
      // pixels tall and lies across two columns, so its second row went and the
      // battle banner read `YOUR3`. Running on into ink is not enough by itself:
      // the soft edge of a wide stroke - every outline - and the lighter half of
      // a split stem do that too. So the end is kept only where the stroke is
      // one pixel thick and split the same way all along: this pixel and its
      // partner across the split both hold a real share of it with paper either
      // side of the pair, and so do the two it runs on into, one of them ink.
      const endsInto = (along: -1 | 1, dx: number, dy: number, partner: -1 | 1): boolean => {
        const [ox, oy] = dx === 0 ? [partner, 0] : [0, partner];
        const splitPair = (px: number, py: number): boolean =>
          at(px + ox, py + oy) >= faint && at(px - ox, py - oy) < faint && at(px + 2 * ox, py + 2 * oy) < faint;
        const [nx, ny] = [x + dx * along, y + dy * along];
        return splitPair(x, y) && at(nx, ny) >= threshold && splitPair(nx, ny);
      };
      // The other half of a split is the heavier neighbour across the stroke:
      // beside a stem, above or below a bar.
      const sideways: -1 | 1 = at(x - 1, y) >= at(x + 1, y) ? -1 : 1;
      const upDown: -1 | 1 = at(x, y - 1) >= at(x, y + 1) ? -1 : 1;
      const bar =
        crest(at(x, y - 1), at(x, y + 1)) &&
        (runsAlong(at(x - 1, y), at(x + 1, y)) || endsInto(-1, 1, 0, upDown) || endsInto(1, 1, 0, upDown));
      const stem =
        crest(at(x - 1, y), at(x + 1, y)) &&
        (runsAlong(at(x, y - 1), at(x, y + 1)) || endsInto(-1, 0, 1, sideways) || endsInto(1, 0, 1, sideways));
      // The dot of an `i` is a stroke in neither direction: a crest both ways,
      // touching no ink. Without it `field kit is` read `fleld klt ls`.
      const alone = dotted && [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => at(x + dx, y + dy) < threshold));
      const dot = dotted && alone && crest(at(x, y - 1), at(x, y + 1)) && crest(at(x - 1, y), at(x + 1, y));
      mask[y * width + x] = bar || stem || dot ? 1 : 0;
    }
  }
  return mask;
}

/**
 * The most separate pieces of ink stacked in any one column: two for an `i` or
 * an `!` that still has its dot, one for the same glyph once the dot has fused.
 */
export function stackedParts(mask: Uint8Array, width: number, height: number): number {
  let most = 0;
  for (let x = 0; x < width; x += 1) {
    let runs = 0;
    for (let y = 0; y < height; y += 1) {
      if (mask[y * width + x] && (y === 0 || !mask[(y - 1) * width + x])) {
        runs += 1;
      }
    }
    most = Math.max(most, runs);
  }
  return most;
}

/**
 * How many separate pieces of ink a glyph is: two for an `i`, three for an `ä`
 * whose two dots are still apart, two once they have run into one bar. Pieces
 * touching at a corner are one, as they are to the eye.
 */
export function inkPieces(mask: Uint8Array, width: number, height: number): number {
  const seen = new Uint8Array(mask.length);
  let pieces = 0;
  const stack: number[] = [];
  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || seen[start]) {
      continue;
    }
    pieces += 1;
    seen[start] = 1;
    stack.push(start);
    while (stack.length > 0) {
      const at = stack.pop() as number;
      const x = at % width;
      const y = (at - x) / width;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          const next = ny * width + nx;
          if (nx >= 0 && ny >= 0 && nx < width && ny < height && mask[next] && !seen[next]) {
            seen[next] = 1;
            stack.push(next);
          }
        }
      }
    }
  }
  return pieces;
}

/**
 * Whether a glyph carries a mark over or under its letter - an accent, a
 * diaeresis, a cedilla - as the accented letters a player's map may use do
 * (`world/mapText.ts`). Its marks are the smallest things in the face, set
 * a pixel or less from the letter and from each other, so the setting that
 * keeps them apart is searched for as a dot's is.
 */
export function isMarked(char: string): boolean {
  return /[\u0300-\u036f]/.test(char.normalize('NFD'));
}

/**
 * Text as the game draws it: every apostrophe the one straight mark. Orange Kid
 * draws a curly ’ as a slanted tick and a straight ' as an upright one, and the
 * game's words use both - most dialogue the straight one, the vale's place
 * names and many keepers the curly - so one box could hold both: "The wild
 * MEOWTH is guarding MEOWTH’S HOARD. It won't let you near!", and Oak's hall
 * lines changed mark from one box to the next (the first-missions hunt, 6 Dec
 * 2026). Settled here, where every canvas `Text` is drawn and measured, rather
 * than in a hundred and forty strings, so a line written either way draws the same.
 */
export function withPlainApostrophes(text: string): string {
  return text.includes('\u2019') ? text.replaceAll('\u2019', "'") : text;
}

/** The size a canvas `font` shorthand asks for, or null when it names none in px. */
export function fontSizeOf(font: string): number | null {
  const match = /(\d+(?:\.\d+)?)px/.exec(font);
  return match ? Number(match[1]) : null;
}

type Pass = BakedPass;

interface GlyphMetrics {
  /** Sub-pixel nudge that lands the ink on a column. */
  readonly dx: number;
  /** Vertical nudge: the face's own for this size, except for a dotted glyph. */
  readonly dy: number;
  /** The first inked column, relative to the glyph's origin: the pen is set against it. */
  readonly inkLeft: number;
  readonly advance: number;
}

interface GlyphBitmap {
  readonly canvas: HTMLCanvasElement;
  /** Where the bitmap's top-left sits relative to the pen on the baseline. */
  readonly left: number;
  readonly top: number;
}

/** What every glyph's shape is cut from, before it is coloured. */
const MASK_INK = '#000000';

/** Room around a glyph's reported ink box: outlines overshoot it by a fraction. */
const BITMAP_MARGIN = 2;

const metricsCache = new Map<string, GlyphMetrics>();
const bitmapCache = new Map<string, GlyphBitmap | null>();

const PATCHED = Symbol('pixelText');

interface PatchableContext extends CanvasRenderingContext2D {
  [PATCHED]?: true;
}

/**
 * A glyph is only worth caching once its face has loaded: canvas text falls
 * back silently, and a cached fallback glyph would outlive the real one.
 *
 * `document.fonts.check()` cannot be the whole of that question. It answers
 * true for a face that has not *started* loading, because nothing is pending -
 * so the loading screen's text cached the browser monospace's measurements
 * under Orange Kid's name, and every later line was spaced by one face and
 * drawn in the other: `TE` touching, `E` a pixel to the left of its own box.
 * Whatever was learned before a face arrived is therefore forgotten when it does.
 */
function isFontReady(font: string): boolean {
  try {
    return typeof document === 'undefined' || !document.fonts?.check || document.fonts.check(font);
  } catch {
    return true;
  }
}

let watchingFontLoads = false;

function forgetGlyphsWhenFontsLoad(): void {
  if (watchingFontLoads || typeof document === 'undefined' || !document.fonts?.addEventListener) {
    return;
  }
  watchingFontLoads = true;
  document.fonts.addEventListener('loadingdone', () => {
    metricsCache.clear();
    baselineCache.clear();
    bitmapCache.clear();
  });
}

let measuringContext: CanvasRenderingContext2D | null = null;

/**
 * Measures one glyph with the browser's own `measureText`. It cannot go through
 * the context being drawn on: that one's `measureText` is the replacement below,
 * which is built out of these measurements.
 */
function measureGlyph(font: string, char: string): TextMetrics {
  measuringContext ??= document.createElement('canvas').getContext('2d');
  if (!measuringContext) {
    throw new Error('A 2D canvas context is required to measure text.');
  }
  measuringContext.font = font;
  return measuringContext.measureText(char);
}

function rasterise(
  context: CanvasRenderingContext2D,
  char: string,
  pass: Pass,
  dx: number,
  dy: number,
  threshold: number,
): {
  bitmap: GlyphBitmap | null;
  ink: { left: number; width: number } | null;
  grey: number;
  parts: number;
  pieces: number;
} {
  const measured = measureGlyph(context.font, char);
  const reach = BITMAP_MARGIN + (pass === 'stroke' ? Math.ceil(context.lineWidth) : 0);
  const left = Math.ceil(Math.max(0, measured.actualBoundingBoxLeft)) + reach;
  const right = Math.ceil(Math.max(0, measured.actualBoundingBoxRight)) + reach;
  const ascent = Math.ceil(Math.max(0, measured.actualBoundingBoxAscent)) + reach;
  const descent = Math.ceil(Math.max(0, measured.actualBoundingBoxDescent)) + reach;
  const width = left + right;
  const height = ascent + descent;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const glyph = canvas.getContext('2d', { willReadFrequently: true });
  if (!glyph) {
    return { bitmap: null, ink: null, grey: 0, parts: 0, pieces: 0 };
  }
  glyph.font = context.font;
  glyph.textBaseline = 'alphabetic';
  // The shape is always cut from the same ink, whatever colour it will be
  // painted: the browser adjusts a glyph's antialiasing for contrast, so white
  // text covers more of each edge pixel than black does, and the same letter
  // thresholded a pixel wider in a light line than the dark one it was measured
  // in - `E` drawn a column left of its own box, `TE` touching.
  glyph.fillStyle = MASK_INK;
  glyph.strokeStyle = MASK_INK;
  if (pass === 'stroke') {
    glyph.lineWidth = context.lineWidth;
    glyph.lineJoin = context.lineJoin;
    glyph.lineCap = context.lineCap;
    glyph.miterLimit = context.miterLimit;
    glyph.strokeText(char, left + dx, ascent + dy);
  } else {
    glyph.fillText(char, left + dx, ascent + dy);
  }

  const image = glyph.getImageData(0, 0, width, height);
  const pixels = image.data;
  const coverage = new Uint8Array(width * height);
  let grey = 0;
  for (let at = 0; at < coverage.length; at += 1) {
    coverage[at] = pixels[at * 4 + 3];
    grey += greyness(coverage[at]);
  }
  const mask = inkMask(coverage, width, height, threshold, DOTTED.includes(char) || isMarked(char));
  let firstInkColumn = width;
  let lastInkColumn = -1;
  for (let at = 0; at < mask.length; at += 1) {
    pixels[at * 4 + 3] = mask[at] ? 255 : 0;
    if (mask[at]) {
      firstInkColumn = Math.min(firstInkColumn, at % width);
      lastInkColumn = Math.max(lastInkColumn, at % width);
    }
  }
  if (lastInkColumn < 0) {
    return { bitmap: null, ink: null, grey, parts: 0, pieces: 0 };
  }
  glyph.putImageData(image, 0, 0);
  // Coloured afterwards, inside the mask, so a colour can never change a shape.
  glyph.globalCompositeOperation = 'source-in';
  glyph.fillStyle = pass === 'stroke' ? context.strokeStyle : context.fillStyle;
  glyph.fillRect(0, 0, width, height);
  return {
    bitmap: { canvas, left, top: ascent },
    ink: { left: firstInkColumn - left, width: lastInkColumn - firstInkColumn + 1 },
    grey,
    parts: stackedParts(mask, width, height),
    pieces: inkPieces(mask, width, height),
  };
}

const truePiecesCache = new Map<string, number>();

/**
 * How many pieces a glyph truly is: drawn four times the size, where nothing
 * runs into anything, and cut at half coverage. What a marked glyph's setting
 * is held to - neither a diaeresis run into a bar nor a letter's own stroke
 * broken in two.
 */
function truePieces(font: string, char: string): number {
  const key = `${font}|${char}`;
  const cached = truePiecesCache.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const big = font.replace(/(\d+(?:\.\d+)?)px/, (_whole, size: string) => `${Number(size) * 4}px`);
  const measured = measureGlyph(big, char);
  const margin = 4;
  const left = Math.ceil(Math.max(0, measured.actualBoundingBoxLeft)) + margin;
  const ascent = Math.ceil(Math.max(0, measured.actualBoundingBoxAscent)) + margin;
  const width = left + Math.ceil(Math.max(0, measured.actualBoundingBoxRight)) + margin;
  const height = ascent + Math.ceil(Math.max(0, measured.actualBoundingBoxDescent)) + margin;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const glyph = canvas.getContext('2d', { willReadFrequently: true });
  if (!glyph) {
    return 1;
  }
  glyph.font = big;
  glyph.textBaseline = 'alphabetic';
  glyph.fillStyle = MASK_INK;
  glyph.fillText(char, left, ascent);
  const pixels = glyph.getImageData(0, 0, width, height).data;
  const mask = new Uint8Array(width * height);
  for (let at = 0; at < mask.length; at += 1) {
    mask[at] = pixels[at * 4 + 3] >= 128 ? 1 : 0;
  }
  const pieces = inkPieces(mask, width, height);
  if (isFontReady(font)) {
    truePiecesCache.set(key, pieces);
  }
  return pieces;
}

/** Glyphs made of a stroke and a detached dot. */
const DOTTED = 'ij!?;:';

/** Letters whose crossbars, between them, sit at every height the face draws one. */
const BASELINE_PROBE = 'EHPBRSAeas025';

const baselineCache = new Map<string, number>();

/**
 * How far the whole face is nudged vertically at this size.
 *
 * Crossbars have the problem stems have, turned on its side: at 12px the bar
 * that closes the bowl of a `P` lay across two rows, reached half coverage in
 * neither, and the plate read `HF:`. But a letter may not be moved up or down by
 * itself, or the line stops sharing a baseline. So the nudge is chosen once per
 * size, for the whole face, as the one that leaves a probe of letters least grey.
 */
function baselineNudge(context: CanvasRenderingContext2D, threshold: number): number {
  const key = context.font;
  const cached = baselineCache.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const greyAt = (dy: number): number =>
    [...BASELINE_PROBE].reduce((total, char) => total + rasterise(context, char, 'fill', 0, dy, threshold).grey, 0);
  const nudge = SNAP_CANDIDATES.map((dy) => ({ dy, grey: greyAt(dy) })).reduce((best, next) =>
    next.grey < best.grey ? next : best,
  ).dy;
  if (isFontReady(context.font)) {
    baselineCache.set(key, nudge);
  }
  return nudge;
}

/**
 * How a glyph is set: the shipped cut where `bakedGlyphs.ts` has one, so every
 * browser sets a line alike, else the cut made here.
 */
function metricsFor(context: CanvasRenderingContext2D, char: string, threshold: number): GlyphMetrics {
  return bakedGlyph(context.font, char, 'fill', 0) ?? cutMetrics(context, char, threshold);
}

/** How a glyph is set when this browser cuts it itself. */
function cutMetrics(context: CanvasRenderingContext2D, char: string, threshold: number): GlyphMetrics {
  const key = `${context.font}|${char}`;
  const cached = metricsCache.get(key);
  if (cached) {
    return cached;
  }
  const measured = measureGlyph(context.font, char);
  // The setting is decided by the filled glyph whichever pass is being drawn,
  // so an outline always sits exactly under the letter it outlines.
  const snapped = snapOffset(-measured.actualBoundingBoxLeft);
  // A dotted glyph may leave the face's shared nudge to keep its dot. The gap
  // under a dot is the thinnest thing in the face, and at 17px the `!` lost it
  // - `appeared!` read `appearedl` - while nothing about a lone stem and a dot
  // shows a half-pixel of drift against the baseline its neighbours share.
  const shared = baselineNudge(context, threshold);
  const dotted = DOTTED.includes(char);
  // An accented letter is searched for a setting too, across rather than up
  // and down - its body sits on the line beside its neighbours', and a whole
  // letter a pixel off the baseline shows where a lone dot's stem does not: at
  // 12px the two dots of a diaeresis are a pixel apart, and on the shared
  // setting `ö` ran them into one bar and read `ō`.
  const marked = !dotted && isMarked(char);
  const nudges = dotted ? [shared, shared - 0.5, shared + 0.5, shared - 0.25, shared + 0.25] : [shared];
  const settings = nudges.flatMap((vertical) =>
    SNAP_CANDIDATES.map((nudge) => {
      const candidate = snapped + nudge;
      return { dx: candidate, dy: vertical, ...rasterise(context, char, 'fill', candidate, vertical, threshold) };
    }),
  );
  const chosen = settings.reduce((best, next) =>
    // Pieces only count for a glyph that is meant to have them: on a `v` or an
    // `N` the setting with the most pieces is the one with a broken diagonal.
    (dotted && next.parts > best.parts) || ((!dotted || next.parts === best.parts) && next.grey < best.grey)
      ? next
      : best,
  );
  // A marked letter leaves that setting only where it ran a mark into the
  // letter or into another mark - fewer pieces than the letter truly has - and
  // then for the setting nearest the true count, so a mark kept apart never
  // costs a letter a stroke that was whole.
  const target = marked ? truePieces(context.font, char) : 0;
  const { dx, dy, ink } =
    marked && chosen.pieces < target
      ? settings.reduce((best, next) => {
          const off = Math.abs(next.pieces - target) - Math.abs(best.pieces - target);
          return off < 0 || (off === 0 && next.grey < best.grey) ? next : best;
        }, chosen)
      : chosen;
  const metrics = {
    dx,
    dy,
    inkLeft: ink?.left ?? 0,
    advance: pixelAdvance(measured.width, ink?.width ?? null, letterGap(fontSizeOf(context.font) ?? 0)),
  };
  if (isFontReady(context.font)) {
    metricsCache.set(key, metrics);
  }
  return metrics;
}

function bitmapFor(
  context: CanvasRenderingContext2D,
  char: string,
  pass: Pass,
  metrics: GlyphMetrics,
  threshold: number,
): GlyphBitmap | null {
  const paint = pass === 'fill' ? context.fillStyle : context.strokeStyle;
  if (typeof paint !== 'string') {
    // A gradient or a pattern has no value to cache by; the callers never send one here.
    return null;
  }
  const lineWidth = pass === 'stroke' ? context.lineWidth : 0;
  const key = `${context.font}|${char}|${pass}|${paint}|${lineWidth}`;
  if (bitmapCache.has(key)) {
    return bitmapCache.get(key) ?? null;
  }
  // The shipped outlines were cut with Phaser's round joins; any other is cut here.
  const baked = pass === 'fill' || context.lineJoin === 'round' ? bakedGlyph(context.font, char, pass, lineWidth) : undefined;
  if (baked) {
    const shipped = paintBaked(baked, paint);
    bitmapCache.set(key, shipped);
    return shipped;
  }
  const { bitmap } = rasterise(context, char, pass, metrics.dx, metrics.dy, threshold);
  if (isFontReady(context.font)) {
    bitmapCache.set(key, bitmap);
  }
  return bitmap;
}

/** A shipped glyph's mask in one colour, or null for a glyph with no ink. */
function paintBaked(glyph: BakedGlyph, paint: string): GlyphBitmap | null {
  if (glyph.width === 0 || glyph.height === 0) {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = glyph.width;
  canvas.height = glyph.height;
  const context = canvas.getContext('2d');
  if (!context) {
    return null;
  }
  const image = context.createImageData(glyph.width, glyph.height);
  for (let at = 0; at < glyph.mask.length; at += 1) {
    image.data[at * 4 + 3] = glyph.mask[at] ? 255 : 0;
  }
  context.putImageData(image, 0, 0);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = paint;
  context.fillRect(0, 0, glyph.width, glyph.height);
  return { canvas, left: glyph.left, top: glyph.top };
}

/**
 * The glyphs a size breaks, by size, which are cut from the outline one pixel
 * size up instead.
 *
 * At 12px the face's diagonals fall across the pixel columns so that each row's
 * heavier side lands on a different column, and the cut keeps a stray pixel and
 * a hook where a stroke was: the `M` of HOME and `+ LAMP OIL` lost its V, the
 * `W` and `w` grew a bar across one leg, `m`'s arches came out one and two
 * pixels wide and read `rn`, the double quote filled in to a blob and `&`
 * thickened - in every chip, caption, speech bubble and stamp, since 12px is
 * the size they are all set at (the first session's look, 9 Dec 2026). At 13px
 * the capitals are the same 8 pixels tall and these come through whole, and
 * every other letter but `C` and `P` (a column narrower at 12px, and whole) is
 * cut the same pixel for pixel at both sizes - so these six are cut at 13px and
 * set on 12px's own line, at 12px's letter gap.
 */
export const CUT_A_SIZE_UP: Readonly<Record<number, string>> = { 12: 'MWmw"&' };

/**
 * One glyph cut by this browser, never the shipped one, cropped to its ink:
 * what `tools/pixelText/bakeGlyphs.mjs` writes into the shipped file. The
 * outline is cut as Phaser strokes it, with round joins. A glyph its size
 * breaks is cut one size up and seated as its own size's (`CUT_A_SIZE_UP`).
 */
export function cutGlyphOnThisHost(font: string, char: string, pass: Pass, lineWidth: number): BakedGlyph {
  const size = fontSizeOf(font);
  if (size === null || !CUT_A_SIZE_UP[size]?.includes(char)) {
    return cutAsIs(font, char, pass, lineWidth);
  }
  const up = font.replace(`${size}px`, `${size + 1}px`);
  const own = cutAsIs(font, char, 'fill', 0);
  const upFill = cutAsIs(up, char, 'fill', 0);
  const glyph = pass === 'fill' ? upFill : cutAsIs(up, char, pass, lineWidth);
  // Its top where this size's own cut put it, so the line keeps one cap height;
  // the outline moves with its letter.
  return { ...glyph, top: glyph.top + own.top - upFill.top, advance: upFill.advance - letterGap(size + 1) + letterGap(size) };
}

/** One glyph cut at exactly the size `font` names. */
function cutAsIs(font: string, char: string, pass: Pass, lineWidth: number): BakedGlyph {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) {
    throw new Error('A 2D canvas context is required to cut a glyph.');
  }
  context.font = font;
  context.textBaseline = 'alphabetic';
  context.fillStyle = MASK_INK;
  context.strokeStyle = MASK_INK;
  context.lineWidth = lineWidth;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const threshold = inkThreshold(fontSizeOf(font) ?? 0);
  const metrics = cutMetrics(context, char, threshold);
  const { bitmap } = rasterise(context, char, pass, metrics.dx, metrics.dy, threshold);
  const setting = { inkLeft: metrics.inkLeft, advance: metrics.advance, dx: metrics.dx, dy: metrics.dy };
  if (!bitmap) {
    return { width: 0, height: 0, left: 0, top: 0, ...setting, mask: new Uint8Array(0) };
  }
  const { width, height } = bitmap.canvas;
  const alpha = bitmap.canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  let [top, bottom, left, right] = [height, -1, width, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (alpha[(y * width + x) * 4 + 3]) {
        [top, bottom, left, right] = [Math.min(top, y), Math.max(bottom, y), Math.min(left, x), Math.max(right, x)];
      }
    }
  }
  const cropped = { width: right - left + 1, height: bottom - top + 1 };
  const mask = new Uint8Array(cropped.width * cropped.height);
  for (let y = 0; y < cropped.height; y += 1) {
    for (let x = 0; x < cropped.width; x += 1) {
      mask[y * cropped.width + x] = alpha[((y + top) * width + x + left) * 4 + 3] ? 1 : 0;
    }
  }
  return { ...cropped, left: bitmap.left - left, top: bitmap.top - top, ...setting, mask };
}

/**
 * Replaces a text canvas's own `fillText`, `strokeText` and `measureText` with
 * the glyph-stamping versions. Measuring has to change with drawing, or Phaser
 * sizes the canvas and wraps the words for a line it is no longer setting.
 */
export function hardenContext(context: CanvasRenderingContext2D): void {
  const target = context as PatchableContext;
  if (target[PATCHED]) {
    return;
  }
  target[PATCHED] = true;

  const nativeFill = context.fillText.bind(context);
  const nativeStroke = context.strokeText.bind(context);
  const nativeMeasure = context.measureText.bind(context);

  const thresholdNow = (): number | null => {
    const size = fontSizeOf(context.font);
    // A gradient or pattern fill cannot be cached by value; leave it to the browser.
    return size === null || typeof context.fillStyle !== 'string' ? null : inkThreshold(size);
  };

  const stamp = (pass: Pass, text: string, x: number, y: number, threshold: number): void => {
    const smoothing = context.imageSmoothingEnabled;
    context.imageSmoothingEnabled = false;
    let pen = Math.round(x);
    const baseline = Math.round(y);
    for (const char of text) {
      const metrics = metricsFor(context, char, threshold);
      const bitmap = bitmapFor(context, char, pass, metrics, threshold);
      if (bitmap) {
        context.drawImage(bitmap.canvas, pen - metrics.inkLeft - bitmap.left, baseline - bitmap.top);
      }
      pen += metrics.advance;
    }
    context.imageSmoothingEnabled = smoothing;
  };

  context.fillText = (said: string, x: number, y: number, maxWidth?: number): void => {
    const text = withPlainApostrophes(said);
    const threshold = thresholdNow();
    if (threshold === null || maxWidth !== undefined) {
      nativeFill(text, x, y, maxWidth);
      return;
    }
    stamp('fill', text, x, y, threshold);
  };

  context.strokeText = (said: string, x: number, y: number, maxWidth?: number): void => {
    const text = withPlainApostrophes(said);
    const threshold = thresholdNow();
    if (threshold === null || maxWidth !== undefined || typeof context.strokeStyle !== 'string') {
      nativeStroke(text, x, y, maxWidth);
      return;
    }
    stamp('stroke', text, x, y, threshold);
  };

  context.measureText = (said: string): TextMetrics => {
    const text = withPlainApostrophes(said);
    const native = nativeMeasure(text);
    const threshold = thresholdNow();
    if (threshold === null) {
      return native;
    }
    let width = 0;
    for (const char of text) {
      width += metricsFor(context, char, threshold).advance;
    }
    return {
      width,
      actualBoundingBoxAscent: native.actualBoundingBoxAscent,
      actualBoundingBoxDescent: native.actualBoundingBoxDescent,
      actualBoundingBoxLeft: native.actualBoundingBoxLeft,
      actualBoundingBoxRight: native.actualBoundingBoxRight,
      fontBoundingBoxAscent: native.fontBoundingBoxAscent,
      fontBoundingBoxDescent: native.fontBoundingBoxDescent,
      alphabeticBaseline: native.alphabeticBaseline,
      emHeightAscent: native.emHeightAscent,
      emHeightDescent: native.emHeightDescent,
      hangingBaseline: native.hangingBaseline,
      ideographicBaseline: native.ideographicBaseline,
    };
  };
}

interface TextLike {
  context: CanvasRenderingContext2D;
}

interface TextClassLike {
  prototype: { updateText(this: TextLike): unknown; [PATCHED]?: true };
}

/**
 * Installs the hard-edged renderer on every Phaser `Text`, present and future.
 * `updateText` is the one place a Text object paints, and its constructor
 * paints through it, so hardening the context there catches the first frame.
 */
export function installPixelText(TextClass: TextClassLike): void {
  // A hot reload runs the entry module again against the same Phaser class.
  if (TextClass.prototype[PATCHED]) {
    return;
  }
  TextClass.prototype[PATCHED] = true;
  forgetGlyphsWhenFontsLoad();
  // Taken off the prototype on purpose: it is only ever called back on a Text, below.
  // eslint-disable-next-line @typescript-eslint/unbound-method
  const paint = TextClass.prototype.updateText;
  TextClass.prototype.updateText = function updateText(this: TextLike): unknown {
    hardenContext(this.context);
    return paint.call(this);
  };
}
