/**
 * Drawing a film a pixel at a time.
 *
 * The game's films (`film.ts`) are pictures made out of the clock and nothing
 * else, and this is what they are made with: whole pixels in a plain buffer,
 * never a browser's canvas. A canvas smooths a curve and blends an edge, each
 * browser its own way; nothing here can, so a film is hard-edged pixel art on
 * every machine, the same picture twice, and can be drawn and looked at
 * without a browser at all (`tools/film/frames.mts`).
 */

/**
 * A picture as its pixels, a row after a row: each one the 32 bits a canvas
 * keeps it as (alpha, blue, green, red, high to low), and 0 where there is
 * nothing. A pixel is there or it is not; no picture is part way.
 */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly data: Uint32Array;
  /** There is no nothing in it anywhere, so whole rows of it can be laid at once. */
  readonly solid?: boolean;
}

/** A piece of a picture. */
export interface Cut {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const SOLID = 0xff000000;

/** `#rrggbb` as a pixel. */
export function ink(colour: string): number {
  const value = Number.parseInt(colour.slice(1), 16);
  return (SOLID | ((value & 0xff) << 16) | (value & 0xff00) | (value >> 16)) >>> 0;
}

export function blank(width: number, height: number, colour = 0): Picture {
  const data = new Uint32Array(width * height);
  if (colour !== 0) {
    data.fill(colour);
  }
  return { width, height, data };
}

// --- the clock, and chance -----------------------------------------------------

export const clamp = (value: number, low = 0, high = 1): number => (value < low ? low : value > high ? high : value);
export const lerp = (from: number, to: number, share: number): number => from + (to - from) * share;
/** How far `ms` is from `from` to `to`, 0 before and 1 after. */
export const share = (ms: number, from: number, to: number): number => clamp((ms - from) / (to - from));
export const smooth = (k: number): number => k * k * (3 - 2 * k);
export const easeOut = (k: number): number => 1 - (1 - k) ** 3;
export const easeIn = (k: number): number => k * k;
/** Past the mark, and back to it. */
export const overshoot = (k: number): number => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

/** The same number from 0 to 1 every time for the same two: a film has to draw one moment the same way twice. */
export function chance(index: number, salt = 0): number {
  let bits = Math.imul(index + 1, 374761393) ^ Math.imul(salt + 7, 668265263);
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

/** How far a shake throws the picture `ms` in, dying away from `from` to `to`. */
export function shake(ms: number, from: number, to: number, reach: number): { readonly x: number; readonly y: number } {
  if (ms < from || ms > to) {
    return { x: 0, y: 0 };
  }
  const beat = Math.floor(ms / 25);
  const left = reach * 2 * (1 - share(ms, from, to));
  return { x: Math.round((chance(beat, 1) - 0.5) * left), y: Math.round((chance(beat, 2) - 0.5) * left) };
}

/** An eight by eight ordered dither: which pixels of a block turn first, from 0 to 1. Its row is the high three bits. */
export const DITHER = ((): Float32Array => {
  let block = [[0]];
  for (let size = 1; size < 8; size *= 2) {
    block = Array.from({ length: size * 2 }, (_row, y) =>
      Array.from({ length: size * 2 }, (_cell, x) => 4 * block[y % size][x % size] + [[0, 2], [3, 1]][y < size ? 0 : 1][x < size ? 0 : 1]),
    );
  }
  return Float32Array.from(block.flat().map((value) => (value + 0.5) / 64));
})();
export const dither = (x: number, y: number): number => DITHER[((y & 7) << 3) | (x & 7)];

// --- laying one picture on another ----------------------------------------------

export interface Laid {
  /** The piece of it to lay, for a sheet; all of it otherwise. */
  readonly cut?: Cut;
  readonly flip?: boolean;
  /** Every pixel of it in one colour: a silhouette. */
  readonly colour?: number;
}

/** Lays a picture, or a piece of one, with its top left on `x`, `y`. */
export function lay(to: Picture, from: Picture, x: number, y: number, { cut, flip = false, colour }: Laid = {}): void {
  const { x: cutX, y: cutY, width, height } = cut ?? { x: 0, y: 0, width: from.width, height: from.height };
  const left = Math.round(x);
  const top = Math.round(y);
  const firstRow = Math.max(0, -top);
  const lastRow = Math.min(height, to.height - top);
  const first = Math.max(0, -left);
  const last = Math.min(width, to.width - left);
  if (last <= first) {
    return;
  }
  const whole = from.solid === true && !flip && colour === undefined;
  for (let row = firstRow; row < lastRow; row += 1) {
    const source = (cutY + row) * from.width + cutX;
    const target = (top + row) * to.width + left;
    if (whole) {
      to.data.set(from.data.subarray(source + first, source + last), target + first);
      continue;
    }
    for (let column = first; column < last; column += 1) {
      const pixel = from.data[source + (flip ? width - 1 - column : column)];
      if (pixel !== 0) {
        to.data[target + column] = colour ?? pixel;
      }
    }
  }
}

/**
 * Lays a picture turned and scaled round its own middle on `x`, `y`, every
 * pixel still one of its own. `wide` is how much of its own width is seen, for
 * something thin going over and over.
 */
export function layTurned(to: Picture, from: Picture, x: number, y: number, scale: number, turn: number, { cut, colour, wide = 1 }: Laid & { readonly wide?: number } = {}): void {
  if (scale <= 0 || wide <= 0) {
    return;
  }
  const { x: cutX, y: cutY, width, height } = cut ?? { x: 0, y: 0, width: from.width, height: from.height };
  const across = Math.cos(turn) / scale;
  const down = Math.sin(turn) / scale;
  const reach = Math.ceil((Math.hypot(width, height) * scale) / 2) + 1;
  const midX = Math.round(x);
  const midY = Math.round(y);
  for (let py = Math.max(0, midY - reach); py < Math.min(to.height, midY + reach); py += 1) {
    const dy = py + 0.5 - midY;
    for (let px = Math.max(0, midX - reach); px < Math.min(to.width, midX + reach); px += 1) {
      const dx = px + 0.5 - midX;
      const sx = Math.floor((dx * across + dy * down) / wide + width / 2);
      const sy = Math.floor(dy * across - dx * down + height / 2);
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) {
        continue;
      }
      const pixel = from.data[(cutY + sy) * from.width + cutX + sx];
      if (pixel !== 0) {
        to.data[py * to.width + px] = colour ?? pixel;
      }
    }
  }
}

export function bar(to: Picture, x: number, y: number, width: number, height: number, colour: number): void {
  const left = Math.max(0, Math.round(x));
  const right = Math.min(to.width, Math.round(x) + Math.round(width));
  const top = Math.max(0, Math.round(y));
  const bottom = Math.min(to.height, Math.round(y) + Math.round(height));
  if (right <= left) {
    return;
  }
  for (let row = top; row < bottom; row += 1) {
    to.data.fill(colour, row * to.width + left, row * to.width + right);
  }
}

// --- light and dark --------------------------------------------------------------

/** The whole picture through coloured glass: every channel multiplied by the colour's, by `amount` of it. */
export function wash(to: Picture, colour: string, amount = 1): void {
  const glass = ink(colour);
  const table = [0, 8, 16].map((shift) => {
    const through = lerp(1, ((glass >> shift) & 0xff) / 255, amount);
    return Uint8Array.from({ length: 256 }, (_value, at) => Math.round(at * through));
  });
  const [red, green, blue] = table;
  for (let at = 0; at < to.data.length; at += 1) {
    const pixel = to.data[at];
    if (pixel === 0) {
      continue;
    }
    to.data[at] = (SOLID | (blue[(pixel >> 16) & 0xff] << 16) | (green[(pixel >> 8) & 0xff] << 8) | red[pixel & 0xff]) >>> 0;
  }
}

/** A colour over some of the picture, by dither: `amount` says how much of each pixel's place, 0 to 1. */
export function veil(to: Picture, colour: number, amount: number | ((x: number, y: number) => number)): void {
  if (amount === 0) {
    return;
  }
  for (let y = 0, at = 0; y < to.height; y += 1) {
    for (let x = 0; x < to.width; x += 1, at += 1) {
      if ((typeof amount === 'number' ? amount : amount(x, y)) > dither(x, y)) {
        to.data[at] = colour;
      }
    }
  }
}

/** The whole picture part way to a colour, as the hardware this is modelled on fades and flashes a screen. */
export function flash(to: Picture, colour: number, amount: number): void {
  if (amount <= 0) {
    return;
  }
  const over = Math.round(Math.min(1, amount) * 256);
  const through = 256 - over;
  const ends = (colour & 0xff00ff) * over;
  const middle = (colour & 0x00ff00) * over;
  for (let at = 0; at < to.data.length; at += 1) {
    const pixel = to.data[at];
    to.data[at] = (SOLID | ((((pixel & 0xff00ff) * through + ends) / 256) & 0xff00ff) | ((((pixel & 0x00ff00) * through + middle) / 256) & 0x00ff00)) >>> 0;
  }
}

/** One pixel lit by a colour, by `amount` of it: light only ever adds. */
function lightPixel(data: Uint32Array, at: number, red: number, green: number, blue: number, amount: number): void {
  const pixel = data[at];
  const r = Math.min(255, (pixel & 0xff) + red * amount);
  const g = Math.min(255, ((pixel >> 8) & 0xff) + green * amount);
  const b = Math.min(255, ((pixel >> 16) & 0xff) + blue * amount);
  data[at] = (SOLID | (b << 16) | (g << 8) | r) >>> 0;
}

/** Red, green and blue of a pixel. */
const channels = (colour: number): readonly [number, number, number] => [colour & 0xff, (colour >> 8) & 0xff, (colour >> 16) & 0xff];

/** How bright each pixel of a round light this big is, kept: a lamp is lit every frame. A row is worked out the first time it is on the screen, and `rows` says which have been. */
const lights = new Map<number, { readonly light: Float32Array; readonly rows: Uint8Array }>();
const LIGHTS_KEPT = 40;
function lightOf(radius: number, from: number, to: number): Float32Array {
  const size = radius * 2;
  let known = lights.get(radius);
  if (!known) {
    known = { light: new Float32Array(size * size), rows: new Uint8Array(size) };
    if (lights.size >= LIGHTS_KEPT) {
      lights.delete(lights.keys().next().value!);
    }
    lights.set(radius, known);
  }
  const { light, rows } = known;
  for (let y = from; y < to; y += 1) {
    if (rows[y] === 1) {
      continue;
    }
    rows[y] = 1;
    for (let x = 0, at = y * size; x < size; x += 1, at += 1) {
      const near = 1 - Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius;
      light[at] = near <= 0 ? 0 : near * near;
    }
  }
  return light;
}

/** A round light, falling away in dithered rings. */
export function glow(to: Picture, x: number, y: number, size: number, colour: number, amount = 1): void {
  const radius = Math.round(size);
  if (radius < 1 || amount <= 0) {
    return;
  }
  const [red, green, blue] = channels(colour);
  const left = Math.round(x) - radius;
  const top = Math.round(y) - radius;
  const across = radius * 2;
  const first = Math.max(0, -top);
  const last = Math.min(across, to.height - top);
  const light = lightOf(radius, first, last);
  for (let row = first; row < last; row += 1) {
    const grains = ((top + row) & 7) << 3;
    for (let column = Math.max(0, -left); column < Math.min(across, to.width - left); column += 1) {
      const lit = light[row * across + column] * amount;
      if (lit > 0) {
        const step = ((lit * 5 + DITHER[grains | ((left + column) & 7)]) | 0) / 5;
        if (step > 0) {
          lightPixel(to.data, (top + row) * to.width + left + column, red, green, blue, step);
        }
      }
    }
  }
}

// --- shapes, hard edged ------------------------------------------------------------

export type Point = readonly [number, number];

/** A solid shape inside its corners, by the odd-even rule. */
export function shape(to: Picture, corners: readonly Point[], colour: number): void {
  const top = Math.max(0, Math.floor(Math.min(...corners.map(([, y]) => y))));
  const bottom = Math.min(to.height - 1, Math.ceil(Math.max(...corners.map(([, y]) => y))));
  for (let y = top; y <= bottom; y += 1) {
    const line = y + 0.5;
    const crossings: number[] = [];
    corners.forEach(([x1, y1], index) => {
      const [x2, y2] = corners[(index + 1) % corners.length];
      if (y1 <= line !== y2 <= line) {
        crossings.push(x1 + ((line - y1) / (y2 - y1)) * (x2 - x1));
      }
    });
    crossings.sort((a, b) => a - b);
    for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
      const left = Math.round(crossings[pair]);
      bar(to, left, y, Math.round(crossings[pair + 1]) - left, 1, colour);
    }
  }
}

