// The statues of the fallen ancient Pokémon on the walk up to THE RAID ARENA.
//
// Carved on demand by `scripts/draw-raid-arena.mjs`.
//
// The three Kanto fossils - OMASTAR, KABUTOPS and AERODACTYL, the Pokémon that
// died out - carved in weathered stone, each from its own FireRed pose
// (`public/assets/pokemon/front/<dex>.png`) but repainted, not tinted: the pose
// is read off the sprite's silhouette and its own shading, raised into a relief
// at the statue's real size, and lit as stone from the top left with an ordered
// dither and a one-pixel outline. Then the weather: moss in the hollows, lichen,
// a chipped edge. Each stands on a plinth, sized to whole tiles.
import { readFileSync } from 'node:fs';
import { readIndexedPng } from '../gba.mjs';
import { image, set, get, alpha, ramp, scatter, fbm, gba, blit, flipped } from './px.mjs';

const ROOT = new URL('../../', import.meta.url);
const TILE = 16;

export const STONE = [
  [32, 40, 48],
  [56, 64, 72],
  [80, 92, 96],
  [108, 120, 120],
  [136, 148, 144],
  [164, 176, 164],
  [192, 200, 184],
  [220, 224, 204],
  [244, 244, 228],
].map(gba);
const INK = gba([24, 32, 40]);
const MOSS = [gba([40, 80, 48]), gba([64, 112, 56]), gba([104, 152, 72]), gba([152, 192, 96])];
const PLINTH = [
  [48, 48, 56],
  [72, 72, 80],
  [104, 100, 104],
  [136, 132, 128],
  [168, 164, 152],
  [200, 196, 180],
  [228, 224, 208],
].map(gba);

/**
 * A FireRed front sprite as straight colour: the indexed picture under
 * `public/assets/pokemon/front/`, its first colour being its background, so
 * anything that colour is clear.
 */
function sprite(dex) {
  const path = new URL(`public/assets/pokemon/front/${dex}.png`, ROOT).pathname;
  const file = readFileSync(path);
  let palette = null;
  for (let offset = 8; offset < file.length; ) {
    const length = file.readUInt32BE(offset);
    if (file.toString('ascii', offset + 4, offset + 8) === 'PLTE') palette = file.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
  }
  if (!palette) throw new Error(`${path} has no palette`);
  const { width, height, pixels } = readIndexedPng(path);
  const img = image(width, height);
  for (let i = 0; i < width * height; i += 1) {
    const index = pixels[i];
    if (index === 0) continue;
    set(img, i % width, Math.floor(i / width), [palette[index * 3], palette[index * 3 + 1], palette[index * 3 + 2]]);
  }
  return img;
}

