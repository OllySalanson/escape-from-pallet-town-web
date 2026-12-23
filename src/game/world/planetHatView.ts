import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerTextureKey, partnerFrame } from '../base/partner';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, WATCH_SHADING_DEPTH, atRow } from './depths';
import { PlanetCat, lookingAt } from './planetCat';
import {
  HAT_FRAMES,
  HatRun,
  OFF_AT_MS,
  PICNIC_AFTER,
  PICNIC_SAYS,
  PLANET_HAT_CELL,
  PLANET_HAT_TEXTURE,
  SEES_YOU_AT_MS,
  getsUp,
  hatLifted,
  starsRound,
  type InTheWay,
  type PlanetHat,
} from './planetHat';
import { CAT_STEP_MS } from './planetLaunch';

/** The tail out of the back of the hat: still for a while, and a flick of it. */
const TAIL: readonly (0 | 1)[] = [0, 0, 0, 0, 0, 0, 0, 1, 0, 1];
const TAIL_MS = 170;
/** A step of a run, a leg at a time. */
const STRIDES = 2;
/** How long it is before its feet are heard again. */
const PATTER_MS = 224;
/** The top of a MEOWTH's head over its feet, how high a sandwich sits on it, and how far in front of its middle that is seen from the side. */
const HEAD_UP = 19;
const SANDWICH_UP = 18;
const SANDWICH_FORWARD = 5;

export interface PlanetHatOptions {
  readonly hat: PlanetHat;
  /** Whether it is over, this raid: the picnic, and nobody at it. */
  readonly after: boolean;
  readonly player: () => GridPosition;
  /** The way MEOWTH goes home from a tile, that tile first. */
  readonly catWay: (from: GridPosition) => readonly GridPosition[];
  readonly raiseMark: (tile: GridPosition) => Phaser.GameObjects.Graphics;
  /** It has run into the player or whoever is with them, or has been round once too often, and the hat is off it: from this tile. */
  readonly hatOff: (from: GridPosition, into: 'you' | 'partner' | 'giddy') => void;
  readonly still: boolean;
}

