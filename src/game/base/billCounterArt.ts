import { dithered, scatter } from './arenaHall';
import { clothOf, FINGERTIP, SAID, type Box } from './bagRoomArt';

/**
 * BILL'S counter seen from the player's side of it (Olly, 22 Dec 2026: "at his
 * counter, the goods stood on it, BILL lifts up the one you point at, it drops
 * into your green bag"). He is behind it with his machine humming at his back,
 * what he sells stands either side of him, and between the two is the player's
 * own bag, put down open where a thing let go of falls in.
 *
 * `billCounter` is where everything stands on whatever screen it is asked to
 * fill, and `paintBillCounter` paints it a game pixel to the pixel, in the inks
 * of his cottage (`rooms.ts`) and of the bag's own cloth. The brass rail, the X
 * and the foot are where the other rooms of the kind have them. BILL and his
 * goods are the screen's own, laid over it (`ui/billCounterScreen.ts`).
 * Phaser-free.
 */

export interface BillCounterAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  /** Played by finger: every place on the counter is a fingertip across. */
  readonly touch: boolean;
  /** How many things he has out. */
  readonly goods: number;
}

/** Everything but `unit` is in game pixels. */
export interface BillCounter {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  readonly middle: number;
  /** The brass rail, the same in every room of the kind. */
  readonly rail: number;
  /** The row the top of BILL'S picture is on: the counter's back edge hides him from `HIDDEN_FROM` down. */
  readonly him: number;
  /** The counter's back edge, and the one on the player's side. */
  readonly back: number;
  readonly front: number;
  /** The player's bag, stood open on it, and the row of its near lip, which a thing goes down behind. */
  readonly bag: Box;
  readonly lip: number;
  /** A place for each of his goods, in their order: what is pressed, with the thing stood on `stands`. */
  readonly places: readonly (Box & { readonly stands: number })[];
  /** The row what a trade takes lies along. */
  readonly parts: number;
  readonly foot: Box;
  readonly stackedFoot: boolean;
}

/** What he holds up is drawn this many times its size on the counter. */
export const HELD = 2;
/** A thing's picture on the counter. */
export const GOOD = 16;
/** From this row of his picture down he is behind the counter. */
export const HIDDEN_FROM = 68;
/** Where his hands have a thing, from the top of his picture: over his head, and out over the bag. */
export const OVERHEAD = 23;
export const OVER_THE_BAG = 84;
/** Under what he holds over his head there is this much of his own picture bare above him. */
const ABOVE_HIM = GOOD * HELD - OVERHEAD;
const RAIL = 4;
const EDGE = 5;
const SIGN_FOOT = 21;
const BAG_SIZE = { width: 62, height: 40 } as const;
/** A thing, the tag it stands behind, and the air before the next row of them. */
const ROW = { deep: 33, tag: 13 } as const;
/** The counter's edge, what a trade takes lying against it, and air. */
const BEFORE_IT = 28;
const MOST_APART = 40;
/** The air between one of his goods and the next. */
const BETWEEN = 2;