function luminance(c) {
  return (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
}

/** Scale2x (EPX): doubles pixel art without blocks, keeping its edges crisp. */
function scale2x(src) {
  const out = image(src.width * 2, src.height * 2);
  const key = (x, y) => {
    const c = get(src, Math.max(0, Math.min(src.width - 1, x)), Math.max(0, Math.min(src.height - 1, y)));
    return c[3] ? (c[0] << 16) | (c[1] << 8) | c[2] : -1;
  };
  const put = (x, y, k) => { if (k >= 0) set(out, x, y, [k >> 16, (k >> 8) & 255, k & 255]); };
  for (let y = 0; y < src.height; y += 1) {
    for (let x = 0; x < src.width; x += 1) {
      const P = key(x, y), A = key(x, y - 1), B = key(x + 1, y), C = key(x - 1, y), D = key(x, y + 1);
      put(2 * x, 2 * y, C === A && C !== D && A !== B ? A : P);
      put(2 * x + 1, 2 * y, A === B && A !== C && B !== D ? B : P);
      put(2 * x, 2 * y + 1, D === C && D !== B && C !== A ? C : P);
      put(2 * x + 1, 2 * y + 1, B === D && B !== A && D !== C ? D : P);
    }
  }
  return out;
}

/** The statue, carved: the pose at its real size, in stone, weathered. No plinth. */
export function carve(dex, times, { seed = 1, moss = 0.5 } = {}) {
  let src = sprite(dex);
  // Trim to the figure.
  let minX = 64, minY = 64, maxX = 0, maxY = 0;
  for (let y = 0; y < src.height; y += 1) for (let x = 0; x < src.width; x += 1) if (alpha(src, x, y)) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  let fig = image(maxX - minX + 3, maxY - minY + 3);
  blit(fig, src, 1, 1, { sx: minX, sy: minY, w: maxX - minX + 1, h: maxY - minY + 1 });
  for (let i = 0; i < times; i += 1) fig = scale2x(fig);
  const W = fig.width, H = fig.height;
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && alpha(fig, x, y) > 0;
  // Each of FireRed's colours becomes a level of stone, kept in the order of its brightness.
  const out = image(W, H);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (!solid(x, y)) continue;
      const c = get(fig, x, y);
      const l = luminance(c);
      let level = l < 0.16 ? 0.5 : 1.1 + Math.pow(l, 1.35) * 6.4;
      // Stone takes the light from the top left: the figure's own left and top edges catch it.
      const edgeLit = !solid(x - 1, y) || !solid(x, y - 1);
      const edgeDark = !solid(x + 1, y) || !solid(x, y + 1);
      if (edgeLit && l >= 0.16) level += 0.9;
      if (edgeDark && !edgeLit) level -= 0.8;
      level -= (y / H) * 0.9 + (x / W) * 0.6; // the lower parts in the plinth's shade, the right away from the light
      level += (fbm(x / 5, y / 5, seed, 2) - 0.5) * 0.35; // the stone's own grain
      set(out, x, y, ramp(STONE, level, x, y));
    }
  }
  // Weather: a little moss low down and in the dark creases, lichen, a crack or two.
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (!solid(x, y)) continue;
      const crease = luminance(get(fig, x, y)) < 0.3;
      const n = fbm(x / 4, y / 4, seed + 9, 3);
      const low = y / H;
      if ((crease && n > 0.62 - low * 0.12 * moss) || (low > 0.78 && n > 0.66 - moss * 0.08)) {
        set(out, x, y, MOSS[n > 0.72 ? 2 : 1]);
      } else if (scatter(x, y, seed + 3) > 0.992) {
        set(out, x, y, gba([208, 200, 128]));
      }
    }
  }
  for (let i = 0; i < 3; i += 1) {
    let x = Math.floor(W * (0.25 + scatter(i, 1, seed + 5) * 0.5));
    let y = Math.floor(H * (0.3 + scatter(i, 2, seed + 5) * 0.4));
    for (let s = 0; s < 5 + i * 2; s += 1) {
      if (solid(x, y) && solid(x + 1, y) && solid(x - 1, y)) set(out, x, y, STONE[1]);
      y += 1;
      x += scatter(i, s, seed + 6) > 0.55 ? 1 : scatter(i, s, seed + 6) < 0.2 ? -1 : 0;
    }
  }
  // The ink round it.
  const ringed = image(W + 2, H + 2);
  blit(ringed, out, 1, 1);
  const marks = [];
  for (let y = 0; y < H + 2; y += 1) {
    for (let x = 0; x < W + 2; x += 1) {
      if (alpha(ringed, x, y)) continue;
      if (alpha(ringed, x - 1, y) || alpha(ringed, x + 1, y) || alpha(ringed, x, y - 1) || alpha(ringed, x, y + 1)) marks.push([x, y]);
    }
  }
  for (const [x, y] of marks) set(ringed, x, y, INK);
  return ringed;
}

/** The sign cut into a plinth: the fossil each was brought back from. */
const SIGNS = {
  helix: ['00111100', '01000010', '10011001', '10100101', '10101001', '10010001', '01000010', '00111100'],
  dome: ['00011000', '00111100', '01111110', '01111110', '11011011', '11111111', '00000000', '11111111'],
  amber: ['00011000', '00111100', '01111110', '01111110', '01111110', '01111110', '00111100', '00011000'],
};

