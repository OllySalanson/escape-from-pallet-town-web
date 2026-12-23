import { blocksDemo, DEMO_COLUMNS, DEMO_ROWS, type BlockKind } from '../console/blocksDemo';
import { dithered } from './arenaHall';
import type { WindowLight } from './homeClock';
import type { RugColour } from './homeLines';
import { GROUND_TILE, mixed, putInto, shadeUnder, type GroundTile, type Put, type Rgb } from './roomGround';
import { FINGERTIP, type Box, type Feet } from './roomMeasures';
import { box, disc, filled, INK, lettered, lightRound, RED, WHITE } from './thingArt';

/**
 * THE CONSOLE, sat down at (Olly, 22 Dec 2026: "a place with somebody in it"):
 * the player's own bedroom with the light off, their rug in their partner's
 * colour, and the telly the one light in it. It plays PALLET BLOCKS to itself
 * until somebody takes over, and the whole room is the colour of the piece
 * coming down. The best scores are taped to the wall beside it. It was a page
 * of brown rows with GAMES over one half and LEADERBOARD over the other.
 *
 * `consoleRoom` is where everything is, `paintConsoleRoom` the room and
 * `paintTelly` the telly, a game pixel to the pixel; what is said and pressed
 * is `console/gamesMenu.ts`. Phaser-free.
 */

export interface ConsoleRoomAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  readonly touch: boolean;
}

/** Everything but `unit` is in game pixels. */
export interface ConsoleRoom {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  readonly foot: Box;
  readonly stackedFoot: boolean;
  /** It is a room from edge to edge of the glass. */
  readonly whole: true;
  /** The telly's picture (`TELLY`), and the glass of it. */
  readonly telly: Box;
  readonly glass: Box;
  /** The paper the scores are on. */
  readonly sheet: Box;
  /** Where the wall meets the floor. */
  readonly skirting: number;
  readonly you: Feet;
  readonly partner: Feet;
}

export const TELLY = { wide: 106, tall: 98 } as const;
const GLASS = { x: 9, y: 15, wide: 88, tall: 68 } as const;
export const SHEET = { wide: 132, tall: 138 } as const;
/** The tape it is up by is out past it by so much. */
const TAPE = 5;
const BETWEEN = 14;
/** From the foot of the telly to your feet: the console is on the rug between you. */
const SAT_BACK = 39;
/** The telly stands so far out from the wall. */
const OUT = 14;
const EDGE = 5;
/** One line, and its button. */
const SAID_ONCE = 28;

function fitted(ask: ConsoleRoomAsk, unit: number, stacked: boolean): ConsoleRoom | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 0;
  const said = Math.max(SAID_ONCE, tip + 4);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const floor = foot.y - 4;
  // Stacked, the paper is over the telly, and under the X in the corner where it is not beside it; side by side they are one group in the middle.
  const top = stacked && ask.touch && (width - SHEET.wide) / 2 - TAPE < tip + 5 ? tip + 6 : 5;
  const tall = stacked ? SHEET.tall + 5 + TELLY.tall + SAT_BACK : Math.max(TELLY.tall + SAT_BACK, SHEET.tall);
  const slack = floor - top - tall;
  const wide = stacked ? SHEET.wide + 8 : TELLY.wide + BETWEEN + SHEET.wide + 8;
  if (slack < 0 || width < wide) {
    return null;
  }
  const middle = width / 2;
  const across = stacked ? middle : middle - (BETWEEN + SHEET.wide) / 2;
  // You are sat near the foot of the screen, and most of what is over is wall.
  const stands = floor - SAT_BACK - Math.min(14, Math.floor(slack * 0.2));
  const telly: Box = { x: Math.round(across - TELLY.wide / 2), y: stands - TELLY.tall, width: TELLY.wide, height: TELLY.tall };
  const above = stacked ? telly.y - 5 - SHEET.tall : Math.min(stands - OUT - 8, floor) - SHEET.tall;
  const sheet: Box = {
    x: Math.round(stacked ? middle - SHEET.wide / 2 : middle + (TELLY.wide + BETWEEN - SHEET.wide) / 2),
    y: Math.max(top, stacked ? top + Math.floor((above - top) / 2) : Math.min(above, telly.y - 2)),
    width: SHEET.wide,
    height: SHEET.tall,
  };
  return {
    unit, width, height, foot, stackedFoot: false, whole: true, telly, sheet,
    glass: { x: telly.x + GLASS.x, y: telly.y + GLASS.y, width: GLASS.wide, height: GLASS.tall },
    skirting: stands - OUT,
    you: { x: across - 13, y: stands + SAT_BACK - 1 },
    partner: { x: across + 14, y: stands + SAT_BACK },
  };
}

