import { ink, unit } from '../homeward/homewardInks';
import { ragged } from '../moments/entrance';
import type { Inked } from '../moments/inks';
import { MIDDLING, SMALL, TALL } from '../moments/loreleiIce';

/**
 * The ice over the field in LORELEI's fight, and it is the score (Olly, 22 Dec 2026).
 * It lies from her Pokemon's side of the grass towards yours: every blow of hers
 * sends it further, until it has closed over the ground your partner stands on, and
 * every blow of yours runs cracks through it, out from under her own Pokemon's feet.
 * So it is never in pieces before the last blow, and the last blow always has a whole
 * field of it to break.
 *
 * It is laid once, as what each pixel of the ground is: how far the ice has come when
 * it gets there, which piece of it that is, and how far the cracks have run when they
 * do. Painting it is a walk down that list. Phaser-free.
 */
export interface GroundSpot {
  readonly x: number;
  /** The row its feet are on. */
  readonly ground: number;
}
export interface FieldSpots {
  readonly yours: GroundSpot;
  readonly his: GroundSpot;
}

interface Piece {
  /** Its middle, in the picture. */
  readonly x: number;
  readonly y: number;
  /** Where its own pixels are in the list. */
  readonly from: number;
  readonly to: number;
  /** How far the cracks have run when they are all round it. */
  readonly loose: number;
  /** How it goes when it goes: pixels a second each way, and turns of it. */
  readonly aside: number;
  readonly up: number;
  readonly spin: number;
  readonly waits: number;
}
interface Standing {
  readonly picture: Inked;
  readonly x: number;
  readonly foot: number;
  readonly from: number;
  readonly aside: number;
  readonly up: number;
}
export interface IceField {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  /** Every pixel of the ground it can lie on, a piece at a time. */
  readonly at: Uint32Array;
  readonly when: Float32Array;
  readonly colours: Uint32Array;
  /** How far the cracks have run when there is one here, or more than all the way where there is never one. */
  readonly cracks: Float32Array;
  readonly pieces: readonly Piece[];
  readonly crystals: readonly Standing[];
}

/** The field and past both sides of the widest screen, and as far over her side of it as a piece is thrown. */
const LEFT = -44;
const WIDTH = 408;
const OVER = 96;
/** The ground is looked along: a pixel down it is two across it. */
const DOWN = 2;
/** How far it has come before a blow is struck, and how far it comes with your last one down: over all of the ground it stands on. */
export const ICE_STARTS = 0.42;
export const ICE_ALL = 1.34;
/** The ground round each of the two: how far under its feet the middle of it is, and half of it across and down. */
const HERS = { under: 10, across: 85, down: 21 };
const YOURS = { under: 0, across: 86, down: 22 };
const PIECE = { across: 27, down: 12 };
const NEVER = 9;

const [EDGE, WHITE, PALE, MID, DEEP] = [ink(255, 255, 255), ink(232, 248, 255), ink(192, 230, 252), ink(152, 206, 244), ink(56, 112, 184)];

/** Something about a piece that is always the same, 0 to 1. */
const own = (piece: number, what: number): number => ragged(piece * 7 + what * 23 + (piece >> 3) * 5);

/** How far inside the ground round one of them a place is, from its feet: under nothing is outside. */
function round({ under, across, down }: typeof HERS, x: number, y: number): number {
  const out = Math.hypot(x / across, (y - under) / down);
  return out >= 1 ? -1 : (1 - out) * across - ragged(Math.atan2((y - under) * 3, x) * 9 + 32) * 6;
}

