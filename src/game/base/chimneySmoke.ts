import type Phaser from 'phaser';
import { scatter } from './arenaHall';
import { hasLifted } from './harbourCloud';

export { BOLTHOLE_CHIMNEY } from './harbourCloud';

/**
 * Smoke from a chimney: a soft grey puff every so often that rises, leans off
 * with the wind and is gone. The harbour's cloud sends it up from THE
 * BOLTHOLE's chimney and the S.S. Anne's funnels while they are under it
 * (`CLOUD_TEASES`: "someone has lit a fire"), and once the Bolthole is out of
 * the cloud and the player's own, its chimney goes on smoking: the fire the
 * cloud showed was lit for them. It stopped at the lift, and the house went
 * cold the moment it was handed over, at the door the first free minutes
 * start from (the first session's look, 7 Dec 2026).
 */

/** How often a chimney sends up a puff. */
export const PUFF_EVERY_MS = 700;

/** How long a puff takes to rise and go. */
export const PUFF_LIFE_MS = 2_600;

/** How far a puff rises in its life, in pixels. */
export const PUFF_RISE = 26;

/** Whether THE BOLTHOLE's own fire is lit: once its piece of the harbour is out of the cloud. */
export function hearthLit(lifted: number): boolean {
  return hasLifted('bolthole', lifted);
}

/**
 * Where a puff is `ageMs` into its life, sent up from `from` (in pixels) with
 * a lean of `drift`: up, leaning off with the wind, a little bigger once it
 * is half way, and fading over its last third. Its place is whole pixels.
 */
export function puffAt(
  from: { readonly x: number; readonly y: number },
  ageMs: number,
  drift: number,
): { readonly x: number; readonly y: number; readonly scale: number; readonly alpha: number } {
  const k = Math.min(1, Math.max(0, ageMs / PUFF_LIFE_MS));
  return {
    x: Math.round(from.x + drift * k * k * 3),
    y: Math.round(from.y - k * PUFF_RISE),
    scale: k < 0.5 ? 1 : 1 + (k - 0.5),
    alpha: k > 0.7 ? (1 - k) / 0.3 : 1,
  };
}

/** A puff's lean, from the moment it was sent up: never the same twice running. */
export function puffDrift(sentAtMs: number): number {
  return 4 + scatter(Math.round(sentAtMs), 3) * 6;
}

/** The one puff of smoke every chimney sends up: six pixels round, pale in the middle. */
export function smokeTexture(scene: Phaser.Scene): string {
  const key = 'harbour-cloud-smoke';
  if (scene.textures.exists(key)) {
    return key;
  }
  const texture = scene.textures.createCanvas(key, 6, 6);
  if (!texture) {
    return key;
  }
  const image = texture.context.createImageData(6, 6);
  for (let y = 0; y < 6; y += 1) {
    for (let x = 0; x < 6; x += 1) {
      const away = Math.hypot(x + 0.5 - 3, y + 0.5 - 3) / 3;
      if (away >= 1) continue;
      const ink = away > 0.7 ? [160, 168, 184] : [216, 220, 232];
      image.data.set([ink[0], ink[1], ink[2], 255], (y * 6 + x) * 4);
    }
  }
  texture.context.putImageData(image, 0, 0);
  texture.refresh();
  return key;
}

interface Puff {
  readonly image: Phaser.GameObjects.Image;
  readonly drift: number;
  ageMs: number;
}

/** A chimney smoking, out in the harbour: a puff every `PUFF_EVERY_MS`, each risen and gone in `PUFF_LIFE_MS`. */
export class ChimneySmoke {
  private puffs: Puff[] = [];
  private untilNextMs: number;
  private readonly scene: Phaser.Scene;
  private readonly from: { readonly x: number; readonly y: number };
  private readonly depth: number;

  public constructor(
    scene: Phaser.Scene,
    /** The chimney's top, in tiles. */
    at: { readonly x: number; readonly y: number },
    depth: number,
    tileSize: number,
  ) {
    this.scene = scene;
    this.depth = depth;
    this.from = { x: at.x * tileSize, y: at.y * tileSize };
    // Not on the first frame: a chimney that has been smoking all along is part way through a puff.
    this.untilNextMs = scatter(Math.round(at.x * 7), Math.round(at.y * 13)) * PUFF_EVERY_MS;
  }

  public update(deltaMs: number): void {
    this.untilNextMs -= deltaMs;
    if (this.untilNextMs <= 0) {
      this.untilNextMs += PUFF_EVERY_MS;
      this.puffs.push({
        image: this.scene.add.image(this.from.x, this.from.y, smokeTexture(this.scene)).setDepth(this.depth),
        drift: puffDrift(this.scene.time.now),
        ageMs: 0,
      });
    }
    this.puffs = this.puffs.filter((puff) => {
      puff.ageMs += deltaMs;
      if (puff.ageMs >= PUFF_LIFE_MS) {
        puff.image.destroy();
        return false;
      }
      const at = puffAt(this.from, puff.ageMs, puff.drift);
      puff.image.setPosition(at.x, at.y).setScale(at.scale).setAlpha(at.alpha);
      return true;
    });
  }

  public destroy(): void {
    this.puffs.forEach((puff) => puff.image.destroy());
    this.puffs = [];
  }
}
