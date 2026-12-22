import { STONE_RAMP, dithered, scatter, stoneAt } from './arenaHall';

/**
 * THE RAID ARENA's kit room seen from close to, a pixel at a time: the wall the
 * stations stand along, with the arch to the pit in the middle of it, its red
 * drapes and gold rail, and the runner coming out of it to the player's feet.
 * It is the room `scripts/draw-arena-hall.mts` paints from over their heads, in
 * its stone, its light and its inks, stood in rather than looked down on.
 *
 * It is painted for whatever screen it is asked to fill, so nothing in it is
 * stretched or cut on a phone. What is through the arch is left clear for the
 * vale itself. Phaser-free.
 */

type Rgb = readonly [number, number, number];

const OUTLINE: Rgb = [24, 16, 24];
const GOLD: Rgb = [248, 200, 64];
const GOLD_LIT: Rgb = [248, 232, 152];
const GOLD_DEEP: Rgb = [176, 120, 40];
const RED: Rgb = [168, 32, 40];
const RED_LIT: Rgb = [208, 64, 64];
const RED_DEEP: Rgb = [112, 16, 32];
const IRON: Rgb = [32, 32, 48];
const IRON_LIT: Rgb = [96, 96, 120];
const WOOD: Rgb = [104, 64, 40];
/** The paler stone the arch is turned in. */
const ARCH_FROM = 6;

export interface KitRoom {
  readonly width: number;
  readonly height: number;
  /** The middle of the arch, the runner and whoever stands on it. */
  readonly middle: number;
  /** The row the wall meets the floor. */
  readonly wallFoot: number;
  /** The row the player's own feet are on. */
  readonly stood: number;
  /** The row the feet of those in front of them are on. */
  readonly front: number;
  /** The arch's opening: how far it goes either side of the middle, its highest row, and where its sides start to turn in. */
  readonly arch: { readonly half: number; readonly top: number; readonly spring: number };
  /** The gold rail along the wall, and what hangs from it. */
  readonly rail: number;
  /** The standing torches: the middle of each, and the row its fire sits on. */
  readonly torches: readonly { readonly x: number; readonly y: number }[];
  /** Light with nothing in sight to throw it: another stretch of the same wall, past the torches (`bagRoomArt.ts`). */
  readonly glows?: readonly { readonly x: number; readonly y: number }[];
  /** The middles of the drapes, where they are not either side of the arch. */
  readonly drapes?: readonly number[];
  /** The red runner comes out of the arch, unless there is a bench by it to come to (`teamRoomArt.ts`). */
  readonly runner?: boolean;
}

const between = (value: number, least: number, most: number): number => Math.round(Math.max(least, Math.min(most, value)));

/** The row the rail runs along, the same in every room of it. */
const RAIL = 4;

/**
 * Where everything in it stands, on a screen this big with `over` pixels along
 * the top taken by what hangs there and `under` along the foot by what is said.
 * `inFront` is the floor asked for in front of the player's feet, for a row of
 * others to stand on.
 */
export function kitRoom(width: number, height: number, over: number, under: number, inFront = 0): KitRoom {
  const middle = Math.round(width / 2);
  const floor = height - under;
  const room = floor - over;
  const front = floor - 7;
  // Room between them for the bag, or it hides the player's legs.
  const stood = front - Math.max(inFront, between(room * 0.13, 34, 58));
  const wallFoot = stood - between(room * 0.16, 30, 62);
  // A phone held upright has far more wall: the arch is wider and taller there.
  const half = between(width * 0.14 + (room - 186) * 0.05, 46, 64);
  const top = Math.max(over + 7, wallFoot - between(room * 0.64, 88, 246));
  // On an upright phone the fires stand at the very edges of it, and the drapes have no wall to hang on.
  const apart = Math.min(between(width * 0.41, 132, 164), middle - 12);
  const fire = wallFoot - 34;
  return {
    width,
    height,
    middle,
    wallFoot,
    stood,
    front,
    arch: { half, top, spring: top + half },
    rail: RAIL,
    torches: [-1, 1].map((side) => ({ x: middle + side * apart, y: fire })),
    ...(width < 300 ? { drapes: [] } : {}),
  };
}

/** Whether a pixel is in the arch's opening, `more` pixels bigger all round. */
export function inTheArch({ arch, middle, wallFoot }: KitRoom, x: number, y: number, more = 0): boolean {
  const half = arch.half + more;
  const across = x + 0.5 - middle;
  if (y >= wallFoot || Math.abs(across) >= half) {
    return false;
  }
  return y >= arch.spring || Math.hypot(across, y + 0.5 - arch.spring) < half;
}

