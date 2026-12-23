import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { GridPosition } from '../movement/gridMovement';
import { GIRLS_HAT_TOP, girlInHerHat } from '../look/girlsHat';
import { getWalkFrames } from '../playerFrames';
import { getWorldCharacterAppearance, worldCharacterIdleFrame } from '../world/characterPresentation';
import { CHEER_DEPTH, FIGURE_BAND, SPEECH_DEPTH, atRow } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerTextureKey, partnerFrame } from './partner';
import { drawEmoteBubble } from './partnerFigure';
import {
  GIRL_THERE_MS,
  PIKACHU_CAUGHT_MS,
  PIKACHU_HOME_MS,
  PIKACHU_LANDS_MS,
  PIKACHU_SEEN_MS,
  PIKACHU_STILL_MS,
  PIKACHU_STILL_SEEN_MS,
  RUNS_MS,
  broughtDown,
  girlHops,
  inFromTheEdge,
  pikachuAt,
  runsAlong,
  seesHimComing,
  type Point,
} from './pikachuHome';

const PIKACHU_DEX = 25;
/** The gold still coming down round them: across from the player, when each starts, and which gold. */
const EMBERS = Array.from({ length: 16 }, (_each, index) => ({ x: ((index * 37) % 96) - 48, at: (index * 131) % 900, ink: [0xfff2a8, 0xf8d030, 0xffffff][index % 3] }));
const EMBER_FALLS = 0.11;
/** His own tail of it, by how far behind him. */
const TAIL = [6, 11, 17, 24, 32] as const;

export interface PikachuHomeOptions {
  /** The tile the player is stood on, and the first row of them there is. */
  readonly you: GridPosition;
  readonly head: Point;
  /** From out of sight to beside them, and the way the two of them go off to play. */
  readonly way: readonly GridPosition[];
  /** How many tiles there are to be seen, in as close as the view goes. */
  readonly close: { readonly across: number; readonly down: number };
  readonly lands: () => void;
  /** The browser asks for less movement. */
  readonly still: boolean;
}

/** How long the heart is up after it has all been seen, for somebody still looking. */
const HEART_STAYS_MS = 900;

/** PIKACHU out of the sky, onto the player's head and onto hers (`pikachuHome.ts`), and the pair of them stood there after. */
export class PikachuHomeView {
  private readonly options: PikachuHomeOptions;
  private readonly pikachu: Phaser.GameObjects.Sprite;
  private readonly girl: Phaser.GameObjects.Sprite;
  private readonly gold: Phaser.GameObjects.Graphics;
  private readonly heart: Phaser.GameObjects.Graphics;
  private readonly start: Phaser.GameObjects.Graphics;
  /** Her way in, from just out of the close view: further off she would be seen stood waiting for her turn. */
  private readonly comes: readonly GridPosition[];
  private ms = 0;
  private inFront = false;
  /** Since they set off to play, back the way she came. */
  private wentMs: number | undefined;

  public constructor(scene: Phaser.Scene, options: PikachuHomeOptions) {
    this.options = options;
    this.comes = inFromTheEdge(options.way, options.you, options.close);
    this.pikachu = scene.add.sprite(0, 0, followerTextureKey('pikachu')).setOrigin(0.5, PARTNER_FEET_PIXEL_Y / PARTNER_FRAME);
    this.girl = scene.add.sprite(0, 0, girlInHerHat(scene)).setOrigin(0.5, 1);
    this.gold = scene.add.graphics().setDepth(SPEECH_DEPTH);
    this.heart = drawEmoteBubble(scene, 'heart').setDepth(CHEER_DEPTH).setVisible(false);
    this.start = drawEmoteBubble(scene, 'exclaim').setVisible(false);
    if (options.still) {
      this.ms = PIKACHU_CAUGHT_MS;
      audioManager.play('cry', { species: PIKACHU_DEX });
    }
    this.draw();
  }

