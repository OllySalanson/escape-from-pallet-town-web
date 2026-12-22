import type { GridSize, PackItemId } from '../items';
import { dithered, scatter } from './arenaHall';
import { paintKitRoom, type KitRoom } from './kitRoomArt';

/**
 * BAG (Olly, 22 Dec 2026): the pack the player is wearing, hung open from the
 * kit room's rail, and the chest open on the floor under it. Two places and
 * nothing else, so there is one thing to read: what is coming with me.
 *
 * `bagRoom` is where everything stands on whatever screen it is asked to fill,
 * and `paintBagRoom` paints it a game pixel to the pixel in the same stone,
 * light and gold as RESCUE (`kitRoomArt.ts`). The things themselves are the
 * screen's own buttons, laid over it (`ui/bagView.ts`). Phaser-free.
 */

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface BagRoomAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels: the bag is drawn no bigger than the harbour. */
  readonly world: number;
  /** Played by finger: every square is a fingertip across. */
  readonly touch: boolean;
  readonly pack: GridSize;
  /** How many kinds the chest has a place for. */
  readonly kinds: number;
}

/** Everything but `unit` is in game pixels. */
export interface BagRoom {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  /** One square across. */
  readonly cell: number;
  readonly rail: number;
  /** The row the wall meets the floor. */
  readonly wallFoot: number;
  /** The rucksack, and the squares in it. */
  readonly bag: Box;
  readonly squares: Box;
  /** The chest, and the room inside it. */
  readonly chest: Box;
  readonly inside: Box;
  /** How many places the chest shows at once. */
  readonly columns: number;
  readonly rows: number;
  /** What is said along the foot. */
  readonly foot: Box;
  /** A short, wide room stands the chest beside the bag rather than under it. */
  readonly beside: boolean;
  /** The foot's button stands under its words rather than beside them. */
  readonly stackedFoot: boolean;
}

/** The least a finger can be asked to hit, in CSS pixels. */
export const FINGERTIP = 44;
/** A square on a desk: an icon and two pixels all round it. */
const SQUARE = 20;
const RAIL = 4;
/** The rucksack round its squares: its sides, its thrown-back flap and its foot. */
export const BAG = { side: 9, top: 18, foot: 9 } as const;
/** The chest round its things. */
const CHEST = { side: 7, top: 6, foot: 6 } as const;
const EDGE = 5;
/** A name and two lines of what it does, and a little air under them: more on a phone, where the button stands right under it. */
export const SAID = { beside: 41, over: 44 } as const;
/** The fewest places across a chest stands: under this it is a box. */
const LEAST_COLUMNS = 5;
const WIDE_CHEST = 12;

function fitted(ask: BagRoomAsk, unit: number, beside: boolean): BagRoom | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const cell = ask.touch ? Math.max(SQUARE, Math.ceil(FINGERTIP / unit - 0.01)) : SQUARE;
  const stackedFoot = ask.touch && !beside && width < 260;
  // What hangs from the rail, and what is said along the foot.
  const over = ask.touch ? Math.max(cell, 22) + 6 : 26;
  const said = stackedFoot ? SAID.over + cell + 3 : Math.max(SAID.beside, ask.touch ? cell + 6 : 0);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const squares = { width: ask.pack.width * cell, height: ask.pack.height * cell };
  const bagSize = { width: squares.width + BAG.side * 2, height: squares.height + BAG.top + BAG.foot };
  const floor = foot.y - 4;
  const room = floor - over;
  const across = beside ? width - EDGE * 3 - bagSize.width - 8 : width - EDGE * 2;
  const mostColumns = Math.floor((across - CHEST.side * 2) / cell);
  const down = beside ? room : room - bagSize.height - 5;
  const mostRows = Math.floor((down - CHEST.top - CHEST.foot) / cell);
  if (bagSize.width > width - 2 || bagSize.height > room || mostColumns < Math.min(LEAST_COLUMNS, beside ? 4 : LEAST_COLUMNS) || mostRows < 1) {
    return null;
  }
  // As wide as a chest is, and wider only where it takes that to see everything in it.
  let columns = Math.min(WIDE_CHEST, mostColumns);
  while (columns < mostColumns && Math.ceil(ask.kinds / columns) > mostRows) {
    columns += 1;
  }
  // And as deep as the room for it: on an upright phone a chest of two rows
  // stood at the far end of a stretch of bare wall.
  const rows = Math.min(mostRows, Math.max(beside ? 3 : Math.max(2, Math.min(4, Math.floor(down / 45))), Math.ceil(ask.kinds / columns)));
  const chestSize = { width: columns * cell + CHEST.side * 2, height: rows * cell + CHEST.top + CHEST.foot };
  // What room is left over goes round them rather than under them.
  const slack = beside ? 0 : Math.max(0, down - chestSize.height);
  const total = bagSize.width + 8 + chestSize.width;
  const left = Math.round((width - total) / 2);
  const bag: Box = {
    ...bagSize,
    x: beside ? left : Math.round((width - bagSize.width) / 2),
    y: over + (beside ? Math.round((room - bagSize.height) / 2) : Math.min(40, Math.round(slack * 0.3))),
  };
  const chest: Box = {
    ...chestSize,
    x: beside ? left + bagSize.width + 8 : Math.round((width - chestSize.width) / 2),
    y: beside ? floor - chestSize.height : bag.y + bag.height + 5 + Math.min(40, Math.round(slack * 0.3)),
  };
  return {
    unit,
    width,
    height,
    cell,
    rail: RAIL,
    wallFoot: Math.min(height - 20, chest.y + Math.min(12, Math.round(chest.height * 0.2))),
    bag,
    squares: { x: bag.x + BAG.side, y: bag.y + BAG.top, ...squares },
    chest,
    inside: { x: chest.x + CHEST.side, y: chest.y + CHEST.top, width: columns * cell, height: rows * cell },
    columns,
    rows,
    foot,
    beside,
    stackedFoot,
  };
}

