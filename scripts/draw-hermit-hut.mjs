// Draws HERMIT BRACKEN's hut coming to bits when the LIBRARY BOOK is pulled out from
// under it (`src/game/world/hermitHut.ts`), and him in his bath behind the front of it.
//
//   node scripts/draw-hermit-hut.mjs
//
// Writes `public/assets/hermit-hut.png`, seventeen 48x56 cells in a row. The hut is the
// map's own, read off `public/assets/Overworld.png` so it is the same hut to the pixel;
// everything else is this file's. In the first fourteen the hut's own two tiles by three
// have their top left corner at 8,8 of the cell; in the rest it is the foot of the
// front wall that has a place, along the top of row `HINGE`.
//   0, 1     the hut stood up on the book, and dropped off it at that corner
//   2, 3     its front coming away, and half way over
//   4        no front on it
//   5 to 7   the lamp behind the door and the window of the first three
//   8, 9     what was behind it, singing, with the brush this way and that
//   10       and he has seen you
//   11, 12   the curtain coming across, and 13 across
//   14       the front falling, on its edge; 15, 16 and down, before and after it lands
import { readPng } from '../tools/tileset/tileSheet.mjs';
import { asset, dots, picture, write } from './planet-ink.mjs';

const [WIDE, HIGH] = [48, 56];
const CELLS = 17;
/** The hut in its cell, and in the sheet it is drawn from. */
const [LEFT, TOP] = [8, 8];
const HUT = { x: 13 * 16, y: 5 * 16, width: 32, height: 48 };
/** How far up on the book it stands. */
const UP = 3;
/** The row of a cell the foot of a falling front is along the top of. */
const HINGE = 13;

const out = picture(WIDE * CELLS, HIGH);
const sheet = readPng('public/assets/Overworld.png');
const hex = (value) => `#${value.toString(16).padStart(6, '0')}`;
const dot = (cell, x, y, ink) => x >= 0 && y >= 0 && x < WIDE && y < HIGH && dots(out, cell * WIDE + x, y, ['k'], { k: ink });
const draw = (cell, x, y, rows, inks) => dots(out, cell * WIDE + x, y, rows, inks);

// The hut's own inks: outline, dark, plank, lit plank.
const [D, A, B, E] = ['#201729', '#563a3f', '#79584f', '#94785c'];
/** The hut's pixels, its shadow left out: that is put on the ground under it first. */
const own = (x, y) => {
  const at = ((HUT.y + y) * sheet.width + HUT.x + x) * 4;
  const [r, g, b, a] = sheet.data.subarray(at, at + 4);
  return a < 200 ? null : hex((r << 16) | (g << 8) | b);
};

/** The front of it, inside the eaves and the posts: how far across it goes, a row at a time. */
const FRONT_TOP = 24;
const FRONT_FOOT = 44;
const across = (y) => (y < 31 ? [[14, 17], [13, 18], [12, 19], [11, 20], [9, 22], [8, 23], [7, 24]][y - FRONT_TOP] : [7, 24]);
const isFront = (x, y) => y >= FRONT_TOP && y <= FRONT_FOOT && x >= across(y)[0] && x <= across(y)[1];
/** Glass, and the way in: the dark in the front of it. */
const isDark = (x, y) => isFront(x, y) && own(x, y) === D && ((y >= 24 && y <= 28 && x >= 13 && x <= 18) || (y >= 36 && x >= 12 && x <= 19));

/** How far down a column of it is, stood up or dropped at the right. */
const level = () => -UP;
const dropped = (x) => Math.min(0, Math.round((x * (UP + 1)) / (HUT.width - 1)) - UP);

