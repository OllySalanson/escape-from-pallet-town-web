/**
 * Oak's wireless, as pixels: the wooden set that comes up when the player
 * calls Professor Oak on a raid (`ui/OakWireless.ts`).
 *
 * It is painted a pixel at a time at the game's own size, in the conventions
 * the arena hall is painted in (`scripts/draw-arena-hall.mts`): one ramp for
 * the wood and one for the brass, a hard one-pixel outline on anything that
 * stands up, the light from the top left, nothing at a half pixel. Everything
 * here is Phaser-free. What never moves - the case, the strap, the dial's
 * brass and face, the window, the aerial or Brock's mast - is `paintWirelessStill`,
 * drawn once onto `public/assets/oak-wireless.png` by
 * `scripts/draw-oak-wireless.mts` (`oakWirelessArt.test.ts` fails a sheet that
 * is not what this paints). What moves - the pins, the needle, the keys, the
 * knob - is `paintWirelessMoving`, painted by the scene each frame.
 *
 * The look was settled over three rounds of critics who saw only pictures
 * (`docs/screens/oak-wireless/`): planks rather than noise, one family of pins
 * told apart by shape, a needle of one length, FireRed's own browns.
 */

/** The whole picture: the case, with room above it for the strap and the aerial. */
export const WIRELESS_WIDTH = 304;
export const WIRELESS_HEIGHT = 102;
/** How far down the picture the case's top edge is. */
export const WIRELESS_TOP = 22;
const BODY_HEIGHT = 78;

/** The compass: its middle, the brass's outer edge and the face's. */
export const WIRELESS_DIAL = { x: 44, y: WIRELESS_TOP + 39, r: 38, face: 30 } as const;
/** The paper window Oak's words come up in. */
export const WIRELESS_WINDOW = { x: 90, y: WIRELESS_TOP + 4, width: 208, height: 47 } as const;
/** How far down the window the dotted rule between a thing's name and Oak's line is. */
export const WIRELESS_RULE = 19;
/** How many keys the row holds at once; more things than this and the row scrolls. */
export const WIRELESS_KEYS_SHOWN = 7;
const KEY = { x: 91, y: WIRELESS_TOP + 55, size: 20, gap: 21 } as const;
/** The tuning knob's middle. */
const KNOB = { x: 287, y: WIRELESS_TOP + 64, r: 9 } as const;
const NEEDLE_LENGTH = 25;

/** A pin's kind, told by its shape as well as its colour: prize, way home, hunter, favour, gym. */
export type WirelessTone = 'gold' | 'green' | 'red' | 'blue' | 'orange';

/** Paints a run of pixels: one, or a rectangle `width` by `height`. */
export type WirelessPaint = (x: number, y: number, colour: number, width?: number, height?: number) => void;

const OUTLINE = 0x3c2a20;
const PIN_OUTLINE = 0x382818;
const WOOD = { dark: 0x5c3e2e, shade: 0x8a5e40, mid: 0xb48252, light: 0xcea26e, high: 0xecc894 } as const;
/** Flat bands, dark to light, as FireRed shades metal. */
const BRASS = [0x6a4c14, 0xa87818, 0xe0b030, 0xe0b030, 0xf8e078] as const;
const FACE = { base: 0xf6ecc6, shade: 0xdccf9c, soft: 0xe9deb2, tick: 0x8f8458 } as const;
const PAPER = 0xfff8dc;
const PAPER_SHADE = 0xcfc391;

/** Each pin's fill, its one highlight and its shade. */
export const WIRELESS_TONES: Readonly<Record<WirelessTone, { readonly fill: number; readonly light: number; readonly dark: number }>> = {
  gold: { fill: 0xffd020, light: 0xfffbd0, dark: 0xc89000 },
  green: { fill: 0x34b060, light: 0xc8f4d0, dark: 0x1d7a3c },
  red: { fill: 0xe83a28, light: 0xffc0b0, dark: 0xa01818 },
  blue: { fill: 0x4a90e0, light: 0xd0e8ff, dark: 0x2a5ea8 },
  orange: { fill: 0xf08a24, light: 0xffe0b0, dark: 0xb85c10 },
};
const NO_TONE = { fill: 0xb8b8c0, light: 0xffffff, dark: 0x80808c } as const;

