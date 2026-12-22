// Draws LORELEI through her fight (`src/game/feel/loreleiFreezes.ts` says when
// she does which, `src/game/ui/LoreleiFreezes.ts` draws it, and the ice).
//
//   node scripts/draw-lorelei-freezing.mjs
//
// Writes `public/assets/trainers/lorelei-freezing.png`, twelve pictures of her in
// a row, 64x64 each. She is `public/assets/trainers/lorelei.png`, FireRed's own
// picture as `cut-frlg-trainer-pics.mjs` cut it, with her face and her arms
// drawn over here in that picture's own colours.
import { asset, write } from './planet-ink.mjs';
import { copy, letters, limb, over, sheet, SIZE } from './trainer-ink.mjs';

/** Her picture's own colours, and then a cold nose's and her breath's. */
const INKS = {
  a: '#b42939', b: '#000000', c: '#e6735a', d: '#eeac5a', e: '#7b5a52', f: '#e6b494', g: '#cd8b73', h: '#ffdecd', i: '#ffffff',
  j: '#9494a4', k: '#9c73cd', l: '#5a6273', m: '#414a52', n: '#cda4ff',
  P: '#f06878', W: '#d8f0ff', B: '#98c8f0',
};
const HER = letters(asset('trainers/lorelei.png'), INKS);
const SKIN = { light: 'h', mid: 'f', dark: 'g', line: 'e', under: 'b' };

/** Her glasses, whole: round, and in the red she has them in. */
const glasses = (her, left, right = left, x = 28, y = 10) => over(her, x, y, [
  '.aaa.aaa.',
  `a${left[0]}aaa${right[0]}a`.replace('aaa', 'aha'),
  `a${left[1]}aga${right[1]}a`,
  '.aaa.aaa.',
]);
const WIDE = ['iii', 'ibi'];
const LIT = ['iWi', 'Wii'];
const SHUT = ['iii', 'bbb'];

/** Neither arm: the one she holds out, and the one at her hip. */
function armless(her) {
  over(her, 14, 20, Array(8).fill('_'.repeat(16)));
  over(her, 38, 22, Array(7).fill('_'.repeat(8)));
  return over(her, 37, 24, ['b', 'b', 'b', 'b']);
}
/** Both of them round herself. */
function hugged(her) {
  armless(her);
  limb(her, [[39, 21], [41, 27], [32, 28]], SKIN, 1.6);
  limb(her, [[30, 21], [28, 26], [37, 24]], SKIN, 1.6);
  return over(her, 36, 22, ['.ee..', 'ehhe.', 'ehhhe', '.eee.']);
}
/** Her head and her hair by so much, over her collar. */
function headBy(her, x, y) {
  const was = copy(her);
  // Down to her chin, and not the tail of her hair, which starts beside it.
  const ends = (row) => (row < 15 ? 46 : 38);
  for (let row = 0; row < 18 + Math.min(0, y); row += 1) for (let at = 24; at < ends(row); at += 1) her[row][at] = '.';
  for (let row = 0; row < 18; row += 1) {
    for (let at = 24; at < ends(row); at += 1) {
      const to = her[row + y];
      if (to && was[row][at] !== '.') to[at + x] = was[row][at];
    }
  }
  return her;
}

/** The light goes across them, and she smiles. */
const lit = () => over(glasses(copy(HER), LIT), 32, 14, ['hhhha', 'haaah']);
/** She did not think that would happen. */
const looks = () => over(glasses(copy(HER), WIDE), 32, 14, ['hhhh', 'hbbh', 'hbbh']);
/** She is cold, and then her breath is on the air, near her and gone further. */
function shivers(puff) {
  const her = hugged(copy(HER));
  over(glasses(her, WIDE), 31, 14, ['PPhhPP', 'hbibih', 'hhhhh.']);
  if (puff === 0) return her;
  return puff === 1 ? over(her, 22, 13, ['.W.', 'WiW', '.W.']) : over(her, 18, 11, ['.WW..', 'WiiW.', '.WWiW', '...W.']);
}
/** Ah... */
function about() {
  const her = hugged(copy(HER));
  over(glasses(her, SHUT), 29, 14, ['hhhhhhhhh', 'hhbbbbhh.', 'hbaaaabh.', '.hbbbbh..']);
  return headBy(her, 1, -1);
}
/** Her face with nothing on it, and what she makes of that. */
const bare = (her, eyes, mouth) => over(over(over(her, 28, 10, ['.hhhhhhh.', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhh.', 'hPhhhhP..', 'hhhhhh...', 'hhhhh....']), 28, 11, eyes), 28, 14, mouth);
/** ...CHOO: off they come, and then further, over and over, with what she sneezed. */
function sneezes(gone) {
  const her = bare(hugged(copy(HER)), ['.........', 'bbbhhhbbb'], ['.........', 'bbbh', 'bab.', 'bbb.']);
  headBy(her, -3, 3);
  if (gone === 0) {
    over(her, 15, 17, ['...W..i', '.i..W..', '..W..iW', '.i.W...']);
    return glasses(her, LIT, LIT, 14, 9);
  }
  over(her, 2, 13, ['....W.....i...', '.W.....i.....W', '....i.....W...', 'W......W....i.', '...i.....i....', '.W....W.....W.']);
  return over(her, 7, 1, ['.aa.', 'aWia', 'aiWa', '.aa.', '.aa.', 'aWia', 'aiWa', '.aa.']);
}
/** She cannot see a thing, and has a hand out for them. */
function feels() {
  const her = bare(armless(copy(HER)), ['.b.....b.', '..b...b..', '.b.....b.'], ['.........', '.........', '.hbbbh..']);
  limb(her, [[39, 21], [41, 27], [32, 28]], SKIN, 1.6);
  limb(her, [[30, 21], [22, 24], [14, 17]], SKIN, 1.6);
  over(her, 9, 13, ['..ee.', '.ehhe', 'ehhhe', 'ehhfe', '.eee.']);
  return glasses(her, LIT, LIT, 3, 10);
}
/** They are back on, and not straight. */
function sniffs() {
  const her = hugged(copy(HER));
  over(her, 28, 10, ['.aaahhhhh', 'aiiiaaaah', 'aibiaiiia', '.aaagibia', '....haaa.']);
  return over(her, 32, 14, ['.P', '.PP', 'bhb', 'hbh']);
}
/** A finger to her glasses, and nothing happened. */
function poised() {
  const her = lit();
  over(her, 14, 20, Array(8).fill('_'.repeat(15)));
  limb(her, [[30, 21], [24, 24], [26, 15]], SKIN, 1.6);
  return over(her, 25, 11, ['.ee.', 'ehhe', 'ehhe', 'ehfe', '.ff.']);
}

write(asset('trainers/lorelei-freezing.png'), sheet([copy(HER), lit(), looks(), shivers(0), shivers(1), shivers(2), about(), sneezes(0), sneezes(1), feels(), sniffs(), poised()], SIZE, INKS));
