// Draws LANCE with his back to you (`src/game/feel/lanceWaits.ts` says when he turns
// round, `src/game/ui/LanceWaits.ts` draws him, and what is over the grass).
//
//   node scripts/draw-lance-turned.mjs
//
// Writes `public/assets/trainers/lance-turned.png`, pictures of him in a row, 80x64
// each, and `lance-dragon.png`, the shadow of his dragon as it lies on the grass, 200x112
// each, from its wings out to its wings in. His hair, his boots and the last of them are `public/assets/trainers/lance.png`,
// FireRed's own picture as `cut-frlg-trainer-pics.mjs` cut it. The back of him is drawn
// here in that picture's own colours.
import { asset, write } from './planet-ink.mjs';
import { picture } from './planet-ink.mjs';
import { letters } from './trainer-ink.mjs';

const INKS = {
  a: '#c55a4a', b: '#e66a5a', c: '#ffe6cd', d: '#ac4a41', e: '#f6947b', f: '#000000', g: '#6a4a4a', h: '#8b6a5a', i: '#39395a', j: '#e6bd94', k: '#cd9c7b',
  l: '#ffffff', m: '#5a5a83', n: '#7b7ba4', o: '#acacb4',
};
const [WIDE, TALL] = [80, 64];
const HIM = letters(asset('trainers/lance.png'), INKS);
/** His middle in a picture of him. */
const MIDDLE = 40;
const blank = () => Array.from({ length: TALL }, () => Array(WIDE).fill('.'));
const put = (cell, x, y, ink) => { if (cell[y]?.[x] !== undefined) cell[y][x] = ink; };

/** His head from behind: the hair he has, down to his collar. */
function head(cell, middle, top = 2) {
  for (let y = 2; y < 13; y += 1) for (let x = 20; x < 41; x += 1) if (HIM[y][x] !== '.' && !(y > 9 && 'fgi'.includes(HIM[y][x]))) put(cell, middle + x - 31, top + y - 2, HIM[y][x]);
  // No face: hair, in points, as far as his collar.
  const NAPE = ['.dabbeebbeebbaaad.', '.daabbebbebbaaadd.', '..dabbabbabaaadd..', '..daabaabaaadadd..', '...dadaadaadad....'];
  NAPE.forEach((row, y) => [...row].forEach((ink, x) => { if (ink !== '.') put(cell, middle + x - 9, top + y + 9, ink); }));
}
/** The back of his cape: from his collar out, and each row of it so far over as the wind has it. */
function cape(cell, middle, { foot = 57, blown = 0, wide = 15, phase = 0 }) {
  const over = (y) => {
    const down = (y - 15) / (foot - 15);
    return down ** 2 * blown + Math.sin(down * 5 + phase) * down * (1.2 + Math.abs(blown) * 0.09);
  };
  const half = (y) => {
    const down = (y - 15) / (foot - 15);
    return y < 19 ? 7 + (y - 15) * 1.6 : 12.4 + (wide - 12.4) * down + Math.abs(blown) * 0.18 * down;
  };
  const hem = (x) => foot - Math.round(Math.abs(Math.sin((x - middle) * 0.42 + phase)) * 3) - Math.round(Math.abs(blown) * 0.12);
  const inside = (x, y) => y >= 15 && y <= hem(x) && Math.abs(x - middle - over(y)) <= half(y);
  for (let y = 14; y < TALL; y += 1) {
    for (let x = 0; x < WIDE; x += 1) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y + 1) || !inside(x, y - 1);
      // Folds, from his shoulders to the hem of it, opening as they go.
      const across = (x - middle - over(y)) / half(y);
      const fold = (across * 3.1 + 0.18 + Math.sin(y * 0.09 + phase) * 0.12) % 1;
      const at = fold < 0 ? fold + 1 : fold;
      put(cell, x, y, edge ? 'f' : at < 0.14 ? 'f' : at < 0.3 ? 'n' : at < 0.52 ? 'm' : 'i');
    }
  }
  // Its collar stands up round the back of his neck.
  ['..ffffffffffff..', '.fimmnnnnnmmiif.', 'fiimmmnnmmmiiiif', 'fiiiiiiiiiiiiiif'].forEach((row, y) => [...row].forEach((ink, x) => { if (ink !== '.') put(cell, middle + x - 8, 13 + y, ink); }));
}
function boots(cell, middle) {
  for (const [left, from] of [[-11, 16], [2, 16]]) for (let y = 53; y < 63; y += 1) for (let x = from; x < 26; x += 1) if (HIM[y][x] !== '.') put(cell, middle + left + x - from, y, HIM[y][x]);
}
/** A corner of his cape that the wind has thinned to nothing leaves a dot of itself beyond it. */
function loose(cell) {
  const inked = (x, y) => (cell[y]?.[x] ?? '.') !== '.';
  const alone = (x, y) => [-1, 0, 1].every((down) => [-1, 0, 1].every((across) => (across === 0 && down === 0) || !inked(x + across, y + down)));
  cell.forEach((row, y) => row.forEach((_, x) => { if (inked(x, y) && alone(x, y)) row[x] = '.'; }));
}
function back(wind) {
  const cell = blank();
  boots(cell, MIDDLE);
  cape(cell, MIDDLE, wind);
  head(cell, MIDDLE);
  loose(cell);
  return cell;
}
/** Him as he is, facing you, in a wider picture. */
function faces() {
  const cell = blank();
  HIM.forEach((row, y) => row.forEach((ink, x) => { if (ink !== '.') put(cell, x + 9, y, ink); }));
  return cell;
}

