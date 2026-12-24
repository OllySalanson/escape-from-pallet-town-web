import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { GLINT_ART, GLINT_INKS } from '../base/shinyGlint';
import { BALL_POPS_MS, BALL_ROCKS_MS, CHEST_BEATS, CHEST_OPENS, chestAt, FRONT_HIGH, LANDS_MS, LID_HIGH, LID_MS, LID_OPEN_MS, LOCK_DROPS_MS, LOOT_EVERY_MS, RATTLES_MS, STRAW_HIGH, type ChestBeat, type ChestNow } from '../feel/chestOpens';
import { evolvedAt, type Mote } from '../feel/evolves';
import type { PokemonBase } from '../pokemon/PokemonBase';
import { pokemonSpritePath } from '../pokemon/pokemonSprites';
import { publicAssetUrl } from '../publicAssetUrl';
import { iconUrl, itemIconName } from './icons';
import { MenuOverlay } from './MenuOverlay';
import { css, DARK, drawWall, fitted, mixed, PIC, rowsOf, shapeOf, WHITE, type Ink } from './momentStage';
import { escapeAttribute } from './pixelUi';

export interface ChestMomentView {
  readonly comesOut: PokemonBase;
  readonly isShiny: boolean;
  /** What else is in it, by item. */
  readonly holds: readonly string[];
  /** A line to each of `CHEST_BEATS`. */
  readonly said: readonly string[];
}

const LIGHT: Ink = [255, 226, 130];
/** The library's own chest (`scripts/draw-great-library.mjs`), in its own inks, as big as whoever is in it. */
const INK = {
  outline: '#282838',
  woodLight: '#d89858',
  wood: '#b07038',
  woodShade: '#804820',
  woodDeep: '#583010',
  woodBlack: '#382010',
  iron: '#585868',
  ironLight: '#8888a0',
  gold: '#f8d040',
  goldShade: '#c89818',
  goldDeep: '#886010',
  straw: '#b89848',
  strawLight: '#e0c868',
} as const;
/** Half as wide as it is, and where the near edge of each iron band is. */
const HALF = 36;
const BAND = 17;
const BAND_WIDE = 5;
/** How much is over the rim when somebody has jumped as high as they will. */
const OVER = 62;
const FILLS = 0.95;
const BIGGEST = 4;
/** What is said stands this far off the foot of the picture. */
const WORDS_OFF = 8;
/** A press this soon after the last is the same one. */
const ARMING_MS = 220;
const RAYS = 12;
const RAY_WIDE = 0.11;
/** The beams that stand up out of it while it is open. */
const BEAMS = 5;
/** Where a rare one sparkles as it lands, from its middle. */
const SPARKLES = [
  { x: -25, y: -34, from: 60 },
  { x: 24, y: -40, from: 190 },
  { x: 29, y: -12, from: 320 },
  { x: -29, y: -10, from: 450 },
] as const;
const SPARKLE_MS = 480;
const SPARKLES_EVERY_MS = 1_900;

/**
 * MARLOW opens the SEA CHEST (`feel/chestOpens.ts`), over his room. Null where it
 * is turned off or there is no page to draw it on: the caller says it in the box.
 * `onDone` is called once, when the last of its lines has been read.
 */
