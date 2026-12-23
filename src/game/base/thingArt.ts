import { mixed, type Put, type Rgb } from './roomGround';

/**
 * What the things in a painted room are painted with (`base/settingsRoomArt.ts`,
 * `base/consoleRoomArt.ts`): a few inks, and a box, a disc and letters a game
 * pixel to the pixel. Phaser-free.
 */

export const INK: Rgb = [38, 32, 40];
export const WHITE: Rgb = [250, 248, 240];
export const GOLD: Rgb = [240, 196, 84];
export const RED: Rgb = [214, 60, 56];
export const SKY: Rgb = [136, 200, 240];

export function filled(put: Put, x: number, y: number, wide: number, tall: number, ink: Rgb): void {
  for (let down = 0; down < tall; down += 1) {
    for (let across = 0; across < wide; across += 1) {
      put(x + across, y + down, ink);
    }
  }
}

/** A box with its corners off: ink round it, lit along the top and down the left, dark along the foot. */
export function box(put: Put, x: number, y: number, wide: number, tall: number, ink: Rgb): void {
  for (let j = 0; j < tall; j += 1) {
    for (let i = 0; i < wide; i += 1) {
      const [side, end] = [i === 0 || i === wide - 1, j === 0 || j === tall - 1];
      if (!(side && end)) {
        put(x + i, y + j, side || end ? INK : j === 1 ? mixed(ink, WHITE, 0.45) : i === 1 ? mixed(ink, WHITE, 0.22) : j === tall - 2 ? mixed(ink, INK, 0.38) : i === wide - 2 ? mixed(ink, INK, 0.2) : ink);
      }
    }
  }
}

export function disc(put: Put, cx: number, cy: number, far: number, ink: (dx: number, dy: number, out: number) => Rgb): void {
  for (let y = Math.floor(cy - far); y <= cy + far; y += 1) {
    for (let x = Math.floor(cx - far); x <= cx + far; x += 1) {
      const out = Math.hypot(x - cx, y - cy);
      if (out <= far) {
        put(x, y, ink(x - cx, y - cy, out));
      }
    }
  }
}

export function lettered(put: Put, x: number, y: number, rows: readonly string[], ink: Rgb): void {
  rows.forEach((line, down) => [...line].forEach((each, across) => each === '#' && put(x + across, y + down, ink)));
}

/** The gold the cursor puts round whatever it is on. */
export function lightRound(into: Uint8ClampedArray, wide: number, tall: number, put: Put): void {
  const there = Array.from({ length: wide * tall }, (_pixel, at) => into[at * 4 + 3] > 0);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const beside = (x > 0 && there[y * wide + x - 1]) || (x < wide - 1 && there[y * wide + x + 1]) || (y > 0 && there[(y - 1) * wide + x]) || (y < tall - 1 && there[(y + 1) * wide + x]);
      if (!there[y * wide + x] && beside) {
        put(x, y, GOLD);
      }
    }
  }
}
