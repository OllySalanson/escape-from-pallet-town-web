import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { ScriptedWalker } from '../base/scriptedWalker';
import { SpeechBubble, type BubbleBox } from '../base/speechBubble';
import type { GridPosition } from '../movement/gridMovement';
import { CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { LITTLE_BIRDS_TEXTURE, paintLittleBirds } from '../ui/Flocks';
import { TILE_SIZE } from '../worldMap';
import type { CharacterDesignId } from './characterDesigns';
import { FIGURE_BAND, atRow } from './depths';
import { lookingAt, type PlanetCat } from './planetCat';
import {
  FRIEND_TURNS_MS,
  GIVES_UP_MS,
  HOP_MS,
  OFF_THE_POLE_MS,
  STANDS_IT_MS,
  creep,
  foundAt,
  inTheAir,
  isAtTheirHeels,
  isCaught,
  type Creeper,
  type Followed,
  type Who,
} from './planetCreep';
import {
  ACT_NATURAL,
  CROWS_SAY,
  CROW_POSES,
  FREEZES_AT_MS,
  LEFT_BEHIND_FRAME,
  PERCHES,
  PLANET_SCARECROWS_CELL,
  PLANET_SCARECROWS_ROW,
  PLANET_SCARECROWS_TEXTURE,
  crowTiles,
  idling,
  perched,
  startOf,
  type CrowPose,
  type PlanetScarecrows,
} from './planetScarecrows';
import { seatWords, type PlanetEye } from './planetSightingView';
import { LEAVING_ORBIT, RUN_STEP_MS, WORDS_FOR_MS } from './planetSightings';

const WORDS_AT_MS = 120;
/** MEOWTH has a look at whoever it was, and goes after them. */
const CAT_GOES_AT_MS = OFF_THE_POLE_MS + 500;
const CAT_STEP_MS = 125;
/** They shake, for the last of it. */
const SHAKES_FOR_MS = 420;
/** Straw comes off them when they stretch, wherever they land, and all at once as they jump off. */
const STRAW = [0xf8d030, 0xc08818, 0xfff4a8] as const;
const STRAW_MS = 460;
const BITS = 5;
/** The birds go up as the poles are let go of, and sit down again. */
const FLAPS_MS = 420;
const BOTH: readonly Who[] = [0, 1];

export interface PlanetScarecrowsOptions {
  readonly crows: PlanetScarecrows;
  readonly who: readonly [CharacterDesignId, CharacterDesignId];
  /** Where their poles were left, by a player come back to them out of a fight: there is nobody on them. */
  readonly after?: readonly GridPosition[];
  /** Whether they are scarecrows already, somebody having come back to them. */
  readonly frozen: boolean;
  readonly cat: PlanetCat | undefined;
  readonly player: () => Pick<Followed, 'at' | 'facing'>;
  /** Where MEOWTH goes when their nerve has, and where each of them does. */
  readonly wayFrom: (tile: GridPosition) => readonly GridPosition[];
  readonly comingAt: () => readonly (GridPosition | null | undefined)[];
  /** Whether anybody can stand there; whether a pole can; and whether two left there can be walked round. */
  readonly open: (tile: GridPosition) => boolean;
  readonly openToAPole: Followed['open'];
  readonly canBeWalkedRound: (poles: readonly GridPosition[]) => boolean;
  /** Whoever is at the player's heels looks round at what is behind them, if anybody is. */
  readonly friendSees: (tile: GridPosition) => void;
  /** They have run for it, and left their poles there. */
  readonly onLeft: (poles: readonly GridPosition[]) => void;
  readonly still: boolean;
}

/** TEAM PLANET being scarecrows, as the raid draws them (`planetScarecrows.ts`, `planetCreep.ts`). Nothing waits for any of it. */
export class PlanetScarecrowsView {
  private readonly scene: Phaser.Scene;
  private readonly options: PlanetScarecrowsOptions;
  private readonly figures: readonly Phaser.GameObjects.Sprite[];
  private readonly birds: readonly Phaser.GameObjects.Image[];
  private readonly straw: Phaser.GameObjects.Graphics;
  private loose: { readonly x: number; readonly y: number; ms: number }[] = [];
  private waitedMs = 0;
  private seenMs: number | null;
  /** Where each has got to. */
  private crept: readonly [Creeper, Creeper];
  /** The can has gone, and they are after whoever has it: how long, and how much of that right behind them. */
  private areAfterIt = false;
  private goneMs = 0;
  private behindMs = 0;
  /** Nose to nose with somebody, and how long they have stood it. */
  private noseMs: number | null = null;
  /** Their nerve has gone, and they with it. */
  private foundMs: number | null = null;
  private runners: readonly ScriptedWalker[] = [];
  private bubble: SpeechBubble | null = null;
  private wordsMs = 0;
  private polesAreSolid = false;
  /** The birds are up, for this much longer. */
  private flapsMs = 0;
  /** Where the first of them to run was last, for words that outlast her. */
  private saidFrom: { readonly x: number; readonly y: number } = { x: 0, y: 0 };

  public constructor(scene: Phaser.Scene, options: PlanetScarecrowsOptions) {
    this.scene = scene;
    this.options = options;
    this.seenMs = options.frozen ? Number.POSITIVE_INFINITY : null;
    const [her, him] = foundAt(options.crows.position);
    const [hers, his] = options.after ?? [];
    this.crept = [hers ? { ...her, at: hers } : her, his ? { ...him, at: his } : him];
    this.foundMs = options.after ? Number.POSITIVE_INFINITY : null;
    this.polesAreSolid = options.after !== undefined && options.canBeWalkedRound(this.tilesOfTheirs);
    paintLittleBirds(scene);
    this.figures = BOTH.map(() => scene.add.sprite(0, 0, PLANET_SCARECROWS_TEXTURE, 0).setOrigin(0.5, 1));
    this.birds = PERCHES.map(() => scene.add.image(0, 0, LITTLE_BIRDS_TEXTURE, 'stand').setOrigin(0.5, 1));
    this.straw = scene.add.graphics();
    this.draw();
  }

  /** The two of them, on their poles or off them: never the poles alone, which are only scenery. */
  public get sprites(): readonly Phaser.GameObjects.Sprite[] {
    return this.offTheirPoles ? this.runners.filter((runner) => !runner.gone).map((runner) => runner.figure) : this.figures;
  }

  /** Nobody has come yet. */
  public get waiting(): boolean {
    return this.seenMs === null;
  }

  /** Where they are stood, to be walked round: both the tiles of each until it has hopped off them, and the pole's own after that. One left where it would be in the way is only something to look at. */
  public get stands(): readonly GridPosition[] {
    return this.offTheirPoles && !this.polesAreSolid ? [] : this.tilesOfTheirs;
  }

  private get tilesOfTheirs(): readonly GridPosition[] {
    const found = crowTiles(this.options.crows.position);
    return BOTH.flatMap((who) => {
      const { at, to } = this.crept[who];
      return to ? [to] : Number.isInteger(at.x) ? [at] : found.slice(who * 2, who * 2 + 2);
    });
  }

  /** Whether the street hushes for them. */
  public get playing(): boolean {
    return this.bubble !== null || (this.foundMs === null ? this.noseMs !== null : !this.gone);
  }

  public get gone(): boolean {
    return this.offTheirPoles && this.runners.every((runner) => runner.gone);
  }

  /** For a playtest driver: where each has got to, and how many hops it took. */
  public get followers(): readonly { readonly x: number; readonly y: number; readonly hops: number }[] {
    return this.crept.map(({ at, hops }) => ({ ...at, hops }));
  }

  private get offTheirPoles(): boolean {
    return this.foundMs !== null && this.foundMs >= OFF_THE_POLE_MS;
  }

  /** Somebody is coming, and they know who. */
  public actNatural(): void {
    this.seenMs ??= 0;
  }

  /** The can has gone, and they are not having that. */
  public goAfterIt(): void {
    if (!this.areAfterIt) {
      this.areAfterIt = true;
      this.seenMs = Number.POSITIVE_INFINITY;
      this.say(null);
    }
  }

  /** What one of them says to somebody who asks: a pole with nobody on it says nothing, and the birds go up off it. */
  public answer(): readonly string[] {
    if (!this.offTheirPoles) {
      return CROWS_SAY;
    }
    this.flapsMs = FLAPS_MS;
    return [];
  }

  private loseTheirNerve(): void {
    if (this.foundMs === null) {
      this.foundMs = 0;
      audioManager.play('trainerSpotted');
      BOTH.forEach((who) => this.shed(who));
    }
  }

  /** A frame of it. `quiet` is whether there is nothing up in front of them: they creep up behind a box, and lose their nerve to nobody who is reading one. */
  public update(deltaMs: number, quiet: boolean, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    this.waitedMs += deltaMs;
    this.flapsMs = Math.max(0, this.flapsMs - deltaMs);
    this.loose = this.loose.map((bit) => ({ ...bit, ms: bit.ms + deltaMs })).filter((bit) => bit.ms < STRAW_MS);
    if (this.foundMs !== null) {
      const before = this.foundMs;
      this.foundMs += deltaMs;
      if (before < OFF_THE_POLE_MS && this.foundMs >= OFF_THE_POLE_MS) {
        this.runForIt();
      }
      this.runners.forEach((runner) => runner.update(deltaMs, () => false));
    } else if (this.areAfterIt) {
      if (!this.options.still) {
        this.comeAfterThem(deltaMs, quiet);
      } else if (quiet) {
        this.loseTheirNerve();
      }
    } else if (this.seenMs !== null) {
      const before = this.seenMs;
      this.seenMs += deltaMs;
      this.freeze((at) => before < at && this.seenMs! >= at);
    }
    this.moveCat(deltaMs);
    this.draw();
    this.seatTheirWords(deltaMs, eye, clearOf);
  }

  private freeze(passes: (at: number) => boolean): void {
    if (passes(WORDS_AT_MS)) {
      this.say(ACT_NATURAL);
    }
    BOTH.forEach((who) => {
      if (passes(FREEZES_AT_MS[who])) {
        audioManager.play('ledgeHop');
        this.shed(who);
      }
    });
  }

  private comeAfterThem(deltaMs: number, quiet: boolean): void {
    const { player, openToAPole, friendSees } = this.options;
    const whom: Followed = { ...player(), open: openToAPole };
    const before = this.crept;
    // Nose to nose, whichever of them is still in the air comes down, and neither sets off again.
    const next = (who: Who, other: Creeper): Creeper => (this.noseMs === null || before[who].to ? creep(before[who], who, whom, other, deltaMs) : before[who]);
    const hers = next(0, before[1]);
    this.crept = [hers, next(1, hers)];
    BOTH.forEach((who) => {
      if (this.crept[who].hops > before[who].hops) {
        this.shed(who);
        audioManager.play('ledgeHop');
      }
    });
    if (!quiet) {
      return;
    }
    if (this.noseMs !== null) {
      this.noseMs += deltaMs;
      if (this.noseMs >= STANDS_IT_MS) {
        this.loseTheirNerve();
      }
      return;
    }
    this.goneMs += deltaMs;
    const near = this.crept.find((crow) => isAtTheirHeels(crow, whom));
    this.behindMs += near ? deltaMs : 0;
    if (this.crept.some((crow) => isCaught(crow, whom))) {
      this.noseMs = 0;
    } else if (near && this.behindMs >= FRIEND_TURNS_MS) {
      this.noseMs = 0;
      friendSees(near.at);
    } else if (this.goneMs >= GIVES_UP_MS) {
      this.loseTheirNerve();
    }
  }

  /** Off their poles, which stay where they are, and away. */
  private runForIt(): void {
    const { who, wayFrom, onLeft, still } = this.options;
    this.crept = [this.landed(0), this.landed(1)];
    this.runners = BOTH.map((each) => {
      const tile = this.tileOf(each);
      const runner = ScriptedWalker.standing(this.scene, who[each], tile, this.options.player().facing, RUN_STEP_MS);
      if (still) {
        runner.fadeOut();
      } else {
        runner.walk(wayFrom(tile), () => runner.fadeOut());
      }
      this.shed(each);
      return runner;
    });
    this.flapsMs = FLAPS_MS;
    audioManager.play('flee');
    this.say(LEAVING_ORBIT);
    this.polesAreSolid = this.options.canBeWalkedRound(this.tilesOfTheirs);
    onLeft(this.crept.map(({ at }) => at));
  }

  private landed(who: Who): Creeper {
    const crow = this.crept[who];
    return crow.to ? { ...crow, at: crow.to, to: null, ms: 0 } : crow;
  }

  private tileOf(who: Who): GridPosition {
    const { x, y } = this.crept[who].at;
    return { x: Math.floor(x), y: Math.floor(y) };
  }

  private moveCat(deltaMs: number): void {
    const { cat, player, comingAt, open, wayFrom, still } = this.options;
    if (!cat || cat.gone) {
      return;
    }
    cat.update(deltaMs);
    if (this.foundMs === null) {
      if (!cat.makeWay(comingAt(), open)) {
        // Up at the birds; and round after the two of them, once they have hopped off without it.
        cat.look(lookingAt(cat.tile, this.tileOf(0)));
      }
    } else if (this.foundMs >= (still ? WORDS_FOR_MS : CAT_GOES_AT_MS) && !cat.walking) {
      cat.walk(still ? [] : wayFrom(cat.tile), CAT_STEP_MS, true);
    } else {
      cat.look(lookingAt(cat.tile, player().at));
    }
  }

  private say(words: string | null): void {
    this.bubble?.destroy();
    this.bubble = words === null ? null : new SpeechBubble(this.scene).say(words);
    this.wordsMs = 0;
  }

  private seatTheirWords(deltaMs: number, eye: PlanetEye, clearOf: () => readonly BubbleBox[]): void {
    if (!this.bubble) {
      return;
    }
    this.wordsMs += deltaMs;
    if (this.wordsMs >= WORDS_FOR_MS) {
      this.say(null);
      return;
    }
    const [runner] = this.runners;
    if (runner) {
      if (!runner.gone) {
        this.saidFrom = runner.drawnAt;
      }
      seatWords(this.bubble, this.saidFrom, eye, clearOf);
      return;
    }
    const { x, y } = this.foot(0);
    seatWords(this.bubble, { x: x - TILE_SIZE / 2, y: y + 1 - PLANET_SCARECROWS_CELL.frameHeight - CHARACTER_HEAD_PIXEL_Y }, eye, clearOf, y + 3);
  }

  /** The foot of one of their poles, wherever it has got to, in pixels of the map. */
  private foot(who: Who): { readonly x: number; readonly y: number } {
    const { x, y, high } = inTheAir(this.crept[who]);
    const start = this.foundMs !== null || this.seenMs === null || this.options.still ? 0 : startOf(this.seenMs, who);
    const shakes = this.noseMs !== null && this.foundMs === null && this.noseMs >= STANDS_IT_MS - SHAKES_FOR_MS ? Math.floor(this.noseMs / 50) % 2 : 0;
    return { x: Math.round((x + 0.5) * TILE_SIZE) + shakes, y: Math.round((y + 1) * TILE_SIZE) - 1 - high - start };
  }

  private depthOf(who: Who): number {
    const { at, to } = this.crept[who];
    return atRow(FIGURE_BAND, Math.max(at.y, to?.y ?? at.y)) + who * 0.0001;
  }

  private shed(who: Who): void {
    if (!this.options.still) {
      this.loose.push({ ...this.foot(who), ms: 0 });
    }
  }

  private pose(who: Who): CrowPose {
    if (this.foundMs !== null) {
      return 'aghast';
    }
    if (this.seenMs === null || this.seenMs < FREEZES_AT_MS[who]) {
      return this.seenMs === null ? idling(this.waitedMs, who, this.options.still) : 'lean';
    }
    const from = this.options.player().at.x - inTheAir(this.crept[who]).x;
    return from < -1.5 ? 'left' : from > 1.5 ? 'right' : 'you';
  }

  private draw(): void {
    const off = this.offTheirPoles;
    this.figures.forEach((figure, at) => {
      const who = at as Who;
      const { x, y } = this.foot(who);
      figure.setPosition(x, y + 1).setFrame(off ? LEFT_BEHIND_FRAME : who * PLANET_SCARECROWS_ROW + CROW_POSES.indexOf(this.pose(who))).setDepth(this.depthOf(who));
    });
    const flapping = this.flapsMs > 0 && !this.options.still;
    PERCHES.forEach((perch, index) => {
      const foot = this.foot(perch.who);
      const { high } = inTheAir(this.crept[perch.who]);
      const up = flapping ? 6 : high;
      const share = flapping ? (this.flapsMs % 140) / 140 : this.crept[perch.who].ms / HOP_MS;
      // Thrown up off them by every hop, and sat down again by every landing.
      this.birds[index]
        .setPosition(foot.x - PLANET_SCARECROWS_CELL.frameWidth / 2 + perch.x, foot.y + 1 - PLANET_SCARECROWS_CELL.frameHeight + perch.y - Math.round(up / 3) - (flapping ? 3 : 0))
        .setFrame(up > 0 ? (share % 1 < 0.5 ? 'up' : 'down') : perched(this.waitedMs, index, this.options.still))
        .setFlipX(index === 1)
        .setDepth(this.depthOf(perch.who) + 0.00005);
    });
    this.straw.clear();
    this.straw.setDepth(Math.max(this.depthOf(0), this.depthOf(1)) + 0.0004);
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
    this.runners.forEach((runner) => runner.destroy());
    [...this.figures, ...this.birds].forEach((image) => image.destroy());
  }
}
