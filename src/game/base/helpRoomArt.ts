import { mixed, paintLitGround, type GroundTile, type LitGround, type Put, type Rgb } from './roomGround';
import type { Direction } from '../movement/gridMovement';
import type { Box, Feet } from './roomMeasures';

/**
 * HELP (Olly, 22 Dec 2026: "a place with somebody in it"): a keyboard as big as
 * a room, laid on the ground in front of you. The keys that do something where
 * you are stand up out of it with what they open sat on them, and the rest lie
 * flat. Press one and your partner jumps on it. It was four cards of every key
 * there is, wherever you were.
 *
 * `helpRoom` is where everything is and `paintKey` and `paintSign` are what
 * they look like, a game pixel to the pixel (`ui/helpRoom.ts` says them).
 * Phaser-free, and light: it is in the title's first download.
 */

/** A key on the floor: its `KeyboardEvent.code`, what is lettered on it, and where it is on the board. */
export interface FloorKey {
  readonly code: string;
  readonly cap: string;
  readonly x: number;
  readonly y: number;
  readonly wide: number;
}

/** From one key to the next along a row, and from one row to the next. */
const ALONG = 26;
const DOWN = 28;
const GAP = 2;
/** How tall a key is: its face, and the front of it that is seen for as long as it is up. */
export const KEY_FACE = 22;
export const KEY_FRONT = 4;

const letters = (row: string, x: number, y: number): FloorKey[] => [...row].map((cap, at) => ({ code: `Key${cap}`, cap, x: x + at * ALONG, y, wide: ALONG - GAP }));
const key = (code: string, cap: string, x: number, y: number, wide: number = ALONG - GAP): FloorKey => ({ code, cap, x, y, wide });

/** The board, as it lies on a desk, less the row of numbers nothing here is on. */
export const FLOOR_KEYS: readonly FloorKey[] = [
  key('Escape', 'ESC', 0, 0, 30),
  ...letters('QWERTYUIOP', 32, 0),
  key('Backspace', '', 292, 0),
  key('CapsLock', '', 0, DOWN, 37),
  ...letters('ASDFGHJKL', 39, DOWN),
  key('Enter', 'ENTER', 273, DOWN, 43),
  key('ShiftLeft', '', 0, DOWN * 2, 48),
  ...letters('ZXCVBNM', 50, DOWN * 2),
  key('Comma', '', 232, DOWN * 2, 32),
  key('ArrowUp', '', 266, DOWN * 2),
  key('ShiftRight', '', 292, DOWN * 2),
  key('ControlLeft', '', 0, DOWN * 3, 30),
  key('AltLeft', 'ALT', 32, DOWN * 3, 38),
  key('Space', 'SPACE', 72, DOWN * 3, 166),
  key('ArrowLeft', '', 240, DOWN * 3),
  key('ArrowDown', '', 266, DOWN * 3),
  key('ArrowRight', '', 292, DOWN * 3),
];
export const BOARD = { wide: 316, tall: DOWN * 4 - GAP } as const;

export interface HelpRoomAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
}

/** Everything but `unit` is in game pixels. */
export interface HelpRoom extends LitGround {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  /** The board's own corner. */
  readonly board: Feet;
  readonly you: Feet;
  readonly partner: Feet;
  /** How far you can walk either way along the front of it. */
  readonly walk: readonly [number, number];
  readonly foot: Box;
  readonly stackedFoot: false;
}

/** What sits on the back row stands up off the board, and somebody who jumps on it holds it over their head. */
const OVER = 24;
/** You, in front of it with your back to us. */
const YOU_FRONT = 27;
const EDGE = 5;
const SAID = 28;

function fitted({ width: across, height: down }: HelpRoomAsk, unit: number): HelpRoom | null {
  const [width, height] = [Math.floor(across / unit / 2) * 2, Math.floor(down / unit)];
  const foot: Box = { x: EDGE, y: height - SAID - 3, width: width - EDGE * 2, height: SAID };
  const slack = foot.y - 4 - (OVER + BOARD.tall + YOU_FRONT);
  if (slack < 0 || width < BOARD.wide + EDGE * 2) {
    return null;
  }
  const middle = width / 2;
  const board = { x: middle - BOARD.wide / 2, y: OVER + Math.floor(slack / 2) };
  const front = board.y + BOARD.tall + YOU_FRONT;
  return {
    unit, width, height, board, foot, stackedFoot: false, whole: false,
    you: { x: middle - 11, y: front },
    partner: { x: middle + 14, y: front },
    walk: [board.x + 10, board.x + BOARD.wide - 10],
    light: { x: board.x - 24, y: board.y - 8, width: BOARD.wide + 48, height: BOARD.tall + YOU_FRONT + 12 },
  };
}

