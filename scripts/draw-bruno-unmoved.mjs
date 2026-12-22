// Draws BRUNO through his fight (`src/game/feel/brunoSits.ts` says when he does
// which, `src/game/ui/BrunoSits.ts` draws it, and the ground).
//
//   node scripts/draw-bruno-unmoved.mjs
//
// Writes `public/assets/trainers/bruno-unmoved.png`, six pictures of him in
// a row, 64x64 each. He is `public/assets/trainers/bruno.png`, FireRed's own picture as
// `cut-frlg-trainer-pics.mjs` cut it, with his face and his arms drawn over here
// in that picture's own colours.
import { asset, write } from './planet-ink.mjs';
import { copy, letters, limb, over, sheet, SIZE } from './trainer-ink.mjs';

const INKS = {
  a: '#313952', b: '#000000', c: '#737b8b', d: '#525a73', e: '#5a4131', f: '#a4836a', g: '#eed5bd', h: '#d5ac94', i: '#f6e6e6',
  j: '#cdbdbd', k: '#8b8383', l: '#b4a4a4', m: '#ff8b5a', n: '#c54141',
};
const HIM = letters(asset('trainers/bruno.png'), INKS);
const SKIN = { light: 'g', mid: 'h', dark: 'f', line: 'e', under: 'b' };

/** His middle, across: what is one side of him is the other side of him too. */
const MIDDLE = 31.5;
/** Him with neither arm: his head, his chest, and his legs crossed, which his hands were in front of. */
function armless() {
  const him = copy(HIM);
  for (let y = 20; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const chest = y < 41 && x >= 22 && x <= 40;
      const hair = y < 22 && x > 22 && x < 45;
      if (!chest && !hair) him[y][x] = '.';
    }
  }
  // One leg, from the knee in, and then the other.
  const LEG = [
    [41, 20, 'ddjjjeefhfhf'], [42, 16, 'bkkkjlddjjkkkkkj'], [43, 13, 'bkkjjjjkkddaaaadlkl'], [44, 11, 'bkjjjjjjkkkkddaaaaaaa'], [45, 10, 'bkjjjjjjjkkkkkkkkaaaak'],
    [46, 9, 'bkjjjjjjjjjllkkkkkkkadd'], [47, 8, 'bkjjjjjjjjjlllllkaaabkkk'], [48, 8, 'bjjjjjjjlljjjlllllllklba'],
  ];
  for (const [y, x, row] of LEG) over(him, x, y, [row]);
  for (let y = 49; y < 57; y += 1) for (let x = 8; x < 32; x += 1) him[y][x] = HIM[y][x];
  for (let y = 41; y < 58; y += 1) for (let x = 32; x < 56; x += 1) him[y][x] = him[y][Math.round(MIDDLE * 2) - x];
  return him;
}
/** Folded across his chest, and they do not move for anybody. */
function folded(him) {
  limb(him, [[45, 25], [49, 33], [44, 38], [30, 37]], SKIN, 3.6);
  over(him, 25, 34, ['.bbbb', 'bghhh', 'bgghh', 'eghfh', 'bghhh', 'bhffh', '.bbbb']);
  limb(him, [[18, 25], [14, 33], [19, 38], [35, 33]], SKIN, 3.6);
  over(him, 36, 29, ['bbbb..', 'ghhgb.', 'ghfghb', 'hhfhfb', 'hhfhfb', 'hffff.', 'bbbb..']);
  return him;
}
/** Up over his head, the pair of them. */
function raised(him) {
  const was = copy(him);
  limb(him, [[20, 27], [10, 21], [15, 9]], SKIN, 3.4);
  limb(him, [[43, 27], [53, 21], [48, 9]], SKIN, 3.4);
  // Behind his hair, not over it.
  for (let y = 7; y < 22; y += 1) for (let x = 24; x < 43; x += 1) if ('cdab'.includes(was[y][x])) him[y][x] = was[y][x];
  for (const x of [10, 43]) over(him, x, 1, ['..bbbbbb.', '.bggggghb', 'bghghghhb', 'bghghghfb', 'bhhhhhhfb', '.bhhhhfb.', '..baadb..']);
  return him;
}
/** And down, on the ground in front of him, with all of him behind them. */
function down(him) {
  limb(him, [[20, 27], [13, 36], [17, 49]], SKIN, 3.6);
  limb(him, [[43, 27], [50, 36], [46, 49]], SKIN, 3.6);
  for (const x of [12, 41]) over(him, x, 49, ['.bbaadbb.', 'bggggghhb', 'bghghghfb', 'bghghghfb', 'bhhhhhffb', '.bbbbbbb.']);
  return him;
}
const FACE = ['gggggggggg', 'gggggggggg', 'gggggggghh', 'ghggggghhf', '.hhffffhf.', '..hhhhhf..'];
const face = (him, eyes, mouth) => {
  over(him, 29, 21, FACE);
  over(him, 29, 20, eyes);
  return over(him, 31, 25, mouth);
};
const SHUT = ['..........', '..........', 'hhhh..hhhh', 'bbbb..bbbb'];
const sits = () => face(folded(armless()), SHUT, ['.eee.']);
/** One of them. */
const eye = () => face(folded(armless()), ['.......bbb', '......biib', 'hhhh..bbib', 'bbbb...bb.'], ['.eee.']);
/** Both, and he is pleased. */
const PLEASED = ['bbb....bbb', 'biib..biib', 'bbib..bbib', '.bb....bb.'];
const grins = (him) => face(him, PLEASED, ['biiib', '.bbb.']);
const shouts = (him) => face(him, ['bb......bb', '.bbb..bbb.', '.iib..bii.'], ['bbbbb', 'bnnnb', '.bbb.']);
/** His head this much lower: what was behind it is his back, and the ground. */
function nod(him, was, by) {
  const isHead = (x, y) => y < 21 || (y < 27 && x > 26 && x < 41);
  for (let y = 0; y < 23; y += 1) for (let x = 16; x < 47; x += 1) him[y][x] = '.';
  for (let y = 26; y >= 0; y -= 1) for (let x = 16; x < 47; x += 1) if (isHead(x, y) && was[y][x] !== '.') him[y + by][x] = was[y][x];
  return him;
}
/** His fists on his knees, and his head down to you. */
function bows() {
  const him = armless();
  limb(him, [[19, 28], [11, 36], [14, 45]], SKIN, 3.6);
  limb(him, [[44, 28], [52, 36], [49, 45]], SKIN, 3.6);
  for (const x of [10, 44]) over(him, x, 44, ['.bbaabb.', 'bgggghhb', 'bghghgfb', 'bhhhhffb', '.bbbbbb.']);
  // His shoulders, over where his head was, and nothing of his face: it is the top of his head you are shown.
  over(him, 20, 23, ['....eeeeeeeeeeeeeeee....', '..eeghhhhhhhhhhhhhhhee..', '.eghhhhhhhhhhhhhhhhhhhe.', 'eghhhhhhhhhhhhhhhhhhhhhe', 'ghhhhhhhhhhhhhhhhhhhhhhf']);
  const head = copy(HIM);
  over(head, 26, 20, ['bdccccccccccddddb', 'bdcccccccccdddddb', '.bdccccccccddddb.', '.bbdccdcccddddb..', '...bbdbbccdbbb...', '......b.bbb......', '.................']);
  return nod(him, head, 12);
}

write(asset('trainers/bruno-unmoved.png'), sheet([sits(), eye(), grins(folded(armless())), shouts(raised(armless())), shouts(down(armless())), bows()], SIZE, INKS));