/** A plinth of whole tiles: a cornice, a die with a sign, a stepped base, read from the top left. */
export function plinth(widthTiles, heightPx, { seed = 1, sign = null } = {}) {
  const W = widthTiles * TILE;
  const H = heightPx;
  const out = image(W, H);
  const corniceH = 5;
  const baseH = 5;
  for (let y = 0; y < H; y += 1) {
    const inCornice = y < corniceH;
    const inBase = y >= H - baseH;
    const inset = inCornice ? 0 : inBase ? (y >= H - 2 ? 0 : 1) : 3;
    for (let x = inset; x < W - inset; x += 1) {
      const across = x / W;
      let level;
      if (inCornice) level = y === 0 ? 4.2 : y < 3 ? 5.6 - across * 0.8 : y === 3 ? 2.6 : 1.8;
      else if (inBase) level = y === H - baseH ? 1.6 : y === H - baseH + 1 ? 4.6 - across : 3.4 - across * 1.2;
      else level = 3.8 - across * 1.6 + (x === inset ? 1.2 : x === W - inset - 1 ? -1.2 : 0);
      level += (fbm(x / 4, y / 2, seed + 40, 2) - 0.5) * 0.5;
      set(out, x, y, ramp(PLINTH, level, x, y));
    }
  }
  // The ink round it, a step at a time.
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (!alpha(out, x, y)) continue;
      if (!alpha(out, x - 1, y) || !alpha(out, x + 1, y) || y === 0 || y === H - 1) set(out, x, y, INK);
    }
  }
  if (sign && SIGNS[sign]) {
    const g = SIGNS[sign];
    const top = corniceH + Math.round((H - corniceH - baseH - 8) / 2);
    const left = Math.round(W / 2 - 4);
    const amber = sign === 'amber';
    g.forEach((row, gy) => [...row].forEach((bit, gx) => {
      if (bit !== '1') return;
      const c = amber ? (gy < 3 && gx < 4 ? gba([248, 216, 120]) : gx > 4 ? gba([176, 96, 24]) : gba([232, 152, 40])) : PLINTH[1];
      set(out, left + gx, top + gy, c);
      if (!amber && gy < 7) set(out, left + gx + 1, top + gy + 1, get(out, left + gx + 1, top + gy + 1) && g[gy + 1]?.[gx + 1] === '1' ? PLINTH[1] : PLINTH[5]);
    }));
  }
  for (let x = 0; x < W; x += 1) {
    const n = fbm(x / 3, 0, seed + 50, 2);
    if (n > 0.6 && alpha(out, x, H - 2)) set(out, x, H - 2, MOSS[1]);
  }
  return out;
}

/** A statue standing on its plinth, the whole thing on whole tiles. */
export function monument(dex, times, { widthTiles, plinthPx = 22, flip = false, seed = 1, lift = 0, sign = null, plinthTiles = null } = {}) {
  let figure = carve(dex, times, { seed });
  if (flip) figure = flipped(figure);
  // Trim empty rows under the figure: it stands on the plinth's top.
  let bottom = figure.height - 1;
  while (bottom > 0 && ![...Array(figure.width).keys()].some((x) => alpha(figure, x, bottom))) bottom -= 1;
  const tilesW = widthTiles ?? Math.ceil((figure.width + 4) / TILE);
  // The plinth stands on whole tiles: its width has the picture's parity, so it
  // centres on a tile line, never half a tile off the grid.
  let plinthW = plinthTiles ?? Math.max(2, Math.min(tilesW, Math.ceil(figure.width * 0.6 / TILE) + 1));
  if ((tilesW - plinthW) % 2 !== 0) plinthW += 1;
  const base = plinth(plinthW, plinthPx, { seed, sign });
  const W = tilesW * TILE;
  const figureH = bottom + 1;
  const H = Math.ceil((figureH + plinthPx - 4 - lift) / TILE) * TILE;
  const out = image(W, H);
  const baseX = Math.round((W - base.width) / 2);
  blit(out, base, baseX, H - plinthPx);
  const fx = Math.round((W - figure.width) / 2);
  const fy = H - plinthPx + 3 + lift - figureH;
  blit(out, figure, fx, fy, { h: figureH });
  return out;
}

