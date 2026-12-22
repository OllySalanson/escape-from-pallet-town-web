import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { evolvedAt, type Mote, type Shape } from '../feel/evolves';
import { BURSTS_MS, pressAt, STILL_MS, STONE_MOMENT, STONE_MOMENT_MS, stoneAt } from '../feel/stoneMoment';
import { stoneChoices } from '../pokemon/evolution';
import type { EvolveMomentView } from './evolveMoment';

type Ink = readonly [number, number, number];
/** The light in each stone. */
const STONE_INKS: Readonly<Record<string, Ink>> = {
  'fire-stone': [248, 120, 56],
  'water-stone': [72, 160, 248],
  'thunder-stone': [248, 208, 48],
  'leaf-stone': [104, 208, 88],
  'moon-stone': [184, 168, 248],
};
const PLAIN: Ink = [200, 216, 248];
const DARK: Ink = [8, 8, 24];
const WHITE: Ink = [255, 255, 255];
const SHADOW: Ink = [5, 5, 14];
/** The light on the dark behind them, from the outside in: how far out as a share of the picture, and how much of the stone is in it. */
const WALL = [
  { reach: 1, much: 0.12 },
  { reach: 0.8, much: 0.22 },
  { reach: 0.6, much: 0.34 },
  { reach: 0.4, much: 0.48 },
] as const;
const RAYS = 12;
const RAY_WIDE = 0.11;
const PIC = 64;
/** The most of its picture any of them fills, across. */
const WIDEST = 46;
/** What is said takes this much of the foot of the picture. */
const WORDS_PX = 46;
/** A giant's edge has the stone's light on it, so three of them close together are three. */
const RIM = 0.62;
/** The stone is its own icon, this many times its size. */
const STONE_SCALE = 2;

const mixed = (from: Ink, to: Ink, share: number): Ink => [0, 1, 2].map((each) => Math.round(from[each] + (to[each] - from[each]) * share)) as unknown as Ink;
const css = ([red, green, blue]: Ink, alpha = 1): string => `rgba(${red}, ${green}, ${blue}, ${alpha})`;

interface Cut {
  readonly image: HTMLImageElement;
  readonly white: HTMLCanvasElement;
  readonly shadow: HTMLCanvasElement;
  readonly tint: HTMLCanvasElement;
  readonly rim: HTMLCanvasElement;
  /** The rows of it, from the top, that its feet and its head are on. */
  readonly feet: number;
  readonly head: number;
}

/** The fanfare, and then what it is now says its name. */
export function soundsEvolved(dexId: number): void {
  audioManager.play('evolved');
  // Fetched now, and it waits for the fanfare to finish however soon it arrives.
  void audioManager.loadCries([dexId]).then(() => audioManager.play('cry', { species: dexId }));
}

/** Draws a stone evolving somebody (`feel/stoneMoment.ts`) on the canvas `evolveMomentBody` leaves for it. */
export class StoneMoment {
  /** Null where there is no page to draw it on, or it is turned off: the caller says it with a sound and the words. */
  public static of(scene: Phaser.Scene, view: EvolveMomentView, still: boolean): StoneMoment | null {
    return STONE_MOMENT && typeof document !== 'undefined' ? new StoneMoment(scene, view, still) : null;
  }

  private readonly scene: Phaser.Scene;
  private readonly view: EvolveMomentView;
  private readonly still: boolean;
  private readonly ink: Ink;
  private readonly choices: readonly number[];
  private readonly cuts = new Map<number, Cut>();
  private root: HTMLElement | undefined;
  private canvas: HTMLCanvasElement | null = null;
  private unit = 0;
  private ms = 0;
  private isDone = false;
  private shape: Shape = 'was';
  private readonly tick = (_time: number, deltaMs: number): void => this.step(deltaMs);
  private readonly shut = (): void => this.destroy();

  private constructor(scene: Phaser.Scene, view: EvolveMomentView, still: boolean) {
    this.scene = scene;
    this.view = view;
    this.still = still;
    this.ink = STONE_INKS[view.itemId] ?? PLAIN;
    const choices = stoneChoices(view.fromId).map(({ dexId }) => dexId);
    this.choices = choices.includes(view.toDexId) ? choices : [view.toDexId];
    scene.events.on('update', this.tick);
    // A menu shut some other way takes it down with it.
    scene.events.once('shutdown', this.shut);
  }

  /** The screen has been drawn: its canvas and its words are these now. */
  public stand(root: HTMLElement): void {
    this.root = root;
    this.canvas = root.querySelector<HTMLCanvasElement>('[data-stone-picture]');
    this.unit = 0;
    this.cuts.clear();
    this.say();
    this.draw();
  }

