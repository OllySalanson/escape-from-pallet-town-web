import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { favourRoom, nextOne, paintFavourRoom, THOUGHT, type FavourRoom } from '../base/favourRoomArt';
import { floorboards, paintBubble, paintShine, shineAcross } from '../base/learnRoomArt';
import type { GroundTile, Rgb } from '../base/packDownArt';
import { PARTNER_FRAME, partnerFrame } from '../base/partner';
import type { FavourEntry, FavourStanding } from '../hub/favourList';
import { touchPlay } from '../input/touchPlay';
import { CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH, getIdleFrame } from '../playerFrames';
import { favourFoot, favourRoomMarkup, favourSelector, isAsking, turnedTo, type FavourRoomPeople, type FigureSheet } from './favourRoom';
import { KitRoomStage, LOOK_MS } from './kitRoomStage';
import { MenuOverlay } from './MenuOverlay';
import { screensMove } from './menuMotion';
import { isOverlayDismissKey } from './overlayKeyboard';
import { prefersReducedMotion } from './reducedMotion';

const EVERYBODY = '[data-favour]';
/** They come in from this far off, in game pixels, and are all there before a hand has moved to the next key. */
const COME_IN = { from: 20, ms: 240, apart: 22, most: 200 } as const;
const HOP: readonly number[] = [0, -3, -5, -6, -5, -3, 0, -2, -3, -2, 0];

const pictures = new Map<string, string>();

/** Painted once a pixel at a time, as something the page can show. */
function pictureOf(key: string, width: number, height: number, paint: (put: (x: number, y: number, ink: Rgb) => void) => void): string {
  let picture = pictures.get(key);
  if (picture === undefined) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d');
    paint((x, y, [r, g, b]) => {
      if (context) {
        context.fillStyle = `rgb(${r} ${g} ${b})`;
        context.fillRect(x, y, 1, 1);
      }
    });
    picture = canvas.toDataURL();
    pictures.set(key, picture);
  }
  return picture;
}

/** A thing they miss is the blue of a thought, and one you have for them is gold. */
const MISSED: Rgb = [120, 152, 208];
const HAD: Rgb = [240, 196, 84];
const bubble = (standing: FavourStanding, lit: boolean): string => {
  const hue = standing === 'home' ? HAD : MISSED;
  return pictureOf(`${hue.join()}|${lit}`, THOUGHT, THOUGHT, (put) => paintBubble(put, hue, lit, THOUGHT));
};
const shine = (): string => {
  const across = shineAcross(THOUGHT);
  return pictureOf('shine', across * 2, across, (put) => paintShine(put, THOUGHT));
};

/** A sheet the game has already, as the page can show it: the player in the clothes they have on, and whoever is at their heel. */
function sheetOf(textures: Phaser.Textures.TextureManager | undefined, key: string, width: number, height: number, frame: FigureSheet['frame'] | null): FigureSheet | undefined {
  if (typeof document === 'undefined' || !textures?.exists?.(key)) {
    return undefined;
  }
  const image = textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
  canvas.getContext('2d')?.drawImage(image, 0, 0);
  const columns = Math.floor(image.width / width);
  return { url: canvas.toDataURL(), columns, width, height, sheetHeight: image.height, frame: frame ?? ((facing) => getIdleFrame(facing, columns)) };
}

export interface FavourRoomPlace {
  /** The ground they are all on; a room's boards where it cannot be read. */
  readonly ground?: GroundTile;
  /** The player's own sheet, in what they have on, and whoever is at their heel. */
  readonly player: string;
  readonly partner?: string | null;
}

/**
 * Everybody who has asked you for something comes up round you where you stand
 * (`ui/favourRoom.ts` is what is drawn): opened with O anywhere at base, put
 * away with O, ESC or the X. It only reads; nothing in it takes a favour on or
 * hands one over - that is done face to face. Calls back once, when it is put
 * away.
 */
export function openFavourRoom(scene: Phaser.Scene, entries: readonly FavourEntry[], onClose: () => void, place: FavourRoomPlace): MenuOverlay {
  return new FavourRoomPage(scene, entries, onClose, place).overlay;
}

class FavourRoomPage {
  public readonly overlay: MenuOverlay;
  private readonly scene: Phaser.Scene;
  /** In the order they stand: whoever is waiting, and then whoever is not. */
  private readonly entries: readonly FavourEntry[];
  private readonly onClose: () => void;
  private readonly ground: GroundTile;
  private readonly people: FavourRoomPeople;
  private readonly stage = new KitRoomStage();
  private room: FavourRoom | undefined;
  private roomFor = '';
  private looked: string | undefined;
  private closed = false;