/** How lit the room is at a point, 0 to 1: a pool round each torch, and the day coming in through the arch. */
function lightAt(room: KitRoom, x: number, y: number): { readonly fire: number; readonly day: number } {
  let fire = 0;
  for (const torch of [...room.torches, ...(room.glows ?? [])]) {
    // A pool lies flatter on the floor than it stands on the wall.
    const dy = y > room.wallFoot ? (y - room.wallFoot) * 1.5 + (room.wallFoot - torch.y) * 0.55 : y - torch.y;
    fire = Math.max(fire, 1 - Math.hypot(x - torch.x, dy) / 128);
  }
  let day = 0;
  if (y >= room.wallFoot) {
    const down = (y - room.wallFoot) / (room.height - room.wallFoot);
    const spread = room.arch.half * (1.2 + down * 1.1);
    day = Math.max(0, Math.min(1, (spread - Math.abs(x + 0.5 - room.middle)) / 40)) * (1 - down * 0.55);
  }
  return { fire: Math.max(0, fire), day };
}

/** The blocks of the wall: how much darker a pixel is for the joint it is on, or lighter for the edge of a block. */
function blockAt(x: number, y: number): number {
  const course = Math.floor(y / 14);
  const along = x + (course % 2 === 0 ? 0 : 17) + Math.floor(scatter(course, 3) * 7);
  const block = Math.floor(along / 34);
  if (y % 14 === 13 || along % 34 === 33) {
    return -2.1;
  }
  const own = (scatter(block, course) - 0.5) * 0.8;
  const worn = scatter(x * 3 + 7, y * 5 + 1) > 0.975 ? -0.8 : 0;
  return own + worn + (y % 14 === 0 || along % 34 === 0 ? 0.6 : 0);
}

/** The rows of flags on the floor, each deeper than the one behind it. */
function flagRows(depth: number): readonly number[] {
  const rows = [0];
  for (let deep = 6; rows[rows.length - 1] < depth; deep = Math.min(40, Math.ceil(deep * 1.32))) {
    rows.push(rows[rows.length - 1] + deep);
  }
  return rows;
}

function flagAt(room: KitRoom, rows: readonly number[], x: number, y: number): number {
  const down = y - room.wallFoot;
  const row = rows.findIndex((start, index) => down >= start && down < (rows[index + 1] ?? Number.POSITIVE_INFINITY));
  if (down === rows[row]) {
    return -1.8;
  }
  // The joints run away to a point over the arch's sill.
  const scale = 1 + (rows[row] + (rows[row + 1] ?? rows[row] + 20)) / 2 / 74;
  const along = (x - room.middle) / scale + 4000 + (row % 2) * 19;
  if (along % 38 < 1 / scale) {
    return -1.6;
  }
  return (scatter(Math.floor(along / 38), row + 40) - 0.5) * 0.7 + (down === rows[row] + 1 ? 0.5 : 0);
}

/**
 * Paints the room into `into`, four bytes a pixel, round whatever is there
 * already in the arch's opening: the vale is painted first and the room over it.
 */
export function paintKitRoom(into: Uint8ClampedArray, room: KitRoom): void {
  const { width, height, middle, wallFoot, rail } = room;
  const put = (x: number, y: number, [r, g, b]: Rgb): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return;
    }
    const at = (y * width + x) * 4;
    into[at] = r;
    into[at + 1] = g;
    into[at + 2] = b;
    into[at + 3] = 255;
  };
  const rows = flagRows(height - wallFoot);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const { fire, day } = lightAt(room, x, y);
      if (y < wallFoot) {
        if (inTheArch(room, x, y)) {
          continue;
        }
        // The wall goes up into the dark, and its foot is in the floor's own shade.
        const height01 = Math.max(0, Math.min(1, (y - rail) / 60));
        const low = Math.max(0, 1 - (wallFoot - y) / 7);
        put(x, y, stoneAt(1.2 + height01 * 1 + fire * 4.4 + blockAt(x, y) * (0.45 + fire * 0.5) - low * 1.2, x, y));
      } else {
        const under = Math.max(0, 1 - (y - wallFoot) / 6);
        put(x, y, stoneAt(2.5 + fire * 3.2 + day * 4.2 + flagAt(room, rows, x, y) * 0.8 - under * (1 - day) * 1.4, x, y));
      }
    }
  }
  if (room.arch.half > 0) {
    paintArch(room, put);
    if (room.runner !== false) {
      paintRunner(room, put);
    }
  }
  paintRail(room, put);
  for (const at of room.drapes ?? [-1, 1].map((side) => middle + side * (room.arch.half + 32))) {
    paintDrape(room, at, put);
  }
  room.torches.forEach((torch) => paintTorchStand(room, torch, put));
}

type Put = (x: number, y: number, ink: Rgb) => void;

/** The arch itself, turned in pale stones, the light on its left shoulder. */
function paintArch(room: KitRoom, put: Put): void {
  const { arch, middle, wallFoot } = room;
  const deep = 9;
  for (let y = arch.top - deep; y < wallFoot; y += 1) {
    for (let x = middle - arch.half - deep; x < middle + arch.half + deep; x += 1) {
      if (inTheArch(room, x, y) || !inTheArch(room, x, y, deep)) {
        continue;
      }
      const across = x + 0.5 - middle;
      const up = y + 0.5 - arch.spring;
      const turning = y < arch.spring;
      const out = (turning ? Math.hypot(across, up) : Math.abs(across)) - arch.half;
      if (out < 1 || out > deep - 1) {
        put(x, y, OUTLINE);
        continue;
      }
      const along = turning ? (Math.atan2(across, -up) / Math.PI) * 13 + 40.5 : (y - arch.spring) / 14 + (across < 0 ? 20 : 60);
      const joint = along - Math.floor(along) < (turning ? 0.07 : 0.08);
      const lit = -across / (arch.half + deep) + (turning ? 0.25 : 0);
      put(x, y, joint ? STONE_RAMP[2] : stoneAt(ARCH_FROM + lit * 2.4 + (out < 2.5 ? 0.9 : out > deep - 2.5 ? -1.4 : 0) + (scatter(Math.floor(along), 9) - 0.5), x, y));
    }
  }
}

