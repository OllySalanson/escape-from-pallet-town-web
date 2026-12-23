import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { HOP_MS, PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, hopLift, partnerFrame } from '../base/partner';
import { OUT_OF_BALL_WHITE_MS, drawEmoteBubble } from '../base/partnerFigure';
import { SPARK_INKS, sendOutPose, sparksAt, type Point } from '../base/partnerSendOut';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, SPEECH_DEPTH, atRow } from './depths';
import { lookingAt } from './planetCat';
import {
  ANSWER_AT_MS,
  ASKS_AT_MS,
  EMPTY_BALL_SAYS,
  GLAD_AT_MS,
  GO_FOR_MS,
  HOME_AT_MS,
  OPENS_AT_MS,
  OPEN_BALL,
  OPEN_BALL_INKS,
  THROWN_AT_MS,
  TURN_AT_MS,
  ballBack,
  frightAt,
  type EmptyBallSpots,
} from './planetEmptyBall';
import { seatWords, type PlanetEye } from './planetSightingView';

/** The player's MEOWTH where it walks behind them, which is the partner's own figure (`base/partnerFigure.ts`). */
export interface MeowthAtTheHeel {
  readonly hop: () => void;
  readonly lookAt: (tile: GridPosition) => void;
  readonly glad: () => void;
}

export interface PlanetEmptyBallOptions {
  readonly spots: EmptyBallSpots;
  /** The two of them as they are drawn, hers then his: whoever moves them, moves them. */
  readonly people: () => readonly Phaser.GameObjects.Sprite[];
  /** The player's own MEOWTH: the sheet it walks on, or already at their heel, where it does something of its own. None, and it is at home. */
  readonly theirs: { readonly sheet: string } | { readonly at: GridPosition; readonly heel: MeowthAtTheHeel } | undefined;
  readonly player: () => GridPosition;
  /** Whoever may be about to stand where it is. */
  readonly comingAt: () => readonly (GridPosition | null | undefined)[];
  /** The picture of a shut ball. */
  readonly ball: string;
  /** They have seen it. */
  readonly onFright: () => void;
  /** The browser asks for reduced motion: nothing flies, and nothing hops. */
  readonly still: boolean;
}