function fitted(ask: BillCounterAsk, unit: number): BillCounter | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 20;
  const stackedFoot = ask.touch && width < 260;
  // Only the sign is over him: the X and the money are clear of his machine wherever there is the width.
  const over = ask.touch && width < 320 ? Math.max(tip, 22) + 6 : SIGN_FOOT + 3;
  const said = stackedFoot ? SAID.over + tip + 3 : Math.max(SAID.beside, ask.touch ? tip : 0);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const middle = width / 2;

  // As many either side of the bag, the first of them in the middle of each side and then outwards.
  const wing = middle - BAG_SIZE.width / 2 - EDGE - 4;
  const least = Math.max(GOOD + 6, tip + BETWEEN);
  const inARow = Math.min(4, Math.floor(wing / least));
  if (inARow < 1) {
    return null;
  }
  const rows = Math.max(1, Math.ceil(ask.goods / (inARow * 2)));
  const across = Math.max(1, Math.ceil(ask.goods / rows / 2));
  const apart = Math.min(Math.max(MOST_APART, least), Math.floor(wing / across));

  const row = Math.max(ROW.deep, tip + 1);
  const standing = Math.max(HIDDEN_FROM - OVER_THE_BAG + BAG_SIZE.height + 34, rows * row + 8);
  const needed = over + ABOVE_HIM + HIDDEN_FROM + standing + BEFORE_IT;
  const slack = foot.y - 4 - needed;
  if (slack < 0) {
    return null;
  }
  // An upright phone has far more wall and floor than there is anything to put on: he is brought down to the thumb, and his goods spread.
  const him = over + ABOVE_HIM + Math.min(stackedFoot ? 60 : 26, Math.round(slack * 0.38));
  const back = him + HIDDEN_FROM;
  const deeper = Math.min(stackedFoot ? 28 : 18, Math.round(slack * 0.25));
  const deep = row + Math.min(7, Math.floor(deeper / 2 / rows));
  const front = back + standing + deeper;
  const bag: Box = { ...BAG_SIZE, x: middle - BAG_SIZE.width / 2, y: him + OVER_THE_BAG - 6 };
  const first = back + 3 + Math.round((front - back - 5 - rows * deep) / 2);
  const places = Array.from({ length: ask.goods }, (_, index) => {
    const row = Math.floor(index / (across * 2));
    const here = Math.min(across * 2, ask.goods - row * across * 2);
    const left = Math.ceil(here / 2);
    const at = index - row * across * 2;
    // From the bag outwards on either side, and read from left to right.
    const centre = at < left ? middle - BAG_SIZE.width / 2 - 4 - (left - at - 0.5) * apart : middle + BAG_SIZE.width / 2 + 4 + (at - left + 0.5) * apart;
    const y = first + row * deep;
    return { x: Math.round(centre - apart / 2) + 1, y, width: apart - BETWEEN, height: deep - 1, stands: y + deep - ROW.tag - 4 };
  });
  return { unit, width, height, middle, rail: RAIL, him, back, front, bag, lip: bag.y + 9, places, parts: front + 9, foot, stackedFoot };
}

/** The biggest whole number of the screen's own pixels that it all fits at. */
export function billCounter(ask: BillCounterAsk): BillCounter {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    const room = fitted(ask, device / ask.ratio);
    if (room) {
      return room;
    }
  }
  // A window smaller than any the game is played in still gets a room rather than nothing.
  const room = fitted({ ...ask, width: 400, height: 240, touch: false }, 1);
  if (!room) {
    throw new Error('BILL\'S counter has no room at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 400, ask.height / 240)) };
}

type Rgb = readonly [number, number, number];
type Put = (x: number, y: number, ink: Rgb) => void;

const OUTLINE: Rgb = [24, 16, 24];
const GOLD: Rgb = [248, 200, 64];
const GOLD_LIT: Rgb = [248, 232, 152];
const GOLD_DEEP: Rgb = [176, 120, 40];
/** His wall, dark to lit. */
const WALL: readonly Rgb[] = [[40, 40, 64], [56, 60, 88], [80, 84, 116], [112, 116, 148], [148, 152, 180], [184, 188, 208]];
/** The top of the counter, and the front of it. */
const TOP: readonly Rgb[] = [[92, 84, 116], [128, 120, 156], [164, 156, 188], [197, 189, 213], [222, 216, 234], [244, 240, 248]];
const FRONT: readonly Rgb[] = [[32, 32, 48], [48, 48, 68], [66, 66, 88], [82, 82, 106], [108, 106, 134]];
/** His machine's glass, and the metal round it. */
const GLASS: readonly Rgb[] = [[16, 56, 56], [24, 88, 80], [40, 128, 104], [72, 176, 136], [136, 224, 176], [208, 248, 216]];
const METAL: readonly Rgb[] = [[36, 48, 60], [60, 76, 88], [92, 112, 120], [132, 152, 156], [180, 196, 196]];

const stepOf = (ramp: readonly Rgb[], level: number, x: number, y: number): Rgb => {
  const clamped = Math.max(0, Math.min(ramp.length - 1, level));
  const whole = Math.floor(clamped);
  return ramp[Math.min(ramp.length - 1, dithered(clamped - whole, x, y) ? whole + 1 : whole)];
};

/** Paints the room into `into`, four bytes a pixel, with `pack` the bag that is put down open in it. */
export function paintBillCounter(into: Uint8ClampedArray, room: BillCounter, pack: string | undefined): void {
  const { width, height, rail, back, front, middle } = room;
  const put: Put = (x, y, [r, g, b]) => {
    if (x >= 0 && y >= 0 && x < width && y < height) {
      into.set([r, g, b, 255], (y * width + x) * 4);
    }
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      put(x, y, y < back ? wallAt(room, x, y) : y < front ? topAt(room, x, y) : frontAt(room, x, y));
    }
  }
  const tube = tubeOf(room);
  for (const side of [-1, 1] as const) {
    paintTube(middle + side * tube.out, tube.top, back, put);
  }
  for (let x = 0; x < width; x += 1) {
    [GOLD_LIT, GOLD, GOLD_DEEP, OUTLINE].forEach((ink, row) => put(x, rail + row, ink));
    [OUTLINE, TOP[5]].forEach((ink, row) => put(x, back + row, ink));
  }
  shadeUnder(room, into, put);
  paintBag(room, clothOf(pack), put);
}

