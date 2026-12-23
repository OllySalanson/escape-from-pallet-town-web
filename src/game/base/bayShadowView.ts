import type Phaser from 'phaser';
import { TERRAIN_DEPTH, atRow } from '../world/depths';
import { FLOAT_BEHIND, bayShadowAt, onItsRound, shadowRuns, type Point } from './bayShadow';

const DARK = 0x102850;
const HOW_DARK = 0.5;
/** Over the water, and under the boats, the jetty and the rocks in it. */
const IN_THE_WATER = atRow(TERRAIN_DEPTH, 0) + 0.0004;
/** The ANGLER's float, as he lost it (`scripts/draw-planet-fishing.mjs`), from its middle at the waterline. */
const FLOAT = [
  [-2, -6, 5, 6, 0x181020],
  [0, -8, 1, 2, 0x181020],
  [-1, -5, 3, 3, 0xe04038],
  [-1, -5, 1, 1, 0xff9080],
  [-1, -2, 3, 2, 0xffffff],
] as const;
const FOAM = 0xffffff;

/** The big one in THE COVE, going round its rock with the ANGLER's float behind it (`bayShadow.ts`). */
export class BayShadowView {
  private readonly under: Phaser.GameObjects.Graphics;
  private readonly still: boolean;
  private ms = 0;

  /** @param still for a player who asks for less motion: it lies where it is, and does not go round. */
  public constructor(scene: Phaser.Scene, still: boolean) {
    this.still = still;
    this.under = scene.add.graphics().setDepth(IN_THE_WATER);
    this.draw();
  }

  public update(deltaMs: number): void {
    if (this.still) {
      return;
    }
    this.ms += deltaMs;
    this.draw();
  }

  private draw(): void {
    this.under.clear();
    const seen = bayShadowAt(this.ms);
    if (!seen) {
      return;
    }
    this.under.fillStyle(DARK, HOW_DARK * Math.max(0, seen.plain));
    for (const { x, y, width } of shadowRuns((back) => onItsRound(seen.along - back))) {
      this.under.fillRect(x, y, width, 1);
    }
    if (seen.along > FLOAT_BEHIND) {
      this.drawFloat(onItsRound(seen.along - FLOAT_BEHIND), Math.min(1, Math.max(0, seen.plain * 2)));
    }
  }

  private drawFloat(at: Point, plain: number): void {
    const [x, y] = [Math.round(at.x), Math.round(at.y + Math.sin(this.ms / 330))];
    for (const [left, top, width, height, colour] of FLOAT) {
      this.under.fillStyle(colour, plain).fillRect(x + left, y + top, width, height);
    }
    const wide = Math.floor(this.ms / 260) % 2;
    this.under.fillStyle(FOAM, plain * 0.8).fillRect(x - 5 - wide, y, 3, 1).fillRect(x + 4 + wide, y, 3, 1);
  }

  public destroy(): void {
    this.under.destroy();
  }
}
