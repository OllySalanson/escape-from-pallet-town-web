import type Phaser from 'phaser';
import { LIGHT_INK, type LightNow, type RareTier } from '../feel/rareLight';
import { iconTextureKey, itemIconName } from './icons';
import type { ItemId } from '../items/items';
import { TILE_SIZE } from '../worldMap';

/** Over the world and everybody in it, under the search panel and the raid's chips. */
const DUSK_DEPTH = 94;
const LIGHT_DEPTH = 95;
/** The beam's nested bands, outside in: how much of its width each is, and how solid. */
const BANDS = [
  { width: 1, alpha: 0.34 },
  { width: 0.62, alpha: 0.45 },
  { width: 0.28, alpha: 0.85 },
] as const;
/** The top of the beam goes out in steps, not a smear: how far down each is, and how much of the light it keeps. */
const TOP_STEPS = [0.2, 0.4, 0.62, 0.82] as const;

/** Draws the light a rare find comes up in (`feel/rareLight.ts`). */
export class RareLight {
  private readonly dusk: Phaser.GameObjects.Rectangle;
  private readonly beam: Phaser.GameObjects.Graphics;
  private thing: Phaser.GameObjects.Image | null = null;
  private thingId: ItemId | null = null;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.dusk = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x080818).setOrigin(0, 0).setDepth(DUSK_DEPTH).setVisible(false);
    this.beam = scene.add.graphics().setDepth(LIGHT_DEPTH);
  }

  /** The light as it stands now, out of the bag at `x`, `y`; `item` is what is in it. */
  draw(now: LightNow, tier: RareTier, x: number, y: number, item: ItemId): void {
    // Laid on the world over the view and a tile past it, not pinned to the
    // screen: a room drawn twice over has all that is pinned drawn over its
    // finds (`display/screenCamera.ts`).
    const view = this.scene.cameras.main.worldView;
    this.dusk.setPosition(view.x - TILE_SIZE, view.y - TILE_SIZE).setSize(view.width + TILE_SIZE * 2, view.height + TILE_SIZE * 2).setAlpha(now.dusk).setVisible(now.dusk > 0);
    this.beam.clear();
    if (now.beam) {
      const { half, height, strength } = now.beam;
      const { edge, heart } = LIGHT_INK[tier];
      for (const { width, alpha } of BANDS) {
        const across = Math.max(1, Math.round(half * width));
        const ink = width < 0.3 || half <= 2 ? heart : edge;
        const cap = Math.round(height * 0.45);
        TOP_STEPS.forEach((keeps, index) => {
          const from = Math.round((cap * index) / TOP_STEPS.length);
          const to = Math.round((cap * (index + 1)) / TOP_STEPS.length);
          this.beam.fillStyle(ink, alpha * strength * keeps).fillRect(x - across, y - height + from, across * 2, to - from);
        });
        this.beam.fillStyle(ink, alpha * strength).fillRect(x - across, y - height + cap, across * 2, height - cap);
      }
      // The pool it stands in, two rows of light either side of the bag's foot.
      if (half > 2) {
        this.beam.fillStyle(edge, 0.5 * strength).fillRect(x - half - 6, y - 2, half * 2 + 12, 3);
        this.beam.fillStyle(edge, 0.3 * strength).fillRect(x - half - 10, y - 1, half * 2 + 20, 1).fillRect(x - half - 3, y + 1, half * 2 + 6, 1);
      }
      this.beam.fillStyle(heart, 1);
      now.specks.forEach((speck) => this.beam.fillRect(x + speck.x, y - speck.up, speck.size, speck.size));
    }
    if (now.thing) {
      if (this.thingId !== item) {
        this.thing?.destroy();
        this.thing = this.scene.add.image(0, 0, iconTextureKey(itemIconName(item))).setDepth(LIGHT_DEPTH + 0.1);
        this.thingId = item;
      }
      this.thing?.setPosition(x, y - 6 - now.thing.rise).setAlpha(now.thing.alpha).setVisible(true);
    } else {
      this.thing?.setVisible(false);
    }
  }

  out(): void {
    this.dusk.setVisible(false);
    this.beam.clear();
    this.thing?.setVisible(false);
  }
}
