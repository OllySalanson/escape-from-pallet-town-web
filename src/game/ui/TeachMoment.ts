import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { discAt, heardBetween, HITS_MS, triedAt, triedIn, TRIED_ON_YOU, type Glass, type Tried } from '../feel/triedOnYou';
import type { MachineDefinition } from '../pokemon/machines';
import { teachMomentHitSound } from './teachScreen';
import { css, DARK, drawMarks, drawWall, fitted, inkOf, PIC, rowsOf, shapeOf, WHITE, type Ink } from './momentStage';

/** Which way the cut leans: this far across for each pixel down. */
const LEANS = 0.42;
/** The disc is its own icon, this many times its size. */
const DISC_SCALE = 3;

interface Cut {
  readonly image: HTMLImageElement;
  readonly white: HTMLCanvasElement;
  readonly head: number;
  readonly feet: number;
}

/** Draws a disc being read and its move tried on you (`feel/triedOnYou.ts`), on the canvas `teachMomentScreen` leaves for it. */
export class TeachMoment {
  /** Null where there is no page to draw it on, or nothing of the move's own to draw. */
  public static of(scene: Phaser.Scene, machine: MachineDefinition, still: boolean): TeachMoment | null {
    const light = triedIn(machine.move.name);
    return TRIED_ON_YOU && light !== null && typeof document !== 'undefined' ? new TeachMoment(scene, machine, inkOf(light), still) : null;
  }

  private readonly scene: Phaser.Scene;
  private readonly machine: MachineDefinition;
  private readonly move: string;
  private readonly light: Ink;
  private readonly still: boolean;
  private root: HTMLElement | undefined;
  private canvas: HTMLCanvasElement | null = null;
  private words: HTMLElement | null = null;
  private copy: HTMLCanvasElement | undefined;
  private pupil: Cut | undefined;
  private ms = 0;
  private readonly tick = (_time: number, deltaMs: number): void => {
    const was = this.ms;
    this.ms += deltaMs;
    this.sound(was);
    this.draw();
  };
  private readonly shut = (): void => this.destroy();

  private constructor(scene: Phaser.Scene, machine: MachineDefinition, light: Ink, still: boolean) {
    this.scene = scene;
    this.machine = machine;
    this.move = machine.move.name;
    this.light = light;
    this.still = still;
    scene.events.on('update', this.tick);
    // A menu shut some other way takes it down with it.
    scene.events.once('shutdown', this.shut);
  }

  /** The screen has been drawn: its canvas and its box of words are these now. */
  public stand(root: HTMLElement): void {
    this.root = root;
    this.canvas = root.querySelector<HTMLCanvasElement>('[data-moment-picture]');
    this.words = root.querySelector<HTMLElement>('.moment-stage-words');
    this.pupil = undefined;
    this.draw();
  }

  public destroy(): void {
    this.scene.events.off('update', this.tick);
    this.scene.events.off('shutdown', this.shut);
    this.canvas = null;
  }

  /** Everything of it heard since `was`: the blow alone, where it only stands there. */
  private sound(was: number): void {
    if (this.still) {
      if (was < HITS_MS && this.ms >= HITS_MS) {
        audioManager.play(teachMomentHitSound(this.machine));
      }
      return;
    }
    for (const { sound, loudness } of heardBetween(this.move, was, this.ms)) {
      audioManager.play(sound, { loudness: loudness ?? 1 });
    }
  }

  private draw(): void {
    const { canvas } = this;
    const context = canvas?.getContext('2d');
    const unit = canvas ? fitted(canvas) : 0;
    if (!canvas || !context || unit === 0) {
      return;
    }
    const { width: wide, height: high } = canvas;
    // Over the words, however many lines of them there are.
    const field = Math.floor((this.words?.offsetTop ?? high * unit) / unit) - 4;
    const cut = this.cut();
    const scale = field >= PIC * 3.4 && wide >= PIC * 3.4 ? 3 : field >= PIC * 2.2 ? 2 : 1;
    const tall = (cut ? cut.feet - cut.head : PIC * 0.7) * scale;
    const ground = Math.round(field / 2 + tall / 2);
    const glass: Glass = { wide, high: field, x: Math.round(wide / 2), ground, head: ground - tall, scale };
    const now = triedAt(this.move, this.ms, glass, this.still);

    context.imageSmoothingEnabled = false;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = css(DARK);
    context.fillRect(0, 0, wide, high);
    context.setTransform(1, 0, 0, 1, now.shake.x, now.shake.y);
    drawWall(context, { wide, field, x: glass.x }, Math.round(ground - tall / 2), this.light);
    drawMarks(context, now.behind);
    this.drawPupil(context, cut, glass, now);
    this.drawDisc(context, glass);
    drawMarks(context, now.before);
    context.setTransform(1, 0, 0, 1, 0, 0);
    if (now.slid > 0) {
      this.slide(context, canvas, now.slid);
    }
    this.lift(now.lifted, glass, unit);
  }

