import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { followerTextureKey, PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, partnerFrame, type FollowerSpeciesId } from '../base/partner';
import { NOWHERE_MS, PACKING_TILE_MS, packingAt, type PackingNow } from '../feel/sentPacking';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, atRow } from './depths';
import { facingToward } from './guards';
import { starsRound } from './planetHat';

/** Laid flat it is this far over the ground, from the middle of it, and its head this far along. */
const BACK_UP = 9;
const HEAD_ALONG = 9;
/** Its stars over the ground, its head being on it. */
const STARS_UP = 13;
/**
 * What goes about on its belly is as long as the ground already, and laid flat it
 * was stood on its tail: it is turned over instead, its feet in the air. By the
 * row of its picture its back is on.
 */
const TURNS_OVER: Readonly<Partial<Record<FollowerSpeciesId, number>>> = { meowth: 14, weedle: 14, gastly: 7 };
/** Its legs going round where it stands, it kicks the ground up behind it this often. */
const KICKS_UP_MS = 60;
/** Fades over the last of the way out, should it still be in sight. */
const FADES_TILES = 2;

/** Draws a guard beaten, up and away (`feel/sentPacking.ts`). It is in nobody's way: nothing here is walked into. */
export class SentPackingView {
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly stars: Phaser.GameObjects.Graphics;
  private readonly options: {
    readonly species: FollowerSpeciesId;
    readonly at: GridPosition;
    readonly player: GridPosition;
    /** The way out, its own tile first. */
    readonly way: readonly GridPosition[];
    readonly raiseMark: (tile: GridPosition) => Phaser.GameObjects.Graphics;
    readonly kick: (from: GridPosition, to: GridPosition) => void;
  };
  private readonly sees: Direction;
  private mark: Phaser.GameObjects.Graphics | null = null;
  private ms = 0;
  private readAt: number | null = null;
  private doing: PackingNow['doing'] = 'flat';
  private kickedAt = 0;
  private reached = 0;

  public constructor(scene: Phaser.Scene, options: SentPackingView['options']) {
    this.options = options;
    this.sees = facingToward(options.at, options.player);
    // Turned over about its own middle, so it is placed by that throughout.
    this.sprite = scene.add.sprite(0, 0, followerTextureKey(options.species), partnerFrame('right', 0)).setOrigin(0.5, 0.5);
    this.stars = scene.add.graphics();
    this.draw(packingAt(0, null));
  }

  /** Its line has been read, or never was a line: off with it. */
  public read(): void {
    this.readAt ??= this.ms;
  }

  /** False once it is out of sight, with nothing of it left. */
  public update(deltaMs: number): boolean {
    this.ms += deltaMs;
    const now = packingAt(this.ms, this.readAt);
    if (now.doing !== this.doing) {
      this.becomes(now.doing);
    }
    const { way, kick } = this.options;
    const last = way.length - 1;
    if (now.doing === 'whirs' && last > 0 && this.ms - this.kickedAt >= KICKS_UP_MS) {
      this.kickedAt = this.ms;
      kick(way[0], way[1]);
    }
    if (last > 0 ? now.steps >= last : now.steps * PACKING_TILE_MS >= NOWHERE_MS) {
      this.destroy();
      return false;
    }
    if (last > 0 && now.doing === 'runs' && Math.floor(now.steps) >= this.reached) {
      const from = Math.floor(now.steps);
      this.reached = from + 1;
      kick(way[from], way[from + 1]);
    }
    this.draw(now);
    return true;
  }

  public destroy(): void {
    this.mark?.destroy();
    this.mark = null;
    this.stars.destroy();
    this.sprite.destroy();
  }

  private becomes(doing: PackingNow['doing']): void {
    this.doing = doing;
    if (doing === 'sees') {
      this.mark = this.options.raiseMark(this.options.at);
    }
    if (doing === 'runs') {
      this.mark?.destroy();
      this.mark = null;
      audioManager.play('flee');
    }
  }

  private draw(now: PackingNow): void {
    const { at, way } = this.options;
    const last = way.length - 1;
    const step = Math.min(Math.floor(now.steps), Math.max(0, last - 1));
    const [from, to] = last > 0 ? [way[step], way[step + 1]] : [at, at];
    const share = last > 0 ? now.steps - step : 0;
    const tile = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
    const middle = Math.round((tile.x + 0.5) * TILE_SIZE);
    const ground = Math.round((tile.y + 1) * TILE_SIZE) - now.lift;
    const heads = (now.doing === 'whirs' || now.doing === 'runs') && last > 0 ? facingToward(from, to) : this.sees;
    const back = now.onItsBack ? TURNS_OVER[this.options.species] : undefined;
    const isFlat = now.onItsBack && back === undefined;
    const over = isFlat ? BACK_UP : back !== undefined ? PARTNER_FRAME / 2 - 1 - back : PARTNER_FEET_PIXEL_Y - PARTNER_FRAME / 2;
    this.sprite
      // Its head to the left either way: laid flat, that is the picture of it looking right.
      .setFrame(partnerFrame(isFlat ? 'right' : back !== undefined ? 'left' : heads, now.pose))
      .setAngle(isFlat ? -90 : 0)
      .setFlipY(back !== undefined)
      .setPosition(middle, ground - over)
      .setDepth(atRow(FIGURE_BAND, tile.y));
    if (now.doing === 'runs') {
      this.sprite.setAlpha(last > 0 ? Math.min(1, (last - now.steps) / FADES_TILES) : 1 - Math.min(1, (now.steps * PACKING_TILE_MS) / NOWHERE_MS));
    }
    this.stars.clear();
    if (now.doing === 'flat') {
      this.drawStars({ x: middle - HEAD_ALONG, y: ground - STARS_UP });
    }
  }

  private drawStars(head: { readonly x: number; readonly y: number }): void {
    this.stars.setDepth(this.sprite.depth + 0.0003);
    for (const { x, y, behind } of starsRound(this.ms)) {
      const [left, top] = [head.x + x, head.y + y];
      this.stars.fillStyle(0x583808, 1).fillRect(left - 2, top - 1, 5, 3).fillRect(left - 1, top - 2, 3, 5);
      this.stars.fillStyle(behind ? 0xc89018 : 0xf8d848, 1).fillRect(left - 1, top, 3, 1).fillRect(left, top - 1, 1, 3);
    }
  }
}
