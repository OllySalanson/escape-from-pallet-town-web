import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { GridPosition } from '../movement/gridMovement';
import { CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { LITTLE_BIRDS_TEXTURE, paintLittleBirds } from '../ui/Flocks';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, atRow, overTheTrees } from './depths';
import { lookingAt, type PlanetCat } from './planetCat';
import {
  ACT_NATURAL,
  CROWS_WIDE,
  FOUND_OUT_MS,
  FREEZES_AT_MS,
  HOPPED_OFF_MS,
  HOP_HIGH,
  HOP_MS,
  PERCHES,
  hopping,
  idling,
  perched,
  startOf,
  type CrowPose,
  type PlanetScarecrows,
} from './planetScarecrows';
import { seatWords, type PlanetEye } from './planetSightingView';
import { LEAVING_ORBIT, WORDS_FOR_MS } from './planetSightings';

/** The two of them on their poles, hers over his (`scripts/draw-planet-scarecrows.mjs`). */
export const PLANET_SCARECROWS_TEXTURE = 'planetScarecrows';
export const PLANET_SCARECROWS_PATH = 'assets/planet-scarecrows.png';
export const PLANET_SCARECROWS_CELL = { frameWidth: 32, frameHeight: 48 } as const;
const POSES: readonly CrowPose[] = ['lean', 'scratch', 'left', 'you', 'right', 'aghast'];

const WORDS_AT_MS = 120;
/** MEOWTH has a look at whoever it was, and goes after them. */
const CAT_GOES_AT_MS = FOUND_OUT_MS + 700;
const CAT_STEP_MS = 125;
/** Straw comes off them when they stretch, when they are found out, and wherever they land. */
const STRAW = [0xf8d030, 0xc08818, 0xfff4a8] as const;
const STRAW_MS = 460;
const BITS = 5;

export interface PlanetScarecrowsOptions {
  readonly crows: PlanetScarecrows;
  /** Whether they are scarecrows already, somebody having come back to them. */
  readonly frozen: boolean;
  readonly cat: PlanetCat | undefined;
  readonly player: () => GridPosition;
  /** Where MEOWTH goes when they have gone. */
  readonly catWay: () => readonly GridPosition[];
  readonly comingAt: () => readonly (GridPosition | null | undefined)[];
  readonly open: (tile: GridPosition) => boolean;
  readonly still: boolean;
}

