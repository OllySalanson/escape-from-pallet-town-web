import { DUSK_CLOUD, GOLD_CLOUD, pour } from './cloud';
import { drawStars, duskSky } from './duskSky';
import type { Film, FilmPainter, FilmSetting } from './film';
import { letterbox, LETTERBOX, sayInBox } from './letters';
import { PIKACHU_SHEET, pikachuRiding } from './loot';
import { bar, blank, chance, clamp, curve, disc, easeIn, easeOut, flash, glow, ink, lay, layTurned, lerp, share, shape, smooth, stroke, type Picture, type Point } from './pixels';
import { THINGS_TAKEN } from '../base/planetHeist';
import { pinchedLetter } from './titleShot';

/**
 * Whoever is behind TEAM PLANET, seen once: inside the ship, at a round window
 * its own ring slides past, with a cat. The town's things go by on the ring,
 * and then a piece of it that is not there any more. His chair comes round, and
 * there is no more of his face from the front than there was from the back. The
 * window shuts like an eye, and the last thing left is the cat's two.
 *
 * It says that bringing things home is felt up there, and that he is enjoying
 * it. It says no name, because nobody in the harbour knows it either.
 */

const LINES = [
  { said: '???: Somebody is picking my ring apart.', from: 900, to: 3250 },
  { said: '???: Good. I was getting bored.', from: 3950, to: 5450 },
] as const;
/** The bitten-out piece goes by the middle of the window as he says so. */
const GAP_PASSES = 2050;
const TURNS = [3280, 3900] as const;
const EYES_OPEN = 3800;
const SHUTS = [5080, 5500] as const;
const EYES_GO = 5830;

export const BOSS_MS = 6000;

/** What the film is told: the icons still up there, for a ring that has lost what this save has brought home. */
export interface BossTold {
  readonly stillTaken: readonly string[];
}

const DARK = ink('#05040b');
const BODY = ink('#07060e');
const CHAIR = ink('#181029');
const TUFT = ink('#2a1c40');
const GOLD = ['#3a2604', '#7c5410', '#c89020', '#f8d030', '#fff4a8'].map(ink);
const EYE = ink('#ffe26a');

/** How fast the ring goes by, in pixels a second, and how deep it is. */
const RING_SPEED = 62;
const RING_DEEP = 25;

export const BOSS: Film<BossTold> = {
  id: 'boss',
  lengthMs: BOSS_MS,
  needs: [...THINGS_TAKEN.map(({ icon }) => ({ kind: 'icon', name: icon }) as const), PIKACHU_SHEET],
  sounds: [
    { atMs: 100, effect: 'planetLooms' },
    { atMs: 900, effect: 'textAdvance' },
    { atMs: 3280, effect: 'spin' },
    { atMs: 3950, effect: 'textAdvance' },
    { atMs: 5080, effect: 'barrierLifts' },
    { atMs: 5480, effect: 'landThud' },
  ],
  words: LINES.map(({ said }) => said),
  endsIn: 'black',
  still: { atMs: 2700, holdMs: 2600 },
  open: openBoss,
};

