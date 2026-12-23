import { dithered, scatter } from './arenaHall';
import { FINGERTIP, SAID, type Box } from './bagRoomArt';

/**
 * BROCK'S WORKSHOP seen from close to (22 Dec 2026): his slate wall with every
 * machine he can build chalked up on it, and between the player and BROCK the
 * one they are looking at, at the size it will be. One thing to read: how much
 * of it is there.
 *
 * `workshopRoom` is where everything stands on whatever screen it is asked to
 * fill, and `paintWorkshopRoom` paints it a game pixel to the pixel in the inks
 * of the room itself (`rooms.ts`): its blue panels, its slatted floor. The
 * brass rail, the X and the foot are where BAG, TEAM and RESCUE have them
 * (`kitRoomArt.ts`). The machines and the two of them are the screen's own,
 * laid over it (`ui/workshopScreen.ts`). Phaser-free.
 */

export interface MachineSize {
  readonly id: string;
  /** Drawn as the yard has it, in game pixels. */
  readonly width: number;
  readonly height: number;
}

export interface WorkshopRoomAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  /** Played by finger: every machine on the wall is a fingertip across. */
  readonly touch: boolean;
  /** What BROCK has on his slate, in his own order: all he can build, or the first time the one. */
  readonly machines: readonly MachineSize[];
  /** The corner a phone's OK and BACK keep, from its right and its foot, in CSS pixels (`display/wholePhone.ts`). */
  readonly keys?: { readonly width: number; readonly height: number } | null;
}

/** A machine on the wall: the box a press on it is in, and how much smaller than the yard it is drawn. */
export interface HungMachine {
  readonly id: string;
  readonly box: Box;
  readonly by: 1 | 2;
}

/** Everything but `unit` is in game pixels. */
export interface WorkshopRoom {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  readonly middle: number;
  /** The brass rail, the same in every room of it. */
  readonly rail: number;
  /** The slate the machines are chalked on. */
  readonly slate: Box;
  /** The row the wall meets the floor. */
  readonly wallFoot: number;
  /** The row the chosen machine's foot is on. */
  readonly bay: number;
  /** The row the player's feet and BROCK's are on, and how far either side of the middle they stand. */
  readonly stood: number;
  readonly apart: number;
  /** The row the parts lie along. */
  readonly parts: number;
  readonly hung: readonly HungMachine[];
  readonly foot: Box;
  readonly stackedFoot: boolean;
  /** Upright, OK and BACK stand in the foot, beside BUILD: this much of its right end. */
  readonly keys?: { readonly width: number; readonly height: number };
}

/** The chosen machine is drawn this many times the yard's size. */
export const NEAR = 2;
const RAIL = 4;
const EDGE = 5;
const SIGN_FOOT = 21;
/** Under the machine's own foot: the parts for it, and air. */
const PARTS_DEEP = 27;
/** Clear slate round a machine hung on it. */
const ROUND = 4;
/** Either side of the middle for the tallest and the widest of them, and one of the two people beside it. */
const BESIDE = 108;

const rowWide = (row: readonly Box[]): number => row.reduce((sum, { width }) => sum + width, 0);

/** The boxes for these machines, side by side and sharing out what room is left over, their feet on one line. */
function inARow(machines: readonly MachineSize[], from: number, width: number, foot: number, by: 1 | 2, least: number): readonly HungMachine[] | null {
  const deep = Math.max(...machines.map((one) => one.height)) / by;
  const boxes = machines.map((one): Box => ({ x: 0, y: foot - deep, width: Math.max(least, one.width / by + 2), height: deep }));
  const over = width - rowWide(boxes);
  if (over < 0) {
    return null;
  }
  const between = Math.min(12, over / (machines.length + 1));
  let x = from + (width - rowWide(boxes) - between * (machines.length - 1)) / 2;
  return machines.map((one, index) => {
    const box = { ...boxes[index], x: Math.round(x) };
    x += box.width + between;
    return { id: one.id, box, by };
  });
}

type Rows = readonly (readonly MachineSize[])[];

/** Rows one under another in a stretch of the slate, or nothing when they do not go in. */
function stacked(every: Rows, area: Box, by: 1 | 2, least: number): readonly HungMachine[] | null {
  const rows = every.filter((row) => row.length > 0);
  const deep = rows.map((row) => Math.max(least, Math.max(...row.map((one) => one.height)) / by));
  const spare = area.height - deep.reduce((sum, each) => sum + each, 0);
  if (spare < ROUND * (rows.length + 1)) {
    return null;
  }
  const between = Math.min(14, spare / (rows.length + 1));
  let y = area.y + (area.height - deep.reduce((sum, each) => sum + each, 0) - between * (rows.length - 1)) / 2;
  const hung: HungMachine[] = [];
  for (const [index, row] of rows.entries()) {
    y += deep[index];
    const placed = inARow(row, area.x, area.width, Math.round(y), by, least);
    if (!placed) {
      return null;
    }
    // A press is the whole of its place, however short the machine in it.
    hung.push(...placed.map((one) => ({ ...one, box: { ...one.box, y: Math.round(y) - deep[index], height: deep[index] } })));
    y += between;
  }
  return hung;
}

