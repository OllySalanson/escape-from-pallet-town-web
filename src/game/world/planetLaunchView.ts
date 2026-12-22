import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { GridPosition } from '../movement/gridMovement';
import { CHARACTER_FEET_PIXEL_Y } from '../playerFrames';
import { TILE_SIZE } from '../worldMap';
import { characterDesignTextureKey, type CastCharacterDesignId } from './characterDesigns';
import { CANOPY_BAND, FIGURE_BAND, MARKER_BAND, atRow } from './depths';
import { lookingAt, type PlanetCat } from './planetCat';
import {
  BEHIND_MS,
  CAT_GOES_AT_MS,
  CAT_LOOKS_AT_MS,
  CAT_STEP_MS,
  LAUNCHED_MS,
  LETS_GO_AT_MS,
  WOBBLE_MS,
  WORDS_AT_MS,
  flungAt,
  ringDots,
  starFor,
  starPoints,
  trailBehind,
  type FlungSize,
  type Spot,
} from './planetLaunch';
import { seatWords, type PlanetEye } from './planetSightingView';
import { WORDS_FOR_MS } from './planetSightings';

/** The two of them flung, a row each, a cell each for how near they are (`scripts/draw-planet-pair.mjs`). */
export const PLANET_LAUNCH_TEXTURE = 'planetLaunch';
export const PLANET_LAUNCH_PATH = 'assets/planet-launch.png';
export const PLANET_LAUNCH_CELL = 48;
const SIZES: readonly FlungSize[] = ['closest', 'close', 'near', 'further', 'far'];
/** Over every crown on the map and under what is written on the screen. */
const IN_THE_AIR = CANOPY_BAND + 0.09;
/** The middle of somebody stood on a tile is this far over the middle of it. */
const BODY_LIFT = 4;
const GOLD = 0xf8d030;
const GOLD_BEHIND = 0xc08818;
const STAR = 0xfff4a8;
const SHADOW = 0x181020;

/** A star one of them went out as: four points that thicken to a bright middle, lined in the dark. */
export function paintStar(on: Phaser.GameObjects.Graphics, atX: number, atY: number, points: number): void {
  if (points <= 0) {
    return;
  }
  const [x, y] = [Math.round(atX), Math.round(atY)];
  const cross = (long: number, thick: number): void => {
    on.fillRect(x - long, y - thick, long * 2 + 1, thick * 2 + 1).fillRect(x - thick, y - long, thick * 2 + 1, long * 2 + 1);
  };
  const [half, quarter] = [Math.floor(points / 2), Math.floor(points / 4)];
  on.fillStyle(SHADOW, 1);
  cross(points + 1, 1);
  cross(half + 1, 2);
  cross(quarter + 1, quarter + 1);
  on.fillStyle(GOLD, 1);
  cross(points, 0);
  cross(half, 1);
  on.fillStyle(STAR, 1);
  cross(half, 0);
  cross(quarter, quarter);
  on.fillStyle(0xffffff, 1);
  cross(quarter, 0);
}

export interface PlanetLaunchOptions {
  /** Who goes up, and the tile each stands on: hers, then his. */
  readonly who: readonly [CastCharacterDesignId, CastCharacterDesignId];
  readonly stands: readonly [GridPosition, GridPosition];
  readonly says: string;
  /** Where she goes out as a star, in the world's pixels, asked as they are let go of. */
  readonly star: () => Spot;
  /** MEOWTH, left behind: the player it looks at, and the way it walks off after them, its own tile first. */
  readonly cat: PlanetCat | undefined;
  readonly player: () => GridPosition;
  readonly catWay: () => readonly GridPosition[];
  /** As they are let go of: what it does to everything else. */
  readonly onLetGo: () => void;
  /** The browser asks for reduced motion: they are two stars, and gone. */
  readonly still: boolean;
}