function openBoss({ width, height, sheet }: FilmSetting, told: BossTold): FilmPainter {
  const upright = height > width;
  const radius = Math.round(upright ? width * 0.4 : Math.min(height * 0.345, width * 0.3));
  const window = { x: Math.round(width / 2), y: upright ? Math.round(height * 0.38) : LETTERBOX + radius + 4 };
  const sky = { ...duskSky(width, Math.round(window.y + radius * 1.5)), solid: true };
  const room = roomRound(width, height, window, radius, true);
  const unlit = roomRound(width, height, window, radius, false);
  const back = rimLit(fromBehind());
  const inFront = fromInFront();
  const front = rimLit(inFront);
  const floor = floorUnder(window, radius);
  // His chair on the floor where there is floor to be seen, and as high as the box leaves him where there is not.
  const seat = { x: window.x, y: Math.max(Math.round(window.y - Math.max(20, radius * 0.24)), floor + 12 - HIM.height) };
  /** Over his head, so the piece that is gone is seen to go by. */
  const ringY = window.y - Math.round(radius * 0.54);

  // --- what is on the ring, and the piece of it that is gone
  const left = THINGS_TAKEN.map(({ icon }) => icon).filter((icon) => (told?.stillTaken ?? THINGS_TAKEN.map(({ icon: each }) => each)).includes(icon));
  const riders = [pikachuRiding(sheet).picture, pinchedLetter(), ...left.map((icon) => sheet({ kind: 'icon', name: icon }))];
  /** Where on the ring each rides, from the middle of the gap: ahead of it and behind it. */
  const spots = [96, 150, 208, 262, -88, -142, -196, -250].map((from, index) => ({ from, picture: riders[index % riders.length], scale: index === 0 ? 1.35 : 1.5 }));

  return (screen, ms) => {
    lay(screen, sky, 0, 0);
    if (sky.height < height) {
      bar(screen, 0, sky.height, width, height - sky.height, DARK);
    }
    drawStars(screen, ms, window.y);
    const inWindow = (x: number, y: number): number => (Math.hypot(x - window.x, y - window.y) < radius + 12 ? 1 : 0);
    pour(screen, {
      ms: ms * 1.6,
      fine: 1.4,
      eye: { x: ms * 0.02, y: 0 },
      cover: (x, y) => inWindow(x, y) * clamp((y - window.y - radius * 0.34) / (radius * 0.5)) * 0.9,
      colours: DUSK_CLOUD,
      lit: { colours: GOLD_CLOUD, amount: (_x, y) => clamp((y - window.y - radius * 0.4) / radius) * 0.55 },
    });
    ringGoesBy(screen, { x: window.x, y: ringY, radius, ms, spots });
    lay(screen, ms < SHUTS[1] - 120 ? room : unlit, 0, 0);

    const shut = easeIn(share(ms, ...SHUTS));
    if (shut > 0) {
      shutter(screen, window, radius, shut);
    }

    // --- him, and the cat
    const rise = Math.round((1 - easeOut(share(ms, 0, 1100))) * 46);
    const turning = share(ms, ...TURNS);
    const round = Math.cos(smooth(turning) * Math.PI);
    // With the window shut there is no light behind him, and he is only a darker dark.
    const seen = round >= 0 ? back : ms >= SHUTS[1] ? inFront : front;
    const y = seat.y + rise + Math.round(Math.sin(ms / 640));
    laySquashed(screen, seen, seat.x, y, Math.max(0.16, Math.abs(round)));
    flash(screen, DARK, share(ms, SHUTS[1] - 60, SHUTS[1] + 160));
    if (round < 0) {
      const open = clamp((ms - EYES_OPEN) / 90) * (ms > 4640 && ms < 4730 ? 0 : 1);
      const gone = clamp((ms - EYES_GO) / 90);
      catsEyes(screen, seat.x - round * CAT_EYES.x, y + CAT_EYES.y, open * (1 - gone), ms > SHUTS[0]);
      // The ring on his own finger, as the light finds it.
      if (ms < SHUTS[1]) {
        glint(screen, seat.x - round * FINGER.x, y + FINGER.y, share(ms, 4180, 4620));
      }
    }

    // Lights on the walls.
    for (let index = 0; index < 14 && ms < SHUTS[1]; index += 1) {
      if (chance(Math.floor(ms / 340 + chance(index, 5) * 9), index) > 0.35) {
        const side = index % 2 === 0 ? 1 : -1;
        const x = window.x + side * (radius + 20 + Math.floor(chance(index, 6) * Math.max(6, width / 2 - radius - 26)));
        bar(screen, x, window.y - radius * 0.7 + chance(index, 7) * radius * 1.7, 2, 1, GOLD[3]);
      }
    }
    for (const { said, from, to } of LINES) {
      if (ms >= from && ms < to) {
        sayInBox(screen, said, ms - from);
      }
    }
    letterbox(screen, 1);
    flash(screen, DARK, 1 - share(ms, 0, 450));
  };
}

// --- the window ------------------------------------------------------------------