/** How wide and tall a pin is. */
export const WIRELESS_PIN_SIZE = 9;

/**
 * One family of pins: the same outline (`o`), one highlight at the top left
 * (`W`), a shade at the bottom right (`D`), told apart by shape. A diamond is
 * the prize, a house the way home, a warning sign a hunter, a gift a favour,
 * a star the gym.
 */
const PIN_SHAPES: Readonly<Record<WirelessTone, readonly string[]>> = {
  gold: ['....o....', '...oYo...', '..oWYYo..', '.oYYYYYo.', 'oYYYYYYDo', '.oYYYYDo.', '..oYYDo..', '...oDo...', '....o....'],
  green: ['....o....', '...oYo...', '..oWYYo..', '.oYYYYYo.', 'oYYYYYYYo', 'ooYYYYYoo', '.oYYoYDo.', '.oYYoYDo.', '.ooooooo.'],
  red: ['....o....', '...oYo...', '...oWo...', '..oYoYo..', '..oYoYo..', '.oYYoYYo.', '.oYYYYDo.', 'oYYYoYDDo', 'ooooooooo'],
  blue: ['..oo.oo..', '.oYYoYYo.', 'ooooooooo', 'oWYYoYYYo', 'oYYYoYYYo', 'oYYYoYYDo', 'oYYYoYDDo', 'ooooooooo', '.........'],
  orange: ['....o....', '...oYo...', 'oooWYYooo', 'oYYYYYYDo', '.oYYYYDo.', '..oYYDo..', '.oYYoYDo.', 'oYDo.oDDo', 'ooo...ooo'],
};

const LETTERS: Readonly<Record<'N' | 'E' | 'S' | 'W', readonly string[]>> = {
  N: ['X...X', 'XX..X', 'X.X.X', 'X..XX', 'X...X'],
  E: ['XXXX.', 'X....', 'XXX..', 'X....', 'XXXX.'],
  S: ['.XXXX', 'X....', '.XXX.', '....X', 'XXXX.'],
  W: ['X...X', 'X...X', 'X.X.X', 'XX.XX', 'X...X'],
};

/** The unit vector a bearing points along, north up and counting clockwise. */
const along = (degrees: number): readonly [number, number] => [Math.sin((degrees * Math.PI) / 180), -Math.cos((degrees * Math.PI) / 180)];

/** Every paint lands on a whole pixel, wherever the sum that placed it fell. */
const snapped = (paint: WirelessPaint): WirelessPaint => (x, y, colour, width = 1, height = 1) => paint(Math.round(x), Math.round(y), colour, width, height);

/** Fills a convex shape pixel centre by pixel centre, so its edge is hard. */
function fillShape(paint: WirelessPaint, points: readonly (readonly [number, number])[], colour: number): void {
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y += 1) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x += 1) {
      let side = 0;
      let inside = true;
      for (let index = 0; index < points.length; index += 1) {
        const [ax, ay] = points[index];
        const [bx, by] = points[(index + 1) % points.length];
        const cross = (bx - ax) * (y + 0.5 - ay) - (by - ay) * (x + 0.5 - ax);
        if (Math.abs(cross) < 1e-6) {
          continue;
        }
        if (side === 0) {
          side = Math.sign(cross);
        } else if (Math.sign(cross) !== side) {
          inside = false;
          break;
        }
      }
      if (inside) {
        paint(x, y, colour);
      }
    }
  }
}

/** Whether a pixel is part of the case: a box with its corners rounded. */
function inCase(x: number, y: number): boolean {
  const round = 5;
  const right = WIRELESS_WIDTH - 1;
  const top = WIRELESS_TOP;
  const bottom = WIRELESS_TOP + BODY_HEIGHT - 1;
  if (x < 0 || x > right || y < top || y > bottom) {
    return false;
  }
  const cx = x < round ? round : x > right - round ? right - round : x;
  const cy = y < top + round ? top + round : y > bottom - round ? bottom - round : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= round * round + 1;
}

/** Where on the picture the key in a slot of the row stands. */
export function wirelessKeyBox(slot: number): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  return { x: KEY.x + slot * KEY.gap, y: KEY.y, width: KEY.size, height: KEY.size };
}

