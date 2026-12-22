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
/** How far round it its light reaches. */
const REACH = 26;
/** How near the edge of the screen it is held when where it lies is off it. */
const HELD_IN = 9;

/** Where on the screen it is, or the edge of it that is the way to go: the last thing seen of it is which way it lies. */
export function sparkAt({ x, y }: Spot, { width, height }: Screen): Spot {
  const [middleX, middleY] = [width / 2, height / 2];
  const over = Math.max(1, Math.abs(x - middleX) / (middleX - HELD_IN), Math.abs(y - middleY) / (middleY - HELD_IN));
  return { x: middleX + (x - middleX) / over, y: middleY + (y - middleY) / over };
}

/** The spark, this strong, 0 to 1. */
export function paintSpark(painter: LandPainter, at: Spot, ms: number, strength: number): void {
  if (strength <= 0) {
    return;
  }
  const x = Math.round(at.x);
  const y = Math.round(at.y);
  const beat = 0.5 + 0.5 * Math.sin(ms / 130);
  painter.glow(x, y, REACH * (0.5 + 0.5 * strength) * (0.86 + 0.14 * beat), GOLD, 0.95 * strength);
  const long = Math.round((4 + 4 * beat) * strength);
  for (let k = long; k > 0; k -= 1) {
    const colour = k > long * 0.6 ? GOLD : PALE;
    for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]]) {
      painter.dot(x + dx, y + dy, 1, colour);
    }
    if (k <= long / 3) {
      for (const [dx, dy] of [[k, k], [-k, k], [k, -k], [-k, -k]]) {
        painter.dot(x + dx, y + dy, 1, PALE);
      }
    }
  }
  painter.dot(x - 1, y - 1, 3, HOT);
}
