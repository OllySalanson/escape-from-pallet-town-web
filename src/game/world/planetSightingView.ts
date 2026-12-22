import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { ScriptedWalker } from '../base/scriptedWalker';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { TILE_SIZE } from '../worldMap';
import { atRow, FIGURE_BAND } from './depths';
import { DROP_LANDS_MS, dropHeight, dropShare, HELD_HEIGHT, RUN_AT_MS, RUN_STEP_MS, SHOUT_AT_MS, SHOUT_FOR_MS, type PlanetSighting } from './planetSightings';

/** A lookout's look round: this way and that, and long enough each way to be a look. */
const LOOKS: readonly Direction[] = ['down', 'left', 'down', 'right'];
const LOOK_MS = 700;
/** How near the screen's edge a shout from somebody gone off it is said, in pixels. */
const EDGE = 6;

/** The screen's own edges in the world's pixels. */
export interface PlanetEye {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface PlanetSightingOptions {
  readonly sighting: PlanetSighting;
  /** Where each of them stands, as many of `sighting.who` as there was room for (`standsRound`). */
  readonly stands: readonly GridPosition[];
  /** The mission's thing where it lies, and the light over it, when the first of them has hold of it. */
  readonly thing: { readonly icon: Phaser.GameObjects.Image; readonly gleam: Phaser.GameObjects.Graphics | undefined } | undefined;
  /** The "!" a figure raises, drawn over a tile. */
  readonly raiseMark: (tile: GridPosition) => Phaser.GameObjects.Graphics;
  /** The browser asks for reduced motion: they are gone from where they stand. */
  readonly still: boolean;
}

/** TEAM PLANET over a mission's thing, as the raid draws them (`planetSightings.ts`). */
export class PlanetSightingView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetSightingOptions;
  private readonly figures: readonly ScriptedWalker[];
  private marks: Phaser.GameObjects.Graphics[] = [];
  private bubble: SpeechBubble | null = null;
  private seenMs: number | null = null;
  private waitedMs = 0;
  private ways: readonly (readonly GridPosition[])[] = [];
  /** Where the thing lies, once it is dropped, and what its light and its picture stand at there. */
  private readonly lies: { readonly x: number; readonly y: number; readonly depth: number; readonly gleamY: number };

  public constructor(scene: Phaser.Scene, options: PlanetSightingOptions) {
    this.scene = scene;
    this.options = options;
    this.figures = options.stands.map((stand, index) => ScriptedWalker.standing(scene, options.sighting.who[index], stand, 'down', RUN_STEP_MS));
    const { icon, gleam } = options.thing ?? {};
    this.lies = { x: icon?.x ?? 0, y: icon?.y ?? 0, depth: icon?.depth ?? 0, gleamY: gleam?.y ?? 0 };
    this.holdTheThing(0, HELD_HEIGHT);
  }

  public get stands(): readonly GridPosition[] {
    return this.options.stands;
  }

  public get seen(): boolean {
    return this.seenMs !== null;
  }

  /** Whether their shout is up, so nobody else calls out over it. */
  public get shouting(): boolean {
    return this.bubble !== null;
  }

  /** All of them off, and nothing left to say. */
  public get gone(): boolean {
    return this.seen && !this.bubble && this.figures.every((figure) => figure.gone);
  }

  /** They have seen the player: each looks at them, and will run its own way. */
  public seeThePlayer(looks: readonly Direction[], ways: readonly (readonly GridPosition[])[]): void {
    this.seenMs = 0;
    this.ways = ways;
    this.figures.forEach((figure, index) => figure.face(looks[index]));
    this.marks = this.options.stands.map((stand) => this.options.raiseMark(stand));
    audioManager.play('trainerSpotted');
  }

  /** A frame of it, `clearOf` being what a shout may not cover. */
  public update(deltaMs: number, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    if (this.seenMs === null) {
      this.waitedMs += deltaMs;
      if (!this.options.still) {
        const look = LOOKS[Math.floor(this.waitedMs / LOOK_MS) % LOOKS.length];
        this.figures.forEach((figure) => figure.facing !== look && figure.face(look));
      }
      return;
    }
    const before = this.seenMs;
    this.seenMs += deltaMs;
    const passes = (atMs: number): boolean => before < atMs && this.seenMs! >= atMs;
    if (this.options.thing) {
      this.holdTheThing(this.options.still ? 1 : dropShare(this.seenMs), this.options.still ? 0 : dropHeight(this.seenMs));
      if (passes(DROP_LANDS_MS)) {
        audioManager.play('bagDropped');
      }
    }
    if (passes(SHOUT_AT_MS)) {
      this.dropMarks();
      this.bubble = new SpeechBubble(this.scene).say(this.options.sighting.shout);
    }
    if (passes(RUN_AT_MS)) {
      audioManager.play('flee');
      this.figures.forEach((figure, index) => {
        if (this.options.still) {
          figure.fadeOut();
        } else {
          figure.walk(this.ways[index], () => figure.fadeOut());
        }
      });
    }
    this.figures.forEach((figure) => figure.update(deltaMs, () => false));
    if (this.seenMs >= SHOUT_AT_MS + SHOUT_FOR_MS) {
      this.bubble?.destroy();
      this.bubble = null;
    }
    this.seatTheShout(eye, clearOf);
  }

  public destroy(): void {
    this.holdTheThing(1, 0);
    this.dropMarks();
    this.bubble?.destroy();
    this.bubble = null;
    this.figures.forEach((figure) => figure.destroy());
  }

  /**
   * Over the first one's head - and still on the screen, at the edge they went
   * off by, once they are away: they run faster than their shout is read.
   */
  private seatTheShout(eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    if (!this.bubble) {
      return;
    }
    const at = this.figures[0].drawnAt;
    const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));
    const x = within(at.x + TILE_SIZE / 2, eye.left + EDGE, eye.right - EDGE);
    const tip = within(at.y + CHARACTER_HEAD_PIXEL_Y, eye.top + this.bubble.height + EDGE * 2, eye.bottom - EDGE);
    this.bubble.place(x, Math.round(tip), null, clearOf());
  }

  /** The thing this much of the way (0 to 1) from over their head to where it lies, and this high off the ground, its light with it. */
  private holdTheThing(share: number, height: number): void {
    const { thing, stands } = this.options;
    if (!thing?.icon.active) {
      return;
    }
    const { lies } = this;
    const stand = { x: stands[0].x * TILE_SIZE + TILE_SIZE / 2, y: stands[0].y * TILE_SIZE + TILE_SIZE / 2 };
    const x = Math.round(stand.x + (lies.x - stand.x) * share);
    const y = Math.round(stand.y + (lies.y - stand.y) * share) - height;
    const down = share === 1 && height === 0;
    thing.icon.setPosition(x, y).setDepth(down ? lies.depth : atRow(FIGURE_BAND, Math.max(stands[0].y, Math.floor(lies.y / TILE_SIZE))) + 0.0004);
    if (thing.gleam?.active) {
      thing.gleam.setPosition(x, y + lies.gleamY - lies.y);
    }
  }

  private dropMarks(): void {
    this.marks.forEach((mark) => mark.destroy());
    this.marks = [];
  }
}
