import type Phaser from 'phaser';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerTextureKey, partnerFrame } from '../base/partner';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, atRow } from './depths';
import { GRANNY_FRAMES, PLANET_GRANNY_CELL, PLANET_GRANNY_TEXTURE } from './planetGranny';

/** Scrabbling at whatever it is after: two swipes and a breath. */
const SWIPES: readonly (0 | 1)[] = [1, 0, 1, 0, 0, 0, 0, 0];
const SWIPE_MS = 150;

const WAYS: readonly Direction[] = ['down', 'left', 'right', 'up'];
const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;
const beside = (from: GridPosition, way: Direction): GridPosition => ({ x: from.x + DIRECTION_DELTAS[way].x, y: from.y + DIRECTION_DELTAS[way].y });

/** Which way one tile is from another, the longer way about. */
export const lookingAt = (from: GridPosition, at: GridPosition): Direction =>
  Math.abs(at.x - from.x) > Math.abs(at.y - from.y) ? (at.x > from.x ? 'right' : 'left') : at.y >= from.y ? 'down' : 'up';

/** Where MEOWTH sits: beside the thing, on open ground, out of the grass if there is any. */
export function catSeat(thing: GridPosition, open: (tile: GridPosition) => boolean, inGrass: (tile: GridPosition) => boolean): GridPosition | undefined {
  // Never under it, where its ears would be drawn across the thing.
  const seats = (['left', 'right', 'up'] as const).map((way) => beside(thing, way)).filter(open);
  return seats.find((tile) => !inGrass(tile)) ?? seats[0];
}

/**
 * TEAM PLANET's MEOWTH on the map (`planetStandoff.ts`): it has walking art and
 * no words. It is in nobody's way: walked at, it hops aside.
 */
export class PlanetCat {
  public readonly sprite: Phaser.GameObjects.Sprite;
  private at: GridPosition;
  private looking: Direction = 'down';
  private way: readonly GridPosition[] = [];
  private stepMs = 0;
  private walkedMs = 0;
  private fades = false;
  private busyMs = 0;
  /** In the dress they made out of the pattern book (`planetGranny.ts`). */
  private dressed = false;

  public constructor(scene: Phaser.Scene, at: GridPosition, facing: Direction) {
    this.at = at;
    this.sprite = scene.add.sprite(0, 0, followerTextureKey('meowth'), partnerFrame(facing, 0)).setOrigin(0, 0);
    this.draw(at, facing, 0);
  }

  public get tile(): GridPosition {
    return this.at;
  }

  public get facing(): Direction {
    return this.looking;
  }

  public get walking(): boolean {
    return this.way.length > 0;
  }

  public get gone(): boolean {
    return !this.sprite.visible;
  }

  public look(facing: Direction): void {
    if (!this.walking && !this.gone) {
      this.draw(this.at, facing, 0);
    }
  }

  /** The dress has come down on it, and it is an old lady with a tail. */
  public putOn(): void {
    if (!this.gone && this.sprite.scene.textures.exists(PLANET_GRANNY_TEXTURE)) {
      this.dressed = true;
      this.sprite.setTexture(PLANET_GRANNY_TEXTURE);
      this.draw(this.at, 'left', 0);
    }
  }

  /** At the thing with both paws, and out of the way of anybody walking at it. */
  public scrabble(deltaMs: number, thing: GridPosition, comingAt: readonly (GridPosition | null | undefined)[], open: (tile: GridPosition) => boolean, still: boolean): void {
    if (this.walking || this.gone) {
      this.update(deltaMs);
      return;
    }
    if (this.makeWay(comingAt, (tile) => open(tile) && !same(tile, thing))) {
      return;
    }
    this.busyMs += deltaMs;
    const swipe = still ? 0 : SWIPES[Math.floor(this.busyMs / SWIPE_MS) % SWIPES.length];
    this.draw(this.at, lookingAt(this.at, thing), swipe);
  }

  /** Hops to one side of anybody coming at it. Whether anybody was. */
  public makeWay(comingAt: readonly (GridPosition | null | undefined)[], open: (tile: GridPosition) => boolean): boolean {
    const stoodOn = (tile: GridPosition): boolean => comingAt.some((at) => at !== null && at !== undefined && same(at, tile));
    if (this.walking || this.gone || !stoodOn(this.at)) {
      return false;
    }
    const aside = WAYS.map((way) => beside(this.at, way)).find((tile) => open(tile) && !stoodOn(tile));
    if (aside) {
      this.walk([this.at, aside], 90, false);
    }
    return true;
  }

  /** Off along `way`, its own tile first: for good if it `fades`. */
  public walk(way: readonly GridPosition[], stepMs: number, fades: boolean): void {
    if (way.length < 2) {
      if (fades) {
        this.sprite.setVisible(false);
      }
      return;
    }
    this.way = way;
    this.stepMs = stepMs;
    this.walkedMs = 0;
    this.fades = fades;
  }

  public update(deltaMs: number): void {
    if (!this.walking) {
      return;
    }
    this.walkedMs += deltaMs;
    const steps = this.walkedMs / this.stepMs;
    const at = Math.floor(steps);
    const last = this.way.length - 1;
    if (at >= last) {
      const facing = lookingAt(this.way[last - 1], this.way[last]);
      this.at = this.way[last];
      this.way = [];
      this.draw(this.at, facing, 0);
      if (this.fades) {
        this.sprite.setVisible(false);
      }
      return;
    }
    const [from, to] = [this.way[at], this.way[at + 1]];
    const share = steps - at;
    this.at = to;
    this.draw({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }, lookingAt(from, to), share < 0.5 ? 1 : 0);
    if (this.fades) {
      // Over the last of it, should it still be in sight.
      this.sprite.setAlpha(Math.min(1, (last - steps) / 2));
    }
  }

  /** In the air, its feet at these pixels, and only the top `rows` of it in sight: over an edge, and in. */
  public hop(middleX: number, feetY: number, rows: number, facing: Direction = 'down', pose: 0 | 1 = 1): void {
    this.sprite
      .setPosition(middleX - PARTNER_FRAME / 2, feetY - PARTNER_FEET_PIXEL_Y)
      .setFrame(partnerFrame(facing, pose))
      .setCrop(0, 0, PARTNER_FRAME, Math.max(0, PARTNER_FEET_PIXEL_Y - 16 + rows))
      .setDepth(this.sprite.depth);
  }

  private draw(at: { readonly x: number; readonly y: number }, facing: Direction, pose: 0 | 1): void {
    this.looking = facing;
    if (this.dressed) {
      this.sprite
        .setPosition(Math.round((at.x + 0.5) * TILE_SIZE) - PLANET_GRANNY_CELL / 2, Math.round((at.y + 1) * TILE_SIZE) - PLANET_GRANNY_CELL)
        .setFrame(this.walking ? GRANNY_FRAMES.catOff[Math.floor(this.walkedMs / 90) % 2] : GRANNY_FRAMES.catSat)
        .setFlipX(facing === 'right')
        .setDepth(atRow(FIGURE_BAND, at.y));
      return;
    }
    this.sprite
      .setPosition(Math.round(at.x * TILE_SIZE + (TILE_SIZE - PARTNER_FRAME) / 2), Math.round(at.y * TILE_SIZE + TILE_SIZE - PARTNER_FEET_PIXEL_Y))
      .setFrame(partnerFrame(facing, pose))
      .setDepth(atRow(FIGURE_BAND, at.y));
  }

  public destroy(): void {
    this.sprite.destroy();
  }
}
