// Draws TEAM PLANET being scarecrows by GARDENER IVY's beans
// (`src/game/world/planetScarecrows.ts`): every pixel is this file's.
//
//   node scripts/draw-planet-scarecrows.mjs
//
// Writes `public/assets/planet-scarecrows.png`, 32x48 cells, the foot of the pole
// at the bottom middle of each. VENUS's row and then PLUTO's, and along each:
//   0, 1  nobody is looking: leaning on the pole, and a scratch at the nose
//   2-4   a scarecrow, looking left, at you, and right
//   5     found out
// And under them, with nobody on it:
//   0     the pole, once whoever was on it has run for it (`planetCreep.ts`)
//   1     GARDENER IVY's scarecrow at home, which is that pole (`src/game/base/ivysScarecrow.ts`)
import { asset, dots, hat, oval, part, picture, write } from './planet-ink.mjs';

const [WIDE, HIGH] = [32, 48];
const out = picture(WIDE * 6, HIGH * 3);
const copy = (from, column, row) => {
  for (let y = 0; y < HIGH; y += 1) from.data.copy(out.data, ((row * HIGH + y) * out.width + column * WIDE) * 4, y * WIDE * 4, (y + 1) * WIDE * 4);
};
const flat = { lit: 1, shade: 1 };
const WOOD = { k: '#3c2418', b: '#a07048', c: '#c89868' };
const STRAW = { k: '#5c3810', y: '#f8d030', Y: '#c08818', l: '#fff4a8' };
const GLOVE = { k: '#38304c', w: '#ffffff', e: '#e8e4f4' };
const BOOT = { k: '#181020', o: '#48404c' };
const FACES = {
  left: ['wk..wk..', 'wk..wk..', '........', '..kk....'],
  you: ['.wk.wk..', '.wk.wk..', '........', '...kk...'],
  right: ['..kw..kw', '..kw..kw', '........', '....kk..'],
  aghast: ['ww...ww.', 'wk...kw.', 'ww...ww.', '..kkk...', '..krk...', '..kkk...'],
  shut: ['........', '.kk.kk..', '........', '...kk...'],
};
// Straw where a sleeve, a leg or a hat ends: pushed in by hand, and coming out again.
const TUFT = { left: ['..y.', 'yYk.', '.yYk', 'yYk.', '..y.'], right: ['.y..', '.kYy', 'kYy.', '.kYy', '.y..'], down: ['kYkYk', 'YyYyY', 'y.Y.y'] };

/** The pole, from so far down the picture, and the bar their arms are along. */
const BAR = 23;
const pole = (one, top) => {
  for (let y = top; y < HIGH; y += 1) dots(one, 14, y, [y === HIGH - 1 ? '.kk.' : 'kcbk'], WOOD);
  dots(one, 1, BAR, [`.${'k'.repeat(28)}.`, `k${'c'.repeat(28)}k`, `k${'b'.repeat(28)}k`, `.${'k'.repeat(28)}.`], WOOD);
};
/** The straw out of the ends of the sleeves, and a glove hung on each. */
const cuffs = (one) => {
  dots(one, 1, 21, TUFT.left, STRAW);
  dots(one, 27, 21, TUFT.right, STRAW);
  dots(one, 0, 27, ['.kk.', 'kwek', 'kwek', '.kk.'], GLOVE);
  dots(one, 28, 27, ['.kk.', 'kwek', 'kwek', '.kk.'], GLOVE);
};
const strawHat = (one, up = 0) => {
  hat(one, 16, 7.2 - up, 4.8, 0.62);
  dots(one, 8, 11 - up, ['.y', 'Y.', 'y.'], STRAW);
  dots(one, 22, 9 - up, ['y.', '.Y', '.y'], STRAW);
};