export function disc(to: Picture, x: number, y: number, radiusX: number, radiusY: number, colour: number): void {
  for (let row = Math.floor(y - radiusY); row <= Math.ceil(y + radiusY); row += 1) {
    const up = (row + 0.5 - y) / radiusY;
    if (Math.abs(up) >= 1) {
      continue;
    }
    const reach = radiusX * Math.sqrt(1 - up * up);
    const left = Math.round(x - reach);
    bar(to, left, row, Math.round(x + reach) - left, 1, colour);
  }
}

/** Points along a curve that leaves `from` towards `pull` and comes into `into` from `draw`. */
export function curve(from: Point, pull: Point, draw: Point, into: Point, steps = 16): Point[] {
  return Array.from({ length: steps + 1 }, (_point, index) => {
    const k = index / steps;
    const j = 1 - k;
    const at = (axis: 0 | 1): number => j ** 3 * from[axis] + 3 * j * j * k * pull[axis] + 3 * j * k * k * draw[axis] + k ** 3 * into[axis];
    return [at(0), at(1)] as const;
  });
}

/** A line through its points, `width` pixels thick. */
export function stroke(to: Picture, points: readonly Point[], width: number, colour: number): void {
  for (let index = 1; index < points.length; index += 1) {
    const [x1, y1] = points[index - 1];
    const [x2, y2] = points[index];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
    for (let step = 0; step <= steps; step += 1) {
      const x = lerp(x1, x2, step / steps);
      const y = lerp(y1, y2, step / steps);
      bar(to, x - width / 2, y - width / 2, width, width, colour);
    }
  }
}

/** A small thing written out a pixel at a time: a letter to a colour, a full stop for nothing. */
export function drawn(rows: readonly string[], colours: Readonly<Record<string, string>>): Picture {
  const picture = blank(rows[0].length, rows.length);
  rows.forEach((row, y) => {
    [...row].forEach((letter, x) => {
      if (letter !== '.') {
        picture.data[y * picture.width + x] = ink(colours[letter]);
      }
    });
  });
  return picture;
}
