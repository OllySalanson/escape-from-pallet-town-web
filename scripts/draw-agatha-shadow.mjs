// Draws AGATHA's shadow through her fight (`src/game/feel/agathaStands.ts` says what
// it is up to, `src/game/ui/AgathaStands.ts` draws it).
//
//   node scripts/draw-agatha-shadow.mjs
//
// Writes `public/assets/trainers/agatha-shadow.png`, pictures of it in a row, 96x64
// each. The first two are the shape of `public/assets/trainers/agatha.png`, laid down
// over the ground as a shadow is; the rest is what lives in it, the one behind her on
// her way in (`src/game/moments/agathaShadow.ts`), in the same colours.
import { asset, picture, write } from './planet-ink.mjs';
import { letters } from './trainer-ink.mjs';

const HERS = {
  a: '#8b7b5a', b: '#bdc58b', c: '#e6e6bd', d: '#5a5241', e: '#ffffff', f: '#e6bd9c', g: '#f6e6cd', h: '#735a52', i: '#bd947b', j: '#000000',
  k: '#a44a5a', l: '#734152', m: '#9ca49c', n: '#cdcdde', o: '#d56a83',
};
const INKS = { k: '#180828', d: '#301850', m: '#482870', r: '#8858c0', R: '#f02840', g: '#ffd8d8', t: '#f8f0ff', p: '#786098' };
const [WIDE, TALL] = [96, 64];
const HER = letters(asset('trainers/agatha.png'), HERS);

const blank = () => Array.from({ length: TALL }, () => Array(WIDE).fill('.'));
/** A shape filled in: black in the middle, and a violet edge all round it, so it is seen on the grass at night. */
function filled(inside) {
  const cell = blank();
  for (let y = 0; y < TALL; y += 1) {
    for (let x = 0; x < WIDE; x += 1) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const near = !inside(x - 2, y) || !inside(x + 2, y) || !inside(x, y - 2) || !inside(x, y + 2);
      cell[y][x] = edge ? 'r' : near && (x + y) % 2 === 0 ? 'm' : 'd';
    }
  }
  return cell;
}
function over(cell, left, top, rows) {
  rows.forEach((row, y) => [...row].forEach((ink, x) => {
    if (ink !== '.' && cell[top + y]?.[left + x] !== undefined) cell[top + y][left + x] = ink;
  }));
  return cell;
}
const flip = (rows) => rows.map((row) => [...row].reverse().join(''));
/** A pair of its eyes, the left one given, so far apart. */
const eyes = (cell, middle, top, left, apart) => over(over(cell, middle - apart - left[0].length, top, left), middle + apart, top, flip(left));
const SLY = ['RR.......', 'RRRRR....', '.RRRRRRR.', '.RRRggRRR', '..RRggRR.', '....RRR..'];
const SHUT = ['.........', '.........', 'RR.......', '.RRRR....', '...RRRRR.'];
const WIDE_EYED = ['..RRRR..', '.RttttR.', 'RttttttR', 'RttRRttR', 'RttRRttR', '.RttttR.', '..RRRR..'];

/** Hers, laid down on the grass from her feet: what is up her goes left and a little nearer, and what is across her goes nearer. */
const [UP, ACROSS] = [[-0.98, 0.14], [0.16, 0.42]];
const SPAN = UP[0] * ACROSS[1] - ACROSS[0] * UP[1];
function cast(open) {
  const cell = filled((x, y) => {
    const [dx, dy] = [x - 84, y - 9];
    const up = Math.round((dx * ACROSS[1] - dy * ACROSS[0]) / SPAN);
    const across = 32 + Math.round((UP[0] * dy - UP[1] * dx) / SPAN);
    return up >= 0 && up < 62 && HER[61 - up]?.[across] !== undefined && HER[61 - up][across] !== '.';
  });
  // In the head of it, which is as far from her as it goes.
  return open ? over(over(cell, 31, 16, ['RRR...', '.RggR.', '..RRR.']), 38, 16, ['...RRR', '.RggR.', '.RRR..']) : cell;
}
/** Out of her shape and in its own: a pool of it with two points, going left. */
const pool = (wide, tall, lean = 0) => filled((x, y) => {
  const [dx, dy] = [x - 48, y - 40];
  const fur = Math.sin(Math.atan2(dy, dx) * 9) * 1.4;
  if (Math.hypot(dx / wide, dy / tall) * wide < wide + fur) return true;
  // Its two points, up and out.
  const up = -dy - tall * 0.45;
  const from = Math.abs(dx + lean * up * 0.06);
  return up > 0 && up < 17 && from > 8 + up * 0.55 && from < 24 - up * 0.32;
});
const darts = () => eyes(pool(34, 13, 6), 46, 33, SLY, 3);
const MOUTH = (cell, open) => {
  for (let x = 24; x <= 72; x += 1) {
    const out = Math.abs(x - 48) / 24;
    const [top, foot] = [44 - out ** 2 * 9, (open ? 55 : 51) - out ** 2 * (open ? 20 : 16)];
    for (let y = Math.ceil(top); y <= foot; y += 1) {
      const teeth = y < top + 3 || y > foot - 3;
      if (cell[y]) cell[y][x] = y < top + 0.8 || y > foot - 0.8 ? 'k' : open && !teeth ? 'k' : x % 5 === 3 ? 'p' : 't';
    }
  }
  return cell;
};
const bites = () => MOUTH(eyes(pool(35, 17), 48, 28, SLY, 4), true);
const grins = () => MOUTH(eyes(pool(35, 15), 48, 29, SLY, 4), false);
const ducks = () => eyes(pool(30, 9), 48, 35, SHUT, 3);
const worries = () => eyes(pool(28, 13), 48, 33, WIDE_EYED, 2);

