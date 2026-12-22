import { HIDDEN_FROM } from '../base/billCounterArt';
import type { FigurePixels } from './fineFigure';

/**
 * BILL behind his counter, seen from close to: with both hands up under the
 * thing he is showing you, and with his arms out holding it over your bag. His
 * picture in the harbour never lifts them, so they are drawn here in his own
 * colours over the rest of him.
 *
 * The two stand side by side in one picture, for the stylesheet to choose
 * between. Whole pixels and none in between. Phaser-free.
 */

type Rgb = readonly [number, number, number];
interface Point {
  readonly x: number;
  readonly y: number;
}

/** How many ways he stands, and how far down his picture goes: his hands reach over the counter that hides the rest of him. */
export const BILL_POSES = 2;
export const BILL_TALL = 80;

const LINE: Rgb = [0, 0, 0];
const SLEEVE = { lit: [184, 156, 255], cloth: [164, 139, 238], shade: [119, 92, 212] } as const;
const SKIN = { lit: [255, 213, 180], cloth: [222, 148, 115], shade: [191, 127, 99] } as const;
/** Where his arms hang on the picture he is drawn from (`fineFigure`), this far in from either side and from this row down. */
const ARM = { wide: 12, from: 54 };

/** One arm, the left of the two as they are seen: the other is the same turned over. */
interface Arm {
  readonly shoulder: Point;
  readonly elbow: Point;
  readonly hand: Point;
}
const UP: Arm = { shoulder: { x: 9, y: 59 }, elbow: { x: 3, y: 46 }, hand: { x: 10, y: 23 } };
const OUT: Arm = { shoulder: { x: 9, y: 58 }, elbow: { x: 5, y: 66 }, hand: { x: 11, y: 74 } };

/** How far a point is from a stretch of arm, and which side of it: under 0 is towards the lamp over him. */
function fromStretch(at: Point, a: Point, b: Point): { readonly far: number; readonly side: number } {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const along = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.y - a.y) * dy) / (dx * dx + dy * dy)));
  const [ox, oy] = [at.x - a.x - along * dx, at.y - a.y - along * dy];
  return { far: Math.hypot(ox, oy), side: ox };
}

function armInk(at: Point, { shoulder, elbow, hand }: Arm): Rgb | null {
  const upper = fromStretch(at, shoulder, elbow);
  const fore = fromStretch(at, elbow, hand);
  const palm = Math.hypot(at.x - hand.x, at.y - hand.y);
  const shaded = ({ lit, cloth, shade }: typeof SLEEVE | typeof SKIN, side: number): Rgb => (side < -1.2 ? lit : side > 1.2 ? shade : cloth);
  if (palm < 3.6) {
    return shaded(SKIN, at.x - hand.x);
  }
  if (upper.far < 3.6) {
    return shaded(SLEEVE, upper.side);
  }
  if (fore.far < 2.6) {
    return shaded(SKIN, fore.side);
  }
  return Math.min(palm, upper.far, fore.far + 1) < 4.6 ? LINE : null;
}

/** His one picture, facing out, as two with his arms up and with them out. */
export function behindHisCounter(figure: FigurePixels): FigurePixels {
  const { width } = figure;
  const strip = { width: width * BILL_POSES, height: BILL_TALL, data: new Uint8ClampedArray(width * BILL_POSES * BILL_TALL * 4) };
  [UP, OUT].forEach((arm, pose) => {
    for (let y = 0; y < BILL_TALL; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const fromSide = Math.min(x, width - 1 - x);
        const raised = armInk({ x: x < width / 2 ? x + 0.5 : width - x - 0.5, y: y + 0.5 }, arm);
        const from = (y * width + x) * 4;
        const his = y < HIDDEN_FROM && figure.data[from + 3] >= 128 && !(y >= ARM.from && fromSide < ARM.wide);
        const ink = raised ?? (his ? figure.data.subarray(from, from + 3) : null);
        if (ink) {
          strip.data.set([ink[0], ink[1], ink[2], 255], (y * strip.width + pose * width + x) * 4);
        }
      }
    }
  });
  return strip;
}