/** VENUS's ball with nothing in it, as the raid draws it (`planetEmptyBall.ts`). */
export class PlanetEmptyBallView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetEmptyBallOptions;
  private readonly shut: Phaser.GameObjects.Image;
  private readonly open: Phaser.GameObjects.Graphics;
  private readonly sparks: Phaser.GameObjects.Graphics;
  /** The player's MEOWTH, if it had to come out for this. */
  private readonly theirs: Phaser.GameObjects.Sprite | undefined;
  private emote: Phaser.GameObjects.Graphics | undefined;
  private bubble: SpeechBubble | null = null;
  private speaker = 0;
  private ms = 0;
  /** When it went home, if it was before its time: somebody stood where it was. */
  private wentMs: number | undefined;

  public constructor(scene: Phaser.Scene, options: PlanetEmptyBallOptions) {
    this.scene = scene;
    this.options = options;
    const { ball, beside } = options.spots;
    // Over what she is shouting, which is over her head, and so is the way it goes.
    this.shut = scene.add.image(0, 0, options.ball).setOrigin(0.5, 0.5).setDepth(SPEECH_DEPTH + 0.001).setVisible(false);
    this.open = scene.add.graphics().setDepth(atRow(FIGURE_BAND, ball.y) - 0.001).setPosition(ball.x * TILE_SIZE, ball.y * TILE_SIZE).setVisible(false);
    OPEN_BALL.forEach((row, y) =>
      [...row].forEach((ink, x) => {
        if (ink !== '.') {
          this.open.fillStyle(OPEN_BALL_INKS[ink], 1).fillRect(x, y, 1, 1);
        }
      }),
    );
    this.sparks = scene.add.graphics().setDepth(atRow(FIGURE_BAND, Math.max(ball.y, beside?.y ?? ball.y) + 1.5));
    if (options.theirs && 'sheet' in options.theirs && beside) {
      this.theirs = scene.add.sprite(0, 0, options.theirs.sheet, 0).setOrigin(0, 0).setDepth(atRow(FIGURE_BAND, beside.y)).setVisible(false);
    }
  }

  /** Where the two of them look: at the ball, and then at what has come out beside the player. */
  public looksAt(): GridPosition {
    return this.ms >= TURN_AT_MS ? this.answeredFrom() ?? this.options.player() : this.ms >= THROWN_AT_MS ? this.options.spots.ball : this.options.player();
  }

  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return this.theirs?.visible ? [this.theirs] : [];
  }

  /** Whether the two of them are still at it, and have seen nothing. */
  public get waiting(): boolean {
    return this.ms < frightAt(this.options.theirs !== undefined);
  }

  /** Whether the street hushes for it. */
  public get playing(): boolean {
    return this.waiting || this.emote !== undefined;
  }

  public get gone(): boolean {
    const { theirs } = this.options;
    if (this.waiting || (theirs && 'heel' in theirs && this.ms <= GLAD_AT_MS)) {
      return false;
    }
    return this.bubble === null && (this.theirs === undefined || (this.wentMs !== undefined && sparksAt(this.ms - this.wentMs).length === 0)) && !this.shut.visible;
  }

  public update(deltaMs: number, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    const before = this.ms;
    this.ms += deltaMs;
    const passes = (at: number): boolean => before <= at && this.ms > at;
    if (passes(0)) {
      this.say(0, EMPTY_BALL_SAYS.go);
    }
    if (passes(THROWN_AT_MS)) {
      audioManager.play('ballThrow');
    }
    if (passes(OPENS_AT_MS)) {
      audioManager.play('ballOpen');
    }
    if (passes(GO_FOR_MS)) {
      this.hush();
    }
    if (passes(ASKS_AT_MS)) {
      this.say(0, EMPTY_BALL_SAYS.where);
    }
    if (passes(ANSWER_AT_MS)) {
      this.answer();
    }
    const fright = frightAt(this.options.theirs !== undefined);
    if (passes(fright)) {
      this.hush();
      audioManager.play('ballClick');
      this.options.onFright();
    }
    this.drawBall(fright);
    this.moveTheirs(passes);
    if (this.bubble) {
      seatWords(this.bubble, this.standsAt(this.speaker), eye, clearOf);
    }
  }

  /** MEOWTH comes out of a ball there is something in; or PLUTO says what he should have said. */
  private answer(): void {
    const { theirs } = this.options;
    if (!theirs) {
      this.say(1, EMPTY_BALL_SAYS.movedOut);
      return;
    }
    if ('heel' in theirs) {
      theirs.heel.hop();
    } else {
      audioManager.play('sendOut');
    }
  }

  private answeredFrom(): GridPosition | undefined {
    const { theirs, spots } = this.options;
    return theirs && ('at' in theirs ? theirs.at : spots.beside);
  }

  private standsAt(who: number): { readonly x: number; readonly y: number } {
    const people = this.options.people();
    return people[who] ?? people[0] ?? { x: this.options.spots.ball.x * TILE_SIZE, y: this.options.spots.ball.y * TILE_SIZE };
  }

  /** Her hand, for the top left of a ball in it. */
  private hand(): Point {
    const { x, y } = this.standsAt(0);
    return { x, y: y + 6 };
  }

  private drawBall(fright: number): void {
    const { ball } = this.options.spots;
    const lies = { x: ball.x * TILE_SIZE, y: ball.y * TILE_SIZE };
    this.sparks.clear();
    const opened = this.ms >= OPENS_AT_MS;
    this.open.setVisible(opened && this.ms < fright);
    if (opened) {
      const back = this.options.still ? undefined : this.ms >= fright ? ballBack(this.ms - fright, lies, this.hand()) : undefined;
      this.shut.setVisible(back !== undefined).setAngle(0);
      if (back) {
        this.shut.setPosition(back.x + TILE_SIZE / 2, back.y + TILE_SIZE / 2);
      }
      this.drawSparks({ x: lies.x + TILE_SIZE / 2, y: lies.y + TILE_SIZE / 2 }, this.ms - OPENS_AT_MS);
      return;
    }
    const pose = sendOutPose(this.ms - THROWN_AT_MS, this.hand(), lies).ball;
    this.shut.setVisible(this.ms >= THROWN_AT_MS && !this.options.still && pose !== null);
    if (pose) {
      this.shut.setPosition(pose.x + TILE_SIZE / 2, pose.y + TILE_SIZE / 2).setAngle(pose.quarterTurns * 90);
    }
  }

  private drawSparks(middle: Point, sinceMs: number): void {
    if (this.options.still) {
      return;
    }
    for (const spark of sparksAt(sinceMs)) {
      this.sparks.fillStyle(spark.light ? SPARK_INKS.light : SPARK_INKS.deep, 1).fillRect(middle.x + spark.x - Math.floor(spark.size / 2), middle.y + spark.y - Math.floor(spark.size / 2), spark.size, spark.size);
    }
  }

  /** Out, a hop, and a long look at the pair of them; and once they are off, a smile at the player and home. */
  private moveTheirs(passes: (at: number) => boolean): void {
    const { theirs: sprite, options } = this;
    const theirTile = (): GridPosition => ({ x: Math.floor((this.standsAt(0).x + TILE_SIZE / 2) / TILE_SIZE), y: Math.floor((this.standsAt(0).y + TILE_SIZE) / TILE_SIZE) });
    if (options.theirs && 'heel' in options.theirs) {
      if (this.ms >= ANSWER_AT_MS && this.ms < GLAD_AT_MS) {
        options.theirs.heel.lookAt(theirTile());
      } else if (passes(GLAD_AT_MS)) {
        options.theirs.heel.glad();
      }
      return;
    }
    const at = options.spots.beside;
    if (!sprite || !at) {
      return;
    }
    const middle = { x: (at.x + 0.5) * TILE_SIZE, y: (at.y + 0.5) * TILE_SIZE };
    if (this.wentMs !== undefined) {
      this.drawSparks(middle, this.ms - this.wentMs);
      return;
    }
    if (this.ms < ANSWER_AT_MS) {
      return;
    }
    const out = this.ms - ANSWER_AT_MS;
    if (this.ms >= HOME_AT_MS || (out > HOP_MS && options.comingAt().some((each) => each?.x === at.x && each.y === at.y))) {
      this.wentMs = this.ms;
      this.emote?.destroy();
      this.emote = undefined;
      sprite.setVisible(false);
      audioManager.play('ballClick');
      return;
    }
    if (passes(GLAD_AT_MS)) {
      this.emote = drawEmoteBubble(this.scene, 'happy');
      audioManager.play('partnerHappy');
    }
    const glad = this.ms >= GLAD_AT_MS;
    const facing: Direction = lookingAt(at, glad ? options.player() : theirTile());
    const lift = options.still ? 0 : hopLift(glad ? this.ms - GLAD_AT_MS : out);
    const [x, y] = [Math.round(middle.x - PARTNER_FRAME / 2), (at.y + 1) * TILE_SIZE - PARTNER_FEET_PIXEL_Y];
    sprite.setVisible(true).setPosition(x, y - lift).setFrame(partnerFrame(facing, 0));
    if (out < OUT_OF_BALL_WHITE_MS) {
      sprite.setTintFill(0xffffff);
    } else {
      sprite.clearTint();
    }
    this.drawSparks(middle, out);
    this.emote?.setPosition(Math.round(middle.x) - 5, y - lift - 8);
  }

  private say(who: number, words: string): void {
    this.hush();
    this.speaker = who;
    this.bubble = new SpeechBubble(this.scene).say(words);
  }

  private hush(): void {
    this.bubble?.destroy();
    this.bubble = null;
  }

  public destroy(): void {
    this.hush();
    this.emote?.destroy();
    this.theirs?.destroy();
    for (const drawn of [this.shut, this.open, this.sparks]) {
      drawn.destroy();
    }
  }
}
