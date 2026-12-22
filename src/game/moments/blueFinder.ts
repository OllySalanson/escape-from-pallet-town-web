import { ink } from '../homeward/homewardInks';
import type { Screen } from './landPaint';
import { EDGE_WAYS, shareTowards, wayFrom, type EdgePart } from './screenEdge';

/**
 * The finder of a POKéDEX round the edge of the screen, with its red light in it: BLUE's,
 * over the raid before you have seen him (`ui/HunterEdge.ts`). It is on the side he is
 * looking at you from, and closes a step with every note he whistles. Phaser-free.
 */

const [WHITE, SHADE, RED] = [ink(255, 255, 255), ink(96, 8, 24), ink(232, 40, 48)];
/** How far in from the edge of the screen its corners stand, and how long and how thick their arms are. */
const [IN, ARM, THICK] = [8, 40, 4];
/** How far in its light comes, of a screen's shorter side, and how far apart the lines of it are. */
const REACH = 0.085;
const LINES = 3;
/** How much of its light there is from the inside of it out. */
const LIGHT = [0, 72, 120, 176];

export function finderAlone(inks: Uint32Array, { width, height }: Screen, ...parts: readonly EdgePart[]): void {
  inks.fill(0);
  const share = Array.from({ length: EDGE_WAYS }, (_, way) => Math.min(1, Math.max(...parts.map((part) => shareTowards(way, part)))));
  const at = (x: number, y: number): number => share[wayFrom(x - width / 2, y - height / 2)];
  const reach = Math.ceil(Math.min(width, height) * REACH);
  const colour = RED & 0xffffff;
  const light = (x: number, y: number, off: number, there: number): void => {
    const deep = LIGHT[Math.min(LIGHT.length - 1, Math.max(0, Math.ceil((there - off / reach) * (LIGHT.length - 1))))];
    if (deep > 0 && y % LINES !== 0) {
      inks[y * width + x] = (colour | (deep << 24)) >>> 0;
    }
  };
  // Down each side of it, and along the top and the foot between them.
  for (let y = 0; y < height; y += 1) {
    const [left, right] = [at(0, y), at(width - 1, y)];
    for (let off = 0; off < reach; off += 1) {
      light(off, y, off, left);
      light(width - 1 - off, y, off, right);
    }
  }
  // Whole or not at all along those, so it never trails away in odd ends of lines.
  const whole = (there: number): number => (there > 0.6 ? there : 0);
  for (let x = reach; x < width - reach; x += 1) {
    const [top, foot] = [whole(at(x, 0)), whole(at(x, height - 1))];
    for (let off = 0; off < reach; off += 1) {
      light(x, off, off, top);
      light(x, height - 1 - off, off, foot);
    }
  }
  const bar = (left: number, top: number, wide: number, tall: number, painted: number): void => {
    for (let row = Math.max(0, top); row < Math.min(height, top + tall); row += 1) {
      inks.fill(painted, row * width + Math.max(0, left), row * width + Math.min(width, left + wide));
    }
  };
  // Its corners, on the way in from off the screen, and a mark half way down each side between them.
  const both = (paint: (by: number, painted: number) => void): void => {
    paint(1, SHADE);
    paint(0, WHITE);
  };
  for (const right of [false, true]) {
    for (const low of [false, true]) {
      const there = at(right ? width - 1 : 0, low ? height - 1 : 0);
      if (there > 0.3) {
        const inward = Math.round(IN * there);
        both((by, painted) => {
          bar((right ? width - inward - ARM : inward) + by, (low ? height - inward - THICK : inward) + by, ARM, THICK, painted);
          bar((right ? width - inward - THICK : inward) + by, (low ? height - inward - ARM : inward) + by, THICK, ARM, painted);
        });
      }
    }
    const there = at(right ? width - 1 : 0, height / 2);
    if (there > 0.3) {
      const long = Math.round(ARM * 0.45 * there);
      both((by, painted) => bar((right ? width - IN - long : IN) + by, Math.round(height / 2) - 1 + by, long, THICK, painted));
    }
  }
}
