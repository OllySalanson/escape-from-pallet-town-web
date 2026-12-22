import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { MAX_STAGE_WIDTH, MAX_UPRIGHT_STAGE_HEIGHT } from '../display/stage';
import { COMES_OUT_MS, EVOLVES_MS, evolvedAt, evolvingAt, GOES_BACK_MS, type Mote, type Shape } from '../feel/evolves';

/** Over the whole field and everybody's plates, and under the words. */
const DEPTH = 7;
const DARK = 0x080818;
const DARKEST = 0.96;
/** The light on the dark behind it, from the outside in: how far out, and its ink. */
const WALL = [
  { reach: 152, ink: 0x101028 },
  { reach: 118, ink: 0x181840 },
  { reach: 86, ink: 0x24245c },
  { reach: 58, ink: 0x343478 },
] as const;
const WALL_ROW = 2;
const FLATTER = 1.25;
const SHADOW = 0x06060f;
const SHADOW_STRENGTH = 0.85;
const LIGHT = 0xe8fcff;
const GOLD = 0xfff0a0;
const RAY = 0xf8d868;
const RAYS = 12;
const RAY_WIDE = 0.11;
const RAY_STRENGTH = 0.42;
const RAY_LONG = 420;
const BLOOM_REACH = 300;
/** How long it can be left standing there with its light turning. */
const STANDS_MS = 600_000;

export interface Shown {
  /** Asked each time it is drawn: a shiny's colours may still be on their way. */
  readonly texture: () => string;
  /** The middle of its picture where it stands, and of its shadow behind it. */
  readonly y: number;
  readonly shadowY: number;
}

export interface EvolvesOn {
  readonly x: number;
  /** Where the light is, and what it stands on. */
  readonly y: number;
  readonly ground: number;
  readonly scale: number;
  readonly shadowScale: number;
}

export interface Home {
  readonly x: number;
  readonly scale: number;
  /** Its back, as it fights, and where that is drawn: what it was, and what it goes back as. */
  readonly y: () => number;
  readonly back: () => string;
}

/** Draws a partner evolving, out in the middle and facing you (`feel/evolves.ts`). */
export class Evolves {
  private readonly dark: Phaser.GameObjects.Graphics;
  private readonly wall: Phaser.GameObjects.Graphics;
  private readonly rays: Phaser.GameObjects.Graphics;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly figure: Phaser.GameObjects.Image;
  private readonly white: Phaser.GameObjects.Image;
  private readonly light: Phaser.GameObjects.Graphics;
  private readonly tweens: Phaser.Tweens.TweenManager;
  private readonly home: Home | null;
  private readonly on: EvolvesOn;
  private readonly shapes: Readonly<Record<Shape, Shown>>;
  private readonly still: boolean;
  private readonly gone: () => void;
  private run: Phaser.Tweens.Tween | undefined;
  /** What it is standing there as, once the light has burst. */
  private stands: Shape | null = null;
  private isLeaving = false;
  /** The shape it was last drawn in: each change is heard. */
  private shape: Shape = 'was';

  /** `home` is null for one that was not out on the field, and `gone` is it back where it fought, to be drawn there again. */
  constructor(scene: Phaser.Scene, home: Home | null, on: EvolvesOn, shapes: Readonly<Record<Shape, Shown>>, still: boolean, gone: () => void) {
    this.home = home;
    this.on = on;
    this.shapes = shapes;
    this.still = still;
    this.gone = gone;
    this.tweens = scene.tweens;
    this.dark = scene.add.graphics().setDepth(DEPTH);
    this.wall = scene.add.graphics().setDepth(DEPTH + 0.1);
    this.rays = scene.add.graphics().setDepth(DEPTH + 0.2);
    this.shadow = scene.add.image(on.x, shapes.was.shadowY, shapes.was.texture()).setScale(on.shadowScale).setTintFill(SHADOW).setDepth(DEPTH + 0.3);
    this.figure = scene.add.image(on.x, shapes.was.y, shapes.was.texture()).setDepth(DEPTH + 0.4);
    this.white = scene.add.image(on.x, shapes.was.y, shapes.was.texture()).setTintFill(0xffffff).setDepth(DEPTH + 0.5);
    this.light = scene.add.graphics().setDepth(DEPTH + 0.6);
    this.dark.fillStyle(DARK, DARKEST).fillRect(-MAX_STAGE_WIDTH, -MAX_UPRIGHT_STAGE_HEIGHT, MAX_STAGE_WIDTH * 3, MAX_UPRIGHT_STAGE_HEIGHT * 3);
    this.drawWall();
    this.drawEvolving(0);
    this.runs(EVOLVES_MS, (ms) => this.drawEvolving(ms));
  }

  /** The light bursts, and it is what it is now. */
  becomes(): void {
    this.stands = 'is';
    this.drawEvolved(0);
    this.runs(STANDS_MS, (ms) => this.drawEvolved(ms));
  }

  /** Back to where it fought, as whatever it is: after its line is read, or stopped by B. */
  leaves(): void {
    if (this.isLeaving) {
      return;
    }
    this.isLeaving = true;
    this.stands ??= 'was';
    if (this.still) {
      this.destroy();
      return;
    }
    this.light.clear();
    this.white.setVisible(false);
    this.runs(GOES_BACK_MS, (ms) => this.drawLeaving(ms / GOES_BACK_MS), () => this.destroy());
  }

  /** Whether the light has burst, and it is only standing there to be looked at. */
  get isDone(): boolean {
    return this.stands !== null;
  }

  destroy(): void {
    this.run?.stop();
    for (const each of [this.dark, this.wall, this.rays, this.shadow, this.figure, this.white, this.light]) {
      each.destroy();
    }
    this.gone();
  }