/**
 * How far out from the dial's middle a pin sits: nearer things nearer the
 * middle, on one smooth scale, so two pins the same way are still told apart
 * and a hunter's creeps in as the hunter does. Unmeasured is the rim.
 */
export function wirelessPinReach(steps: number | undefined): number {
  if (steps === undefined) {
    return 25;
  }
  if (steps <= 25) {
    return 8 + (steps / 25) * 5;
  }
  if (steps <= 90) {
    return 13 + ((steps - 25) / 65) * 6;
  }
  return 19 + Math.min(1, (steps - 90) / 120) * 6;
}

/** The middle of a pin on the picture, for a thing that way and that far. */
export function wirelessPinAt(bearing: number, steps: number | undefined): { readonly x: number; readonly y: number } {
  const [vx, vy] = along(bearing);
  const reach = wirelessPinReach(steps);
  return { x: Math.round(WIRELESS_DIAL.x + vx * reach), y: Math.round(WIRELESS_DIAL.y + vy * reach) };
}

/** Paints one pin with its top-left corner at a pixel; `lit` is the flash as the needle lands on it. */
export function paintWirelessPin(paint: WirelessPaint, tone: WirelessTone, x: number, y: number, lit = false): void {
  const inks = WIRELESS_TONES[tone];
  PIN_SHAPES[tone].forEach((row, dy) =>
    [...row].forEach((mark, dx) => {
      if (mark === '.') {
        return;
      }
      const colour = mark === 'o' ? PIN_OUTLINE : lit ? 0xffffff : mark === 'W' ? inks.light : mark === 'D' ? inks.dark : inks.fill;
      paint(x + dx, y + dy, colour);
    }),
  );
}

/**
 * Everything on the set that never moves. `mast` stands Brock's radio mast on
 * it in place of the plain aerial: the build is on show on the thing it
 * changed (`hub/workshop.ts`).
 */
