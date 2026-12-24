import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { evolvedAt, type Mote } from '../feel/evolves';
import { CRACKS_MS, EYES_MS, FALLS_MS, FOSSIL_EYES, FOSSIL_WAKES, FOSSIL_WAKES_MS, fossilAt, fromTheEyes, isCrack, pieceAt, pieceOf, PIECES, STILL_MS, type Eye, type FossilNow } from '../feel/fossilWakes';
import { pressAt } from '../feel/stoneMoment';
import type { PokemonBase } from '../pokemon/PokemonBase';
import { pokemonSpritePath } from '../pokemon/pokemonSprites';
import { publicAssetUrl } from '../publicAssetUrl';
import { MenuOverlay } from './MenuOverlay';
import { css, DARK, drawWall, fitted, mixed, PIC, shapeOf, WHITE, type Ink } from './momentStage';
import { escapeAttribute } from './pixelUi';

export interface FossilMomentView {
  readonly wakes: PokemonBase;
  /** It lay in amber, and not in rock. */
  readonly isAmber: boolean;
  /** What is said while it is stone, and once it is not (`fossilMachineLines`). */
  readonly said: readonly [string, string];
}

/** The stone of it, from its darkest to where the light catches it. */
const ROCK: readonly Ink[] = [[34, 32, 44], [70, 66, 80], [104, 98, 110], [138, 132, 140], [170, 164, 168]];
const AMBER: readonly Ink[] = [[52, 24, 16], [104, 52, 20], [152, 84, 28], [192, 120, 44], [224, 160, 76]];
const LIGHT: Ink = [255, 236, 168];
/** What is said stands this far off the foot of the picture. */
const WORDS_OFF = 8;
const RAYS = 12;
const RAY_WIDE = 0.11;
/** The most of the picture it fills, and the biggest a pixel of it is. */
const FILLS = 0.84;
const BIGGEST = 6;
/** A crack is heard this often as they run. */
const TICKS_MS = 95;

interface Piece {
  readonly canvas: HTMLCanvasElement;
  /** The cracks along its edges, the nearest to its eyes first. */
  readonly cracks: readonly { readonly x: number; readonly y: number; readonly away: number }[];
  readonly away: number;
  lit: number;
}

interface Cut {
  readonly image: HTMLImageElement;
  /** All of it, in the dark. */
  readonly shape: HTMLCanvasElement;
  readonly pieces: readonly (Piece | null)[];
  readonly eyes: readonly Eye[];
  readonly left: number;
  readonly right: number;
  readonly head: number;
  readonly feet: number;
}

/**
 * A fossil waking on OAK's machine (`feel/fossilWakes.ts`), over the lab. Null
 * where it is turned off or there is nothing of it to open its eyes: the caller
 * says it in the box. `onDone` is called once, when it has been seen.
 */
export function openFossilMoment(scene: Phaser.Scene, view: FossilMomentView, still: boolean, onDone: () => void): MenuOverlay | null {
  const eyes = FOSSIL_EYES[view.wakes.id];
  if (!FOSSIL_WAKES || !eyes || typeof document === 'undefined') {
    return null;
  }
  const press = (): void => {
    if (moment.press()) {
      moment.destroy();
      overlay.destroy();
      onDone();
    }
  };
  const overlay = new MenuOverlay(scene, 'fossil-moment pixel-ui', (event) => {
    event.preventDefault();
    if (!event.repeat) {
      press();
    }
  });
  overlay.root.setAttribute('aria-label', `${view.wakes.name} wakes up`);
  const lines = view.said.map((line, index) => `<span data-says="${index}"${index === 0 ? '' : ' hidden'}>${escapeAttribute(line)}</span>`).join('');
  // All of it is the button: a tap anywhere is a press.
  overlay.root.innerHTML = `<main class="moment-whole"><button class="moment-stage-press" data-moment-done><canvas data-moment-picture aria-hidden="true"></canvas><img hidden alt="" data-shape="fossil" src="${publicAssetUrl(pokemonSpritePath('front', view.wakes.dexId, false))}" /><span class="px-window moment-stage-words" aria-live="polite">${lines}</span></button></main>`;
  const moment = new FossilMoment(scene, view, eyes, overlay.root, still);
  overlay.root.querySelector<HTMLButtonElement>('[data-moment-done]')?.addEventListener('click', press);
  return overlay;
}

class FossilMoment {
  private readonly scene: Phaser.Scene;
  private readonly view: FossilMomentView;
  private readonly eyes: readonly Eye[];
  private readonly root: HTMLElement;
  private readonly still: boolean;
  private cut: Cut | undefined;
  private ms = 0;
  private isDone = false;
  /** The most room what is said has taken of the foot of the picture. */
  private words = 0;
  private readonly tick = (_time: number, deltaMs: number): void => this.step(deltaMs);
  private readonly shut = (): void => this.destroy();

