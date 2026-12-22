import type { PaintedPicture } from '../world/minimap';
import { dithered, scatter } from './arenaHall';

/**
 * The portal's cloud as one sheet that repeats, and the inks it is painted in:
 * what a jump goes down through (`arenaDiveView.ts`), what a raid opens under
 * (`WorldScene.beginArrival`), and what NEW GAME passes through on its way into
 * THE RAID ARENA while the hall is built (`ui/cloudPass.ts`).
 *
 * Kept apart from `arenaPit.ts` and `harbourCloudPaint.ts`, which bring much of
 * the game in with them, because the title draws this before any of that is
 * needed. Imports nothing but `arenaHall.ts`, which imports nothing.
 */

type Rgb = readonly [number, number, number];

/** The cloud's inks, from the tops in the sun to the hollows: the films' own. */
export const SEA_CLOUD_INKS: readonly (readonly [number, number, number])[] = [
  [248, 248, 248],
  [224, 232, 248],
  [192, 208, 240],
  [152, 176, 224],
  [112, 136, 192],
];

/**
 * The cloud a jump goes down through, from its hollows to its tops: the
 * harbour's own inks (`SEA_CLOUD_INKS`, which run the other way), so the drop is
 * through the cloud that lay on the floor.
 */
export const JUMP_CLOUD_INKS: readonly Rgb[] = [...SEA_CLOUD_INKS].reverse().map(([red, green, blue]): Rgb => [red, green, blue]);

/** The sheet among the game's textures (`ensureTexture`): one of them, so a raid opens on the very cloud its jump went into and nobody paints it twice. */
export const JUMP_CLOUD_TEXTURE = 'jump-cloud';

/**
 * The cloud a jump goes down through, a sheet of it that repeats: the brightest
 * of what lies over the vale, with the same dark in its hollows, so going through
 * it reads as going through what was on the floor. The raid opens under this same
 * sheet (`world/raidArrival.ts`), which is what hides the join. It repeats no
 * oftener than a screen's height, so nobody sees it as a pattern.
 */
export function cloudSheet(size = 256): PaintedPicture {
  const data = new Uint8ClampedArray(size * size * 4);
  const scale = size / 4;
  const field = (x: number, y: number, each: number, seed: number): number => {
    const cellX = Math.floor(x / each);
    const cellY = Math.floor(y / each);
    const u = x / each - cellX;
    const v = y / each - cellY;
    const ease = (t: number): number => t * t * (3 - 2 * t);
    const wrap = size / each;
    const at = (cx: number, cy: number): number => scatter((cx % wrap) + seed, cy % wrap);
    const top = at(cellX, cellY) + (at(cellX + 1, cellY) - at(cellX, cellY)) * ease(u);
    const bottom = at(cellX, cellY + 1) + (at(cellX + 1, cellY + 1) - at(cellX, cellY + 1)) * ease(u);
    return top + (bottom - top) * ease(v);
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const lumps = field(x, y, scale, 3) * 0.5 + field(x, y, scale / 2, 19) * 0.32 + field(x, y, scale / 4, 41) * 0.18;
      const amount = Math.min(0.999, Math.max(0, (lumps - 0.2) * 1.6));
      const position = 2 + amount * (JUMP_CLOUD_INKS.length - 3);
      const whole = Math.floor(position);
      const index = dithered(position - whole, x, y) ? whole + 1 : whole;
      const ink = JUMP_CLOUD_INKS[Math.min(JUMP_CLOUD_INKS.length - 1, index)];
      const at = (y * size + x) * 4;
      data[at] = ink[0];
      data[at + 1] = ink[1];
      data[at + 2] = ink[2];
      data[at + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}