export function openChestMoment(scene: Phaser.Scene, view: ChestMomentView, still: boolean, onDone: () => void): MenuOverlay | null {
  if (!CHEST_OPENS || view.said.length !== CHEST_BEATS.length || typeof document === 'undefined') {
    return null;
  }
  const press = (): void => {
    if (moment.press()) {
      moment.destroy();
      overlay.destroy();
      onDone();
    }
  };
  const overlay = new MenuOverlay(scene, 'chest-moment pixel-ui', (event) => {
    event.preventDefault();
    if (!event.repeat) {
      press();
    }
  });
  overlay.root.setAttribute('aria-label', 'THE SEA CHEST opens');
  const lines = view.said.map((line, index) => `<span data-says="${index}"${index === 0 ? '' : ' hidden'}>${escapeAttribute(line)}</span>`).join('');
  const picture = (shape: string, url: string): string => `<img hidden alt="" data-shape="${escapeAttribute(shape)}" src="${url}" />`;
  const pictures = [
    picture('it', publicAssetUrl(pokemonSpritePath('front', view.comesOut.dexId, view.isShiny))),
    picture('ball', iconUrl(itemIconName('poke-ball'))),
    ...view.holds.map((itemId, index) => picture(`loot-${index}`, iconUrl(itemIconName(itemId)))),
  ].join('');
  // All of it is the button: a tap anywhere is a press.
  overlay.root.innerHTML = `<main class="moment-whole"><button class="moment-stage-press" data-moment-done><canvas data-moment-picture aria-hidden="true"></canvas>${pictures}<span class="px-window moment-stage-words" aria-live="polite">${lines}</span></button></main>`;
  const moment = new ChestMoment(scene, view, overlay.root, still);
  overlay.root.querySelector<HTMLButtonElement>('[data-moment-done]')?.addEventListener('click', press);
  return overlay;
}

/** Where the picture is this frame: the middle of the rim, and how many of the screen's pixels are one of its. */
interface Place {
  readonly x: number;
  readonly rim: number;
  readonly scale: number;
}

class ChestMoment {
  private readonly scene: Phaser.Scene;
  private readonly view: ChestMomentView;
  private readonly root: HTMLElement;
  private readonly still: boolean;
  private beat: ChestBeat = CHEST_BEATS[0];
  private ms = 0;
  /** All of the time it has been up, for the light. */
  private upMs = 0;
  /** Its feet and its middle, from the top left of its picture. */
  private stands: { readonly feet: number; readonly middle: number } | undefined;
  /** The most room what is said has taken of the foot of the picture. */
  private words = 0;
  private readonly tick = (_time: number, deltaMs: number): void => this.step(deltaMs);
  private readonly shut = (): void => this.destroy();

  public constructor(scene: Phaser.Scene, view: ChestMomentView, root: HTMLElement, still: boolean) {
    this.scene = scene;
    this.view = view;
    this.root = root;
    this.still = still;
    void audioManager.loadCries([view.comesOut.dexId]);
    scene.events.on('update', this.tick);
    scene.events.once('shutdown', this.shut);
    this.draw();
  }

  /** Whether that press takes it down. One before the last line is the next line; one while it is in the air has it land. */
  public press(): boolean {
    if (this.ms < ARMING_MS) {
      return false;
    }
    const next = CHEST_BEATS[CHEST_BEATS.indexOf(this.beat) + 1];
    if (next) {
      this.beat = next;
      this.ms = 0;
      this.root.querySelectorAll<HTMLElement>('[data-says]').forEach((line, index) => {
        line.hidden = CHEST_BEATS[index] !== next;
      });
      if (next === 'out' && this.still) {
        this.lands();
      }
      this.draw();
      return false;
    }
    if (!this.still && this.ms < LANDS_MS) {
      this.ms = LANDS_MS;
      this.lands();
      this.draw();
      return false;
    }
    return true;
  }

  public destroy(): void {
    this.scene.events.off('update', this.tick);
    this.scene.events.off('shutdown', this.shut);
  }

  private step(deltaMs: number): void {
    const was = this.ms;
    this.ms += deltaMs;
    this.upMs += deltaMs;
    if (!this.still) {
      this.sound(was);
    }
    this.draw();
  }

