import type Phaser from 'phaser';
import { blank } from '../film/pixels';
import { HUNTER_PLATES, PLATE_BAND, PLATE_TALL, layPlate, plateFace } from '../moments/hunterEntrance';
import { PixelReader } from '../moments/pixelReader';
import { hunterRival, type HunterRivalId } from '../world/hunters';

/** Wider than any screen it is on, in the game's own pixels, so its band runs off both sides. */
export const PLATE_ART_WIDE = 640;
/** How far to the left of the middle their face and name stand, to leave room for whose POKéMON it was beside them. */
const ASIDE = 36;

/** A hunter's plate as a page's picture: the very one the look through their eyes puts up (`moments/hunterEntrance.ts`), or null for a hunter with none. */
export function hunterPlateUrl(scene: Phaser.Scene, who: HunterRivalId): string | null {
  const plate = HUNTER_PLATES[who];
  if (!plate || typeof document === 'undefined') {
    return null;
  }
  const face = plateFace(new PixelReader(scene.textures), who);
  const canvas = document.createElement('canvas');
  canvas.width = PLATE_ART_WIDE;
  canvas.height = PLATE_TALL;
  const context = canvas.getContext('2d');
  if (!face || !context) {
    return null;
  }
  const picture = blank(PLATE_ART_WIDE, PLATE_TALL);
  layPlate(picture, hunterRival(who).name, face, plate, PLATE_TALL - PLATE_BAND, { aside: ASIDE });
  const pixels = new ImageData(PLATE_ART_WIDE, PLATE_TALL);
  new Uint32Array(pixels.data.buffer).set(picture.data);
  context.putImageData(pixels, 0, 0);
  return canvas.toDataURL();
}