function hut(cell, down, { front = 0, over = 1, open = false } = {}) {
  for (let x = 0; x < HUT.width; x += 1) {
    for (let y = 0; y < HUT.height; y += 1) {
      const ink = own(x, y);
      if (ink) dot(cell, LEFT + x, TOP + y + down(x), isFront(x, y) && (open || front > 0) ? D : ink);
    }
    // Coming over it is seen from further and further above: shorter, from the top.
    for (let y = FRONT_TOP; front > 0 && y <= FRONT_FOOT; y += 1) {
      if (isFront(x, y)) dot(cell, LEFT + x, TOP + FRONT_FOOT - Math.round((FRONT_FOOT - y) * over) + down(x) + front, own(x, y) ?? D);
    }
  }
}
// The ground it stood off is dark under it, and what it stood on.
const STONE = { k: '#383040', a: '#787088', b: '#a8a4c0' };
// The book's own icon's inks, ribbon and all.
const BOOK = { k: '#241f2e', r: '#8f6131', R: '#c08a4e', w: '#fbf8ef', g: '#d0c4b0', m: '#d94848', M: '#a83030' };
function under(cell) {
  // Its shadow, just as the map has it, and see-through as the map has it.
  for (let y = 0; y < HUT.height; y += 1) {
    for (let x = 0; x < HUT.width; x += 1) {
      const from = ((HUT.y + y) * sheet.width + HUT.x + x) * 4;
      if (sheet.data[from + 3] > 0 && sheet.data[from + 3] < 200) sheet.data.copy(out.data, ((TOP + y) * out.width + cell * WIDE + LEFT + x) * 4, from, from + 4);
    }
  }
  for (let x = 5; x <= 26; x += 1) for (let y = 42; y <= 46; y += 1) dot(cell, LEFT + x, TOP + y, D);
}
under(0);
hut(0, level);
draw(0, LEFT + 19, TOP + 42, ['.kkkkkkkkkkk.', 'kRRRRRRRRRRRk', 'krwwwwwwwwwgk', 'krgwgwgwgwgmm', 'krrrrrrrrrrMm', '.kkkkkkkkkkkM'], BOOK);
draw(0, LEFT + 3, TOP + 42, ['.kkkkk.', 'kbbbaak', 'kbbaaak', 'kbaaaak', '.kkkkk.'], STONE);
for (const [cell, options] of [[1, {}], [2, { front: 2 }], [3, { front: 3, over: 0.55 }], [4, { open: true }]]) {
  under(cell);
  hut(cell, dropped, options);
  draw(cell, LEFT + 3, TOP + 42, ['.kkkkk.', 'kbbbaak', 'kbbaaak', 'kbaaaak', '.kkkkk.'], STONE);
}

// The lamp behind its door and its window.
const [GLOW, LAMP] = ['#f8d878', '#fff4b8'];
for (const [cell, down, front] of [[5, level, 0], [6, dropped, 0], [7, dropped, 2]]) {
  for (let x = 0; x < HUT.width; x += 1) {
    for (let y = FRONT_TOP; y <= FRONT_FOOT; y += 1) {
      if (isDark(x, y)) dot(cell, LEFT + x, TOP + y + down(x) + front, y === 24 || y === 36 ? LAMP : GLOW);
    }
  }
}

// Behind it. Eighteen pixels across, and he is not a small man.
const ROOM = { d: '#3c2830', a: '#58403c', b: '#6c5048', y: '#f8d030', Y: '#fff4a8', o: '#c08818' };
const MAN = { o: '#803840', L: '#f8d0a8', W: '#ffffff', M: '#e0a078', h: '#38381c', H: '#686838', e: '#40202c', m: '#781830', t: '#e87888', k: '#201729', c: '#f0a088' };
const HEAD = [
  '....ooooo....',
  '..ooLLLLLoo..',
  '.oLLWWLLLLMo.',
  '.hLLWLLLLLMh.',
  'hHLLLLLLLLMHh',
  'hHLLLLLLLLMHh',
  'ohLLLLLLLLMho',
  'oMLLLLLLLLMMo',
  '.oLLLLLLLLMo.',
  '..oMLLLLLMo..',
  '...ooooooo...',
];
const SINGS = ['.............', '.............', '.............', '.............', '.............', '...e.....e...', '..e.e...e.e..', '.............', '.....mmm.....', '.....mtm.....', '.............'];
const SEES = ['.............', '.............', '.............', '.............', '..WWW...WWW..', '..WkW...WkW..', '..WWW...WWW..', '.c.........c.', '.....ooo.....', '.....omo.....', '......o......'];
const TUB = { k: '#383048', w: '#ffffff', g: '#d0d0e0', G: '#9090a8', f: '#e0f0ff', y: '#f8d030', Y: '#fff4a8', o: '#e07828', K: '#201729' };
const FOAM = ['....ww.......ww...', '.wwwwwww..wwwwwww.', 'wwwfwwwwwwwwfwwwww', 'kwfwwwfwwwfwwwwfwk', 'kgwwwwwwwwwwwwwwGk', 'kggwwwwwwwwwwwwgGk', 'kgggggggggggggGGGk', '.kGGGGGGGGGGGGGGk.', '..kkkkkkkkkkkkkk..'];
const DUCK = ['.yy.', 'yKyo', 'yyy.', 'yyyy'];
const BRUSH = [['ww', 'ww', '.b', '.b', '.b', '.b', '.b'], ['..', 'ww', 'ww', '.b', '.b', '.b', '.b']];
/** The room the front is off: clipped to where the front was, as the hut has dropped. */
function inside(paint) {
  const room = picture(18, 21);
  paint((x, y, rows, inks) => dots(room, x, y, rows, inks));
  return (cell) => {
    for (let x = 7; x <= 24; x += 1) {
      for (let y = FRONT_TOP; y <= FRONT_FOOT; y += 1) {
        const at = ((y - FRONT_TOP) * 18 + x - 7) * 4;
        const [r, g, b, a] = room.data.subarray(at, at + 4);
        if (isFront(x, y) && a > 0) dot(cell, LEFT + x, TOP + y + dropped(x), hex((r << 16) | (g << 8) | b));
      }
    }
  };
}
const walls = (put) => {
  for (let y = 0; y < 21; y += 1) put(0, y, ['daabaabaabaabaabad'.replace(/b/g, y % 7 === 3 ? 'a' : 'b')], ROOM);
  put(7, 0, ['.oo.', 'oYyo', 'oyyo'], ROOM);
};
const him = (put, face, brush) => {
  put(brush === 0 ? 0 : 15, brush === 0 ? 5 : 6, BRUSH[brush], { w: '#ffffff', b: '#c89868' });
  put(3, 3, HEAD, MAN);
  put(3, 3, face, MAN);
  put(0, 12, FOAM, TUB);
  put(14, 9, DUCK, TUB);
};
inside((put) => (walls(put), him(put, SINGS, 0)))(8);
inside((put) => (walls(put), him(put, SINGS, 1)))(9);
inside((put) => (walls(put), him(put, SEES, 0)))(10);
const CURTAIN = { r: '#c0b8d0', d: '#2860a8', b: '#4890d8', l: '#78b8f0', w: '#ffffff' };
const curtain = (put, wide) => {
  put(0, 4, ['r'.repeat(18)], CURTAIN);
  for (let y = 5; y < 21; y += 1) {
    put(0, y, [Array.from({ length: wide }, (_each, x) => (x === wide - 1 && wide < 18 ? 'd' : x % 4 === 3 ? 'd' : (x + (y % 8 < 4 ? 0 : 4)) % 8 === 1 && y % 4 === 2 ? 'w' : x % 4 === 0 ? 'l' : 'b')).join('')], CURTAIN);
  }
};
inside((put) => (walls(put), him(put, SEES, 0), curtain(put, 6)))(11);
inside((put) => (walls(put), him(put, SEES, 0), curtain(put, 13)))(12);
inside((put) => (walls(put), curtain(put, 18)))(13);

