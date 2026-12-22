// Draws the old lady TEAM PLANET make themselves into at THE LAST HOUSE, with the
// patterns out of the book they took (`src/game/world/planetGranny.ts`): every
// pixel is this file's.
//
//   node scripts/draw-planet-granny.mjs
//
// Writes `public/assets/planet-granny.png`, seven 48x48 cells in a row, her feet
// on the bottom of each and VENUS's end of her on the left:
//   0, 1  stood there, on one pair of her feet and then on the other
//   2     found out
//   3     the dress with nobody in it, on the air
//   4     the dress come down on MEOWTH; and 5, 6 MEOWTH off in it
import { RAMPS, asset, dots, hat, oval, part, picture, write } from './planet-ink.mjs';

Object.assign(RAMPS, {
  dress: ['#402868', '#8060b0', '#b090e0', '#dcc8ff'],
  hair: ['#484450', '#8c8898', '#c8c4d0', '#f4f0f8'],
  fur: ['#584028', '#c8a068', '#f0dca8', '#fff4d8'],
});
const CELL = 48;
const out = picture(CELL * 7, CELL);
const copy = (from, cell) => {
  for (let y = 0; y < CELL; y += 1) from.data.copy(out.data, (y * out.width + cell * CELL) * 4, y * CELL * 4, (y + 1) * CELL * 4);
};
const FLOWER = { w: '#ffffff', y: '#f8d030', p: '#f070a8' };
const flowers = (into, on, spots) => spots.forEach(([x, y, ink]) => on(x + 1.5, y + 1.5) && dots(into, x, y, ['.w.', 'wyw', '.w.'].map((row) => row.replaceAll('w', ink)), FLOWER));
const BOOT = { k: '#181020', o: '#48404c' };
const boot = (into, x, y) => dots(into, x, y, ['.kkk.', '.kok.', 'kokkk', 'kkkkk'], BOOT);
const frill = (into, from, to, y) => { for (let x = from; x <= to; x += 1) dots(into, x, y + (x % 4 === 0 ? 1 : 0), ['w', 'k'], { w: '#ffffff', k: '#402868' }); };
const CANE = { k: '#3c2418', b: '#a07048' };

