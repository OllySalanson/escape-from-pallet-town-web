import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { FOLLOWER_ART } from '../base/generated/followerArt';
import { followerTextureKey, isFollowerSpecies, partnerFrame, PARTNER_FRAME } from '../base/partner';
import { BUBBLE_HEIGHT, BUBBLE_WIDTH, drawEmoteBubble } from '../base/partnerFigure';
import { DUCKS_AT_MS, isItsTurn, LOOKS_UP, looksBack, looksUp, UP_AT_MS } from '../feel/looksUp';
import { along, castOut, comesIn, floatAt, keptIn, landsAt, leapAt, LEAP_MS, LEAPS_AFTER_MS, LEAPS_EVERY_MS, LETS_GO_MS, lineAt, onTheHook, rodAt, type CastNow, type Point, type Room } from '../feel/theCast';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { atRow, FIGURE_BAND } from '../world/depths';
import type { RodItemId } from '../world/fishing';
import { paintFloat } from '../world/fishingFloat';
import { TILE_SIZE } from '../worldMap';

const EDGE = 0x241f2e;
/** What each rod is made of: the grip, and the rest of it. Pale, or it is lost on the water. */
const RODS: Readonly<Record<RodItemId, { readonly grip: number; readonly rod: number }>> = {
  'old-rod': { grip: 0x8a5430, rod: 0xe8c078 },
  'good-rod': { grip: 0x4878a8, rod: 0xd0e8f8 },
};
const GRIP = 0.3;
/** The edge goes this far up it: a rod is thin at its tip. */
const EDGED = 0.9;
const LINE = 0xf8f8ff;
const FOAM = 0xd8f0ff;
const RING_WIDE = 12;
const RING_FLAT = 0.42;
/** A dark shape against the water, lit along its back so it is seen on dark water too. */
const SHAPE = 0x18284c;
const SHAPE_LIT = 0xb8dcf8;
/** Where the water is over the middle of where the float came down: the line its rings lie on. */
const WATERLINE = 3;
/** How many casts nothing has taken, since the game was opened: what comes up to look is not there every time. */
let missed = 0;
/** From the top of its picture to the middle of the Pokemon in it. */
const SHAPE_MIDDLE = 20 / 32;

/** A ring on the water, a broken pixel line: it lies flat, so it is wide and not deep. */
export function drawRing(on: Phaser.GameObjects.Graphics, { x, y }: Point, spread: number): void {
  const wide = 3 + spread * (RING_WIDE - 3);
  const steps = Math.ceil(wide * 5);
  on.fillStyle(FOAM, 0.9 * (1 - spread));
  const seen = new Set<string>();
  for (let step = 0; step < steps; step += 1) {
    const round = (step / steps) * Math.PI * 2;
    const [across, down] = [Math.round(x + Math.cos(round) * wide), Math.round(y + 3 + Math.sin(round) * wide * RING_FLAT)];
    if (!seen.has(`${across},${down}`)) {
      seen.add(`${across},${down}`);
      on.fillRect(across, down, 1, 1);
    }
  }
}

/** Water thrown up from `from`, each drop white with its own shade under it. */
export function drawDrops(on: Phaser.GameObjects.Graphics, from: Point, drops: readonly Point[]): void {
  for (const { x, y } of drops) {
    on.fillStyle(FOAM, 1).fillRect(from.x + x, from.y + y + 1, 1, 1).fillStyle(0xffffff, 1).fillRect(from.x + x, from.y + y, 1, 1);
  }
}

export interface CastFrom {
  readonly stands: GridPosition;
  readonly facing: Direction;
  readonly rod: RodItemId;
  /** How many tiles out it goes. */
  readonly far: number;
  /** The water round where it lands. */
  readonly room: Room;
  readonly bites: boolean;
  /** When the water answers. */
  readonly endsAt: number;
}

/** Draws a rod, its line and what is on the end of it (`feel/theCast.ts`). */
export class TheCast {
  /** The rod and the line: behind whoever has their back to you. */
  private readonly rod: Phaser.GameObjects.Graphics;
  private readonly water: Phaser.GameObjects.Graphics;
  private readonly float: Phaser.GameObjects.Graphics;
  private readonly scene: Phaser.Scene;
  private readonly from: CastFrom;
  private readonly still: boolean;
  private readonly corner: Point;
  /** Where the float lands, from the corner of the tile they stand on. */
  private readonly lands: Point;
  private shape: { readonly dark: Phaser.GameObjects.Image; readonly lit: Phaser.GameObjects.Image; readonly species: string } | null = null;
  /** What nobody caught, up for a look at them (`feel/looksUp.ts`). */
  private look: { readonly head: Phaser.GameObjects.Image; readonly grin: Phaser.GameObjects.Graphics; readonly top: number; readAt: number | null } | null = null;
  private doing: 'out' | 'hook' | 'in' = 'out';
  private ms = 0;
  private isUnder = false;

