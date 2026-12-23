import type Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, atRow } from '../world/depths';
import { ARRIVAL_FALL_HEIGHT, DUST_DARK_INK, DUST_LIGHT_INK, dustAt } from '../world/raidArrival';

/** What is drawn of a friend's landing: where, how high they still are, and how long since they touched down. */
interface Landing {
  readonly tile: GridPosition;
  readonly lift?: number;
  readonly sinceLanding?: number | null;
}

const SHADOW_INK = 0x101018;

/**
 * The ground's part in a friend coming down (`friendLanding.ts`): the shadow
 * closing in under them and the ring of dust they throw up, as this player's
 * own landing has (`WorldScene.advanceArrival`).
 */
export class FriendLandingView {
  private readonly scene: Phaser.Scene;
  private shadows: Phaser.GameObjects.Graphics | null = null;
  private dust: Phaser.GameObjects.Graphics | null = null;

  public constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public draw(friends: readonly Landing[]): void {
    this.shadows?.clear();
    this.dust?.clear();
    for (const { tile, lift = 0, sinceLanding = null } of friends) {
      const x = (tile.x + 0.5) * TILE_SIZE;
      const y = (tile.y + 1) * TILE_SIZE - 2;
      const row = atRow(FIGURE_BAND, tile.y);
      if (lift > 0) {
        const near = 1 - (lift / ARRIVAL_FALL_HEIGHT) * 0.75;
        this.shadows ??= this.scene.add.graphics();
        this.shadows.setDepth(row - 0.0005).fillStyle(SHADOW_INK, 0.45).fillEllipse(x, y, 14 * near, 6 * near);
      }
      for (const puff of sinceLanding === null ? [] : dustAt(sinceLanding)) {
        this.dust ??= this.scene.add.graphics();
        this.dust.setDepth(row + 0.0005).fillStyle(puff.light ? DUST_LIGHT_INK : DUST_DARK_INK, 1);
        this.dust.fillRect(x + puff.x, y + puff.y, puff.size, puff.size);
      }
    }
  }
}