export function layIceField({ yours, his }: FieldSpots, foot: number): IceField {
  const top = Math.round(his.ground - OVER);
  const height = Math.max(1, Math.round(foot) - top);
  const [longX, longY] = [yours.x - his.x, (yours.ground - his.ground) * DOWN];
  const long = Math.hypot(longX, longY);
  const columns = Math.ceil(WIDTH / PIECE.across) + 2;
  const middles = new Map<number, readonly [number, number]>();
  const middle = (column: number, row: number): readonly [number, number] => {
    const each = row * columns + column;
    const known = middles.get(each);
    if (known) {
      return known;
    }
    const made = [(column + 0.1 + own(each, 1) * 0.8) * PIECE.across, (row + 0.1 + own(each, 2) * 0.8) * PIECE.down] as const;
    middles.set(each, made);
    return made;
  };
  const pieceAt = (x: number, y: number): number => {
    const [column, row] = [Math.floor(x / PIECE.across), Math.floor(y / PIECE.down)];
    let [nearest, off] = [0, Number.POSITIVE_INFINITY];
    for (let down = Math.max(0, row - 1); down <= row + 1; down += 1) {
      for (let across = Math.max(0, column - 1); across <= column + 1; across += 1) {
        const [mx, my] = middle(across, down);
        const far = (mx - x) ** 2 + ((my - y) * DOWN) ** 2;
        if (far < off) {
          [nearest, off] = [down * columns + across, far];
        }
      }
    }
    return nearest;
  };
  const whose = new Int32Array(WIDTH * height).fill(-1);
  const comes = new Float32Array(WIDTH * height);
  const inks = new Uint32Array(WIDTH * height);
  for (let y = Math.max(0, OVER - HERS.down - 6); y < height; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const [dx, dy] = [LEFT + x - his.x, top + y - his.ground];
      const along = (dx * longX + dy * DOWN * longY) / long ** 2;
      const across = (dy * DOWN * longX - dx * longY) / long;
      const side = across > 0 ? 17 : 0;
      const lane = along < 0 || along > 1 || Math.abs(across) > 100 ? -1
        : 50 + 24 * along + 8 * Math.sin(along * 11 + side) + ragged(along * 34 + side) * 9 - Math.abs(across);
      const inside = Math.max(lane, round(HERS, dx, dy), round(YOURS, LEFT + x - yours.x, top + y - yours.ground));
      if (inside < 0) {
        continue;
      }
      const at = y * WIDTH + x;
      whose[at] = pieceAt(x, y);
      comes[at] = Math.max(0, along + (ragged(across / 3 + 20) - 0.5) * 0.09);
      // Light lying across it in long streaks, and a white edge with the thickness of it under that.
      const streak = (x + y * 3 + ((y >> 2) % 3) * 2) % 58;
      inks[at] = inside < 1.6 ? EDGE : inside < 3.2 && dy > 0 ? MID : streak < 5 ? WHITE : streak < 23 ? PALE : MID;
    }
  }
  const listed = new Map<number, number[]>();
  whose.forEach((piece, at) => {
    if (piece >= 0) {
      const has = listed.get(piece);
      if (has) {
        has.push(at);
      } else {
        listed.set(piece, [at]);
      }
    }
  });
  const count = whose.reduce((sum, piece) => sum + (piece >= 0 ? 1 : 0), 0);
  const [at, when, colours, cracks] = [new Uint32Array(count), new Float32Array(count), new Uint32Array(count), new Float32Array(count)];
  const furthest = long * 1.35;
  const pieces: Piece[] = [];
  let next = 0;
  for (const [piece, pixels] of listed) {
    const from = next;
    let [sumX, sumY] = [0, 0];
    for (const pixel of pixels) {
      const [x, y] = [pixel % WIDTH, Math.floor(pixel / WIDTH)];
      sumX += x;
      sumY += y;
      const beside = [x + 1 < WIDTH ? whose[pixel + 1] : -1, y + 1 < height ? whose[pixel + WIDTH] : -1].find((other) => other >= 0 && other !== piece);
      const far = Math.hypot(LEFT + x - his.x, (top + y - his.ground) * DOWN) / furthest;
      at[next] = pixel;
      when[next] = comes[pixel];
      colours[next] = inks[pixel];
      cracks[next] = beside === undefined ? NEVER : Math.min(0.98, far * 0.85 + own(piece + beside, 3) * 0.16);
      next += 1;
    }
    const [x, y] = [sumX / pixels.length, sumY / pixels.length];
    const [awayX, awayY] = [LEFT + x - his.x, (top + y - his.ground) * DOWN];
    const away = Math.max(1, Math.hypot(awayX, awayY));
    pieces.push({
      x, y, from, to: next,
      loose: Math.min(0.98, (away / furthest) * 0.85 + 0.16),
      aside: (awayX / away) * (30 + own(piece, 4) * 80) + (own(piece, 5) - 0.5) * 40,
      up: 95 + own(piece, 6) * 125,
      spin: 5 + own(piece, 7) * 9,
      waits: (away / furthest) * 190,
    });
  }
  const crystals: Standing[] = [];
  const stands = (x: number, foots: number, picture: Inked, from: number): void => {
    if (foots < foot + 6) {
      const each = crystals.length;
      crystals.push({ picture, x: Math.round(x - LEFT), foot: Math.round(foots - top), from, aside: (own(each, 8) - 0.5) * 130, up: 120 + own(each, 9) * 90 });
    }
  };
  // Up both sides of it, bigger the nearer they are, and then round behind your partner.
  for (let each = 0, along = 0.14; along < 0.98; each += 1, along += 0.075) {
    const across = (each % 2 === 0 ? 1 : -1) * (46 + 22 * along + ragged(each * 5) * 8);
    stands(his.x + longX * along - (longY / long) * across, his.ground + (longY * along + (longX / long) * across) / DOWN, along > 0.55 ? (each % 4 < 2 ? TALL : MIDDLING) : each % 4 < 2 ? MIDDLING : SMALL, along + 0.03);
  }
  for (const [each, turn] of [3.5, 4.2, 4.9, 5.6, 2.9, 6.2].entries()) {
    stands(yours.x + Math.cos(turn) * 72, yours.ground + Math.sin(turn) * 17, each % 2 === 0 ? TALL : MIDDLING, 1 + 0.045 * each);
  }
  return { left: LEFT, top, width: WIDTH, height, at, when, colours, cracks, pieces, crystals: crystals.sort((a, b) => a.foot - b.foot) };
}