/** How far out the two tubes of his machine stand, and how high they go. */
function tubeOf({ middle, him, rail }: BillCounter): { readonly out: number; readonly top: number } {
  return { out: Math.min(104, Math.round((middle + 26) / 2) + 2), top: Math.max(rail + 26, him - 4) };
}

/** Panelled and going up into the dark, with the green of his machine on it. */
function wallAt(room: BillCounter, x: number, y: number): Rgb {
  const { middle, back, him } = room;
  const { out } = tubeOf(room);
  const lamp = Math.max(0, 1 - Math.hypot((x + 0.5 - middle) / 120, (y - him - 30) / 96));
  const glow = Math.max(0, 1 - Math.hypot(Math.abs(x + 0.5 - middle) - out, (y - back + 40) * 0.8) / 46);
  const seam = (x - middle + 4000) % 40;
  const level = 0.4 + lamp * 3.4 + (seam === 39 ? -0.9 : seam === 0 ? 0.5 : 0) - (back - y < 5 ? 0.8 : 0);
  const ink = stepOf(WALL, level, x, y);
  return dithered(glow * 0.55, x + 1, y) ? [Math.round(ink[0] * 0.6), Math.min(255, Math.round(ink[1] * 1.12 + 14)), Math.round(ink[2] * 0.95)] : ink;
}

/** One of the pair he changes places with things in: a glass tube of green light, capped and standing on its works. */
function paintTube(centre: number, top: number, foot: number, put: Put): void {
  const half = 19;
  const works = foot - 14;
  for (let y = top; y < foot; y += 1) {
    const down = y - top;
    // The cap is round, the glass straight, the works under it a little wider.
    const wide = y >= works ? half + 3 : down < 12 ? Math.round(Math.sqrt(Math.max(0, 1 - ((12 - down) / 12.5) ** 2)) * half) : half;
    for (let dx = -wide; dx < wide; dx += 1) {
      const across = (dx + 0.5) / wide;
      const edge = dx === -wide || dx === wide - 1 || down === 0;
      const x = centre + dx;
      if (edge) {
        put(x, y, OUTLINE);
      } else if (y >= works) {
        const panel = Math.abs(dx + 0.5) < 9 && y > works + 3 && y < foot - 2;
        put(x, y, y === works ? OUTLINE : panel ? ((y - works) % 3 === 0 ? [168, 80, 32] : [224, 128, 48]) : stepOf(METAL, 3.4 - (across + 1) * 1.4 + (y === works + 1 ? 1 : 0), x, y));
      } else if (down < 14) {
        put(x, y, down === 13 ? OUTLINE : stepOf(METAL, 3.8 - (across + 1) * 1.5 - (down > 10 ? 0.8 : 0), x, y));
      } else {
        // Brightest along its middle, with a lick of white down its left where the lamp catches it.
        const lit = 3.6 - Math.abs(across) * 2.8 + Math.sin((y - top) * 0.45) * 0.45;
        put(x, y, dx === Math.round(-wide * 0.62) || (dx === Math.round(-wide * 0.62) + 1 && down < 34) ? GLASS[5] : stepOf(GLASS, lit, x, y));
      }
    }
  }
}

