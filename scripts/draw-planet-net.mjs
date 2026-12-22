// Draws TEAM PLANET's net (`src/game/world/planetNet.ts`): every pixel is this file's.
//
//   node scripts/draw-planet-net.mjs
//
// Writes `public/assets/planet-net.png`, ten cells of 48x48, the two of them stood
// side by side along the bottom of each:
//   0  held up over their heads, and 6 the two poles it is held up on
//   1  in the air, thrown
//   2  come down on them; and 3 the same with somebody trying to get out of it
//   4  pegged out flat, for a trampoline; and 5 with somebody landing on it
//   7  round the S.S. ANNE's bell (its picture is `draw-errand-icons.mjs`'s), and
//      8 and 9 the bell further and further off, which is all there is to see of it
import { ROPE, asset, dots, mesh, oval, picture, write } from './planet-ink.mjs';

const CELL = 48;
const out = picture(CELL * 10, CELL);
const INK = { ...ROPE, p: '#70482c', q: '#c89868', g: '#6c6880', h: '#c8c4dc' };
const net = (cell, on, how) => mesh(out, { left: cell * CELL, top: 0, width: CELL, height: CELL }, on, how);
const pole = (cell, x, top, bottom) => {
  for (let y = top; y <= bottom; y += 1) dots(out, cell * CELL + x, y, ['kqpk'], INK);
  dots(out, cell * CELL + x, top - 1, ['.kk.'], INK);
};
const weight = (cell, x, y) => dots(out, cell * CELL + x, y, ['.kk.', 'khgk', 'kggk', '.kk.'], INK);

// Held up: slung between the tops of the poles, all of it sagging in the middle.
const sag = (x) => 9 * (1 - ((x - 24) / 19) ** 2);
net(0, (x, y) => x > 5 && x < 43 && y > 5 + sag(x) * 0.35 && y < 11 + sag(x), { gap: 5, dense: true });
pole(6, 3, 3, 40);
pole(6, 41, 3, 40);
// Thrown: spread as wide as it goes, and the weights flying out at the corners of it.
net(1, oval(24, 24, 22, 9), { gap: 6, dense: true });
[[1, 22], [43, 22], [10, 31], [34, 31]].forEach(([x, y]) => weight(1, x, y));
// Down on the pair of them, and struggled in.
const over = (lean) => (x, y) => y > 18 && y < 47 && Math.abs(x - 24 - lean * ((47 - y) / 28)) < 8 + 13.5 * Math.sqrt(Math.min(1, (y - 18) / 17));
for (const [cell, lean] of [[2, -2], [3, 3]]) {
  net(cell, over(lean), { across: lean });
  [1, 12, 31, 42].forEach((x) => weight(cell, x + (x === 1 ? 0 : x === 42 ? 1 : 0), 43));
}
// Pegged out: four pegs, and the net tight between them.
for (const [cell, dip] of [[4, 0], [5, 5]]) {
  net(cell, (x, y) => ((x - 24) / 22) ** 2 + ((y - 37 - dip * Math.max(0, 1 - Math.abs(x - 24) / 18)) / 5.6) ** 2 <= 1, { gap: 5, dense: true });
  [[0, 33], [44, 33], [6, 41], [38, 41]].forEach(([x, y]) => dots(out, cell * CELL + x, y, ['kkkk', 'kqpk', 'kqpk', '.kk.'], INK));
}
// The bell in it, drawn up to the rope at the top.
const BELL = { k: '#241f2e', a: '#8f6131', b: '#c08a4e', c: '#5a3b22', d: '#f6c45a', e: '#fde7a0', f: '#e8962e', g: '#b5641b', h: '#4a2a14' };
// Round at the bottom, tied at the neck, and the ends of it sticking up.
const bag = (x, y) => (y > 16 ? ((x - 24) / 11.5) ** 2 + ((y - 25) / 10.5) ** 2 <= 1 : y > 12 && Math.abs(x - 24) < 2.4 + Math.max(0, 15 - y) * 1.3);
net(7, bag, { gap: 5, dense: true });
dots(out, 7 * CELL + 16, 16, [
  '......kkkk......',
  '.....kaaaak.....',
  '....kbbbbbbk....',
  '.....kkcckk.....',
  '.....kddddk.....',
  '....kdeeddfk....',
  '....kdedddfk....',
  '...kdeddddfgk...',
  '...kdeddddfgk...',
  '...kddddddfgk...',
  '..kddddddddfgk..',
  '..kfffffffffgk..',
  '..kggggggggggk..',
  '...kkkkhhkkkk...',
  '......khhk......',
  '.......kk.......',
], BELL);
// Two strands of it over the bell, or it is in front of the net and not in it.
for (let at = 0; at < 13; at += 1) {
  dots(out, 7 * CELL + 18 + at, 20 + Math.round(at * 0.7), ['b'], ROPE);
  dots(out, 7 * CELL + 30 - at, 20 + Math.round(at * 0.7), ['b'], ROPE);
}
dots(out, 8 * CELL + 19, 18, ['...kkkk...', '..kbbbbk..', '...kddk...', '..kdedfk..', '..kdedfk..', '.kdeddfgk.', '.kddddfgk.', 'kffffffggk', 'kkkkhhkkkk', '....kk....'], BELL);
dots(out, 9 * CELL + 21, 21, ['..kk..', '.kddk.', '.kdfk.', 'kddffk', 'kkkkkk'], BELL);
write(asset('planet-net.png'), out);