/** Where everything is, at the biggest whole pixel it all fits at: side by side, or one over the other on a tall screen. */
export function consoleRoom(ask: ConsoleRoomAsk): ConsoleRoom {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    const room = fitted(ask, device / ask.ratio, false) ?? fitted(ask, device / ask.ratio, true);
    if (room) {
      return room;
    }
  }
  // A window smaller than any the game is played in still has all of it.
  const room = fitted({ ...ask, width: 480, height: 270, touch: false }, 1, false);
  if (!room) {
    throw new Error('There is no room for the console at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 480, ask.height / 270)) };
}

/* --- The room ---------------------------------------------------------------- */

/** PALLET BLOCKS' own colours for them, light, plain and dark. */
const BLOCKS: Readonly<Record<BlockKind, readonly [Rgb, Rgb, Rgb]>> = {
  I: [[180, 240, 160], [92, 192, 98], [44, 116, 56]],
  O: [[168, 208, 255], [79, 143, 216], [40, 80, 142]],
  T: [[255, 188, 138], [226, 96, 58], [142, 44, 22]],
  S: [[255, 242, 168], [240, 196, 84], [156, 116, 24]],
  Z: [[255, 186, 220], [224, 112, 176], [140, 52, 106]],
  J: [[194, 248, 236], [85, 214, 190], [30, 130, 112]],
  L: [[210, 188, 255], [138, 106, 208], [74, 52, 134]],
};

const WALL: Rgb = [216, 214, 176];
const RUGS: Readonly<Record<RugColour, readonly [Rgb, Rgb]>> = {
  green: [[96, 184, 104], [240, 224, 120]],
  red: [[224, 92, 76], [248, 216, 128]],
  blue: [[96, 152, 236], [240, 224, 120]],
};
/** What is outside the curtains, coming round the edges of them. */
const OUTSIDE: Readonly<Record<WindowLight, Rgb>> = { day: [255, 244, 200], dusk: [250, 164, 96], night: [120, 148, 220] };
/** How much of each colour there is in the dark of it, and in how many rings the light goes out. */
const DARK: readonly [number, number, number] = [0.22, 0.21, 0.36];
const RINGS = 9;

export interface ConsoleRoomLook {
  readonly tile?: GroundTile;
  readonly rug: RugColour;
  readonly hour: WindowLight;
}

/** Mostly the white of the glass, and some of whatever is coming down it. */
function glowOf(beat: number): Rgb {
  const { falling, clearing } = blocksDemo(Math.max(0, beat));
  return clearing.length > 0 ? [255, 250, 226] : mixed([206, 226, 255], falling ? BLOCKS[falling.kind][1] : [206, 226, 255], 0.55);
}

/** The colour of the light off the telly, a few beats in turning from one piece's to the next. */
export function tellyGlow(beat: number): Rgb {
  const lately = [glowOf(beat), glowOf(beat - 1), glowOf(beat - 2)];
  return [0, 1, 2].map((part) => Math.round(lately.reduce((sum, one) => sum + one[part], 0) / lately.length)) as unknown as Rgb;
}

/**
 * Which way whoever is sat by you is turned: they never take their eyes off
 * the piece coming down, over to their left or straight up, until a row goes,
 * and then it is you they look at.
 */
export function eyesOn(beat: number): 'left' | 'up' | 'down' {
  const { falling, clearing } = blocksDemo(beat);
  if (clearing.length > 0) {
    return 'down';
  }
  const across = falling ? falling.cells.reduce((sum, [x]) => sum + x, 0) / falling.cells.length : 0;
  return across > DEMO_COLUMNS * 0.6 ? 'up' : 'left';
}

/** What the wall is made of at a point: paper, the rail, and the skirting along the foot of it. */
function wallAt(x: number, up: number): Rgb {
  if (up < 11) {
    return up === 0 ? [88, 100, 140] : up < 7 ? [136, 176, 224] : up === 7 ? [184, 212, 240] : up === 8 ? [104, 112, 120] : [232, 230, 200];
  }
  return (x % 16 === 7 || x % 16 === 8) && Math.floor(up / 2) % 8 === 1 ? mixed(WALL, WHITE, 0.4) : x % 32 < 16 ? WALL : mixed(WALL, INK, 0.045);
}

function curtains(put: Put, at: Box, rug: Rgb, hour: WindowLight): void {
  const light = OUTSIDE[hour];
  filled(put, at.x + 3, at.y + 4, at.width - 6, at.height - 6, light);
  for (let y = 0; y < at.height; y += 1) {
    for (let x = 0; x < at.width; x += 1) {
      const from = Math.min(x, at.width - 1 - x);
      const inner = at.width / 2 - 1 - from;
      // Drawn to, but not quite, and fuller at the foot.
      if (inner > (y > at.height - 12 ? 0 : 1)) {
        const fold = (from + (y > at.height * 0.6 ? 1 : 0)) % 7;
        const cloth = fold === 0 ? mixed(rug, INK, 0.45) : fold === 3 ? mixed(rug, WHITE, 0.25) : fold > 4 ? mixed(rug, INK, 0.2) : rug;
        put(at.x + x, at.y + y, y === at.height - 1 || from === 0 ? mixed(rug, INK, 0.6) : hour === 'day' ? mixed(cloth, light, 0.35) : cloth);
      }
    }
  }
  filled(put, at.x - 4, at.y - 3, at.width + 8, 3, [150, 104, 64]);
  filled(put, at.x - 4, at.y - 3, at.width + 8, 1, [200, 152, 96]);
  for (const end of [at.x - 6, at.x + at.width + 3]) {
    disc(put, end + 1, at.y - 2, 2.4, (_dx, dy) => (dy < 0 ? [232, 192, 104] : [168, 120, 56]));
  }
}

/** The room as it is in daylight, with nobody in it yet: four bytes a pixel. */
export function paintConsoleRoom(into: Uint8ClampedArray, room: ConsoleRoom, look: ConsoleRoomLook): void {
  const { width, height, skirting, telly } = room;
  const put = putInto(into, room);
  const [rug, dots] = RUGS[look.rug];
  const middle = telly.x + telly.width / 2;
  const mat: Box = { x: middle - 78, y: skirting + 5, width: 156, height: room.you.y + 7 - skirting - 5 };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (y < skirting) {
        put(x, y, wallAt(x, skirting - 1 - y));
        continue;
      }
      const [i, j] = [x - mat.x, y - mat.y];
      if (i >= 0 && j >= 0 && i < mat.width && j < mat.height) {
        const edge = Math.min(i, j, mat.width - 1 - i, mat.height - 1 - j);
        const dot = (i - 6) % 12 < 2 && (j - 5) % 11 < 2 && edge > 7;
        put(x, y, edge === 0 ? mixed(rug, INK, 0.6) : edge > 2 && edge < 5 ? [236, 240, 250] : dot ? dots : rug);
        continue;
      }
      const from = (((y - skirting) % GROUND_TILE) * GROUND_TILE + (x % GROUND_TILE)) * 4;
      put(x, y, look.tile && look.tile[from + 3] > 0 ? [look.tile[from], look.tile[from + 1], look.tile[from + 2]] : [184, 160, 72]);
    }
  }
  // A window, where there is wall enough for one.
  if (telly.x >= 78 && skirting >= 110) {
    const [wide, tall] = [48, 62];
    curtains(put, { x: Math.round((telly.x - wide) / 2), y: Math.round((skirting - tall) / 2) - 8, width: wide, height: tall }, rug, look.hour);
  }
  shadeUnder(into, room, { x: middle, y: telly.y + telly.height + 1 }, 56);
  consoleOn(put, { x: Math.round(middle) - 54, y: telly.y + telly.height + 7 }, { x: room.you.x - 6, y: room.you.y - 9 });
  shadeUnder(into, room, { x: room.you.x, y: room.you.y + 1 }, 8);
  shadeUnder(into, room, { x: room.partner.x, y: room.partner.y + 1 }, 9);
}