  private sound(was: number): void {
    const passed = (at: number): boolean => was < at && this.ms >= at;
    switch (this.beat) {
      case 'lid':
        if (RATTLES_MS.some(passed)) {
          audioManager.play('footHard');
        }
        if (passed(LOCK_DROPS_MS)) {
          audioManager.play('keyTurns');
        }
        if (LID_MS.some((at) => at !== LID_OPEN_MS && passed(at))) {
          audioManager.play('footBoards');
        }
        if (passed(LID_OPEN_MS)) {
          audioManager.play('cacheOpen');
        }
        return;
      case 'loot':
        if (this.view.holds.some((_itemId, index) => passed(60 + index * LOOT_EVERY_MS))) {
          audioManager.play('ledgeHop');
        }
        return;
      case 'ball':
        if (BALL_ROCKS_MS.some(passed)) {
          audioManager.play('ballShake');
        }
        if (passed(BALL_POPS_MS)) {
          audioManager.play('ballBreak');
        }
        return;
      case 'out':
        if (was === 0) {
          audioManager.play('ledgeHop');
        }
        if (passed(LANDS_MS)) {
          this.lands();
        }
    }
  }

  private lands(): void {
    audioManager.play('landThud');
    audioManager.play('itemObtained');
    audioManager.play('cry', { species: this.view.comesOut.dexId });
  }

  // -- the picture ---------------------------------------------------------

