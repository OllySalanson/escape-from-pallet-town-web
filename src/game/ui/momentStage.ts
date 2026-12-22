import type { Mark } from '../feel/triedOnYou';
import { moveArtSheet, paintMoveArt } from '../feel/moveArt';

/** What the moments that take a menu's whole screen are drawn with (`StoneMoment.ts`, `TeachMoment.ts`): whole pixels on one canvas. */
export type Ink = readonly [number, number, number];
export const DARK: Ink = [8, 8, 24];
export const WHITE: Ink = [255, 255, 255];
/** A Pokemon's picture, across and down. */
export const PIC = 64;

export const mixed = (from: Ink, to: Ink, share: number): Ink => [0, 1, 2].map((each) => Math.round(from[each] + (to[each] - from[each]) * share)) as unknown as Ink;
export const css = ([red, green, blue]: Ink, alpha = 1): string => `rgba(${red}, ${green}, ${blue}, ${alpha})`;
/** '#rrggbb', as numbers. */
export const inkOf = (hex: string): Ink => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as unknown as Ink;

/** The light on the dark behind them, from the outside in: how far out as a share of the picture, and how much of the light is in it. */
const WALL = [
  { reach: 1, much: 0.12 },
  { reach: 0.8, much: 0.22 },
  { reach: 0.6, much: 0.34 },
  { reach: 0.4, much: 0.48 },
] as const;

/** Rings of light on the dark, two rows at a time with every other pair a little short, so their edges are broken and not ruled. */
export function drawWall(context: CanvasRenderingContext2D, { wide, field, x }: { readonly wide: number; readonly field: number; readonly x: number }, middle: number, light: Ink): void {
  const across = wide * 0.56;
  const down = Math.min(field * 0.72, across);
  for (const { reach, much } of WALL) {
    context.fillStyle = css(mixed(DARK, light, much));
    const rows = Math.floor((down * reach) / 2);
    for (let row = -rows; row <= rows; row += 1) {
      const half = Math.round(across * reach * Math.sqrt(Math.max(0, 1 - ((row * 2) / (down * reach)) ** 2))) - (row % 2 === 0 ? 0 : 3);
      if (half > 0) {
        context.fillRect(x - half, middle + row * 2, half * 2, 2);
      }
    }
  }
}

/** Makes the canvas its screen's own size in the screen's own pixels, whatever the window has become. How many of the window's a pixel is, or 0 with no screen yet. */
export function fitted(canvas: HTMLCanvasElement): number {
  const room = canvas.parentElement;
  if (!room?.clientWidth || !room.clientHeight) {
    return 0;
  }
  const unit = Number.parseFloat(getComputedStyle(room).getPropertyValue('--u')) || 2;
  const [wide, high] = [Math.ceil(room.clientWidth / unit), Math.ceil(room.clientHeight / unit)];
  if (canvas.width !== wide || canvas.height !== high || canvas.style.width !== `${wide * unit}px`) {
    canvas.width = wide;
    canvas.height = high;
    canvas.style.width = `${wide * unit}px`;
    canvas.style.height = `${high * unit}px`;
  }
  return unit;
}

/** A picture's shape, all in one ink. */
export function shapeOf(image: HTMLImageElement, ink: Ink, isRead = false): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: PIC, height: PIC });
  const context = canvas.getContext('2d', { willReadFrequently: isRead });
  if (context) {
    context.drawImage(image, 0, 0, PIC, PIC);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = css(ink);
    context.fillRect(0, 0, PIC, PIC);
  }
  return canvas;
}

/** The rows of a shape, from the top, that its head is on and that its feet are over. */
export function rowsOf(shape: HTMLCanvasElement): { readonly head: number; readonly feet: number } {
  const seen = shape.getContext('2d')?.getImageData(0, 0, PIC, PIC).data;
  const rows = Array.from({ length: PIC }, (_row, y) => y).filter((y) => seen && Array.from({ length: PIC }, (_x, x) => x).some((x) => seen[(y * PIC + x) * 4 + 3] > 0));
  return { head: rows[0] ?? 0, feet: (rows.at(-1) ?? PIC - 1) + 1 };
}

let artSheet: { readonly canvas: HTMLCanvasElement; readonly cells: ReturnType<typeof moveArtSheet>['cells'] } | undefined;
/** Every move's pictures on one canvas, painted the first time one is wanted. */
function moveArt(): NonNullable<typeof artSheet> {
  if (!artSheet) {
    const { width, height, cells } = moveArtSheet();
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d');
    if (context) {
      paintMoveArt((x, y, ink) => {
        context.fillStyle = ink;
        context.fillRect(x, y, 1, 1);
      });
    }
    artSheet = { canvas, cells };
  }
  return artSheet;
}

/** Draws what `feel/triedOnYou.ts` asks for, in the order it asks. */
export function drawMarks(context: CanvasRenderingContext2D, marks: readonly Mark[]): void {
  const was = context.globalAlpha;
  for (const mark of marks) {
    if (mark.kind === 'art') {
      drawArt(context, mark);
      continue;
    }
    context.globalAlpha = was * (mark.alpha ?? 1);
    context.fillStyle = mark.ink;
    if (mark.kind === 'box') {
      context.fillRect(mark.x, mark.y, mark.wide, mark.high);
    } else if (mark.kind === 'disc') {
      for (let y = -mark.r; y < mark.r; y += 2) {
        const half = Math.round(Math.sqrt(Math.max(0, mark.r ** 2 - (y + 1) ** 2)));
        context.fillRect(mark.x - half, mark.y + y, half * 2, 2);
      }
    } else {
      drawLine(context, mark);
    }
    context.globalAlpha = was;
  }
}

function drawArt(context: CanvasRenderingContext2D, mark: Extract<Mark, { kind: 'art' }>): void {
  const { canvas, cells } = moveArt();
  const cell = cells.get(`${mark.art}-${mark.frame}`);
  if (!cell) {
    return;
  }
  const [wide, high] = [cell.width * mark.scale, cell.height * mark.scale];
  const [left, top] = [mark.x - Math.round(wide / 2), mark.y - Math.round(high / 2)];
  if (!mark.flipX) {
    context.drawImage(canvas, cell.x, cell.y, cell.width, cell.height, left, top, wide, high);
    return;
  }
  context.save();
  context.translate(left + wide, top);
  context.scale(-1, 1);
  context.drawImage(canvas, cell.x, cell.y, cell.width, cell.height, 0, 0, wide, high);
  context.restore();
}

/** A pixel at a time along its long way, and as thick as it is across the other: no two of them one over another, so a see-through line is even. */
function drawLine(context: CanvasRenderingContext2D, { from, to, thick }: Extract<Mark, { kind: 'line' }>): void {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const isAcross = Math.abs(dx) >= Math.abs(dy);
  const long = Math.max(Math.abs(dx), Math.abs(dy));
  const over = Math.max(1, Math.round((thick * Math.hypot(dx, dy)) / Math.max(1, long)));
  for (let at = 0; at <= long; at += 1) {
    const x = Math.round(from.x + (dx * at) / Math.max(1, long));
    const y = Math.round(from.y + (dy * at) / Math.max(1, long));
    context.fillRect(isAcross ? x : x - (over >> 1), isAcross ? y - (over >> 1) : y, isAcross ? 1 : over, isAcross ? over : 1);
  }
}
