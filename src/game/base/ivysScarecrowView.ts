import type Phaser from 'phaser';
import { LITTLE_BIRDS_TEXTURE, paintLittleBirds } from '../ui/Flocks';
import { FIGURE_BAND, atRow } from '../world/depths';
import { IVYS_SCARECROW_FRAME, PERCHES, PLANET_SCARECROWS_CELL, PLANET_SCARECROWS_TEXTURE, perched } from '../world/planetScarecrows';
import { IVYS_SCARECROW, IVYS_SCARECROW_FOOT } from './ivysScarecrow';

/** GARDENER IVY's scarecrow as the harbour draws it, with the birds sat on it (`ivysScarecrow.ts`). */
export class IvysScarecrowView {
  private readonly pole: Phaser.GameObjects.Image;
  private readonly birds: readonly Phaser.GameObjects.Image[];
  private readonly still: boolean;
  private ms = 0;

  /** @param still for a player who asks for less motion: the birds only sit there. */
  public constructor(scene: Phaser.Scene, still: boolean) {
    this.still = still;
    paintLittleBirds(scene);
    const depth = atRow(FIGURE_BAND, IVYS_SCARECROW.y);
    const { x, y } = IVYS_SCARECROW_FOOT;
    this.pole = scene.add.image(x, y, PLANET_SCARECROWS_TEXTURE, IVYS_SCARECROW_FRAME).setOrigin(0.5, 1).setDepth(depth);
    this.birds = PERCHES.map((perch, index) =>
      scene.add
        .image(x - PLANET_SCARECROWS_CELL.frameWidth / 2 + perch.x, y - PLANET_SCARECROWS_CELL.frameHeight + perch.y, LITTLE_BIRDS_TEXTURE, 'stand')
        .setOrigin(0.5, 1)
        .setFlipX(index === 1)
        .setDepth(depth + 0.00005),
    );
  }

  public update(deltaMs: number): void {
    this.ms += deltaMs;
    this.birds.forEach((bird, index) => bird.setFrame(perched(this.ms, index, this.still)));
  }

  public destroy(): void {
    [this.pole, ...this.birds].forEach((image) => image.destroy());
  }
}
