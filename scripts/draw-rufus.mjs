// Draws SORE LOSER RUFUS for the fight over the CHAMPION BELT (`src/game/feel/rufusRefuses.ts`).
//
//   node scripts/draw-rufus.mjs
//
// Writes `public/assets/trainers/rufus.png`, the picture stood on the foe's side of the
// field as he challenges (`trainerFrontPics.ts`: 64x64, the size and manner of FireRed's
// own), and `rufus-refuses.png`, six in a row: with his nose in the air, having none of
// it, biting his nails, both hands in his hair, with no belt, and the belt on its own.
// His red hair, blue blazer and yellow cravat are his on the map (`characters/rich-boy.png`),
// and the belt is the one in the pack (`icons/champion-belt.png`), as big on him as it
// would be on a grown wrestler. Every pixel is this file's.
import { RAMPS, asset, dots, oval, part, picture, write } from './planet-ink.mjs';

Object.assign(RAMPS, {
  ginger: ['#5c1c14', '#a83820', '#e06838', '#f8a068'],
  blazer: ['#242048', '#4848a0', '#7078d8', '#a0b0f8'],
  shorts: ['#481820', '#982838', '#d04848', '#f08078'],
  sock: ['#484058', '#b0a8c0', '#f0ecf8', '#ffffff'],
  shoe: ['#281810', '#583420', '#885838', '#b88858'],
  strap: ['#401018', '#901c28', '#d03038', '#f07068'],
  plate: ['#6c4010', '#d09020', '#f8d048', '#fff8c0'],
});
const K = { k: '#281820', w: '#ffffff', r: '#a83048', p: '#e87888', s: '#f8c8a0', S: '#d08c68', y: '#f8d048', Y: '#d09020', o: '#6c4010', l: '#fff8c0', g: '#d03038', b: '#70b0f0', h: '#e06838', H: '#a83820' };
const small = { lit: 1, shade: 1 };

/** Red straps right round him, and a plate as big as his head. */
function belt(into, x, y, drop = 0) {
  part(into, [[x - 11, y - 3 + drop], [x + 11, y - 3 - drop], [x + 11, y + 4 - drop], [x - 11, y + 4 + drop]], 'strap', small);
  part(into, oval(x, y + 1, 9.5, 7.5), 'plate', { lit: 2, shade: 2 });
  dots(into, x - 4, y - 3, ['...o....', '..oyo...', 'ooolooo.', 'oylgglyo', '.oygggo.', '.oyyyyo.', 'oyo..oyo', '.o....o.'], K);
}

function legs(into, x, wide = 0) {
  for (const side of [-1, 1]) {
    const foot = x + side * (5 + wide);
    part(into, [[foot - 2.5, 49], [foot + 2.5, 49], [foot + 2.5, 54], [foot - 2.5, 54]], 'skin', small);
    part(into, [[foot - 3, 53], [foot + 3, 53], [foot + 3, 59], [foot - 3, 59]], 'sock', small);
    part(into, [[foot - 3.5, 58], [foot + 3.5, 58], [foot + 4 + side, 62.5], [foot - 4 + side, 62.5]], 'shoe', small);
  }
  part(into, [[x - 9, 41], [x + 9, 41], [x + 10 + wide, 50.5], [x + 1.4, 50.5], [x, 47], [x - 1.4, 50.5], [x - 10 - wide, 50.5]], 'shorts');
}
function body(into, x) {
  part(into, [[x - 8, 26], [x + 8, 26], [x + 10, 31], [x + 10, 44], [x - 10, 44], [x - 10, 31]], 'blazer', { lit: 2, shade: 3 });
  // The shirt, the cravat, and two gold buttons.
  dots(into, x - 4, 26, ['wwwyywww', '.wyyyyw.', '.wyYYyw.', '..yyyy..', '..yYYy..', '...yy...', '...Yy...'], K);
}
/** His head, `up` with his nose in the air, over a middle `x`: `face` goes on the front of it. */
function head(into, x, y, face, faceY) {
  part(into, oval(x, y - 1, 12, 11.5), 'ginger');
  part(into, oval(x - 10, y + 4, 3, 3.4), 'skin', small);
  part(into, oval(x + 10, y + 4, 3, 3.4), 'skin', small);
  part(into, oval(x, y + 3, 9.6, 8.8), 'skin');
  // A side parting, combed down hard for him.
  part(into, [[x - 11, y - 1], [x - 10, y - 9], [x - 2, y - 12.6], [x + 8, y - 10], [x + 11.6, y - 1], [x + 9.4, y + 1], [x + 8, y - 3.6], [x - 3.4, y - 6], [x - 7, y - 1], [x - 9.6, y + 1.6]], 'ginger', { lit: 2, shade: 2 });
  dots(into, x - 7, y + faceY, face, K);
}
const FACES = {
  smug: ['.kkk.....kkk..', 'k...k...k...k.', '..............', '..............', '....k......k..', '.....kkkkkk...'],
  refuses: ['kk..........kk', '..kkk....kkk..', '...kk....kk...', '..............', '...kkkkkkkk...', '..krrrrrrrrk..', '..krpppppprk..', '...krppprk....', '....kkkkk.....'],
  bites: ['..kk......kk..', '.k..........k.', '..wwk....wwk..', '..wkk....wkk..', '..www....www..', '..............', '..............'],
  aghast: ['.kk........kk.', '..www....www..', '.wwwww..wwwww.', '.wwkww..wwkww.', '..www....www..', '......kk......', '.....krrk.....', '.....krrk.....', '......kk......'],
  robbed: ['kk..........kk', '..k.k....k.k..', '...k......k...', '..k.k....k.k..', '..............', '..kk.kk.kk....', '.krrkrrkrrk...', '.krpprrpprk...', '..kkkkkkkk....'],
};
const arm = (into, points, hand) => {
  part(into, points, 'blazer', small);
  part(into, oval(...hand, 3, 3), 'skin', small);
};