export function paintWirelessStill(rawPaint: WirelessPaint, mast: boolean): void {
  const paint = snapped(rawPaint);
  const top = WIRELESS_TOP;
  // The case: four planks, each with a light upper edge and a dark seam, and
  // a few long strokes of grain that fall differently on each.
  const strokes: readonly (readonly [number, number, number, 'light' | 'shade'])[] = [
    [6, 30, 3, 'light'], [40, 96, 9, 'shade'], [150, 215, 2, 'light'], [240, 300, 12, 'shade'], [2, 60, 15, 'light'],
    [92, 99, 6, 'shade'], [250, 296, 5, 'light'], [10, 70, 11, 'shade'], [248, 300, 16, 'light'], [3, 12, 8, 'shade'],
  ];
  for (let y = top; y < top + BODY_HEIGHT; y += 1) {
    for (let x = 0; x < WIRELESS_WIDTH; x += 1) {
      if (!inCase(x, y)) {
        continue;
      }
      if (!inCase(x - 1, y) || !inCase(x + 1, y) || !inCase(x, y - 1) || !inCase(x, y + 1)) {
        paint(x, y, OUTLINE);
        continue;
      }
      const row = y - top;
      const plank = Math.floor((row - 1) / 19);
      const inPlank = (row - 1) % 19;
      let tone: keyof typeof WOOD = inPlank === 0 ? 'light' : inPlank === 18 ? 'shade' : 'mid';
      for (const [from, to, at, as] of strokes) {
        if (inPlank === at && x >= from + plank * 17 && x <= to + plank * 17) {
          tone = as;
        }
      }
      if (row <= 1) {
        tone = 'high';
      } else if (row === 2) {
        tone = 'light';
      }
      if (row >= BODY_HEIGHT - 4) {
        tone = row === BODY_HEIGHT - 4 ? 'shade' : 'dark';
      }
      if (!inCase(x - 2, y) && row > 3 && row < BODY_HEIGHT - 4) {
        tone = 'light';
      }
      if (!inCase(x + 2, y) && row > 3) {
        tone = 'shade';
      }
      paint(x, y, WOOD[tone]);
    }
  }
  // Brass caps on the four corners.
  const corners: readonly (readonly [number, number, number, number])[] = [
    [1, top + 1, 1, 1], [WIRELESS_WIDTH - 7, top + 1, -1, 1], [1, top + BODY_HEIGHT - 7, 1, -1], [WIRELESS_WIDTH - 7, top + BODY_HEIGHT - 7, -1, -1],
  ];
  for (const [cornerX, cornerY, flipX, flipY] of corners) {
    for (let j = 0; j < 6; j += 1) {
      for (let i = 0; i < 6; i += 1) {
        const u = flipX > 0 ? i : 5 - i;
        const v = flipY > 0 ? j : 5 - j;
        if (u + v > 6 || !inCase(cornerX + i, cornerY + j) || !inCase(cornerX + i - flipX, cornerY + j) || !inCase(cornerX + i, cornerY + j - flipY)) {
          continue;
        }
        paint(cornerX + i, cornerY + j, u + v === 6 ? OUTLINE : u + v === 0 || (i === 0 && j < 3) ? BRASS[4] : j === 5 || i === 5 ? BRASS[1] : BRASS[3]);
      }
    }
  }
  // Two feet.
  for (const footX of [14, WIRELESS_WIDTH - 30]) {
    paint(footX, top + BODY_HEIGHT, OUTLINE, 16, 2);
    paint(footX + 1, top + BODY_HEIGHT, WOOD.dark, 14, 1);
  }
  // The carrying strap, low enough that whoever stands behind the set keeps their feet.
  for (let x = 122; x <= 232; x += 1) {
    const rise = Math.round(Math.sin(((x - 122) / 110) * Math.PI) * 6);
    const y = top - 2 - rise;
    paint(x, y - 1, OUTLINE);
    paint(x, y, 0x9a6a40);
    paint(x, y + 1, 0x6e4426, 1, 2);
    paint(x, y + 3, 0x3a2014);
    paint(x, y + 4, OUTLINE);
    if (x % 6 === 2) {
      paint(x, y + 1, 0xc9a070);
    }
  }
  for (const buckleX of [118, 229]) {
    paint(buckleX, top - 5, OUTLINE, 8, 7);
    paint(buckleX + 1, top - 4, BRASS[2], 6, 5);
    paint(buckleX + 1, top - 4, BRASS[4], 6, 1);
    paint(buckleX + 1, top, BRASS[1], 6, 1);
    paint(buckleX + 3, top - 2, BRASS[0], 2, 2);
  }
  if (mast) {
    // Brock's mast: a lattice tower, its lamp painted by `paintWirelessMoving`.
    const mastX = 250;
    const tip = 5;
    const legs = (y: number): number => 1 + Math.round(((y - tip) / (top - tip)) * 6);
    for (let y = tip; y < top; y += 1) {
      const half = legs(y);
      paint(mastX - half - 1, y, OUTLINE, 2 * half + 3, 1);
      paint(mastX - half, y, 0xeef2f8, 2 * half + 1, 1);
      paint(mastX - half, y, 0xb8c0d4);
      paint(mastX + half, y, 0x687088);
    }
    for (let y = tip + 2; y < top - 2; y += 5) {
      const upper = legs(y);
      const lower = legs(y + 4);
      for (let k = 0; k <= 4; k += 1) {
        const width = upper + ((lower - upper) * k) / 4;
        paint(mastX - width + (2 * width * k) / 4, y + k, 0x687088);
        paint(mastX + width - (2 * width * k) / 4, y + k, 0x687088);
      }
      paint(mastX - lower, y + 4, 0x505868, 2 * lower + 1, 1);
    }
    paint(mastX - 9, top - 1, OUTLINE, 19, 2);
    paint(mastX - 8, top - 1, 0xb8c0d4, 17, 1);
  } else {
    // The plain aerial, a red bead on its tip.
    paint(251, 5, OUTLINE, 4, top - 5);
    paint(252, 5, 0xe8ecf4, 1, top - 5);
    paint(253, 5, 0x98a0b4, 1, top - 5);
    paint(250, top - 10, OUTLINE, 6, 10);
    paint(251, top - 9, 0xe8ecf4, 2, 9);
    paint(253, top - 9, 0x98a0b4, 2, 9);
    paint(251, top - 5, 0x687088, 4, 1);
    paint(248, top - 3, OUTLINE, 10, 4);
    paint(249, top - 2, BRASS[2], 8, 2);
    paint(249, top - 2, BRASS[4], 8, 1);
    paint(250, 0, OUTLINE, 6, 6);
    paint(251, 1, 0xe83a28, 4, 4);
    paint(251, 1, 0xffc0b0, 2, 2);
    paint(254, 4, 0xa01818);
  }
  // The dial: its shadow on the case, then the brass and the face.
  const { x: cx, y: cy, r, face } = WIRELESS_DIAL;
  const light: readonly [number, number] = [-Math.SQRT1_2, -Math.SQRT1_2];
  for (let dy = -r - 2; dy <= r + 4; dy += 1) {
    for (let dx = -r - 2; dx <= r + 4; dx += 1) {
      if (
        Math.hypot(dx - 2, dy - 3) <= r && Math.hypot(dx, dy) > r &&
        inCase(cx + dx, cy + dy) && inCase(cx + dx + 1, cy + dy + 1) && inCase(cx + dx, cy + dy + 4)
      ) {
        paint(cx + dx, cy + dy, WOOD.shade);
      }
    }
  }
  for (let dy = -r; dy <= r; dy += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      const distance = Math.hypot(dx, dy);
      if (distance > r + 0.3) {
        continue;
      }
      const toLight = (dx / (distance || 1)) * light[0] + (dy / (distance || 1)) * light[1];
      let colour: number;
      if (distance > r - 0.7) {
        colour = OUTLINE;
      } else if (distance > face + 1.2) {
        const across = (distance - (face + 1.2)) / (r - 0.7 - (face + 1.2));
        const lit = across > 0.7 ? toLight : across < 0.24 ? -toLight : 0;
        colour = lit > 0.35 ? BRASS[4] : lit < -0.35 ? BRASS[1] : BRASS[2];
      } else if (distance > face) {
        colour = 0x3a2a10;
      } else {
        colour =
          distance > face - 2.2 && toLight > 0.1 ? FACE.shade
          : distance > face - 3.4 && toLight > 0.5 ? FACE.soft
          : distance > face - 1.4 && toLight < -0.5 ? 0xfffbe8
          : FACE.base;
      }
      paint(cx + dx, cy + dy, colour);
    }
  }
  // N, E, S and W, cut into the brass on a small flat each. N is red.
  const letter = (mark: keyof typeof LETTERS, degrees: number, ink: number): void => {
    const [vx, vy] = along(degrees);
    const left = Math.round(cx + vx * (face + 4.2)) - 2;
    const up = Math.round(cy + vy * (face + 4.2)) - 2;
    paint(left - 1, up - 1, BRASS[3], 7, 7);
    paint(left - 1, up - 1, BRASS[4], 7, 1);
    paint(left - 1, up + 5, BRASS[2], 7, 1);
    LETTERS[mark].forEach((row, i) => [...row].forEach((bit, j) => {
      if (bit === 'X') {
        paint(left + j, up + i, ink);
      }
    }));
  };
  letter('N', 0, 0xc01818);
  letter('E', 90, OUTLINE);
  letter('S', 180, OUTLINE);
  letter('W', 270, OUTLINE);
  // The face: sixteen ticks, a faint rose, a shine on the glass.
  for (let tick = 0; tick < 16; tick += 1) {
    const [vx, vy] = along(tick * 22.5);
    const length = tick % 4 === 0 ? 4 : tick % 2 === 0 ? 2 : 1;
    for (let step = 0; step < length; step += 1) {
      paint(cx + vx * (face - 2 - step), cy + vy * (face - 2 - step), FACE.tick);
    }
  }
  const rosePoint = (degrees: number, length: number, wide: number, lightInk: number, darkInk: number): void => {
    const [vx, vy] = along(degrees);
    const [sx, sy] = along(degrees + 90);
    const middle: readonly [number, number] = [cx + 0.5, cy + 0.5];
    const tip: readonly [number, number] = [cx + 0.5 + vx * length, cy + 0.5 + vy * length];
    fillShape(paint, [middle, [cx + 0.5 + sx * wide + vx * wide, cy + 0.5 + sy * wide + vy * wide], tip], darkInk);
    fillShape(paint, [middle, tip, [cx + 0.5 - sx * wide + vx * wide, cy + 0.5 - sy * wide + vy * wide]], lightInk);
  };
  for (const degrees of [45, 135, 225, 315]) {
    rosePoint(degrees, 7, 2, 0xece2b6, 0xdccf9e);
  }
  for (const degrees of [0, 90, 180, 270]) {
    rosePoint(degrees, 10, 2.5, 0xe6daac, 0xcfc18c);
  }
  for (let angle = 296; angle <= 336; angle += 1.5) {
    const [vx, vy] = along(angle);
    paint(cx + vx * (face - 6), cy + vy * (face - 6), 0xffffff);
    if (angle > 304 && angle < 328) {
      paint(cx + vx * (face - 7), cy + vy * (face - 7), 0xffffff);
    }
  }
  for (let angle = 282; angle <= 290; angle += 1.5) {
    const [vx, vy] = along(angle);
    paint(cx + vx * (face - 6), cy + vy * (face - 6), 0xffffff);
  }
  // The window Oak's words come up in, and the rule under its top line.
  const pane = WIRELESS_WINDOW;
  paint(pane.x, pane.y, OUTLINE, pane.width, pane.height);
  paint(pane.x + 1, pane.y + 1, PAPER, pane.width - 2, pane.height - 2);
  paint(pane.x + 1, pane.y + 1, PAPER_SHADE, pane.width - 2, 1);
  paint(pane.x + 1, pane.y + 1, PAPER_SHADE, 1, pane.height - 2);
  paint(pane.x + 2, pane.y + 2, 0xece2b8, pane.width - 4, 1);
  paint(pane.x, pane.y + pane.height, WOOD.high, pane.width, 1);
  paint(pane.x + pane.width, pane.y + 1, WOOD.high, 1, pane.height);
  for (let x = pane.x + 6; x < pane.x + pane.width - 5; x += 2) {
    paint(x, pane.y + WIRELESS_RULE, PAPER_SHADE);
  }
  // The speaker: holes drilled in the wood.
  for (let gridY = 0; gridY < 5; gridY += 1) {
    for (let gridX = 0; gridX < 5; gridX += 1) {
      if ((gridX === 0 || gridX === 4) && (gridY === 0 || gridY === 4)) {
        continue;
      }
      paint(256 + gridX * 3, top + 58 + gridY * 3, WOOD.dark);
      paint(257 + gridX * 3, top + 59 + gridY * 3, WOOD.high);
    }
  }
}