/**
 * How far the telly's light gets, a ring to a pixel, from `RINGS` at the glass
 * to none of it: further along the floor in front than up the wall, and each
 * ring breaks up into the next. Worked out once, as the room is stood up.
 */
export function tellyRings({ width, height, glass }: ConsoleRoom): Uint8Array {
  const [gx, gy] = [glass.x + glass.width / 2, glass.y + glass.height / 2];
  const rings = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const out = Math.hypot((x - gx) / 190, y > gy ? (y - gy) / 210 : (y - gy) / 108);
      const ring = Math.max(0, Math.min(1, 1.2 - out)) * RINGS;
      rings[y * width + x] = Math.min(RINGS, Math.floor(ring) + (dithered(ring - Math.floor(ring), x, y) ? 1 : 0));
    }
  }
  return rings;
}

/**
 * The room with nothing on in it but the telly: `day` is how it is painted
 * (`paintConsoleRoom`), `glow` the colour of the light and `lit` how far the
 * telly has come on, 0 to 1. This is all that is done again as the light changes.
 */
export function lightConsoleRoom(into: Uint8ClampedArray, day: Uint8ClampedArray, rings: Uint8Array, glow: Rgb, lit: number): void {
  const by = Array.from({ length: RINGS + 1 }, (_, ring) => DARK.map((dark, c) => dark + (1.06 - dark) * (ring / RINGS) * lit * (glow[c] / 255)));
  for (let pixel = 0, at = 0; pixel < rings.length; pixel += 1, at += 4) {
    const [r, g, b] = by[rings[pixel]];
    into[at] = day[at] * r;
    into[at + 1] = day[at + 1] * g;
    into[at + 2] = day[at + 2] * b;
    into[at + 3] = 255;
  }
}

