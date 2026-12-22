// Draws the hole TEAM PLANET dug for the player and fell in, for BILL's amber
// (`src/game/world/planetHole.ts`): every pixel is this file's.
//
//   node scripts/draw-planet-hole.mjs
//
// Writes `public/assets/planet-hole.png`, 128 across and 112 down:
//   0,0    48x48  the hole: its cover fallen in, the earth out of it with a
//                 spade stood in it, and the rod the bait hangs from. The bottom
//                 32 rows are the three tiles by two it lies on.
//   48,0   16x16  the bait, a POKe BALL
//   64,0   16x16  their radio; and at 80,0 with THE BOSS on it
//   96,0   16x16  a hand over the edge; and at 112,0 one at a hat, saluting
//   0,48   24x32  a head and shoulders four ways - looking left, at you, right, and
//                 aghast - hers; and at 0,80 his
import { asset, dots, hat, oval, part, picture, write } from './planet-ink.mjs';

const out = picture(128, 112);
const copy = (from, left, top) => {
  for (let y = 0; y < from.height; y += 1) {
    for (let x = 0; x < from.width; x += 1) {
      const at = (y * from.width + x) * 4;
      if (from.data[at + 3]) from.data.copy(out.data, ((top + y) * out.width + left + x) * 4, at, at + 4);
    }
  }
};

// -- the hole ---------------------------------------------------------------
const hole = picture(48, 48);
const flat = { lit: 1, shade: 1 };
// Turned earth all round it, then the wall of it at the back, then the dark.
part(hole, oval(19, 32.4, 19, 15.4), 'soil', { line: false, lit: 2, shade: 3 });
part(hole, oval(19, 32.4, 16.4, 13), 'soil', { lit: 40, shade: 40 });
for (let y = 20; y < 46; y += 1) {
  for (let x = 2; x < 37; x += 1) {
    const inside = oval(19, 32.4, 15.4, 12)(x + 0.5, y + 0.5);
    if (inside) dots(hole, x, y, ['#'], { '#': y < 24 || (y < 28 && (x + y) % 2 === 0) ? '#3c2830' : '#140c14' });
  }
}
// What was laid over it, still laid over the sides: sticks, and leaves on them.
const stick = (x, y, rows) => dots(hole, x, y, rows, { a: '#3c2418', b: '#a07048', c: '#c89868' });
stick(0, 26, ['cb..........', 'abbb........', '.aabbbb.....', '...aabbbb...', '......aabb..', '........aa..']);
stick(1, 37, ['.....cbbbb', '..cbbbbaaa', 'cbbbaaa...', 'aaa.......']);
stick(28, 23, ['.......cb', '....cbbba', '.cbbbaaa.', 'bbaaa....']);
const leaf = (x, y, flip) => dots(hole, x, y, flip ? ['.kk...', 'kLlkk.', '.klGGk', '..kkk.'] : ['...kk.', '.kklLk', 'kGGlk.', '.kkk..'], { k: '#1c4830', L: '#90d068', l: '#50a850', G: '#2c7840' });
for (const [x, y, flip] of [[0, 23, true], [4, 28, false], [0, 32, false], [3, 40, true], [9, 43, false], [27, 20, true], [32, 26, false], [31, 41, false], [15, 18, false], [22, 45, true]]) leaf(x, y, flip);