/** The top of the counter, lit where the bag stands. */
function topAt({ middle, back, front }: BillCounter, x: number, y: number): Rgb {
  const lamp = Math.max(0, 1 - Math.hypot((x + 0.5 - middle) / 190, (y - (back + front) / 2) / 70));
  const own = (scatter(Math.floor(x / 9 + y * 1.7), y) - 0.5) * 0.24;
  const edge = front - y;
  return stepOf(TOP, edge <= 1 ? 1 : edge <= 4 ? 4.4 : 2.5 + lamp * 2 + own, x, y);
}

/** Its front, planked, going down into the dark at the player's knees. */
function frontAt({ middle, front }: BillCounter, x: number, y: number): Rgb {
  const down = y - front;
  if (down === 0) {
    return OUTLINE;
  }
  const seam = (x - middle + 4000) % 34;
  const lamp = Math.max(0, 1 - Math.abs(x + 0.5 - middle) / 220);
  return stepOf(FRONT, (down < 5 ? 0.6 : 2.5) + lamp * 1.3 - down * 0.022 + (seam === 33 ? -1.3 : seam === 0 ? 0.6 : 0), x, y);
}

/** What stands on the counter is darker under it: the bag, and each of his goods. */
function shadeUnder({ bag, places, width, front }: BillCounter, into: Uint8ClampedArray, put: Put): void {
  const dim = (x: number, y: number): void => {
    if (x >= 0 && x < width && y < front) {
      const at = (y * width + x) * 4;
      put(x, y, [Math.round(into[at] * 0.68), Math.round(into[at + 1] * 0.66), Math.round(into[at + 2] * 0.74)]);
    }
  };
  const pool = (cx: number, cy: number, wide: number, tall: number): void => {
    for (let y = Math.floor(cy - tall); y <= cy + tall; y += 1) {
      for (let x = Math.floor(cx - wide); x <= cx + wide; x += 1) {
        const far = Math.hypot((x + 0.5 - cx) / wide, (y + 0.5 - cy) / tall);
        if (far < 0.8 || (far < 1 && dithered(0.5, x, y))) {
          dim(x, y);
        }
      }
    }
  };
  pool(bag.x + bag.width / 2 + 2, bag.y + bag.height - 1, bag.width / 2 + 5, 5);
  for (const { x, width: wide, stands } of places) {
    pool(x + wide / 2, stands, 8, 2.4);
  }
}