  public constructor(scene: Phaser.Scene, entries: readonly FavourEntry[], onClose: () => void, { ground, player, partner }: FavourRoomPlace) {
    this.scene = scene;
    this.entries = [...entries].sort((a, b) => Number(isAsking(b.standing)) - Number(isAsking(a.standing)));
    this.onClose = onClose;
    this.ground = ground ?? floorboards();
    const you = sheetOf(scene.textures, player, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT, null);
    const heel = partner ? sheetOf(scene.textures, partner, PARTNER_FRAME, PARTNER_FRAME, (facing) => partnerFrame(facing, 0)) : undefined;
    this.people = { you: you ?? { url: '', columns: 1, width: 16, height: 32, sheetHeight: 32, frame: () => 0 }, partner: heel };
    this.looked = this.entries[0]?.errand.id;
    this.overlay = new MenuOverlay(scene, 'favour-room pixel-ui', (event) => this.key(event));
    const { overlay } = this;
    const { root } = overlay;
    root.setAttribute('aria-label', 'Favours');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    root.addEventListener('click', (event) => this.click(event));
    overlay.stickyPreview = true;
    overlay.pointerRests = LOOK_MS;
    overlay.onPointed = (control) => {
      this.lookedAt(control);
      return true;
    };
    // A window drawn wider, or a phone turned over, has them all stand again.
    overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    // The harbour can end under it, and a phone has its pad again whatever ends it.
    scene.events?.once?.('shutdown', () => this.stage.takePhone(false));
    this.render();
    this.arrive();
  }

  private roomAsked(): string {
    const { root } = this.overlay;
    return JSON.stringify([root.clientWidth || 1200, root.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scene.scale?.zoom || 3, touchPlay()]);
  }

  private render(): void {
    const { overlay, entries, people, ground } = this;
    this.stage.takePhone(true);
    const asked = this.roomAsked();
    const [width, height, ratio, world, touch] = JSON.parse(asked) as [number, number, number, number, boolean];
    const asking = entries.filter(({ standing }) => isAsking(standing)).length;
    const room = favourRoom({ width, height, ratio, world, touch, asking, helped: entries.length - asking });
    this.room = room;
    this.roomFor = asked;
    overlay.redraw(favourRoomMarkup(room, entries, this.looked, people, touch));
    this.stage.stand(overlay.root, room, asked, (into, over) => paintFavourRoom(into, { ...room, ...over }, ground, people.partner !== undefined));
    for (const { errand, standing } of entries) {
      const thought = overlay.root.querySelector<HTMLElement>(`${favourSelector(errand.id)} .favour-thought`);
      if (thought) {
        thought.querySelector<HTMLImageElement>('.favour-bubble')!.src = bubble(standing, false);
        thought.querySelector<HTMLElement>('.favour-shine')!.style.backgroundImage = `url(${shine()})`;
      }
    }
    overlay.root.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.close();
    this.dress();
    overlay.focus(this.looked ? favourSelector(this.looked) : '[data-close]');
  }

  /** Whoever is looked at now, without drawing it all again. */
  private dress(): void {
    const { root } = this.overlay;
    const entry = this.entries.find(({ errand }) => errand.id === this.looked);
    for (const { errand, standing } of this.entries) {
      const button = root.querySelector<HTMLElement>(favourSelector(errand.id));
      const looked = errand.id === this.looked;
      button?.classList.toggle('is-looked-at', looked);
      const picture = button?.querySelector<HTMLImageElement>('.favour-bubble');
      if (picture) {
        picture.src = bubble(standing, looked);
      }
    }
    const foot = root.querySelector('[data-hand-card]');
    if (foot) {
      foot.innerHTML = favourFoot(entry);
    }
    // You look round at them, and so does whoever is at your heel.
    const at = this.feetOf(this.looked);
    const { room, people } = this;
    if (room && at) {
      for (const [name, sheet, from] of [['.favour-you', people.you, room.you], ['.favour-partner', people.partner, room.partner]] as const) {
        const figure = root.querySelector<HTMLElement>(name);
        if (figure && sheet) {
          const frame = sheet.frame(turnedTo(from, at));
          figure.style.setProperty('--col', String(frame % sheet.columns));
          figure.style.setProperty('--row', String(Math.floor(frame / sheet.columns)));
        }
      }
    }
  }