/** Where the wall meets the floor. */
const floorUnder = (window: { readonly y: number }, radius: number): number => Math.round(window.y + radius * 1.42);

/** The wall of the ship with a round hole in it: ribbed steel, its rivets, and a gold rim round the glass. */
function roomRound(width: number, height: number, window: { readonly x: number; readonly y: number }, radius: number, lit: boolean): Picture {
  const room = blank(width, height, ink('#0b0917'));
  const seam = ink('#17132a');
  const deep = ink('#06050d');
  for (let x = window.x % 46; x < width; x += 46) {
    bar(room, x, 0, 1, height, seam);
    bar(room, x + 1, 0, 2, height, deep);
    for (let y = 9; y < height; y += 23) {
      bar(room, x - 4, y, 1, 1, seam);
      bar(room, x + 6, y, 1, 1, seam);
    }
  }
  // The floor, and what comes in at the window lying on it.
  const floor = floorUnder(window, radius);
  if (floor < height) {
    bar(room, 0, floor, width, height - floor, ink('#100c1e'));
    bar(room, 0, floor, width, 1, ink('#2a2142'));
    for (let row = floor + 8; row < height; row += 14) {
      bar(room, 0, row, width, 1, seam);
    }
    if (lit) {
      disc(room, window.x, floor + radius * 0.36, radius * 1.18, radius * 0.27, ink('#2c1836'));
      disc(room, window.x, floor + radius * 0.36, radius * 0.86, radius * 0.18, ink('#4a2440'));
      disc(room, window.x, floor + 11, 40, 5, ink('#0c0817'));
    }
  }
  const rims = [
    { by: 13, colour: ink('#05040b') },
    { by: 12, colour: GOLD[0] },
    { by: 11, colour: lit ? GOLD[1] : ink('#2c1d08') },
    { by: 8, colour: GOLD[0] },
    { by: 7, colour: ink('#231a35') },
    { by: 2, colour: ink('#05040b') },
  ];
  for (const { by, colour } of rims) {
    disc(room, window.x, window.y, radius + by, radius + by, colour);
  }
  // Bolts round it.
  for (let index = 0; index < 24; index += 1) {
    const turn = (index / 24) * Math.PI * 2;
    bar(room, window.x + Math.cos(turn) * (radius + 5) - 1, window.y + Math.sin(turn) * (radius + 5) - 1, 2, 2, GOLD[lit && Math.sin(turn) < 0 ? 1 : 0]);
  }
  for (let y = -radius; y < radius; y += 1) {
    const reach = Math.floor(Math.sqrt(radius * radius - (y + 0.5) ** 2));
    room.data.fill(0, (window.y + y) * width + Math.max(0, window.x - reach), (window.y + y) * width + Math.min(width, window.x + reach));
  }
  return room;
}

/** The ship's ring from inside it: a road of gold going past the window, with a bite out of it. */
function ringGoesBy(screen: Picture, { x, y, radius, ms, spots }: { readonly x: number; readonly y: number; readonly radius: number; readonly ms: number; readonly spots: readonly { readonly from: number; readonly picture: Picture; readonly scale: number }[] }): void {
  const along = ((ms - GAP_PASSES) * RING_SPEED) / 1000;
  const bend = (dx: number): number => (dx * dx) / (radius * 7);
  for (let column = Math.max(0, x - radius); column < Math.min(screen.width, x + radius); column += 1) {
    const dx = column - x;
    const place = Math.floor(dx - along);
    const top = Math.round(y + bend(dx));
    for (let row = 0; row < RING_DEEP; row += 1) {
      // The bite: ragged both ends, a step to every few pixels of its depth.
      const step = Math.floor(row / 3);
      if (place > -34 - chance(step, 21) * 9 && place < 34 + chance(step, 22) * 9) {
        continue;
      }
      const lane = row === 0 || row === RING_DEEP - 1 ? 3 : row === 9 || row === 16 ? 0 : row < 9 ? 3 : row < 16 ? 2 : 1;
      const plate = ((place % 38) + 38) % 38 === 0 ? -1 : 0;
      const shine = Math.abs(((place + row * 2) % 190) + (place < 0 ? 190 : 0) - 95) < 7 ? 1 : 0;
      const nearBite = Math.abs(place) < 52 ? -1 : 0;
      screen.data[(top + row) * screen.width + column] = GOLD[clamp(lane + plate + shine + nearBite, 0, 4)];
    }
  }
  for (const { from, picture, scale } of spots) {
    const dx = from + along;
    if (Math.abs(dx) < radius + 40) {
      layTurned(screen, picture, x + dx, y + bend(dx) + 9 - (picture.height * scale) / 2 + Math.round(Math.sin(ms / 260 + from) * 1.2), scale, 0);
    }
  }
  // Crumbs of it, still coming away.
  for (let index = 0; index < 9; index += 1) {
    const side = index % 2 === 0 ? 1 : -1;
    const fall = (ms / 900 + chance(index, 31)) % 1;
    bar(screen, x + along + side * (33 - fall * 9 - chance(index, 32) * 12), y + chance(index, 33) * RING_DEEP + fall * fall * 46, 2 - (index % 3 === 0 ? 1 : 0), 2 - (index % 3 === 0 ? 1 : 0), GOLD[index % 4 === 0 ? 4 : 2]);
  }
}

