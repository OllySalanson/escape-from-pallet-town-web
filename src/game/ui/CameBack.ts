import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { partnerFrame, PARTNER_FEET_PIXEL_Y, PARTNER_FRAME } from '../base/partner';
import { cameBackAt, GONE_MS, HEARS_MS, LANDS_MS, LAST_OF_IT_MS, LEAPS_MS, type CameBackSeat } from '../feel/cameBack';
import { CHARACTER_FEET_PIXEL_Y, CHARACTER_FRAME_HEIGHT, getIdleFrame } from '../playerFrames';
import { atRow, FIGURE_BAND } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { FRIEND_MIDDLE_Y } from './NewFriend';
import { sendForColours, walkingPicture, type Trader } from './TradedAcross';

const HEART = ['.#.#.', '#####', '.###.', '..#..'];
const HEART_INK = 0xf0506e;
const DUST_INK = 0xf4ecd4;
/** Flat on your back you are this much nearer than you stood. */
const NEARER_PX = 4;
const SHADE_INK = 0x203018;

export interface CameBackShown {
  readonly who: Trader;
  readonly seat: CameBackSeat;
  /** The player as they stand there, put by while they are on their back. */
  readonly player: { readonly texture: string; setVisible(visible: boolean): unknown };
  /** It has landed on them. */
  readonly onLanding: () => void;
}

/** Draws a Pokemon coming home from THE DAY-CARE, over the fence and on to you (`feel/cameBack.ts`). */
export class CameBack {
  private readonly scene: Phaser.Scene;
  private readonly shown: CameBackShown;
  private readonly still: boolean;
  private readonly it: Phaser.GameObjects.Sprite;
  private readonly you: Phaser.GameObjects.Sprite;
  private readonly under: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;
  /** The depth of anything at your feet, and in front of all of you. */
  private readonly depth: number;
  private ms: number;
  private offMs: number | null = null;

  public constructor(scene: Phaser.Scene, shown: CameBackShown, still: boolean) {
    this.scene = scene;
    this.shown = shown;
    this.still = still;
    this.ms = still ? HEARS_MS : 0;
    this.depth = atRow(FIGURE_BAND, shown.seat.you.y / TILE_SIZE - 1);
    this.under = scene.add.graphics().setDepth(this.depth - 0.0001);
    this.you = scene.add.sprite(0, 0, shown.player.texture, getIdleFrame('down')).setDepth(this.depth + 0.0001).setVisible(false);
    this.it = scene.add.sprite(0, 0, walkingPicture(scene, shown.who), 0).setOrigin(0.5, FRIEND_MIDDLE_Y / PARTNER_FRAME);
    this.over = scene.add.graphics().setDepth(this.depth + 0.0004);
    sendForColours(scene, shown.who);
    void audioManager.loadCries([shown.who.dexId]);
    this.draw();
  }

  /** His second line: it is as good as there. */
  public lands(): void {
    if (!this.still) {
      this.ms = Math.max(this.ms, LANDS_MS - LAST_OF_IT_MS);
    }
  }

  /** It has all been read, and you get up. */
  public letsYouUp(): void {
    this.offMs ??= 0;
    this.draw();
  }

  /** Whether you are off your feet, when nothing hangs over your head: the harbour asks as it puts your mark up. */
  public get hasYouDown(): boolean {
    return this.you.visible;
  }

  /** False once it is in its ball, and nothing of this is left. */
  public update(deltaMs: number): boolean {
    const was = this.ms;
    if (this.offMs !== null) {
      this.offMs += deltaMs;
      if (this.still || this.offMs >= GONE_MS) {
        this.destroy();
        return false;
      }
    } else if (!this.still) {
      this.ms += deltaMs;
      this.sound(was);
    }
    this.draw();
    return true;
  }

  public destroy(): void {
    this.shown.player.setVisible(true);
    for (const each of [this.it, this.you, this.under, this.over]) {
      each.destroy();
    }
  }

  private sound(was: number): void {
    const passed = (at: number): boolean => was < at && this.ms >= at;
    if (passed(HEARS_MS)) {
      audioManager.play('cry', { species: this.shown.who.dexId });
    }
    if (passed(LEAPS_MS)) {
      audioManager.play('ledgeHop');
    }
    if (passed(LANDS_MS)) {
      audioManager.play('landThud');
      this.shown.onLanding();
    }
  }

  private draw(): void {
    const { seat, player } = this.shown;
    const now = cameBackAt(this.ms, seat, this.offMs);
    this.under.clear();
    this.over.clear();
    this.it.setVisible(now.it !== null);
    if (now.it) {
      const { x, y, up, facing, pose, white, isOver } = now.it;
      this.it
        .setTexture(walkingPicture(this.scene, this.shown.who), partnerFrame(facing, pose))
        .setPosition(x, y - (PARTNER_FEET_PIXEL_Y - FRIEND_MIDDLE_Y) - up)
        .setDepth(isOver ? this.depth + 0.0003 : atRow(FIGURE_BAND, y / TILE_SIZE - 1));
      if (white) {
        this.it.setTintFill(0xffffff);
      } else {
        this.it.clearTint();
      }
      if (up > 0 && now.you.is === 'up' && this.offMs === null) {
        this.under.fillStyle(SHADE_INK, 0.28).fillRect(x - 6, y - 3, 12, 3).fillRect(x - 4, y - 4, 8, 5);
      }
    }
    const isDown = now.you.is !== 'up';
    player.setVisible(!isDown);
    this.you.setVisible(isDown);
    if (now.you.is === 'on your heels') {
      this.you.setAngle(0).setPosition(seat.you.x + now.you.x, seat.you.y - CHARACTER_FEET_PIXEL_Y + CHARACTER_FRAME_HEIGHT / 2);
    } else if (isDown) {
      // On your back, your head to that side, in the middle of where you stood and in front of whoever is beside you.
      this.you.setAngle(seat.head * 90).setPosition(seat.you.x + now.you.x, seat.you.y - 8 + NEARER_PX);
    }
    this.over.fillStyle(DUST_INK, 1);
    for (const { x, y, size } of now.dust) {
      this.over.fillRect(x, y, size, size);
    }
    this.over.fillStyle(HEART_INK, 1);
    for (const heart of now.hearts) {
      HEART.forEach((row, down) => [...row].forEach((dot, across) => dot === '#' && this.over.fillRect(heart.x + across - 2, heart.y + down, 1, 1)));
    }
  }
}
