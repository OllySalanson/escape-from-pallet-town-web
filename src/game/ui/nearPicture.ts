import type Phaser from 'phaser';
import { FINE_SCALE, fineFigure, type FigurePixels } from './fineFigure';
import type { NearPicture } from './rescueScreen';

/** Made once and kept for the page: the same texture, the same picture. */
const made = new Map<string, NearPicture>();

const NOTHING: NearPicture = { src: 'data:,', width: 16 * FINE_SCALE, height: 16 * FINE_SCALE, foot: 0 };

/** What a texture was cut from, on a canvas its pixels can be read back off, or null where nothing can be drawn. */
function cutOut(scene: Phaser.Scene, texture: string, frame?: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined' || !scene.textures.exists(texture)) {
    return null;
  }
  const from = scene.textures.getFrame(texture, frame);
  const canvas = document.createElement('canvas');
  canvas.width = from.cutWidth;
  canvas.height = from.cutHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context?.drawImage(from.source.image as CanvasImageSource, from.cutX, from.cutY, from.cutWidth, from.cutHeight, 0, 0, from.cutWidth, from.cutHeight);
  return context;
}

/** Something more done to a picture once it is drawn this near, by a name of its own to be kept under. */
export interface DrawnOver {
  readonly called: string;
  readonly by: (figure: FigurePixels) => FigurePixels;
}

/** One of the game's small pictures drawn again for being seen this near (`ui/fineFigure.ts`), for a screen on the page. */
export function nearPicture(scene: Phaser.Scene, texture: string, frame?: number, over?: DrawnOver): NearPicture {
  const key = `${texture}:${frame ?? ''}:${over?.called ?? ''}`;
  const known = made.get(key);
  if (known) {
    return known;
  }
  const small = cutOut(scene, texture, frame);
  if (!small) {
    return NOTHING;
  }
  const near = fineFigure(small.getImageData(0, 0, small.canvas.width, small.canvas.height));
  const fine = over ? over.by(near) : near;
  const canvas = Object.assign(document.createElement('canvas'), { width: fine.width, height: fine.height });
  const context = canvas.getContext('2d');
  const image = context?.createImageData(fine.width, fine.height);
  if (!context || !image) {
    return NOTHING;
  }
  image.data.set(fine.data);
  context.putImageData(image, 0, 0);
  const lowest = fine.data.findLastIndex((value, index) => index % 4 === 3 && value > 0);
  const picture = { src: canvas.toDataURL(), width: fine.width, height: fine.height, foot: fine.height - 1 - Math.floor(lowest / 4 / fine.width) };
  made.set(key, picture);
  return picture;
}

/** A whole texture the game drew for itself, as an address for the page. */
export function textureUrl(scene: Phaser.Scene, texture: string): string {
  const canvas = scene.textures.exists(texture) ? (scene.textures.get(texture).getSourceImage() as HTMLCanvasElement) : undefined;
  return typeof canvas?.toDataURL === 'function' ? canvas.toDataURL() : 'data:,';
}
