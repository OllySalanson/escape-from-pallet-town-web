import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { followerTextureKey, partnerFrame, PARTNER_FEET_PIXEL_Y, PARTNER_FRAME } from '../base/partner';
import { GIVES_AT_MS, goesOver, jumpsForJoy, LEAVES_HIM_MS } from '../feel/hisMankey';
import type { GridPosition } from '../movement/gridMovement';
import { atRow, FIGURE_BAND } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import type { Tantrum } from './Tantrum';

/** The sheet it is drawn from. */
export const HIS_MANKEY_SHEET = followerTextureKey('mankey');
const MANKEY = 56;
/** From its feet to the middle of what it holds up over its head. */
const HELD_UP = 18;
const POSE_MS = 180;

export interface MankeyHas {
  /** The picture of what it took off him, or null if it has given it already. */
  readonly belt: string | null;
  readonly still: boolean;
}

/** Draws RUFUS's own MANKEY giving his belt away, and then sitting on him (`feel/hisMankey.ts`). */
export class HisMankey {
  private readonly figure: Phaser.GameObjects.Sprite;
  private readonly belt: Phaser.GameObjects.Image | undefined;
  private readonly tile: GridPosition;
  private readonly him: Tantrum;
  private readonly still: boolean;
  private ms = 0;
  private gave: boolean;
  private overMs: number | null = null;
  private onHim: boolean;

  constructor(scene: Phaser.Scene, tile: GridPosition, him: Tantrum, { belt, still }: MankeyHas) {
    this.tile = tile;
    this.him = him;
    this.still = still;
    this.gave = belt === null;
    this.onHim = this.gave && him.flatFor !== null;
    this.figure = scene.add.sprite(0, 0, HIS_MANKEY_SHEET, partnerFrame('down', 0)).setOrigin(0.5, PARTNER_FEET_PIXEL_Y / PARTNER_FRAME);
    this.belt = belt === null ? undefined : scene.add.image(0, 0, belt);
    this.draw();
  }

  /** It has been seen with it: whoever won it may have it. */
  get gives(): boolean {
    return this.still || this.gave || this.ms >= GIVES_AT_MS;
  }

  /** Whoever won it has a hand out for it. */
  hurry(): void {
    this.ms = Math.max(this.ms, GIVES_AT_MS);
  }

  /** The middle of what it is holding up. */
  get hands(): { readonly x: number; readonly y: number } {
    return { x: this.figure.x, y: this.figure.y - HELD_UP };
  }

  /** It is sitting on him, and there is no more to see. */
  get sat(): boolean {
    return this.onHim;
  }

  /** It is on its way to whoever won it. */
  give(): void {
    this.gave = true;
  }

  /** `quiet` is that a box is up: it is heard, but not over somebody. */
  update(deltaMs: number, quiet: boolean): void {
    const was = this.ms;
    this.ms += deltaMs;
    if (was === 0 && !this.gave && !quiet) {
      audioManager.play('cry', { species: MANKEY });
    }
    if (this.overMs !== null) {
      this.overMs += deltaMs;
    } else if (this.gave && !this.onHim && (this.him.flatFor ?? -1) >= LEAVES_HIM_MS) {
      this.overMs = 0;
    }
    this.draw();
  }

  destroy(): void {
    this.figure.destroy();
    this.belt?.destroy();
  }

  private draw(): void {
    const from = { x: this.tile.x * TILE_SIZE + TILE_SIZE / 2, y: (this.tile.y + 1) * TILE_SIZE };
    const { back, tile: his } = this.him;
    if (this.overMs !== null) {
      const over = this.still ? null : goesOver(this.overMs, Math.hypot(his.x - this.tile.x, his.y - this.tile.y));
      if (over) {
        const at = { x: from.x + (back.x - from.x) * over.along, y: from.y + (back.y - from.y) * over.along };
        this.stand(Math.round(at.x), Math.round(at.y) - over.up, his.x < this.tile.x ? 'left' : 'right', atRow(FIGURE_BAND, Math.max(his.y, this.tile.y)) + 0.0003);
        return;
      }
      this.overMs = null;
      this.onHim = true;
      audioManager.play('bump', { loudness: 0.7 });
    }
    if (this.onHim) {
      this.stand(back.x, back.y, 'down', atRow(FIGURE_BAND, his.y) + 0.0003);
      return;
    }
    // Its arms are up in this one of its pictures, with or without anything in them.
    this.stand(from.x, from.y - (this.still || this.gave ? 0 : jumpsForJoy(this.ms)), 'down', atRow(FIGURE_BAND, this.tile.y));
    this.belt?.setVisible(!this.gave).setPosition(this.hands.x, this.hands.y).setDepth(this.figure.depth + 0.0001);
  }

  private stand(x: number, y: number, facing: 'down' | 'left' | 'right', depth: number): void {
    const pose = this.still ? 0 : Math.floor(this.ms / POSE_MS) % 2 === 0 ? 0 : 1;
    this.figure.setFrame(partnerFrame(facing, pose)).setPosition(x, y).setDepth(depth);
  }
}
