import { classBallPixels } from '../arena/classBall';
import { DOJO_CLASS_IDS } from '../arena/dojoRecord';
import type { PaintedPicture } from '../world/minimap';
import { FINGERTIP, SAID, type Box, type Feet } from './roomMeasures';
import { putInto, type Put, type Rgb } from './roomGround';
import { lawnGrid, type LawnGrid, type Stand } from './teamRoomArt';

/**
 * THE BATTLE ARENA's counter, seen from your side of the mat (23 Dec 2026): the
 * day's regulars stood along the back wall with their BLACK BELT in the middle
 * of them, whoever the cursor is on a step out from the rest with theirs in
 * front of them, and yours with their backs to us across from those. It was
 * three lists one after another.
 *
 * And who goes: three rings on the near end of the same mat, and everybody else
 * at home stood on the boards in front of it.
 *
 * It is the room it is opened in, off that room's own sheet (`base/dojoSheet.ts`)
 * and made as wide as the glass. `arenaMat` and `whoGoesRoom` are where everybody
 * stands, `paintArenaMat` and `paintWhoGoes` the room itself. Phaser-free.
 */

export interface ArenaAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  readonly touch: boolean;
}

/** Everything but `unit` is in game pixels, here and in `WhoGoesRoom`. */
export interface ArenaMat {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  /** It goes on to every edge of the glass. */
  readonly whole: true;
  /** The row the wall meets the floor. */
  readonly wallFoot: number;
  /** What hangs on it: your class and your run, the balls on loan, and the cup of the week. */
  readonly classBoard: Box | null;
  readonly rack: Box;
  readonly cupBoard: Box;
  /** Where each of them stands along it, and all of them there is to press. */
  readonly row: readonly Feet[];
  readonly place: { readonly width: number; readonly height: number };
  /** The middle of theirs and of yours, on the mat, and from one of them to the next. */
  readonly theirs: Feet;
  readonly yours: Feet;
  readonly apart: number;
  readonly mat: Box;
  readonly foot: Box;
  readonly stackedFoot: boolean;
}

/** How far whoever is looked at steps out from the rest. */
export const STEPS_OUT = 11;
const EDGE = 5;
/** How far under their feet somebody's press goes. */
const UNDER_FEET = 5;
/** FireRed's own wall, from the top of the room to the boards. */
const WALL = 32;
/** From the foot of the wall to the feet of whoever stands along it. */
const OFF_THE_WALL = 17;
/** The side of a battle's picture, and the most of it anybody is over their feet. */
const BIG = 64;
const TALL = 58;
const BOARD = { width: 48, height: 32 } as const;
const RACK = { width: 40, height: 32 } as const;
const TILE = 16;

const unitsToTry = ({ touch, ratio, world }: ArenaAsk): readonly number[] => {
  const most = Math.max(1, Math.round((touch ? Math.ceil(2 * ratio - 0.01) / ratio : Math.max(1, world)) * ratio));
  return Array.from({ length: most }, (_, at) => (most - at) / ratio);
};

/** What every room of it has: how big it is, and the line along the foot. */
function framed({ width: wide, height: tall, touch }: ArenaAsk, unit: number) {
  const width = Math.floor(wide / unit / 2) * 2;
  const height = Math.floor(tall / unit);
  const tip = touch ? Math.ceil(FINGERTIP / unit - 0.01) : 0;
  const stackedFoot = touch && width < 260;
  const said = stackedFoot ? SAID.over + tip + 3 : Math.max(SAID.beside, tip);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  return { unit, width, height, tip, stackedFoot, foot, floor: foot.y - 4 };
}

