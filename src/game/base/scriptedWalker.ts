import type Phaser from 'phaser';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { advanceStepClock } from '../movement/stepClock';
import { CHARACTER_FEET_PIXEL_Y, getWalkFrames } from '../playerFrames';
import { getWorldCharacterAppearance, worldCharacterIdleFrame, type WorldCharacterAppearance } from '../world/characterPresentation';
import type { CharacterDesignId } from '../world/characterDesigns';
import { FIGURE_BAND, atRow } from '../world/depths';
import { TILE_SIZE } from '../worldMap';

const PLAYER_SPRITE_Y_OFFSET = TILE_SIZE - CHARACTER_FEET_PIXEL_Y;

/** How long somebody waits for a tile somebody else is standing on before they give up and go. */
const GIVE_UP_MS = 2_500;

/** How long somebody walking off through a door takes to go. */
const FADE_MS = 250;

/**
 * How far ahead of whoever they lead somebody walks, in steps: a step ahead of
 * them, and two while that step is being taken (`ScriptedWalker.leads`).
 */
export const LEAD_REACH = 2;

/**
 * Somebody walked along a path by a script, as FireRed's `applymovement` walks
 * a person: a tile at a time, a stride on each foot in turn, timed by the
 * frames it is handed, so a slow frame loses nothing and a step that ends part
 * way through a frame begins the next in it (`movement/stepClock.ts`). It
 * waits while its next tile is taken, and walks off through a door by fading.
 */
export class ScriptedWalker {
  private readonly sprite: Phaser.GameObjects.Sprite;
  private stepMs: number;
  private readonly appearance: WorldCharacterAppearance;
  private path: readonly GridPosition[];
  /** `path[index]` is the tile it stands on, or is leaving. */
  private index = 0;
  /** How far across the step to `path[index + 1]` it is, 0 to 1. */
  private progress = 0;
  private strides = 0;
  private facingValue: Direction;
  private arrived: (() => void) | null = null;
  private waitedMs = 0;
  private fading: { elapsedMs: number; then: (() => void) | null } | null = null;
  private goneValue = false;
  /**
   * Somebody this one walks behind, and never into: Oak after Joy as she leads
   * them in to her Center. Nobody else yields to anybody walked by a script.
   */
  public followsBehind: ScriptedWalker | null = null;
  /**
   * Waits for as long as it takes rather than giving up and going: Oak beside
   * a player who walks themselves, and may stand in his way as long as they
   * like. Stopped by somebody else for good, he is `held` instead.
   */
  public patient = false;
  /**
   * Somebody this one walks a step ahead of - where they stand or are stepping
   * to, and where they are going - or null with nobody: Oak leading the player
   * to a keeper or the rail (firstmate's pick, 10 Dec 2026). While they are
   * further from where they are going than its next step is, it takes that
   * step only if it leaves it within `LEAD_REACH` steps of them, and waits for
   * them otherwise, for as long as it takes. Level with them or behind, it
   * walks on: a player who goes their own way is never waited for there.
   */
  public leads: (() => { readonly them: GridPosition; readonly to: GridPosition } | null) | null = null;
  /**
   * What it does instead, once, if whoever it leads stands on the way it has
   * still to walk: they went round it and on ahead, and it would wait behind
   * them for good (the first-session critic's tenth round, 10 Dec 2026: the
   * player got ahead of Oak up the hall and stood at the rail, on his way to
   * his place, and he stood on the runner behind them).
   */
  public overtaken: (() => void) | null = null;

  public constructor(sprite: Phaser.GameObjects.Sprite, design: CharacterDesignId, at: GridPosition, facing: Direction, stepMs: number) {
    this.sprite = sprite;
    this.stepMs = stepMs;
    this.appearance = getWorldCharacterAppearance('npc', design);
    this.path = [at];
    this.facingValue = facing;
    this.draw();
  }

  /** Somebody new, drawn standing on a tile. */
  public static standing(
    scene: Phaser.Scene,
    design: CharacterDesignId,
    at: GridPosition,
    facing: Direction,
    stepMs: number,
  ): ScriptedWalker {
    const appearance = getWorldCharacterAppearance('npc', design);
    const sprite = scene.add
      .sprite(at.x * TILE_SIZE, at.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET, appearance.textureKey, worldCharacterIdleFrame(appearance, facing))
      .setOrigin(0, 0);
    if (typeof appearance.tint === 'number') {
      sprite.setTint(appearance.tint);
    }
    return new ScriptedWalker(sprite, design, at, facing, stepMs);
  }

  /** The tile it stands on, or is stepping off. */
  public get tile(): GridPosition {
    return this.path[this.index];
  }

  /** The tile it is stepping onto, or null while it stands. */
  public get toward(): GridPosition | null {
    return this.progress > 0 ? (this.path[this.index + 1] ?? null) : null;
  }

  /** Whether it has walked all the way, and stands. */
  public get standing(): boolean {
    return this.index >= this.path.length - 1;
  }

  /** Whether it has waited as long as anybody gives up after, and still has a way to go: a `patient` walker stands there. */
  public get held(): boolean {
    return !this.standing && this.progress === 0 && this.waitedMs >= GIVE_UP_MS;
  }

  /** Whether it has gone through its door, or been taken away. */
  public get gone(): boolean {
    return this.goneValue;
  }

  public get facing(): Direction {
    return this.facingValue;
  }