/** Up on its own feet, and it has some: round, two points leaning out, and its arms and its legs wherever they are. */
function stands({ foot = 60, wide = 19, tall = 38, lean = 0, limbs }, look) {
  const [cx, cy] = [48, foot - 5 - tall / 2];
  const near = (x, y, [ax, ay, bx, by, thick]) => {
    const along = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
    return Math.hypot(x - ax - along * (bx - ax), y - ay - along * (by - ay)) <= thick;
  };
  const cell = filled((px, y) => {
    // It leans the way it is going, from its feet.
    const x = px + Math.round(((foot - y) / tall) * lean);
    const [dx, dy] = [x - cx, y - cy];
    const fur = y > cy - 6 && y < cy + 12 ? 1.6 - ((y + 40) % 6) * 0.45 : 0;
    if (Math.hypot(dx / (wide + fur), dy / (tall / 2)) <= 1) return true;
    const up = cy - tall * 0.3 - y;
    const out = Math.abs(dx);
    if (up > -4 && up < 14 && out > 5 + up * 0.72 && out < 17 + up * 0.1 - Math.max(0, up - 9) * 0.6) return true;
    return limbs.some((limb) => near(x, y, limb.map((each, at) => (at === 4 ? each : at % 2 === 0 ? each + cx : each + foot))));
  });
  return look(cell, cx - Math.round(((foot - cy + 5) / tall) * lean), Math.round(cy));
}
/** As tall as she is and twice as wide, and behind her: nobody could see it there. */
const peeps = () => stands({ tall: 50, wide: 21, foot: 63, limbs: [] }, (cell, x, y) => eyes(cell, x - 6, y - 15, WIDE_EYED, 1));
const O = ['..kkkk..', '.kttttk.', 'kttppttk', 'kkkkkkkk', 'kkkkkkkk', 'kttppttk', '.kttttk.', '..kkkk..'];
const SOLES = [[-9, -6, -13, 0, 3], [9, -6, 13, 0, 3]];
/** Bolt upright, and both its hands up. */
const frights = () => stands({ tall: 44, wide: 18, limbs: [...SOLES, [-15, -30, -25, -42, 2.6], [15, -30, 25, -42, 2.6]] },
  (cell, x, y) => over(eyes(cell, x, y - 14, WIDE_EYED, 1), x - 4, y - 3, O));
const SIDE = ['RR....', 'RRRR..', 'RggRR.', 'RggRR.', '.RRR..'];
/** Off on the ends of its feet with its hands held up in front of it, one knee at a time. */
const tiptoes = (step) => stands({
  tall: 36, wide: 17, lean: 8,
  limbs: step === 0
    ? [[-6, -8, -15, -11, 3], [-15, -11, -17, -4, 2.6], [8, -6, 11, 1, 3], [-10, -22, -21, -25, 2.5], [-21, -25, -23, -20, 2.2]]
    : [[-4, -6, -7, 1, 3], [8, -8, 17, -9, 3], [17, -9, 21, -4, 2.6], [-10, -22, -20, -28, 2.5], [-20, -28, -23, -24, 2.2]],
}, (cell, x, y) => over(over(over(cell, x - 15, y - 8, SIDE), x - 5, y - 8, SIDE), x - 14, y + 1, ['tptptpt', '.kkkkk.']));
/** And one look back at her. */
const looksBack = () => stands({ tall: 36, wide: 17, lean: 3, limbs: [...SOLES, [-10, -20, -19, -27, 2.5], [-19, -27, -22, -23, 2.2]] },
  (cell, x, y) => over(over(over(cell, x + 9, y - 8, flip(SIDE)), x - 1, y - 8, flip(SIDE)), x + 4, y + 1, ['tptptpt', '.tptpt.']));

const cells = [cast(false), cast(true), darts(), bites(), grins(), ducks(), worries(), frights(), tiptoes(0), tiptoes(1), looksBack(), peeps()];
const into = picture(WIDE * cells.length, TALL);
cells.forEach((rows, cell) => rows.forEach((row, y) => row.forEach((ink, x) => {
  if (ink === '.') return;
  into.data.set([1, 3, 5].map((at) => Number.parseInt(INKS[ink].slice(at, at + 2), 16)).concat(255), (y * into.width + cell * WIDE + x) * 4);
})));
write(asset('trainers/agatha-shadow.png'), into);