/** The red runner out of the arch and past the player's feet, gold down both its sides. */
function paintRunner(room: KitRoom, put: Put): void {
  const { height, middle, wallFoot } = room;
  for (let y = wallFoot; y < height; y += 1) {
    const half = Math.round(runnerHalf(room, y));
    const day = lightAt(room, middle, y).day;
    for (let x = middle - half; x < middle + half; x += 1) {
      const side = Math.min(x - (middle - half), middle + half - 1 - x);
      if (side === 0) {
        put(x, y, OUTLINE);
      } else if (side < 3) {
        put(x, y, side === 1 ? GOLD : GOLD_DEEP);
      } else {
        // Woven: a thread catches the light every other pixel, more of them where the day falls.
        put(x, y, side === 3 ? RED_DEEP : (x + y) % 2 === 0 && dithered(day * 0.7, x >> 1, y >> 1) ? RED_LIT : (y + (x >> 1)) % 4 === 0 && !dithered(day, x, y) ? RED_DEEP : RED);
      }
    }
  }
}

/** How far the runner goes either side of the middle on this row. */
export const runnerHalf = (room: KitRoom, y: number): number => 24 + ((y - room.wallFoot) / Math.max(1, room.height - room.wallFoot)) * 30;

function paintRail({ width, rail, arch, middle }: KitRoom, put: Put): void {
  // It stops either side of an arch, and goes over one it hangs clear of.
  const clear = arch.half > 0 && rail > arch.top - 14 ? arch.half + 12 : 0;
  for (let x = 0; x < width; x += 1) {
    if (Math.abs(x - middle) < clear) {
      continue;
    }
    put(x, rail, GOLD_LIT);
    put(x, rail + 1, GOLD);
    put(x, rail + 2, GOLD_DEEP);
    put(x, rail + 3, OUTLINE);
  }
}

/** A drape hung from the rail with the Arena's gold ring on it, its foot cut in a swallow's tail. */
function paintDrape({ rail, wallFoot }: KitRoom, at: number, put: Put): void {
  const half = 13;
  const long = Math.min(78, Math.round((wallFoot - rail) * 0.66));
  for (let dy = 0; dy < long; dy += 1) {
    for (let dx = -half; dx < half; dx += 1) {
      const notch = long - 10 + Math.round((Math.abs(dx + 0.5) / half) * 9);
      if (dy > notch) {
        continue;
      }
      const edge = dx === -half || dx === half - 1 || dy === notch || dy === long - 1;
      const fold = Math.sin((dx + 1) * 0.72 + dy * 0.02);
      put(at + dx, rail + 4 + dy, edge ? OUTLINE : dy < 2 ? RED_DEEP : fold > 0.55 ? RED_LIT : fold < -0.55 ? RED_DEEP : RED);
      const ring = Math.hypot(dx + 0.5, dy - long * 0.42);
      if (ring > 4.4 && ring < 7) {
        put(at + dx, rail + 4 + dy, dy < long * 0.42 ? GOLD_LIT : ring > 6.2 ? GOLD_DEEP : GOLD);
      } else if (ring <= 4.4 && Math.abs(dy - long * 0.42) < 1) {
        put(at + dx, rail + 4 + dy, GOLD);
      }
    }
  }
}

/** An iron stand as tall as a person, its cup at the top for the fire (`fire` is where the fire sits). */
function paintTorchStand({ wallFoot }: KitRoom, torch: { readonly x: number; readonly y: number }, put: Put): void {
  const foot = wallFoot + 7;
  for (let y = torch.y; y <= foot; y += 1) {
    const cup = y < torch.y + 7;
    const base = y > foot - 3;
    const half = cup ? 5 - Math.floor((y - torch.y) / 3) : base ? 4 + (y - (foot - 3)) : y === torch.y + 16 ? 3 : 1;
    for (let dx = -half - 1; dx <= half + 1; dx += 1) {
      const rim = Math.abs(dx) === half + 1 || y === foot || y === torch.y;
      put(torch.x + dx, y, rim ? OUTLINE : dx <= -half + 1 ? IRON_LIT : cup || base ? IRON : WOOD);
    }
  }
  for (let dy = 1; dy <= 3; dy += 1) {
    for (let dx = -5 + dy; dx <= 9 + dy; dx += 1) {
      if (dithered(0.7, torch.x + dx, foot + dy)) {
        put(torch.x + dx, foot + dy, STONE_RAMP[2]);
      }
    }
  }
}
