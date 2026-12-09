import type Phaser from 'phaser';
import type { PaintedPicture } from '../world/minimap';

/** A picture in a texture of its own, painted the first time it is asked for and kept: the same key, the same picture. */
export function ensureTexture(scene: Phaser.Scene, key: string, paint: () => PaintedPicture): void {
  if (scene.textures.exists(key)) {
    return;
  }
  const picture = paint();
  const texture = scene.textures.createCanvas(key, picture.width, picture.height);
  texture?.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
  texture?.refresh();
}