/** TEAM PLANET's pair sent flying, as the raid draws it (`planetLaunch.ts`). Nothing waits for it: the player may walk off through the middle of it. */
export class PlanetLaunchView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetLaunchOptions;
  private readonly people: readonly Phaser.GameObjects.Sprite[];
  private readonly flung: readonly Phaser.GameObjects.Sprite[];
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly air: Phaser.GameObjects.Graphics;
  /** The middle of the ground between them, up at the height of their middles. */
  private readonly middle: Spot;
  private readonly from: readonly [Spot, Spot];
  private star: Spot | null = null;
  private bubble: SpeechBubble | null = null;
  private ms = 0;

  public constructor(scene: Phaser.Scene, options: PlanetLaunchOptions) {
    this.scene = scene;
    this.options = options;
    const [her, him] = options.stands;
    this.middle = { x: ((her.x + him.x + 1) / 2) * TILE_SIZE, y: ((her.y + him.y + 1) / 2) * TILE_SIZE - BODY_LIFT };
    const fromMiddle = (tile: GridPosition): Spot => ({ x: (tile.x + 0.5) * TILE_SIZE - this.middle.x, y: (tile.y + 0.5) * TILE_SIZE - BODY_LIFT - this.middle.y });
    this.from = [fromMiddle(her), fromMiddle(him)];
    this.ground = scene.add.graphics().setDepth(atRow(MARKER_BAND, Math.max(her.y, him.y)));
    this.air = scene.add.graphics().setDepth(IN_THE_AIR + 0.002);
    this.people = options.who.map((design, who) =>
      scene.add
        .sprite(options.stands[who].x * TILE_SIZE, (options.stands[who].y + 1) * TILE_SIZE - CHARACTER_FEET_PIXEL_Y, characterDesignTextureKey(design), 0)
        .setOrigin(0, 0)
        .setDepth(atRow(FIGURE_BAND, options.stands[who].y)),
    );
    this.flung = options.who.map((_design, who) =>
      scene.add.sprite(0, 0, PLANET_LAUNCH_TEXTURE, who * SIZES.length).setOrigin(0.5, 0.5).setDepth(IN_THE_AIR).setVisible(false),
    );
    this.draw();
  }

  /** Every one of them still on the screen, as they are drawn: what the clock and the compass are seen through over. */
  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    const { cat } = this.options;
    return [...this.people, ...this.flung, ...(cat ? [cat.sprite] : [])].filter((sprite) => sprite.active && sprite.visible);
  }

  /** Whether the street hushes for them. */
  public get playing(): boolean {
    return this.ms < LAUNCHED_MS || this.bubble !== null;
  }

  public get gone(): boolean {
    return !this.playing && (this.options.cat?.gone ?? true);
  }

  public update(deltaMs: number, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    const before = this.ms;
    this.ms += deltaMs;
    const passes = (at: number): boolean => before < at && this.ms >= at;
    if (passes(WOBBLE_MS) && !this.options.still) {
      audioManager.play('planetBeam');
    }
    if (passes(LETS_GO_AT_MS)) {
      this.star = this.options.star();
      audioManager.play('flee');
      this.options.onLetGo();
    }
    if (passes(WORDS_AT_MS)) {
      this.bubble = new SpeechBubble(this.scene).say(this.options.says);
    }
    for (const who of [0, 1] as const) {
      if (starFor(before, who) < 0 && starFor(this.ms, who) >= 0) {
        audioManager.play('shinySparkle');
      }
    }
    if (this.bubble && this.ms >= WORDS_AT_MS + WORDS_FOR_MS) {
      this.bubble.destroy();
      this.bubble = null;
    }
    this.draw();
    this.moveCat(deltaMs, passes);
    if (this.bubble) {
      // Where they went up from, and not after them: they are off faster than it is read.
      seatWords(this.bubble, { x: this.middle.x - TILE_SIZE / 2, y: this.middle.y - TILE_SIZE }, eye, clearOf);
    }
  }

  private draw(): void {
    const { ms, middle, options } = this;
    this.ground.clear();
    this.air.clear();
    if (!options.still) {
      this.drawGold(ringDots(ms).map((dot) => ({ ...dot, wide: 2, ink: dot.behind ? GOLD_BEHIND : GOLD })));
    }
    const star = this.star ? { x: this.star.x - middle.x, y: this.star.y - middle.y } : { x: 0, y: 0 };
    for (const who of [0, 1] as const) {
      const [person, flying] = [this.people[who], this.flung[who]];
      const at = flungAt(ms, who, this.from[who], star);
      // With reduced motion they stand until they are let go of, and are not there.
      const standing = at?.as === 'standing' || (options.still && ms < LETS_GO_AT_MS + who * BEHIND_MS);
      const inTheAir = !standing && !options.still && at !== undefined && at.as !== 'star';
      person.setVisible(standing).setX(options.stands[who].x * TILE_SIZE + (at?.as === 'standing' && !options.still ? at.x - this.from[who].x : 0));
      flying.setVisible(inTheAir);
      if (!options.still) {
        this.drawGold(trailBehind(ms, who, this.from[who], star).map((piece) => ({ ...piece, ink: piece.wide > 1 ? GOLD : GOLD_BEHIND })));
      }
      if (!at || standing) {
        continue;
      }
      if (inTheAir) {
        flying
          .setFrame(who * SIZES.length + SIZES.indexOf(at.as))
          .setPosition(middle.x + at.x, middle.y + at.y)
          .setAngle(at.turn * 90)
          .setDepth(IN_THE_AIR + (at.behind ? 0 : 0.003));
        if (ms < LETS_GO_AT_MS) {
          this.drawShadow(middle.x + at.x, at.risen);
        }
      } else if (at.as === 'star') {
        paintStar(this.air, middle.x + at.x, middle.y + at.y, starPoints(starFor(ms, who)) - who * 2);
      }
    }
  }

  /** Gold in the air, lined in the dark as they are, so it is as plain over sand as over trees: all of the line first, or each piece would be lined over the last. */
  private drawGold(pieces: readonly { readonly x: number; readonly y: number; readonly wide: number; readonly ink: number }[]): void {
    const { x, y } = this.middle;
    this.air.fillStyle(SHADOW, 1);
    for (const piece of pieces) {
      this.air.fillRect(x + piece.x - 1, y + piece.y - 1, piece.wide + 2, piece.wide + 2);
    }
    for (const piece of pieces) {
      this.air.fillStyle(piece.ink, 1).fillRect(x + piece.x, y + piece.y, piece.wide, piece.wide);
    }
  }

  /** What is left of them on the ground: smaller the higher they are. */
  private drawShadow(x: number, risen: number): void {
    const wide = Math.max(4, Math.round(12 - risen * 6));
    const left = Math.round(x - wide / 2);
    const y = Math.round(this.middle.y + BODY_LIFT + TILE_SIZE / 2 - 3);
    this.ground.fillStyle(SHADOW, 0.3).fillRect(left, y, wide, 2).fillRect(left + 1, y - 1, wide - 2, 1).fillRect(left + 1, y + 2, wide - 2, 1);
  }

  /** MEOWTH: at the pair as they go round, up after them, at the player, and off. */
  private moveCat(deltaMs: number, passes: (at: number) => boolean): void {
    const { cat, stands, player, catWay, still } = this.options;
    if (!cat) {
      return;
    }
    if (passes(CAT_GOES_AT_MS)) {
      cat.walk(still ? [] : catWay(), CAT_STEP_MS, true);
    } else if (this.ms < CAT_GOES_AT_MS) {
      cat.look(this.ms >= CAT_LOOKS_AT_MS ? lookingAt(cat.tile, player()) : this.ms >= LETS_GO_AT_MS ? 'up' : lookingAt(cat.tile, stands[0]));
    }
    cat.update(deltaMs);
  }

  public destroy(): void {
    this.bubble?.destroy();
    this.bubble = null;
    this.options.cat?.destroy();
    for (const thing of [...this.people, ...this.flung, this.ground, this.air]) {
      thing.destroy();
    }
  }
}
