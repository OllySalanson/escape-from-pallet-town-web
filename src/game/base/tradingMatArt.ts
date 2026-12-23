import { dithered, scatter } from './arenaHall';
import { TRADER_POSITION } from './harbourLife';
import { washedStrength, type HarbourWash } from './harbourLight';
import { TILE_SIZE } from '../worldMap';
import { FINGERTIP, SAID, type Box, type Feet } from './roomMeasures';
import { GROUND_TILE, mixed, putInto, shadeUnder, type GroundTile, type Put, type Rgb } from './roomGround';

/**
 * THE TRADER's mat, laid out on the lawn where he stands (23 Dec 2026): his nine
 * sat on it, him behind them, and in front two places big enough to look
 * somebody in the eye. Whichever of his the cursor is on comes forward to the
 * right hand one, and yours that he wants is on the left. It was two platforms
 * over a strip of everybody at home, nearly all of whom he had no trade for.
 *
 * What is behind them is the harbour itself, cut from its own tiles about the
 * spot he is on (`ui/harbourBehind.ts`), so this has only to say how much of it
 * there is. `tradingMat` is where everything goes on whatever screen it is asked
 * to fill, `paintTradingMat` the lawn and the mat. Phaser-free.
 */

export interface TradingMatAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  readonly touch: boolean;
  /** How many are sat on it. */
  readonly seats: number;
  /** You have two or more of a kind he is after, so there is somebody to stand behind the first. */
  readonly waits?: boolean;
}

/** Everything but `unit` is in game pixels. */
export interface TradingMat {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  /** The harbour's own pixel in the top left corner, and how far down the picture is the harbour and not the lawn in front of it. */
  readonly behind: { readonly x: number; readonly y: number; readonly tall: number };
  readonly mat: Box;
  /** Where each of his is sat: their feet. */
  readonly seats: readonly Feet[];
  /** All of a seat there is to press. */
  readonly seat: { readonly width: number; readonly height: number };
  /** THE TRADER himself, behind it. */
  readonly him: Feet;
  /** The two who are looking at each other. */
  readonly yours: Feet;
  readonly his: Feet;
  /** Where more of yours of the one kind wait behind the first. */
  readonly waiting: readonly Feet[];
  /** How wide the first of them and each of those behind it is to press: none of it is shared. */
  readonly pressed: { readonly first: number; readonly waiting: number };
  /** All the ground there is to let go of one of yours on his. */
  readonly hisSide: Box;
  readonly foot: Box;
  readonly stackedFoot: boolean;
}

const EDGE = 5;
/** From the top of the mat to the feet in its first row, and from the last of them to the end of it. */
const ON_THE_MAT = { over: 21, under: 8, aside: 9 } as const;
/** The side of a battle's picture. */
const BIG = 64;
/** From the middle of the two of them to either. */
const APART = 42;
/** How much of yours is pressed where another of the kind shows behind it, and the least of that other one. */
const PRESSED = { first: 44, waiting: 24 } as const;
/** The least of the harbour that still tells anybody where they are. */
const LEAST_BEHIND = 54;
/** Lawn between the foot of the buildings and the mat. */
const STEP_OUT = 3;
/** The foot of the buildings either side of him, in the harbour's own pixels: the lawn in front of the mat begins there. */
const BUILDINGS_FOOT = (TRADER_POSITION.y + 3) * TILE_SIZE;
const HIS_MIDDLE = TRADER_POSITION.x * TILE_SIZE + TILE_SIZE / 2;

/** Rows of seats as even as they come, the longer ones behind. */
function sat(count: number, columns: number, mat: Pick<Box, 'x' | 'y' | 'width'>, wide: number, deep: number): Feet[] {
  const rows = Math.ceil(count / columns);
  const middle = mat.x + mat.width / 2;
  return Array.from({ length: rows }, (_, row) => {
    const first = row * columns;
    const here = Math.min(columns, count - first);
    return Array.from({ length: here }, (_seat, at) => ({
      x: Math.round(middle + (at - (here - 1) / 2) * wide),
      y: mat.y + ON_THE_MAT.over + row * deep,
    }));
  }).flat();
}