  private draw(): void {
    const canvas = this.root.querySelector<HTMLCanvasElement>('[data-moment-picture]');
    const context = canvas?.getContext('2d');
    const unit = canvas && context ? fitted(canvas) : 0;
    if (!canvas || !context || unit === 0) {
      return;
    }
    const { width: wide, height: high } = canvas;
    // One line or two, and it never moves for the next thing said.
    this.words = Math.max(this.words, Math.ceil((this.root.querySelector<HTMLElement>('.moment-stage-words')?.offsetHeight ?? 0) / unit) + WORDS_OFF);
    const field = high - this.words;
    const now = chestAt(this.beat, this.ms, this.view.holds.length, this.still);
    const isOut = this.beat === 'out';
    const ends = isOut ? evolvedAt(Math.max(0, this.ms - LANDS_MS), this.still) : null;
    const scale = Math.max(1, Math.min(BIGGEST, Math.floor((field * FILLS) / (OVER + FRONT_HIGH)), Math.floor((wide * FILLS) / (HALF * 2))));
    const at: Place = { x: Math.round(wide / 2) + now.knock * scale, rim: Math.round((field + (OVER - FRONT_HIGH) * scale) / 2), scale };
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, wide, high);
    context.globalAlpha = now.dark;
    context.fillStyle = css(DARK);
    context.fillRect(0, 0, wide, high);
    const middle = at.rim - 14 * scale;
    drawWall(context, { wide, field, x: at.x }, middle, mixed(DARK, LIGHT, 0.12 + now.lit * 0.5));
    if (ends && (this.still || this.ms >= LANDS_MS)) {
      this.drawRays(context, at.x, middle, Math.hypot(wide, high), ends.rays, ends.turned);
    }
    this.drawLid(context, at, now);
    if (now.lit > 0 && !(ends && this.ms >= LANDS_MS)) {
      this.drawBeams(context, at, now.lit, field);
    }
    if (now.it && !now.it.isOut) {
      // No more of it than is over the rim: the rest is down in the straw.
      context.save();
      context.beginPath();
      context.rect(0, 0, wide, at.rim);
      context.clip();
      this.drawIt(context, at, now.it);
      context.restore();
    }
    this.drawInside(context, at, now);
    this.drawFront(context, at, now);
    if (now.it?.isOut) {
      this.drawIt(context, at, now.it);
    }
    if (ends && (this.still || this.ms >= LANDS_MS)) {
      this.drawSparkles(context, at);
      this.drawMotes(context, at.x, middle, ends.motes);
    }
    const flash = Math.max(now.pop * 0.7, ends && !this.still && this.ms >= LANDS_MS ? ends.light * 0.5 : 0);
    if (flash > 0) {
      context.fillStyle = css(WHITE, flash);
      context.fillRect(0, 0, wide, high);
    }
    context.globalAlpha = 1;
  }

  /** A box of the picture's own pixels, from the middle of the rim. */
  private fill(context: CanvasRenderingContext2D, { x, rim, scale }: Place, ink: string, left: number, top: number, wide: number, high: number): void {
    context.fillStyle = ink;
    context.fillRect(x + left * scale, rim + top * scale, wide * scale, high * scale);
  }

  /** The iron bands, over whatever wood is from `top` down. */
  private drawBands(context: CanvasRenderingContext2D, at: Place, top: number, high: number): void {
    for (const left of [-BAND - BAND_WIDE, BAND]) {
      this.fill(context, at, INK.outline, left - 1, top, BAND_WIDE + 2, high);
      this.fill(context, at, INK.iron, left, top, BAND_WIDE, high);
      this.fill(context, at, INK.ironLight, left, top, 1, high);
      for (let y = top + 3; y < top + high - 1; y += 8) {
        this.fill(context, at, INK.ironLight, left + 2, y, 1, 1);
      }
    }
  }

  private drawLid(context: CanvasRenderingContext2D, at: Place, { lid, lit }: ChestNow): void {
    if (lid === 3) {
      // Thrown back: its inside, darker the higher it goes.
      const top = -6 - LID_HIGH + 4;
      const high = LID_HIGH - 4;
      for (let row = 0; row < high; row += 1) {
        const inset = [5, 3, 2, 1][row] ?? 0;
        this.fill(context, at, INK.outline, -HALF + inset, top + row, (HALF - inset) * 2, 1);
        if (row > 0) {
          this.fill(context, at, row % 7 === 6 ? INK.woodBlack : row < 3 ? INK.wood : INK.woodDeep, -HALF + inset + 1, top + row, (HALF - inset - 1) * 2, 1);
        }
      }
      this.drawBands(context, at, top + 2, high - 2);
      // And the light of what is in it, down in the straw and up the inside.
      this.fill(context, at, css(mixed(LIGHT, WHITE, 0.45)), -HALF + 2, -6, HALF * 2 - 4, 6);
      [0.42, 0.26, 0.12].forEach((alpha, step) => this.fill(context, at, css(LIGHT, alpha), -HALF + 2, -6 - (step + 1) * 6, HALF * 2 - 4, 6));
      return;
    }
    // The dome of it, a notch up and shorter for each notch it has leant back.
    const { top, high } = [{ top: -LID_HIGH + 10, high: 24 }, { top: -LID_HIGH + 6, high: 23 }, { top: -LID_HIGH + 1, high: 19 }][lid];
    if (lid > 0) {
      this.fill(context, at, css(mixed(LIGHT, WHITE, 0.5), 0.4 + lit), -HALF + 2, top + high - 1, HALF * 2 - 4, -(top + high - 1));
    }
    for (let row = 0; row < high; row += 1) {
      const inset = [9, 6, 4, 3, 2, 1, 1][row] ?? 0;
      this.fill(context, at, INK.outline, -HALF - 1 + inset, top + row, (HALF + 1 - inset) * 2, 1);
      if (row > 0 && row < high - 1) {
        const ink = row >= high - 5 ? INK.woodShade : row % 6 === 0 ? INK.woodShade : row < 5 ? INK.woodLight : INK.wood;
        this.fill(context, at, ink, -HALF + inset, top + row, (HALF - inset) * 2, 1);
      }
    }
    this.drawBands(context, at, top + 1, high - 2);
    // Its hasp, that the lock was through.
    this.fill(context, at, INK.outline, -5, top + high - 8, 10, 9);
    this.fill(context, at, INK.goldShade, -4, top + high - 7, 8, 7);
    this.fill(context, at, INK.gold, -4, top + high - 7, 8, 2);
  }

  /** The light standing up out of it, never quite still. */
  private drawBeams(context: CanvasRenderingContext2D, { x, rim, scale }: Place, lit: number, field: number): void {
    const sway = this.still ? 0 : Math.sin(this.upMs / 900) * 0.05;
    context.fillStyle = css(LIGHT, 0.17 * lit);
    for (let beam = 0; beam < BEAMS; beam += 1) {
      const lean = (beam / (BEAMS - 1) - 0.5) * 1.5 + sway * (beam % 2 === 0 ? 1 : -1);
      const from = x + (beam / (BEAMS - 1) - 0.5) * HALF * 1.4 * scale;
      const long = field * (0.55 + 0.45 * lit);
      context.beginPath();
      context.moveTo(from - 3 * scale, rim);
      context.lineTo(from + Math.sin(lean - 0.1) * long, rim - Math.cos(lean - 0.1) * long);
      context.lineTo(from + Math.sin(lean + 0.1) * long, rim - Math.cos(lean + 0.1) * long);
      context.lineTo(from + 3 * scale, rim);
      context.fill();
    }
  }

  /** What is in it, in its straw: all of it behind its front. */
  private drawInside(context: CanvasRenderingContext2D, at: Place, { lid, loot, ball }: ChestNow): void {
    if (lid < 3) {
      return;
    }
    const across = 24;
    loot.forEach((y, index) => {
      if (y !== null) {
        this.drawIcon(context, at, `loot-${index}`, Math.round((index - (loot.length - 1) / 2) * across), y);
      }
    });
    if (ball) {
      this.drawIcon(context, at, 'ball', ball.lean * 2, ball.y);
    }
    for (let step = 0; step < HALF * 2 - 4; step += 1) {
      const high = [2, 3, 1, 2, STRAW_HIGH, 2, 1, 3][step % 8];
      this.fill(context, at, step % 3 === 0 ? INK.strawLight : INK.straw, -HALF + 2 + step, -high, 1, high);
    }
  }

  private drawIcon(context: CanvasRenderingContext2D, { x, rim, scale }: Place, shape: string, from: number, y: number): void {
    const image = this.picture(shape);
    if (image) {
      context.drawImage(image, x + (from - 8) * scale, rim + (y - 8) * scale, 16 * scale, 16 * scale);
    }
  }

  private drawFront(context: CanvasRenderingContext2D, at: Place, { lock }: ChestNow): void {
    // Its shadow on the floor.
    this.fill(context, at, css(DARK, 0.6), -HALF - 3, FRONT_HIGH - 1, HALF * 2 + 6, 3);
    this.fill(context, at, INK.outline, -HALF, 0, HALF * 2, FRONT_HIGH);
    this.fill(context, at, INK.wood, -HALF + 1, 1, HALF * 2 - 2, FRONT_HIGH - 2);
    this.fill(context, at, INK.woodLight, -HALF + 1, 1, HALF * 2 - 2, 2);
    for (let y = 9; y < FRONT_HIGH - 2; y += 7) {
      this.fill(context, at, INK.woodShade, -HALF + 1, y, HALF * 2 - 2, 1);
      this.fill(context, at, INK.woodLight, -HALF + 1, y + 1, HALF * 2 - 2, 1);
    }
    this.fill(context, at, INK.woodShade, -HALF + 1, FRONT_HIGH - 3, HALF * 2 - 2, 2);
    this.drawBands(context, at, 1, FRONT_HIGH - 2);
    // The plate of the lock, and its keyhole.
    this.fill(context, at, INK.outline, -7, 3, 14, 13);
    this.fill(context, at, INK.goldShade, -6, 4, 12, 11);
    this.fill(context, at, INK.gold, -6, 4, 12, 3);
    this.fill(context, at, INK.goldDeep, -1, 8, 2, 5);
    if (lock !== null) {
      // The lock on it, iron, till it is off.
      this.fill(context, at, INK.outline, -5, lock - 1, 10, 6);
      this.fill(context, at, INK.ironLight, -4, lock, 8, 1);
      this.fill(context, at, INK.outline, -6, lock + 4, 12, 11);
      this.fill(context, at, INK.iron, -5, lock + 5, 10, 9);
      this.fill(context, at, INK.ironLight, -5, lock + 5, 10, 2);
      this.fill(context, at, INK.outline, -1, lock + 8, 2, 4);
    }
  }

  private drawIt(context: CanvasRenderingContext2D, { x, rim, scale }: Place, { feet, wide }: NonNullable<ChestNow['it']>): void {
    const image = this.picture('it');
    if (!image) {
      return;
    }
    this.stands ??= standsOn(image);
    const { feet: sole, middle } = this.stands;
    const [across, down] = [Math.round(PIC * scale * wide), Math.round(PIC * scale * (2 - wide))];
    context.drawImage(image, x - Math.round((middle / PIC) * across), rim + feet * scale - Math.round((sole / PIC) * down), across, down);
  }

  private drawSparkles(context: CanvasRenderingContext2D, { x, rim, scale }: Place): void {
    if (!this.view.isShiny) {
      return;
    }
    const since = this.still ? 200 : (this.ms - LANDS_MS) % SPARKLES_EVERY_MS;
    for (const { x: dx, y: dy, from } of SPARKLES) {
      const age = this.still ? SPARKLE_MS / 2 : since - from;
      if (age < 0 || age >= SPARKLE_MS) {
        continue;
      }
      const rows = GLINT_ART[Math.floor((age * 3) / SPARKLE_MS) === 1 ? 'star' : 'spark'];
      const half = (rows.length - 1) / 2;
      rows.forEach((row, py) =>
        Array.from(row).forEach((ink, px) => {
          if (ink in GLINT_INKS) {
            context.fillStyle = `#${GLINT_INKS[ink].toString(16).padStart(6, '0')}`;
            context.fillRect(x + (dx + px - half) * scale, rim + (FRONT_HIGH + dy + py - half) * scale, scale, scale);
          }
        }),
      );
    }
  }

  private drawRays(context: CanvasRenderingContext2D, x: number, middle: number, long: number, strength: number, turned: number): void {
    context.fillStyle = css(mixed(LIGHT, WHITE, 0.3), 0.32 * strength);
    for (let ray = 0; ray < RAYS; ray += 1) {
      const at = (ray / RAYS + turned) * Math.PI * 2;
      context.beginPath();
      context.moveTo(x, middle);
      context.lineTo(x + Math.cos(at - RAY_WIDE) * long, middle + Math.sin(at - RAY_WIDE) * long);
      context.lineTo(x + Math.cos(at + RAY_WIDE) * long, middle + Math.sin(at + RAY_WIDE) * long);
      context.fill();
    }
  }

  private drawMotes(context: CanvasRenderingContext2D, x: number, middle: number, motes: readonly Mote[]): void {
    context.fillStyle = css(mixed(WHITE, LIGHT, 0.6));
    for (const mote of motes) {
      context.fillRect(x + mote.x, middle + mote.y, mote.size, mote.size);
    }
  }

  /** A picture, once it has come. */
  private picture(shape: string): HTMLImageElement | null {
    const image = this.root.querySelector<HTMLImageElement>(`[data-shape="${shape}"]`);
    return image?.complete && image.naturalWidth > 0 ? image : null;
  }
}

/** Where on its picture somebody's feet are, and the middle of what they stand on. */
function standsOn(image: HTMLImageElement): { readonly feet: number; readonly middle: number } {
  const shape = shapeOf(image, DARK, true);
  const { feet } = rowsOf(shape);
  const row = shape.getContext('2d')?.getImageData(0, feet - 3, PIC, 1).data;
  const seen = Array.from({ length: PIC }, (_x, x) => x).filter((x) => row && row[x * 4 + 3] > 0);
  return { feet, middle: seen.length > 0 ? Math.round((seen[0] + seen[seen.length - 1] + 1) / 2) : PIC / 2 };
}