  /** What the view is in close on: between the two of them. */
  public get middle(): Point {
    const { you, way } = this.options;
    const beside = way[way.length - 1];
    return { x: ((you.x + beside.x + 1) / 2) * TILE_SIZE, y: you.y * TILE_SIZE - 4 };
  }

  /** Whether it has all been seen, or as much of it as somebody in a hurry (`cut`) wants to, who has him straight down out of the sky first. */
  public over(cut: boolean): boolean {
    const { still } = this.options;
    if (cut && this.ms < broughtDown(this.ms)) {
      this.update(broughtDown(this.ms) - this.ms);
    }
    const seen = still ? this.ms - PIKACHU_CAUGHT_MS : this.ms;
    return seen >= (still ? PIKACHU_STILL_MS : PIKACHU_HOME_MS) || (cut && seen >= (still ? PIKACHU_STILL_SEEN_MS : PIKACHU_SEEN_MS));
  }

  /** On her head, wherever it had got to, and nothing over him: how they are stood when TEAM PLANET's film is over, with everything else the player brought home going up behind him. */
  public together(): void {
    this.ms = Math.max(this.ms, PIKACHU_HOME_MS + HEART_STAYS_MS);
    this.inFront = true;
    this.draw();
  }

  /** Off to play. */
  public runOff(): void {
    this.wentMs ??= 0;
  }

  public get gone(): boolean {
    return this.wentMs !== undefined && (this.options.still || this.wentMs >= (this.options.way.length + 3) * RUNS_MS);
  }

  public update(deltaMs: number): void {
    const was = this.ms;
    this.ms += deltaMs;
    if (this.wentMs !== undefined) {
      this.wentMs += deltaMs;
    }
    const passes = (at: number): boolean => was < at && this.ms >= at;
    if (passes(120)) {
      audioManager.play('cry', { species: PIKACHU_DEX });
    }
    if (passes(PIKACHU_LANDS_MS)) {
      audioManager.play('landClean');
      this.options.lands();
    }
    if (passes(PIKACHU_CAUGHT_MS)) {
      audioManager.play('partnerHappy');
    }
    this.draw();
  }

  /** For a playtest driver: how far in, and what is to be seen. */
  public describeForTest(): { readonly ms: number; readonly landed: boolean; readonly hers: boolean; readonly offToPlay: boolean } {
    return { ms: Math.round(this.ms), landed: this.ms >= PIKACHU_LANDS_MS, hers: this.ms >= PIKACHU_CAUGHT_MS, offToPlay: this.wentMs !== undefined };
  }

  public destroy(): void {
    [this.pikachu, this.girl, this.gold, this.heart, this.start].forEach((each) => each.destroy());
  }

  private draw(): void {
    const { still, head, you } = this.options;
    const way = this.comes;
    const ms = still && this.wentMs === undefined ? PIKACHU_CAUGHT_MS : this.ms;
    if (this.wentMs !== undefined) {
      this.drawRunningOff(this.wentMs);
      return;
    }
    const setsOff = GIRL_THERE_MS - (way.length - 1) * RUNS_MS;
    const girl = runsAlong(way, ms - setsOff);
    this.girl.setVisible(ms >= setsOff);
    this.standHer(girl, girl.there ? 0 : 1 + Math.floor(ms / RUNS_MS), ms >= PIKACHU_CAUGHT_MS ? { ...girl, facing: 'down' } : girl, girlHops(ms));
    const beside = way[way.length - 1];
    const hers = { x: (beside.x + 0.5) * TILE_SIZE, y: (beside.y - 1) * TILE_SIZE + GIRLS_HAT_TOP + 4 };
    const { x, y, facing, step } = pikachuAt(ms, head, hers);
    this.pikachu.setPosition(x, y).setFrame(partnerFrame(facing, step === 0 ? 0 : 1)).setDepth(this.inFront ? CHEER_DEPTH + 0.002 : atRow(FIGURE_BAND, Math.max(you.y, beside.y)) + 0.002);
    this.start.setVisible(seesHimComing(ms)).setPosition(head.x - 5, head.y - 17);
    this.heart.setVisible(ms >= PIKACHU_CAUGHT_MS + 120 && ms < PIKACHU_HOME_MS + HEART_STAYS_MS).setPosition(hers.x - 5, hers.y - 38);
    this.drawGold(ms, { x, y });
  }