// The earth that came out of it, and the spade they are proud of.
part(hole, (x, y) => oval(40.5, 43, 7.4, 9)(x, y) && y < 47.5 && (y < 45.5 || Math.abs(x - 40.5) < 6 - (y - 45.5)), 'soil', { lit: 2, shade: 3 });
dots(hole, 36, 39, ['.c...b..', '......c.', 'b..c....', '.....b.c', '..b.....'], { b: '#70482c', c: '#e0b888' });
const spade = { k: '#181020', w: '#c89868', W: '#a07048', m: '#e8e4f4', M: '#a8a4c0' };
dots(hole, 41, 12, ['kkkkkk', 'kwwwWk', 'kwkkWk', 'kwwWWk', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', '.kwWk.', 'kkkkkk', 'kmmMMk'], spade);
// The rod, from the heap up over the middle of the hole.
for (let at = 0; at <= 34; at += 1) {
  const [x, y] = [Math.round(38 - (at / 34) * 19), 36 - at];
  dots(hole, x - 1, y, ['kwWk'], spade);
}
dots(hole, 18, 0, ['.kk.', 'kwwk'], spade);
copy(hole, 0, 0);

// -- the bait, the radio and a hand -----------------------------------------
const small = (rows, left, top, inks) => dots(out, left, top, rows, inks);
const BALL = { k: '#181020', r: '#e04038', R: '#a02838', p: '#ff9080', w: '#ffffff', g: '#b8b4cc' };
small(['...kkkk...', '..krrrrk..', '.krpprrRk.', '.krprrrRk.', '.kkkwwkkk.', '.kwwwwwgk.', '.kwwwwggk.', '..kwwggk..', '...kkkk...'], 51, 3, BALL);
const RADIO = { k: '#181020', d: '#2c2438', u: '#443a54', h: '#6e6484', y: '#f8d030', Y: '#c08818', g: '#70e070', w: '#ffffff', a: '#a8a4c0' };
const radio = (light) => ['..a.........', '..a.........', '..a.........', '..a..kkkkk..', '.kkkkhhhhhk.', 'khhhuuuuuuk.', 'kuyyuuukukk.', `kuyyuu${light}ukuk.`, 'kuuuuuukukk.', 'kuyyyyuuuuk.', 'kuYYYYuukuk.', 'kddddddddkk.', '.kkkkkkkkk..'];
small(radio('g').map((row) => row.replace('g', 'd')), 66, 2, RADIO);
small(radio('g'), 82, 2, RADIO);
small(['w..........w', '.w........w.', '............', 'ww........ww'], 82, 0, { w: '#f8d030' });
const GLOVE = { k: '#38304c', w: '#ffffff', e: '#e8e4f4', g: '#a8a4c0' };
small(['.kkk.', 'kwwwk', 'kwewk', 'kegek', '.kkk.'], 101, 6, GLOVE);
small(['..kkkk', '.kwwek', 'kwweek', 'keegk.', 'ukkk..', 'uuk...', 'kuuk..', 'kduuk.', '.kddk.', '..kk..'], 116, 3, { ...GLOVE, u: '#443a54', d: '#2c2438' });

// -- the two of them --------------------------------------------------------
const FACES = {
  left: ['wk..wk..', 'wk..wk..', '........', '..kk....'],
  you: ['.wk.wk..', '.wk.wk..', '........', '...kk...'],
  right: ['..kw..kw', '..kw..kw', '........', '....kk..'],
  aghast: ['ww...ww.', 'wk...kw.', 'ww...ww.', '..kkk...', '..krk...', '..kkk...'],
};
['pink', 'teal'].forEach((hair, who) => {
  ['left', 'you', 'right', 'aghast'].forEach((look, at) => {
    const one = picture(24, 32);
    const up = look === 'aghast' ? 1 : 0;
    if (who === 0) {
      part(one, [[7, 11], [17, 11], [19, 16], [18, 23], [15, 21], [9, 21], [6, 23], [5, 16]], hair, flat);
    } else {
      part(one, oval(12, 13.8, 6.6, 5.4), hair, flat);
    }
    part(one, [[8, 18], [16, 18], [19, 22], [19, 32], [5, 32], [5, 22]], 'cloth', flat);
    dots(one, 10, 22, ['yyyy.', 'yy.yY', 'yyyY.', 'yyY..']);
    part(one, oval(12, 14.3, 5.2, 5), 'skin', flat);
    dots(one, 8, look === 'aghast' ? 12 : 13, FACES[look]);
    // She is not having this; he is only sorry.
    if (who === 0 && look !== 'aghast') dots(one, { left: 9, you: 10, right: 11 }[look], 16, ['.kk.', 'k..k']);
    if (who === 1 && look !== 'aghast') dots(one, 18, 11, ['.b.', '.b.', 'bwb', 'bbb']);
    hat(one, 12, 7.2 - up, 4.8, 0.62);
    copy(one, at * 24, 48 + who * 32);
  });
});
write(asset('planet-hole.png'), out);