/** The window's shutter, eight blades turning in: `k` is how shut it is. */
function shutter(screen: Picture, window: { readonly x: number; readonly y: number }, radius: number, k: number): void {
  const steels = [ink('#1c162c'), ink('#120e1f')];
  const edge = ink('#4a3b62');
  const hole = radius * (1 - k) * 1.06;
  const turned = k * 0.9;
  const blades = Array.from({ length: 8 }, (_blade, index) => {
    const turn = turned + (index / 8) * Math.PI * 2;
    return { x: Math.cos(turn), y: Math.sin(turn) };
  });
  for (let dy = -radius; dy < radius; dy += 1) {
    const reach = Math.floor(Math.sqrt(radius * radius - (dy + 0.5) ** 2));
    for (let dx = -reach; dx < reach; dx += 1) {
      let far = -Infinity;
      let which = 0;
      for (let index = 0; index < 8; index += 1) {
        const out = dx * blades[index].x + dy * blades[index].y;
        if (out > far) {
          far = out;
          which = index;
        }
      }
      if (far > hole || k >= 1) {
        screen.data[(window.y + dy) * screen.width + window.x + dx] = far < hole + 1.5 && k < 1 ? edge : steels[which % 2];
      }
    }
  }
}

// --- him, his chair and his cat ------------------------------------------------------

/** The size his picture is drawn at, and how far down it the back of the chair begins: its middle is the seat's. */
const HIM = { width: 200, height: 190 } as const;
const MIDDLE = HIM.width / 2;
/** Where the cat's eyes are from the front, and the finger with the ring on it, off his middle. */
const CAT_EYES = { x: 61, y: 69 } as const;
const FINGER = { x: -58, y: 97 } as const;

const across = (points: readonly Point[]): Point[] => [...points, ...points.map(([x, y]) => [HIM.width - x, y] as const).reverse()];

/** The chair's own shape: wings, a high round back, arms, and the one leg it turns on. */
function chair(to: Picture, colour: number): void {
  shape(to, across([...curve([MIDDLE, 14], [80, 13], [62, 20], [57, 44]), ...curve([57, 44], [54, 66], [52, 80], [48, 92]), [44, 146], [70, 152], [MIDDLE, 153]]), colour);
  shape(to, across([[MIDDLE - 7, 150], [MIDDLE - 6, 172], [MIDDLE - 34, 182], [MIDDLE - 34, 187], [MIDDLE, 187]]), colour);
}

function arms(to: Picture, colour: number): void {
  for (const side of [1, -1]) {
    const x = (from: number): number => MIDDLE + side * from;
    shape(to, [[x(40), 104], [x(66), 102], [x(74), 106], [x(75), 114], [x(70), 119], [x(68), 148], [x(42), 150]], colour);
  }
}

