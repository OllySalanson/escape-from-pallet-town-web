import type { FigurePixels } from './fineFigure';

/**
 * BROCK with his hammer, for his workshop seen from close to: over his shoulder,
 * raised, and coming down on the machine to his left. His picture in the harbour
 * has him turned four ways and never moving, so it is the hammer that swings:
 * drawn about his fist at three angles and laid behind him or under his fingers.
 *
 * The three stand side by side in one picture, `POSE_WIDE` each, for the
 * stylesheet to step along. Whole pixels and none in between. Phaser-free.
 */

type Rgb = readonly [number, number, number];

/** One pose is this wide, with BROCK in the middle of it. */
export const POSE_WIDE = 96;
export const POSES = 3;
/** From the middle of BROCK to where his hammer lands. */
export const REACH = 25;

const LINE: Rgb = [32, 36, 44];
const [WOOD, WOOD_DARK]: readonly Rgb[] = [[192, 136, 80], [138, 90, 52]];
const [STEEL_LIT, STEEL, STEEL_DARK]: readonly Rgb[] = [[224, 232, 240], [160, 176, 192], [100, 116, 140]];
const SPARK: Rgb = [248, 232, 152];
/** Where his fist is on the picture he is drawn from (`fineFigure`), turned to the left. */
const FIST = { x: 23, y: 70 };
const FINGERS = { left: 19, right: 31, top: 65, foot: 74 };

interface Swing {
  /** Where the hammer points: 0 is away to his left, 90 straight up, over 90 back over his shoulder. */
  readonly degrees: number;
  /** How far his fist is from the head of it. */
  readonly long: number;
  /** How far he goes with it. */
  readonly lean: number;
}
const OVER_HIS_SHOULDER: Swing = { degrees: 135, long: 17, lean: 0 };
const RAISED: Swing = { degrees: 48, long: 24, lean: 0 };
const DOWN: Swing = { degrees: 0, long: 22, lean: -1 };
/** What flies off where it lands, about the middle of the hammer's face. */
const SPARKS: readonly (readonly [number, number])[] = [[-3, -9], [-4, -10], [-6, -4], [-7, -5], [-7, 3], [-8, 4], [-3, 9], [-4, 10], [-9, -1]];

/** The hammer's ink at a point `along` its handle from his fist and `across` it, or nothing there. */
function hammerInk(along: number, across: number, long: number): Rgb | null {
  if (along >= long - 4 && along <= long + 4 && Math.abs(across) <= 8) {
    return Math.abs(across) > 6.4 ? STEEL_DARK : along > long + 1.4 ? STEEL_LIT : along > long - 2 ? STEEL : STEEL_DARK;
  }
  if (along >= -5 && along < long - 4 && Math.abs(across) <= 1.5) {
    return across < 0 ? WOOD : WOOD_DARK;
  }
  return null;
}

/** His one picture, turned to the left, as three with the hammer in his hand. */
export function withHisHammer(figure: FigurePixels): FigurePixels {
  const { width, height } = figure;
  const strip = { width: POSE_WIDE * POSES, height, data: new Uint8ClampedArray(POSE_WIDE * POSES * height * 4) };
  const beside = (POSE_WIDE - width) / 2;
  [OVER_HIS_SHOULDER, RAISED, DOWN].forEach(({ degrees, long, lean }, pose) => {
    const put = (x: number, y: number, ink: ArrayLike<number>): void => {
      if (x >= 0 && x < POSE_WIDE && y >= 0 && y < height) {
        strip.data.set([ink[0], ink[1], ink[2], 255], (y * strip.width + pose * POSE_WIDE + x) * 4);
      }
    };
    const [left, fistX, fistY] = [beside + lean, beside + lean + FIST.x, FIST.y];
    const turn = (degrees * Math.PI) / 180;
    const [alongX, alongY] = [-Math.cos(turn), -Math.sin(turn)];
    const at = (x: number, y: number): Rgb | null => {
      const [dx, dy] = [x + 0.5 - fistX, y + 0.5 - fistY];
      return hammerInk(dx * alongX + dy * alongY, -dx * alongY + dy * alongX, long);
    };
    const hammer = (): void => {
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < POSE_WIDE; x += 1) {
          const ink = at(x, y) ?? (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1) ? LINE : null);
          if (ink) {
            put(x, y, ink);
          }
        }
      }
    };
    const him = (wanted: (x: number, y: number, ink: Uint8ClampedArray) => boolean): void => {
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const ink = figure.data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4);
          if (ink[3] >= 128 && wanted(x, y, ink)) {
            put(left + x, y, ink);
          }
        }
      }
    };
    if (degrees > 90) {
      hammer();
      him(() => true);
      return;
    }
    him(() => true);
    hammer();
    // His fingers are round the handle, not behind it.
    him((x, y, ink) => x >= FINGERS.left && x < FINGERS.right && y >= FINGERS.top && y < FINGERS.foot && ink[0] > 200 && ink[1] > 120);
    if (degrees === 0) {
      SPARKS.forEach(([dx, dy]) => put(Math.round(fistX - long - 4) + dx, fistY + dy, SPARK));
    }
  });
  return strip;
}