const granny = (feet, found) => {
  const one = picture(CELL, CELL);
  const lift = (at) => (feet[at] ? 2 : 0);
  // Four of them, and she has only the one hat.
  [9, 17, 27, 35].forEach((x, at) => boot(one, x, 44 - lift(at)));
  // Him: a hump at her back, as high as a man in a hat bent over.
  const hump = found ? oval(33.5, 27, 9.6, 11) : oval(33, 28, 9.4, 10.4);
  const skirt = [[10, 24], [21, 24], [26, 27], [41, 27], [43, 36], [44, 43], [5, 43], [7, 34]];
  const inSkirt = (x, y) => {
    let inside = false;
    for (let i = 0, j = skirt.length - 1; i < skirt.length; j = i, i += 1) {
      const [[ax, ay], [bx, by]] = [skirt[i], skirt[j]];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  };
  const dress = (x, y) => (inSkirt(x, y) || hump(x, y)) && y < 43;
  part(one, dress, 'dress', { lit: 2, shade: 2 });
  flowers(one, dress, [[9, 30, 'w'], [15, 35, 'p'], [8, 38, 'p'], [22, 31, 'w'], [23, 38, 'w'], [31, 38, 'p'], [38, 35, 'w'], [30, 19, 'p'], [38, 26, 'p']]);
  frill(one, 6, 43, 41);
  // His eyes, at a hole he has made to see by.
  dots(one, 29, 26, found ? ['.kkkkkkk.', 'kwwwkwwwk', 'kwkwkwkwk', 'kwwwkwwwk', '.kkkkkkk.'] : ['.kkkkkkk.', 'kkwwkkwwk', 'kkkwkkkwk', '.kkkkkkk.'], { k: '#181020', w: '#ffffff' });
  // Her: a wig with her own pink coming out of it, spectacles, a shawl, and the hat she would not leave behind.
  part(one, oval(15, 17, 8, 6.6), 'hair');
  part(one, [[8, 21], [11, 20], [11, 27], [8, 26]], 'pink', { lit: 1, shade: 1 });
  part(one, [[12, 20], [18, 20], [19, 27], [11, 27]], 'skin', { lit: 1, shade: 1 });
  part(one, oval(15, 18, 5.6, 5.2), 'skin', { lit: 1, shade: 1 });
  part(one, [[8, 24], [15, 27], [22, 24], [24, 29], [15, 34], [6, 29]], 'pink', { lit: 1, shade: 1 });
  dots(one, 10, found ? 15 : 16, found ? ['kkkkk.kkkkk', 'kwwwkkkwwwk', 'kwkwk.kwkwk', 'kwwwk.kwwwk', 'kkkkk.kkkkk'] : ['kkkk...kkkk', 'kwkwkkkwkwk', 'kwkwk.kwkwk', 'kkkk...kkkk'], { k: '#584058', w: '#ffffff' });
  if (found) dots(one, 14, 21, ['kkk', 'krk'], { k: '#181020', r: '#a83048' });
  else dots(one, 13, 21, ['k...k', '.kkk.'], { k: '#a04858' });
  hat(one, 15, found ? 7 : 9, 6.4, 0.5);
  dots(one, 17, found ? 1 : 3, ['.pp.', 'pyyp', 'pyyp', '.pp.'], FLOWER);
  // Her stick, in a white glove.
  dots(one, 1, 27, ['.kkk..', 'kbbbk.', 'kbkkbk', 'kk.kbk', ...Array.from({ length: 16 }, () => '...kbk'), '...kkk'], CANE);
  dots(one, 3, 32, ['kkkk', 'kwek', 'kwek', 'kkkk'], { k: '#38304c', w: '#ffffff', e: '#e8e4f4' });
  return one;
};
copy(granny([1, 0, 0, 1], false), 0);
copy(granny([0, 1, 1, 0], false), 1);
copy(granny([1, 0, 1, 0], true), 2);

// Nobody in it: filled with air, the hat riding on top.
{
  const one = picture(CELL, CELL);
  const dress = (x, y) => oval(24, 34, 20, 18)(x, y) && y < 34 + Math.abs(((x + 60) % 10) - 5) * 0.8;
  part(one, dress, 'dress', { lit: 3, shade: 3 });
  flowers(one, dress, [[10, 27, 'p'], [17, 21, 'w'], [25, 27, 'p'], [32, 21, 'w'], [37, 28, 'p'], [18, 31, 'w'], [30, 32, 'w']]);
  part(one, [[17, 17], [31, 17], [34, 22], [24, 26], [14, 22]], 'pink', { lit: 1, shade: 1 });
  hat(one, 24, 11, 6.4, 0.5);
  dots(one, 26, 5, ['.pp.', 'pyyp', 'pyyp', '.pp.'], FLOWER);
  copy(one, 3);
}
// And MEOWTH under it: ears out of the brim, a tail out of the back, and going.
const lump = (feet, tail) => {
  const one = picture(CELL, CELL);
  dots(one, 38, 28 + tail, ['..kk.', '.kffk', '..kfk', '.kfk.', 'kfk..', 'kk...'], { k: '#584028', f: '#f0dca8' });
  const paw = (x, up) => dots(one, x, 43 - up, ['.kkk.', 'kfffk', 'kfffk', '.kkk.'].slice(0, 4), { k: '#584028', f: '#f0dca8' });
  paw(15, feet === 1 ? 2 : 0);
  paw(28, feet === 2 ? 2 : 0);
  const dress = (x, y) => oval(24, 40, 17, 15)(x, y) && y < 43;
  part(one, dress, 'dress', { lit: 2, shade: 2 });
  flowers(one, dress, [[10, 37, 'p'], [32, 32, 'w'], [35, 37, 'p'], [22, 37, 'w'], [29, 38, 'p']]);
  frill(one, 9, 39, 41);
  // Two eyes, wide, in the dark under the hat.
  part(one, oval(20, 31, 7, 5), 'soot', { lit: 40, shade: 40 });
  dots(one, 15, 29, ['.ww..ww.', 'wkw..wkw', 'wkw..wkw', '.ww..ww.'].map((row) => row.replace('..', '...')), { w: '#ffffff', k: '#181020' });
  dots(one, 11, 14, ['..k.', '.kfk', 'kffk', 'kfpk', 'kffk'], { k: '#584028', f: '#f0dca8', p: '#c89058' });
  dots(one, 26, 12, ['.k..', 'kfk.', 'kffk', 'kpfk', 'kffk'], { k: '#584028', f: '#f0dca8', p: '#c89058' });
  hat(one, 20, 22, 6.8, 0.5);
  dots(one, 22, 16, ['.pp.', 'pyyp', 'pyyp', '.pp.'], FLOWER);
  return one;
};
copy(lump(0, 0), 4);
copy(lump(1, -1), 5);
copy(lump(2, 1), 6);
write(asset('planet-granny.png'), out);