/** The console on the rug, with PALLET BLOCKS stood in it, and its wire to what is in your hands. */
function consoleOn(put: Put, { x, y }: Feet, hands: Feet): void {
  box(put, x, y, 36, 12, [226, 224, 218]);
  filled(put, x + 1, y + 7, 34, 4, [124, 120, 128]);
  filled(put, x + 4, y + 9, 6, 1, RED);
  filled(put, x + 29, y + 4, 3, 1, RED);
  box(put, x + 11, y - 5, 15, 8, BLOCKS.T[1]);
  filled(put, x + 14, y - 3, 9, 3, WHITE);
  // Down on to the rug, along it, and up to you.
  const from = { x: x + 27, y: y + 12 };
  const across = hands.x - from.x;
  let last = from.y;
  for (let i = 0; i <= across; i += 1) {
    const way = i / across;
    const now = Math.round(from.y + (hands.y - from.y) * way + Math.sin(way * Math.PI) * 5);
    for (let down = Math.min(last, now); down <= Math.max(last, now); down += 1) {
      put(from.x + i, down, [52, 46, 56]);
    }
    last = now;
  }
}

/* --- The telly ---------------------------------------------------------------- */

export interface TellyLook {
  /** Beats since it was switched on. */
  readonly beat: number;
  /** The best score on the board it is showing, once that is known. */
  readonly top?: number;
  /** The cursor is on it. */
  readonly looked: boolean;
  /** Nothing moves on this screen (`ui/menuMotion.ts`), so it is on from the start. */
  readonly still: boolean;
}

