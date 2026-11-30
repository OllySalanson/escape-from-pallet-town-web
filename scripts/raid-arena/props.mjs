// The avenue's smaller things: fire bowls on stone posts, and the red runner
// from the tunnel down to the square. FireRed's conventions as everywhere.
//
// Drawn on demand by `scripts/draw-raid-arena.mjs`.
import { image, set, ramp, gba, fbm } from './px.mjs';

const INK = gba([32, 24, 32]);
const POST = [[56, 48, 56], [88, 80, 88], [128, 120, 120], [168, 160, 152], [208, 200, 184], [232, 228, 212]].map(gba);
const IRON = [gba([24, 24, 40]), gba([56, 56, 72]), gba([104, 104, 120])];
export const FLAME = [gba([184, 40, 24]), gba([232, 104, 32]), gba([248, 184, 56]), gba([248, 240, 168]), gba([248, 248, 232])];
const RED = [gba([104, 16, 24]), gba([160, 32, 40]), gba([200, 56, 56]), gba([224, 96, 88])];
const GOLD = [gba([128, 80, 24]), gba([184, 128, 40]), gba([232, 184, 64]), gba([248, 224, 128])];

/** A fire bowl on a stone post: one tile wide, two tall, the fire in `frame` (0-3). */
export function brazier(frame = 0) {
  const img = image(16, 32);
  // The post: a square shaft with a lit left face, a cap and a foot.
  for (let y = 14; y < 32; y += 1) {
    for (let x = 4; x < 12; x += 1) {
      const foot = y >= 28;
      const capRow = y === 14 || y === 15;
      if (foot && (x < 3 || x > 12)) continue;
      let level = x < 6 ? 4.4 : x < 10 ? 3.1 : 1.9;
      if (capRow) level += 1;
      if (y === 22) level -= 1.2; // a carved ring
      level += (fbm(x / 3, y / 3, 3, 2) - 0.5) * 0.5;
      set(img, x, y, ramp(POST, level, x, y));
    }
  }
  for (let y = 28; y < 32; y += 1) for (let x = 3; x < 13; x += 1) set(img, x, y, ramp(POST, x < 6 ? 4 : x < 10 ? 2.8 : 1.8, x, y));
  // The bowl: iron, wider than the post.
  for (let y = 9; y < 14; y += 1) {
    const half = y === 9 ? 6 : y === 10 ? 6 : y === 11 ? 5 : y === 12 ? 4 : 3;
    for (let x = 8 - half; x < 8 + half; x += 1) {
      const c = y === 9 ? IRON[2] : x < 8 - half + 2 ? IRON[2] : x > 8 + half - 3 ? IRON[0] : IRON[1];
      set(img, x, y, c);
    }
  }
  if (frame < 0) return finishInk(img); // unlit: the post and the bowl, cold
  // The fire, four frames: it leans and licks.
  const lean = [0, 1, 0, -1][frame % 4];
  const tall = [7, 8, 9, 8][frame % 4];
  for (let d = 0; d < tall; d += 1) {
    const y = 8 - d;
    const half = Math.max(0, Math.round(5 * (1 - d / tall) ** 0.8));
    const shift = Math.round(lean * (d / tall) * 2);
    for (let x = 8 - half; x < 8 + half; x += 1) {
      const across = Math.abs(x + 0.5 - 8) / Math.max(1, half);
      const heat = (1 - d / tall) * (1 - across * 0.8);
      const c = heat > 0.7 ? FLAME[4] : heat > 0.5 ? FLAME[3] : heat > 0.32 ? FLAME[2] : heat > 0.16 ? FLAME[1] : FLAME[0];
      set(img, x + shift, y, c);
    }
  }
  // Sparks.
  const sparks = [[[5, 0], [11, 2]], [[10, 0], [4, 1]], [[6, 1], [9, 0]], [[11, 1], [5, 2]]][frame % 4];
  for (const [x, y] of sparks) set(img, x, y, FLAME[2]);
  return finishInk(img);
}

function finishInk(img) {
  // Ink round the post and the bowl.
  const marks = [];
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 16; x += 1) {
    const a = img.data[(y * 16 + x) * 4 + 3];
    if (a || y < 9) continue;
    const n = (xx, yy) => xx >= 0 && yy >= 0 && xx < 16 && yy < 32 && img.data[(yy * 16 + xx) * 4 + 3];
    if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) marks.push([x, y]);
  }
  for (const [x, y] of marks) set(img, x, y, INK);
  return img;
}

/**
 * The runner: three tiles across, red with a gold edge, laid over stone.
 * `kind` is 'mid', 'head' (where it goes into the tunnel) or 'foot' (fringed).
 */
export function runner(kind = 'mid') {
  const img = image(48, 16);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 2; x < 46; x += 1) {
      let c;
      if (x === 2 || x === 45) c = RED[0];
      else if (x === 3 || x === 44) c = GOLD[2];
      else if (x === 4 || x === 43) c = GOLD[1];
      else {
        // A woven pattern, very faint: diamonds every eight pixels.
        const dx = Math.abs(((x - 24) % 8 + 8) % 8 - 4);
        const dy = Math.abs((y % 8) - 4);
        c = dx + dy === 4 && kind !== 'foot' ? RED[2] : x < 10 ? RED[2] : x > 38 ? RED[1] : RED[1];
        if (x > 20 && x < 28 && dx + dy < 2) c = RED[2];
      }
      if (kind === 'foot' && y >= 12) {
        if (y === 12) c = GOLD[1];
        else if (x % 2 === 0) continue;
        else c = GOLD[2];
      }
      set(img, x, y, c);
    }
  }
  return img;
}
