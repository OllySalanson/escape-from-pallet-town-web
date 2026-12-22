import type Phaser from 'phaser';
import type { BasePropName } from '../base/baseTileset';
import { drawFixture, propsArt } from '../ui/fixturePicture';
import type { Pixels } from './homewardTown';

/**
 * The pictures the ride home is painted from, read out of the textures the game
 * already holds: nothing is loaded for it. The base's are kept from one homecoming
 * to the next, since what a building looks like never changes.
 */
const props = new Map<string, Pixels | null>();

const imageOf = (textures: Phaser.Textures.TextureManager, key: string): CanvasImageSource | undefined =>
  textures.exists(key) ? (textures.get(key).getSourceImage() as CanvasImageSource) : undefined;

function read(canvas: HTMLCanvasElement): Pixels | null {
  const { width, height } = canvas;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return context && width > 0 && height > 0 ? { width, height, data: context.getImageData(0, 0, width, height).data } : null;
}

/** One of the harbour's props, standing by itself. */
export function propPicture(textures: Phaser.Textures.TextureManager, name: string): Pixels | null {
  const known = props.get(name);
  if (known !== undefined) {
    return known;
  }
  const canvas = document.createElement('canvas');
  canvas.getContext('2d', { willReadFrequently: true });
  drawFixture(canvas, propsArt([{ name: name as BasePropName, x: 0, y: 0 }]), (key) => imageOf(textures, key));
  const picture = read(canvas);
  props.set(name, picture);
  return picture;
}

/** A frame of a sheet, or the whole of a picture. */
export function framePicture(textures: Phaser.Textures.TextureManager, key: string, frame?: number): Pixels | null {
  if (!textures.exists(key)) {
    return null;
  }
  const { cutX, cutY, cutWidth, cutHeight, source } = textures.get(key).get(frame);
  const canvas = document.createElement('canvas');
  canvas.width = cutWidth;
  canvas.height = cutHeight;
  canvas.getContext('2d', { willReadFrequently: true })?.drawImage(source.image as CanvasImageSource, cutX, cutY, cutWidth, cutHeight, 0, 0, cutWidth, cutHeight);
  return read(canvas);
}
