import type Phaser from 'phaser';
import { darkAt } from '../feel/heartbeat';
import { HUNTER_GLOW_DEPTH } from './HunterEdgeGlow';

const DANGER_DARK_TEXTURE = 'danger-dark';
const keyFor = (width: number, height: number): string => `${DANGER_DARK_TEXTURE}-${width}x${height}`;

/**
 * The dark round the screen's edge while a hunter is close (`feel/heartbeat.ts`
 * decides how dark). One picture the size of the screen, painted as the raid is
 * laid out and again only if the screen changes size, so a beat costs the one
 * alpha it is drawn at, and a hunter coming close never costs a slow phone the
 * painting. Under the hunter's red rim and every chip and box.
 */
export class DangerDark {
  private image: Phaser.GameObjects.Image | undefined;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    // A scene under test draws nothing.
    if (typeof scene.textures?.createCanvas === 'function' && scene.scale) {
      this.painted(scene.scale.width, scene.scale.height);
    }
  }

  render(dark: number, width: number, height: number): void {
    if (dark <= 0) {
      this.image?.setVisible(false);
      return;
    }
    if (this.image?.texture.key !== keyFor(width, height)) {
      const key = this.painted(width, height);
      if (!key) {
        return;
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

  /** The picture for a screen this size, painted if it is not there yet. */
  private painted(width: number, height: number): string | null {
    const key = keyFor(width, height);
    if (!this.scene.textures.exists(key)) {
      const texture = this.scene.textures.createCanvas(key, width, height);
      if (!texture) {
        return null;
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
    return key;
  }

  destroy(): void {
    this.image?.destroy();
    this.image = undefined;
  }
}