/** What the ice has come to with this much of a side's health left, 0 to 1. */
export const iceComes = (yours: number): number => ICE_STARTS + (ICE_ALL - ICE_STARTS) * (1 - unit(yours));
/** And how far the cracks have run with this much of hers. */
export const iceCracks = (hers: number): number => unit((1 - unit(hers)) * 1.12);

function standUp(inks: Uint32Array, { width, height }: IceField, { width: wide, height: tall, inks: from }: Inked, x: number, foot: number, rows: number, gone = 0): void {
  for (let row = 0; row < rows; row += 1) {
    const y = foot - rows + row;
    if (y < 0 || y >= height) {
      continue;
    }
    for (let column = 0; column < wide; column += 1) {
      const px = x - (wide >> 1) + column;
      const each = from[row * wide + column];
      if (each !== 0 && px >= 0 && px < width && (gone === 0 || ragged(column * 7 + row * 13) >= gone)) {
        inks[y * width + px] = each;
      }
    }
  }
}

/** A crystal is this much more of the way coming up. */
const COMES_UP = 0.07;

/** The ice as it lies, come this far and cracked this far; and `jolted`, every other piece of what is loose off the ground. */
export function paintIce(inks: Uint32Array, field: IceField, reach: number, cracked: number, jolted = false): void {
  inks.fill(0);
  const { at, when, colours, cracks, width } = field;
  field.pieces.forEach(({ from, to, loose }, piece) => {
    const isLoose = loose <= cracked;
    const lifted = jolted && isLoose && piece % 2 === 0 ? width : 0;
    // Loose, each piece of it lies its own way to the light.
    const lies = isLoose ? piece % 3 : 0;
    for (let each = from; each < to; each += 1) {
      if (when[each] > reach) {
        continue;
      }
      const colour = colours[each];
      const lit = lies === 1 && colour === MID ? PALE : lies === 2 && colour === PALE ? MID : colour;
      inks[at[each] - lifted] = cracks[each] <= cracked ? DEEP : when[each] > reach - 0.022 ? EDGE : lit;
    }
  });
  for (const { picture, x, foot, from } of field.crystals) {
    standUp(inks, field, picture, x, foot, Math.ceil(picture.height * unit((reach - from) / COMES_UP)));
  }
}