function matFitted(ask: ArenaAsk & { readonly regulars: number }, unit: number, beside: boolean): ArenaMat | null {
  const { width, height, tip, stackedFoot, foot, floor } = framed(ask, unit);
  const apart = Math.min(beside ? 44 : 54, Math.floor((width - BIG - 6) / 2));
  const side = apart * 2 + BIG;
  // On a short glass they stand along the wall over yours, and theirs are out to the right of them.
  const along = beside ? width - side - 2 : width;
  const each = Math.min(32, Math.floor((along - 6) / ask.regulars));
  if (width < 150 || apart < 40 || each < Math.max(18, tip)) {
    return null;
  }
  const least = WALL + OFF_THE_WALL + STEPS_OUT + 50;
  const spare = beside ? floor - (WALL + OFF_THE_WALL + TALL) : floor - TALL - least;
  if (spare < 0) {
    return null;
  }
  // An upright phone has room left over: some of it is wall, and the rest is mat between the two sides.
  const wallFoot = WALL + (beside ? 0 : Math.min(48, Math.round(spare * 0.35)));
  const rowFeet = wallFoot + OFF_THE_WALL;
  const over = beside ? 0 : spare - (wallFoot - WALL);
  const middle = along / 2;
  const row = Array.from({ length: ask.regulars }, (_, at) => ({ x: Math.round(middle + (at - (ask.regulars - 1) / 2) * each), y: rowFeet }));
  // As in a battle: theirs a little to the right and yours a little to the left, as far as there is room to.
  const aside = beside ? 0 : Math.max(0, Math.min(56, Math.floor((width - side) / 2) - 3));
  const theirs = beside
    ? { x: width - Math.round(side / 2) - 1, y: floor - 9 }
    : { x: width / 2 + aside, y: least + (wallFoot - WALL) + Math.round(over * 0.4) };
  const yours = { x: beside ? Math.round(side / 2) + 1 : width / 2 - aside, y: floor };
  const hung = hang(wallFoot, beside ? { from: along + 2, to: width - 4 } : { from: ask.touch ? tip + 7 : 26, to: width - 4 });
  const margin = Math.max(4, Math.min(40, Math.round((width - 180) * 0.16)));
  const matWide = Math.floor((width - margin * 2) / TILE) * TILE;
  const matTop = rowFeet + 6;
  return {
    unit,
    width,
    height,
    whole: true,
    wallFoot,
    ...hung,
    row,
    // Pressed from their feet to their hair, or to the foot of what hangs over them.
    place: { width: each, height: Math.max(tip, beside ? 28 : Math.min(28, rowFeet + UNDER_FEET - (hung.rack.y + RACK.height))) },
    theirs,
    yours,
    apart,
    mat: { x: Math.round((width - matWide) / 2), y: matTop, width: matWide, height: floor - matTop },
    foot,
    stackedFoot,
  };
}

/** The three of them as evenly along the wall as it allows; your class's board is the one it can do without. */
function hang(wallFoot: number, { from, to }: { readonly from: number; readonly to: number }): Pick<ArenaMat, 'classBoard' | 'rack' | 'cupBoard'> {
  const y = Math.round((wallFoot - WALL) * 0.6);
  const all = BOARD.width * 2 + RACK.width;
  const three = to - from - all >= 4;
  const taken = three ? all : all - BOARD.width;
  const gap = Math.max(1, Math.min(44, Math.floor((to - from - taken) / (three ? 2 : 1))));
  const left = Math.round((from + to - taken - gap * (three ? 2 : 1)) / 2);
  const rack = left + (three ? BOARD.width + gap : 0);
  return {
    classBoard: three ? { x: left, y, ...BOARD } : null,
    rack: { x: rack, y, ...RACK },
    cupBoard: { x: rack + RACK.width + gap, y, ...BOARD },
  };
}

/** At the biggest whole pixel with room for both sides one in front of the other, or beside each other where the glass is short. */
export function arenaMat(ask: ArenaAsk & { readonly regulars: number }): ArenaMat {
  for (const unit of unitsToTry(ask)) {
    for (const beside of [false, true]) {
      const room = matFitted(ask, unit, beside);
      if (room) {
        return room;
      }
    }
  }
  // A window smaller than any the game is played in still gets a mat rather than nothing.
  const room = matFitted({ ...ask, width: 400, height: 240, touch: false }, 1, false);
  if (!room) {
    throw new Error("THE BATTLE ARENA's mat has no room at any size.");
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 400, ask.height / 240)) };
}

/** Where a side stands: the first to fight in the middle and nearest the other side, one to either hand. */
export function sideOn({ theirs, yours, apart }: ArenaMat, which: 'theirs' | 'yours', count: number): readonly Feet[] {
  const { x, y } = which === 'theirs' ? theirs : yours;
  const back = which === 'theirs' ? -5 : 0;
  if (count === 2) {
    return [{ x: x - Math.round(apart / 2), y }, { x: x + Math.round(apart / 2), y: y + back }];
  }
  return [{ x, y }, { x: x - apart, y: y + back }, { x: x + apart, y: y + back }].slice(0, count);
}