  public constructor(scene: Phaser.Scene, view: FossilMomentView, eyes: readonly Eye[], root: HTMLElement, still: boolean) {
    this.scene = scene;
    this.view = view;
    this.eyes = eyes;
    this.root = root;
    this.still = still;
    void audioManager.loadCries([view.wakes.dexId]);
    scene.events.on('update', this.tick);
    scene.events.once('shutdown', this.shut);
    this.draw();
  }

  /** Whether that press takes it down. One before it is awake goes straight to that. */
  public press(): boolean {
    const does = pressAt(this.ms, this.isDone);
    if (does === 'goes to the end') {
      this.wake();
    }
    return does === 'back to the bag';
  }

  public destroy(): void {
    this.scene.events.off('update', this.tick);
    this.scene.events.off('shutdown', this.shut);
  }

  private step(deltaMs: number): void {
    const was = this.ms;
    this.ms += deltaMs;
    if (!this.isDone) {
      if (!this.still) {
        this.sound(was);
      }
      if (this.ms >= (this.still ? STILL_MS : FOSSIL_WAKES_MS)) {
        this.wake();
      }
    }
    this.draw();
  }

  private sound(was: number): void {
    const passed = (at: number): boolean => was < at && this.ms >= at;
    if (passed(EYES_MS)) {
      audioManager.play('catBlinks');
    }
    if (passed(FALLS_MS)) {
      audioManager.play('ballBreak');
    }
    if (this.ms >= CRACKS_MS && this.ms < FALLS_MS && Math.floor(was / TICKS_MS) !== Math.floor(this.ms / TICKS_MS)) {
      audioManager.play('footHard');
    }
  }

  private wake(): void {
    this.isDone = true;
    this.ms = 0;
    this.root.querySelectorAll<HTMLElement>('[data-says]').forEach((line) => {
      line.hidden = line.dataset.says !== '1';
    });
    audioManager.play('landThud');
    audioManager.play('itemObtained');
    audioManager.play('cry', { species: this.view.wakes.dexId });
    this.draw();
  }

  // -- the picture ---------------------------------------------------------

