import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { GridPosition } from '../movement/gridMovement';
import { FIGURE_BAND, atRow } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { PIDGEY_DEX } from '../hub/pidgeyMission';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerTextureKey, partnerFrame } from './partner';
import { sendOutPose, SPARK_INKS } from './partnerSendOut';
import { goneAtMs, joyComesAtMs, landsAtMs, pidgeyAt, watchedAt, type PidgeyFlight } from './pidgeyFindsJoy';

/** Its shadow on the floor under it, as rows of pixels either side of its middle. */
const SHADOW_HALVES = [3, 4, 3] as const;
const SHADOW_INK = 0x101020;
const SHADOW_ALPHA = 0.35;
const BALL_BACK_MS = 260;

/** The PIDGEY out of its ball, out of the door and back again with JOY behind it (`pidgeyFindsJoy.ts`), a frame at a time on the scene's clock. */
export class PidgeyFindsJoyView {
  private readonly scene: Phaser.Scene;
  private readonly flight: PidgeyFlight;
  private readonly player: GridPosition;
  private readonly thrownFrom: { readonly x: number; readonly y: number };
  private readonly ball: Phaser.GameObjects.Image;
  private readonly burst: Phaser.GameObjects.Graphics;
  private readonly shadow: Phaser.GameObjects.Graphics;
  private readonly bird: Phaser.GameObjects.Sprite;
  private readonly joyComes: () => void;
  private elapsedMs = 0;

  public constructor(
    scene: Phaser.Scene,
    options: {
      readonly flight: PidgeyFlight;
      readonly player: GridPosition;
      readonly shiny: boolean;
      readonly ball: { readonly texture: string; readonly frame: string };
      /** She is in at the door. */
      readonly joyComes: () => void;
    },
  ) {
    const { flight, player, shiny, ball } = options;
    this.scene = scene;
    this.flight = flight;
    this.player = player;
    this.joyComes = options.joyComes;
    this.thrownFrom = { x: player.x * TILE_SIZE, y: player.y * TILE_SIZE - 4 };
    const own = followerTextureKey('pidgey', shiny);
    this.ball = scene.add.image(0, 0, ball.texture, ball.frame).setOrigin(0.5, 0.5);
    this.burst = scene.add.graphics();
    this.shadow = scene.add.graphics();
    this.bird = scene.add.sprite(0, 0, scene.textures.exists(own) ? own : followerTextureKey('pidgey'), partnerFrame('up', 0)).setOrigin(0, 0).setVisible(false);
    void audioManager.loadCries([PIDGEY_DEX]);
    this.draw();
  }

  public update(deltaMs: number): void {
    const was = this.elapsedMs;
    this.elapsedMs += deltaMs;
    const passed = (at: number): boolean => was < at && this.elapsedMs >= at;
    if (pidgeyAt(this.flight, was) === null && pidgeyAt(this.flight, this.elapsedMs) !== null) {
      audioManager.play('sendOut');
      audioManager.play('cry', { species: PIDGEY_DEX });
    }
    if (passed(goneAtMs(this.flight))) {
      audioManager.play('interiorLeave');
    }
    if (passed(joyComesAtMs(this.flight))) {
      audioManager.play('interiorEnter');
      this.joyComes();
    }
    if (passed(landsAtMs(this.flight))) {
      audioManager.play('cry', { species: PIDGEY_DEX });
    }
    this.draw();
  }

  /** What the view is in close on, in the hall's pixels. */
  public watched(): { readonly x: number; readonly y: number } {
    const { x, y } = watchedAt(this.flight, this.player, this.elapsedMs);
    return { x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE };
  }

  /** Back into its ball: it is the player's, and goes with them. */
  public goesBackIn(): void {
    audioManager.play('sendOut');
    this.shadow.clear();
    this.bird.setTintFill(0xffffff);
    this.scene.tweens.add({ targets: this.bird, alpha: 0, duration: BALL_BACK_MS, onComplete: () => this.destroy() });
  }

  public destroy(): void {
    this.ball.destroy();
    this.burst.destroy();
    this.shadow.destroy();
    this.bird.destroy();
  }

  private draw(): void {
    const { from } = this.flight;
    const thrown = sendOutPose(this.elapsedMs, this.thrownFrom, { x: from.x * TILE_SIZE, y: from.y * TILE_SIZE });
    this.ball.setVisible(thrown.ball !== null);
    if (thrown.ball) {
      this.ball
        .setPosition(thrown.ball.x + TILE_SIZE / 2, thrown.ball.y + TILE_SIZE / 2)
        .setAngle(thrown.ball.quarterTurns * 90)
        .setDepth(atRow(FIGURE_BAND, from.y + 0.5));
    }
    this.burst.clear().setDepth(atRow(FIGURE_BAND, from.y + 1.5));
    for (const spark of thrown.sparks) {
      this.burst.fillStyle(spark.light ? SPARK_INKS.light : SPARK_INKS.deep, 1);
      this.burst.fillRect(thrown.middle.x + spark.x - Math.floor(spark.size / 2), thrown.middle.y + spark.y - Math.floor(spark.size / 2), spark.size, spark.size);
    }
    const now = pidgeyAt(this.flight, this.elapsedMs);
    this.shadow.clear();
    this.bird.setVisible(now?.seen === true);
    if (!now?.seen) {
      return;
    }
    const [middle, feet] = [Math.round(now.x * TILE_SIZE) + TILE_SIZE / 2, Math.round((now.y + 1) * TILE_SIZE)];
    this.bird
      .setFrame(partnerFrame(now.facing, now.pose))
      .setPosition(middle - PARTNER_FRAME / 2, feet - PARTNER_FEET_PIXEL_Y - now.lift)
      .setDepth(atRow(FIGURE_BAND, now.y + (now.lift > 0 ? 1 : 0)));
    if (now.lift > 0) {
      this.shadow.setDepth(atRow(FIGURE_BAND, now.y) - 0.001).fillStyle(SHADOW_INK, SHADOW_ALPHA);
      SHADOW_HALVES.forEach((half, row) => this.shadow.fillRect(middle - half, feet - 3 + row, half * 2, 1));
    }
  }
}
