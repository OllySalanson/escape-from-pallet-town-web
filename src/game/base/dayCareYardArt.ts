import { dithered, scatter } from './arenaHall';
import { FINGERTIP, SAID, type Box } from './roomMeasures';
import { putInto, type Put, type Rgb } from './roomGround';
import { lawnGrid, paintLawn, type LawnGrid, type Stand } from './teamRoomArt';

/**
 * THE DAY-CARE's yard, from in front of its fence (23 Dec 2026): the pen with
 * the Day-Care Man's own two in it, the wood it backs on to, and on the lawn
 * this side of the fence everybody you have at home. Whoever you leave with him
 * goes over it. It was a strip of tiles under a picture of the pen, with a card
 * of sums beside it. He is not in it himself: he is a map's figure, twenty
 * pixels tall, and stood by a DIGLETT he was half the size of it.
 *
 * `dayCareYard` is where everybody stands on whatever screen it is asked to
 * fill, `paintDayCareYard` the ground and all that stands on it, and
 * `paintNearFence` the fence on this side, which is in front of whoever is in
 * the pen and so is a picture of its own. Phaser-free.
 */

export interface DayCareYardAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  readonly touch: boolean;
  /** How many are at home. */
  readonly home: number;
}

/** Everything but `unit` is in game pixels. */
export interface DayCareYard extends LawnGrid {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  /** The foot of the fence at the back of the pen, against the wood. */
  readonly backFence: number;
  /** The fence on this side of it. */
  readonly nearFence: Box;
  /** Where whoever is left comes down, in the middle of the pen. */
  readonly lands: Stand;
  /** His own two, to either side. */
  readonly little: readonly [Stand, Stand];
  /** All of the pen there is to let go over. */
  readonly pen: Box;
  readonly lawn: Box;
  readonly foot: Box;
  readonly stackedFoot: boolean;
}

const EDGE = 5;
/** A stake of the fence on this side, and from one to the next. */
export const STAKE = { wide: 9, tall: 23, apart: 11 } as const;
/** How far under the feet of whoever is in the pen its near fence stands. */
const IN_FRONT = 14;
/** From the room over somebody in the pen to their feet, and the most of an empty lawn the wood and the pen are given. */
const PEN_DEEP = 22;
const SPARE = 56;

/** The room over somebody in the pen and over the lawn's own rows: roomy first, then close. */
const HEADROOM = [
  { pen: 70, row: 50, lawn: 50 },
  { pen: 60, row: 46, lawn: 44 },
  { pen: 52, row: 36, lawn: 36 },
] as const;

function fitted(ask: DayCareYardAsk, unit: number, head: (typeof HEADROOM)[number]): DayCareYard | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 17;
  const stackedFoot = ask.touch && width < 260;
  const said = stackedFoot ? SAID.over + tip + 3 : Math.max(SAID.beside, ask.touch ? tip : 0);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const floor = foot.y - 4;
  const asked = { width, touch: ask.touch, tip, nearest: floor - 7, others: ask.home };
  const bare = lawnGrid({ ...asked, furthest: head.pen + PEN_DEEP + IN_FRONT + head.lawn }, head);
  if (!bare || width < 150) {
    return null;
  }
  // An upright phone has lawn left over in front of everybody: the wood and the pen have half of it.
  const over = floor - 7 - (head.pen + PEN_DEEP + IN_FRONT + head.lawn) - (bare.rows - 1) * 62;
  const spare = Math.max(0, Math.min(SPARE, Math.floor(over / 2)));
  const wood = Math.round(spare * 0.6);
  const inThePen = head.pen + PEN_DEEP + spare;
  const fence = inThePen + IN_FRONT;
  const grid = lawnGrid({ ...asked, furthest: fence + head.lawn }, head) ?? bare;
  // Whoever comes over is in the middle with one of his to either side, close enough to be with them.
  const aside = Math.min(92, Math.round(width * 0.31));
  const middle = width / 2;
  const tall = head.pen - 6;
  const back = spare - wood;
  return {
    unit,
    width,
    height,
    backFence: head.pen - 20 + wood,
    nearFence: { x: 0, y: fence - STAKE.tall, width, height: STAKE.tall + 3 },
    pen: { x: 0, y: 0, width, height: fence },
    lands: { x: middle, y: inThePen, tall },
    little: [{ x: middle - aside, y: inThePen - 5 - Math.round(back * 0.7), tall }, { x: middle + aside, y: inThePen - 2 - Math.round(back * 0.3), tall }],
    lawn: { x: 0, y: 0, width, height: floor },
    ...grid,
    foot,
    stackedFoot,
  };
}

/** Where everybody stands: at the biggest whole pixel with room for them all, or for two rows of them. */
export function dayCareYard(ask: DayCareYardAsk): DayCareYard {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (const rows of [2, 1]) {
    for (let device = most; device >= 1; device -= 1) {
      for (const head of HEADROOM) {
        const yard = fitted(ask, device / ask.ratio, head);
        if (yard && yard.rows >= Math.min(rows, Math.ceil(ask.home / yard.columns))) {
          return yard;
        }
      }
    }
  }
  // A window smaller than any the game is played in still gets a yard rather than nothing.
  const yard = fitted({ ...ask, width: 400, height: 240, touch: false }, 1, HEADROOM[1]);
  if (!yard) {
    throw new Error('The Day-Care has no room at any size.');
  }
  return { ...yard, unit: Math.max(0.25, Math.min(ask.width / 400, ask.height / 240)) };
}

/* --- Painting it ------------------------------------------------------------ */

