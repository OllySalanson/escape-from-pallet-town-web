import type Phaser from 'phaser';
import { SPARK_INKS, type Point } from '../base/partnerSendOut';
import { chimeBits, CHIMES_MS, comingOff, goingOn, MACHINE_MIDDLE, type BallNow } from '../feel/joysBall';
import { MovePictures } from '../feel/MovePictures';

interface Pictures {
  /** The ball as it lies on a counter, and the little one the machine holds. */
  readonly ball: { readonly texture: string; readonly frame: string };
  readonly small: string;
  /** Over the counter and everybody at it. */
  readonly depth: number;
}

/** The partner as it stands, and the middle of the ball it goes into. */
export interface GoesIn {
  readonly x: number;
  readonly y: number;
  readonly texture: string;
  readonly frame: string | number;
}

/** Draws a partner going on JOY's machine, being mended there, and coming off it (`feel/joysBall.ts`). */
export class JoysBall {
  private readonly partner: Phaser.GameObjects.Image;
  private readonly ball: Phaser.GameObjects.Image;
  private readonly sparks: Phaser.GameObjects.Graphics;
  private readonly glints: MovePictures;
  private readonly pictures: Pictures;
  private chimesMs: number | null = null;
  private move: { readonly at: (ms: number) => BallNow | null; readonly sparksFrom: Point; ms: number } | null = null;

  public constructor(scene: Phaser.Scene, pictures: Pictures) {
    this.pictures = pictures;
    this.partner = scene.add.image(0, 0, pictures.small).setVisible(false).setDepth(pictures.depth);
    this.ball = scene.add.image(0, 0, pictures.small).setVisible(false).setDepth(pictures.depth + 0.0001);
    this.sparks = scene.add.graphics().setDepth(pictures.depth + 0.0002);
    this.glints = new MovePictures(scene, { depth: pictures.depth + 0.0003 });
  }

  /** From where it stands on to the machine. */
  public goesOn(figure: GoesIn, from: Point, to: Point): void {
    // Its own middle over the ball's, so it is into the ball that it goes.
    this.partner.setTexture(figure.texture, figure.frame);
    this.partner.setOrigin((from.x - figure.x) / this.partner.width, (from.y - figure.y) / this.partner.height).setPosition(from.x, from.y).setTintFill(0xffffff);
    this.move = { at: (ms) => goingOn(ms, from, to), sparksFrom: from, ms: 0 };
    this.draw();
  }

  public chimes(): void {
    this.chimesMs = 0;
  }

  public comesOff(from: Point, to: Point): void {
    this.move = { at: (ms) => comingOff(ms, from, to), sparksFrom: to, ms: 0 };
    this.draw();
  }

  public update(deltaMs: number): void {
    if (this.chimesMs !== null) {
      this.chimesMs += deltaMs;
      this.glints.show(chimeBits(this.chimesMs), MACHINE_MIDDLE, 1);
      if (this.chimesMs >= CHIMES_MS) {
        this.chimesMs = null;
      }
    }
    if (this.move) {
      this.move.ms += deltaMs;
      this.draw();
    }
  }

  public destroy(): void {
    this.partner.destroy();
    this.ball.destroy();
    this.sparks.destroy();
    this.glints.destroy();
  }

  private draw(): void {
    const now = this.move?.at(this.move.ms) ?? null;
    this.partner.setVisible(now !== null && now.partner !== null).setScale(now?.partner ?? 1);
    this.ball.setVisible(Boolean(now?.ball));
    if (now?.ball) {
      const { small, ball } = this.pictures;
      if (now.ball.small) {
        // Five pixels across, so its middle is a pixel and turning it shows nothing.
        this.ball.setTexture(small).setDisplayOrigin(2, 2).setAngle(0);
      } else {
        this.ball.setTexture(ball.texture, ball.frame).setOrigin(0.5, 0.5).setAngle(now.ball.quarterTurns * 90);
      }
      this.ball.setPosition(now.ball.x, now.ball.y);
    }
    this.sparks.clear();
    for (const spark of now?.sparks ?? []) {
      this.sparks.fillStyle(spark.light ? SPARK_INKS.light : SPARK_INKS.deep, 1);
      this.sparks.fillRect(this.move!.sparksFrom.x + spark.x - Math.floor(spark.size / 2), this.move!.sparksFrom.y + spark.y - Math.floor(spark.size / 2), spark.size, spark.size);
    }
    if (!now) {
      this.move = null;
    }
  }
}
