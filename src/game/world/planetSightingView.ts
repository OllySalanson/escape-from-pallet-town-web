import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { ScriptedWalker } from '../base/scriptedWalker';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { HUNTER_GLOW_DEPTH } from '../ui/HunterEdgeGlow';
import { CHARACTER_FEET_PIXEL_Y, CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { TILE_SIZE } from '../worldMap';
import { atRow, FIGURE_BAND } from './depths';
import { lookingAt } from './planetCat';
import {
  DROP_LANDS_MS,
  dropHeight,
  dropShare,
  HELD_HEIGHT,
  RUN_AT_MS,
  RUN_STEP_MS,
  RUNS_BEHIND,
  SHOUT_AT_MS,
  WORDS_FOR_MS,
  type PlanetPass,
  type PlanetSighting,
} from './planetSightings';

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

/** Whether somebody drawn there is whole on the screen. */
const whollyOn = ({ x, y }: { readonly x: number; readonly y: number }, eye: PlanetEye): boolean =>
  x >= eye.left && x + TILE_SIZE <= eye.right && y >= eye.top && y + TILE_SIZE * 2 <= eye.bottom;

/** Whether nothing of them, nor of what is over their head, is. */
const isOff = ({ x, y }: { readonly x: number; readonly y: number }, eye: PlanetEye): boolean =>
  x + TILE_SIZE <= eye.left || x >= eye.right || y + TILE_SIZE * 2 <= eye.top || y - TILE_SIZE >= eye.bottom;

/**
 * Words over somebody's head - and still on the screen, at the edge they went
 * off by, once they are away: they run faster than their words are read.
 *
 * Where the clock and the compass leave no room over them, words are put up past
 * those, and on a small phone that was off the top of the screen: THE BOSS's only
 * line in a raid was one row of pixels (a playtest, 22 Dec 2026). There they
 * hang under the speaker instead, from `feet`, until there is room again to spare.
 *
 * And where whoever is reading them stands in the way of that as well, they are
 * wherever is nearest `stands`, which is what the speaker takes up: his line was
 * put off the bottom of a small phone instead, with the hole they are in by the
 * right of it (24 Dec 2026).
 */
export function seatWords(
  bubble: SpeechBubble,
  at: { readonly x: number; readonly y: number },
  eye: PlanetEye,
  clearOf: () => readonly BubbleBox[],
  feet = at.y + CHARACTER_FEET_PIXEL_Y + 1,
  stands: BubbleBox = { x: at.x, y: at.y + CHARACTER_HEAD_PIXEL_Y, width: TILE_SIZE, height: Math.max(1, feet - at.y - CHARACTER_HEAD_PIXEL_Y) },
): void {
  const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));
  const x = within(at.x + TILE_SIZE / 2, eye.left + EDGE, eye.right - EDGE);
  const tip = within(at.y + CHARACTER_HEAD_PIXEL_Y, eye.top + bubble.height + EDGE * 2, eye.bottom - EDGE);
  const seated = clearOf();
  if (bubble.wouldSit(x, Math.round(tip), null, seated).y >= eye.top + (bubble.hangs ? TILE_SIZE : 0)) {
    bubble.place(x, Math.round(tip), null, seated);
  } else {
    const under = bubble.placeUnder(x, Math.round(within(feet, eye.top + EDGE, eye.bottom - bubble.height - EDGE * 2)), null, seated);
    if (under.y + under.height > eye.bottom) {
      bubble.placeNear(stands, { left: eye.left, top: eye.top, width: eye.right - eye.left, height: eye.bottom - eye.top }, seated);
    }
  }
}

export interface PlanetSightingOptions {
  readonly sighting: PlanetSighting;
  /** Where each of them stands, as many of `sighting.who` as there was room for (`standsRound`, `standsOutFrom`). */
  readonly stands: readonly GridPosition[];
  /** The mission's thing where it lies, and the light over it, when the first of them has hold of it. */
  readonly thing: { readonly icon: Phaser.GameObjects.Image; readonly gleam: Phaser.GameObjects.Graphics | undefined } | undefined;
  /** The "!" a figure raises, drawn over a tile. */
  readonly raiseMark: (tile: GridPosition) => Phaser.GameObjects.Graphics;
  /** What they have eyes for until they see somebody, if it is not a look round (`planetEmptyBall.ts`). */
  readonly looksAt?: () => GridPosition;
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
  /** How long their words have been up, or null with nothing said yet. */
  private spokenMs: number | null = null;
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