/** How long a beat of it is, in milliseconds. */
export const TELLY_BEAT_MS = 110;
/** How much of the glass is alight as it comes on, a beat at a time: a dot, a line, and out to the edges. */
const WARMS: readonly (readonly [number, number])[] = [[0, 0], [4, 2], [40, 2], [88, 4], [88, 30], [88, 68]];

/** How far it has come on, 0 to 1: what the room is lit by. */
export const tellyLit = ({ beat, still }: Pick<TellyLook, 'beat' | 'still'>): number => (still ? 1 : ([0, 0.1, 0.24, 0.5, 0.8][beat] ?? 1));

/** Letters three across and five down, for a score as the telly has it. */
const TINY: Readonly<Record<string, readonly string[]>> = {
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'],
  3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '###'], T: ['###', '.#.', '.#.', '.#.', '.#.'], O: ['###', '#.#', '#.#', '#.#', '###'],
  P: ['###', '#.#', '###', '#..', '#..'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], E: ['###', '#..', '##.', '#..', '###'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
};

const said = (put: Put, x: number, y: number, words: string, ink: Rgb): void => [...words].forEach((each, at) => lettered(put, x + at * 4, y, TINY[each] ?? [], ink));

const CELL = 4;
function block(put: Put, x: number, y: number, [light, plain, dark]: readonly [Rgb, Rgb, Rgb]): void {
  filled(put, x, y, CELL, CELL, plain);
  filled(put, x, y, CELL - 1, 1, light);
  filled(put, x, y, 1, CELL - 1, light);
  filled(put, x + 1, y + CELL - 1, CELL - 1, 1, dark);
  filled(put, x + CELL - 1, y + 1, 1, CELL - 1, dark);
}

const NIGHT: Rgb = [11, 18, 32];
const FRAME: Rgb = [235, 234, 197];
const PALE: Rgb = [156, 175, 199];