/**
 * Where everything stands: the bag over the chest at the biggest whole pixel
 * that shows two rows of the chest, or beside it where the room is too short
 * for one over the other. The smallest window there is gets one row.
 */
export function bagRoom(ask: BagRoomAsk): BagRoom {
  // A finger's squares are a fingertip at any size, so there the pixel is as
  // near twice a CSS one as the glass can draw it, and the pictures are the
  // size of the thumb that presses them.
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  let last: BagRoom | null = null;
  for (const wanted of [2, 1]) {
    // A finger's pictures are not shrunk by half to show a second row of them: that scrolls.
    const least = ask.touch && wanted > 1 ? Math.ceil(most * 0.7) : 1;
    for (let device = most; device >= least; device -= 1) {
      const unit = device / ask.ratio;
      const over = fitted(ask, unit, false);
      const beside = fitted(ask, unit, true);
      const best = over && over.rows >= wanted ? over : beside && beside.rows >= Math.max(2, wanted) ? beside : null;
      if (best) {
        return best;
      }
      last ??= over ?? beside;
    }
  }
  return last ?? squashed(ask);
}

/** A window smaller than any the game is played in still gets a room rather than nothing. */
function squashed(ask: BagRoomAsk): BagRoom {
  const room = fitted({ ...ask, width: 320, height: 400, touch: false }, 1, false);
  if (!room) {
    throw new Error('The bag has no room at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 320, ask.height / 400)) };
}

/* --- Painting it ------------------------------------------------------------ */

type Rgb = readonly [number, number, number];
type Put = (x: number, y: number, ink: Rgb) => void;

const OUTLINE: Rgb = [24, 16, 24];
const GOLD: Rgb = [248, 200, 64];
const GOLD_LIT: Rgb = [248, 232, 152];
const GOLD_DEEP: Rgb = [176, 120, 40];
const STRAP: Rgb = [112, 72, 40];
const STRAP_LIT: Rgb = [152, 104, 56];
const STRAP_DEEP: Rgb = [72, 48, 32];
const IRON: Rgb = [72, 72, 88];
const IRON_LIT: Rgb = [136, 136, 152];
const IRON_DEEP: Rgb = [40, 40, 56];

/** A pack's cloth from its darkest fold to its lit edge, and its lining: its own icon's colours. */
export interface Cloth {
  readonly ramp: readonly Rgb[];
  readonly lining: readonly [Rgb, Rgb];
}

const CLOTHS: Readonly<Record<PackItemId, Cloth>> = {
  satchel: { ramp: [[64, 48, 32], [88, 72, 48], [120, 104, 80], [160, 136, 104], [192, 168, 128]], lining: [[56, 40, 32], [72, 52, 40]] },
  'raid-pack': { ramp: [[32, 64, 48], [48, 96, 64], [72, 128, 88], [112, 168, 128], [152, 200, 160]], lining: [[72, 32, 40], [92, 44, 48]] },
  'ranger-pack': { ramp: [[24, 48, 72], [40, 80, 104], [64, 112, 144], [96, 152, 184], [144, 192, 216]], lining: [[72, 36, 40], [92, 48, 48]] },
  'hauler-frame': { ramp: [[48, 48, 64], [72, 80, 96], [104, 112, 128], [152, 160, 176], [192, 200, 216]], lining: [[52, 40, 48], [68, 52, 60]] },
};

export const clothOf = (pack: string | undefined): Cloth => CLOTHS[(pack as PackItemId) ?? 'raid-pack'] ?? CLOTHS['raid-pack'];

/** The wall and floor behind it all: the kit room, along from the arch. */
function wallOf(room: BagRoom): KitRoom {
  const { bag, chest, width } = room;
  const middle = Math.round(bag.x + bag.width / 2);
  const least = Math.max(bag.width, room.beside ? 0 : chest.width) / 2;
  const apart = Math.max(least + 28, Math.min(least + 46, width / 2 - 20));
  const clear = !room.beside && width / 2 - bag.width / 2 > 74;
  return {
    width,
    height: room.height,
    middle,
    wallFoot: room.wallFoot,
    stood: room.wallFoot + 20,
    front: room.wallFoot + 40,
    arch: { half: 0, top: 0, spring: 0 },
    rail: room.rail,
    torches: [],
    glows: [
      { x: middle, y: Math.round(bag.y + bag.height * 0.4) },
      { x: Math.round(chest.x + chest.width / 2), y: Math.round(chest.y + chest.height * 0.3) },
    ],
    drapes: clear ? [-1, 1].map((side) => Math.round(width / 2 + side * Math.max(bag.width / 2 + 30, apart - 24))) : [],
  };
}

export function paintBagRoom(into: Uint8ClampedArray, room: BagRoom, pack: string | undefined): void {
  const { width, height } = room;
  const put: Put = (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return;
    }
    const at = (y * width + x) * 4;
    into[at] = r;
    into[at + 1] = g;
    into[at + 2] = b;
    into[at + 3] = 255;
  };
  paintKitRoom(into, wallOf(room));
  // What each stands clear of is darker for it.
  const shade = (box: Box, dx: number, dy: number, strength: number): void => {
    for (let y = box.y + dy; y < box.y + box.height + dy; y += 1) {
      for (let x = box.x + dx; x < box.x + box.width + dx; x += 1) {
        if (x < 0 || y < 0 || x >= width || y >= height || !dithered(strength, x, y)) {
          continue;
        }
        const at = (y * width + x) * 4;
        put(x, y, [into[at] * 0.45, into[at + 1] * 0.42, into[at + 2] * 0.5]);
      }
    }
  };
  shade(room.bag, 4, 5, 0.8);
  shade({ ...room.chest, y: room.chest.y + 4 }, 4, 3, 0.85);
  paintPack(room, clothOf(pack), put);
  paintChest(room, put);
}

/** How far in from a box's corner its edge is on this row: a corner taken off round. */
function roundedBy(down: number, corner: number): number {
  return down >= corner ? 0 : Math.round(corner - Math.sqrt(corner * corner - (corner - down - 0.5) ** 2));
}

/** Where a rucksack is drawn: hung from a rail, or put down where the player stands (`packDownArt.ts`). */
export interface OpenPack {
  readonly bag: Box;
  readonly squares: Box;
  readonly cell: number;
  /** How wide the picture it is in is: with no room beside it, its side pockets are pulled in. */
  readonly width: number;
  /** The row of the rail it hangs from, or null for one that is on the ground. */
  readonly rail: number | null;
}

/**
 * The rucksack open: its flap thrown back behind it, a pocket down each side,
 * its mouth wide, and, hung up, the straps it hangs by over the rail's hooks.
 */
export function paintPack(room: OpenPack, { ramp, lining }: Cloth, put: Put): void {
  const { bag, squares, rail } = room;
  const middle = Math.round(bag.x + bag.width / 2);
  const at = (level: number, x: number, y: number): Rgb => {
    const clamped = Math.max(0, Math.min(ramp.length - 1, level));
    const whole = Math.floor(clamped);
    return ramp[Math.min(ramp.length - 1, dithered(clamped - whole, x, y) ? whole + 1 : whole)];
  };
  // Two straps up to hooks on the rail, clear of the sign between them.
  for (const side of rail === null ? [] : [-1, 1]) {
    const hook = rail ?? 0;
    const x0 = middle + side * Math.round(bag.width / 2 - 14);
    for (let y = hook + 1; y < bag.y + 4; y += 1) {
      for (let dx = -3; dx <= 2; dx += 1) {
        const edge = dx === -3 || dx === 2;
        put(x0 + dx, y, edge ? OUTLINE : dx === -2 ? STRAP_LIT : dx === 1 ? STRAP_DEEP : STRAP);
      }
    }
    for (let dx = -4; dx <= 3; dx += 1) {
      for (let y = hook - 1; y <= hook + 4; y += 1) {
        const edge = dx === -4 || dx === 3 || y === hook - 1 || y === hook + 4;
        put(x0 + dx, y, edge ? OUTLINE : y === hook ? GOLD_LIT : y > hook + 2 ? GOLD_DEEP : GOLD);
      }
    }
  }
  // The handle it is carried by, over the flap.
  for (let y = bag.y - 6; y < bag.y + 2; y += 1) {
    for (let dx = -13; dx < 13; dx += 1) {
      const across = Math.abs(dx + 0.5);
      const ring = Math.hypot(Math.max(0, across - 6), Math.min(0, y - bag.y) + 0.5);
      if (ring < 6.6 && ring > 2) {
        put(middle + dx, y, ring > 5.6 || ring < 2.8 ? OUTLINE : dx < 0 && ring > 4 ? STRAP_LIT : ring > 4 ? STRAP : STRAP_DEEP);
      }
    }
  }
  // Its side pockets, behind the body.
  for (const side of [-1, 1]) {
    const deep = Math.min(5, room.width < bag.width + 12 ? 1 : 5);
    const top = squares.y + Math.round(squares.height * 0.42);
    const foot = bag.y + bag.height - 5;
    for (let y = top; y < foot; y += 1) {
      const cut = Math.max(roundedBy(y - top, 4), roundedBy(foot - 1 - y, 4));
      const reach = deep - cut;
      for (let out = 0; out < reach; out += 1) {
        const x = side < 0 ? bag.x - 1 - out : bag.x + bag.width + out;
        put(x, y, out === reach - 1 || y === top || y === foot - 1 ? OUTLINE : at(side < 0 ? 2.4 : 1.2, x, y));
      }
    }
  }
  const flap = squares.y - 5;
  for (let y = bag.y; y < bag.y + bag.height; y += 1) {
    const down = y - bag.y;
    const up = bag.y + bag.height - 1 - y;
    const inset = Math.max(roundedBy(down, 14), roundedBy(up, 8));
    for (let x = bag.x + inset; x < bag.x + bag.width - inset; x += 1) {
      const from = x - (bag.x + inset);
      const to = bag.x + bag.width - inset - 1 - x;
      if (from === 0 || to === 0 || down === 0 || up === 0) {
        put(x, y, OUTLINE);
        continue;
      }
      // The flap thrown back over the top is the lit side of the cloth, and the body rounds away under it.
      const thrown = y < flap;
      const fold = Math.sin((x - middle) * 0.16 + scatter(3, 7) * 6) * 0.25;
      let level = thrown ? 3.1 - down * 0.07 + fold : 2.2 + fold;
      level += from < 3 ? 1 : 0;
      level += down < 3 ? 0.8 : 0;
      level -= to < 4 ? 1 : 0;
      level -= up < 4 ? 1.1 : 0;
      if (y === flap || y === flap + 1) {
        level = y === flap ? 0.2 : 1;
      }
      put(x, y, at(level, x, y));
    }
  }
  // Stitching round the flap, and its two buckles.
  for (let x = bag.x + 9; x < bag.x + bag.width - 9; x += 1) {
    if ((x - bag.x) % 4 < 2) {
      put(x, flap - 3, ramp[4]);
      put(x, bag.y + bag.height - 5, ramp[3]);
    }
  }
  for (const side of [-1, 1]) {
    const x0 = middle + side * Math.round(bag.width / 2 - 14);
    for (let y = bag.y + 1; y < flap + 3; y += 1) {
      for (let dx = -3; dx <= 2; dx += 1) {
        const buckle = y >= flap - 4 && y <= flap;
        const edge = dx === -3 || dx === 2 || y === flap + 2;
        put(x0 + dx, y, edge ? OUTLINE : buckle ? (dx === -2 || y === flap - 4 ? GOLD_LIT : dx === 1 || y === flap ? GOLD_DEEP : GOLD) : dx === -2 ? STRAP_LIT : dx === 1 ? STRAP_DEEP : STRAP);
      }
    }
  }
  // Its mouth: a lip, and the lining going down into the dark.
  for (let y = squares.y - 2; y < squares.y + squares.height + 2; y += 1) {
    for (let x = squares.x - 2; x < squares.x + squares.width + 2; x += 1) {
      const rim = y === squares.y - 2 || x === squares.x - 2 || y === squares.y + squares.height + 1 || x === squares.x + squares.width + 1;
      const under = y - squares.y < 3 || x - squares.x < 2;
      const column = Math.floor((x - squares.x) / room.cell);
      const row = Math.floor((y - squares.y) / room.cell);
      const seam = (x - squares.x) % room.cell === room.cell - 1 || (y - squares.y) % room.cell === room.cell - 1;
      const inner = x >= squares.x && y >= squares.y && x < squares.x + squares.width && y < squares.y + squares.height;
      put(x, y, rim || !inner ? (rim ? OUTLINE : [16, 12, 20]) : seam ? shadeOf(lining[0], 0.62) : under ? shadeOf(lining[0], 0.8) : (column + row) % 2 === 0 ? lining[1] : lining[0]);
    }
  }
}

const shadeOf = ([r, g, b]: Rgb, by: number): Rgb => [Math.round(r * by), Math.round(g * by), Math.round(b * by)];

const PLANK: readonly Rgb[] = [[40, 24, 24], [64, 40, 32], [96, 60, 36], [128, 84, 48], [168, 116, 68], [200, 148, 92]];

/** The chest from over it: planked sides with a lit rim, iron at its corners, and dark inside. */
function paintChest(room: BagRoom, put: Put): void {
  const { chest, inside } = room;
  const right = chest.x + chest.width - 1;
  const foot = chest.y + chest.height - 1;
  for (let y = chest.y; y <= foot; y += 1) {
    for (let x = chest.x; x <= right; x += 1) {
      const from = Math.min(x - chest.x, right - x);
      const over = Math.min(y - chest.y, foot - y);
      if (from + over < 1) {
        continue;
      }
      const edge = Math.min(from, over);
      const inner = x >= inside.x - 1 && x <= inside.x + inside.width && y >= inside.y - 1 && y <= inside.y + inside.height;
      if (edge === 0) {
        put(x, y, OUTLINE);
      } else if (inner) {
        const lip = x === inside.x - 1 || y === inside.y - 1 || x === inside.x + inside.width || y === inside.y + inside.height;
        const down = y - inside.y;
        const board = Math.floor((x - inside.x) / 37 + scatter(Math.floor(down / 13), 5) * 3);
        const joint = down % 13 === 12;
        const dark = down < 3 || x - inside.x < 2;
        put(x, y, lip ? OUTLINE : dark ? [24, 16, 20] : joint ? [32, 20, 22] : dithered(scatter(board, Math.floor(down / 13)) * 0.7, x, y) ? [56, 36, 30] : [48, 30, 28]);
      } else {
        const top = y < inside.y - 1;
        const under = y > inside.y + inside.height;
        const grain = scatter(Math.floor(x / 5), top || under ? y : Math.floor(y / 9)) * 0.9;
        const level = (top ? 3.6 : under ? 2.4 : x < inside.x ? 3.1 : 2.1) + (edge === 1 ? 1 : 0) - (under && edge === 1 ? 1.6 : 0) + grain - 0.4;
        const whole = Math.max(0, Math.min(PLANK.length - 1, Math.floor(level) + (dithered(level - Math.floor(level), x, y) ? 1 : 0)));
        put(x, y, PLANK[whole]);
      }
    }
  }
  // Iron on its corners, a stud in each.
  const iron = 13;
  for (const cx of [0, 1]) {
    for (const cy of [0, 1]) {
      for (let a = 0; a < iron; a += 1) {
        for (let b = 0; b < iron; b += 1) {
          const x = cx ? right - a : chest.x + a;
          const y = cy ? foot - b : chest.y + b;
          const inner = x >= inside.x - 1 && x <= inside.x + inside.width && y >= inside.y - 1 && y <= inside.y + inside.height;
          if (inner || a + b < 1) {
            continue;
          }
          const edge = a === 0 || b === 0 || a === iron - 1 || b === iron - 1;
          const stud = a >= 2 && a <= 3 && b >= 2 && b <= 3;
          put(x, y, edge ? OUTLINE : stud ? (a === 3 && b === 3 ? IRON_LIT : [200, 200, 216]) : cy ? IRON_DEEP : a === 1 || b === 1 ? IRON_LIT : IRON);
        }
      }
    }
  }
}