const OUTLINE: Rgb = [56, 36, 48];
/** The yard's own stakes (`frlg-tiles.png`): dark bark, and the pale round of the cut end. */
const BARK: readonly Rgb[] = [[80, 52, 60], [104, 68, 72], [128, 88, 88], [152, 108, 100]];
const CUT: readonly Rgb[] = [[176, 136, 104], [216, 184, 144], [240, 220, 180]];
const LEAF: readonly Rgb[] = [[16, 48, 40], [24, 72, 48], [40, 104, 48], [72, 144, 56], [112, 184, 64], [160, 216, 88]];

const on = (ramp: readonly Rgb[], level: number, x: number, y: number): Rgb => {
  const clamped = Math.max(0, Math.min(ramp.length - 1, level));
  const whole = Math.floor(clamped);
  return ramp[Math.min(ramp.length - 1, dithered(clamped - whole, x, y) ? whole + 1 : whole)];
};

const dimmed = ([r, g, b]: Rgb, by: number): Rgb => [Math.round(r * by), Math.round(g * by), Math.round(b * (by + (1 - by) * 0.25))];

/** One stake, its foot on `foot`: bark below, and the cut end of it seen from above. */
function paintStake(put: Put, left: number, foot: number, wide: number, tall: number, light: number): void {
  const cut = Math.max(4, Math.round(wide * 0.62));
  const half = wide / 2;
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const across = (x + 0.5 - half) / half;
      const top = (y + 0.5 - cut / 2) / (cut / 2);
      const onTop = across * across + top * top;
      if (y < cut / 2 && onTop > 1.08) {
        continue;
      }
      const side = x === 0 || x === wide - 1;
      const corner = side && (y === tall - 1 || y < cut / 2 - 0.5);
      if (corner) {
        continue;
      }
      const ink =
        onTop <= 1.08
          ? onTop > 0.62
            ? side || y === 0
              ? OUTLINE
              : CUT[0]
            : on(CUT, 1.3 - across * 0.5 - top * 0.5, left + x, y)
          : side || y === tall - 1
            ? OUTLINE
            : on(BARK, 2.6 - (across + 1) * 1.15 + (y === Math.round(tall * 0.62) ? -0.8 : 0), left + x, y);
      put(left + x, foot - tall + y, dimmed(ink, light));
    }
  }
}

/** The wood behind the pen: the rounds of its trees, a row over a row. */
function paintWood({ width, backFence }: DayCareYard, put: Put): void {
  const foot = backFence - 8;
  // As many rows of them as it takes to fill the sky, each darker than the one before it.
  for (let row = Math.ceil(foot / 12); row >= 0; row -= 1) {
    const [radius, lift, light] = [Math.min(16, 13 + row), row * 12, Math.max(-1.7, row * -0.75)];
    const apart = radius * 1.7;
    const count = Math.ceil(width / apart) + 1;
    for (let at = -1; at <= count; at += 1) {
      const middle = Math.round(at * apart + (row % 2) * (apart / 2) + (scatter(at + 9, row) - 0.5) * 3);
      const base = foot - lift + Math.round((scatter(at + 4, row + 7) - 0.5) * 3);
      for (let y = -radius * 2; y <= 2; y += 1) {
        for (let x = -radius; x <= radius; x += 1) {
          const [across, down] = [(x + 0.5) / radius, (y + radius) / radius];
          const out = across * across + down * down;
          if (out > 1 || base + y < 0) {
            continue;
          }
          // Light on its left shoulder, and leaves cut into the edge of it.
          const leaf = scatter((middle + x) >> 1, (base + y) >> 1) - 0.5;
          const level = 3.1 + light - across * 0.9 - down * 1.5 + leaf * 1.1;
          put(middle + x, base + y, out > 0.86 ? LEAF[0] : on(LEAF, level, middle + x, base + y));
        }
      }
    }
  }
}

/** The ground, the wood and the fence behind, and what the fence in front throws on the grass. */
export function paintDayCareYard(into: Uint8ClampedArray, yard: DayCareYard): void {
  const { width, height, backFence, nearFence } = yard;
  const put = putInto(into, { width, height });
  paintLawn(yard, put);
  paintWood(yard, put);
  // The pen's own grass is in the shade of the wood at the back of it.
  for (let y = backFence - 8; y < backFence + 18; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (dithered(0.75 - (y - backFence) / 26, x, y)) {
        const at = (y * width + x) * 4;
        into[at] *= 0.72;
        into[at + 1] *= 0.76;
        into[at + 2] *= 0.86;
      }
    }
  }
  const [wide, tall, apart] = [7, 15, 8];
  for (let x = Math.round((width % apart) / 2) - apart; x < width + apart; x += apart) {
    paintStake(put, x, backFence, wide, tall, 0.78);
  }
  // What the fence in front throws on the grass this side of it.
  for (let y = nearFence.y + STAKE.tall - 1; y < nearFence.y + STAKE.tall + 5; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (dithered(0.7 - (y - nearFence.y - STAKE.tall) * 0.12, x, y)) {
        const at = (y * width + x) * 4;
        into[at] *= 0.6;
        into[at + 1] *= 0.64;
        into[at + 2] *= 0.7;
      }
    }
  }
}

/** The fence on this side, in a picture of its own as wide as the yard: whoever is in the pen is behind it. */
export function paintNearFence(put: Put, { width }: DayCareYard): void {
  const { wide, tall, apart } = STAKE;
  for (let x = Math.round((width % apart) / 2) - apart; x < width + apart; x += apart) {
    paintStake(put, x, tall + Math.round((scatter(x, 3) - 0.5) * 2), wide, tall, 1);
  }
}