  /** Whether that press takes it down. One before it has finished goes straight to what it is now. */
  public press(): boolean {
    const does = pressAt(this.ms, this.isDone);
    if (does === 'goes to the end') {
      this.finish();
    }
    return does === 'back to the bag';
  }

  public destroy(): void {
    this.scene.events.off('update', this.tick);
    this.scene.events.off('shutdown', this.shut);
    this.canvas = null;
  }

  private step(deltaMs: number): void {
    const was = this.ms;
    this.ms += deltaMs;
    if (!this.isDone) {
      if (!this.still && was < BURSTS_MS && this.ms >= BURSTS_MS) {
        audioManager.play('stoneBursts');
      }
      if (this.ms >= (this.still ? STILL_MS : STONE_MOMENT_MS)) {
        this.finish();
      }
    }
    this.draw();
  }

  private finish(): void {
    this.isDone = true;
    this.ms = 0;
    this.say();
    soundsEvolved(this.view.toDexId);
    this.draw();
  }

  /** The line for where it has got to. */
  private say(): void {
    for (const [name, isUp] of [['evolving', !this.isDone], ['evolved', this.isDone]] as const) {
      const line = this.root?.querySelector<HTMLElement>(`[data-says="${name}"]`);
      if (line) {
        line.hidden = !isUp;
      }
    }
  }

  // -- the picture ---------------------------------------------------------

