import Phaser from 'phaser';
import type { Badge } from './badgeCase';

/** A badge's eight-pixel art as a texture, made once per game. */
export function badgeTexture(scene: Phaser.Scene, badge: Badge): string {
  const key = `vale-badge-${badge.bossId}`;
  if (scene.textures.exists(key)) {
    return key;
  }
  const canvas = scene.textures.createCanvas(key, 8, 8);
  const context = canvas?.getContext();
  if (!canvas || !context) {
    return key;
  }
  badge.art.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      const ink = badge.ink[cell as keyof Badge['ink']];
      if (ink) {
        context.fillStyle = ink;
        context.fillRect(x, y, 1, 1);
      }
    });
  });
  canvas.refresh();
  canvas.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}