/** TEAM PLANET being scarecrows, as the raid draws them (`planetScarecrows.ts`). Nothing waits for any of it. */
export class PlanetScarecrowsView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetScarecrowsOptions;
  private readonly figures: readonly Phaser.GameObjects.Sprite[];
  private readonly birds: readonly Phaser.GameObjects.Image[];
  private readonly straw: Phaser.GameObjects.Graphics;
  private loose: { readonly x: number; readonly y: number; ms: number }[] = [];
  private waitedMs = 0;
  private seenMs: number | null;
  private foundMs: number | null = null;
  /** The way they go, which is away from whoever has the can. */
  private way: 1 | -1 = 1;
  private bubble: SpeechBubble | null = null;
  private wordsMs = 0;

  public constructor(scene: Phaser.Scene, options: PlanetScarecrowsOptions) {
    this.scene = scene;
    this.options = options;
    this.seenMs = options.frozen ? Number.POSITIVE_INFINITY : null;
    paintLittleBirds(scene);
    this.figures = [0, 1].map(() => scene.add.sprite(0, 0, PLANET_SCARECROWS_TEXTURE, 0).setOrigin(0.5, 1));
    this.birds = PERCHES.map(() => scene.add.image(0, 0, LITTLE_BIRDS_TEXTURE, 'stand').setOrigin(0.5, 1));
    this.straw = scene.add.graphics();
    this.draw();
  }

  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return this.figures.filter((figure) => figure.visible);
  }

  /** Nobody has come yet. */
  public get waiting(): boolean {
    return this.seenMs === null;
  }

  /** Whether the street hushes for them. */
  public get playing(): boolean {
    return this.bubble !== null || (this.foundMs !== null && !this.gone);
  }

  public get gone(): boolean {
    // Asked for less motion, they are there until their words are read: with nobody under them, they were the player's.
    return this.foundMs !== null && this.foundMs >= (this.options.still ? WORDS_FOR_MS : HOPPED_OFF_MS);
  }

  /** Somebody is coming, and they know who. */
  public actNatural(): void {
    this.seenMs ??= 0;
  }

  /** The can is taken, and nobody is looking at a scarecrow like that. */
  public findOut(): void {
    if (this.foundMs === null) {
      this.foundMs = 0;
      this.seenMs ??= Number.POSITIVE_INFINITY;
      this.way = this.options.player().x > this.options.crows.position.x + CROWS_WIDE / 2 - 0.5 ? -1 : 1;
      audioManager.play('trainerSpotted');
      [0, 1].forEach((who) => this.shed(this.foot(who as 0 | 1)));
      if (this.options.still) {
        this.say(LEAVING_ORBIT);
      }
    }
  }

  public update(deltaMs: number, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    this.waitedMs += deltaMs;
    this.loose = this.loose.map((bit) => ({ ...bit, ms: bit.ms + deltaMs })).filter((bit) => bit.ms < STRAW_MS);
    if (this.foundMs !== null) {
      const before = this.foundMs;
      this.foundMs += deltaMs;
      this.goOff((at) => before < at && this.foundMs! >= at, before);
    } else if (this.seenMs !== null) {
      const before = this.seenMs;
      this.seenMs += deltaMs;
      this.freeze((at) => before < at && this.seenMs! >= at);
    }
    this.moveCat(deltaMs);
    this.draw();
    if (this.bubble) {
      this.wordsMs += deltaMs;
      if (this.wordsMs >= WORDS_FOR_MS) {
        this.say(null);
      } else {
        const [her, him] = this.figures;
        // Hers as she says it, and both of theirs as they go: from the middle of them.
        const x = this.foundMs === null ? her.x : (her.x + him.x) / 2;
        const ground = (this.options.crows.position.y + 1) * TILE_SIZE;
        // Over the hats of them at the top of a hop.
        const hats = ground - PLANET_SCARECROWS_CELL.frameHeight - (this.foundMs === null || this.options.still ? 0 : HOP_HIGH);
        seatWords(this.bubble, { x: x - TILE_SIZE / 2, y: hats - CHARACTER_HEAD_PIXEL_Y }, eye, clearOf, ground + 2);
      }
    }
  }

  private freeze(passes: (at: number) => boolean): void {
    if (passes(WORDS_AT_MS)) {
      this.say(ACT_NATURAL);
    }
    FREEZES_AT_MS.forEach((at, who) => {
      if (passes(at)) {
        audioManager.play('ledgeHop');
        this.shed(this.foot(who as 0 | 1));
      }
    });
  }

  private goOff(passes: (at: number) => boolean, before: number): void {
    if (this.options.still) {
      return;
    }
    if (passes(FOUND_OUT_MS)) {
      this.say(LEAVING_ORBIT);
    }
    for (const who of [0, 1] as const) {
      const now = hopping(this.foundMs!, who);
      if (now.hop > hopping(before, who).hop && this.figures[who].visible) {
        this.shed(this.foot(who));
        // One of them is enough to hear.
        if (who === 0) audioManager.play('ledgeHop');
      }
    }
  }

  private moveCat(deltaMs: number): void {
    const { cat, crows, player, comingAt, open, catWay, still } = this.options;
    if (!cat || cat.gone) {
      return;
    }
    cat.update(deltaMs);
    if (this.foundMs === null) {
      if (!cat.makeWay(comingAt(), open)) {
        cat.look(lookingAt(cat.tile, { x: crows.position.x + CROWS_WIDE / 2, y: crows.position.y }));
      }
    } else if (this.foundMs >= (still ? WORDS_FOR_MS : CAT_GOES_AT_MS) && !cat.walking) {
      cat.walk(still ? [] : catWay(), CAT_STEP_MS, true);
    } else {
      cat.look(lookingAt(cat.tile, player()));
    }
  }

  private say(words: string | null): void {
    this.bubble?.destroy();
    this.bubble = words === null ? null : new SpeechBubble(this.scene).say(words);
    this.wordsMs = 0;
  }

  /** The foot of one of their poles, wherever they have got to. */
  private foot(who: 0 | 1): { readonly x: number; readonly y: number } {
    const { crows, still } = this.options;
    const now = this.foundMs === null || still ? { along: 0, high: 0 } : hopping(this.foundMs, who);
    const start = this.foundMs !== null || this.seenMs === null || still ? 0 : startOf(this.seenMs, who);
    return { x: (crows.position.x + 1 + who * 2) * TILE_SIZE + now.along * this.way, y: (crows.position.y + 1) * TILE_SIZE - 1 - now.high - start };
  }

  private shed({ x, y }: { readonly x: number; readonly y: number }): void {
    if (!this.options.still) {
      this.loose.push({ x, y, ms: 0 });
    }
  }

  private pose(who: 0 | 1): CrowPose {
    if (this.foundMs !== null) {
      return 'aghast';
    }
    if (this.seenMs === null || this.seenMs < FREEZES_AT_MS[who]) {
      return this.seenMs === null ? idling(this.waitedMs, who, this.options.still) : 'lean';
    }
    const from = this.options.player().x + 0.5 - (this.options.crows.position.x + 1 + who * 2);
    return from < -1.5 ? 'left' : from > 1.5 ? 'right' : 'you';
  }

  private draw(): void {
    const { crows, still } = this.options;
    // Over whatever they are hopping over.
    const depth = this.foundMs === null || still ? atRow(FIGURE_BAND, crows.position.y) : overTheTrees(crows.position.y, 0.05);
    this.figures.forEach((figure, at) => {
      const { x, y } = this.foot(at as 0 | 1);
      figure.setPosition(x, y + 1).setFrame(at * POSES.length + POSES.indexOf(this.pose(at as 0 | 1))).setDepth(depth).setVisible(!this.gone);
    });
    PERCHES.forEach((perch, index) => {
      const foot = this.foot(perch.who);
      const up = this.foundMs !== null && !still ? hopping(this.foundMs, perch.who).high : 0;
      const share = this.foundMs === null ? 0 : (((this.foundMs - FOUND_OUT_MS) % HOP_MS) + HOP_MS) % HOP_MS;
      // Thrown up off them by every hop, and sat down again by every landing.
      this.birds[index]
        .setPosition(foot.x - PLANET_SCARECROWS_CELL.frameWidth / 2 + perch.x, foot.y + 1 - PLANET_SCARECROWS_CELL.frameHeight + perch.y - Math.round(up / 3))
        .setFrame(up > 0 ? (share < HOP_MS / 2 ? 'up' : 'down') : perched(this.waitedMs, index, still))
        .setFlipX(this.foundMs !== null ? this.way > 0 : index === 1)
        .setDepth(depth + 0.0003)
        .setVisible(!this.gone);
    });
    this.straw.clear().setDepth(depth + 0.0004);
    for (const { x, y, ms } of this.loose) {
      const share = ms / STRAW_MS;
      for (let bit = 0; bit < BITS; bit += 1) {
        const out = (bit - (BITS - 1) / 2) * (3 + share * 5);
        this.straw.fillStyle(STRAW[bit % STRAW.length], 1).fillRect(Math.round(x + out), Math.round(y - 3 - Math.sin(share * Math.PI) * (9 - Math.abs(out) / 3)), bit % 2 === 0 ? 3 : 2, 1);
      }
    }
  }

  public destroy(): void {
    this.bubble?.destroy();
    this.straw.destroy();
    [...this.figures, ...this.birds].forEach((image) => image.destroy());
  }
}