  private draw(): void {
    const canvas = this.root.querySelector<HTMLCanvasElement>('[data-moment-picture]');
    const context = canvas?.getContext('2d');
    const unit = canvas && context ? fitted(canvas) : 0;
    if (!canvas || !context || unit === 0) {
      return;
    }
    this.cut ??= this.cutUp();
    const { width: wide, height: high } = canvas;
    // One line or two, and it never moves for the second thing said.
    this.words = Math.max(this.words, Math.ceil((this.root.querySelector<HTMLElement>('.moment-stage-words')?.offsetHeight ?? 0) / unit) + WORDS_OFF);
    const field = high - this.words;
    const { cut } = this;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, wide, high);
    const now = fossilAt(this.ms, this.still);
    const ends = this.isDone ? evolvedAt(this.ms, this.still) : null;
    context.globalAlpha = ends ? 1 : now.dark;
    context.fillStyle = css(DARK);
    context.fillRect(0, 0, wide, high);
    const [x, middle] = [Math.round(wide / 2), Math.round(field / 2) + 2];
    drawWall(context, { wide, field, x }, middle, mixed(DARK, LIGHT, ends ? 1 : now.lit * 0.5));
    if (ends) {
      this.drawRays(context, x, middle, Math.hypot(wide, high), ends.rays, ends.turned);
    }
    if (cut) {
      const scale = Math.max(1, Math.min(BIGGEST, Math.floor((field * FILLS) / (cut.feet - cut.head)), Math.floor((wide * FILLS) / (cut.right - cut.left))));
      // The middle of it, and not of the square it is on, in the middle.
      const left = x - Math.round(((cut.left + cut.right) / 2) * scale) + now.shake * (ends ? 0 : scale);
      const top = middle - Math.round(((cut.head + cut.feet) / 2) * scale);
      if (ends) {
        const side = Math.round(PIC * scale * ends.swell);
        context.drawImage(cut.image, x - Math.round(((cut.left + cut.right) / 2) * scale * ends.swell), top + Math.round((cut.feet * scale) - cut.feet * scale * ends.swell), side, side);
      } else {
        this.drawStone(context, cut, { left, top, scale }, now);
      }
    }
    context.globalAlpha = 1;
    if (ends) {
      this.drawMotes(context, x, middle, ends.motes);
      if (ends.light > 0) {
        context.fillStyle = css(WHITE, ends.light * 0.8);
        context.fillRect(0, 0, wide, high);
      }
    }
  }

  private drawStone(context: CanvasRenderingContext2D, cut: Cut, { left, top, scale }: { readonly left: number; readonly top: number; readonly scale: number }, { dark, open, cracked, dim }: FossilNow): void {
    const side = PIC * scale;
    if (this.ms >= FALLS_MS && !this.still) {
      context.drawImage(cut.image, left, top, side, side);
    }
    cut.pieces.forEach((piece, index) => {
      if (!piece) {
        return;
      }
      this.lightUp(piece, cracked);
      const at = this.still ? { x: 0, y: 0 } : pieceAt(this.ms, index, piece.away);
      if (at) {
        context.drawImage(piece.canvas, left + at.x * scale, top + at.y * scale, side, side);
      }
    });
    if (dim > 0) {
      context.globalAlpha = dim * dark;
      context.drawImage(cut.shape, left, top, side, side);
      context.globalAlpha = dark;
    }
    // Its own eyes, in its own colours, from the middle of each outwards.
    for (const { x, y, wide, high } of cut.eyes) {
      const rows = Math.round(high * open);
      if (rows > 0) {
        const from = y + Math.floor((high - rows) / 2);
        context.drawImage(cut.image, x, from, wide, rows, left + x * scale, top + from * scale, wide * scale, rows * scale);
      }
    }
  }

  /** Every crack along this piece that they have got to since: painted on it, so it falls with it. */
  private lightUp(piece: Piece, cracked: number): void {
    const context = piece.cracks[piece.lit] && piece.cracks[piece.lit].away <= cracked ? piece.canvas.getContext('2d') : null;
    if (!context) {
      return;
    }
    context.fillStyle = css(LIGHT);
    while (piece.lit < piece.cracks.length && piece.cracks[piece.lit].away <= cracked) {
      const { x, y } = piece.cracks[piece.lit];
      context.fillRect(x, y, 1, 1);
      piece.lit += 1;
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

  /** Its picture, and the stone it is in, a canvas to a piece: nothing until the picture has come. */
  private cutUp(): Cut | undefined {
    const image = this.root.querySelector<HTMLImageElement>('[data-shape="fossil"]');
    if (!image?.complete || image.naturalWidth === 0) {
      return undefined;
    }
    const sheet = Object.assign(document.createElement('canvas'), { width: PIC, height: PIC });
    const read = sheet.getContext('2d', { willReadFrequently: true });
    if (!read) {
      return undefined;
    }
    read.drawImage(image, 0, 0, PIC, PIC);
    const { data } = read.getImageData(0, 0, PIC, PIC);
    const pieces: (Piece | null)[] = Array.from({ length: PIECES }, () => null);
    const cracks = Array.from({ length: PIECES }, (): { x: number; y: number; away: number }[] => []);
    const box = { left: PIC, right: 0, head: PIC, feet: 0 };
    const stone = this.view.isAmber ? AMBER : ROCK;
    for (let y = 0; y < PIC; y += 1) {
      for (let x = 0; x < PIC; x += 1) {
        const from = (y * PIC + x) * 4;
        if (data[from + 3] === 0) {
          continue;
        }
        Object.assign(box, { left: Math.min(box.left, x), right: Math.max(box.right, x + 1), head: Math.min(box.head, y), feet: Math.max(box.feet, y + 1) });
        const index = pieceOf(x, y);
        const away = fromTheEyes(this.eyes, x, y);
        const was = pieces[index];
        const piece = was ?? { canvas: Object.assign(document.createElement('canvas'), { width: PIC, height: PIC }), cracks: cracks[index], away, lit: 0 };
        pieces[index] = away < piece.away || !was ? { ...piece, away: Math.min(away, piece.away) } : piece;
        const context = piece.canvas.getContext('2d');
        if (context) {
          context.fillStyle = css(this.stoneAt(stone, x, y, data[from], data[from + 1], data[from + 2]));
          context.fillRect(x, y, 1, 1);
        }
        if (isCrack(x, y)) {
          cracks[index].push({ x, y, away });
        }
      }
    }
    cracks.forEach((them) => them.sort((a, b) => a.away - b.away));
    return { image, shape: shapeOf(image, DARK), pieces, eyes: this.eyes, ...box };
  }

  /** A pixel of it in stone: as light as it is alive, and a lid with a line along it over each of its eyes. */
  private stoneAt(stone: readonly Ink[], x: number, y: number, red: number, green: number, blue: number): Ink {
    const eye = this.eyes.find((each) => x >= each.x && x < each.x + each.wide && y >= each.y && y < each.y + each.high);
    if (eye) {
      return stone[y === eye.y + Math.floor(eye.high / 2) ? 0 : 2];
    }
    const light = (red * 0.3 + green * 0.59 + blue * 0.11) / 255;
    return stone[Math.min(stone.length - 1, light < 0.14 ? 0 : 1 + Math.floor(((light - 0.14) / 0.86) * (stone.length - 1)))];
  }
}