  private draw(): void {
    const { canvas } = this;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !this.fit(canvas)) {
      return;
    }
    const { width: wide, height: high } = canvas;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, wide, high);
    const field = high - WORDS_PX;
    const x = Math.round(wide / 2);
    const fits = (times: number): boolean => field >= PIC * times && wide >= PIC * times;
    const was = this.cut(this.view.fromDexId);
    const is = this.cut(this.view.toDexId);
    const place = (cut: Cut | undefined, scale: number, ground: number): Stage => ({ context, wide, high, field, x, scale, ground, middle: ground - Math.round(((cut ? cut.feet - cut.head : PIC * 0.7) * scale) / 2) });
    if (this.isDone) {
      // It has the picture to itself, and is nearer.
      const scale = fits(3.4) ? 3 : fits(2.2) ? 2 : 1;
      this.drawEvolved(place(is, scale, Math.round(field / 2 + ((is ? is.feet - is.head : PIC * 0.7) * scale) / 2)), is);
    } else {
      // Small, at the feet of what stands over it.
      this.drawEvolving(place(was, fits(3) ? 2 : 1, Math.min(field - 6, this.giants(wide, field).ground + 8)), was, is);
    }
  }

  /** How big what stands over it is: all of them in a row, and the one that is left. Whole times their size, so their pixels are square. */
  private giants(wide: number, field: number): Giants {
    const most = Math.max(1, Math.floor(field / (PIC * 1.03)));
    const row = this.choices.length > 1 ? Math.max(1, Math.min(most, Math.floor(wide / 114))) : most;
    const one = Math.max(row, Math.min(most, 5, Math.floor(wide / 60)));
    // Side by side where there is room, and one behind the other's shoulder where there is not: the middle one is further back.
    const apart = this.choices.length > 1 ? Math.min(0.74 * PIC * row, (wide - WIDEST * row) / 2) : 0;
    const back = this.choices.length > 2 ? Math.round(Math.max(0, Math.min(field - PIC * row, 12 * row))) : 0;
    // Standing on the words, or in the middle of a picture taller than them.
    return { row, one, apart, back, ground: Math.min(field + 4, Math.round(field / 2 + (PIC * row + back) / 2 + 8)), oneGround: Math.min(field + 4, Math.round(field / 2 + (PIC * one) / 2 + 8)) };
  }

  private drawEvolving(stage: Stage, was: Cut | undefined, is: Cut | undefined): void {
    const { context, wide, x, middle, scale } = stage;
    const tall = was ? (was.feet - was.head) * scale : PIC;
    const hangs = Math.round(tall / 2) + 18 * (scale / 2) + 8;
    const now = stoneAt(this.ms, hangs, this.still);
    context.globalAlpha = now.dark;
    context.fillStyle = css(DARK);
    context.fillRect(0, 0, wide, stage.high);
    const { row, one, apart, back, ground, oneGround } = this.giants(wide, stage.field);
    this.drawWall(stage, Math.round(ground - (PIC * row) / 2));
    // Everything it could be: the one it will be comes to the middle, over the others as they go.
    const from = (index: number): number => index - (this.choices.length - 1) / 2;
    const { strength, middle: come } = now.becomes;
    this.choices
      .map((dexId, index) => ({ dexId, isIt: dexId === this.view.toDexId, aside: from(index) }))
      // The furthest back first, and the one it is for in front once they are going.
      .sort((a, b) => (come > 0 ? Number(a.isIt) - Number(b.isIt) : 0) || Math.abs(a.aside) - Math.abs(b.aside))
      .forEach(({ dexId, isIt, aside }) => {
        const comes = isIt ? come : 0;
        const feet = ground - (aside === 0 ? back : 0);
        const shows = isIt && now.evolving.shadow.shape === 'was' ? this.view.fromDexId : dexId;
        this.drawGiant(stage, this.cut(shows), x + aside * apart * (1 - comes), feet + (oneGround - feet) * comes, row + (one - row) * comes, isIt ? strength : now.others);
      });
    const { evolving } = now;
    if (evolving.shape !== this.shape) {
      this.shape = evolving.shape;
      audioManager.play(evolving.shape === 'is' ? 'evolvesOn' : 'evolvesBack', { loudness: 0.4 + (0.6 * this.ms) / STONE_MOMENT_MS });
    }
    this.drawFigure(stage, evolving.shape === 'is' ? is : was, evolving.swell, evolving.white, now.lit);
    context.globalAlpha = 1;
    this.drawMotes(stage, evolving.motes, mixed(WHITE, this.ink, 0.35));
    this.drawMotes(stage, now.shards, mixed(WHITE, this.ink, 0.75));
    if (now.stone) {
      const stone = this.root?.querySelector<HTMLImageElement>('[data-shape="stone"]');
      const at = middle - hangs - now.stone.up;
      const side = 16 * STONE_SCALE;
      if (stone?.complete && stone.naturalWidth > 0) {
        context.drawImage(stone, x - side / 2, at - side / 2, side, side);
      }
      if (now.stone.glints) {
        context.fillStyle = css(WHITE);
        for (const [across, down, long] of [[-13, -8, 3], [12, 4, 2], [5, -15, 2]] as const) {
          context.fillRect(x + across - long, at + down, long * 2 + 1, 1);
          context.fillRect(x + across, at + down - long, 1, long * 2 + 1);
        }
      }
    }
    if (evolving.bloom > 0) {
      context.fillStyle = css(WHITE);
      context.beginPath();
      context.arc(x, middle, Math.hypot(wide, stage.high) * 0.7 * evolving.bloom ** 2, 0, Math.PI * 2);
      context.fill();
    }
  }

  private drawEvolved(stage: Stage, is: Cut | undefined): void {
    const { context, wide, high, x, middle } = stage;
    const now = evolvedAt(this.ms, this.still);
    context.fillStyle = css(DARK);
    context.fillRect(0, 0, wide, high);
    this.drawWall(stage, middle);
    context.fillStyle = css(mixed(this.ink, WHITE, 0.35), 0.4 * now.rays);
    const long = Math.hypot(wide, high);
    for (let ray = 0; ray < RAYS; ray += 1) {
      const turned = (ray / RAYS + now.turned) * Math.PI * 2;
      context.beginPath();
      context.moveTo(x, middle);
      context.lineTo(x + Math.cos(turned - RAY_WIDE) * long, middle + Math.sin(turned - RAY_WIDE) * long);
      context.lineTo(x + Math.cos(turned + RAY_WIDE) * long, middle + Math.sin(turned + RAY_WIDE) * long);
      context.fill();
    }
    this.drawFigure(stage, is, now.swell, 0, 0);
    this.drawMotes(stage, now.motes, mixed(WHITE, this.ink, 0.6));
    if (now.light > 0) {
      context.fillStyle = css(WHITE, now.light);
      context.fillRect(0, 0, wide, high);
    }
  }

  /** A shadow with its feet at `ground`, and the light it stands in on the edges of it. */
  private drawGiant({ context }: Stage, cut: Cut | undefined, x: number, ground: number, scale: number, strength: number): void {
    if (!cut || strength <= 0) {
      return;
    }
    const was = context.globalAlpha;
    const side = Math.round(PIC * scale);
    const [left, top] = [Math.round(x - side / 2), Math.round(ground - cut.feet * scale)];
    context.globalAlpha = was * strength;
    for (const [across, down] of [[-1, 0], [1, 0], [0, -1]] as const) {
      context.drawImage(cut.rim, left + across, top + down, side, side);
    }
    context.drawImage(cut.shadow, left, top, side, side);
    context.globalAlpha = was;
  }

  private drawFigure({ context, x, ground, scale }: Stage, cut: Cut | undefined, swell: number, white: number, lit: number): void {
    if (!cut) {
      return;
    }
    const was = context.globalAlpha;
    const side = Math.round(PIC * scale * swell);
    const [left, top] = [Math.round(x - side / 2), Math.round(ground - cut.feet * scale * swell)];
    context.drawImage(cut.image, left, top, side, side);
    for (const [over, much] of [[cut.tint, lit], [cut.white, white]] as const) {
      if (much > 0) {
        context.globalAlpha = was * much;
        context.drawImage(over, left, top, side, side);
      }
    }
    context.globalAlpha = was;
  }

  private drawMotes({ context, x, middle }: Stage, motes: readonly Mote[], ink: Ink): void {
    context.fillStyle = css(ink);
    for (const mote of motes) {
      context.fillRect(x + mote.x, middle + mote.y, mote.size, mote.size);
    }
  }

  /** Rings of the stone's light on the dark, two rows at a time with every other pair a little short, so their edges are broken and not ruled. */
  private drawWall({ context, wide, field, x }: Stage, middle: number): void {
    const across = wide * 0.56;
    const down = Math.min(field * 0.72, across);
    for (const { reach, much } of WALL) {
      context.fillStyle = css(mixed(DARK, this.ink, much));
      const rows = Math.floor((down * reach) / 2);
      for (let row = -rows; row <= rows; row += 1) {
        const half = Math.round(across * reach * Math.sqrt(Math.max(0, 1 - ((row * 2) / (down * reach)) ** 2))) - (row % 2 === 0 ? 0 : 3);
        if (half > 0) {
          context.fillRect(x - half, middle + row * 2, half * 2, 2);
        }
      }
    }
  }

  /** The canvas is the screen's own size in its own pixels, whatever the window has become. */
  private fit(canvas: HTMLCanvasElement): boolean {
    const room = canvas.parentElement;
    if (!room || !room.clientWidth || !room.clientHeight) {
      return false;
    }
    const unit = Number.parseFloat(getComputedStyle(room).getPropertyValue('--u')) || 2;
    const [wide, high] = [Math.ceil(room.clientWidth / unit), Math.ceil(room.clientHeight / unit)];
    if (unit !== this.unit || canvas.width !== wide || canvas.height !== high) {
      this.unit = unit;
      canvas.width = wide;
      canvas.height = high;
      canvas.style.width = `${wide * unit}px`;
      canvas.style.height = `${high * unit}px`;
    }
    return true;
  }

  /** One of the pictures on the screen, cut out once it has arrived. */
  private cut(dexId: number): Cut | undefined {
    const kept = this.cuts.get(dexId);
    if (kept) {
      return kept;
    }
    const image = this.root?.querySelector<HTMLImageElement>(`[data-shape="${dexId}"]`);
    if (!image?.complete || image.naturalWidth === 0) {
      return undefined;
    }
    const solid = (ink: Ink): HTMLCanvasElement => {
      const canvas = Object.assign(document.createElement('canvas'), { width: PIC, height: PIC });
      const context = canvas.getContext('2d', { willReadFrequently: ink === WHITE });
      if (context) {
        context.drawImage(image, 0, 0, PIC, PIC);
        context.globalCompositeOperation = 'source-in';
        context.fillStyle = css(ink);
        context.fillRect(0, 0, PIC, PIC);
      }
      return canvas;
    };
    const white = solid(WHITE);
    const seen = white.getContext('2d')?.getImageData(0, 0, PIC, PIC).data;
    const rows = Array.from({ length: PIC }, (_row, y) => y).filter((y) => seen && Array.from({ length: PIC }, (_x, x) => x).some((x) => seen[(y * PIC + x) * 4 + 3] > 0));
    const cut: Cut = { image, white, shadow: solid(SHADOW), tint: solid(this.ink), rim: solid(mixed(DARK, this.ink, RIM)), head: rows[0] ?? 0, feet: (rows.at(-1) ?? PIC - 1) + 1 };
    this.cuts.set(dexId, cut);
    return cut;
  }
}

interface Giants {
  /** How many times their size they are: all of them, and the one that is left. */
  readonly row: number;
  readonly one: number;
  readonly apart: number;
  /** How far up the middle one stands, behind the rest. */
  readonly back: number;
  readonly ground: number;
  readonly oneGround: number;
}

interface Stage {
  readonly context: CanvasRenderingContext2D;
  readonly wide: number;
  readonly high: number;
  /** How much of it is over the words. */
  readonly field: number;
  readonly x: number;
  readonly ground: number;
  readonly middle: number;
  readonly scale: number;
}