/** As he challenges, and as he stands there after: hands on his hips, chin up. */
function smug(into, x) {
  legs(into, x);
  body(into, x);
  arm(into, [[x - 8, 27], [x - 9, 33], [x - 14, 36], [x - 10, 40], [x - 12, 42], [x - 19, 36], [x - 12, 28]], [x - 11, 41]);
  arm(into, [[x + 8, 27], [x + 9, 33], [x + 14, 36], [x + 10, 40], [x + 12, 42], [x + 19, 36], [x + 12, 28]], [x + 11, 41]);
  belt(into, x, 41);
  head(into, x, 14, FACES.smug, 2);
}
/** One arm straight out at whoever says he lost, a finger on the end of it. */
function refuses(into, x) {
  legs(into, x, 3);
  body(into, x);
  arm(into, [[x + 8, 27], [x + 9, 33], [x + 14, 36], [x + 10, 40], [x + 12, 42], [x + 19, 36], [x + 12, 28]], [x + 11, 41]);
  belt(into, x, 41, 1);
  part(into, [[x - 6, 27], [x - 6, 33], [x - 18, 33.6], [x - 18, 28.4]], 'blazer', small);
  part(into, [[x - 17, 27.4], [x - 17, 34], [x - 21, 34], [x - 22, 31.6], [x - 27, 31.4], [x - 27, 28.8], [x - 21, 28.4]], 'skin', small);
  head(into, x - 2, 14, FACES.refuses, 1);
}
function bites(into, x) {
  legs(into, x, -2);
  body(into, x);
  belt(into, x, 42, -1);
  head(into, x, 15, FACES.bites, 1);
  arm(into, [[x - 9, 28], [x - 12, 34], [x - 6, 34], [x - 3, 28], [x - 6, 26]], [x - 3, 25.5]);
  arm(into, [[x + 9, 28], [x + 12, 34], [x + 6, 34], [x + 3, 28], [x + 6, 26]], [x + 3, 25.5]);
  dots(into, x - 5, 23, ['.wkwk.kwkw.'], K);
  dots(into, x + 13, 8, ['..b..', '..b..', '.bwb.', 'bwwbb', 'bwbbb', '.bbb.'], K);
}
function aghast(into, x) {
  legs(into, x, 1);
  body(into, x);
  belt(into, x, 43, 2);
  head(into, x, 15, FACES.aghast, 0);
  arm(into, [[x - 8, 30], [x - 11, 33], [x - 18, 22], [x - 17, 12], [x - 13, 13], [x - 13, 21]], [x - 12, 10]);
  arm(into, [[x + 8, 30], [x + 11, 33], [x + 18, 22], [x + 17, 12], [x + 13, 13], [x + 13, 21]], [x + 12, 10]);
}
function robbed(into, x) {
  legs(into, x, 2);
  body(into, x);
  head(into, x, 15, FACES.robbed, 0);
  arm(into, [[x - 8, 27], [x - 9, 33], [x - 21, 30], [x - 21, 25]], [x - 23, 27]);
  arm(into, [[x + 8, 27], [x + 9, 33], [x + 21, 30], [x + 21, 25]], [x + 23, 27]);
}
const CELL = 64;
const X = 32;
const front = picture(CELL, CELL);
smug(front, X);
write(asset('trainers/rufus.png'), front);
const all = [smug, refuses, bites, aghast, robbed, (into, x) => belt(into, x, 31)];
const sheet = picture(CELL * all.length, CELL);
all.forEach((draws, cell) => {
  const one = picture(CELL, CELL);
  draws(one, X);
  for (let y = 0; y < CELL; y += 1) one.data.copy(sheet.data, (y * sheet.width + cell * CELL) * 4, y * CELL * 4, (y + 1) * CELL * 4);
});
write(asset('trainers/rufus-refuses.png'), sheet);
