import { ink, unit } from '../homeward/homewardInks';
import type { Screen, Spot } from './landPaint';
import { EDGE_WAYS, shareTowards, wayFrom, type EdgeOver, type EdgePart } from './screenEdge';

/**
 * The finder of BLUE's POKéDEX, over the raid (`ui/HunterEdge.ts`). Before you have seen
 * him it comes in from the side he is on, a hop with every note he whistles, and hunts
 * about half way to you. As he sees you it closes on you from all round, as it does in
 * the first look (`blueScan.ts`), and has you. Its red light comes in over the edge of
 * the screen with it, and not where he is. Phaser-free.
 */

const [WHITE, DEEP, RED, BRIGHT] = [ink(255, 255, 255), ink(152, 8, 24), ink(232, 40, 48), ink(255, 72, 64)];
/** How far in its light comes, of a screen's shorter side, and how far apart the lines of it are. */
const REACH = 0.085;
const LINES = 3;
/** How much of its light there is from the inside of it out. */
const LIGHT = [0, 72, 120, 176];
/** How much of a side has to be his for its light to be along it. */
const HIS_SIDE = 0.6;
/** How far round him there is none of it. */
const ROUND_HIM = 17;

/** Half of what it is round as it looks for you, and as it has you: not a speck of it is ever over you. */
const [LOOKING, HAS_YOU] = [{ wide: 21, tall: 21 }, { wide: 14, tall: 17 }];
/** How much of the way to you it comes before he has seen you. */
const NEARER = 0.52;
/** With this much of it there it has only just got you, and is red; or it is looking that far to one side. */
export const FINDER_BLINKS = 11 / 12;
const TO_ONE_SIDE = 13;

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly wide: number;
  readonly tall: number;
}

/** Four corners round something on the screen, half as wide and as tall as that, each arm of them this long. */
export function corners(inks: Uint32Array, { width, height }: Screen, { x, y, wide, tall }: Box, arm: number, colour: number): void {
  const bar = (left: number, top: number, across: number, down: number, painted: number): void => {
    for (let row = Math.max(0, top); row < Math.min(height, top + down); row += 1) {
      inks.fill(painted, row * width + Math.max(0, left), Math.max(row * width + Math.max(0, left), row * width + Math.min(width, left + across)));
    }
  };
  for (const [sideX, sideY] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [cornerX, cornerY] = [Math.round(x + sideX * wide), Math.round(y + sideY * tall)];
    for (const [by, painted] of [[1, DEEP], [0, colour]]) {
      bar(sideX < 0 ? cornerX + by : cornerX - arm + by, cornerY - (sideY > 0 ? 3 : 0) + by, arm, 3, painted);
      bar(cornerX - (sideX > 0 ? 3 : 0) + by, sideY < 0 ? cornerY + by : cornerY - arm + by, 3, arm, painted);
    }
  }
}

/** Where a line from you, this way, leaves the screen. */
function leavesAt({ x, y }: Spot, way: number, { width, height }: Screen): Spot {
  const [alongX, alongY] = [Math.cos((way / EDGE_WAYS) * Math.PI * 2), Math.sin((way / EDGE_WAYS) * Math.PI * 2)];
  const far = Math.min(Math.abs(alongX) < 1e-6 ? Infinity : ((alongX > 0 ? width : 0) - x) / alongX, Math.abs(alongY) < 1e-6 ? Infinity : ((alongY > 0 ? height : 0) - y) / alongY);
  return { x: x + alongX * far, y: y + alongY * far };
}

/** What it is round with this much of it there: on its way to you from over there, or closing on you from all round. */
export function finderBox({ grown, towards }: EdgePart, you: Spot, screen: Screen): Box {
  if (towards !== null) {
    const from = leavesAt(you, towards, screen);
    const turn = (towards / EDGE_WAYS) * Math.PI * 2;
    const aside = grown === FINDER_BLINKS ? TO_ONE_SIDE : 0;
    return { x: from.x + (you.x - from.x) * NEARER * grown - Math.sin(turn) * aside, y: from.y + (you.y - from.y) * NEARER * grown + Math.cos(turn) * aside, ...LOOKING };
  }
  const closes = grown >= FINDER_BLINKS ? 1 : grown;
  const [halfX, halfY] = [screen.width / 2, screen.height / 2];
  return {
    x: halfX + (you.x - halfX) * closes, y: halfY + (you.y - halfY) * closes,
    wide: halfX - 8 + (HAS_YOU.wide - halfX + 8) * closes, tall: halfY - 8 + (HAS_YOU.tall - halfY + 8) * closes,
  };
}

export function finderAlone(inks: Uint32Array, screen: Screen, { walksOn, you }: Pick<EdgeOver, 'walksOn' | 'you'>, ...parts: readonly EdgePart[]): void {
  const { width, height } = screen;
  inks.fill(0);
  const share = Array.from({ length: EDGE_WAYS }, (_, way) => unit(Math.max(...parts.map((part) => shareTowards(way, part)))));
  const at = (x: number, y: number): number => share[wayFrom(x - width / 2, y - height / 2)];
  const reach = Math.ceil(Math.min(width, height) * REACH);
  const colour = RED & 0xffffff;
  const light = (x: number, y: number, off: number, there: number): void => {
    const deep = LIGHT[Math.min(LIGHT.length - 1, Math.max(0, Math.ceil((there - off / reach) * (LIGHT.length - 1))))];
    if (deep > 0 && y % LINES !== 0 && !(walksOn && Math.hypot(x - walksOn.x, y - walksOn.y) < ROUND_HIM)) {
      inks[y * width + x] = (colour | (deep << 24)) >>> 0;
    }
  };
  // Along the whole of each side he is on, and none of the others, so it never trails away in odd ends of lines.
  for (const [x, far] of [[0, 1], [width - 1, -1]]) {
    for (let y = 0; at(x, height / 2) > HIS_SIDE && y < height; y += 1) {
      for (let off = 0, there = at(x, y); off < reach; off += 1) {
        light(x + off * far, y, off, there);
      }
    }
  }
  for (const [y, far] of [[0, 1], [height - 1, -1]]) {
    for (let x = 0; at(width / 2, y) > HIS_SIDE && x < width; x += 1) {
      for (let off = 0, there = at(x, y); off < reach; off += 1) {
        light(x, y + off * far, off, there);
      }
    }
  }
  const [{ grown, towards }] = parts;
  if (grown > 0) {
    corners(inks, screen, finderBox(parts[0], you, screen), towards === null ? Math.round(9 + (1 - Math.min(1, grown / FINDER_BLINKS)) * 20) : 11, towards === null && grown === FINDER_BLINKS ? BRIGHT : WHITE);
  }
}