/* --- Who goes ---------------------------------------------------------------- */

export interface WhoGoesRoom extends LawnGrid {
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  readonly whole: true;
  /** The end of the mat, and the ring for each of the three on it: the gold one first. */
  readonly mat: Box;
  readonly rings: readonly Stand[];
  readonly ring: number;
  /** The boards everybody else is stood on. */
  readonly boards: Box;
  readonly foot: Box;
  readonly stackedFoot: boolean;
  /** There is room for the sign over it. */
  readonly signed: boolean;
}

/** From a ring's middle to the end of the mat. */
const TO_THE_END = 14;
/** The room over somebody in a ring, and over the rows on the boards: roomy first, then close. */
const HEADROOM = [
  { ring: 62, row: 50, lawn: 50 },
  { ring: 56, row: 46, lawn: 44 },
  { ring: 52, row: 36, lawn: 36 },
] as const;

function whoFitted(ask: ArenaAsk & { readonly home: number }, unit: number, head: (typeof HEADROOM)[number]): WhoGoesRoom | null {
  const { width, height, tip, stackedFoot, foot, floor } = framed(ask, unit);
  const signed = height > 200 || !ask.touch;
  const over = signed ? Math.max(24, ask.touch ? tip + 6 : 0) : 2;
  const feet = over + head.ring;
  const asked = { width, touch: ask.touch, tip: tip || 17, nearest: floor - 7, others: ask.home };
  const bare = lawnGrid({ ...asked, furthest: feet + TO_THE_END + head.lawn }, head);
  if (!bare || width < 150) {
    return null;
  }
  // An upright phone has boards left over in front of everybody: the mat has some of it.
  const left = floor - 7 - (feet + TO_THE_END + head.lawn) - (bare.rows - 1) * 62;
  const spare = Math.max(0, Math.min(36, Math.floor(left / 2)));
  const at = feet + spare;
  const grid = lawnGrid({ ...asked, furthest: at + TO_THE_END + head.lawn }, head) ?? bare;
  const ring = Math.min(60, Math.floor((width - 10) / 3));
  const margin = Math.max(0, Math.round((width - ring * 3) / 2) - 24);
  const matWide = Math.min(width, Math.ceil((width - margin * 2) / TILE) * TILE);
  return {
    unit,
    width,
    height,
    whole: true,
    mat: { x: Math.round((width - matWide) / 2), y: 0, width: matWide, height: at + TO_THE_END },
    rings: [-1, 0, 1].map((aside) => ({ x: width / 2 + aside * ring, y: at, tall: head.ring - 6 })),
    ring,
    boards: { x: 0, y: at + TO_THE_END, width, height: floor - at - TO_THE_END },
    ...grid,
    foot,
    stackedFoot,
    signed,
  };
}

/** At the biggest whole pixel with room for them all, or for two rows of them. */
export function whoGoesRoom(ask: ArenaAsk & { readonly home: number }): WhoGoesRoom {
  for (const rows of [2, 1]) {
    for (const unit of unitsToTry(ask)) {
      for (const head of HEADROOM) {
        const room = whoFitted(ask, unit, head);
        if (room && room.rows >= Math.min(rows, Math.ceil(ask.home / room.columns))) {
          return room;
        }
      }
    }
  }
  const room = whoFitted({ ...ask, width: 400, height: 240, touch: false }, 1, HEADROOM[1]);
  if (!room) {
    throw new Error("THE BATTLE ARENA's boards have no room at any size.");
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 400, ask.height / 240)) };
}

/* --- Painting them ------------------------------------------------------------ */

