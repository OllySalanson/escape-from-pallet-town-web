import { ink } from '../homeward/homewardInks';
import type { Inked } from './inks';
import type { LandPainter, Screen, Spot } from './landPaint';

/**
 * What a lost raid left where they fell (`run/lostHaul.ts`), seen from the air: the
 * very bag the losing card lays in the grass there, and the one that hangs over the
 * place in the next look into the pit (`base/overTheShoulderView.ts`), as big as it
 * is there however far off it lies, and shining. The rise leaves it behind
 * (`theRise.ts`) and the next dive comes down past it (`theDive.ts`).
 */

const GOLD = ink(248, 208, 72);
const PALE = ink(255, 240, 176);
/** Round its points, or by day they are lost among the roofs. */
const RIM = ink(120, 68, 16);
/** How far round it its light reaches. */
const REACH = 34;
/** How long the points of its light are, from its middle, and how much longer as it beats. */
const POINTS = 15;
const BEATS = 4;
/** How near the edge of the screen it is held when where it lies is off it. */
const HELD_IN = 16;

/** Where on the screen it is, or the edge of it that is the way to go: the last thing seen of it is which way it lies. */
export function heldIn({ x, y }: Spot, { width, height }: Screen): Spot {
  const [middleX, middleY] = [width / 2, height / 2];
  const over = Math.max(1, Math.abs(x - middleX) / (middleX - HELD_IN), Math.abs(y - middleY) / (middleY - HELD_IN));
  return { x: middleX + (x - middleX) / over, y: middleY + (y - middleY) / over };
}

/** The bag with its foot here, and this much of its light round it, 0 to 1. */
export function paintBag(painter: LandPainter, bag: Inked, foot: Spot, ms: number, shining: number): void {
  const x = Math.round(foot.x);
  const y = Math.round(foot.y);
  const middle = y - Math.round((bag.height + painter.under(bag)) / 2);
  if (shining > 0.05) {
    const beat = 0.5 + 0.5 * Math.sin(ms / 130);
    painter.glow(x, middle, REACH * (0.5 + 0.5 * shining) * (0.86 + 0.14 * beat), GOLD, 0.95 * shining);
    const long = Math.round((POINTS + BEATS * beat) * shining);
    for (let down = -long - 1; down <= long + 1; down += 1) {
      for (let across = -long - 1; across <= long + 1; across += 1) {
        if (inStar(across, down, long)) {
          painter.dot(x + across, middle + down, 1, Math.max(Math.abs(across), Math.abs(down)) < long * 0.72 ? PALE : GOLD);
        } else if (inStar(across - 1, down, long) || inStar(across + 1, down, long) || inStar(across, down - 1, long) || inStar(across, down + 1, long)) {
          painter.dot(x + across, middle + down, 1, RIM);
        }
      }
    }
  }
  painter.put(bag, x, y, 1);
}

/** Whether this pixel is of a star of four points this long: thick in the middle, one pixel at its tips. */
function inStar(across: number, down: number, long: number): boolean {
  const [near, far] = [Math.abs(across), Math.abs(down)].sort((a, b) => a - b);
  return far <= long && near <= Math.floor(2.4 * (1 - far / long) ** 1.5 + 0.4);
}