  constructor(scene: Phaser.Scene, from: CastFrom, still: boolean) {
    this.scene = scene;
    this.from = from;
    this.still = still;
    const { stands, facing, far } = from;
    this.corner = { x: stands.x * TILE_SIZE, y: stands.y * TILE_SIZE };
    const middle = TILE_SIZE / 2;
    const out = far * TILE_SIZE;
    this.lands = {
      x: middle + (facing === 'right' ? out : facing === 'left' ? -out : 0),
      y: middle + (facing === 'down' ? out : facing === 'up' ? -out : 0),
    };
    const depth = atRow(FIGURE_BAND, stands.y);
    this.water = scene.add.graphics().setPosition(this.corner.x, this.corner.y).setDepth(depth + 0.0002);
    this.float = paintFloat(scene.add.graphics(), false).setDepth(depth + 0.0003);
    this.rod = scene.add.graphics().setPosition(this.corner.x, this.corner.y).setDepth(facing === 'up' ? depth - 0.0002 : depth + 0.0004);
    this.draw();
  }

  /** Where the float came down, in the world. */
  get landed(): Point {
    return { x: this.corner.x + this.lands.x, y: this.corner.y + this.lands.y };
  }

  /** Something has taken it. */
  bites(species: string): void {
    this.doing = 'hook';
    this.ms = 0;
    this.shape?.dark.destroy();
    this.shape?.lit.destroy();
    this.shape = null;
    if (!this.still && isFollowerSpecies(species) && this.scene.textures.exists(followerTextureKey(species))) {
      const depth = atRow(FIGURE_BAND, this.from.stands.y) + 0.0001;
      const one = (ink: number, at: number): Phaser.GameObjects.Image => this.scene.add.image(0, 0, followerTextureKey(species), 0).setOrigin(0.5, SHAPE_MIDDLE).setTintFill(ink).setDepth(at).setVisible(false);
      this.shape = { lit: one(SHAPE_LIT, depth - 0.00005), dark: one(SHAPE, depth), species };
    }
    this.draw();
  }

  /** Nothing has, or something else has come up: it is wound in, behind whatever is said. `missedBy` is what was down there and would not have it. */
  comesIn(missedBy?: string): void {
    if (this.doing === 'in') {
      return;
    }
    this.doing = 'in';
    this.ms = 0;
    if (missedBy !== undefined && LOOKS_UP && !this.still && isFollowerSpecies(missedBy) && this.scene.textures.exists(followerTextureKey(missedBy))) {
      if (isItsTurn(missed)) {
        const depth = atRow(FIGURE_BAND, this.from.stands.y) + 0.0001;
        this.look = {
          head: this.scene.add.image(0, 0, followerTextureKey(missedBy), 0).setOrigin(0.5, 0).setDepth(depth).setVisible(false),
          grin: drawEmoteBubble(this.scene, 'happy').setVisible(false),
          top: FOLLOWER_ART[missedBy].topPixelY,
          readAt: null,
        };
      }
      missed += 1;
    }
  }

  /** False once it is put away and nothing of it is left. `isRead` is whether what was said of it has been. */
  update(deltaMs: number, isRead = false): boolean {
    const was = this.ms;
    this.ms += deltaMs;
    if (this.look && isRead) {
      this.look.readAt ??= this.ms;
    }
    if (!this.still) {
      this.hear(was);
    }
    return this.draw();
  }

  destroy(): void {
    for (const each of [this.rod, this.water, this.float, this.shape?.dark, this.shape?.lit, this.look?.head, this.look?.grin]) {
      each?.destroy();
    }
    this.look = null;
  }

