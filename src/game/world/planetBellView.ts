import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { MARKER_BAND, atRow } from './depths';
import {
  BELL_FRAMES,
  BELL_GOES_AT_MS,
  BELL_LANDS_AT_MS,
  BELL_SORRY,
  BELL_SORRY_FOR_MS,
  HOOKED_AT_MS,
  SORRY_AT_MS,
  bellFalling,
  bellGoing,
  bellShadow,
  bellStarFor,
  middleOf,
  ringing,
  ropeFrom,
} from './planetBell';
import { starPoints, type Spot } from './planetLaunch';
import { PLANET_NET_TEXTURE } from './planetNet';
import { seatWords, type PlanetEye } from './planetSightingView';

const ROPE = 0x38a070;
const ROPE_LINE = 0x143c30;
const SHADOW = 0x181020;
/** Its star, from his. */
export const ITS_STAR = { x: -16, y: 15 } as const;

export interface PlanetBellOptions {
  readonly tile: GridPosition;
  /** The bell's own picture, as it lies on the ground. */
  readonly icon: string;
  /** The net is on it: it is off the ground, as far as the raid is concerned. */
  readonly onHooked: () => void;
  /** It is back, and rings: what the raid has drawn there again, if nobody was stood there to catch it. */
  readonly onLanded: () => Phaser.GameObjects.Image | undefined;
}

export interface BellFrame {
  readonly ms: number;
  readonly passes: (at: number) => boolean;
  /** Where PLUTO is, while he is to be seen. */
  readonly hands: Spot | undefined;
  /** Where he goes out as a star, once they are let go of. */
  readonly hisStar: Spot | undefined;
  readonly still: boolean;
}

/** The bell TEAM PLANET very nearly got, as the raid draws it (`planetBell.ts`). `PlanetLaunchView` keeps its time. */
export class PlanetBellView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetBellOptions;
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly air: Phaser.GameObjects.Graphics;
  private readonly bagged: Phaser.GameObjects.Sprite;
  private readonly bell: Phaser.GameObjects.Image;
  private readonly lies: Spot;
  private readonly paintStar: (on: Phaser.GameObjects.Graphics, x: number, y: number, points: number) => void;
  private landed: Phaser.GameObjects.Image | undefined;
  private bubble: SpeechBubble | null = null;

  public constructor(scene: Phaser.Scene, options: PlanetBellOptions, depth: number, paintStar: (on: Phaser.GameObjects.Graphics, x: number, y: number, points: number) => void) {
    this.scene = scene;
    this.paintStar = paintStar;
    this.options = options;
    this.lies = middleOf(options.tile);
    this.ground = scene.add.graphics().setDepth(atRow(MARKER_BAND, options.tile.y) - 0.0001);
    this.air = scene.add.graphics().setDepth(depth - 0.001);
    this.bagged = scene.add.sprite(0, 0, PLANET_NET_TEXTURE, BELL_FRAMES.bagged).setOrigin(0.5, 0.5).setVisible(false);
    this.bell = scene.add.image(0, 0, options.icon).setDepth(depth).setVisible(false);
  }

  public get tile(): GridPosition {
    return this.options.tile;
  }

  public update(frame: BellFrame, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    const { ms, passes, hisStar } = frame;
    if (passes(HOOKED_AT_MS)) {
      audioManager.play('grassRustle');
      this.options.onHooked();
    }
    if (passes(BELL_GOES_AT_MS)) {
      audioManager.play('ledgeHop');
    }
    if (passes(SORRY_AT_MS)) {
      this.bubble = new SpeechBubble(this.scene).say(BELL_SORRY);
    }
    if (passes(BELL_LANDS_AT_MS)) {
      audioManager.play('landThud');
      audioManager.play('bellToll');
      this.landed = this.options.onLanded();
    }
    if (this.bubble && ms >= SORRY_AT_MS + BELL_SORRY_FOR_MS) {
      this.bubble.destroy();
      this.bubble = null;
    }
    this.draw(frame);
    if (this.bubble && hisStar) {
      seatWords(this.bubble, { x: hisStar.x - TILE_SIZE / 2, y: hisStar.y }, eye, clearOf);
    }
  }

  private draw({ ms, hands, hisStar, still }: BellFrame): void {
    const { lies } = this;
    this.ground.clear();
    this.air.clear();
    const star = hisStar ? { x: hisStar.x + ITS_STAR.x, y: hisStar.y + ITS_STAR.y } : lies;
    // Asked for less motion, it is in the net, and gone, and back.
    const going = still && ms >= BELL_GOES_AT_MS ? undefined : bellGoing(ms, lies, star);
    const falling = still ? undefined : bellFalling(ms, star, lies);
    const at = going ?? falling;
    this.bell.setVisible(at?.as === 'bell');
    this.bagged.setVisible(at !== undefined && at.as !== 'bell');
    if (at?.as === 'bell') {
      this.bell.setPosition(at.x, at.y);
    } else if (at) {
      this.bagged
        .setFrame(BELL_FRAMES[at.as])
        .setPosition(at.x, at.y)
        .setAngle(at.turn * 90)
        .setDepth(going && ms < BELL_GOES_AT_MS ? atRow(MARKER_BAND, this.options.tile.y) + 0.0002 : this.bell.depth);
    }
    if (going && hands && !still) {
      this.drawRope(ropeFrom(hands, { x: going.x, y: going.y - (going.as === 'bagged' ? 9 : 3) }, ms >= BELL_GOES_AT_MS));
    }
    const starred = bellStarFor(ms);
    if (!still && starred >= 0) {
      this.paintStar(this.air, star.x, star.y, Math.max(0, starPoints(starred) - 3));
    }
    const wide = still ? 0 : bellShadow(ms);
    if (wide > 0) {
      const y = lies.y + TILE_SIZE / 2 - 4;
      this.ground.fillStyle(SHADOW, 0.3).fillRect(lies.x - wide / 2, y, wide, 2).fillRect(lies.x - wide / 2 + 1, y - 1, wide - 2, 1).fillRect(lies.x - wide / 2 + 1, y + 2, wide - 2, 1);
    }
    this.ring(still ? undefined : ringing(ms));
  }

  private drawRope(pieces: readonly Spot[]): void {
    this.air.fillStyle(ROPE_LINE, 1);
    pieces.forEach(({ x, y }) => this.air.fillRect(x - 1, y - 1, 4, 4));
    this.air.fillStyle(ROPE, 1);
    pieces.forEach(({ x, y }) => this.air.fillRect(x, y, 2, 2));
  }

  /** BONG: it shakes where it stands, and the sound goes out either side of it for anybody who has theirs off. */
  private ring(now: ReturnType<typeof ringing>): void {
    if (this.landed?.active) {
      this.landed.setX(this.lies.x + (now?.swung ?? 0));
    }
    if (!now) {
      return;
    }
    for (const side of [-1, 1] as const) {
      for (const out of [now.out, now.out + 5]) {
        const x = this.lies.x + side * out - (side < 0 ? 2 : 0);
        this.air.fillStyle(SHADOW, 1).fillRect(x - 1, this.lies.y - 6, 4, 12);
        this.air.fillStyle(0xffffff, 1).fillRect(x, this.lies.y - 5, 2, 10);
      }
    }
  }

  public destroy(): void {
    this.bubble?.destroy();
    this.bubble = null;
    for (const thing of [this.ground, this.air, this.bagged, this.bell]) {
      thing.destroy();
    }
  }
}