/** Where everything is, at the biggest whole pixel it all fits at. */
export function helpRoom(ask: HelpRoomAsk): HelpRoom {
  for (let device = Math.max(1, Math.round(Math.max(1, ask.world) * ask.ratio)); device >= 1; device -= 1) {
    const room = fitted(ask, device / ask.ratio);
    if (room) {
      return room;
    }
  }
  // A window smaller than any the game is played in still has all of it.
  const room = fitted({ ...ask, width: 480, height: 270 }, 1);
  if (!room) {
    throw new Error('There is no room for the keys at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 480, ask.height / 270)) };
}

/** Where somebody stood on a key has their feet, on the glass. */
export const onKey = ({ board }: Pick<HelpRoom, 'board'>, { x, y, wide }: FloorKey): Feet => ({ x: board.x + x + wide / 2, y: board.y + y + 17 });

const INK: Rgb = [38, 32, 40];
const WHITE: Rgb = [250, 248, 240];
const CREAM: Rgb = [238, 230, 208];
const RED: Rgb = [214, 60, 56];
const GOLD: Rgb = [240, 196, 84];
const SKY: Rgb = [136, 200, 240];

/** The ground, and the tray the keys are in. Nobody has a shade of their own on it: they do not stay where they are. */
export function paintHelpRoom(into: Uint8ClampedArray, room: HelpRoom, tile: GroundTile | undefined): void {
  paintLitGround(into, room, tile);
  const { width, height, board } = room;
  // The tray: a shade round it on the ground, a dark edge, and darker between the keys.
  for (let y = -5; y < BOARD.tall + 9; y += 1) {
    for (let x = -5; x < BOARD.wide + 5; x += 1) {
      const [px, py] = [board.x + x, board.y + y];
      const [side, end] = [x === -5 || x === BOARD.wide + 4, y === -5 || y === BOARD.tall + 8];
      if ((side && end) || px < 0 || py < 0 || px >= width || py >= height) {
        continue;
      }
      const at = (py * width + px) * 4;
      if (y >= BOARD.tall + 5) {
        into[at] *= 0.6;
        into[at + 1] *= 0.58;
        into[at + 2] *= 0.66;
        continue;
      }
      const ink: Rgb = side || y === -5 || y === BOARD.tall + 4 ? INK : y === -4 ? [104, 96, 112] : y > BOARD.tall + 1 ? [52, 46, 58] : [68, 62, 76];
      into.set([...ink, 255], at);
    }
  }
}

/** How a key is just now: one that does something here, one that is not for here, and either with somebody stood on it. */
export interface KeyLook {
  readonly live: boolean;
  readonly down: boolean;
  /** A mouse is on it, or it is the one the foot is about. */
  readonly looked: boolean;
  /** Which way it points, for one of the four that do. */
  readonly points?: Direction;
}

/** Up; the others are it turned round. */
const POINTS: readonly string[] = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..'];

/** One key into a picture of its own, `wide` across and as tall as a key is with its front: four bytes a pixel. */
export function paintKey(into: Uint8ClampedArray, wide: number, { live, down, looked, points }: KeyLook): void {
  into.fill(0);
  const put: Put = (x, y, [r, g, b]) => void (x >= 0 && x < wide && into.set([r, g, b, 255], (y * wide + x) * 4));
  // Up, its face is at the top and its front is seen; down, or never up, it is in the tray.
  const sunk = !live ? (down ? KEY_FRONT : KEY_FRONT - 1) : down ? KEY_FRONT - 1 : 0;
  const face: Rgb = live ? (down ? [226, 212, 176] : CREAM) : down ? [108, 100, 118] : [92, 85, 101];
  const edge: Rgb = live && looked ? GOLD : live ? INK : [54, 48, 60];
  for (let y = 0; y < KEY_FACE; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const [side, end] = [x === 0 || x === wide - 1, y === 0 || y === KEY_FACE - 1];
      if (side && end) {
        continue;
      }
      put(x, y + sunk, side || end ? edge : y === 1 ? mixed(face, WHITE, live ? 0.8 : 0.14) : y === KEY_FACE - 2 ? mixed(face, INK, 0.16) : face);
    }
  }
  for (let y = KEY_FACE + sunk; y < KEY_FACE + KEY_FRONT; y += 1) {
    for (let x = 1; x < wide - 1; x += 1) {
      put(x, y, y === KEY_FACE + KEY_FRONT - 1 ? edge : live ? [176, 160, 128] : [62, 56, 68]);
    }
  }
  if (points) {
    const [left, top, last] = [Math.floor(wide / 2) - 4, 7 + sunk, POINTS.length - 1];
    POINTS.forEach((row, j) => [...row].forEach((each, i) => {
      const [x, y] = { up: [i, j], down: [i, last - j], left: [j, i], right: [last - j, i] }[points];
      if (each === '#') {
        put(left + x, top + y, live ? INK : [128, 120, 138]);
      }
    }));
  }
}

/* --- What sits on a key that has no picture of its own in the game ----------- */

export type KeySign = 'talk' | 'dex' | 'look' | 'sound' | 'silent' | 'letter' | 'full';
/** Every picture that sits on a key is this big. */
export const SIGN = 16;

const SIGNS: Readonly<Record<KeySign, { readonly rows: readonly string[]; readonly inks: Readonly<Record<string, Rgb>> }>> = {
  // Somebody talking.
  talk: {
    rows: [
      '................', '...##########...', '..#oooooooooo#..', '.#oooooooooooo#.', '.#oooooooooooo#.', '.#oo##oo##oo##..', '.#oo##oo##oo##..', '.#oooooooooooo#.',
      '.#oooooooooooo#.', '..#ooooooooooo#.', '...#####ooo###..', '.......#oo#.....', '.......#o#......', '.......##.......', '................', '................',
    ],
    inks: { '#': INK, o: WHITE },
  },
  // THE POKéDEX, shut, with its blue eye and its three lights.
  dex: {
    rows: [
      '................', '..############..', '.#rrrrrrrrrrrr#.', '.#rwwrrgrryrrr#.', '.#wsswrrrrrrrr#.', '.#wsswrrrrrrrr#.', '.#rwwrrrr######.', '.########rrrrr#.',
      '.#rrrrrrrrrrrr#.', '.#rkkkkkkkkkkr#.', '.#rkccccccccKr#.', '.#rkccccccccKr#.', '.#rkkkkkkkkkkr#.', '.#rrrrrrrrrrrr#.', '..############..', '................',
    ],
    inks: { '#': INK, r: RED, w: WHITE, s: [72, 152, 224], g: [120, 220, 120], y: GOLD, k: [120, 32, 40], K: [120, 32, 40], c: [168, 224, 200] },
  },
  // Field glasses.
  look: {
    rows: [
      '................', '................', '...###....###...', '..#ggg#..#ggg#..', '..#ggg####ggg#..', '..#ggg#yy#ggg#..', '.#gggg#yy#gggg#.', '.#gggg####gggg#.',
      '#gggggg##gggggg#', '#g####g##g####g#', '##swss####swss##', '##ssss####ssss##', '#g####g##g####g#', '.######..######.', '................', '................',
    ],
    inks: { '#': INK, g: [104, 112, 136], y: GOLD, s: SKY, w: WHITE },
  },
  sound: {
    rows: [
      '................', '.......##.......', '......#o#....#..', '.....#oo#.#...#.', '.#####oo#..#..#.', '.#ooo#oo#..#..#.', '.#ooo#oo#..#..#.', '.#ooo#oo#..#..#.',
      '.#ooo#oo#..#..#.', '.#####oo#..#..#.', '.....#oo#.#...#.', '......#o#....#..', '.......##.......', '................', '................', '................',
    ],
    inks: { '#': INK, o: [232, 144, 72] },
  },
  silent: {
    rows: [
      '................', '.......##.......', '......#o#.......', '.....#oo#.......', '.#####oo#r...r..', '.#ooo#oo#.r.r...', '.#ooo#oo#..r....', '.#ooo#oo#..r....',
      '.#ooo#oo#.r.r...', '.#####oo#r...r..', '.....#oo#.......', '......#o#.......', '.......##.......', '................', '................', '................',
    ],
    inks: { '#': INK, o: [160, 152, 160], r: RED },
  },
  // One to post.
  letter: {
    rows: [
      '................', '................', '................', '.##############.', '.#oooooooooooo#.', '.##oooooooooo##.', '.#o##oooooo##o#.', '.#ooo##oo##ooo#.',
      '.#oooo#rr#oooo#.', '.#ooo##rr##ooo#.', '.#o##oooooo##o#.', '.##oooooooooo##.', '.##############.', '................', '................', '................',
    ],
    inks: { '#': INK, o: WHITE, r: RED },
  },
  // Out to the four corners of the glass.
  full: {
    rows: [
      '................', '.##############.', '.#ssssssssssss#.', '.#swwwssssswww#.', '.#swwssssssssw#.', '.#swswsssssswsw.', '.#ssssssssssss#.', '.#ssssssssssss#.',
      '.#ssssssssssss#.', '.#swssssssssws#.', '.#swwssssssww##.', '.#swwwsssswww##.', '.#ssssssssssss#.', '.##############.', '......####......', '....########....',
    ],
    inks: { '#': INK, s: [88, 152, 208], w: WHITE },
  },
};

export function paintSign(put: Put, sign: KeySign): void {
  const { rows, inks } = SIGNS[sign];
  rows.forEach((row, y) => [...row].forEach((each, x) => inks[each] && put(x, y, inks[each])));
}