/** One thing on the set, as far as the picture needs it. */
export interface WirelessMark {
  /** Its pin's kind; absent for a thing with no pin and a plain key (YOU). */
  readonly tone?: WirelessTone;
  /** Which way it is, in degrees clockwise from north; absent for a thing with no place. */
  readonly bearing?: number;
  /** How many walking steps off, when measured. */
  readonly steps?: number;
}

/** What moves on the set, this frame. */
export interface WirelessMoving {
  /** Everything that can be asked about, in the keys' order. */
  readonly marks: readonly WirelessMark[];
  /** Which of them is asked about. */
  readonly selected: number;
  /** Which of them the row's first key is: the row scrolls past `WIRELESS_KEYS_SHOWN`. */
  readonly firstKey: number;
  /** Where the needle is drawn, in degrees; it swings on a spring (`ui/OakWireless.ts`). */
  readonly needle: number;
  /** The line that sweeps the dial as the set comes up, in degrees so far; null once it has been round. */
  readonly sweep: number | null;
  /** How far the knob is turned, in degrees. */
  readonly knob: number;
  /** A count of frames, for the lamp and the rings. */
  readonly frame: number;
  /** A hunter close by is asked about: dark rings pulse out from its pin. */
  readonly hot: boolean;
  /** The needle has just landed: the pin is drawn lit. */
  readonly lit: boolean;
  /** Brock's mast stands on the set: its lamp blinks. */
  readonly mast: boolean;
}