/** The room's own sheet, four bytes a pixel. */
export interface DojoSheetPixels {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export interface ArenaPaint {
  readonly sheet?: DojoSheetPixels;
  /** Your class and your run, and the cup of the week, as they hang in the room (`arena/classBoard.ts`, `arena/cupBoard.ts`). */
  readonly classBoard?: PaintedPicture;
  readonly cupBoard?: PaintedPicture;
}

/** Where it cannot be read: the colours of its boards, its wall and its mat. */
const PLAIN = { boards: [216, 208, 136], wall: [136, 184, 128], mat: [168, 232, 144], ring: [248, 248, 232], gold: [248, 208, 48], ink: [64, 72, 88] } as const satisfies Record<string, Rgb>;
/** Tiles of the sheet, by the pixel they begin at. */
const ON_SHEET = {
  wall: { x: 32, y: 0 },
  window: { x: 16, y: 0 },
  underTheWall: { x: 16, y: 32 },
  boards: { x: 224, y: 0 },
  mat: { x: 48, y: 96, side: 80 },
} as const;
/** Down the wall: the row its paper can be cut at and gone on from, and how much of it is one repeat. */
const PAPER = { at: 8, repeat: 8 } as const;

const inkAt = ({ width, data }: DojoSheetPixels, x: number, y: number): Rgb | null => {
  const at = (y * width + x) * 4;
  return data[at + 3] > 0 ? [data[at], data[at + 1], data[at + 2]] : null;
};

/** FireRed's floor, wherever nothing stands on it. */
function paintBoards(put: Put, sheet: DojoSheetPixels | undefined, { x: left, y: top, width, height }: Box): void {
  for (let y = top; y < top + height; y += 1) {
    for (let x = left; x < left + width; x += 1) {
      put(x, y, (sheet && inkAt(sheet, ON_SHEET.boards.x + (x % TILE), ON_SHEET.boards.y + (y % TILE))) ?? PLAIN.boards);
    }
  }
}

/** Its wall as wide as the glass, and as tall as an upright phone leaves room for: only the paper is any longer. */
function paintWall(put: Put, sheet: DojoSheetPixels | undefined, { width, wallFoot }: ArenaMat, windows: readonly number[]): void {
  const taller = wallFoot - WALL;
  for (let y = 0; y < wallFoot + TILE; y += 1) {
    // Past the paper's cut it is the wall as it is; over that it goes round again.
    const from = y < PAPER.at ? y : y < PAPER.at + taller ? PAPER.at + ((y - PAPER.at) % PAPER.repeat) : y - taller;
    for (let x = 0; x < width; x += 1) {
      const paned = y < PAPER.at + taller ? undefined : windows.find((at) => x >= at && x < at + TILE);
      const tile = from >= WALL ? ON_SHEET.underTheWall : paned !== undefined ? ON_SHEET.window : ON_SHEET.wall;
      const across = paned !== undefined && from < WALL ? x - paned : x % TILE;
      put(x, y, (sheet && inkAt(sheet, tile.x + across, tile.y + (from >= WALL ? from - WALL : from))) ?? PLAIN.wall);
    }
  }
}

/** The mat, five tiles square on the sheet, as many across and down as there is room for. One end of it goes on out of the picture (`open`). */
function paintMat(put: Put, sheet: DojoSheetPixels | undefined, { x: left, y: top, width, height }: Box, open: 'top' | 'bottom'): void {
  const { x: from, y: down, side } = ON_SHEET.mat;
  // From whichever edge is nearer, and the middle tiles over and over between them.
  const edged = (near: number, far: number): number => (near < TILE ? near : far <= TILE ? side - far : TILE + (near % TILE));
  for (let y = 0; y < height; y += 1) {
    const [near, far] = open === 'bottom' ? [y, Number.POSITIVE_INFINITY] : [TILE + ((((y - height) % TILE) + TILE) % TILE), height - y];
    for (let x = 0; x < width; x += 1) {
      put(left + x, top + y, (sheet && inkAt(sheet, from + edged(x, width - x), down + edged(near, far))) ?? PLAIN.mat);
    }
  }
}

function hangPicture(put: Put, { x: left, y: top }: Box, { width, height, data }: PaintedPicture): void {
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4;
      if (data[at + 3] > 0) {
        put(left + x, top + y, [data[at], data[at + 1], data[at + 2]]);
      }
    }
  }
}

const hex = (ink: string): Rgb => [1, 3, 5].map((at) => Number.parseInt(ink.slice(at, at + 2), 16)) as unknown as Rgb;
const WOOD: readonly Rgb[] = [hex('#20160e'), hex('#7a4a26'), hex('#a8703c'), hex('#c89458')];