  private drawPupil(context: CanvasRenderingContext2D, cut: Cut | undefined, glass: Glass, now: Tried): void {
    if (!cut || !now.isThere) {
      return;
    }
    const scale = glass.scale + now.nearer;
    // Whole rows of it go under, from the feet up.
    const rows = PIC - Math.round((cut.feet - cut.head) * now.sunk) - (PIC - cut.feet);
    if (rows <= 0) {
      return;
    }
    const left = glass.x + now.x - (PIC * scale) / 2;
    // Nearer is nearer all round, not taller from the feet.
    const feet = glass.ground + now.y + Math.round((now.nearer * (cut.feet - cut.head)) / 2);
    const top = feet - rows * scale;
    context.drawImage(cut.image, 0, 0, PIC, rows, left, top, PIC * scale, rows * scale);
    if (now.white > 0) {
      const was = context.globalAlpha;
      context.globalAlpha = was * now.white;
      context.drawImage(cut.white, 0, 0, PIC, rows, left, top, PIC * scale, rows * scale);
      context.globalAlpha = was;
    }
  }

  private drawDisc(context: CanvasRenderingContext2D, { x, head }: Glass): void {
    const at = this.still ? null : discAt(this.ms);
    const disc = this.root?.querySelector<HTMLImageElement>('[data-shape="disc"]');
    if (!at || !disc?.complete || disc.naturalWidth === 0) {
      return;
    }
    const side = 16 * DISC_SCALE;
    const half = Math.max(1, Math.round((side / 2) * at.turned));
    context.drawImage(disc, x - half, head - at.up - side / 2, half * 2, side);
  }

  /** What is right of the cut slides down along it, two rows at a time. */
  private slide(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement, slid: number): void {
    const { width: wide, height: high } = canvas;
    this.copy ??= document.createElement('canvas');
    this.copy.width = wide;
    this.copy.height = high;
    this.copy.getContext('2d')?.drawImage(canvas, 0, 0);
    const cutAt = (y: number): number => Math.round(wide / 2 + (high / 2 - y) * LEANS);
    context.fillStyle = css(DARK);
    context.fillRect(0, 0, wide, high);
    for (let y = 0; y < high; y += 2) {
      const at = Math.min(wide, Math.max(1, cutAt(y)));
      context.drawImage(this.copy, 0, y, at, 2, 0, y, at, 2);
      const from = y - slid;
      const source = cutAt(from);
      if (from >= 0 && source < wide) {
        context.drawImage(this.copy, source, from, wide - source, 2, at + 1, y, wide - source, 2);
      }
      context.fillStyle = css(WHITE);
      context.fillRect(at - 1, y, 2, 2);
    }
  }

  /** The box of words, up on its head: as far as there is room for. */
  private lift(lifted: number, { head }: Glass, unit: number): void {
    const { words } = this;
    if (!words) {
      return;
    }
    const over = words.offsetTop + words.offsetHeight - (head + 6) * unit;
    const up = Math.round((Math.min(over, words.offsetTop - 4 * unit) * lifted) / unit) * unit;
    words.style.transform = up > 0 ? `translateY(${-up}px)` : '';
  }

  private cut(): Cut | undefined {
    const image = this.root?.querySelector<HTMLImageElement>('[data-shape="pupil"]');
    if (!this.pupil && image?.complete && image.naturalWidth > 0) {
      const white = shapeOf(image, WHITE, true);
      this.pupil = { image, white, ...rowsOf(white) };
    }
    return this.pupil;
  }
}