/** The pins, the needle, the keys, the knob and the mast's lamp, over the still picture. */
export function paintWirelessMoving(rawPaint: WirelessPaint, view: WirelessMoving): void {
  const paint = snapped(rawPaint);
  const { x: cx, y: cy, face } = WIRELESS_DIAL;
  const selected = view.marks[view.selected];
  const sweeping = view.sweep !== null && view.sweep < 360;
  if (sweeping && view.sweep !== null) {
    const [vx, vy] = along(view.sweep);
    for (let reach = 4; reach <= face - 2; reach += 1) {
      paint(cx + vx * reach, cy + vy * reach, reach % 2 ? 0xf0c848 : 0xfff0a0);
    }
  }
  const bearingOf = (mark: WirelessMark): number => (((mark.bearing ?? 0) % 360) + 360) % 360;
  // The sweep finds the pins as it passes them, and a hunter only once it has been round.
  const found = (mark: WirelessMark): boolean => !sweeping || (mark.tone !== 'red' && view.sweep !== null && bearingOf(mark) <= view.sweep);
  view.marks.forEach((mark, index) => {
    if (mark.tone === undefined || mark.bearing === undefined || index === view.selected || !found(mark)) {
      return;
    }
    const at = wirelessPinAt(mark.bearing, mark.steps);
    paintWirelessPin(paint, mark.tone, at.x - 4, at.y - 4, sweeping && view.sweep !== null && view.sweep - bearingOf(mark) < 40);
  });
  const pointed = !sweeping && selected?.tone !== undefined && selected.bearing !== undefined;
  const pin = pointed && selected.bearing !== undefined ? wirelessPinAt(selected.bearing, selected.steps) : null;
  if (pin) {
    if (view.hot) {
      const ring = 9 + (Math.floor(view.frame / 3) % 3) * 3;
      for (let angle = 0; angle < 360; angle += 12) {
        const [vx, vy] = along(angle);
        if (Math.hypot(pin.x + vx * ring - cx, pin.y + vy * ring - cy) < face - 1) {
          paint(pin.x + vx * ring, pin.y + vy * ring, 0x302018);
        }
      }
    }
    // A cream disc under the asked pin, ringed dark, so needle and pin never merge.
    for (let dy = -7; dy <= 7; dy += 1) {
      for (let dx = -7; dx <= 7; dx += 1) {
        const distance = Math.hypot(dx, dy);
        if (distance <= 7.2) {
          paint(pin.x + dx, pin.y + dy, distance > 6.3 ? 0x302018 : distance > 5.2 ? 0xffffff : FACE.base);
        }
      }
    }
    // The needle: one length whatever it points at, red to the thing and steel behind.
    const [vx, vy] = along(view.needle);
    const at = (forward: number, side: number): readonly [number, number] => [cx + 0.5 + vx * forward - vy * side, cy + 0.5 + vy * forward + vx * side];
    fillShape(paint, [at(NEEDLE_LENGTH + 1.6, 0), at(0, 3.9), at(-11.4, 0), at(0, -3.9)], OUTLINE);
    fillShape(paint, [at(0, 0), at(0, 2.7), at(-10, 0)], 0xe8ecf4);
    fillShape(paint, [at(0, 0), at(-10, 0), at(0, -2.7)], 0x98a0b4);
    fillShape(paint, [at(0, 0), at(0, 2.7), at(NEEDLE_LENGTH, 0)], 0xa82018);
    fillShape(paint, [at(0, 0), at(NEEDLE_LENGTH, 0), at(0, -2.7)], 0xf85838);
    if (selected?.tone !== undefined) {
      paintWirelessPin(paint, selected.tone, pin.x - 4, pin.y - 4, view.lit);
    }
  }
  // The brass hub the needle turns on.
  paint(cx - 1, cy - 3, OUTLINE, 3, 7);
  paint(cx - 3, cy - 1, OUTLINE, 7, 3);
  paint(cx - 2, cy - 2, OUTLINE, 5, 5);
  paint(cx - 1, cy - 2, BRASS[2], 3, 5);
  paint(cx - 2, cy - 1, BRASS[2], 5, 3);
  paint(cx - 1, cy - 1, BRASS[4]);
  paint(cx + 1, cy + 1, BRASS[1], 1, 2);
  paint(cx + 2, cy, BRASS[1], 1, 2);
  // The keys: one for each thing, its lip in its pin's colour, a lamp over the one that is down.
  for (let slot = 0; slot < WIRELESS_KEYS_SHOWN; slot += 1) {
    const index = view.firstKey + slot;
    const mark = view.marks[index];
    if (!mark) {
      break;
    }
    const box = wirelessKeyBox(slot);
    const down = index === view.selected;
    const tone = mark.tone ? WIRELESS_TONES[mark.tone] : NO_TONE;
    paint(box.x + 6, box.y - 3, OUTLINE, 8, 3);
    paint(box.x + 7, box.y - 2, down ? (view.frame % 20 < 14 ? 0xffd76a : 0xfff4c0) : 0x5a3a1c, 6, 1);
    paint(box.x, box.y, OUTLINE, box.width, box.height);
    if (down) {
      paint(box.x + 1, box.y + 1, WOOD.dark, box.width - 2, 2);
      paint(box.x + 1, box.y + 3, 0xfff0b8, box.width - 2, box.height - 4);
      paint(box.x + 1, box.y + 3, 0xffd76a, box.width - 2, 1);
    } else {
      paint(box.x + 1, box.y + 1, 0xfffdf0, box.width - 2, box.height - 4);
      paint(box.x + 1, box.y + 1, 0xffffff, box.width - 2, 1);
      paint(box.x + 1, box.y + box.height - 3, tone.fill, box.width - 2, 2);
      paint(box.x + 1, box.y + box.height - 2, tone.dark, box.width - 2, 1);
    }
  }
  // More keys than the row holds: a brass arrow at the end there are more past.
  const last = wirelessKeyBox(WIRELESS_KEYS_SHOWN - 1);
  if (view.firstKey > 0) {
    paintMoreArrow(paint, KEY.x - 5, KEY.y + 7, -1);
  }
  if (view.firstKey + WIRELESS_KEYS_SHOWN < view.marks.length) {
    paintMoreArrow(paint, last.x + last.width + 2, KEY.y + 7, 1);
  }
  // The tuning knob: a Poké Ball that turns a click for each key.
  const turn = (view.knob * Math.PI) / 180;
  for (let dy = -KNOB.r - 1; dy <= KNOB.r + 3; dy += 1) {
    for (let dx = -KNOB.r - 1; dx <= KNOB.r + 2; dx += 1) {
      const distance = Math.hypot(dx, dy);
      if (distance > KNOB.r + 0.4) {
        if (Math.hypot(dx - 1, dy - 2) <= KNOB.r + 0.4) {
          paint(KNOB.x + dx, KNOB.y + dy, WOOD.dark);
        }
        continue;
      }
      const band = dx * Math.sin(-turn) + dy * Math.cos(-turn);
      const toLight = (dx * -Math.SQRT1_2 + dy * -Math.SQRT1_2) / (distance || 1);
      let colour: number;
      if (distance > KNOB.r - 0.7) {
        colour = OUTLINE;
      } else if (distance < 2.2) {
        colour = 0xffffff;
      } else if (distance < 3.4 || Math.abs(band) < 1.1) {
        colour = OUTLINE;
      } else if (band < 0) {
        colour = distance > KNOB.r - 3 && toLight > 0.5 ? 0xff9a80 : distance > KNOB.r - 3 && toLight < -0.5 ? 0xa01818 : 0xe83a28;
      } else {
        colour = distance > KNOB.r - 3 && toLight < -0.5 ? 0xb8bcc8 : 0xffffff;
      }
      paint(KNOB.x + dx, KNOB.y + dy, colour);
    }
  }
  if (view.mast) {
    const on = view.frame % 30 < 15;
    paint(248, 1, OUTLINE, 4, 4);
    paint(249, 2, on ? 0xff5a3a : 0xa01818, 2, 2);
    if (on) {
      paint(249, 2, 0xffc0a0);
      paint(245, 2, 0xffb060);
      paint(254, 2, 0xffb060);
      paint(249, 0, 0xffb060, 2, 1);
    }
  }
}

/** A small brass arrowhead, pointing left or right, three pixels wide. */
function paintMoreArrow(paint: WirelessPaint, x: number, y: number, way: -1 | 1): void {
  for (let column = 0; column < 3; column += 1) {
    const half = way > 0 ? 2 - column : column;
    paint(x + column, y - half, BRASS[4], 1, half * 2 + 1);
  }
}