/** How long the pieces are in the air, and then how long what is left of them is coming down. */
export const SHATTERS_MS = 1_000;
export const GLITTERS_MS = 2_600;
const FALLS = 400;
const GOES_FROM = 0.62;
const BITS = 54;

/** The ice as it breaks, `ms` after the last blow, from what it had come to. */
export function paintShatter(inks: Uint32Array, field: IceField, reach: number, ms: number): void {
  inks.fill(0);
  const { at, when, colours, cracks, width, height } = field;
  if (ms < SHATTERS_MS + 200) {
    for (const { x, y, from, to, aside, up, spin, waits } of field.pieces) {
      const flown = Math.max(0, ms - waits) / 1000;
      const gone = unit((flown * 1000 - SHATTERS_MS * GOES_FROM) / (SHATTERS_MS * (1 - GOES_FROM)));
      if (gone >= 1) {
        continue;
      }
      const [byX, byY] = [Math.round(aside * flown), Math.round(-up * flown + (FALLS / 2) * flown * flown)];
      // Over and over: it is as thin as its edge, and white, twice a turn.
      const flat = Math.cos(spin * flown);
      const thin = Math.max(0.2, Math.abs(flat));
      for (let each = from; each < to; each += 1) {
        if (when[each] > reach) {
          continue;
        }
        const [px, py] = [at[each] % width, Math.floor(at[each] / width)];
        const [toX, toY] = [px + byX, Math.round(y + (py - y) * thin) + byY];
        if (toX < 0 || toX >= width || toY < 0 || toY >= height || (gone > 0 && ragged(px * 7 + py * 13) < gone)) {
          continue;
        }
        const rim = cracks[each] < NEVER || (flown > 0 && (px + Math.round(x)) % 11 === 0);
        inks[toY * width + toX] = thin < 0.4 ? EDGE : rim ? (flown > 0 ? EDGE : DEEP) : flat < 0 && colours[each] === MID ? PALE : colours[each];
      }
    }
    for (const { picture, x, foot, from, aside, up } of field.crystals) {
      if (reach >= from + COMES_UP) {
        const flown = ms / 1000;
        standUp(inks, field, picture, x + Math.round(aside * flown), foot + Math.round(-up * flown + (FALLS / 2) * flown * flown), picture.height, unit((ms - 260) / 500));
      }
    }
  }
  // What was small enough to hang in the air comes down last, catching the light.
  for (let bit = 0; bit < BITS; bit += 1) {
    const [begins, lasts] = [220 + own(bit, 1) * 420, 1_100 + own(bit, 2) * 900];
    const through = (ms - begins) / lasts;
    if (through < 0 || through >= 1 || Math.floor(ms / 90 + bit) % 3 === 0) {
      continue;
    }
    const x = Math.round(40 + ((bit * 0.618) % 1) * (width - 80) + Math.sin(ms / 300 + bit) * 3);
    const y = Math.round(OVER - 62 + own(bit, 4) * (height - OVER) + through * 46);
    if (y < 1 || y >= height - 1) {
      continue;
    }
    inks[y * width + x] = EDGE;
    if (bit % 4 === 0 && through < 0.6) {
      for (const beside of [-1, 1, -width, width]) {
        inks[y * width + x + beside] = WHITE;
      }
    }
  }
}
