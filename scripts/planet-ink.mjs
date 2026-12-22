// What TEAM PLANET's pictures are drawn with: their colours, the shading of a
// part, their hats, and the writing of a PNG. `draw-planet-pair.mjs` draws the
// two of them in a fight and after it, and `draw-planet-hole.mjs` the hole they
// dug. Drawn from nothing: every pixel is these files'.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

/** Dark to lit, a material at a time; the first of each is its outline. */
export const RAMPS = {
  cloth: ['#181020', '#2c2438', '#443a54', '#6e6484'],
  gold: ['#5c3810', '#c08818', '#f8d030', '#fff4a8'],
  skin: ['#70402c', '#d08c68', '#f8c8a0', '#ffe4c8'],
  white: ['#38304c', '#a8a4c0', '#e8e4f4', '#ffffff'],
  pink: ['#581c40', '#983870', '#e868a8', '#ffa8d0'],
  teal: ['#0c3c34', '#1c7868', '#40c8a8', '#90f0d0'],
  soil: ['#3c2418', '#70482c', '#a07048', '#c89868'],
  leaf: ['#1c4830', '#2c7840', '#50a850', '#90d068'],
  soot: ['#100c14', '#1c1820', '#302a34', '#48404c'],
};
export const INK = { k: '#181020', w: '#ffffff', r: '#a83048', y: '#f8d030', Y: '#c08818', g: '#a8a4c0', p: '#e868a8', t: '#40c8a8', s: '#f8c8a0', S: '#d08c68', o: '#48404c', b: '#58a0e8', u: '#443a54', d: '#2c2438' };

const rgb = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
export const picture = (width, height) => ({ width, height, data: Buffer.alloc(width * height * 4) });
const put = (into, x, y, hex) => {
  if (x >= 0 && y >= 0 && x < into.width && y < into.height) into.data.set([...rgb(hex), 255], (y * into.width + x) * 4);
};

/** Whether the middle of a pixel is inside an outline. */
const insideOf = (points) => (x, y) => {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
};
export const oval = (cx, cy, rx, ry, tilt = 0) => (x, y) => {
  const across = x - cx;
  const down = y - cy - across * tilt;
  return (across / rx) ** 2 + (down / ry) ** 2 <= 1;
};

/** One part of somebody: lit from the top left, in shade to the bottom right, and lined round its edge. */
export function part(into, shape, ramp, { line = true, lit = 2, shade = 2 } = {}) {
  const on = Array.isArray(shape) ? insideOf(shape) : shape;
  const at = (x, y) => on(x + 0.5, y + 0.5);
  const inks = RAMPS[ramp];
  for (let y = 0; y < into.height; y += 1) {
    for (let x = 0; x < into.width; x += 1) {
      if (!at(x, y)) continue;
      const edge = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
      const tone = line && edge ? 0 : !at(x + shade, y + shade) ? 1 : !at(x - lit, y - lit) ? 3 : 2;
      put(into, x, y, inks[tone]);
    }
  }
}
/** Pixels by hand, for the parts too small to be shapes: a full stop leaves what is there. */
export const dots = (into, left, top, rows, inks = INK) => rows.forEach((row, y) => [...row].forEach((ink, x) => ink !== '.' && put(into, left + x, top + y, inks[ink])));

/** The ring round a hat, tipped up to the right, in three clean bands of gold: `front` is the half of it before the dome. */
function brim(into, cx, cy, size, front, deep) {
  const [rx, ry, tilt] = [size * 1.62, size * deep, -0.22];
  const on = oval(cx, cy, rx, ry, tilt);
  const at = (x, y) => on(x + 0.5, y + 0.5);
  for (let y = 0; y < into.height; y += 1) {
    for (let x = 0; x < into.width; x += 1) {
      const down = y + 0.5 - cy - (x + 0.5 - cx) * tilt;
      if (!at(x, y) || (front && down < 0.3)) continue;
      const rim = !at(x, y + 1) || !at(x - 1, y) || !at(x + 1, y) || (!front && !at(x, y - 1));
      const lit = x < cx + size * 0.2 && x > cx - size * 1.15;
      put(into, x, y, RAMPS.gold[rim ? 0 : front ? (!at(x, y + 2) ? 1 : lit && down < ry * 0.55 ? 3 : 2) : 1]);
    }
  }
}
/** The hat: a dome, and a ring round it, which is a planet from across a room. `deep` is how far round it the ring is seen. */
export function hat(into, cx, cy, size, deep = 0.44) {
  brim(into, cx, cy + size * 0.34, size, false, deep);
  part(into, (x, y) => oval(cx, cy, size, size * 0.96)(x, y) && y < cy + size * 0.62, 'cloth', { lit: 3, shade: 3 });
  brim(into, cx, cy + size * 0.34, size, true, deep);
}
/** Their net, in a fisherman's green, which is seen on sand, on grass and on somebody in black. */
export const ROPE = { k: '#143c30', a: '#1c5c44', b: '#38a070', c: '#a8f0c0' };
/** Knotted rope in a shape, `gap` pixels from knot to knot, with a rope round the edge of it. */
export function mesh(into, { left, top, width, height }, on, { across = 0, gap = 6, dense = false } = {}) {
  const at = (x, y) => on(x + 0.5, y + 0.5);
  const every = (value) => ((value % gap) + gap) % gap === 0;
  const put = (x, y, ink) => dots(into, left + x, top + y, [ink], ROPE);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!at(x, y)) continue;
      const [one, two] = [every(x + y + across), every(x - y - across)];
      if (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)) put(x, y, 'k');
      else if (!at(x - 2, y) || !at(x + 2, y) || !at(x, y - 2) || !at(x, y + 2)) put(x, y, 'b');
      else if (one || two) put(x, y, one && two ? 'c' : 'b');
      else if (dense && (every(x + y - 1 + across) || every(x - y + 1 - across))) put(x, y, 'a');
    }
  }
}
/** The P on their fronts. */
export const LETTER = ['yyyyy.', 'yy.yyY', 'yy.yyY', 'yyyyY.', 'yyY...', 'yyY...'];

export const asset = (name) => fileURLToPath(new URL(`../public/assets/${name}`, import.meta.url));
const CRC = new Int32Array(256).map((_, start) => {
  let value = start;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});
function chunk(type, body) {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'ascii');
  body.copy(out, 8);
  let sum = -1;
  for (const byte of out.subarray(4, 8 + body.length)) sum = CRC[(sum ^ byte) & 255] ^ (sum >>> 8);
  out.writeUInt32BE((sum ^ -1) >>> 0, 8 + body.length);
  return out;
}
export function write(path, { width, height, data }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) data.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
  console.log(`wrote ${path}: ${width}x${height}`);
}
