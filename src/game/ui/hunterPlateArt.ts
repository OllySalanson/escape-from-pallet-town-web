import type Phaser from 'phaser';
import { blank, type Picture } from '../film/pixels';
import { HUNTER_PLATES, PLATE_BAND, PLATE_TALL, layPlate, plateFace } from '../moments/hunterEntrance';
import type { Inked } from '../moments/inks';
import { PixelReader } from '../moments/pixelReader';
import { hunterRival, type HunterRivalId } from '../world/hunters';

/** Wider than any screen it is on, in the game's own pixels, so its band runs off both sides. */
export const PLATE_ART_WIDE = 640;
/** How far to the left of the middle their face and name stand, to leave room for whose POKéMON it was beside them. */
const ASIDE = 36;

/** As much of the middle of their face as stands on a sticker, in the game's own pixels. */
const HEAD = { width: 26, height: 22 } as const;

/** A hunter's plate as a page's picture: the very one the look through their eyes puts up (`moments/hunterEntrance.ts`), or null for a hunter with none. */
export function hunterPlateUrl(scene: Phaser.Scene, who: HunterRivalId): string | null {
  const plate = HUNTER_PLATES[who];
  const face = plate && faceOf(scene, who);
  if (!plate || !face) {
    return null;
  }
  const picture = blank(PLATE_ART_WIDE, PLATE_TALL);
  layPlate(picture, hunterRival(who).name, face, plate, PLATE_TALL - PLATE_BAND, { aside: ASIDE });
  return asUrl(picture);
}

/** The same in small, for a sticker with their name in it: their head, and the ground of their plate and the line round it as a page's colours. */
export function hunterSticker(scene: Phaser.Scene, who: HunterRivalId): { readonly head: string; readonly band: string; readonly line: string } | null {
  const plate = HUNTER_PLATES[who];
  const face = plate && faceOf(scene, who);
  if (!plate || !face) {
    return null;
  }
  const picture = blank(HEAD.width, HEAD.height);
  const left = Math.round((face.width - HEAD.width) / 2);
  for (let y = 0; y < HEAD.height; y += 1) {
    picture.data.set(face.inks.subarray(y * face.width + left, y * face.width + left + HEAD.width), y * HEAD.width);
  }
  const head = asUrl(picture);
  return head ? { head, band: css(plate.band), line: css(plate.line) } : null;
}

const faceOf = (scene: Phaser.Scene, who: HunterRivalId): Inked | null => (typeof document === 'undefined' ? null : plateFace(new PixelReader(scene.textures), who));
const css = (ink: number): string => `rgb(${ink & 255} ${(ink >>> 8) & 255} ${(ink >>> 16) & 255})`;

function asUrl({ width, height, data }: Picture): string | null {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    return null;
  }
  const pixels = new ImageData(width, height);
  new Uint32Array(pixels.data.buffer).set(data);
  context.putImageData(pixels, 0, 0);
  return canvas.toDataURL();
}