/** The balls on loan: six of them on two shelves, as they are handed over her counter. */
function paintRack(put: Put, { x: left, y: top, width }: Box): void {
  const fill = (x: number, y: number, wide: number, tall: number, ink: Rgb): void => {
    for (let py = y; py < y + tall; py += 1) {
      for (let px = x; px < x + wide; px += 1) {
        put(left + px, top + py, ink);
      }
    }
  };
  fill(1, 1, width - 2, 29, WOOD[0]);
  fill(2, 2, width - 4, 27, WOOD[1]);
  fill(4, 4, width - 8, 23, hex('#4a2c18'));
  for (const shelf of [13, 25]) {
    fill(3, shelf, width - 6, 1, WOOD[3]);
    fill(3, shelf + 1, width - 6, 2, WOOD[2]);
    [0, 1, 2].forEach((at) => {
      // The kinds of ball there are, so that no two shelves are one row of the same.
      for (const { x, y, ink } of classBallPixels(DOJO_CLASS_IDS[(at + (shelf === 13 ? 0 : 1)) % DOJO_CLASS_IDS.length])) {
        put(left + 6 + at * 10 + x, top + shelf - 7 + y, hex(ink));
      }
    });
  }
}

/** The room from your side of the mat, with nobody in it. */
export function paintArenaMat(into: Uint8ClampedArray, room: ArenaMat, over: { readonly width: number; readonly height: number }, { sheet, classBoard, cupBoard }: ArenaPaint = {}): void {
  const put = putInto(into, over);
  const floor = room.foot.y - 4;
  const glass: Put = (x, y, ink) => y < floor && put(x, y, ink);
  paintBoards(glass, sheet, { x: 0, y: room.wallFoot, width: over.width, height: floor - room.wallFoot });
  const hung = [room.classBoard, room.rack, room.cupBoard].filter((box): box is Box => box !== null);
  const free = (at: number): boolean => at > 24 && at + TILE < over.width - 4 && hung.every(({ x, width }) => at + TILE + 3 < x || at > x + width + 3);
  // Its round windows in whatever wall is left between what hangs there.
  const windows = hung.slice(1).map(({ x }, at) => Math.round((hung[at].x + hung[at].width + x - TILE) / 2)).filter(free);
  const [first, last] = [hung[0], hung[hung.length - 1]];
  const ends = [first.x - 22 - TILE, last.x + last.width + 22].filter(free);
  paintWall(glass, sheet, { ...room, width: over.width }, [...windows, ...ends]);
  paintMat(glass, sheet, room.mat, 'bottom');
  if (classBoard && room.classBoard) {
    hangPicture(glass, room.classBoard, classBoard);
  }
  if (cupBoard) {
    hangPicture(glass, room.cupBoard, cupBoard);
  }
  paintRack(glass, room.rack);
}

/** A ring on the mat to stand in. */
function paintRing(put: Put, { x: middle, y: feet }: Feet, wide: number, ink: Rgb): void {
  const [across, down] = [wide / 2, 9];
  for (let y = -down - 1; y <= down + 1; y += 1) {
    for (let x = -Math.ceil(across) - 1; x <= across + 1; x += 1) {
      const out = Math.hypot((x + 0.5) / across, (y + 0.5) / down);
      const inner = Math.hypot((x + 0.5) / (across - 2.5), (y + 0.5) / (down - 1.8));
      if (out <= 1 && inner > 1) {
        put(middle + x, feet - 2 + y, ink);
      }
    }
  }
}

/** The near end of the mat with its three rings, and the boards in front of it. */
export function paintWhoGoes(into: Uint8ClampedArray, room: WhoGoesRoom, over: { readonly width: number; readonly height: number }, { sheet }: Pick<ArenaPaint, 'sheet'> = {}): void {
  const put = putInto(into, over);
  const floor = room.foot.y - 4;
  const glass: Put = (x, y, ink) => y < floor && put(x, y, ink);
  paintBoards(glass, sheet, { x: 0, y: 0, width: over.width, height: floor });
  paintMat(glass, sheet, room.mat, 'top');
  room.rings.forEach((ring, at) => paintRing(glass, ring, Math.min(48, room.ring - 6), at === 0 ? PLAIN.gold : PLAIN.ring));
  // What the mat throws on the boards.
  for (let x = room.mat.x + 2; x < room.mat.x + room.mat.width - 2; x += 1) {
    shadeRow(into, over, x, room.mat.height);
  }
}

function shadeRow(into: Uint8ClampedArray, { width, height }: { readonly width: number; readonly height: number }, x: number, y: number): void {
  if (x >= 0 && x < width && y < height) {
    const at = (y * width + x) * 4;
    into[at] *= 0.74;
    into[at + 1] *= 0.72;
    into[at + 2] *= 0.76;
  }
}

