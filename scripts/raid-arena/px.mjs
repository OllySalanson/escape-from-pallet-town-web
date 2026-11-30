// A tiny pixel library for drawing THE RAID ARENA in FireRed's conventions
// (`scripts/draw-raid-arena.mjs`):
// one ramp per material, an ordered (Bayer) dither between ramp steps,
// a hard one-pixel outline, light from the top left, whole pixels only.
import { readPng, writePng } from '../../tools/tileset/tileSheet.mjs';

export { readPng, writePng };

export function image(width, height) {
  return { width, height, data: Buffer.alloc(width * height * 4) };
}

export function inside(img, x, y) {
  return x >= 0 && y >= 0 && x < img.width && y < img.height;
}

export function set(img, x, y, rgb, a = 255) {
  if (!inside(img, x, y)) return;
  const i = (y * img.width + x) * 4;
  img.data[i] = rgb[0];
  img.data[i + 1] = rgb[1];
  img.data[i + 2] = rgb[2];
  img.data[i + 3] = a;
}

export function get(img, x, y) {
  if (!inside(img, x, y)) return null;
  const i = (y * img.width + x) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
}

export function alpha(img, x, y) {
  if (!inside(img, x, y)) return 0;
  return img.data[(y * img.width + x) * 4 + 3];
}

export function clear(img, x, y) {
  if (!inside(img, x, y)) return;
  img.data[(y * img.width + x) * 4 + 3] = 0;
}

export function fill(img, x, y, w, h, rgb) {
  for (let py = y; py < y + h; py += 1) for (let px = x; px < x + w; px += 1) set(img, px, py, rgb);
}

/** Blends rgb over what is there, by k in [0,1]; leaves alpha as it was (or opaque). */
export function mix(img, x, y, rgb, k) {
  if (!inside(img, x, y)) return;
  const i = (y * img.width + x) * 4;
  img.data[i] = Math.round(img.data[i] * (1 - k) + rgb[0] * k);
  img.data[i + 1] = Math.round(img.data[i + 1] * (1 - k) + rgb[1] * k);
  img.data[i + 2] = Math.round(img.data[i + 2] * (1 - k) + rgb[2] * k);
}

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** Whether a fraction in [0,1) rounds up at this pixel, stepped in sixteenths. */
export function dither(fraction, x, y) {
  return Math.floor(fraction * 16) > BAYER[((y % 4) + 4) % 4][((x % 4) + 4) % 4];
}

/** A colour off a ramp at a fractional level, dithered between steps. */
export function ramp(colours, level, x, y) {
  const top = colours.length - 1;
  const l = Math.max(0, Math.min(top, level));
  const whole = Math.floor(l);
  const index = whole < top && dither(l - whole, x, y) ? whole + 1 : whole;
  return colours[index];
}

/** A repeatable scatter in [0,1) for a pair of whole numbers. */
export function scatter(a, b, seed = 0) {
  const mixed = Math.imul((a * 374761393 + b * 668265263 + seed * 2246822519) | 0, 1274126177) >>> 0;
  return (((mixed ^ (mixed >>> 13)) >>> 0) % 100000) / 100000;
}

/** Smooth value noise in [0,1). */
export function noise(x, y, seed = 0) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const s = (t) => t * t * (3 - 2 * t);
  const a = scatter(x0, y0, seed);
  const b = scatter(x0 + 1, y0, seed);
  const c = scatter(x0, y0 + 1, seed);
  const d = scatter(x0 + 1, y0 + 1, seed);
  const top = a + (b - a) * s(fx);
  const bottom = c + (d - c) * s(fx);
  return top + (bottom - top) * s(fy);
}

export function fbm(x, y, seed = 0, octaves = 4) {
  let total = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    total += noise(x * freq, y * freq, seed + o * 17) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return total / norm;
}

/** Draws src onto dst at (dx,dy), skipping clear pixels. */
export function blit(dst, src, dx, dy, { sx = 0, sy = 0, w = src.width, h = src.height, flipX = false } = {}) {
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const ox = flipX ? sx + w - 1 - x : sx + x;
      const i = ((sy + y) * src.width + ox) * 4;
      const a = src.data[i + 3];
      if (!a) continue;
      set(dst, dx + x, dy + y, [src.data[i], src.data[i + 1], src.data[i + 2]], 255);
    }
  }
}

export function flipped(src) {
  const out = image(src.width, src.height);
  blit(out, src, 0, 0, { flipX: true });
  return out;
}

/** Nearest-neighbour upscale, for looking at a drawing. */
export function upscale(src, k) {
  const out = image(src.width * k, src.height * k);
  for (let y = 0; y < out.height; y += 1) {
    for (let x = 0; x < out.width; x += 1) {
      const i = ((Math.floor(y / k)) * src.width + Math.floor(x / k)) * 4;
      const o = (y * out.width + x) * 4;
      src.data.copy(out.data, o, i, i + 4);
    }
  }
  return out;
}

/** Lays an opaque background under a picture with clear pixels, for previews. */
export function onGround(src, rgb) {
  const out = image(src.width, src.height);
  fill(out, 0, 0, src.width, src.height, rgb);
  blit(out, src, 0, 0);
  return out;
}

/** The one-pixel outline round everything opaque, in one ink (outside the shape). */
export function outline(img, ink, { inner = false } = {}) {
  const marks = [];
  for (let y = 0; y < img.height; y += 1) {
    for (let x = 0; x < img.width; x += 1) {
      if (alpha(img, x, y)) continue;
      if (alpha(img, x - 1, y) || alpha(img, x + 1, y) || alpha(img, x, y - 1) || alpha(img, x, y + 1)) marks.push([x, y]);
    }
  }
  if (!inner) for (const [x, y] of marks) set(img, x, y, ink);
  return marks.length;
}

export function hex(value) {
  return [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)];
}

/** Snaps a colour to the GBA's 15-bit grid (multiples of eight), as FireRed's are. */
export function gba(rgb) {
  return rgb.map((v) => Math.max(0, Math.min(248, Math.round(v / 8) * 8)));
}

export function save(img, path) {
  writePng(path, img);
}

export function load(path) {
  return readPng(path);
}

/** Copies a region out into a new image. */
export function crop(src, x, y, w, h) {
  const out = image(w, h);
  for (let py = 0; py < h; py += 1) {
    for (let px = 0; px < w; px += 1) {
      const c = get(src, x + px, y + py);
      if (c && c[3]) set(out, px, py, [c[0], c[1], c[2]], c[3]);
    }
  }
  return out;
}
