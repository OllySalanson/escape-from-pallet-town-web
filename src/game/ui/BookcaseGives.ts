import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { LIBRARY_PIECES, LIBRARY_SHEET_SOURCE } from '../base/librarySheet';
import { partnerFrame, PARTNER_FEET_PIXEL_Y, PARTNER_FRAME } from '../base/partner';
import type { Point } from '../base/partnerSendOut';
import { ARCH, CASE_PX, givesAt, GIVEN_MS, HITS_MS, LIGHT_MS, NOBODY_FROM_MS, shoveMeets, SHOVES, shovingAt, STANDS_OPEN_MS, SWUNG_PX, THUD_MS, type Grain } from '../feel/bookcaseGives';
import type { GridPosition } from '../movement/gridMovement';
import { atRow, FIGURE_BAND, FLOOR_FURNITURE_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { FRIEND_MIDDLE_Y } from './NewFriend';

const DUST_INK = 0xe8dcc0;
const LIGHT_INK = 0xf8d878;
/** Over all of the room behind until somebody finds the light: a lamp in there is in the case's own picture. */
const UNLIT_INK = 0x101020;
/** The light on the boards before the arch, a row of steps wider as it comes. */
const SPILL = [
  { out: 0, high: 5, alpha: 0.42 },
  { out: 3, high: 5, alpha: 0.3 },
  { out: 6, high: 6, alpha: 0.18 },
] as const;
/** A press this soon after the last of his words is the end of the one that read them. */
const LISTENS_MS = 180;

export interface BookcaseShown {
  /** The bookcase's top left tile. */
  readonly tile: GridPosition;
  readonly marlow: Phaser.GameObjects.Sprite;
  /** Whoever is at the player's heel: its walking picture, its number and where it stands on the ground, or null with nobody there. */
  readonly partner: { readonly texture: string; readonly dexId: number; readonly at: Point; hide(): void } | null;
  /** The player steps out of its way: `share` of a tile, on the move or not. */
  readonly steps: (share: number) => void;
}

/** Draws the library's end bookcase sticking, and giving (`feel/bookcaseGives.ts`). */
export class BookcaseGives {
  private readonly scene: Phaser.Scene;
  private readonly shown: BookcaseShown;
  private readonly still: boolean;
  private readonly left: number;
  private readonly top: number;
  private readonly marlowY: number;
  private readonly open: Phaser.GameObjects.Image;
  private readonly front: Phaser.GameObjects.Image;
  /** The room behind with its light on, and that light on the boards. */
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly light: Phaser.GameObjects.Graphics;
  private readonly it: Phaser.GameObjects.Sprite | null;
  private readonly dust: Phaser.GameObjects.Graphics;
  private ms = 0;
  private givesMs: number | null = null;

  public constructor(scene: Phaser.Scene, shown: BookcaseShown, still: boolean) {
    this.scene = scene;
    this.shown = shown;
    this.still = still;
    this.left = shown.tile.x * TILE_SIZE;
    this.top = shown.tile.y * TILE_SIZE;
    this.marlowY = shown.marlow.y;
    const { textureKey } = LIBRARY_SHEET_SOURCE.source;
    const depth = atRow(FIGURE_BAND, shown.tile.y);
    const piece = (name: 'wallCase' | 'secretCaseOpen'): string => {
      const { column, row, width, height } = LIBRARY_PIECES[name];
      const sheet = scene.textures.get(textureKey);
      if (!sheet.has(name)) {
        sheet.add(name, 0, column * TILE_SIZE, row * TILE_SIZE, width * TILE_SIZE, height * TILE_SIZE);
      }
      return name;
    };
    this.open = scene.add.image(this.left, this.top, textureKey, piece('secretCaseOpen')).setOrigin(0, 0).setDepth(depth).setVisible(false);
    // It hangs from its right, so that is the side that stays.
    this.front = scene.add.image(this.left + CASE_PX, this.top, textureKey, piece('wallCase')).setOrigin(1, 0).setDepth(depth + 0.0002).setVisible(false);
    this.glow = scene.add.graphics().setDepth(depth + 0.00005);
    this.light = scene.add.graphics().setDepth(FLOOR_FURNITURE_DEPTH + 0.01);
    this.it = shown.partner && scene.add.sprite(0, 0, shown.partner.texture, 0).setOrigin(0.5, FRIEND_MIDDLE_Y / PARTNER_FRAME).setVisible(false);
    this.dust = scene.add.graphics().setDepth(atRow(FIGURE_BAND, shown.tile.y + 3));
    if (shown.partner) {
      void audioManager.loadCries([shown.partner.dexId]);
    }
  }

  /** It has begun to give, and the player is watching. */
  public get isGiving(): boolean {
    return this.givesMs !== null;
  }

  /** Whether a press now is one to be through it. */
  public get listens(): boolean {
    return this.givesMs !== null && this.givesMs >= LISTENS_MS;
  }

  /** The last of his words has been read. */
  public gives(): void {
    this.givesMs = this.still ? GIVEN_MS - STANDS_OPEN_MS : this.shown.partner ? 0 : NOBODY_FROM_MS;
    this.shown.partner?.hide();
    this.drawGiving(this.still ? GIVEN_MS : this.givesMs);
  }

  /** False once it stands open and has been seen to. */
  public update(deltaMs: number): boolean {
    if (this.givesMs === null) {
      if (!this.still) {
        const was = this.ms;
        this.ms += deltaMs;
        for (let index = 0; index < SHOVES; index += 1) {
          if (was < shoveMeets(index) && this.ms >= shoveMeets(index)) {
            audioManager.play('landThud');
          }
        }
        this.drawShoving();
      }
      return true;
    }
    const was = this.givesMs;
    this.givesMs += deltaMs;
    this.sound(was, this.givesMs);
    this.drawGiving(this.still ? GIVEN_MS : this.givesMs);
    return this.givesMs < GIVEN_MS;
  }

  /** Pressed on: open, and whoever went through it in the doorway. */
  public straightThrough(): void {
    this.givesMs = GIVEN_MS;
    this.drawGiving(GIVEN_MS);
  }

  /** It could not be opened after all: as it was. */
  public destroy(): void {
    this.shown.marlow.setY(this.marlowY);
    for (const each of [this.open, this.front, this.glow, this.light, this.it, this.dust]) {
      each?.destroy();
    }
  }

  private sound(was: number, now: number): void {
    const passed = (at: number): boolean => was < at && now >= at;
    if (this.still) {
      return;
    }
    if (passed(HITS_MS)) {
      audioManager.play('barrierLifts');
      audioManager.play('arenaDoors');
      this.scene.cameras.main.shake(130, 0.0025);
    }
    if (this.shown.partner && passed(THUD_MS)) {
      audioManager.play('landThud');
    }
    if (passed(LIGHT_MS)) {
      audioManager.play('homeLight');
      if (this.shown.partner) {
        audioManager.play('cry', { species: this.shown.partner.dexId });
      }
    }
  }

  private drawShoving(): void {
    const { lean, shudder, dust } = shovingAt(this.ms);
    this.shown.marlow.setY(this.marlowY - lean);
    this.front.setVisible(shudder > 0).setX(this.left + CASE_PX + shudder);
    this.drawDust(dust);
  }

  private drawGiving(ms: number): void {
    const { partner, marlow, steps } = this.shown;
    const now = givesAt(ms, partner && { x: partner.at.x - this.left, y: partner.at.y - this.top });
    marlow.setY(this.marlowY - now.lean);
    steps(now.aside);
    this.open.setVisible(now.wide < CASE_PX);
    // Swung right in, the open bookcase's own picture has its edge.
    this.front.setVisible(now.wide < CASE_PX && now.wide > SWUNG_PX).setX(this.left + CASE_PX);
    this.front.setDisplaySize(now.wide, CASE_PX);
    this.it?.setVisible(now.it !== null);
    if (now.it) {
      const { x, y, up, facing, pose, isInside } = now.it;
      const depth = isInside ? atRow(FIGURE_BAND, this.shown.tile.y) + 0.0001 : atRow(FIGURE_BAND, this.shown.tile.y + 2) + (up > 0 ? 0.0005 : -0.0005);
      this.it
        ?.setFrame(partnerFrame(facing, pose))
        .setPosition(this.left + x, this.top + y - (PARTNER_FEET_PIXEL_Y - FRIEND_MIDDLE_Y) - up)
        .setDepth(depth);
    }
    this.glow.clear();
    this.light.clear();
    if (now.lit) {
      this.drawLight();
    } else if (now.wide < CASE_PX) {
      this.glow.fillStyle(UNLIT_INK, 0.82).fillRect(this.left + ARCH.x, this.top + ARCH.y, ARCH.wide, ARCH.high);
    }
    this.drawDust(now.dust);
  }

  private drawLight(): void {
    this.glow.fillStyle(LIGHT_INK, 0.34).fillRect(this.left + ARCH.x, this.top + ARCH.y, ARCH.wide, ARCH.high);
    let y = this.top + CASE_PX;
    for (const { out, high, alpha } of SPILL) {
      this.light.fillStyle(LIGHT_INK, alpha).fillRect(this.left + ARCH.x - out, y, ARCH.wide + out * 2, high);
      y += high;
    }
  }

  private drawDust(dust: readonly Grain[]): void {
    this.dust.clear().fillStyle(DUST_INK, 1);
    for (const { x, y, size } of dust) {
      this.dust.fillRect(this.left + x, this.top + y, size, size);
    }
  }
}