  /** Whether their words are up, so nobody else calls out over them. */
  public get talking(): boolean {
    return this.bubble !== null;
  }

  /** Those of them still here, as they are drawn: what the raid's clock and compass are seen through over. */
  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return this.figures.filter((figure) => !figure.gone).map((figure) => figure.figure);
  }

  /** Whether any of them can be seen in this much of the world. */
  public inSight(eye: PlanetEye): boolean {
    return this.figures.some((figure) => {
      const { x, y } = figure.drawnAt;
      return !figure.gone && x < eye.right && x + TILE_SIZE > eye.left && y + CHARACTER_HEAD_PIXEL_Y < eye.bottom && y + CHARACTER_FEET_PIXEL_Y > eye.top;
    });
  }

  /** All of them off, and nothing left to say. */
  public get gone(): boolean {
    return this.seen && !this.bubble && this.figures.every((figure) => figure.gone);
  }

  /** They have seen the player, or a hunter: each looks at who it is, and will run its own way. */
  public seeSomebody(looks: readonly Direction[], ways: readonly (readonly GridPosition[])[]): void {
    this.seenMs = 0;
    this.ways = ways;
    this.figures.forEach((figure, index) => figure.face(looks[index]));
    // Not with their words up already: they stand a tile apart, and a mark over either lands on the words.
    this.marks = this.bubble ? [] : this.options.stands.map((stand) => this.options.raiseMark(stand));
    audioManager.play('trainerSpotted');
  }

  /** A frame of it, `clearOf` being what their words may not cover. */
  public update(deltaMs: number, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    this.speak(deltaMs, eye);
    this.act(deltaMs);
    if (this.bubble) {
      seatWords(this.bubble, this.figures[0].drawnAt, eye, clearOf);
    }
  }

  /** Their words: from when they are on the screen if they are to be overheard, else as they go, and until they are read. */
  private speak(deltaMs: number, eye: PlanetEye): void {
    const onScreen = whollyOn(this.figures[0].drawnAt, eye);
    if (this.spokenMs !== null && !this.seen && !onScreen) {
      // Walked away from before they saw anybody: said again to whoever comes back.
      this.hush();
      this.spokenMs = null;
    }
    if (this.spokenMs !== null) {
      this.spokenMs += deltaMs;
      if (this.seen && this.spokenMs >= WORDS_FOR_MS) {
        this.hush();
      }
      return;
    }
    const due = this.options.sighting.overheard ? onScreen || this.seen : this.seenMs !== null && this.seenMs + deltaMs >= SHOUT_AT_MS;
    if (due) {
      this.spokenMs = 0;
      // Said from the very edge of the screen by the end of it, where the red rim and a hunter's frost are.
      this.bubble = new SpeechBubble(this.scene, HUNTER_GLOW_DEPTH + 0.1).say(this.options.sighting.says);
    }
  }

  private act(deltaMs: number): void {
    if (this.seenMs === null) {
      this.waitedMs += deltaMs;
      const { looksAt } = this.options;
      if (looksAt) {
        this.figures.forEach((figure) => figure.face(lookingAt(figure.tile, looksAt())));
      } else if (!this.options.still) {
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
  }

  public destroy(): void {
    this.holdTheThing(1, 0);
    this.dropMarks();
    this.hush();
    this.figures.forEach((figure) => figure.destroy());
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

  private hush(): void {
    this.bubble?.destroy();
    this.bubble = null;
  }

  private dropMarks(): void {
    this.marks.forEach((mark) => mark.destroy());
    this.marks = [];
  }
}

export interface PlanetPassOptions {
  readonly sighting: PlanetSighting;
  readonly pass: PlanetPass;
  readonly says: string;
  /** The picture of the thing, for over the first one's head. */
  readonly thing: Phaser.GameObjects.Image;
  /** The browser asks for reduced motion: they stand where they would have come out, and are gone. */
  readonly still: boolean;
}

/** TEAM PLANET running by with a mission's thing, on the way to where they are met over it (`runPast`). */
export class PlanetPassView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetPassOptions;
  private readonly figures: readonly ScriptedWalker[];
  /** Which of them have been on the screen: off it again, they are gone. */
  private readonly shown = new Set<ScriptedWalker>();
  private bubble: SpeechBubble | null = null;
  private spokenMs: number | null = null;

  public constructor(scene: Phaser.Scene, options: PlanetPassOptions) {
    this.scene = scene;
    this.options = options;
    const { sighting, still, pass } = options;
    const { path, joins } = pass;
    this.figures = sighting.who.slice(0, 2).map((design, index) => {
      const starts = (still ? joins : RUNS_BEHIND) - index * RUNS_BEHIND;
      const figure = ScriptedWalker.standing(scene, design, path[starts], 'down', RUN_STEP_MS);
      if (!still) {
        figure.walk(path.slice(starts), () => figure.fadeOut());
      }
      return figure;
    });
    this.carryTheThing();
  }

  /** Those of them still here and the thing over the first one's head, as they are drawn: what the raid's clock and compass are seen through over. */
  public get sprites(): readonly (Phaser.GameObjects.Sprite | Phaser.GameObjects.Image)[] {
    const { thing } = this.options;
    return [...this.figures.filter((figure) => !figure.gone).map((figure) => figure.figure), ...(thing.visible ? [thing] : [])];
  }

  /** Whether the first of them has been on the screen, so this was them going by. */
  public get seen(): boolean {
    return this.shown.has(this.figures[0]);
  }

  /** All of them off, and nothing left to say. */
  public get gone(): boolean {
    return !this.bubble && this.figures.every((figure) => figure.gone);
  }

  /** A frame of it, `clearOf` being what their words may not cover. */
  public update(deltaMs: number, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    for (const figure of this.figures) {
      figure.update(deltaMs, () => false);
      if (whollyOn(figure.drawnAt, eye)) {
        this.shown.add(figure);
      } else if (this.shown.has(figure) && !figure.gone && isOff(figure.drawnAt, eye)) {
        figure.destroy();
      }
    }
    this.carryTheThing();
    this.speak(deltaMs);
    if (this.bubble) {
      seatWords(this.bubble, this.speaker.drawnAt, eye, () => [...clearOf(), ...this.heldThing()]);
    }
  }

  /**
   * Whoever shouts is the one at the back, with nothing in hand: over the head
   * of the first, their words were drawn on top of the very thing to be chased.
   */
  private get speaker(): ScriptedWalker {
    return this.figures[this.figures.length - 1];
  }

  /** Where the thing is held over the first one's head, for the words to keep clear of. */
  private heldThing(): BubbleBox[] {
    const { x, y, visible } = this.options.thing;
    return visible ? [{ x: x - TILE_SIZE / 2, y: y - TILE_SIZE / 2, width: TILE_SIZE, height: TILE_SIZE }] : [];
  }

  /** Their words, from when whoever shouts them is on the screen and until they are read. */
  private speak(deltaMs: number): void {
    if (this.spokenMs === null) {
      if (this.shown.has(this.speaker)) {
        this.spokenMs = 0;
        this.bubble = new SpeechBubble(this.scene).say(this.options.says);
        audioManager.play('flee');
      }
      return;
    }
    this.spokenMs += deltaMs;
    if (this.bubble && this.spokenMs >= WORDS_FOR_MS) {
      this.bubble.destroy();
      this.bubble = null;
      if (this.options.still) {
        this.figures.forEach((figure) => figure.fadeOut());
      }
    }
  }

  /** Over the first one's head, up a pixel on every other step as they run. */
  private carryTheThing(): void {
    const { thing } = this.options;
    const [first] = this.figures;
    if (first.gone) {
      thing.setVisible(false);
      return;
    }
    const { x, y } = first.drawnAt;
    const jolt = first.toward ? Math.abs(first.tile.x + first.tile.y) % 2 : 0;
    const row = Math.max(first.tile.y, first.toward?.y ?? first.tile.y);
    thing
      .setPosition(x + TILE_SIZE / 2, y + CHARACTER_FEET_PIXEL_Y - TILE_SIZE / 2 - HELD_HEIGHT - jolt)
      .setDepth(atRow(FIGURE_BAND, row) + 0.0004);
  }

  public destroy(): void {
    this.bubble?.destroy();
    this.bubble = null;
    this.figures.forEach((figure) => figure.destroy());
    this.options.thing.destroy();
  }
}
