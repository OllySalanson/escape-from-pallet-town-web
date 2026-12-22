import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { followerTextureKey, partnerFrame, PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, type FollowerSpeciesId } from '../base/partner';
import { sendOutPose, SPARK_INKS, type Point } from '../base/partnerSendOut';
import { besideThem, TURNS_ROUND_MS, type Standing } from '../feel/newFriend';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { atRow, FIGURE_BAND } from '../world/depths';
import { TILE_SIZE } from '../worldMap';

/** From the top of its picture to the middle of the Pokemon in it, which stands at the foot of it. */
export const FRIEND_MIDDLE_Y = 22;

export interface FriendComesOut {
  readonly species: FollowerSpeciesId;
  readonly dexId: number;
  readonly ball: { readonly texture: string; readonly frame: string };
  /** The ball's top-left in the hands it leaves. */
  readonly from: Point;
  readonly tile: GridPosition;
  readonly them: Direction;
  readonly you: Direction;
}

/** Draws a Pokemon somebody is giving away, out of its ball beside them (`feel/newFriend.ts`). */
export class NewFriend {
  private readonly figure: Phaser.GameObjects.Sprite;
  private readonly ball: Phaser.GameObjects.Image;
  private readonly sparks: Phaser.GameObjects.Graphics;
  private readonly comes: FriendComesOut;
  private ms: number;
  private isOut: boolean;

  public constructor(scene: Phaser.Scene, comes: FriendComesOut, still: boolean) {
    this.comes = comes;
    this.ms = still ? TURNS_ROUND_MS + PARTNER_FRAME * 10 : 0;
    this.isOut = still;
    const depth = atRow(FIGURE_BAND, comes.tile.y);
    this.figure = scene.add.sprite(0, 0, followerTextureKey(comes.species), partnerFrame(comes.you, 0)).setOrigin(0.5, FRIEND_MIDDLE_Y / PARTNER_FRAME).setDepth(depth);
    this.ball = scene.add.image(0, 0, comes.ball.texture, comes.ball.frame).setDepth(depth + 0.0001);
    this.sparks = scene.add.graphics().setDepth(depth + 0.0002);
    void audioManager.loadCries([comes.dexId]);
    this.draw();
  }

  /** The middle of it, or of the ball it is still in. */
  public get at(): Point {
    const { figure, ball } = this;
    return figure.visible ? { x: figure.x, y: figure.y } : { x: ball.x, y: ball.y };
  }

  public update(deltaMs: number): void {
    this.ms += deltaMs;
    this.draw();
    if (!this.isOut && this.figure.visible) {
      this.isOut = true;
      audioManager.play('sendOut');
      audioManager.play('cry', { species: this.comes.dexId });
    }
  }

  public destroy(): void {
    this.figure.destroy();
    this.ball.destroy();
    this.sparks.destroy();
  }

  private draw(): void {
    const { from, tile, them, you } = this.comes;
    const pose = sendOutPose(this.ms, from, { x: tile.x * TILE_SIZE, y: tile.y * TILE_SIZE });
    this.ball.setVisible(pose.ball !== null);
    if (pose.ball) {
      this.ball.setPosition(pose.ball.x + TILE_SIZE / 2, pose.ball.y + TILE_SIZE / 2).setAngle(pose.ball.quarterTurns * 90);
    }
    this.sparks.clear();
    for (const spark of pose.sparks) {
      this.sparks.fillStyle(spark.light ? SPARK_INKS.light : SPARK_INKS.deep, 1);
      this.sparks.fillRect(pose.middle.x + spark.x - Math.floor(spark.size / 2), pose.middle.y + spark.y - Math.floor(spark.size / 2), spark.size, spark.size);
    }
    this.stand(besideThem(this.ms, them, you));
  }

  private stand(now: Standing | null): void {
    const { figure, comes: { tile } } = this;
    figure.setVisible(now !== null);
    if (!now) {
      return;
    }
    // Its feet where anybody's are who stands there.
    const feet = tile.y * TILE_SIZE + TILE_SIZE;
    figure.setFrame(partnerFrame(now.facing, now.pose)).setPosition(tile.x * TILE_SIZE + TILE_SIZE / 2, feet - (PARTNER_FEET_PIXEL_Y - FRIEND_MIDDLE_Y) - now.up);
    if (now.white) {
      figure.setTintFill(0xffffff);
    } else {
      figure.clearTint();
    }
  }
}
