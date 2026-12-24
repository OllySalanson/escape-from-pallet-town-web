import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { laughsAtMs, meowthAt, stopsAtMs, type ThiefsWay } from '../feel/meowthHasYourKey';
import type { GridPosition } from '../movement/gridMovement';
import { iconTextureKey, itemIconName } from '../ui/icons';
import { FIGURE_BAND, atRow } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { FOLLOWER_ART } from './generated/followerArt';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerTextureKey, partnerFrame } from './partner';

const MEOWTH_DEX = 52;
const SHADOW_INK = 0x101020;
/** From the top of its ears to the middle of what it is holding up. */
const HELD_UP = 6;
const GLINT_EVERY_MS = 640;
const GLINT_MS = 150;

/** Draws MEOWTH going by with the player's key (`feel/meowthHasYourKey.ts`). */
export class MeowthHasYourKeyView {
  private readonly way: ThiefsWay;
  private readonly body: Phaser.GameObjects.Sprite;
  private readonly key: Phaser.GameObjects.Image;
  private readonly marks: Phaser.GameObjects.Graphics;
  private readonly seenAt: (tile: GridPosition, stopped: boolean) => void;
  private watched: string | null = null;
  private ms = 0;
  private goneMs: number | null = null;

  /** `seenAt` is told each time it is somewhere else, for whoever is watching it. */
  public constructor(scene: Phaser.Scene, way: ThiefsWay, seenAt: (tile: GridPosition, stopped: boolean) => void) {
    this.way = way;
    this.seenAt = seenAt;
    this.body = scene.add.sprite(0, 0, followerTextureKey('meowth'), partnerFrame('left', 0)).setOrigin(0, 0).setVisible(false);
    this.key = scene.add.image(0, 0, iconTextureKey(itemIconName('bolthole-key'))).setOrigin(0.5, 0.5).setVisible(false);
    this.marks = scene.add.graphics();
    void audioManager.loadCries([MEOWTH_DEX]);
  }

  /** He has said where it is going, and it is going. */
  public legsIt(): void {
    this.goneMs ??= 0;
  }

  /** False once it is gone, with nothing of it left. */
  public update(deltaMs: number): boolean {
    const was = this.ms;
    this.ms += deltaMs;
    if (this.goneMs !== null) {
      this.goneMs += deltaMs;
    }
    const passed = (at: number): boolean => this.goneMs === null && was < at && this.ms >= at;
    if (passed(stopsAtMs(this.way))) {
      audioManager.play('ledgeHop');
    }
    if (passed(laughsAtMs(this.way))) {
      audioManager.play('cry', { species: MEOWTH_DEX });
    }
    const now = meowthAt(this.way, this.ms, this.goneMs);
    this.marks.clear();
    this.body.setVisible(now !== null);
    this.key.setVisible(now !== null);
    if (!now) {
      if (this.goneMs !== null) {
        this.destroy();
        return false;
      }
      return true;
    }
    const tile = { x: Math.round(now.x), y: Math.round(now.y) };
    const at = `${tile.x},${tile.y},${now.stopped}`;
    if (at !== this.watched) {
      this.watched = at;
      this.seenAt(tile, now.stopped);
    }
    const [middle, feet] = [Math.round(now.x * TILE_SIZE) + TILE_SIZE / 2, Math.round((now.y + 1) * TILE_SIZE)];
    const depth = atRow(FIGURE_BAND, now.y);
    const top = feet - PARTNER_FEET_PIXEL_Y - now.lift;
    this.body
      .setFrame(partnerFrame(now.facing, now.pose))
      .setPosition(middle - PARTNER_FRAME / 2, top)
      .setDepth(depth);
    const [x, y] = [middle + now.swings, top + FOLLOWER_ART.meowth.topPixelY - HELD_UP];
    this.key.setPosition(x, y).setDepth(depth + 0.0004);
    this.marks.setDepth(depth + 0.0005);
    if (now.lift > 1) {
      this.marks.fillStyle(SHADOW_INK, 0.3).fillRect(middle - 4, feet - 2, 8, 1).fillRect(middle - 3, feet - 1, 6, 1);
    }
    if (now.stopped && this.ms % GLINT_EVERY_MS < GLINT_MS) {
      this.marks.fillStyle(0xffffff, 1).fillRect(x + 3, y - 5, 5, 1).fillRect(x + 5, y - 7, 1, 5);
    }
    return true;
  }

  public destroy(): void {
    this.body.destroy();
    this.key.destroy();
    this.marks.destroy();
  }
}