function fitted(ask: WorkshopRoomAsk, unit: number): WorkshopRoom | null {
  const across = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 17;
  const keys = ask.keys ? { width: Math.ceil(ask.keys.width / unit), height: Math.ceil(ask.keys.height / unit) } : null;
  // On its side OK and BACK have the end of the room to themselves; upright, the end of the foot.
  const beside = keys && ask.width > ask.height ? keys.width : 0;
  const under = keys && beside === 0 ? { ...keys, height: Math.max(tip, keys.height - 3) } : undefined;
  const width = Math.floor((across - beside) / 2) * 2;
  const stackedFoot = under !== undefined || (ask.touch && width < 260);
  const over = ask.touch ? Math.max(tip, 22) + 6 : 31;
  const said = stackedFoot ? SAID.over + (under?.height ?? tip) + 3 : Math.max(SAID.beside, ask.touch ? tip : 0);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const floor = foot.y - 4;
  const middle = width / 2;
  const { machines } = ask;
  const tallest = Math.max(...machines.map((one) => one.height)) * NEAR;
  const bay = floor - PARTS_DEEP;
  const stood = floor - 20;
  const wide = middle - BESIDE >= 82;
  // Nothing hangs from this room's rail but its name and the X, so wide the slate goes up to them.
  const top = wide ? SIGN_FOOT + 6 : over;
  const wallFoot = bay - (wide ? 12 : 22);
  const slate: Box = { x: 4, y: top, width: width - 8, height: wallFoot - 10 - top };
  const least = Math.max(20, ask.touch ? tip : 0);
  const common = { unit, width: across, height, middle, rail: RAIL, slate, wallFoot, bay, stood, parts: floor - 10, foot, stackedFoot, ...(under ? { keys: under } : {}) };
  if (slate.height < 40) {
    return null;
  }

  // Wide: a group either side of the two of them, the pairs together.
  if (wide) {
    if (bay - tallest < SIGN_FOOT) {
      return null;
    }
    const wing = middle - BESIDE - 6;
    const area = { y: slate.y, width: wing, height: slate.height };
    // At half the size when the window is a narrow one, rather than the whole room at half of it.
    for (const by of [1, 2] as const) {
      const left = stacked([machines.slice(0, 2), machines.slice(2, 4)], { ...area, x: 8 }, by, least);
      const right = stacked([machines.slice(4, 6), machines.slice(6)], { ...area, x: width - 8 - wing }, by, least);
      if (left && right) {
        return { ...common, apart: 84, hung: [...left, ...right] };
      }
    }
    return null;
  }

  // Upright: over the head of the one between them, as big as there is room for.
  const wall = { x: slate.x + 1, y: slate.y, width: slate.width - 2, height: bay - tallest - slate.y };
  const above =
    stacked([machines.slice(0, 4), machines.slice(4)], wall, 1, least) ??
    stacked([machines], wall, 2, least) ??
    stacked([machines.slice(0, 4), machines.slice(4)], wall, 2, least);
  return above ? { ...common, apart: Math.min(84, middle - 21), hung: above } : null;
}

/** The biggest whole number of the screen's own pixels that it all fits at. */
export function workshopRoom(ask: WorkshopRoomAsk): WorkshopRoom {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    const room = fitted(ask, device / ask.ratio);
    if (room) {
      return room;
    }
  }
  // A window smaller than any the game is played in still gets a room rather than nothing.
  const room = fitted({ ...ask, width: 400, height: 240, touch: false, keys: null }, 1);
  if (!room) {
    throw new Error('BROCK\'S WORKSHOP has no room at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 400, ask.height / 240)) };
}

type Rgb = readonly [number, number, number];
type Put = (x: number, y: number, ink: Rgb) => void;

const OUTLINE: Rgb = [24, 16, 24];
const GOLD: Rgb = [248, 200, 64];
const GOLD_LIT: Rgb = [248, 232, 152];
const GOLD_DEEP: Rgb = [176, 120, 40];
const CHALK: Rgb = [232, 228, 208];
/** The slate, dark to lit. */
const SLATE: readonly Rgb[] = [[24, 32, 40], [32, 40, 48], [40, 56, 64], [48, 64, 72], [64, 80, 88], [80, 96, 104]];
/** The panels over it and the skirting under it, as the room has them. */
const PANEL: readonly Rgb[] = [[32, 48, 64], [48, 72, 88], [64, 104, 120], [104, 160, 168], [152, 176, 192], [192, 200, 208], [232, 240, 240]];
/** The floor's slats. */
const SLATS: readonly Rgb[] = [[40, 32, 24], [56, 48, 32], [80, 72, 48], [104, 104, 64], [128, 128, 80], [160, 160, 96], [192, 192, 152]];
const WOOD: readonly Rgb[] = [[56, 32, 24], [96, 56, 32], [144, 88, 40], [184, 120, 56], [232, 176, 96]];

const stepOf = (ramp: readonly Rgb[], level: number, x: number, y: number): Rgb => {
  const clamped = Math.max(0, Math.min(ramp.length - 1, level));
  const whole = Math.floor(clamped);
  return ramp[Math.min(ramp.length - 1, dithered(clamped - whole, x, y) ? whole + 1 : whole)];
};

/** How lit the room is at a point, 0 to 1: the one lamp is over the machine. */
function lampAt({ middle, bay, width }: WorkshopRoom, x: number, y: number): number {
  const across = (x + 0.5 - middle) / Math.max(150, width * 0.52);
  const down = y > bay ? (y - bay) / 84 : (bay - y) / 230;
  return Math.max(0, 1 - Math.hypot(across, down));
}

/** Paints the room into `into`, four bytes a pixel. */
export function paintWorkshopRoom(into: Uint8ClampedArray, room: WorkshopRoom): void {
  const { width, height, rail, wallFoot, slate } = room;
  const put: Put = (x, y, [r, g, b]) => {
    if (x >= 0 && y >= 0 && x < width && y < height) {
      into.set([r, g, b, 255], (y * width + x) * 4);
    }
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      put(x, y, y < wallFoot ? wallAt(room, x, y) : floorAt(room, x, y));
    }
  }
  paintSlate(room, slate, put);
  for (let x = 0; x < width; x += 1) {
    [GOLD_LIT, GOLD, GOLD_DEEP, OUTLINE].forEach((ink, row) => put(x, rail + row, ink));
  }
}