// The front, as it goes over: the outside of it for as long as that is up, and then the
// inside, which nobody has seen for forty years, with his towel on the hook.
const FALL_LEFT = 5;
const FALL_WIDE = 38;
const MIDDLE = (FALL_WIDE - 1) / 2;
for (let x = 2; x < FALL_WIDE - 2; x += 1) {
  for (let y = 0; y < 7; y += 1) dot(14, FALL_LEFT + x, HINGE - 2 + y, y === 0 || y === 6 || x === 2 || x === FALL_WIDE - 3 ? D : y < 3 ? E : y < 5 ? B : A);
}
/** As far as the trees there are along the end of the glade, and no farther. */
const LONG = 34;
/** Half as wide as it is, `v` down it from the foot: square, and then the gable. */
const half = (v) => (v <= 25 ? FALL_WIDE / 2 : FALL_WIDE / 2 - (v - 25) * 1.1);
/** The way in, which is as wide as whoever is stood in it, and the window over it. */
const DOOR = [8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 7, 7, 6, 4];
const WINDOW = { 22: 4, 23: 6, 24: 6, 25: 6, 26: 6, 27: 6, 28: 6, 29: 6 };
const isHole = (u, v) => Math.abs(u - MIDDLE) < (DOOR[v] ?? WINDOW[v] ?? 0);
/** `long` is how much of it is seen: all of it once it is down. */
function lying(cell, long) {
  const there = (u, v) => v >= 0 && v < LONG && Math.abs(u - MIDDLE) < half(v) && !isHole(u, v);
  const step = Math.ceil(LONG / long);
  for (let row = 0; row < long; row += 1) {
    const v = Math.floor((row * LONG) / long);
    for (let u = 0; u < FALL_WIDE; u += 1) {
      if (!there(u, v)) continue;
      const edge = !there(u - 1, v) || !there(u + 1, v) || !there(u, v - step) || !there(u, v + step);
      const batten = (v >= 19 && v <= 21) || v >= 30;
      const nail = batten && v % 5 === 1 && u % 6 === 3;
      dot(cell, FALL_LEFT + u, HINGE + row, edge || nail ? D : batten ? (v === 19 || v === 30 ? '#c0a078' : E) : u % 6 === 0 ? A : u % 6 === 1 ? '#a88868' : B);
    }
  }
}
lying(15, 19);
lying(16, LONG);
draw(16, FALL_LEFT + 30, HINGE + 4, ['..k...', 'kkkkk.', 'kwpwk.', 'kpwpk.', 'kwpwk.', 'kpwpk.', 'kwpwk.', 'kpwpk.', 'kwpwk.', 'kpwpk.', '.kkkkk'], { k: '#803840', w: '#ffffff', p: '#f0a0a0' });
write(asset('hermit-hut.png'), out);
