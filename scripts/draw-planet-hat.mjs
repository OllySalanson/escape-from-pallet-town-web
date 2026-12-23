// Draws the little girl's SUN HAT as TEAM PLANET's MEOWTH wears it, and the picnic
// it was left at (`src/game/world/planetHat.ts`): every pixel is this file's. The
// hat is its icon's own colours, and a great deal too big for a MEOWTH.
//
//   node scripts/draw-planet-hat.mjs
//
// Writes `public/assets/planet-hat.png`, nine 32x32 cells in a row. The first six
// go over MEOWTH's own walking art (`public/assets/followers/`), pixel for pixel:
//   0 to 3  the hat on it, looking down, up, left and right: down over both its eyes
//   4, 5    the hat on the ground, and the end of a tail out of the back of it, this way and that
//   6       the picnic, in the middle of the cell: a rug a tile across and two down, with its lunch on it
//   7       and with the sandwich gone
//   8       the sandwich, which is what MEOWTH goes home with
import { asset, dots, picture, write } from './planet-ink.mjs';

const CELL = 32;
const out = picture(CELL * 9, CELL);
const draw = (cell, x, y, rows, inks) => dots(out, cell * CELL + x, y, rows, inks);

const STRAW = { k: '#181010', A: '#f0d890', B: '#d8b060', E: '#a8803c', C: '#d94848', D: '#a83030' };
const FRONT = [
  '......kkkkkkkk......',
  '.....kAAAAABBBk.....',
  '....kAAABBBBBBBk....',
  '....kAABBBBBBBBk....',
  '....kAABBBBBBBBk....',
  '....kCCCCCCCCCDk....',
  '....kCCCCCCCCDDk....',
  '..kkAAAAAAAAAAAAkk..',
  '.kAAAABBBBBBBBBBBEk.',
  'kAABBBBBBBBBBBBBBBEk',
  'kEEEEEEEEEEEEEEEEEEk',
  '.kkkkkkkkkkkkkkkkkk.',
];
// From behind, the knot of its ribbon, and the ends of it.
const BACK = FRONT.map((row, y) => (y === 5 ? '....kCCCCDDCCCDk....' : y === 6 ? '....kCCCDCCDCDDk....' : y === 7 ? '..kkAAAACDDCAAAAkk..' : y === 8 ? '.kAAAABCDBBDCBBBBEk.' : row));
const SIDE = [
  '.....kkkkkkk......',
  '....kAAAABBBk.....',
  '...kAAABBBBBBk....',
  '...kAABBBBBBBk....',
  '...kAABBBBBBBk....',
  '...kCCCCCCCCDkkk..',
  '...kCCCCCCCDDkCDk.',
  '.kkAAAAAAAAAAkDCk.',
  'kAAABBBBBBBBBBkEk.',
  'kABBBBBBBBBBBBBBEk',
  'kEEEEEEEEEEEEEEEEk',
  '.kkkkkkkkkkkkkkkk.',
];
const flipped = (rows) => rows.map((row) => [...row].reverse().join(''));
draw(0, 5, 11, FRONT, STRAW);
draw(1, 5, 7, BACK, STRAW);
draw(2, 2, 9, SIDE, STRAW);
draw(3, 12, 9, flipped(SIDE), STRAW);

// Lying there, and not quite all of it hat.
const TAIL = { k: '#181010', b: '#98481c', c: '#c87830', d: '#f0d880', e: '#d8a840' };
const CURL = [
  ['.kkkk.', 'kccbbk', 'kbkkbk', '.k.kbk', '...kdk', '..kdek', '.kdek.', 'kdek..'],
  ['..kkkk', '.kccbk', '.kbkbk', '.kkkbk', '..kbdk', '..kdek', '.kdek.', 'kdek..'],
];
CURL.forEach((curl, way) => {
  draw(4 + way, 20, 17 - way, curl, TAIL);
  draw(4 + way, 5, 18, FRONT, STRAW);
});

// The rug, and lunch.
const RUG = { r: '#c84848', R: '#a03038', p: '#f0a0a0', w: '#fff4ec', f: '#e8d8cc', k: '#702028' };
for (const cell of [6, 7]) {
  for (let y = 2; y < 31; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const edge = x === 0 || x === 15 || y === 2 || y === 30;
      const [across, down] = [Math.floor((x + 1) / 3) % 2 === 0, Math.floor((y + 1) / 3) % 2 === 0];
      const fringe = (y === 2 || y === 30) && x % 2 === 0;
      draw(cell, 8 + x, y, [edge ? (fringe ? 'w' : 'k') : across && down ? 'r' : across || down ? 'p' : 'w'], RUG);
    }
  }
}
const LUNCH = { k: '#3c2418', a: '#70482c', b: '#a07048', c: '#c89868', d: '#e8c898', w: '#ffffff', g: '#b8b4cc', G: '#686480', r: '#d83838', R: '#982028', l: '#58a848', y: '#f8d030', s: '#f8dcb0' };
const BASKET = [
  '...kkkkkk...',
  '..kbkkkkbk..',
  '.kbk....kbk.',
  'kkkkkkkkkkkk',
  'kdcdcdcdcdck',
  'kcbcbcbcbcbk',
  'kbcbcbcbcbak',
  'kcbcbcbcbcak',
  '.kaaaaaaaak.',
  '..kkkkkkkk..',
];
const PLATE = ['..GGGGGGGG..', '.GwwwwwwwwG.', 'GwwwwwwwwwgG', 'GgwwwwwwwggG', '.GggggggggG.', '..GGGGGGGG..'];
const SANDWICH = ['....kk....', '...kssk...', '..ksssdk..', '.kssssddk.', 'kllllllllk', 'kyryryryrk', 'kddddddcck', '.kkkkkkkk.'];
const CRUMBS = ['d...c', '..d..'];
const APPLE = ['..kl', '.kak.', 'krrRk', 'krrRk', '.kkk.'];
for (const cell of [6, 7]) {
  draw(cell, 10, 3, BASKET, LUNCH);
  draw(cell, 10, 21, PLATE, LUNCH);
  draw(cell, 17, 14, APPLE, LUNCH);
}
draw(6, 11, 16, SANDWICH, LUNCH);
draw(8, 11, 12, SANDWICH, LUNCH);
draw(7, 13, 23, CRUMBS, LUNCH);
write(asset('planet-hat.png'), out);