  /** Where it is drawn, in the world's pixels: its sprite's top left, between tiles while it steps. */
  public get drawnAt(): { readonly x: number; readonly y: number } {
    return { x: this.sprite.x, y: this.sprite.y };
  }

  /** The sprite itself, for whoever asks what of it can be seen. */
  public get figure(): Phaser.GameObjects.Sprite {
    return this.sprite;
  }

  /** Whether it is on this tile, or stepping onto or off it: nobody else may step there. */
  public holds(tile: GridPosition): boolean {
    if (this.goneValue) {
      return false;
    }
    const toward = this.toward;
    return (this.tile.x === tile.x && this.tile.y === tile.y) || (toward !== null && toward.x === tile.x && toward.y === tile.y);
  }

  /** Off along these tiles, the first being where it stands now; `then` once it is there. At the pace it has, or this one from here on. */
  public walk(path: readonly GridPosition[], then?: () => void, stepMs = this.stepMs): void {
    this.stepMs = stepMs;
    this.path = path.length > 0 ? path : [this.tile];
    this.index = 0;
    this.progress = 0;
    this.waitedMs = 0;
    this.arrived = then ?? null;
    if (this.standing) {
      this.finish();
    }
  }

  /** At this pace from here on, the step it is on included. */
  public pace(stepMs: number): void {
    this.stepMs = stepMs;
  }

  /** Stops where it is going: it finishes the step it is on, and stands there. Nothing it was walking to is called. */
  public halt(): void {
    this.path = this.path.slice(0, this.index + (this.progress > 0 ? 2 : 1));
    this.arrived = null;
  }

  /** Turns to look one way, standing. */
  public face(direction: Direction): void {
    this.facingValue = direction;
    this.draw();
  }

  /** Fades out where it stands: through a door, or giving up. */
  public fadeOut(then?: () => void): void {
    if (this.fading || this.goneValue) {
      return;
    }
    this.fading = { elapsedMs: 0, then: then ?? null };
  }

  public destroy(): void {
    this.goneValue = true;
    this.sprite.destroy();
  }

  /**
   * A frame of walking. `taken` says whether somebody else is on a tile it is
   * about to step onto: it waits, and gives up after a while rather than
   * standing there for ever.
   */
  public update(deltaMs: number, taken: (tile: GridPosition) => boolean): void {
    if (this.goneValue) {
      return;
    }
    if (this.fading) {
      this.fading.elapsedMs += deltaMs;
      this.sprite.setAlpha(Math.max(0, 1 - this.fading.elapsedMs / FADE_MS));
      if (this.fading.elapsedMs >= FADE_MS) {
        const then = this.fading.then;
        this.destroy();
        then?.();
      }
      return;
    }
    let leftMs = deltaMs;
    const leader = this.followsBehind;
    while (!this.standing && leftMs > 0) {
      const next = this.path[this.index + 1];
      if (this.progress === 0) {
        const led = this.leads?.() ?? null;
        const apart = (a: GridPosition, b: GridPosition): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
        const ahead = this.path.slice(this.index + 1);
        if (led && this.overtaken && ahead.some((tile) => apart(tile, led.them) === 0)) {
          const instead = this.overtaken;
          this.overtaken = null;
          this.leads = null;
          instead();
          continue;
        }
        if (led && apart(next, led.them) > LEAD_REACH && apart(led.them, led.to) > apart(next, led.to)) {
          break;
        }
        if (taken(next) || (leader?.holds(next) ?? false)) {
          this.waitedMs += leftMs;
          if (this.waitedMs >= GIVE_UP_MS && !this.patient) {
            this.fadeOut(this.arrived ?? undefined);
            this.arrived = null;
          }
          break;
        }
        this.waitedMs = 0;
        this.facingValue = directionOf(this.tile, next) ?? this.facingValue;
        this.strides += 1;
      }
      const tick = advanceStepClock(this.progress, leftMs, this.stepMs);
      this.progress = tick.progress;
      leftMs = tick.overflowMs;
      if (this.progress >= 1) {
        this.index += 1;
        this.progress = 0;
        if (this.standing) {
          this.finish();
        }
      } else {
        leftMs = 0;
      }
    }
    this.draw();
  }

  private finish(): void {
    this.draw();
    const then = this.arrived;
    this.arrived = null;
    then?.();
  }

  private draw(): void {
    if (this.goneValue) {
      return;
    }
    const from = this.tile;
    const to = this.path[this.index + 1] ?? from;
    const x = from.x + (to.x - from.x) * this.progress;
    const y = from.y + (to.y - from.y) * this.progress;
    // A stride for the first half of a step and standing for the second, the
    // feet taking turns, as a person in FireRed walks.
    const striding = this.progress > 0 && this.progress < 0.5;
    const frames = getWalkFrames(this.facingValue, this.appearance.sheetColumns);
    this.sprite
      .setPosition(Math.round(x * TILE_SIZE), Math.round(y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET))
      .setDepth(atRow(FIGURE_BAND, y))
      .setFrame(striding ? frames[this.strides % 2 === 0 ? 2 : 0] : worldCharacterIdleFrame(this.appearance, this.facingValue));
  }
}

/** Which way one tile is from the next one over, or null when they are not neighbours. */
function directionOf(from: GridPosition, to: GridPosition): Direction | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return (Object.keys(DIRECTION_DELTAS) as Direction[]).find((direction) => DIRECTION_DELTAS[direction].x === dx && DIRECTION_DELTAS[direction].y === dy) ?? null;
}