/** MEOWTH in the little girl's hat, and the picnic it goes round, as the raid draws them (`planetHat.ts`). */
export class PlanetHatView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetHatOptions;
  private readonly rug: Phaser.GameObjects.Sprite;
  private readonly body: Phaser.GameObjects.Sprite;
  private readonly hat: Phaser.GameObjects.Sprite;
  private readonly stars: Phaser.GameObjects.Graphics;
  private sandwich: Phaser.GameObjects.Sprite | undefined;
  private marks: Phaser.GameObjects.Graphics[] = [];
  private run: HatRun | undefined;
  private lyingMs = 0;
  /** From the hat coming off it, or undefined while it is on. */
  private satMs: number | undefined;
  private sat: GridPosition;
  private cat: PlanetCat | undefined;

  public constructor(scene: Phaser.Scene, options: PlanetHatOptions) {
    this.scene = scene;
    this.options = options;
    const { position, start } = options.hat;
    this.sat = start;
    this.rug = scene.add
      .sprite((position.x + 0.5) * TILE_SIZE, (position.y + 1) * TILE_SIZE, PLANET_HAT_TEXTURE, options.after ? HAT_FRAMES.eaten : HAT_FRAMES.picnic)
      .setOrigin(0.5, 0.5)
      .setDepth(WATCH_SHADING_DEPTH + 0.05);
    this.body = scene.add.sprite(0, 0, followerTextureKey('meowth'), partnerFrame('down', 0)).setOrigin(0, 0).setVisible(false);
    this.hat = scene.add.sprite(0, 0, PLANET_HAT_TEXTURE, HAT_FRAMES.lying[0]).setOrigin(0, 0).setVisible(!options.after);
    this.stars = scene.add.graphics();
    this.draw();
  }

  /** What of it is in sight, for the clock and the compass to be seen through over. */
  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return [this.body, this.hat, ...(this.cat && !this.cat.gone ? [this.cat.sprite] : [])].filter((sprite) => sprite.visible);
  }

  /** Whether the hat is still lying there, as far as anybody knows. */
  public get waiting(): boolean {
    return !this.options.after && this.run === undefined;
  }

  /** Whether it is up and about under it. */
  public get chased(): boolean {
    return this.run !== undefined && this.satMs === undefined;
  }

  /** Whether the street hushes for it: until it has seen who it ran into. */
  public get playing(): boolean {
    return this.chased || (this.satMs !== undefined && this.satMs < OFF_AT_MS);
  }

  /** What there is to see on the rug. */
  public get says(): readonly string[] {
    return this.options.after || this.cat ? PICNIC_AFTER : PICNIC_SAYS;
  }

  /** Somebody is coming: up it gets. */
  public getUp(from: GridPosition): void {
    if (!this.waiting) {
      return;
    }
    const { hat, raiseMark } = this.options;
    this.run = new HatRun(hat, from);
    this.marks = [raiseMark({ x: hat.start.x, y: hat.start.y })];
    audioManager.play('trainerSpotted');
    this.draw();
  }

  /** OK, pressed at `from` while it is up. Whether that was for it, and for nothing else there. */
  public reachedFor(from: GridPosition): boolean {
    if (!this.run || !this.chased) {
      return false;
    }
    if (this.run.grabbedFrom(from)) {
      this.comesOff(this.run, 'you');
      this.draw();
    }
    return getsUp(this.options.hat, from);
  }

  public update(deltaMs: number, around: InTheWay): void {
    const { run } = this;
    if (this.waiting) {
      this.lyingMs += deltaMs;
    } else if (run && this.satMs === undefined) {
      const [was, before] = [run.running, run.sinceMs];
      run.update(deltaMs, around);
      if (run.running && !was) {
        this.dropMarks();
        audioManager.play('flee');
      }
      if (run.running && Math.floor(before / PATTER_MS) !== Math.floor(run.sinceMs / PATTER_MS)) {
        audioManager.play('ledgeHop', { loudness: 0.35 });
      }
      if (run.ended) {
        this.comesOff(run, run.ended);
      }
    } else if (this.satMs !== undefined) {
      const before = this.satMs;
      this.satMs += deltaMs;
      if (before < OFF_AT_MS && this.satMs >= OFF_AT_MS) {
        this.goesHome();
      }
      this.cat?.update(deltaMs);
    }
    this.draw();
  }

  /** The hat is off it, and there is a MEOWTH sat there. Giddy, it falls off the hat too, so the hat is there to be had. */
  private comesOff(run: HatRun, into: 'you' | 'partner' | 'giddy'): void {
    this.dropMarks();
    this.satMs = 0;
    // Never on the tile the player is on, where nobody would see it.
    const { x, y } = this.options.player();
    this.sat = into === 'giddy' || (run.tile.x === x && run.tile.y === y) ? run.next : run.tile;
    audioManager.play('bump');
    this.options.hatOff(run.tile, into);
  }

  /** With the sandwich: it is not going home with nothing. */
  private goesHome(): void {
    const { still, catWay } = this.options;
    this.rug.setFrame(HAT_FRAMES.eaten);
    this.cat = new PlanetCat(this.scene, this.sat, 'down');
    this.sandwich = this.scene.add.sprite(0, 0, PLANET_HAT_TEXTURE, HAT_FRAMES.sandwich).setOrigin(0.5, 0.5);
    audioManager.play('flee');
    this.cat.walk(still ? [] : catWay(this.sat), CAT_STEP_MS, true);
  }

  private draw(): void {
    this.stars.clear();
    const { run, cat } = this;
    if (cat) {
      this.body.setVisible(false);
      this.sandwich
        ?.setVisible(!cat.gone)
        .setAlpha(cat.sprite.alpha)
        .setPosition(cat.sprite.x + PARTNER_FRAME / 2 + DIRECTION_DELTAS[cat.facing].x * SANDWICH_FORWARD, cat.sprite.y + PARTNER_FEET_PIXEL_Y - SANDWICH_UP)
        .setDepth(cat.sprite.depth + 0.0003);
      return;
    }
    if (this.satMs !== undefined) {
      this.hat.setVisible(false);
      this.stand(this.sat, this.satMs < SEES_YOU_AT_MS ? 'down' : lookingAt(this.sat, this.options.player()), 0, 0);
      if (this.satMs < SEES_YOU_AT_MS && !this.options.still) {
        this.drawStars(this.satMs);
      }
      return;
    }
    if (!run) {
      if (this.hat.visible) {
        const { start } = this.options.hat;
        const flick = this.options.still ? 0 : TAIL[Math.floor(this.lyingMs / TAIL_MS) % TAIL.length];
        this.hat.setFrame(HAT_FRAMES.lying[flick]).setPosition(this.leftOf(start.x), this.topOf(start.y)).setDepth(atRow(FIGURE_BAND, start.y) - 0.0002);
      }
      return;
    }
    const { tile, next, share, facing, running } = run;
    const at = { x: tile.x + (next.x - tile.x) * share, y: tile.y + (next.y - tile.y) * share };
    const stride = running ? Math.floor(share * STRIDES) % 2 : 0;
    this.stand(at, facing, stride === 1 ? 1 : 0, 0, Math.max(tile.y, running ? next.y : tile.y));
    // It slaps up and down as it runs, and never far enough to see out from under.
    const up = this.options.still ? 0 : running ? stride : hatLifted(run.sinceMs);
    this.hat.setVisible(true).setFrame(HAT_FRAMES.on[facing]).setPosition(this.body.x, this.body.y - up).setDepth(this.body.depth + 0.0002);
  }

  private stand(at: { readonly x: number; readonly y: number }, facing: Direction, pose: 0 | 1, up: number, row = at.y): void {
    this.body
      .setVisible(true)
      .setFrame(partnerFrame(facing, pose))
      .setPosition(this.leftOf(at.x), this.topOf(at.y) - up)
      .setDepth(atRow(FIGURE_BAND, row));
  }

  private leftOf(x: number): number {
    return Math.round(x * TILE_SIZE + (TILE_SIZE - PLANET_HAT_CELL) / 2);
  }

  private topOf(y: number): number {
    return Math.round((y + 1) * TILE_SIZE - PARTNER_FEET_PIXEL_Y);
  }

  private drawStars(ms: number): void {
    const head = { x: this.body.x + PARTNER_FRAME / 2, y: this.body.y + PARTNER_FEET_PIXEL_Y - HEAD_UP };
    this.stars.setDepth(this.body.depth + 0.0003);
    for (const { x, y, behind } of starsRound(ms)) {
      const [left, top] = [head.x + x, head.y + y];
      this.stars.fillStyle(0x583808, 1).fillRect(left - 2, top - 1, 5, 3).fillRect(left - 1, top - 2, 3, 5);
      this.stars.fillStyle(behind ? 0xc89018 : 0xf8d848, 1).fillRect(left - 1, top, 3, 1).fillRect(left, top - 1, 1, 3);
    }
  }

  private dropMarks(): void {
    this.marks.forEach((mark) => mark.destroy());
    this.marks = [];
  }

  /** For a playtest driver: what it is up to and where, and how many times it has been round. */
  public describeForTest(): { readonly doing: 'lying' | 'getting up' | 'running' | 'sat' | 'going' | 'gone'; readonly tile: GridPosition; readonly ended: string | null } {
    const { run, cat } = this;
    const doing = this.options.after || cat?.gone ? 'gone' : cat ? 'going' : this.satMs !== undefined ? 'sat' : run?.running ? 'running' : run ? 'getting up' : 'lying';
    return { doing, tile: cat?.tile ?? (this.satMs !== undefined ? this.sat : (run?.tile ?? this.options.hat.start)), ended: run?.ended ?? null };
  }

  public destroy(): void {
    this.dropMarks();
    this.cat?.destroy();
    this.sandwich?.destroy();
    [this.rug, this.body, this.hat, this.stars].forEach((each) => each.destroy());
  }
}