/** PALLET BLOCKS on the glass: the well, what is coming next, and the score to beat. */
function playing(put: Put, beat: number, top: number | undefined): void {
  const { well, falling, clearing, next } = blocksDemo(beat);
  filled(put, 0, 0, GLASS.wide, GLASS.tall, [24, 60, 82]);
  const [x, y] = [4, 2];
  filled(put, x - 2, 0, DEMO_COLUMNS * CELL + 4, GLASS.tall, FRAME);
  filled(put, x - 1, y - 1, DEMO_COLUMNS * CELL + 2, DEMO_ROWS * CELL + 2, INK);
  filled(put, x, y, DEMO_COLUMNS * CELL, DEMO_ROWS * CELL, NIGHT);
  well.forEach((row, j) =>
    row.forEach((kind, i) => {
      if (kind) {
        block(put, x + i * CELL, y + j * CELL, clearing.includes(j) ? [WHITE, beat % 2 ? WHITE : [255, 236, 150], [255, 236, 150]] : BLOCKS[kind]);
      }
    }),
  );
  falling?.cells.forEach(([i, j]) => block(put, x + i * CELL, y + j * CELL, BLOCKS[falling.kind]));
  // What is next, in a window of its own.
  said(put, 50, 4, 'NEXT', PALE);
  filled(put, 49, 11, 34, 20, FRAME);
  filled(put, 50, 12, 32, 18, NIGHT);
  const cells = NEXT_CELLS[next];
  const [w, h] = [Math.max(...cells.map(([i]) => i)) + 1, Math.max(...cells.map(([, j]) => j)) + 1];
  cells.forEach(([i, j]) => block(put, 66 - w * 2 + i * CELL, 21 - h * 2 + j * CELL, BLOCKS[next]));
  said(put, 50, 38, 'TOP', PALE);
  if (top !== undefined) {
    said(put, 50, 45, String(top).slice(0, 9), [255, 208, 74]);
  }
}
const NEXT_CELLS: Readonly<Record<BlockKind, readonly (readonly [number, number])[]>> = {
  I: [[0, 0], [1, 0], [2, 0], [3, 0]], O: [[0, 0], [1, 0], [0, 1], [1, 1]], T: [[0, 0], [1, 0], [2, 0], [1, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [1, 0], [2, 0], [2, 1]], L: [[0, 0], [1, 0], [2, 0], [0, 1]],
};

const CASE: Rgb = [128, 128, 122];

/** The telly in a picture of its own, clear round it, with one pixel over all round for the gold: four bytes a pixel. */
export function paintTelly(into: Uint8ClampedArray, { beat, top, looked, still }: TellyLook): void {
  const { wide, tall } = TELLY;
  into.fill(0);
  const put: Put = (x, y, [r, g, b]) => {
    if (x >= 0 && y >= 0 && x < wide && y < tall) {
      into.set([r, g, b, 255], (y * wide + x) * 4);
    }
  };
  // The top of it, going back, with a slot to let the warm out; and its two feet.
  for (let j = 0; j < 8; j += 1) {
    const inset = 9 - j;
    for (let i = inset; i < wide - inset; i += 1) {
      const edge = j === 0 || i === inset || i === wide - 1 - inset;
      put(i, 1 + j, edge ? INK : j > 2 && j < 5 && i > 34 && i < 72 && i % 3 ? [70, 70, 70] : mixed(CASE, INK, 0.34));
    }
  }
  for (const foot of [10, wide - 20]) {
    filled(put, foot, tall - 3, 10, 2, INK);
  }
  box(put, 1, 8, wide - 2, tall - 11, CASE);
  // The black round the glass, with its corners off.
  const { x, y } = GLASS;
  for (let j = -3; j < GLASS.tall + 3; j += 1) {
    for (let i = -3; i < GLASS.wide + 3; i += 1) {
      const corner = Math.min(i + 3, GLASS.wide + 2 - i) + Math.min(j + 3, GLASS.tall + 2 - j);
      if (corner > 1) {
        put(x + i, y + j, corner < 4 || j === -3 || i === -3 ? INK : [54, 48, 60]);
      }
    }
  }
  const [alight, high] = still ? WARMS[WARMS.length - 1] : (WARMS[beat] ?? WARMS[WARMS.length - 1]);
  const shown: Put = (i, j, ink) => {
    const [across, down] = [Math.abs(i + 0.5 - GLASS.wide / 2), Math.abs(j + 0.5 - GLASS.tall / 2)];
    const corner = GLASS.wide / 2 - across + (GLASS.tall / 2 - down);
    if (i >= 0 && j >= 0 && i < GLASS.wide && j < GLASS.tall && corner > 2) {
      put(x + i, y + j, across < alight / 2 && down < high / 2 ? (high < 20 ? WHITE : ink) : [20, 20, 28]);
    }
  };
  filled(shown, 0, 0, GLASS.wide, GLASS.tall, NIGHT);
  playing(shown, beat, top);
  // Two knobs, what it sounds out of, and the light that says it is on.
  const under = y + GLASS.tall + 7;
  for (const knob of [18, 30]) {
    disc(put, knob, under, 3.4, (dx, dy, out) => (out > 2.6 ? INK : dx === 0 && dy < 0 ? INK : [176, 176, 170]));
  }
  for (let i = 0; i < 26; i += 2) {
    filled(put, 58 + i, under - 2, 1, 5, [70, 70, 72]);
  }
  filled(put, 91, under, 2, 1, beat > 0 || still ? [120, 240, 130] : RED);
  if (looked) {
    lightRound(into, wide, tall, put);
  }
}