const crow = (who, pose) => {
  const one = picture(WIDE, HIGH);
  const hair = who === 0 ? 'pink' : 'teal';
  const posing = pose !== 'lean' && pose !== 'scratch';
  const up = pose === 'aghast' ? 1 : 0;
  // Nobody's arms are along the bar while nobody is looking.
  pole(one, 12);
  // Legs off the ground, either side of it.
  for (const [x, flip] of [[9, false], [18, true]]) {
    part(one, [[x, 34], [x + 5, 34], [x + 5, 41], [x, 41]], 'cloth', flat);
    dots(one, x, 39, [TUFT.down[0], TUFT.down[1]], STRAW);
    dots(one, flip ? x : x - 1, 41, flip ? ['kkkk..', 'kookk.', 'kkkkkk'] : ['..kkkk', '.kkook', 'kkkkkk'], BOOT);
  }
  // Arms: along the bar with a glove at the end, or down.
  if (posing) {
    part(one, [[3, 21], [29, 21], [29, 27], [22, 28], [10, 28], [3, 27]], 'cloth', flat);
    cuffs(one);
  }
  if (who === 0) part(one, [[11, 11], [21, 11], [23, 16], [22, 23], [19, 21], [13, 21], [10, 23], [9, 16]], hair, flat);
  else part(one, oval(16, 13.8, 6.6, 5.4), hair, flat);
  // Bodies, with the P and a patch somebody has sewn on for the look of the thing.
  part(one, [[11, 19], [21, 19], [22, 24], [22, 36], [10, 36], [10, 24]], 'cloth', flat);
  dots(one, 13, 22, ['yyyyy.', 'yy.yyY', 'yyyyY.', 'yyY...', 'yyY...']);
  dots(one, who === 0 ? 17 : 11, 30, ['kkkkk', 'klrlk', 'krlrk', 'kkkkk'], { k: '#581c40', l: '#f8c8a0', r: '#d04848' });
  if (!posing) {
    // Hands: on her hip and at the pole; and his at his nose, or nothing in particular.
    part(one, [[6, 21], [11, 20], [11, 25], [8, 29], [5, 28]], 'cloth', flat);
    dots(one, 6, 28, ['.kk.', 'kwek', 'kwek', '.kk.'], GLOVE);
    if (pose === 'scratch') {
      part(one, [[21, 20], [26, 22], [25, 27], [20, 26]], 'cloth', flat);
      dots(one, 20, 16, ['.kk.', 'kwek', 'kwek', '.kk.'], GLOVE);
    } else {
      part(one, [[21, 20], [26, 21], [27, 28], [24, 29], [21, 25]], 'cloth', flat);
      dots(one, 23, 28, ['.kk.', 'kwek', 'kwek', '.kk.'], GLOVE);
    }
  }
  part(one, oval(16, 14.3, 5.2, 5), 'skin', flat);
  const look = { lean: who === 0 ? 'right' : 'shut', scratch: who === 0 ? 'right' : 'left' }[pose] ?? pose;
  dots(one, 12, look === 'aghast' ? 12 : 13, FACES[look]);
  // Two round red cheeks, as a scarecrow has. Both of them have been painted by PLUTO.
  dots(one, 11, 17, ['r'], { r: '#e05858' });
  dots(one, 20, 17, ['r'], { r: '#e05858' });
  // She is not having this; he is only sorry.
  if (who === 0 && look !== 'aghast') dots(one, { left: 13, you: 14, right: 15 }[look], 16, ['.kk.', 'k..k']);
  if (who === 1 && look !== 'aghast' && posing) dots(one, 22, 11, ['.b.', '.b.', 'bwb', 'bbb']);
  strawHat(one, up);
  return one;
};
/** What is left of either of them: a pole in a hat. */
const left = () => {
  const one = picture(WIDE, HIGH);
  pole(one, 10);
  cuffs(one);
  strawHat(one);
  return one;
};
/** IVY has put a flour sack on it, and a face, and he is delighted to be here. */
const SACK = { k: '#5c3810', s: '#e8c890', S: '#c89868', r: '#e05858', g: '#48a060', G: '#2c6c48', w: '#f8f0d8' };
const ivys = () => {
  const one = left();
  dots(one, 4, 21, ['kkkkkkkkkkkkkkkkkkkkkkkk', 'gwggwggwggwggwggwggwggwg', 'gwggwggwggwggwggwggwggwg', 'wwwwwwwwwwwwwwwwwwwwwwww', 'gwggwggwggwggwggwggwggwg', 'GwGGwGGwGGwGGwGGwGGwGGwG', 'kkkkkkkkkkkkkkkkkkkkkkkk'], SACK);
  for (let y = 27; y < 37; y += 1) dots(one, 9, y, [y % 4 === 0 ? 'kwwwwwwwwwwwwk' : 'kgwggwggwggwGk'], SACK);
  dots(one, 9, 37, ['kkkkkkkkkkkkkk'], SACK);
  for (const x of [10, 14, 18]) dots(one, x, 38, TUFT.down, STRAW);
  dots(one, 9, 10, ['.kkkkkkkkkkkk.', 'kssssssssssssk', 'ksssssssssssSk', 'ksskksssskksSk', 'ksskksssskksSk', 'krrssssssssrrk', 'krskssssssksrk', '.ksskkkkkksSk.', '..kssssssSSk..', '...kkkkkkkk...'], SACK);
  dots(one, 11, 19, ['rrrrrrrrrr', '.rrrrrrrr.'], SACK);
  strawHat(one);
  return one;
};
[0, 1].forEach((who) => ['lean', 'scratch', 'left', 'you', 'right', 'aghast'].forEach((pose, column) => copy(crow(who, pose), column, who)));
copy(left(), 0, 2);
copy(ivys(), 1, 2);
write(asset('planet-scarecrows.png'), out);