/**
 * A statue that has fallen: only its feet still stand on the plinth, and its
 * great head lies beside it in the grass, half sunk - the one that did not
 * last. Two pictures: the stump (on its plinth) and the head.
 */
export function fallen(dex, times, { seed = 1, plinthPx = 28, plinthTiles = 4, keep = 0.3, headShare = 0.42 } = {}) {
  const figure = carve(dex, times, { seed, moss: 1.8 });
  const W = figure.width, H = figure.height;
  // The stump: the bottom of the figure, broken off along a ragged line.
  const stump = image(W, H);
  const breakAt = (x) => Math.round(H * (1 - keep) + (scatter(Math.floor(x / 3), 1, seed) - 0.5) * 8);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const c = get(figure, x, y);
    if (!c || !c[3]) continue;
    const b = breakAt(x);
    if (y < b) continue;
    set(stump, x, y, y === b || y === b + 1 ? (y === b ? STONE[6] : STONE[4]) : [c[0], c[1], c[2]]);
  }
  // Its plinth.
  let bottom = H - 1;
  while (bottom > 0 && ![...Array(W).keys()].some((x) => alpha(stump, x, bottom))) bottom -= 1;
  const base = plinth(plinthTiles, plinthPx, { seed, sign: 'dome' });
  const tilesW = Math.ceil((W + 4) / TILE);
  const outW = tilesW * TILE;
  const top = Math.min(...[...Array(W).keys()].map((x) => { for (let y = 0; y < H; y += 1) if (alpha(stump, x, y)) return y; return H; }));
  const standH = bottom - top + 1;
  const outH = Math.ceil((standH + plinthPx - 3) / TILE) * TILE;
  const standing = image(outW, outH);
  blit(standing, base, Math.round((outW - base.width) / 2), outH - plinthPx);
  blit(standing, stump, Math.round((outW - W) / 2), outH - plinthPx + 3 - standH, { sy: top, h: standH });
  // The head: the top of the figure, turned on its side and sunk in the grass.
  const headH = Math.round(H * headShare);
  const head = image(headH, W);
  for (let y = 0; y < headH; y += 1) for (let x = 0; x < W; x += 1) {
    const c = get(figure, x, y);
    if (c && c[3]) set(head, headH - 1 - y, x, [c[0], c[1], c[2]]);
  }
  // Trim it, then bury its lower edge: grass over the last rows.
  let minX = head.width, maxX = 0, minY = head.height, maxY = 0;
  for (let y = 0; y < head.height; y += 1) for (let x = 0; x < head.width; x += 1) if (alpha(head, x, y)) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const hw = maxX - minX + 1, hh = maxY - minY + 1;
  const sunk = Math.round(hh * 0.18);
  const lyingW = Math.ceil((hw + 6) / TILE) * TILE;
  const lyingH = Math.ceil((hh - sunk + 6) / TILE) * TILE;
  const lying = image(lyingW, lyingH);
  const lx = Math.round((lyingW - hw) / 2), ly = lyingH - (hh - sunk) - 2;
  blit(lying, head, lx, ly, { sx: minX, sy: minY, w: hw, h: hh - sunk });
  for (let x = 0; x < lyingW; x += 1) {
    const n = fbm(x / 2.2, 0, seed + 60, 2);
    const tuft = 1 + Math.round(n * 4);
    for (let d = 0; d < tuft; d += 1) {
      const y = ly + hh - sunk - 1 - d;
      if (alpha(lying, x, y) && scatter(x, d, seed + 61) > 0.3) set(lying, x, y, MOSS[d === tuft - 1 ? 3 : 2]);
    }
  }
  return { standing, lying };
}