  private standHer(at: Point, stride: number, { facing }: { readonly facing: Parameters<typeof worldCharacterIdleFrame>[1] }, up: number): void {
    const appearance = getWorldCharacterAppearance('npc', 'little-girl');
    const walk = getWalkFrames(facing, appearance.sheetColumns);
    this.girl
      .setPosition(Math.round((at.x + 0.5) * TILE_SIZE), Math.round((at.y + 1) * TILE_SIZE) - up)
      .setFrame(stride === 0 ? worldCharacterIdleFrame(appearance, facing) : walk[stride % walk.length])
      .setDepth(atRow(FIGURE_BAND, Math.round(at.y)) + 0.001);
  }

  /** He is after her, a tile behind, and she looks where she is going. */
  private drawRunningOff(ms: number): void {
    const back = [...this.options.way].reverse();
    this.heart.setVisible(false);
    this.start.setVisible(false);
    this.gold.clear();
    const girl = runsAlong(back, ms - RUNS_MS);
    this.standHer(girl, 1 + Math.floor(ms / RUNS_MS), girl, 0);
    const him = runsAlong(back, ms - RUNS_MS * 2.6);
    const down = Math.min(1, ms / (RUNS_MS * 1.6));
    // Off her head, and after her.
    const from = (1 - down) * 18 + Math.sin(Math.PI * down) * 6;
    this.pikachu
      .setPosition(Math.round((him.x + 0.5) * TILE_SIZE), Math.round((him.y + 1) * TILE_SIZE - from))
      .setFrame(partnerFrame(him.facing, Math.floor(ms / 80) % 2 === 0 ? 0 : 1))
      .setDepth(atRow(FIGURE_BAND, Math.round(him.y)) + 0.002);
    // Out of sight at the end of it, or as good as.
    const left = this.options.way.length * RUNS_MS - ms;
    this.girl.setAlpha(Math.min(1, Math.max(0, left / 200)));
    this.pikachu.setAlpha(Math.min(1, Math.max(0, (left + RUNS_MS * 1.6) / 200)));
  }

  private drawGold(ms: number, him: Point): void {
    const { gold, options } = this;
    gold.clear();
    if (options.still) {
      return;
    }
    if (ms < PIKACHU_LANDS_MS) {
      TAIL.forEach((behind, index) => gold.fillStyle(index < 2 ? 0xffffff : index < 4 ? 0xfff2a8 : 0xf8d030, 1).fillRect(him.x - 7 + ((index * 5) % 13), him.y - 20 - behind, 2, 5));
    }
    const landed = ms - PIKACHU_LANDS_MS;
    if (landed >= 0 && landed < 260) {
      // Out from under him, both ways.
      const out = Math.round(6 + landed / 16);
      const up = Math.round(Math.sin((Math.PI * landed) / 260) * 5);
      gold.fillStyle(0xfff2a8, 1);
      [[-out, -2 - up], [out - 2, -2 - up], [-out + 4, -7 - up], [out - 6, -7 - up]].forEach(([x, y]) => gold.fillRect(options.head.x + x, options.head.y + y, 2, 2));
    }
    for (const { x, at, ink } of EMBERS) {
      const age = ms - at;
      const y = Math.round(age * EMBER_FALLS) - 74;
      if (age > 0 && y < 24 && Math.floor((age + at) / 90) % 3 > 0) {
        gold.fillStyle(ink, 1).fillRect(options.head.x + x, options.head.y + y, 1, 2);
      }
    }
  }
}