/** From behind: the chair's back, buttoned, the top of his head over it, and an arm out to the cat. */
function fromBehind(): Picture {
  const him = blank(HIM.width, HIM.height);
  shape(him, headShape(2), BODY);
  chair(him, CHAIR);
  arms(him, CHAIR);
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 4 - (row % 2 === 0 ? 0 : 1); column += 1) {
      bar(him, MIDDLE - 27 + column * 18 + (row % 2 === 0 ? 0 : 9) - 1, 40 + row * 20, 2, 2, TUFT);
    }
  }
  drawCat(him, MIDDLE - 61, 104, -1);
  // His hand, along the cat's back.
  stroke(him, curve([MIDDLE - 36, 92], [MIDDLE - 44, 84], [MIDDLE - 50, 82], [MIDDLE - 57, 84], 10), 8, BODY);
  return him;
}

/** From in front: the light is all behind him, so he is a collar, a tie and a hand with a ring on it. */
function fromInFront(): Picture {
  const him = blank(HIM.width, HIM.height);
  chair(him, CHAIR);
  shape(him, headShape(26), BODY);
  // Shoulders, padded; the jacket; and one leg over the other.
  shape(him, across([[MIDDLE, 60], [MIDDLE - 9, 62], ...curve([MIDDLE - 12, 65], [MIDDLE - 30, 67], [MIDDLE - 41, 72], [MIDDLE - 44, 88]), [MIDDLE - 47, 112], [MIDDLE - 34, 134], [MIDDLE, 138]]), BODY);
  arms(him, CHAIR);
  for (const side of [1, -1]) {
    stroke(him, curve([MIDDLE + side * 40, 84], [MIDDLE + side * 50, 92], [MIDDLE + side * 50, 98], [MIDDLE + side * 58, 101], 12), 12, BODY);
  }
  shape(him, [[MIDDLE - 36, 128], [MIDDLE + 30, 122], [MIDDLE + 46, 130], [MIDDLE + 44, 140], [MIDDLE + 20, 146], [MIDDLE + 24, 176], [MIDDLE + 38, 182], [MIDDLE + 36, 187], [MIDDLE + 14, 187], [MIDDLE + 6, 148], [MIDDLE - 34, 146]], BODY);
  // The collar and the knot of his tie, and nothing at all over them.
  const cloth = ink('#3b3350');
  const thread = GOLD[2];
  stroke(him, [[MIDDLE - 9, 62], [MIDDLE - 1, 74]], 2, cloth);
  stroke(him, [[MIDDLE + 9, 62], [MIDDLE + 1, 74]], 2, cloth);
  shape(him, [[MIDDLE - 3, 73], [MIDDLE + 3, 73], [MIDDLE + 5, 98], [MIDDLE, 106], [MIDDLE - 5, 98]], GOLD[1]);
  stroke(him, [[MIDDLE - 3, 74], [MIDDLE + 2, 74]], 1, thread);
  stroke(him, [[MIDDLE - 13, 66], [MIDDLE - 15, 82], [MIDDLE - 2, 112]], 1, TUFT);
  stroke(him, [[MIDDLE + 13, 66], [MIDDLE + 15, 82], [MIDDLE + 2, 112]], 1, TUFT);
  drawCat(him, MIDDLE + 61, 104, 1);
  return him;
}

/** A head and its hair, swept back, its chin `down` from the top of it plus thirty. */
function headShape(top: number): Point[] {
  return across([...curve([MIDDLE, top], [MIDDLE - 11, top - 1], [MIDDLE - 15, top + 6], [MIDDLE - 14, top + 16], 10), [MIDDLE - 15, top + 21], [MIDDLE - 12, top + 24], ...curve([MIDDLE - 12, top + 24], [MIDDLE - 11, top + 33], [MIDDLE - 7, top + 37], [MIDDLE, top + 38], 8)]);
}

