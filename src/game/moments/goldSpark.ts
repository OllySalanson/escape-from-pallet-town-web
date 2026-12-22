import { ink } from '../homeward/homewardInks';
import type { LandPainter, Screen, Spot } from './landPaint';

/**
 * What a lost raid left where they fell (`run/lostHaul.ts`), seen from the air: a
 * gold spark, as big however far off it is. The rise leaves it behind
 * (`theRise.ts`), and the very next dive comes down past it (`theDive.ts`).
 */

const GOLD = ink(248, 208, 72);
const PALE = ink(255, 240, 176);
const HOT = ink(255, 255, 248);
/** Round its points, or by day it is lost among the roofs. */
const RIM = ink(120, 68, 16);
/** How far round it its light reaches. */
const REACH = 34;
/** How long its points are, and how much longer as it beats. */
const POINTS = 9;
const BEATS = 4;
/** How near the edge of the screen it is held when where it lies is off it. */
const HELD_IN = 12;

/** Where on the screen it is, or the edge of it that is the way to go: the last thing seen of it is which way it lies. */
export function sparkAt({ x, y }: Spot, { width, height }: Screen): Spot {
  const [middleX, middleY] = [width / 2, height / 2];
  const over = Math.max(1, Math.abs(x - middleX) / (middleX - HELD_IN), Math.abs(y - middleY) / (middleY - HELD_IN));
  return { x: middleX + (x - middleX) / over, y: middleY + (y - middleY) / over };
}

/** The spark, this strong, 0 to 1. */
export function paintSpark(painter: LandPainter, at: Spot, ms: number, strength: number): void {
  if (strength <= 0.05) {
    return;
  }
  const x = Math.round(at.x);
  const y = Math.round(at.y);
  const beat = 0.5 + 0.5 * Math.sin(ms / 130);
  painter.glow(x, y, REACH * (0.5 + 0.5 * strength) * (0.86 + 0.14 * beat), GOLD, 0.95 * strength);
  const long = Math.round((POINTS + BEATS * beat) * strength);
  for (let down = -long - 1; down <= long + 1; down += 1) {
    for (let across = -long - 1; across <= long + 1; across += 1) {
      if (inStar(across, down, long)) {
        const out = Math.max(Math.abs(across), Math.abs(down)) / long;
        painter.dot(x + across, y + down, 1, out < 0.34 ? HOT : out < 0.64 ? PALE : GOLD);
      } else if (inStar(across - 1, down, long) || inStar(across + 1, down, long) || inStar(across, down - 1, long) || inStar(across, down + 1, long)) {
        painter.dot(x + across, y + down, 1, RIM);
      }
    }
  }
}

/** Whether this pixel is of a star of four points this long: thick in the middle, one pixel at its tips. */
function inStar(across: number, down: number, long: number): boolean {
  const [near, far] = [Math.abs(across), Math.abs(down)].sort((a, b) => a - b);
  return far <= long && near <= Math.floor(2.4 * (1 - far / long) ** 1.5 + 0.4);
}
