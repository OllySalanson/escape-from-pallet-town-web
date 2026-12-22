import type Phaser from 'phaser';
import { MovePictures } from '../feel/MovePictures';
import type { Spot } from '../feel/ballThrow';
import { JOINED_MS, joining } from '../feel/caughtJoins';

const LIGHT = 0xffffff;
const RED = 0xe84838;
/** How much taller, and how much thinner, a whole jump for joy makes one. */
const TALLER = 0.1;
const THINNER = 0.05;

/** One of the two on your side: its picture, and where it stands. */
export interface Stood {
  readonly sprite: Phaser.GameObjects.Image;
  readonly seat: number;
  readonly ground: number;
  readonly scale: number;
}

/**
 * Draws the one just caught coming over to your side (`feel/caughtJoins.ts`),
 * on the time its scene hands it. The ball is the one that was thrown.
 */
export class JoinsYou {
  private ms: number;
  private opened = false;
  private readonly lay: Spot;
  private readonly opens: Spot;
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly pictures: MovePictures;
  private readonly ball: Phaser.GameObjects.Image;
  private readonly friend: Stood;
  private readonly partner: Stood | undefined;
  private readonly onOpen: () => void;

  constructor(
    scene: Phaser.Scene,
    parts: { readonly ball: Phaser.GameObjects.Image; readonly friend: Stood; readonly partner: Stood | undefined; readonly still: boolean; readonly onOpen: () => void },
  ) {
    this.ball = parts.ball;
    this.friend = parts.friend;
    this.partner = parts.partner;
    this.onOpen = parts.onOpen;
    this.lay = { x: this.ball.x, y: this.ball.y };
    this.opens = { x: this.friend.sprite.x, y: Math.round(this.friend.ground - 26 * this.friend.scale) };
    this.glow = scene.add.graphics().setDepth(3.1);
    this.pictures = new MovePictures(scene, { depth: 3.2 });
    this.ms = parts.still ? JOINED_MS : 0;
    this.draw();
  }

  update(deltaMs: number): void {
    if (this.ms < JOINED_MS) {
      this.ms += deltaMs;
      this.draw();
    }
  }

  private draw(): void {
    const now = joining(this.ms, this.lay, this.opens);
    this.ball.setVisible(now.ball !== null);
    if (now.ball) {
      this.ball.setPosition(now.ball.x, now.ball.y).setAngle(now.ball.angle);
    }
    this.friend.sprite.setVisible(now.friend !== null);
    if (now.friend) {
      if (!this.opened) {
        this.opened = true;
        this.onOpen();
      }
      this.stand(this.friend, now.friend.size, now.joy);
      if (now.friend.lit) {
        this.friend.sprite.setTintFill(LIGHT);
      } else {
        this.friend.sprite.clearTint();
      }
      if (this.partner) {
        this.stand(this.partner, 1, now.joy);
      }
    }
    this.glow.clear();
    now.light.forEach(({ x, y, size }, index) => this.glow.fillStyle(index % 4 === 0 ? RED : LIGHT, 1).fillRect(this.opens.x + x, this.opens.y + y, size, size));
    this.pictures.show(now.gold, { x: this.friend.sprite.x, y: this.friend.ground }, this.friend.scale);
  }

  /** Up from the ground, for the cut along the foot of a back picture must never leave the box. */
  private stand({ sprite, seat, ground, scale }: Stood, size: number, joy: number): void {
    const tall = size * (1 + TALLER * joy);
    sprite.setScale(scale * size * (1 - THINNER * joy), scale * tall).setY(ground - (ground - seat) * tall);
  }
}
