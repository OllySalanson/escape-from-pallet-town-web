import type { WirelessPaint } from './oakWirelessArt';

/**
 * Oak's red ribbon painted on a canvas, pixel by pixel: the same banner the
 * menus draw round a mission's name (`missionRibbon.ts`, `src/style.css`), for
 * Oak's wireless, whose top line is set in a canvas. The inks are the
 * stylesheet's; the tails are its tails at the wireless's size.
 */
export const RIBBON_INKS = {
  ink: 0x3a0c10,
  gold: 0xf0c048,
  body: 0xc8283c,
  light: 0xe8506a,
  shadow: 0x9c1c30,
  tail: 0x8c1c2c,
  tailLight: 0xb0283e,
  fold: 0x6c1020,
} as const;

/** How far a tail reaches past the body's outline, and how far its top sits below the body's. */
export const RIBBON_TAIL_REACH = 5;
const TAIL_DROP = 4;
/** The body's outline and gold, which take a pixel each on every side. */
export const RIBBON_EDGE = 2;
/** The name's colour on the ribbon, and its one-pixel shadow. */
export const RIBBON_NAME_INK = '#fff4d8';
export const RIBBON_NAME_SHADOW = '#3a0c10';

/**
 * Paints the ribbon with its body's outer edge at (x, y), `width` by `height`
 * pixels: the tails first, hanging below and behind either end, then the body
 * over them. Nothing is painted outside `x - RIBBON_TAIL_REACH` to
 * `x + width + RIBBON_TAIL_REACH`, nor below `y + height + 1`.
 */
export function paintMissionRibbon(paint: WirelessPaint, x: number, y: number, width: number, height: number): void {
  const tailHeight = height - TAIL_DROP + 1;
  const tailWidth = RIBBON_TAIL_REACH + 2;
  paintTail(paint, x - RIBBON_TAIL_REACH, y + TAIL_DROP, tailWidth, tailHeight, false);
  paintTail(paint, x + width - 2, y + TAIL_DROP, tailWidth, tailHeight, true);
  paint(x, y, RIBBON_INKS.ink, width, height);
  paint(x + 1, y + 1, RIBBON_INKS.gold, width - 2, height - 2);
  paint(x + 2, y + 2, RIBBON_INKS.body, width - 4, height - 4);
  paint(x + 2, y + 2, RIBBON_INKS.light, width - 4, 1);
  paint(x + 2, y + height - 3, RIBBON_INKS.shadow, width - 4, 1);
}

/** The slip that hangs from a ribbon with a place on it: its paper, and the red pushpin at its left (`favour-pin.png`'s own pixels). */
const SLIP_PAPER = 0xfff4d8;
const SLIP_SHADE = 0xe0c890;
/** The place's name on it. */
export const SLIP_INK = '#3a0c10';
export const PLACE_PIN = { width: 7, height: 10 } as const;
const PLACE_PIN_INKS: Readonly<Record<string, number>> = { o: 0x3a0c10, r: 0xe83a28, R: 0xa01818, W: 0xffc0b0, s: 0x9098a8 };
const PLACE_PIN_ROWS = ['..ooo..', '.orrro.', 'orWrrRo', 'orWrrRo', 'orrrRRo', '.oRRRo.', '..oso..', '...s...', '...s...', '...o...'] as const;

/** A paper slip for a place, its outer edge at (x, y), its pin `inset` pixels in from its left. */
export function paintPlaceSlip(paint: WirelessPaint, x: number, y: number, width: number, height: number, inset: number): void {
  paint(x, y, RIBBON_INKS.ink, width, height);
  paint(x + 1, y + 1, SLIP_PAPER, width - 2, height - 2);
  paint(x + 1, y + height - 2, SLIP_SHADE, width - 2, 1);
  const top = y + Math.floor((height - PLACE_PIN.height) / 2);
  PLACE_PIN_ROWS.forEach((row, dy) => [...row].forEach((mark, dx) => {
    if (mark !== '.') paint(x + inset + dx, top + dy, PLACE_PIN_INKS[mark]);
  }));
}

/** One forked tail, its notch cut from the outer end: drawn pointing left, or mirrored to point right. */
function paintTail(paint: WirelessPaint, x: number, y: number, width: number, height: number, right: boolean): void {
  const inner = height - 2;
  const deepest = Math.min(3, Math.floor(inner / 2));
  for (let row = 0; row < height; row += 1) {
    if (row === 0 || row === height - 1) {
      paint(x, y + row, RIBBON_INKS.ink, width, 1);
      continue;
    }
    // The notch deepens to the middle and back, a pixel every two rows.
    const fromEnd = Math.min(row - 1, inner - row);
    const depth = Math.min(deepest, Math.floor((fromEnd + 1) / 2));
    for (let column = 0; column < width; column += 1) {
      const out = column;
      const px = right ? x + width - 1 - out : x + out;
      if (out < depth) {
        continue;
      }
      const colour = out === depth ? RIBBON_INKS.ink : row === 1 ? RIBBON_INKS.tailLight : out >= width - 2 ? RIBBON_INKS.fold : RIBBON_INKS.tail;
      paint(px, y + row, colour);
    }
  }
}