function fitted(ask: TradingMatAsk, unit: number, beside: boolean): TradingMat | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 0;
  const stackedFoot = ask.touch && width < 260;
  const said = stackedFoot ? SAID.over + tip + 3 : Math.max(SAID.beside, tip);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const floor = foot.y - 4;
  const room = beside ? Math.floor(width * 0.52) : width;
  const most = Math.floor((room - EDGE * 2 - ON_THE_MAT.aside * 2) / Math.max(27, tip));
  // Two rows on an upright phone, and never a last row of one or two.
  let columns = Math.min(ask.seats, most);
  const rows = Math.ceil(ask.seats / Math.max(1, columns));
  columns = Math.ceil(ask.seats / rows);
  if (columns < 3 || width < 150) {
    return null;
  }
  const wide = Math.min(38, Math.floor((room - EDGE * 2 - ON_THE_MAT.aside * 2) / columns));
  const deep = Math.max(tip, 27);
  const tall = ON_THE_MAT.over + (rows - 1) * deep + ON_THE_MAT.under;
  const matWide = columns * wide + ON_THE_MAT.aside * 2;
  const needed = LEAST_BEHIND + STEP_OUT + tall + (beside ? 2 : 2 + BIG + 7);
  const spare = floor - needed;
  if (spare < 0 || (beside && (floor < BIG + 24 || width - matWide - EDGE < BIG * 2 + 28))) {
    return null;
  }
  // What an upright phone has over goes to the harbour behind him first, and then to the lawn between.
  const behind = LEAST_BEHIND + (beside ? spare : Math.min(74, Math.round(spare * 0.6)));
  const between = beside ? 0 : Math.min(40, floor - needed - (behind - LEAST_BEHIND));
  const mat: Box = { x: beside ? EDGE + 2 : Math.round((width - matWide) / 2), y: behind + STEP_OUT, width: matWide, height: tall };
  const left = beside ? mat.x + mat.width : 0;
  const even = beside ? Math.round((left + width) / 2) : width / 2;
  // On an upright phone the two of them move over for whoever stands behind yours, who was half off the glass.
  const waiting = Math.max(PRESSED.waiting, tip + (tip % 2));
  const behindYours = (PRESSED.first + waiting) / 2;
  const short = ask.waits ? Math.max(0, left + BIG / 2 + behindYours - (even - APART)) : 0;
  const middle = even + Math.min(short, Math.max(0, width - BIG / 2 - (even + APART)));
  const feet = beside ? floor - 8 : Math.min(floor - 7, mat.y + mat.height + 2 + BIG + between);
  const his = { x: middle + APART, y: feet };
  const yours = { x: middle - APART, y: feet };
  const him = { x: mat.x + Math.round(mat.width / 2), y: behind - 2 };
  return {
    unit,
    width,
    height,
    behind: { x: HIS_MIDDLE - him.x, y: BUILDINGS_FOOT - behind, tall: behind },
    mat,
    seats: sat(ask.seats, columns, mat, wide, deep),
    seat: { width: wide, height: Math.max(deep, tip) },
    him,
    yours,
    his,
    waiting: [1, 2, 3].map((at) => ({ x: yours.x - at * behindYours, y: feet - at * 4 })).filter(({ x }) => x - left > 16),
    pressed: { first: PRESSED.first, waiting },
    hisSide: { x: middle, y: Math.max(0, feet - BIG - 10), width: BIG + 30, height: BIG + 18 },
    foot,
    stackedFoot,
  };
}

/** At the biggest whole pixel with room for them over the two in front of it, or beside them where the glass is short. */
export function tradingMat(ask: TradingMatAsk): TradingMat {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    for (const beside of [false, true]) {
      const room = fitted(ask, device / ask.ratio, beside);
      if (room) {
        return room;
      }
    }
  }
  // A window smaller than any the game is played in still gets a mat rather than nothing.
  const room = fitted({ ...ask, width: 400, height: 240, touch: false }, 1, false);
  if (!room) {
    throw new Error("THE TRADER's mat has no room at any size.");
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 400, ask.height / 240)) };
}

/* --- Painting it ------------------------------------------------------------ */

const OUTLINE: Rgb = [72, 40, 40];
const RED: readonly Rgb[] = [[152, 40, 48], [192, 56, 56], [224, 88, 72]];
const STRAW: readonly Rgb[] = [[184, 144, 88], [208, 172, 112], [224, 192, 136], [240, 216, 168]];
const FRINGE: Rgb = [232, 208, 160];
/** Grass, for where the ground cannot be read. */
const PLAIN: Rgb = [112, 200, 160];