/** The room's own blue panels, going up into the dark, over a skirting board. */
function wallAt(room: WorkshopRoom, x: number, y: number): Rgb {
  const up = room.wallFoot - y;
  const lamp = lampAt(room, x, y);
  if (up <= 7) {
    return up === 1 || up === 7 ? OUTLINE : stepOf(PANEL, up === 6 ? 2.6 + lamp * 2 : 1 + lamp * 2, x, y);
  }
  const seam = x % 32;
  return stepOf(PANEL, 0.3 + lamp * 3.4 + Math.min(1, y / 40) * 0.6 + (seam === 31 ? -1 : seam === 0 ? 0.6 : 0), x, y);
}

/** Slats, each deeper than the one behind it. */
function floorAt(room: WorkshopRoom, x: number, y: number): Rgb {
  const down = y - room.wallFoot;
  let top = 0;
  let deep = 7;
  let row = 0;
  while (top + deep <= down) {
    top += deep;
    deep = Math.min(22, Math.ceil(deep * 1.18));
    row += 1;
  }
  const at = down - top;
  const lamp = lampAt(room, x, y);
  // The boards run away to a point over the bay.
  const scale = 1 + (top + deep / 2) / 90;
  const along = (x - room.middle) / scale + 4000 + (row % 2) * 24;
  const joint = along % 48 < 1 / scale;
  const own = (scatter(Math.floor(along / 48), row + 7) - 0.5) * 0.7;
  const level = 1.3 + lamp * 4.3 + own + (at === 0 ? -1.6 : at === 1 ? 0.9 : at === deep - 1 ? -0.5 : 0) + (joint ? -1.4 : 0) - Math.max(0, 1 - down / 6) * 1.2;
  return stepOf(SLATS, level, x, y);
}

/** The slate in its wooden frame, rubbed out many times, with its ledge of chalks. */
function paintSlate(room: WorkshopRoom, { x: left, y: top, width, height }: Box, put: Put): void {
  const [right, foot] = [left + width, top + height];
  for (let y = top; y < foot; y += 1) {
    for (let x = left; x < right; x += 1) {
      const edge = Math.min(x - left, right - 1 - x, y - top, foot - 1 - y);
      const lit = Math.min(x - left, y - top) === edge;
      if (edge === 0 || edge === 3) {
        put(x, y, OUTLINE);
      } else if (edge < 3) {
        put(x, y, stepOf(WOOD, (lit ? 2.4 : 1.2) + (edge === 1 ? 0.5 : 0) + lampAt(room, x, y), x, y));
      } else {
        // Where he has rubbed it with his sleeve, in long low strokes.
        const wiped = scatter(Math.floor((x + y * 3) / 46), Math.floor(y / 11)) * 0.9 + scatter(x >> 3, y >> 1) * 0.25;
        put(x, y, stepOf(SLATE, 0.5 + lampAt(room, x, y) * 1.7 + wiped, x, y));
      }
    }
  }
  // The ledge, a duster and three ends of chalk along it.
  for (let x = left + 2; x < right - 2; x += 1) {
    [OUTLINE, WOOD[3], WOOD[1], OUTLINE].forEach((ink, row) => put(x, foot - 1 + row, ink));
  }
  const bits: readonly (readonly [number, number, Rgb])[] = [
    [left + 14, 7, CHALK],
    [left + 25, 4, [232, 168, 160]],
    [right - 40, 5, [168, 208, 232]],
  ];
  for (const [at, long, ink] of bits) {
    for (let x = at; x < at + long; x += 1) {
      put(x, foot - 2, ink);
      put(x, foot - 3, OUTLINE);
    }
  }
}
