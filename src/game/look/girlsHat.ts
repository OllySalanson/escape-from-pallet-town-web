import type Phaser from 'phaser';
import { getWorldCharacterAppearance } from '../world/characterPresentation';
import { addSheet, sheetPixels } from './lookTexture';
import { SUN_HAT_ART } from './sunHat';
import type { WornFacing } from './wornPack';

/**
 * The LITTLE GIRL in her own SUN HAT, brought home: the hat as it is drawn on the
 * player (`sunHat.ts`), sat on her head, which starts eight rows further down.
 */

const FRAME = { width: 16, height: 32, columns: 4 } as const;
/** The rows of a figure's sheet, down the page. */
const ROWS: readonly { readonly facing: WornFacing; readonly mirrored: boolean }[] = [
  { facing: 'down', mirrored: false },
  { facing: 'side', mirrored: false },
  { facing: 'up', mirrored: false },
  { facing: 'side', mirrored: true },
];
/** The row the hat's crown starts on. */
export const GIRLS_HAT_TOP = 9;
/** How much lower that is than where the hat is drawn for. */
const LOWER = GIRLS_HAT_TOP - 6;
const TEXTURE = 'little-girl^hat';

/** Her sheet with it on, RGBA, the size it came. */
export function inHerHat(sheet: Uint8Array | Uint8ClampedArray, width: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(sheet);
  ROWS.forEach(({ facing, mirrored }, row) => {
    for (let column = 0; column < FRAME.columns; column += 1) {
      const [left, top] = [column * FRAME.width, row * FRAME.height];
      const put = (x: number, y: number, colour: number | null): void => {
        const at = ((top + y) * width + left + x) * 4;
        out.set(colour === null ? [0, 0, 0, 0] : [colour >> 16, (colour >> 8) & 255, colour & 255, 255], at);
      };
      for (const part of SUN_HAT_ART.parts[facing]) {
        // No hair stands out of the crown.
        for (let y = 0; y < part.y + LOWER + (part.covers ?? -FRAME.height); y += 1) {
          for (let x = 0; x < FRAME.width; x += 1) {
            put(x, y, null);
          }
        }
        part.rows.forEach((pixels, down) =>
          [...pixels].forEach((ink, across) => {
            if (ink !== '.') {
              put(mirrored ? FRAME.width - 1 - across : across, part.y + LOWER + down, ink === 'o' ? OUTLINE : SUN_HAT_ART.colours[ink]);
            }
          }),
        );
      }
    }
  });
  return out;
}
const OUTLINE = 0x181010;

/** That sheet for a sprite, made the first time it is asked for; bareheaded where it cannot be. */
export function girlInHerHat(scene: Phaser.Scene): string {
  const own = getWorldCharacterAppearance('npc', 'little-girl').textureKey;
  if (scene.textures.exists(TEXTURE)) {
    return TEXTURE;
  }
  const sheet = sheetPixels(scene.textures, own);
  return sheet && addSheet(scene.textures, TEXTURE, inHerHat(sheet.data, sheet.width), sheet.width, sheet.width, sheet.data.length / 4 / sheet.width, FRAME.width, FRAME.height)
    ? TEXTURE
    : own;
}