  private feetOf(id: string | undefined): { readonly x: number; readonly y: number } | undefined {
    const index = this.entries.findIndex(({ errand }) => errand.id === id);
    return this.room ? [...this.room.asking, ...this.room.helped][index] : undefined;
  }

  /** The cursor, a mouse at rest or a finger is on one of them. */
  private lookedAt(target: EventTarget | null): void {
    const id = target instanceof Element ? target.closest<HTMLElement>(EVERYBODY)?.dataset.favour : undefined;
    if (id === undefined || id === this.looked || this.closed) {
      return;
    }
    this.looked = id;
    this.dress();
    this.hop(id);
  }

  private click(event: MouseEvent): void {
    const one = event.target instanceof Element ? event.target.closest<HTMLElement>(EVERYBODY) : null;
    const id = one?.dataset.favour;
    if (id === undefined) {
      return;
    }
    if (id === this.looked) {
      this.hop(id);
    }
    this.lookedAt(one);
    this.overlay.focus(favourSelector(id));
  }

  private key(event: KeyboardEvent): void {
    // The O that opened it, still held, repeats: it must not close it again.
    if (event.repeat && event.key.toLowerCase() === 'o') {
      event.preventDefault();
    } else if (isOverlayDismissKey(event, 'o')) {
      event.preventDefault();
      this.close();
    } else if ((event.key === 'Enter' || event.key === ' ') && this.looked && !document.activeElement?.matches('[data-close]')) {
      event.preventDefault();
      this.hop(this.looked);
    } else if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      const all = this.room ? [...this.room.asking, ...this.room.helped] : [];
      const from = this.entries.findIndex(({ errand }) => errand.id === this.looked);
      const next = from < 0 ? undefined : nextOne(all, from, event.key);
      if (next !== undefined) {
        audioManager.play('select');
        this.overlay.focus(favourSelector(this.entries[next].errand.id));
      }
    } else if (this.overlay.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  private close(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.stage.takePhone(false);
    this.overlay.destroy();
    this.onClose();
  }

  /* --- What moves ----------------------------------------------------------- */

  private moves(): boolean {
    return screensMove() && !prefersReducedMotion() && typeof this.overlay.root.animate === 'function';
  }

  /** Up off the ground at being looked at: their shade stays on it. */
  private hop(id: string): void {
    const unit = this.room?.unit ?? 2;
    if (this.moves()) {
      this.overlay.root
        .querySelector<HTMLElement>(`${favourSelector(id)} > .favour-figure`)
        ?.animate(HOP.map((y) => ({ translate: `0 ${y * unit}px`, easing: 'steps(1, end)' })), { duration: 330 });
    }
  }

  /** They come up round you, each a few steps in from where they were, and then what they are thinking of is over them. */
  private arrive(): void {
    const { room } = this;
    const { root } = this.overlay;
    if (!room || !this.moves()) {
      return;
    }
    root.querySelectorAll<HTMLElement>('.kit-painted, .kit-foot').forEach((part) => part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'steps(4, end)' }));
    const apart = Math.min(COME_IN.apart, COME_IN.most / Math.max(1, this.entries.length));
    this.entries.forEach(({ errand, standing }, index) => {
      const button = root.querySelector<HTMLElement>(favourSelector(errand.id));
      const feet = this.feetOf(errand.id);
      if (!button || !feet) {
        return;
      }
      const [across, down] = [feet.x - room.you.x, feet.y - room.you.y];
      const far = Math.hypot(across, down) || 1;
      const steps = Array.from({ length: 7 }, (_step, at) => {
        const left = COME_IN.from * (1 - at / 6);
        const bob = at % 2 && at < 6 ? -1 : 0;
        return { translate: `${Math.round((across / far) * left) * room.unit}px ${(Math.round((down / far) * left) + bob) * room.unit}px`, opacity: at === 0 ? 0 : 1, easing: 'steps(1, end)' };
      });
      const delay = index * apart;
      button.querySelector<HTMLElement>('.favour-figure')?.animate(steps, { duration: COME_IN.ms, delay, fill: 'backwards' });
      if (isAsking(standing)) {
        button.querySelector<HTMLElement>('.favour-thought, .favour-mark')?.animate(
          [{ scale: 0, opacity: 0 }, { scale: 0.5, opacity: 1 }, { scale: 1.2, opacity: 1 }, { scale: 1, opacity: 1 }].map((step) => ({ ...step, easing: 'steps(1, end)' })),
          { duration: 160, delay: delay + COME_IN.ms, fill: 'backwards' },
        );
      }
    });
  }
}