/** Sat up on the arm of the chair with its feet at `x`, `y`, its tail hanging down the outside of it. */
function drawCat(to: Picture, x: number, y: number, side: 1 | -1): void {
  const at = (points: readonly Point[]): Point[] => points.map(([dx, dy]) => [x + dx * side, y + dy] as const);
  shape(to, at([...curve([-11, 0], [-14, -16], [-8, -24], [-5, -28], 8), [5, -28], ...curve([5, -28], [9, -24], [14, -14], [12, 0], 8)]), BODY);
  disc(to, x, y - 34, 11, 9, BODY);
  shape(to, at([[-11, -34], [-11, -49], [-3, -41]]), BODY);
  shape(to, at([[11, -34], [11, -49], [3, -41]]), BODY);
  stroke(to, at(curve([9, -3], [22, -2], [14, 18], [19, 26], 16)), 4, BODY);
  stroke(to, at(curve([19, 26], [21, 32], [27, 31], [27, 25], 8)), 3, BODY);
}

/**
 * The window behind him, on every edge of him that faces it: a line of gold
 * over a line of dark gold, bright at the top and gone by the floor.
 */
function rimLit(him: Picture): Picture {
  const lit = { ...him, data: him.data.slice() };
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < him.width && y < him.height && him.data[y * him.width + x] !== 0;
  for (let y = 0; y < him.height; y += 1) {
    const fade = y / 128;
    for (let x = 0; x < him.width; x += 1) {
      if (!inside(x, y)) {
        continue;
      }
      const out = x < MIDDLE ? -1 : 1;
      const bare = !inside(x, y - 1) || !inside(x + out, y);
      const second = !inside(x, y - 2) || !inside(x + out * 2, y) || !inside(x + out, y - 1);
      const step = bare ? 3.7 - fade * 3.4 : second ? 1.9 - fade * 2.4 : -1;
      if (step >= 0) {
        lit.data[y * him.width + x] = GOLD[Math.min(4, Math.round(step))];
      }
    }
  }
  // Where one dark thing is in front of another, a thin line of what light there is.
  for (let y = 1; y < him.height; y += 1) {
    for (let x = 1; x < him.width - 1; x += 1) {
      const at = y * him.width + x;
      if (him.data[at] === BODY && him.data[at - him.width] === CHAIR && lit.data[at] === BODY && y < 120) {
        lit.data[at] = ink('#6a4a24');
      }
    }
  }
  return lit;
}

/** A picture stood with its top middle on `x`, `y`, `wide` of its own width: a chair part way round. */
function laySquashed(to: Picture, from: Picture, x: number, y: number, wide: number): void {
  if (wide >= 0.999) {
    lay(to, from, x - from.width / 2, y);
    return;
  }
  const reach = Math.floor((from.width / 2) * wide);
  for (let row = Math.max(0, -y); row < Math.min(from.height, to.height - y); row += 1) {
    for (let dx = Math.max(-reach, -x); dx < Math.min(reach, to.width - x); dx += 1) {
      const pixel = from.data[row * from.width + Math.floor((dx + 0.5) / wide + from.width / 2)];
      if (pixel !== 0) {
        to.data[(y + row) * to.width + x + dx] = pixel;
      }
    }
  }
}

function catsEyes(to: Picture, x: number, y: number, open: number, slits: boolean): void {
  if (open <= 0) {
    return;
  }
  const deep = slits ? 3 : Math.max(1, Math.round(4 * open));
  for (const side of [-1, 1]) {
    const left = Math.round(x) + (side < 0 ? -7 : 2);
    glow(to, left + 2.5, y, 9, ink('#c88a20'), 0.7 * open);
    bar(to, left, y - Math.floor(deep / 2), 5, deep, EYE);
    bar(to, left + 1, y - Math.floor(deep / 2), 3, 1, GOLD[4]);
    bar(to, left + 2, y - Math.floor(deep / 2), 1, deep, DARK);
  }
}

/** A star of light that opens and shuts. */
function glint(to: Picture, x: number, y: number, k: number): void {
  bar(to, x - 1, y - 1, 3, 2, GOLD[3]);
  const reach = Math.round(lerp(0, 5, Math.sin(k * Math.PI)));
  if (reach > 0) {
    bar(to, x - reach, y, reach * 2 + 1, 1, GOLD[4]);
    bar(to, x, y - reach, 1, reach * 2 + 1, GOLD[4]);
  }
}
