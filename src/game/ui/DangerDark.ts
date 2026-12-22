import type Phaser from 'phaser';
import { darkAt } from '../feel/heartbeat';
import { HUNTER_GLOW_DEPTH } from './HunterEdgeGlow';

const DANGER_DARK_TEXTURE = 'danger-dark';

/**
 * The dark round the screen's edge while a hunter is close (`feel/heartbeat.ts`
 * decides how dark). One picture the size of the screen, painted the first time
 * it is wanted and again only if the screen changes size, so a beat costs the
 * one alpha it is drawn at. Under the hunter's red rim and every chip and box.
 */
export class DangerDark {
  private image: Phaser.GameObjects.Image | undefined;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  render(dark: number, width: number, height: number): void {
    if (dark <= 0) {
      this.image?.setVisible(false);
      return;
    }
    const key = `${DANGER_DARK_TEXTURE}-${width}x${height}`;
    if (this.image?.texture.key !== key) {
      if (!this.scene.textures.exists(key)) {
        const texture = this.scene.textures.createCanvas(key, width, height);
        if (!texture) {
          return;
        }
        const pixels = new ImageData(width, height);
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            pixels.data[(y * width + x) * 4 + 3] = darkAt(x, y, width, height);
          }
        }
        texture.context.putImageData(pixels, 0, 0);
        texture.refresh();
      }
      const was = this.image;
      this.image = this.scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(HUNTER_GLOW_DEPTH - 0.1);
      if (was) {
        // The size it was is not coming back but for a phone turned over, and the picture is quick to paint again.
        const old = was.texture.key;
        was.destroy();
        this.scene.textures.remove(old);
      }
    }
    this.image.setVisible(true).setAlpha(dark);
  }

  destroy(): void {
    this.image?.destroy();
    this.image = undefined;
  }
}
