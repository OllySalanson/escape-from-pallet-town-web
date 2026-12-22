import type { BakedGlyph, BakedPass } from './bakedGlyphs';

/**
 * The four filled triangles the game writes - the dialogue's `▼`, the battle
 * cursor's `▶`, a page's `▲` and `▼`, a caption's way to press - drawn as
 * pixel art rather than cut from a font.
 *
 * Orange Kid has no arrows, so each was the browser's fallback face cut to the
 * pixel grid (`pixelText.ts`), and a triangle's diagonal falls across the
 * pixels no more evenly than a letter's: on the desktop the battle cursor came
 * out a lopsided `▶` seven pixels tall whose upper half grew by two a row and
 * lower half shrank by two from six, `▲` came out a column narrower than `▼`
 * and off-centre over its own base, and every other system's fallback face cut
 * them differently again (the AI-stank hunt, 9 Dec 2026). The shipped glyph
 * file ships only what the game's own faces draw (`bakeGlyphs.mjs`), so these
 * were never in it.
 *
 * Drawn here, each is FireRed's own arrow: a triangle stepped one pixel a row,
 * so its sides run at 45 degrees and its point is a single pixel - the size of
 * the capitals it sits among, centred on them, the same on every machine.
 */
export const DRAWN_ARROWS = '▲▼◀▶';

/** What an arrow is drawn to fit: the capital H of the size it is set at. */
export interface ArrowFit {
  /** The capitals' height, and how far their top stands above the baseline. */
  readonly capHeight: number;
  readonly capTop: number;
  /** Clear columns after a glyph's ink: the face's own gap at this size. */
  readonly gap: number;
}

/**
 * How far an arrow reaches from its middle row or column: three pixels among
 * the 12px capitals, eight pixels tall, so `▼` is seven wide and four tall, as
 * FireRed's is. A size up, it grows with the capitals.
 */
export function arrowReach(capHeight: number): number {
  return Math.max(1, Math.round((capHeight * 3) / 8));
}

/**
 * The arrow `char` drawn to `fit`, its body or its outline, or undefined for a
 * character that is not one of the four.
 */
export function drawnArrow(char: string, fit: ArrowFit, pass: BakedPass, lineWidth: number): BakedGlyph | undefined {
  const pointing = { '▲': 'up', '▼': 'down', '◀': 'left', '▶': 'right' }[char];
  if (pointing === undefined) {
    return undefined;
  }
  const reach = arrowReach(fit.capHeight);
  const long = reach * 2 + 1;
  const short = reach + 1;
  const across = pointing === 'up' || pointing === 'down';
  const width = across ? long : short;
  const height = across ? short : long;
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // How far in from the base this pixel is, and how far off the middle.
      const [depth, off] =
        pointing === 'down'
          ? [y, Math.abs(x - reach)]
          : pointing === 'up'
            ? [short - 1 - y, Math.abs(x - reach)]
            : pointing === 'right'
              ? [x, Math.abs(y - reach)]
              : [short - 1 - x, Math.abs(y - reach)];
      mask[y * width + x] = off <= reach - depth ? 1 : 0;
    }
  }
  // Centred on the capitals; an odd pixel over goes below, so the arrow sits on
  // the baseline rather than hanging from the capitals' top.
  const top = fit.capTop - Math.round((fit.capHeight - height) / 2);
  const fill: BakedGlyph = { width, height, left: 0, top, inkLeft: 0, advance: width + fit.gap, dx: 0, dy: 0, mask };
  return pass === 'fill' ? fill : outlined(fill, lineWidth);
}

/**
 * The outline round a drawn glyph, as Phaser strokes words with round joins:
 * every pixel whose middle is nearer than half the line's width to the glyph's
 * ink. Round a letter's outside it comes to what the browser's outlines do - at
 * 12px an outline of 3 grows the capital H by a pixel each way, an outline of 4
 * by two with its corners rounded off - and an arrow has no inside to differ on.
 */
export function outlined(glyph: BakedGlyph, lineWidth: number): BakedGlyph {
  const radius = lineWidth / 2;
  const grow = Math.ceil(radius);
  const width = glyph.width + grow * 2;
  const height = glyph.height + grow * 2;
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      // The middle of this pixel, in the glyph's own pixels.
      const [cx, cy] = [x - grow + 0.5, y - grow + 0.5];
      let near = false;
      for (let gy = 0; gy < glyph.height && !near; gy += 1) {
        for (let gx = 0; gx < glyph.width && !near; gx += 1) {
          if (glyph.mask[gy * glyph.width + gx]) {
            const dx = Math.max(gx - cx, 0, cx - (gx + 1));
            const dy = Math.max(gy - cy, 0, cy - (gy + 1));
            near = Math.hypot(dx, dy) < radius;
          }
        }
      }
      mask[y * width + x] = near ? 1 : 0;
    }
  }
  // Cropped to its ink, as a shipped outline is.
  let [top, bottom, left, right] = [height, -1, width, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x]) {
        [top, bottom, left, right] = [Math.min(top, y), Math.max(bottom, y), Math.min(left, x), Math.max(right, x)];
      }
    }
  }
  const cropped = { width: right - left + 1, height: bottom - top + 1 };
  const inked = new Uint8Array(cropped.width * cropped.height);
  for (let y = 0; y < cropped.height; y += 1) {
    for (let x = 0; x < cropped.width; x += 1) {
      inked[y * cropped.width + x] = mask[(y + top) * width + x + left];
    }
  }
  return { ...glyph, ...cropped, left: glyph.left + grow - left, top: glyph.top + grow - top, mask: inked };
}
