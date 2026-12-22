import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { followerAssetPath, followerTextureKey, partnerFrame, PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, type FollowerSpeciesId } from '../base/partner';
import { SPARK_INKS, type Point } from '../base/partnerSendOut';
import { opensAt, THROWN_MS, tradedAt, type TradeSeat, type Which } from '../feel/tradedAcross';
import type { GridPosition } from '../movement/gridMovement';
import { publicAssetUrl } from '../publicAssetUrl';
import { atRow, FIGURE_BAND } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { FRIEND_MIDDLE_Y } from './NewFriend';

export interface Trader {
  readonly species: FollowerSpeciesId;
  readonly dexId: number;
  readonly isShiny: boolean;
}

export interface TradeShown extends Readonly<Record<Which, Trader>> {
  readonly ball: { readonly texture: string; readonly frame: string };
  readonly tile: GridPosition;
  readonly seat: TradeSeat;
}

/** The walking picture of one of them. A rare one's own colours are not loaded with the game, so they are sent for. */
export function walkingPicture(scene: Phaser.Scene, { species, isShiny }: Pick<Trader, 'species' | 'isShiny'>): string {
  const [plain, rare] = [followerTextureKey(species), followerTextureKey(species, true)];
  return isShiny && scene.textures.exists(rare) ? rare : plain;
}

/** Asked for as it starts, and there from the first picture after they come. */
export function sendForColours(scene: Phaser.Scene, { species, isShiny }: Pick<Trader, 'species' | 'isShiny'>): void {
  const rare = followerTextureKey(species, true);
  if (isShiny && !scene.textures.exists(rare)) {
    scene.load.spritesheet(rare, publicAssetUrl(followerAssetPath(species, true)), { frameWidth: PARTNER_FRAME, frameHeight: PARTNER_FRAME });
    scene.load.start();
  }
}

/** Draws one Pokemon going to THE TRADER and one coming back (`feel/tradedAcross.ts`). */
export class TradedAcross {
  private readonly scene: Phaser.Scene;
  private readonly shown: TradeShown;
  private readonly figure: Phaser.GameObjects.Sprite;
  private readonly balls: readonly Phaser.GameObjects.Image[];
  private readonly sparks: Phaser.GameObjects.Graphics;
  private ms: number;
  private isThrown: boolean;
  private isOut: boolean;

  public constructor(scene: Phaser.Scene, shown: TradeShown, still: boolean) {
    this.scene = scene;
    this.shown = shown;
    this.ms = still ? Number.MAX_SAFE_INTEGER : 0;
    this.isThrown = still;
    this.isOut = still;
    const depth = atRow(FIGURE_BAND, shown.tile.y);
    this.figure = scene.add.sprite(0, 0, walkingPicture(scene, shown.gave), 0).setOrigin(0.5, FRIEND_MIDDLE_Y / PARTNER_FRAME).setDepth(depth);
    // In front of all three of them, wherever each stands.
    this.balls = [0.0003, 0.0002].map((over) => scene.add.image(0, 0, shown.ball.texture, shown.ball.frame).setDepth(depth + over));
    this.sparks = scene.add.graphics().setDepth(depth + 0.0004);
    sendForColours(scene, shown.gave);
    sendForColours(scene, shown.got);
    void audioManager.loadCries([shown.got.dexId]);
    this.draw();
  }

  /** The middle of whoever is there, or of the ball that is on its way to you. */
  public get at(): Point {
    const { figure, balls } = this;
    const last = [...balls].reverse().find((ball) => ball.visible) ?? balls[0];
    return figure.visible ? { x: figure.x, y: figure.y } : { x: last.x, y: last.y };
  }

  public update(deltaMs: number): void {
    this.ms += deltaMs;
    this.draw();
    if (!this.isThrown && this.ms >= THROWN_MS) {
      this.isThrown = true;
      audioManager.play('ballThrow');
    }
    if (!this.isOut && this.ms >= opensAt(this.shown.seat.comesBack)) {
      this.isOut = true;
      audioManager.play('sendOut');
      audioManager.play('cry', { species: this.shown.got.dexId });
    }
  }

  public destroy(): void {
    this.figure.destroy();
    this.balls.forEach((ball) => ball.destroy());
    this.sparks.destroy();
  }

  private draw(): void {
    const { tile, seat } = this.shown;
    const now = tradedAt(this.ms, seat);
    this.figure.setVisible(now.standing !== null);
    if (now.standing) {
      const { who, facing, pose, up, white } = now.standing;
      const feet = tile.y * TILE_SIZE + TILE_SIZE;
      this.figure
        .setTexture(walkingPicture(this.scene, this.shown[who]), partnerFrame(facing, pose))
        .setPosition(tile.x * TILE_SIZE + TILE_SIZE / 2, feet - (PARTNER_FEET_PIXEL_Y - FRIEND_MIDDLE_Y) - up);
      if (white) {
        this.figure.setTintFill(0xffffff);
      } else {
        this.figure.clearTint();
      }
    }
    this.balls.forEach((image, index) => {
      const ball = now.balls.at(index);
      image.setVisible(ball !== undefined);
      if (ball) {
        image.setPosition(ball.x + TILE_SIZE / 2, ball.y + TILE_SIZE / 2).setAngle(ball.quarterTurns * 90);
      }
    });
    this.sparks.clear();
    const middle = { x: seat.ground.x + TILE_SIZE / 2, y: seat.ground.y + TILE_SIZE / 2 + 1 };
    for (const { x, y, size, light } of now.sparks) {
      this.sparks.fillStyle(light ? SPARK_INKS.light : SPARK_INKS.deep, 1);
      this.sparks.fillRect(middle.x + x - Math.floor(size / 2), middle.y + y - Math.floor(size / 2), size, size);
    }
    if (now.passing) {
      const { x, y, size } = now.passing;
      this.sparks.fillStyle(SPARK_INKS.deep, 1).fillRect(x - size, y, size * 2 + 1, 1).fillRect(x, y - size, 1, size * 2 + 1);
      this.sparks.fillStyle(SPARK_INKS.light, 1).fillRect(x - 1, y - 1, 3, 3);
    }
  }
}
