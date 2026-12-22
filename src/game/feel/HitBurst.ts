import type Phaser from 'phaser';
import { STAR_FRAMES, STAR_INKS, starFrame, starInkAt } from './bigHitBlow';

/** Over the Pokemon and under every plate. */
const BURST_DEPTH = 2.6;

/**
 * The star where a big blow lands (`bigHitBlow.ts` says what it looks like),
 * painted once for its size and colour in the pixels the Pokemon are drawn in.
 */
export class HitBurst {
  private image: Phaser.GameObjects.Image | undefined;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Up, whole, at a place on the field. `scale` is what a Pokemon's pixel is drawn at. */
  show(kind: 'hit' | 'hurt', x: number, y: number, radius: number, scale: number): void {
    const key = this.painted(kind, radius);
    if (!key) {
      return;
    }
    this.image ??= this.scene.add.image(0, 0, key).setDepth(BURST_DEPTH);
    this.image.setTexture(key, 0).setScale(scale).setPosition(Math.round(x), Math.round(y)).setVisible(true);
  }

  /** This long after the picture was let go. */
  advance(sinceMs: number): void {
    const frame = starFrame(sinceMs);
    if (frame === null) {
      this.image?.setVisible(false);
    } else {
      this.image?.setFrame(frame);
    }
  }

  private painted(kind: 'hit' | 'hurt', radius: number): string | null {
    const { textures } = this.scene;
    const key = `hit-burst-${kind}-${radius}`;
    if (!textures?.createCanvas) {
      return null;
    }
    if (textures.exists(key)) {
      return key;
    }
    const half = Math.ceil(radius * STAR_FRAMES[STAR_FRAMES.length - 1].size) + 2;
    const across = half * 2 + 1;
    const texture = textures.createCanvas(key, across * STAR_FRAMES.length, across);
    if (!texture) {
      return null;
    }
    STAR_FRAMES.forEach((_frame, frame) => {
      for (let y = -half; y <= half; y += 1) {
        for (let x = -half; x <= half; x += 1) {
          const ink = starInkAt(x, y, frame, radius);
          if (ink) {
            texture.context.fillStyle = STAR_INKS[kind][ink];
            texture.context.fillRect(frame * across + x + half, y + half, 1, 1);
          }
        }
      }
      texture.add(frame, 0, frame * across, 0, across, across);
    });
    texture.refresh();
    return key;
  }
}
