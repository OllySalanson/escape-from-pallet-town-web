import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { GridPosition } from '../movement/gridMovement';
import { thoughtOf, THOUGHT_HEIGHT } from '../ui/thoughtBubble';
import { FIGURE_BAND, SPEECH_DEPTH, atRow } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { PIDGEY_DEX } from '../hub/pidgeyMission';
import { BASE_SHEET_SOURCE } from './baseSheet';
import { BASE_PIECES } from './generated/basePieces';
import { FOLLOWER_ART } from './generated/followerArt';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerTextureKey, partnerFrame } from './partner';
import { sendOutPose, SPARK_INKS } from './partnerSendOut';
import type { PidgeyNow } from './pidgeyFindsJoy';

/** Its shadow on the floor under it, as rows of pixels either side of its middle. */
const SHADOW_HALVES = [3, 4, 3] as const;
const SHADOW_INK = 0x101020;
const SHADOW_ALPHA = 0.35;
const BALL_BACK_MS = 260;
/** Where a thought's tail is, in from its left side. */
const THOUGHT_TAIL_X = 6;
/** Higher than its hop, in pixels, and it is flying. */
const HOPS_NO_HIGHER = 5;

/** One Poké Ball off the base's own sheet, cut the first time it is wanted. */
export function oneBall(scene: Phaser.Scene): { readonly texture: string; readonly frame: string } {
  const { textureKey } = BASE_SHEET_SOURCE.source;
  const texture = scene.textures.get(textureKey);
  if (!texture.has('ball.one')) {
    const piece = BASE_PIECES['ball.one'];
    texture.add('ball.one', 0, piece.column * TILE_SIZE, piece.row * TILE_SIZE, piece.width * TILE_SIZE, piece.height * TILE_SIZE);
  }
  return { texture: textureKey, frame: 'ball.one' };
}

/**
 * The player's PIDGEY out of its ball and on the wing: the ball thrown, its
 * sparks, the bird and the shadow it leaves on the ground. Where it is and what it
 * is doing is somebody else's to say - in THE RAID ARENA, off to find JOY
 * (`pidgeyFindsJoyView.ts`), and out in the valley, showing the way home
 * (`world/pidgeyKnowsTheWayView.ts`).
 */
export class PidgeyFigure {
  private readonly scene: Phaser.Scene;
  private readonly thrownFrom: { readonly x: number; readonly y: number };
  private readonly thrownTo: GridPosition;
  private readonly aloft: number | undefined;
  private readonly ball: Phaser.GameObjects.Image;
  private readonly burst: Phaser.GameObjects.Graphics;
  private readonly shadow: Phaser.GameObjects.Graphics;
  private readonly bird: Phaser.GameObjects.Sprite;
  private thought: { readonly of: string; readonly bubble: Phaser.GameObjects.Container } | undefined;

  public constructor(
    scene: Phaser.Scene,
    options: {
      readonly shiny: boolean;
      /** Whoever throws its ball, and where it opens. */
      readonly from: GridPosition;
      readonly to: GridPosition;
      /** How deep it is drawn in the air, over whatever stands on the ground there. Left out, a row in front of the tile it is over. */
      readonly aloft?: number;
    },
  ) {
    const { shiny, from, to, aloft } = options;
    this.scene = scene;
    this.thrownFrom = { x: from.x * TILE_SIZE, y: from.y * TILE_SIZE - 4 };
    this.thrownTo = to;
    this.aloft = aloft;
    const ball = oneBall(scene);
    const own = followerTextureKey('pidgey', shiny);
    this.ball = scene.add.image(0, 0, ball.texture, ball.frame).setOrigin(0.5, 0.5);
    this.burst = scene.add.graphics();
    this.shadow = scene.add.graphics();
    this.bird = scene.add.sprite(0, 0, scene.textures.exists(own) ? own : followerTextureKey('pidgey'), partnerFrame('up', 0)).setOrigin(0, 0).setVisible(false);
    void audioManager.loadCries([PIDGEY_DEX]);
  }

  /** Its ball `thrownMs` after it was thrown, and the PIDGEY wherever it is now. */
  public draw(thrownMs: number, now: PidgeyNow | null): void {
    const to = this.thrownTo;
    const thrown = sendOutPose(thrownMs, this.thrownFrom, { x: to.x * TILE_SIZE, y: to.y * TILE_SIZE });
    this.ball.setVisible(thrown.ball !== null);
    if (thrown.ball) {
      this.ball
        .setPosition(thrown.ball.x + TILE_SIZE / 2, thrown.ball.y + TILE_SIZE / 2)
        .setAngle(thrown.ball.quarterTurns * 90)
        .setDepth(atRow(FIGURE_BAND, to.y + 0.5));
    }
    this.burst.clear().setDepth(atRow(FIGURE_BAND, to.y + 1.5));
    for (const spark of thrown.sparks) {
      this.burst.fillStyle(spark.light ? SPARK_INKS.light : SPARK_INKS.deep, 1);
      this.burst.fillRect(thrown.middle.x + spark.x - Math.floor(spark.size / 2), thrown.middle.y + spark.y - Math.floor(spark.size / 2), spark.size, spark.size);
    }
    this.shadow.clear();
    this.bird.setVisible(now?.seen === true);
    if (!now?.seen) {
      return;
    }
    const [middle, feet] = [Math.round(now.x * TILE_SIZE) + TILE_SIZE / 2, Math.round((now.y + 1) * TILE_SIZE)];
    this.bird
      .setFrame(partnerFrame(now.facing, now.pose))
      .setPosition(middle - PARTNER_FRAME / 2, feet - PARTNER_FEET_PIXEL_Y - now.lift)
      .setDepth(now.lift > HOPS_NO_HIGHER && this.aloft !== undefined ? this.aloft : atRow(FIGURE_BAND, now.y + (now.lift > 0 ? 1 : 0)));
    this.thought?.bubble.setPosition(middle - THOUGHT_TAIL_X, feet - PARTNER_FEET_PIXEL_Y - now.lift + FOLLOWER_ART.pidgey.topPixelY - THOUGHT_HEIGHT);
    if (now.lift > 0) {
      this.shadow.setDepth(atRow(FIGURE_BAND, now.y) - 0.001).fillStyle(SHADOW_INK, SHADOW_ALPHA);
      SHADOW_HALVES.forEach((half, row) => this.shadow.fillRect(middle - half, feet - 3 + row, half * 2, 1));
    }
  }

  /** The icon of what it is thinking of, seen over its head, or null. */
  public thinkOf(icon: string | null): void {
    if ((this.thought?.of ?? null) === icon) {
      return;
    }
    this.thought?.bubble.destroy();
    this.thought = icon === null ? undefined : { of: icon, bubble: thoughtOf(this.scene, icon, SPEECH_DEPTH).bubble };
  }

  /** Back into its ball: it is the player's, and goes with them. */
  public goesBackIn(): void {
    audioManager.play('sendOut');
    this.thinkOf(null);
    this.shadow.clear();
    this.bird.setTintFill(0xffffff);
    this.scene.tweens.add({ targets: this.bird, alpha: 0, duration: BALL_BACK_MS, onComplete: () => this.destroy() });
  }

  public destroy(): void {
    this.thinkOf(null);
    this.ball.destroy();
    this.burst.destroy();
    this.shadow.destroy();
    this.bird.destroy();
  }
}
