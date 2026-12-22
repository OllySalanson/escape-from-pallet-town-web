// Draws BLUE as he stands behind his Pokemon for the whole of a fight, and the
// POKeDEX he does not look up from (`src/game/feel/blueWatches.ts` says when he
// does which, `src/game/ui/BlueWatches.ts` draws it).
//
//   node scripts/draw-blue-watching.mjs
//
// Writes `public/assets/trainers/blue-watching.png`, eight pictures of him in a
// row, 64x64 each, and `public/assets/trainers/blue-pokedex.png`, five of the
// POKeDEX, 16x16 each. He is `public/assets/trainers/blue.png`, FireRed's own
// picture as `cut-frlg-trainer-pics.mjs` cut it, with his face, his arms and
// what he is holding drawn over here in that picture's own colours. The
// POKeDEX is this file's.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { asset, picture, write } from './planet-ink.mjs';

/** His picture's own colours, and then the POKeDEX's and a bead of sweat's. */
const INKS = {
  k: '#6a4a4a', a: '#000000', b: '#dea44a', c: '#c57b08', d: '#eeb494', e: '#c58b6a', f: '#c5cdb4', g: '#ffdecd', h: '#ffffff',
  i: '#314152', j: '#6a7b83', l: '#d5525a', m: '#9c6aac', n: '#735283', o: '#cd8bff',
  R: '#e83038', D: '#981020', L: '#ff8878', B: '#3890e8', C: '#a8f0ff', G: '#484858', S: '#50a0f0', Q: '#1c4890', p: '#ffb8a8',
};
const SIZE = 64;

/** A picture as rows of letters, so what is drawn over it is read beside it. */
function letters(path) {
  const file = readFileSync(path);
  let body = Buffer.alloc(0);
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
    if (file.toString('ascii', at + 4, at + 8) === 'IDAT') body = Buffer.concat([body, file.subarray(at + 8, at + 8 + file.readUInt32BE(at))]);
  }
  const raw = inflateSync(body);
  const wide = SIZE * 4;
  const rows = [];
  let above = Buffer.alloc(wide);
  for (let y = 0; y < SIZE; y += 1) {
    const kind = raw[y * (wide + 1)];
    const row = Buffer.from(raw.subarray(y * (wide + 1) + 1, (y + 1) * (wide + 1)));
    for (let i = 0; i < wide; i += 1) {
      const [left, up, corner] = [i > 3 ? row[i - 4] : 0, above[i], i > 3 ? above[i - 4] : 0];
      const guess = left + up - corner;
      const [toLeft, toUp, toCorner] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
      const paeth = toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner;
      row[i] = (row[i] + [0, left, up, (left + up) >> 1, paeth][kind]) & 255;
    }
    const named = Object.fromEntries(Object.entries(INKS).map(([letter, hex]) => [hex, letter]));
    rows.push([...Array(SIZE).keys()].map((x) => (row[x * 4 + 3] === 0 ? '.' : named[`#${row.subarray(x * 4, x * 4 + 3).toString('hex')}`])));
    above = row;
  }
  return rows;
}

const HIM = letters(asset('trainers/blue.png'));
const copy = (rows) => rows.map((row) => [...row]);
/** Letters over him: a full stop leaves what is there and an underscore takes it away. */
function over(him, left, top, rows) {
  rows.forEach((row, y) => [...row].forEach((ink, x) => {
    if (ink !== '.' && him[top + y]?.[left + x] !== undefined) him[top + y][left + x] = ink === '_' ? '.' : ink;
  }));
  return him;
}
/** The whole of his head this much lower, over his collar. */
function nod(him, by) {
  const was = copy(him);
  for (let y = 23 + by; y >= 0; y -= 1) {
    for (let x = 23; x < 48; x += 1) {
      const from = was[y - by]?.[x] ?? '.';
      if (from !== '.' || y < 24) him[y][x] = from;
    }
  }
  return him;
}
/** An arm or a leg of somebody: skin round a bent line, lit from above and lined. */
function limb(him, points, wide = 2.1) {
  const near = (x, y) => Math.min(...points.slice(1).map(([bx, by], at) => {
    const [ax, ay] = points[at];
    const along = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    return Math.hypot(x - ax - along * (bx - ax), y - ay - along * (by - ay));
  }));
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const off = near(x, y);
      if (off > wide + 1) continue;
      if (off > wide) {
        if (him[y][x] !== 'b' && him[y][x] !== 'c') him[y][x] = near(x + 1, y + 1) < off ? 'k' : 'a';
        else him[y][x] = 'k';
      } else him[y][x] = near(x - 1, y - 1) > wide ? 'g' : near(x + 1, y + 1) > wide ? 'e' : 'd';
    }
  }
  return him;
}
/** His hand open, and the purple band on the wrist of one of them. */
const HAND = ['.g.g.g.', 'kgkgkgk', 'kgggggk', 'kgddddk', '.kdddk.', '..kkk..'];
const hand = (him, x, y) => over(him, x - 3, y - 4, HAND);
const band = (him, x, y) => over(him, x - 2, y, ['knmmk', 'knnmk']);

/** Without the arm he holds out and the one at his hip. */
function armless(him) {
  over(him, 12, 24, Array(9).fill('_'.repeat(17)));
  over(him, 28, 24, [
    '___aaaaijja_', '__aiiiijjiia', '_aijjjjiiiia', '_aijjiiiiiia', '_aijiiiiiiia', '_aiiiiiiiia_', '_ajjiijjiia_', '_ajjjiiiiia_', '_aiiiiiiia__',
  ]);
  over(him, 37, 31, ['_____', '_____', '_____', '_____']);
  return him;
}

