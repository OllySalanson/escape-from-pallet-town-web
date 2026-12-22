import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { AIR_CLEARS_MS, AIR_COMES_MS, drawAir, lightning, THUNDER_AFTER_MS } from '../feel/farAir';
import { gustAt } from '../feel/firstSight';
import { RAIN_DEPTH } from '../world/depths';
import type { FarPlace } from '../world/farPlaces';
import { TILE_SIZE } from '../worldMap';
import { FirstSight } from './FirstSight';

/** Draws the air of the far place the player is in, and its name the first time ever (`feel/farAir.ts`, `feel/firstSight.ts`). */
export class FarAir {
  private readonly scene: Phaser.Scene;
  private readonly still: boolean;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private place: FarPlace | null = null;
  private ms = 0;
  private amount: number;
  private gust = 0;
  private flash = -1;
  private sight: FirstSight | null = null;
  private sightMs = 0;

  /** `amount` is how much of it is there already: all of it for somebody who has only been away in a fight. */
  public constructor(scene: Phaser.Scene, still: boolean, amount: 0 | 1) {
    this.scene = scene;
    this.still = still;
    this.amount = amount;
    // In the world, not on the glass, so it is walked through.
    this.graphics = scene.add.graphics().setDepth(RAIN_DEPTH);
  }

  /** Whether a far place's name is up. */
  public get naming(): boolean {
    return this.sight !== null;
  }

  /** The first time ever that a save has come to `place`; its name keeps clear of `inTheWay`. */
  public firstSightOf(place: FarPlace, inTheWay: ConstructorParameters<typeof FirstSight>[3] = []): void {
    this.sight?.destroy();
    this.sight = new FirstSight(this.scene, place, this.still, inTheWay);
    this.sightMs = 0;
    // The storm's first flash is what its name is seen by.
    this.ms = place === 'stormcrown' ? 0 : this.ms;
    this.flash = -1;
    audioManager.play('farPlace');
  }

  /** `here` is the far place the player is under the sky of, or null. */
  public update(deltaMs: number, here: FarPlace | null): void {
    if (this.sight) {
      this.sightMs += deltaMs;
      if (this.sight.update(deltaMs)) {
        this.gust = this.still || !here ? this.gust : gustAt(here, this.sightMs);
      } else {
        this.sight.destroy();
        this.sight = null;
      }
    }
    if (here && here !== this.place && (this.amount === 0 || this.place === null)) {
      this.place = here;
      this.ms = 0;
      this.flash = -1;
    }
    const { place } = this;
    if (!place) {
      return;
    }
    this.ms += this.still ? 0 : deltaMs;
    this.amount = here === place ? Math.min(1, this.amount + deltaMs / AIR_COMES_MS) : Math.max(0, this.amount - deltaMs / AIR_CLEARS_MS);
    const g = this.graphics.clear();
    if (this.amount === 0) {
      this.place = null;
      return;
    }
    // The view as it was last drawn, and a tile past it for the step it may have moved since.
    const { x, y, width, height } = this.scene.cameras.main.worldView;
    const view = { x: Math.floor(x) - TILE_SIZE, y: Math.floor(y) - TILE_SIZE, width: Math.ceil(width) + TILE_SIZE * 2, height: Math.ceil(height) + TILE_SIZE * 2 };
    drawAir(place, this.ms, view, this.amount, this.gust, (left, top, across, down, ink, alpha) => {
      g.fillStyle(ink, alpha).fillRect(left, top, across, down);
    });
    if (place === 'stormcrown' && !this.still) {
      const { alpha, flash } = lightning(this.ms);
      if (alpha > 0) {
        g.fillStyle(0xe8f0ff, alpha * this.amount).fillRect(view.x, view.y, view.width, view.height);
      }
      if (flash > this.flash) {
        this.flash = flash;
        this.scene.time.delayedCall(THUNDER_AFTER_MS, () => audioManager.play('thunder'));
      }
    }
  }
}
