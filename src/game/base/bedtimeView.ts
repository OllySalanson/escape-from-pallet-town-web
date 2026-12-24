import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { awakeAt, CAUGHT_UP_MS, dreamAt, HOP_MS, hopAt, inBedAt, NODS_OFF_MS, PARTNER_AFTER_MS, smallZedsAt, UP_AFTER_MS, WAKES_AFTER_MS, WORDS_AT_MS, type Hop } from '../feel/bedtime';
import { addSheet, sheetPixels } from '../look/lookTexture';
import type { GridPosition } from '../movement/gridMovement';
import { CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH, CHARACTER_SHEET_COLUMNS, getIdleFrame, getWalkFrames } from '../playerFrames';
import { drawGlyph, glyphHeight, Z } from '../ui/pixelGlyphs';
import { atRow, FIGURE_BAND, HARBOUR_CLOUD_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { eyesShut, withoutShadow } from './eyesShut';
import { HOME_PIECES } from './generated/homePieces';
import { HOME_SHEET_SOURCE } from './homeSheet';
import { drawEmoteBubble } from './partnerFigure';

/** Where the bed is drawn on its own piece, from the piece's top left: `frlg-home.png`. */
const COVERS = { x: 12, y: 24, width: 24, height: 20 } as const;
const COVERS_FRAME = 'home.bed.covers';
const PILLOW_X = 24;
/** The chin of a figure is this far down its frame, and lies where the covers begin. */
const CHIN_Y = 18;
/** Where a partner's feet are, asleep on the player's. */
const PARTNER_FEET_Y = 42;
/** Somebody taller than this stays on the floor: a CHARMANDER fits, a CHARIZARD does not. */
export const FITS_ON_THE_BED = 18;

const NIGHT_INK = 0x0a1030;
const NIGHT = 0.6;
const ROOM_AROUND = 64;
const NIGHT_DEPTH = HARBOUR_CLOUD_DEPTH;

/** The dream, from the bed's top left: beside it and no higher, for the words are over the wall on a laptop and under the bed on a phone. */
const DREAM = { x: 61, y: -5, width: 80, height: 46 } as const;
const PUFF_AT = [
  { x: 37, y: 15, radius: 1.5 },
  { x: 42, y: 12, radius: 2.5 },
  { x: 50, y: 11, radius: 3.5 },
] as const;
const DREAM_INK = 0x303848;
const DREAM_PAPER = 0xfdf6e3;
/** Its edge, in lumps: how far along and down it, of its size, and how big. */
const LUMPS = [0.12, 0.31, 0.5, 0.69, 0.88] as const;
const LUMP = 9;
/** What is dreamed about is inside this much of an edge. */
const EDGE = 5;
/** Swollen for this much of its popping, and then it is these bits of itself, thrown out from where its edge was. */
const SWELLS = 0.2;
const BITS = 12;
const BITS_GO = 11;

/** A partner goes in at the foot, and never over the face on the pillow. */
const PARTNER_LIFTS = 0.4;
/** The mark is beside the head: over it is where the words are, on a laptop. */
const FRIGHT = { x: 15, y: -4 } as const;

/** What there is to dream of: `texture` and its first frames are whoever runs after the player. */
export interface DreamOf {
  readonly chasedBy: { readonly texture: string; readonly columns: number } | null;
}

export interface Bedtime {
  /** The bed's own tile, the top left of its three by three. */
  readonly bed: GridPosition;
  /** The player as they stand, and what they are drawn from. */
  readonly player: Phaser.GameObjects.Sprite;
  readonly texture: string;
  /** The partner, if it is at their heel and small enough to come too. */
  readonly partner: { readonly figure: Phaser.GameObjects.Sprite; readonly tile: GridPosition; hide(away: boolean): void } | null;
  readonly dream: DreamOf;
  /** Asked for less motion. */
  readonly still: boolean;
}

type Rect = readonly [colour: number, x: number, y: number, width: number, height: number];

/**
 * The player asleep in their own bed, and what they dream (`feel/bedtime.ts`):
 * their own figure and their partner's out of sight, and copies of them in it.
 */
export class BedtimeView {
  private readonly shown: Bedtime;
  private readonly player: Phaser.GameObjects.Sprite;
  private readonly partner: Phaser.GameObjects.Sprite | null;
  private readonly covers: Phaser.GameObjects.Image;
  private readonly body: Phaser.GameObjects.Graphics;
  private readonly night: Phaser.GameObjects.Rectangle;
  private readonly zeds: Phaser.GameObjects.Graphics;
  private readonly dream: Phaser.GameObjects.Container;
  private readonly cloud: Phaser.GameObjects.Graphics;
  private readonly puffs: Phaser.GameObjects.Graphics;
  private readonly runner: Phaser.GameObjects.Sprite;
  private readonly chaser: Phaser.GameObjects.Sprite | null;
  private readonly asleepTexture: string;
  private readonly left: number;
  private readonly top: number;
  private fright: Phaser.GameObjects.Graphics | null = null;
  private ms = 0;
  private dreamMs: number | null = null;
  private readMs: number | null = null;
  private awakeMs: number | null = null;
  /** Since they began to get up, or null for still in it. */
  private upMs: number | null = null;
  private wantsUp = false;

  public constructor(scene: Phaser.Scene, shown: Bedtime) {
    this.shown = shown;
    const { bed, texture } = shown;
    this.left = bed.x * TILE_SIZE;
    this.top = bed.y * TILE_SIZE;
    const depth = atRow(FIGURE_BAND, bed.y + 2);
    this.asleepTexture = asleepTexture(scene, texture);
    this.player = scene.add.sprite(shown.player.x, shown.player.y, texture, getIdleFrame('down')).setOrigin(0, 0).setDepth(depth + 0.0001);
    this.body = scene.add.graphics().setDepth(depth + 0.0003);
    this.covers = scene.add.image(this.left + COVERS.x, this.top + COVERS.y, HOME_SHEET_SOURCE.source.textureKey, coversFrame(scene)).setOrigin(0, 0).setDepth(depth + 0.0002);
    const { partner } = shown;
    this.partner = partner && scene.add.sprite(partner.figure.x, partner.figure.y, partner.figure.texture.key, partner.figure.frame.name).setOrigin(partner.figure.originX, partner.figure.originY).setDepth(depth + 0.0004);
    this.night = scene.add
      .rectangle(-ROOM_AROUND, -ROOM_AROUND, scene.cameras.main.width + ROOM_AROUND * 4, scene.cameras.main.height + ROOM_AROUND * 4, NIGHT_INK, 1)
      .setOrigin(0, 0)
      .setDepth(NIGHT_DEPTH)
      .setAlpha(0);
    this.zeds = scene.add.graphics().setDepth(NIGHT_DEPTH + 0.001);
    this.puffs = scene.add.graphics().setDepth(NIGHT_DEPTH + 0.002);
    this.cloud = scene.add.graphics();
    const { chasedBy } = shown.dream;
    this.runner = scene.add.sprite(0, 0, chasedBy ? texture : shadowlessTexture(scene, texture), getIdleFrame('right')).setOrigin(0, 0);
    this.chaser = chasedBy && scene.textures.exists(chasedBy.texture) ? scene.add.sprite(0, 0, chasedBy.texture, getIdleFrame('right', chasedBy.columns)).setOrigin(0, 0) : null;
    this.dream = scene.add
      .container(this.left + DREAM.x + DREAM.width / 2, this.top + DREAM.y + DREAM.height / 2, this.chaser ? [this.cloud, this.chaser, this.runner] : [this.cloud, this.runner])
      .setDepth(NIGHT_DEPTH + 0.003)
      .setVisible(false);
    shown.player.setVisible(false);
    partner?.hide(true);
    if (!shown.still) {
      audioManager.play('ledgeHop');
    }
    this.draw();
  }

  /** Still on the way into it: a press now is one to be there. */
  public get isGettingIn(): boolean {
    return !this.shown.still && this.ms < WORDS_AT_MS;
  }

  /** Pressed on: in, with the covers up. */
  public straightIn(): void {
    this.ms = Math.max(this.ms, WORDS_AT_MS);
    this.draw();
  }

  /** The line that says what it was has gone up. */
  public dreams(): void {
    this.dreamMs ??= 0;
  }

  /** The last of the words: up they get, once they are awake. */
  public getsUp(): void {
    this.wakes();
    this.wantsUp = true;
  }

  /** `hasReadOfWaking` is whether the words have got as far as waking up. False once they are on their feet. */
  public update(deltaMs: number, hasReadOfWaking: boolean): boolean {
    const was = this.ms;
    this.ms += deltaMs;
    if (!this.shown.still && was < HOP_MS && this.ms >= HOP_MS) {
      audioManager.play('landThud', { loudness: 0.5 });
    }
    if (this.dreamMs !== null) {
      this.dreamMs += deltaMs;
    }
    if (hasReadOfWaking && this.dreamMs !== null) {
      this.readMs = (this.readMs ?? 0) + deltaMs;
      if (this.readMs >= WAKES_AFTER_MS) {
        this.wakes();
      }
    }
    if (this.awakeMs !== null) {
      this.awakeMs += deltaMs;
      if (this.wantsUp && this.awakeMs >= UP_AFTER_MS) {
        if (this.upMs === null && !this.shown.still) {
          audioManager.play('ledgeHop');
        }
        this.upMs = (this.upMs ?? 0) + deltaMs;
        if (this.shown.still || this.upMs >= HOP_MS + (this.partner ? PARTNER_AFTER_MS : 0)) {
          this.destroy();
          return false;
        }
      }
    }
    this.draw();
    return true;
  }

  /** Over, or cut short: the player and their partner are where they were stood. */
  public destroy(): void {
    this.shown.player.setVisible(true);
    this.shown.partner?.hide(false);
    this.fright?.destroy();
    for (const each of [this.player, this.partner, this.covers, this.body, this.night, this.zeds, this.puffs, this.dream]) {
      each?.destroy();
    }
  }

  private wakes(): void {
    if (this.awakeMs !== null) {
      return;
    }
    this.awakeMs = 0;
    audioManager.play('trainerSpotted');
    this.fright = drawEmoteBubble(this.player.scene, 'exclaim').setDepth(NIGHT_DEPTH + 0.004);
  }

  private draw(): void {
    const { still } = this.shown;
    const lying = inBedAt(still ? Math.max(this.ms, NODS_OFF_MS) : this.ms);
    const awake = this.awakeMs === null ? null : still ? { popped: 1, night: 0, startle: 0 } : awakeAt(this.awakeMs);
    this.night.setAlpha(NIGHT * (still ? 1 : lying.night) * (awake?.night ?? 1));
    this.drawPlayer(still ? { share: 1, lift: 0 } : lying.player, lying.eyesShut && !awake, awake?.startle ?? 0);
    this.drawCovers(awake ? 1 - (this.upMs === null ? 0.35 : 1) : lying.covers, still || awake ? 0 : lying.breath);
    this.drawPartner(lying.partner, awake?.startle ?? 0);
    this.zeds.clear();
    if (!awake && this.dreamMs === null && lying.asleepMs !== null) {
      this.drawZeds(still ? 1900 : lying.asleepMs);
    }
    this.drawDream(awake?.popped ?? 0);
  }

  private drawPlayer(hop: Hop, isAsleep: boolean, startle: number): void {
    const { player } = this.shown;
    const pillow = { x: this.left + PILLOW_X - CHARACTER_FRAME_WIDTH / 2, y: this.top + COVERS.y - CHIN_Y };
    const back = this.upMs === null ? 0 : hopAt(this.upMs).share;
    const share = hop.share * (1 - back);
    const lift = this.upMs === null ? hop.lift : hopAt(this.upMs).lift;
    this.player
      .setTexture(isAsleep ? this.asleepTexture : player.texture.key, isAsleep && this.asleepTexture !== player.texture.key ? 0 : getIdleFrame('down'))
      .setPosition(Math.round(player.x + (pillow.x - player.x) * share), Math.round(player.y + (pillow.y - player.y) * share) - lift - startle);
    this.fright?.setPosition(this.player.x + FRIGHT.x, this.player.y + FRIGHT.y).setVisible(this.upMs === null);
  }

  private drawCovers(up: number, breath: number): void {
    const height = Math.round(COVERS.height * up);
    this.covers.setCrop(0, COVERS.height - height, COVERS.width, height).setVisible(height > 0);
    this.body.clear();
    if (height < COVERS.height) {
      return;
    }
    // Somebody under them: the shade down either side, wider as they breathe in.
    this.body.fillStyle(0xc4d4dc, 1);
    this.body.fillRect(this.left + PILLOW_X - 6 - breath, this.top + COVERS.y + 7, 1, 10);
    this.body.fillRect(this.left + PILLOW_X + 5 + breath, this.top + COVERS.y + 7, 1, 10);
  }

  private drawPartner(hop: Hop, startle: number): void {
    const { partner } = this.shown;
    if (!partner || !this.partner) {
      return;
    }
    const { figure, tile } = partner;
    const to = { x: this.left + PILLOW_X - (tile.x + 0.5) * TILE_SIZE, y: this.top + PARTNER_FEET_Y - ((tile.y + 1) * TILE_SIZE - 2) };
    const up = this.upMs === null ? null : hopAt(this.upMs - PARTNER_AFTER_MS);
    const share = this.shown.still ? 1 : hop.share * (1 - (up?.share ?? 0));
    const lift = this.shown.still ? 0 : Math.round((up?.lift ?? hop.lift) * PARTNER_LIFTS);
    this.partner.setPosition(Math.round(figure.x + to.x * share), Math.round(figure.y + to.y * share) - lift - startle);
  }

  private drawZeds(ms: number): void {
    for (const { x, y, size, alpha } of smallZedsAt(ms)) {
      drawGlyph(this.zeds, Z[size], this.left + PILLOW_X + 3 + x, this.top + 8 + y - glyphHeight(Z[size]), alpha);
    }
  }

  private drawDream(popped: number): void {
    const isUp = this.dreamMs !== null && popped < 1;
    this.puffs.clear();
    this.dream.setVisible(isUp && popped < SWELLS);
    if (!isUp || this.dreamMs === null) {
      return;
    }
    if (popped >= SWELLS) {
      this.drawBits((popped - SWELLS) / (1 - SWELLS));
      return;
    }
    const now = dreamAt(this.shown.still ? CAUGHT_UP_MS : this.dreamMs);
    for (const { x, y, radius } of PUFF_AT.slice(0, now.puffs)) {
      this.puffs.fillStyle(DREAM_INK, 1).fillCircle(this.left + x, this.top + y, radius + 1);
      this.puffs.fillStyle(DREAM_PAPER, 1).fillCircle(this.left + x, this.top + y, radius);
    }
    this.dream.setVisible(now.open > 0).setScale(now.open * (popped > 0 ? 1.08 : 1));
    this.drawCloud();
    if (this.chaser) {
      this.drawChase(now.behind, now.gone, now.step);
    } else {
      this.drawFall(now.gone, now.step);
    }
  }

  /** What is left of it once it has popped: its own lumps, going outwards and to nothing. */
  private drawBits(gone: number): void {
    const [x, y] = [this.left + DREAM.x + DREAM.width / 2, this.top + DREAM.y + DREAM.height / 2];
    const bits = Array.from({ length: BITS }, (_, bit) => {
      const angle = (bit / BITS) * Math.PI * 2 + 0.2;
      const thrown = (bit % 2 ? 1 : 0.6) * BITS_GO * (1 - (1 - gone) ** 2);
      return {
        x: Math.round(x + Math.cos(angle) * (DREAM.width / 2 + thrown)),
        y: Math.round(y + Math.sin(angle) * (DREAM.height / 2 + thrown)),
        radius: Math.round((bit % 3 ? 5 : 7) * (1 - gone)),
      };
    }).filter(({ radius }) => radius > 0);
    for (const [colour, more] of [
      [DREAM_INK, 1],
      [DREAM_PAPER, 0],
    ] as const) {
      this.puffs.fillStyle(colour, 1);
      bits.forEach((bit) => this.puffs.fillCircle(bit.x, bit.y, bit.radius + more));
    }
  }

  private drawCloud(): void {
    this.cloud.clear();
    const [left, top] = [-DREAM.width / 2, -DREAM.height / 2];
    for (const [colour, more] of [
      [DREAM_INK, 1],
      [DREAM_PAPER, 0],
    ] as const) {
      this.cloud.fillStyle(colour, 1);
      for (const along of LUMPS) {
        this.cloud.fillCircle(left + DREAM.width * along, top + 5, LUMP + more).fillCircle(left + DREAM.width * along, -top - 5, LUMP + more);
      }
      for (const down of [0.3, 0.7]) {
        this.cloud.fillCircle(left + 3, top + DREAM.height * down, LUMP + more).fillCircle(-left - 3, top + DREAM.height * down, LUMP + more);
      }
      this.cloud.fillRect(left, top, DREAM.width, DREAM.height);
    }
  }

  /** Grass going by, a wood behind it, and one after the other along the path. */
  private drawChase(behind: number, gone: number, step: number): void {
    const inside = this.inside();
    this.paint([[0x78c060, inside.left, inside.top, inside.width, inside.height]]);
    this.paint([[0xe0c888, inside.left, inside.top + 24, inside.width, 9]]);
    for (let along = -(gone % 16); along < inside.width; along += 16) {
      this.paintInside([
        [0x306848, inside.left + along, inside.top, 14, 7],
        [0x408858, inside.left + along + 2, inside.top, 10, 5],
        [0x306848, inside.left + along + 3, inside.top + 7, 8, 2],
      ]);
    }
    for (let along = -((gone * 1.4) % 26); along < inside.width; along += 26) {
      this.paintInside([
        [0x509848, inside.left + along + 4, inside.top + 15, 3, 2],
        [0x509848, inside.left + along + 17, inside.top + 34, 3, 2],
        [0xc8a868, inside.left + along + 9, inside.top + 29, 4, 1],
      ]);
    }
    const feet = inside.top + 31;
    const runs = (from: number, columns: number, late: number): number => getWalkFrames('right', columns)[(step + late) % 4] ?? from;
    this.runner.setFrame(runs(0, CHARACTER_SHEET_COLUMNS, 0)).setPosition(12, feet - 28 - (step % 2));
    this.chaser?.setFrame(runs(0, this.shown.dream.chasedBy?.columns ?? CHARACTER_SHEET_COLUMNS, 2)).setPosition(12 - behind, feet - 28 - ((step + 1) % 2));
  }

  /** The jump: turning over as they fall, with the cloud going up past them and no ground for their shadow. */
  private drawFall(gone: number, step: number): void {
    const inside = this.inside();
    this.paint([[0x88c8f0, inside.left, inside.top, inside.width, inside.height]]);
    for (const [x, first, wide] of [
      [4, 8, 14],
      [24, 30, 10],
      [48, 4, 12],
      [60, 24, 9],
    ] as const) {
      const tall = inside.height + 10;
      const y = inside.top + tall - ((gone * 1.6 + first) % tall) - 5;
      this.paintInside([
        [0xf8f8f8, inside.left + x, y, wide, 4],
        [0xf8f8f8, inside.left + x + 3, y - 2, wide - 6, 2],
      ]);
    }
    this.runner.setFrame(getIdleFrame((['up', 'left', 'down', 'right'] as const)[Math.floor(step / 3) % 4])).setPosition(-8, -17 + (step % 4 < 2 ? 0 : 1));
  }

  private inside(): { readonly left: number; readonly top: number; readonly width: number; readonly height: number } {
    return { left: -DREAM.width / 2 + EDGE, top: -DREAM.height / 2 + EDGE - 1, width: DREAM.width - EDGE * 2, height: DREAM.height - EDGE * 2 + 2 };
  }

  private paint(rects: readonly Rect[]): void {
    for (const [colour, x, y, width, height] of rects) {
      this.cloud.fillStyle(colour, 1).fillRect(x, y, width, height);
    }
  }

  /** The same, cut off at the edges of what is dreamed. */
  private paintInside(rects: readonly Rect[]): void {
    const inside = this.inside();
    for (const [colour, x, y, width, height] of rects) {
      const [from, over] = [Math.max(x, inside.left), Math.max(y, inside.top)];
      const [to, under] = [Math.min(x + width, inside.left + inside.width), Math.min(y + height, inside.top + inside.height)];
      if (to > from && under > over) {
        this.cloud.fillStyle(colour, 1).fillRect(from, over, to - from, under - over);
      }
    }
  }
}

/** The covers by themselves, off the bed's own piece. */
function coversFrame(scene: Phaser.Scene): string {
  const sheet = scene.textures.get(HOME_SHEET_SOURCE.source.textureKey);
  if (!sheet.has(COVERS_FRAME)) {
    const { column, row } = HOME_PIECES['home.bed'];
    sheet.add(COVERS_FRAME, 0, column * TILE_SIZE + COVERS.x, row * TILE_SIZE + COVERS.y, COVERS.width, COVERS.height);
  }
  return COVERS_FRAME;
}

/** This player with their eyes shut, painted once; as they are where there is no canvas to paint on. */
function asleepTexture(scene: Phaser.Scene, texture: string): string {
  const key = `${texture}:asleep`;
  if (scene.textures.exists(key)) {
    return key;
  }
  const sheet = sheetPixels(scene.textures, texture);
  if (!sheet) {
    return texture;
  }
  const face = eyesShut(sheet, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT);
  return addSheet(scene.textures, key, face, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT) ? key : texture;
}

/** The player's whole sheet with nothing on the ground under them, painted once: a figure's shadow is the only part of it that can be seen through. */
function shadowlessTexture(scene: Phaser.Scene, texture: string): string {
  const key = `${texture}:shadowless`;
  if (scene.textures.exists(key)) {
    return key;
  }
  const sheet = sheetPixels(scene.textures, texture);
  if (!sheet) {
    return texture;
  }
  return addSheet(scene.textures, key, withoutShadow(sheet.data), sheet.width, sheet.width, sheet.height, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT) ? key : texture;
}