/** The mat: straw woven a tile at a time, first one way and then the other, bound in red with its ends left to hang. */
function paintMat(put: Put, { x: left, y: top, width, height }: Box): void {
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [edge, along] = [Math.min(x, width - 1 - x), Math.min(y, height - 1 - y)];
      // What hangs off either end of it.
      if (edge < 3) {
        if (y % 3 !== 2 && y > 0 && y < height - 1) {
          put(left + x, top + y, edge === 0 && y % 3 === 0 ? STRAW[1] : FRINGE);
        }
        continue;
      }
      if (edge === 3 || along === 0) {
        put(left + x, top + y, OUTLINE);
        continue;
      }
      if (edge < 8 || along < 4) {
        const lit = along === 1 && y < height / 2 ? 2 : along === 3 || edge === 7 ? 0 : 1;
        put(left + x, top + y, RED[lit]);
        continue;
      }
      const [across, down] = [(x - 8) >> 3, (y - 4) >> 3];
      const strand = (across + down) % 2 === 0 ? y : x;
      const light = 1.75 + (strand % 2 === 0 ? 0.55 : -0.55) + ((across + down) % 2 === 0 ? 0.3 : -0.1) + (scatter(left + x, top + y) - 0.5) * 0.4 - (edge === 8 || along === 4 ? 0.9 : 0);
      const level = Math.max(0, Math.min(STRAW.length - 1.001, light));
      put(left + x, top + y, STRAW[Math.floor(level) + (dithered(level - Math.floor(level), x, y) ? 1 : 0)]);
    }
  }
}

/** What is cut from the harbour: four bytes a pixel, as wide as the room and as tall as `behind`. */
export interface HarbourBehind {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

/** What is under them, as it is outside: the lawn's own tile, the harbour behind it, and the light it is all in. */
export interface LawnUnder {
  readonly tile?: GroundTile;
  readonly harbour?: HarbourBehind;
  readonly hour?: HarbourWash | null;
}

/** The hour laid over the ground, as the harbour lays it over its own (`base/harbourLight.ts`). */
const washed = ([r, g, b]: Rgb, wash: HarbourWash): Rgb => [washedStrength(r, wash, 16), washedStrength(g, wash, 8), washedStrength(b, wash, 0)];

/** The lawn out from the foot of the buildings, the mat on it, and the shade under everybody who does not move. */
export function paintTradingMat(into: Uint8ClampedArray, room: TradingMat, over: { readonly width: number; readonly height: number }, { tile, harbour, hour }: LawnUnder = {}): void {
  const { behind, mat, foot } = room;
  const paint = putInto(into, over);
  const put: Put = hour ? (x, y, ink) => paint(x, y, washed(ink, hour)) : paint;
  const floor = foot.y - 4;
  for (let y = 0; y < Math.min(over.height, floor); y += 1) {
    for (let x = 0; x < over.width; x += 1) {
      const [wx, wy] = [behind.x + x, behind.y + y];
      const from = harbour && y < harbour.height && x < harbour.width ? (y * harbour.width + x) * 4 : -1;
      if (from >= 0 && harbour!.data[from + 3] > 0) {
        put(x, y, [harbour!.data[from], harbour!.data[from + 1], harbour!.data[from + 2]]);
        continue;
      }
      const at = ((((wy % GROUND_TILE) + GROUND_TILE) % GROUND_TILE) * GROUND_TILE + (((wx % GROUND_TILE) + GROUND_TILE) % GROUND_TILE)) * 4;
      put(x, y, tile && tile[at + 3] > 0 ? [tile[at], tile[at + 1], tile[at + 2]] : PLAIN);
    }
  }
  // What the mat throws on the grass, and the mat.
  for (let x = mat.x + 4; x < mat.x + mat.width - 2; x += 1) {
    for (let y = mat.y + mat.height; y < mat.y + mat.height + 2; y += 1) {
      const at = (y * over.width + x) * 4;
      if (x >= 0 && x < over.width) {
        [into[at], into[at + 1], into[at + 2]] = mixed([into[at], into[at + 1], into[at + 2]], [24, 40, 56], 0.4);
      }
    }
  }
  paintMat(put, mat);
  shadeUnder(into, over, room.him, 7);
}