/** The player's bag from in front, undone: its flap thrown back behind, its mouth open, a pocket with a buckle on it. */
function paintBag({ bag }: BillCounter, { ramp, lining }: ReturnType<typeof clothOf>, put: Put): void {
  const middle = bag.x + bag.width / 2;
  const foot = bag.y + bag.height;
  const lit = (level: number, x: number, y: number): Rgb => stepOf(ramp, level, x, y);
  // The flap, thrown back and stood up behind the mouth.
  for (let y = bag.y - 9; y < bag.y + 6; y += 1) {
    const down = y - (bag.y - 9);
    const wide = bag.width / 2 - 5 - (down < 6 ? Math.round(6 - Math.sqrt(36 - (6 - down - 0.5) ** 2)) : 0);
    for (let x = middle - wide; x < middle + wide; x += 1) {
      const edge = x === middle - wide || x === middle + wide - 1 || down === 0;
      put(x, y, edge ? OUTLINE : down === 3 && (x - bag.x) % 4 < 2 ? ramp[4] : lit(1.7 + (down < 3 ? 0.8 : 0) - ((x - middle) / wide) * 0.4, x, y));
    }
  }
  // Its body, rounder at the foot.
  for (let y = bag.y + 4; y < foot; y += 1) {
    const up = foot - 1 - y;
    const inset = up < 7 ? Math.round(7 - Math.sqrt(49 - (7 - up - 0.5) ** 2)) : 0;
    for (let x = bag.x + inset; x < bag.x + bag.width - inset; x += 1) {
      const from = x - bag.x - inset;
      const to = bag.x + bag.width - inset - 1 - x;
      put(x, y, from === 0 || to === 0 || up === 0 ? OUTLINE : lit(2.5 - ((x - middle) / bag.width) * 1.7 - (up < 5 ? 0.9 : 0) + (from < 3 ? 0.7 : 0), x, y));
    }
  }
  // Its mouth: dark inside, the lining showing at the back of it, and a lit lip all the way round.
  const mouth = { cx: middle, cy: bag.y + 5, wide: bag.width / 2, tall: 6.5 };
  for (let y = bag.y - 3; y <= bag.y + 13; y += 1) {
    for (let x = bag.x - 1; x <= bag.x + bag.width; x += 1) {
      const far = Math.hypot((x + 0.5 - mouth.cx) / mouth.wide, (y + 0.5 - mouth.cy) / mouth.tall);
      const inner = Math.hypot((x + 0.5 - mouth.cx) / (mouth.wide - 4), (y + 0.5 - mouth.cy) / (mouth.tall - 2.6));
      if (far > 1) {
        continue;
      }
      const down = y + 0.5 - mouth.cy;
      const inside = down < -1.5 ? lining[1] : down < 0.5 ? lining[0] : ([28, 14, 22] as const);
      const rim = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => Math.hypot((x + dx + 0.5 - mouth.cx) / mouth.wide, (y + dy + 0.5 - mouth.cy) / mouth.tall) > 1);
      put(x, y, inner <= 1 ? inside : rim ? (down > 0 ? ramp[0] : OUTLINE) : down > 0 ? ramp[4] : ramp[2]);
    }
  }
  // The pocket on the front of it, and the strap over that with its buckle.
  const pocket: Box = { x: middle - 17, y: bag.y + 20, width: 34, height: 14 };
  for (let y = pocket.y; y < pocket.y + pocket.height; y += 1) {
    for (let x = pocket.x; x < pocket.x + pocket.width; x += 1) {
      const from = Math.min(x - pocket.x, pocket.x + pocket.width - 1 - x);
      const over = Math.min(y - pocket.y, pocket.y + pocket.height - 1 - y);
      if (from + over >= 2) {
        put(x, y, from === 0 || over === 0 || (from + over === 2 && y > pocket.y + 6) ? ramp[0] : lit(2.7 - ((x - middle) / 34) * 1.2 + (y - pocket.y < 3 ? 0.9 : 0), x, y));
      }
    }
  }
  for (let y = pocket.y - 3; y < pocket.y + 8; y += 1) {
    for (let dx = -3; dx <= 2; dx += 1) {
      const edge = dx === -3 || dx === 2 || y === pocket.y + 7;
      const buckle = y >= pocket.y + 1 && y <= pocket.y + 5;
      put(middle + dx, y, edge ? OUTLINE : buckle ? (dx === -2 || y === pocket.y + 1 ? GOLD_LIT : dx === 1 || y === pocket.y + 5 ? GOLD_DEEP : GOLD) : dx === -2 ? [152, 104, 56] : [112, 72, 40]);
    }
  }
}