/** The POKeDEX, shut in on itself like a book, its lens at the top. */
const DEX = [
  '.aaaaaaaa.',
  'aLLLRRRRDa',
  'aLCCBRLRDa',
  'aRCBBRRRDa',
  'aRBBQRRRDa',
  'aRRRRRRRDa',
  'aDDDDDDDDa',
  'aLRRRRRRDa',
  'aRRGGGGRDa',
  'aRRGGGGRDa',
  'aRRRRRRRDa',
  'aDDDDDDDDa',
  '.aaaaaaaa.',
];

/** Eyes on what he is reading, by the light of it. */
function reads(lit) {
  const him = copy(HIM);
  // The ball is in his bag: what is in his hand is the POKeDEX.
  over(him, 16, 24, ['_______', '_______', '________', '_______', '_______', '_______', '_______', '_________', '_________']);
  over(him, 28, 18, ['.dd...dd.', 'kaak.kaak']);
  over(him, 30, 21, ['....k.', '.kkkd.']);
  if (lit) over(him, 28, 20, ['.pp......', '.p.......']);
  nod(him, 1);
  over(him, 13, 18, DEX);
  // The light of its screen, on his side of it.
  over(him, 23, 19, (lit ? ['C', 'hC', 'hC', 'hCC', 'hC', 'hC', 'C'] : ['.', 'C', 'C', 'hC', 'C', 'C', '.']));
  over(him, 20, 26, ['.kkk.', 'kgggk', 'kgddk', 'kgggk', 'kddk.', '.kk..']);
  return him;
}

/** The first time he looks at you. */
function looks() {
  const him = copy(HIM);
  over(him, 16, 24, ['_______', '_______', '________', '_______', '_______', '_______', '_______', '_________', '_________']);
  over(him, 27, 16, ['.kk...kk.', 'khhd.dhhk', 'khagggahk', 'khhgggddk'.replace('ddk', 'hhk')]);
  // An "o" of a mouth, and a chin under it.
  over(him, 29, 20, ['gggggd', 'ggaagd', 'kgaad.', '.dggd.']);
  over(him, 13, 23, DEX);
  over(him, 20, 26, ['.kkk.', 'kgggk', 'kgddk', 'kgggk', 'kddk.', '.kk..']);
  return him;
}

const WIDE_EYES = ['kk.....kk', 'hhh..dhhh', 'hahgg.hah', 'hhhgg.hhh'];
/** Both hands after it, one up and one down. */
function fumbles(leftUp) {
  const him = armless(copy(HIM));
  over(him, 28, 16, WIDE_EYES);
  over(him, 29, 20, ['ggggg.', 'gaaaad', 'dallad', '.daad.']);
  const [left, right] = leftUp ? [19, 30] : [30, 19];
  limb(him, [[31, 28], [25, 32], [20, left + 3]]);
  band(him, 20, left + 1);
  hand(him, 19, left);
  limb(him, [[38, 28], [43, 32], [47, right + 3]]);
  hand(him, 48, right);
  return him;
}

/** Hands in his hair. */
function beaten() {
  const him = armless(copy(HIM));
  over(him, 28, 16, WIDE_EYES);
  over(him, 29, 20, ['gaaaag', 'gaaaad', 'dallad', '.allad']);
  limb(him, [[31, 28], [22, 23], [25, 14]]);
  hand(him, 26, 12);
  limb(him, [[38, 28], [47, 23], [44, 14]]);
  hand(him, 43, 12);
  return him;
}

/** As he was before any of it, but for the bead of sweat. */
const pretends = () => over(copy(HIM), 43, 14, ['..Q..', '..S..', '.QSQ.', 'QSCSQ', 'QCSSQ', '.QQQ.']);

/** What it is turned a quarter round, once for each time. */
const turned = (rows, times) => (times === 0 ? rows : turned([...rows[0]].map((_, x) => rows.map((row) => row[x]).reverse().join('')), times - 1));
/** On the ground on its back, open, and its screen gone dark. */
const DROPPED = ['aaaaaaaaaaaaaa', 'aLRRRRDDLRRRRa', 'aRGGGGDDRCBRDa', 'aRGhGGDDRBQRDa', 'aRGGhGDDRRRRDa', 'aDDDDDDDDDDDDa', '.aaaaaaaaaaaa.'];

function sheet(cells, size) {
  const into = picture(size * cells.length, size);
  cells.forEach((rows, cell) => rows.forEach((row, y) => [...row].forEach((ink, x) => {
    if (ink === '.' || ink === undefined) return;
    const hex = INKS[ink];
    into.data.set([1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)).concat(255), (y * into.width + cell * size + x) * 4);
  })));
  return into;
}
/** In the middle of a cell, or on the floor of it. */
function seated(rows, size, floor = false) {
  const left = ' '.repeat(Math.floor((size - rows[0].length) / 2)).replaceAll(' ', '.');
  const top = floor ? size - rows.length : Math.floor((size - rows.length) / 2);
  return [...Array(top).fill(''), ...rows.map((row) => left + row)];
}

write(asset('trainers/blue-watching.png'), sheet([reads(false), reads(true), looks(), copy(HIM), fumbles(true), fumbles(false), beaten(), pretends()], SIZE));
write(asset('trainers/blue-pokedex.png'), sheet([0, 1, 2, 3].map((times) => seated(turned(DEX, times), 16)).concat([seated(DROPPED, 16, true)]), 16));