  private hear(was: number): void {
    const passed = (at: number): boolean => was < at && this.ms >= at;
    if (this.doing === 'out') {
      if (passed(LETS_GO_MS)) {
        audioManager.play('castOut');
      }
      if (passed(landsAt(this.from.far))) {
        audioManager.play('floatLands');
      }
    } else if (this.doing === 'hook' && this.shape) {
      const nth = Math.floor((this.ms - LEAPS_AFTER_MS) / LEAPS_EVERY_MS);
      const leaps = LEAPS_AFTER_MS + nth * LEAPS_EVERY_MS;
      // Read slowly, it goes on leaping, and is not the only thing to be heard.
      const loudness = nth === 0 ? 1 : 0.4;
      if (nth >= 0 && passed(leaps)) {
        audioManager.play('fishLeaps', { loudness });
      }
      if (nth >= 0 && passed(leaps + LEAP_MS)) {
        audioManager.play('fishDives', { loudness });
      }
    } else if (this.look) {
      if (passed(UP_AT_MS)) {
        audioManager.play('floatLands');
      }
      if (this.ms > UP_AT_MS && passed(Math.min(DUCKS_AT_MS, this.look.readAt ?? DUCKS_AT_MS))) {
        audioManager.play('fishDives', { loudness: 0.4 });
      }
    }
  }

  private now(): CastNow | null {
    const { far, endsAt, bites, facing, room } = this.from;
    if (this.doing === 'out') {
      return castOut(this.ms, far, endsAt, bites, this.still);
    }
    return this.doing === 'hook' ? keptIn(onTheHook(this.ms, this.still), facing, room) : this.still ? null : comesIn(this.ms);
  }

  private draw(): boolean {
    const now = this.now();
    if (!now) {
      if (this.look && this.drawTheLook(this.look)) {
        return true;
      }
      this.destroy();
      return false;
    }
    const { rod, water, float, corner, lands, from: { facing, room } } = this;
    const pixels = rodAt(facing, now.lean, now.bend);
    const tip = pixels.at(-1)!;
    const at = now.float && floatAt(facing, tip, lands, now.float);
    const leap = now.leap && this.shape ? leapAt(facing, lands, now.leap, room) : null;
    rod.clear();
    this.drawRod(pixels);
    float.setVisible(at !== null && !leap);
    if (at) {
      if (now.float.isUnder !== this.isUnder) {
        this.isUnder = now.float.isUnder;
        paintFloat(float.clear(), this.isUnder);
      }
      float.setPosition(corner.x + at.x, corner.y + at.y);
      rod.fillStyle(LINE, 0.8);
      // To whatever is on the end of it, wherever that is.
      const end = leap ?? { x: at.x, y: at.y - (this.isUnder ? 0 : 4) };
      for (const { x, y } of lineAt(tip, end, now.slack)) {
        rod.fillRect(x, y, 1, 1);
      }
    }
    water.clear();
    for (const { spread, aside } of now.rings) {
      const by = along(facing, aside);
      drawRing(water, { x: lands.x + by.x, y: lands.y + by.y }, spread);
    }
    if (at) {
      drawDrops(water, at, now.drops);
    }
    for (const [image, up] of [[this.shape?.lit, 1], [this.shape?.dark, 0]] as const) {
      image?.setVisible(leap !== null);
      if (leap && image && this.shape && isFollowerSpecies(this.shape.species)) {
        image.setFrame(partnerFrame(now.leap!.way, 0)).setPosition(corner.x + leap.x, corner.y + leap.y - up).setAngle(leap.angle);
      }
    }
    return true;
  }

  /** The rod put away, and what it did not catch looking at whoever held it. False once it has gone back down. */
  private drawTheLook({ head, grin, top, readAt }: NonNullable<TheCast['look']>): boolean {
    const now = looksUp(this.ms, readAt);
    this.rod.clear();
    this.float.setVisible(false);
    this.water.clear();
    if (!now) {
      return false;
    }
    const { lands, landed } = this;
    const water = landed.y + WATERLINE;
    head
      .setVisible(now.shown > 0)
      .setFrame(partnerFrame(looksBack(this.from.facing), now.pose))
      .setCrop(0, 0, PARTNER_FRAME, top + now.shown)
      .setPosition(landed.x, water - top - now.shown);
    grin.setVisible(now.grins).setPosition(landed.x - Math.floor(BUBBLE_WIDTH / 2), water - now.shown - BUBBLE_HEIGHT - 1);
    for (const { spread } of now.rings) {
      drawRing(this.water, lands, spread);
    }
    drawDrops(this.water, { x: lands.x, y: lands.y + WATERLINE }, now.drops);
    return true;
  }

  private drawRod(pixels: readonly Point[]): void {
    const { grip, rod: ink } = RODS[this.from.rod];
    this.rod.fillStyle(EDGE, 1);
    pixels.slice(0, Math.round(pixels.length * EDGED)).forEach(({ x, y }) => this.rod.fillRect(x - 1, y, 3, 1).fillRect(x, y - 1, 1, 3));
    pixels.forEach(({ x, y }, index) => this.rod.fillStyle(index < pixels.length * GRIP ? grip : ink, 1).fillRect(x, y, 1, 1));
  }
}