  private runs(ms: number, draw: (ms: number) => void, onComplete?: () => void): void {
    this.run?.stop();
    this.run = this.tweens.addCounter({ from: 0, to: ms, duration: ms, onUpdate: (tween) => draw(tween.getValue() ?? ms), onComplete });
  }

  private drawEvolving(ms: number): void {
    const now = evolvingAt(ms, this.still);
    const { on, shapes } = this;
    const shown = shapes[now.shape];
    this.dark.setAlpha(now.dark);
    this.wall.setAlpha(this.still ? 1 : now.white);
    this.shadow.setTexture(shapes[now.shadow.shape].texture()).setPosition(on.x, shapes[now.shadow.shape].shadowY).setAlpha(SHADOW_STRENGTH * now.shadow.strength);
    this.placeFigure(now.out, now.back, now.wide, now.swell, shown);
    this.white.setTexture(this.figureTexture(now.back, shown)).setAlpha(now.white);
    if (now.shape !== this.shape) {
      this.shape = now.shape;
      audioManager.play(now.shape === 'is' ? 'evolvesOn' : 'evolvesBack', { loudness: 0.4 + (0.6 * ms) / EVOLVES_MS });
    }
    this.light.clear();
    this.drawMotes(now.motes, LIGHT);
    if (now.bloom > 0) {
      this.light.fillStyle(0xffffff, 1).fillCircle(on.x, on.y, BLOOM_REACH * now.bloom ** 2);
    }
  }

  private drawEvolved(ms: number): void {
    const now = evolvedAt(ms, this.still);
    const { on } = this;
    const { is } = this.shapes;
    this.dark.setAlpha(1);
    this.wall.setAlpha(1);
    this.shadow.setTexture(is.texture()).setPosition(on.x, is.shadowY).setAlpha(SHADOW_STRENGTH * now.shadow);
    this.placeFigure(1, false, 1, now.swell, is);
    this.white.setAlpha(0);
    this.rays.clear();
    if (now.rays > 0) {
      this.rays.fillStyle(RAY, RAY_STRENGTH * now.rays);
      for (let ray = 0; ray < RAYS; ray += 1) {
        const [from, to] = [-RAY_WIDE, RAY_WIDE].map((off) => (ray / RAYS + now.turned) * Math.PI * 2 + off);
        this.rays.fillTriangle(on.x, on.y, on.x + Math.cos(from) * RAY_LONG, on.y + Math.sin(from) * RAY_LONG, on.x + Math.cos(to) * RAY_LONG, on.y + Math.sin(to) * RAY_LONG);
      }
    }
    this.light.clear();
    this.drawMotes(now.motes, GOLD);
    if (now.light > 0) {
      this.light.fillStyle(0xffffff, now.light).fillRect(-MAX_STAGE_WIDTH, -MAX_UPRIGHT_STAGE_HEIGHT, MAX_STAGE_WIDTH * 3, MAX_UPRIGHT_STAGE_HEIGHT * 3);
    }
  }

  /** The way it came, the other way about, with the lights coming up on the field. */
  private drawLeaving(share: number): void {
    // Turned round, and walked home, as it came out: the same moments in the same order, backwards.
    const now = evolvingAt((1 - share) * COMES_OUT_MS);
    for (const each of [this.wall, this.rays]) {
      each.setAlpha(now.dark ** 2);
    }
    this.shadow.setAlpha(SHADOW_STRENGTH * now.dark ** 2);
    this.dark.setAlpha(now.dark);
    this.placeFigure(now.out, now.back, now.wide, 1, this.shapes[this.stands ?? 'was']);
  }

  /** `out` of its way from where it fights to the middle, on its feet whatever size it is. */
  private placeFigure(out: number, isBack: boolean, wide: number, swell: number, shown: Shown): void {
    const { on } = this;
    const home = this.home ? { x: this.home.x, y: this.home.y(), scale: this.home.scale } : { x: on.x, y: shown.y, scale: on.scale };
    const scale = home.scale + (on.scale - home.scale) * out;
    const [x, y] = [home.x + (on.x - home.x) * out, home.y + (shown.y - home.y) * out];
    for (const each of [this.figure, this.white]) {
      each
        .setTexture(this.figureTexture(isBack, shown))
        .setPosition(Math.round(x), Math.round(y - (on.ground - shown.y) * (swell - 1)))
        .setScale(scale * wide * swell, scale * swell);
    }
  }

  private figureTexture(isBack: boolean, shown: Shown): string {
    return isBack && this.home ? this.home.back() : shown.texture();
  }

  private drawMotes(motes: readonly Mote[], ink: number): void {
    const { x, y } = this.on;
    this.light.fillStyle(ink, 1);
    for (const mote of motes) {
      this.light.fillRect(x + mote.x, y + mote.y, mote.size, mote.size);
    }
  }

  /** Rings of light on the dark, two rows at a time with every other pair a little short, so their edges are broken and not ruled. */
  private drawWall(): void {
    const { x, y } = this.on;
    for (const { reach, ink } of WALL) {
      this.wall.fillStyle(ink, 1);
      const rows = Math.floor(reach / FLATTER / WALL_ROW);
      for (let row = -rows; row <= rows; row += 1) {
        const half = Math.round(Math.sqrt(Math.max(0, reach ** 2 - (row * WALL_ROW * FLATTER) ** 2))) - (row % 2 === 0 ? 0 : 3);
        if (half > 0) {
          this.wall.fillRect(x - half, y + row * WALL_ROW, half * 2, WALL_ROW);
        }
      }
    }
  }
}