const cells = [back({}), back({ phase: 1.1, blown: 2 }), back({ phase: 2.2, blown: 5 }), back({ phase: 0.6, blown: 14, wide: 17 }), back({ phase: 2.4, blown: 18, wide: 18 }), back({ phase: 1.2, blown: 27, wide: 20 }), faces()];
const into = picture(WIDE * cells.length, TALL);
cells.forEach((rows, cell) => rows.forEach((row, y) => row.forEach((ink, x) => {
  if (ink === '.' || ink === undefined) return;
  into.data.set([1, 3, 5].map((at) => Number.parseInt(INKS[ink].slice(at, at + 2), 16)).concat(255), (y * into.width + cell * WIDE + x) * 4);
})));
write(asset('trainers/lance-turned.png'), into);

/**
 * The shadow of his dragon, flying up the field away from you: points of its outline, in
 * hundredths of a wing out from the middle of it and up from there, and then laid down on
 * grass that is seen from the side. Horns, a neck, fingers to its wings and a barb to its
 * tail: without all four of them it was a bird, and then a ship.
 */
const [LONG, DEEP] = [200, 112];
const LIES = 0.62;
const WING = [[5, 16], [14, 27], [30, 44], [41, 55], [42, 65], [47, 56], [62, 53], [80, 40], [93, 22], [100, -4], [88, 3], [79, -26], [69, -4], [58, -38], [47, -10], [35, -44], [25, -16], [10, -26], [5, -24]];
const HEAD = [[0, 90], [4, 87], [5, 80], [8.5, 75], [13, 68], [20, 54], [11, 62], [7, 64], [4.5, 57], [5, 40], [8, 22], [11, 8], [10, -14], [7, -30], [13, -40], [16, -52], [9, -46], [4, -38], [0, -36]];
const TAIL = Array.from({ length: 21 }, (_, at) => { const y = -30 - at * 2; return [Math.sin(at / 3.6) * 7, y, 5.6 * (1 - at / 29)]; });
const BARB = [[0, 6], [9, 1], [1, -18], [-9, 1]];
const within = (shape, x, y) => shape.reduce((is, [ax, ay], at) => { const [bx, by] = shape[(at + 1) % shape.length]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !is : is; }, false);
function dragon(out) {
  // In, its wings are nearer to it, and swept back.
  const wing = WING.map(([x, y]) => [x * (0.58 + 0.42 * out), y - (1 - out) * 26 * (x / 100) ** 1.6]);
  const [tipX, tipY] = TAIL.at(-1);
  return (across, up) => within(wing, Math.abs(across), up) || within(HEAD, Math.abs(across), up)
    || TAIL.some(([x, y, wide]) => Math.hypot(across - x, up - y) < wide) || within(BARB, across - tipX, up - tipY);
}
const beats = [1, 0.72, 0.4, 0].map(dragon);
const shadow = picture(LONG * beats.length, DEEP);
beats.forEach((is, cell) => {
  for (let y = 0; y < DEEP; y += 1) for (let x = 0; x < LONG; x += 1) {
    if (is(x + 0.5 - LONG / 2, (DEEP / 2 - y - 0.5) / LIES)) shadow.data.set([24, 40, 48, 255], (y * shadow.width + cell * LONG + x) * 4);
  }
});
write(asset('trainers/lance-dragon.png'), shadow);
