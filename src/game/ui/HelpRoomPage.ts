import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { FLOOR_KEYS, helpRoom, KEY_FACE, KEY_FRONT, onKey, paintHelpRoom, paintKey, paintSign, SIGN, type FloorKey, type HelpRoom, type KeySign } from '../base/helpRoomArt';
import { floorboards, putInto, type GroundTile } from '../base/roomGround';
import type { Feet } from '../base/roomMeasures';
import type { Direction } from '../movement/gridMovement';
import { helpFoot, helpRoomMarkup, keySelector, noteOf, spells, thingSelector, type KeyDoes } from './helpRoom';
import { KitRoomStage } from './kitRoomStage';
import { MenuOverlay } from './MenuOverlay';
import { screensMove } from './menuMotion';
import { prefersReducedMotion } from './reducedMotion';
import { peopleOf, turnFigure, type RoomPeople, type RoomPlace } from './roomFigures';

/** Which way each of the walking keys goes. */
const WAYS: Readonly<Record<string, Direction>> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
/** How far you go at a press, in game pixels, and in how many steps of how long. */
const STRIDE = 16;
const STRIDE_STEPS = 4;
const STEP_MS = 35;
/** Your partner's leap from one key to the next. */
const LEAP_STEPS = 6;
const LEAP_MS = 200;
/** What sits on a key goes up as it is hit and is caught on somebody's head; and is put back when they have gone. How far over where it sits. */
const KNOCKED: readonly number[] = [0, 12, 22, 29, 33, 34, 33, 29, 23, 17, 20, 19];
const PUT_BACK: readonly number[] = [19, 16, 9, 0, 3, 0];
const KNOCK_MS = 35;
/** Over somebody's head, off where it sits. */
const HELD = 19;
/** Somebody who has heard their name. */
const GLAD: readonly number[] = [0, 5, 8, 5, 0, 5, 8, 5, 0, 3, 0];

/**
 * HELP on the page (`ui/helpRoom.ts` is what is drawn): press any key and your
 * partner jumps on that one of the floor's, what it opens is caught on their
 * head, and the foot says the word for it. The keys that walk walk you along
 * the front. Nothing is chosen here, so there is no cursor: ESC and the X are
 * the only keys that do what they do.
 */
export class HelpRoomPage {
  private readonly overlay: MenuOverlay;
  private readonly scene: Phaser.Scene;
  private readonly keys: ReadonlyMap<string, KeyDoes>;
  private readonly close: () => void;
  private readonly ground: GroundTile;
  private readonly place: RoomPlace;
  private readonly people: RoomPeople;
  private readonly stage = new KitRoomStage();
  private room: HelpRoom | undefined;
  private roomFor = '';
  /** The key your partner is on, the one a mouse is over, and where the two of you are. */
  private on: string | undefined;
  private over: string | undefined;
  private you: Feet = { x: 0, y: 0 };
  private partner: Feet = { x: 0, y: 0 };
  private walked = 0;
  private facing: Direction = 'up';
  private typed = '';

  public constructor(scene: Phaser.Scene, place: RoomPlace, keys: ReadonlyMap<string, KeyDoes>, close: () => void) {
    this.scene = scene;
    this.place = place;
    this.keys = keys;
    this.close = close;
    this.ground = place.ground ?? floorboards();
    this.people = peopleOf(scene.textures, place);
    this.overlay = new MenuOverlay(scene, 'controls-menu help-room pixel-ui', (event) => this.key(event));
    const { overlay } = this;
    const { root } = overlay;
    root.setAttribute('aria-label', 'Help');
    root.classList.toggle('is-crowded', place.crowded === true);
    root.addEventListener('click', (event) => this.click(event));
    overlay.onPointed = (control) => {
      this.pointedAt(control?.dataset.floor);
      return true;
    };
    overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.render();
    this.stage.arrive(root, this.room?.unit ?? 2, '.help-thing');
    // With no cursor to wait for, it is measured now.
    overlay.layout();
  }

  public destroy(): void {
    this.overlay.destroy();
  }

  private roomAsked(): string {
    const { root } = this.overlay;
    return JSON.stringify([root.clientWidth || 1200, root.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scene.scale?.zoom || 3]);
  }

  private render(): void {
    const { overlay, people } = this;
    const asked = this.roomAsked();
    const [width, height, ratio, world] = JSON.parse(asked) as [number, number, number, number];
    const room = helpRoom({ width, height, ratio, world });
    this.room = room;
    this.roomFor = asked;
    overlay.redraw(helpRoomMarkup(room, this.keys, people));
    this.stage.stand(overlay.root, room, asked, (into, over) => paintHelpRoom(into, { ...room, ...over }, this.ground));
    overlay.root.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.close();
    overlay.root.querySelectorAll<HTMLCanvasElement>('[data-sign]').forEach((canvas) => {
      const context = canvas.getContext('2d');
      const image = context?.createImageData(SIGN, SIGN);
      if (context && image) {
        paintSign(putInto(image.data, { width: SIGN, height: SIGN }), canvas.dataset.sign as KeySign);
        context.putImageData(image, 0, 0);
      }
    });
    this.you = people.partner ? room.you : { ...room.you, x: room.width / 2 };
    const under = this.floorKey(this.on);
    this.partner = under ? onKey(room, under) : room.partner;
    this.stood();
    this.dress();
  }

  private floorKey(code: string | undefined): FloorKey | undefined {
    return FLOOR_KEYS.find((key) => key.code === code);
  }

  /** Every key as it is now, and the word for the one that is pressed or pointed at. */
  private dress(): void {
    const { root } = this.overlay;
    const about = this.over ?? this.on;
    const beside = about === undefined ? undefined : this.keys.get(about)?.with;
    for (const { code, wide } of FLOOR_KEYS) {
      const button = root.querySelector<HTMLElement>(keySelector(code));
      const down = code === this.on;
      button?.classList.toggle('is-down', down);
      const canvas = button?.querySelector('canvas');
      const context = canvas?.getContext('2d');
      const image = context?.createImageData(wide, KEY_FACE + KEY_FRONT);
      if (context && image) {
        paintKey(image.data, wide, { live: this.keys.has(code), down, looked: code === about || code === beside, points: code.startsWith('Arrow') ? WAYS[code] : undefined });
        context.putImageData(image, 0, 0);
      }
      const thing = root.querySelector<HTMLElement>(thingSelector(code));
      thing?.classList.toggle('is-held', down && this.people.partner !== undefined);
    }
    const foot = root.querySelector('[data-hand-card]');
    if (foot) {
      foot.innerHTML = helpFoot(about, about === undefined ? undefined : this.keys.get(about));
    }
  }

  /** The two of you where you are. */
  private stood(): void {
    const { root } = this.overlay;
    const at = (whose: 'you' | 'partner', { x, y }: Feet): void =>
      root.querySelectorAll<HTMLElement>(`.kit-${whose}, [data-shade="${whose}"]`).forEach(({ style }) => {
        style.setProperty('--x', String(x));
        style.setProperty('--y', String(y));
        style.setProperty('--z', String(Math.round(y)));
      });
    at('you', { ...this.you, x: this.you.x + this.walked });
    at('partner', this.partner);
    turnFigure(root, 'kit-you', this.people.you, this.facing);
    turnFigure(root, 'kit-partner', this.people.partner, this.on === undefined ? 'up' : 'down');
  }

  private pointedAt(code: string | undefined): void {
    const over = code !== undefined && this.keys.has(code) ? code : undefined;
    if (over !== this.over) {
      this.over = over;
      this.dress();
    }
  }

  private click(event: MouseEvent): void {
    const code = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-floor]')?.dataset.floor : undefined;
    if (code !== undefined) {
      this.press(code);
    }
  }

  private key(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey) {
      return;
    }
    // The other ALT and the other SHIFT are the one key to a hand.
    const code = (event.code || (event.key.length === 1 ? `Key${event.key.toUpperCase()}` : event.key)).replace(/^(Alt|Shift)Right$/, '$1Left').replace(/^NumpadEnter$/, 'Enter');
    if (!this.floorKey(code)) {
      return;
    }
    event.preventDefault();
    if (event.repeat) {
      // Held, a walking key goes on walking you, and nobody jumps again.
      this.walk(code);
    } else {
      this.press(code);
    }
  }

  /** One of the keys on the floor is pressed, by its own key or by a mouse. */
  private press(code: string): void {
    const { room } = this;
    const key = this.floorKey(code);
    if (!room || !key) {
      return;
    }
    if (code === 'Escape') {
      this.close();
      return;
    }
    audioManager.play('floorKey', { pitch: noteOf(code) });
    const [was, from] = [this.on, this.partner];
    this.on = code;
    this.over = undefined;
    this.partner = onKey(room, key);
    this.stood();
    this.dress();
    this.walk(code);
    if (this.moves() && this.people.partner) {
      this.leaps(from, this.partner);
      if (was !== undefined && was !== code) {
        this.moveThing(was, PUT_BACK, 0);
      }
      this.moveThing(code, KNOCKED, HELD);
    }
    this.hearsItsName(code);
  }

  /** A key that walks walks you: along the front of the keys, or on the spot. */
  private walk(code: string): void {
    const way = WAYS[code];
    const { room } = this;
    if (!way || !room || !this.people.you) {
      return;
    }
    const was = this.walked;
    const along = way === 'left' ? -STRIDE : way === 'right' ? STRIDE : 0;
    this.walked = Math.max(room.walk[0], Math.min(room.walk[1], this.you.x + was + along)) - this.you.x;
    this.facing = way;
    this.stood();
    const figure = this.overlay.root.querySelector<HTMLElement>('.kit-you');
    if (!figure || !this.moves()) {
      return;
    }
    const back = was - this.walked;
    figure.animate(
      Array.from({ length: STRIDE_STEPS + 1 }, (_step, at) => ({ translate: `${Math.round(back * (1 - at / STRIDE_STEPS)) * room.unit}px 0`, easing: 'steps(1, end)' })),
      { duration: STEP_MS * STRIDE_STEPS },
    );
    turnFigure(this.overlay.root, 'kit-you', this.people.you, way, 1);
    setTimeout(() => turnFigure(this.overlay.root, 'kit-you', this.people.you, this.facing), STEP_MS * STRIDE_STEPS);
  }

  /** From one key to another through the air, in whole pixels; on to the one they are on already, straight up and down. */
  private leaps(from: Feet, to: Feet): void {
    const unit = this.room?.unit ?? 2;
    const [across, down] = [from.x - to.x, from.y - to.y];
    const high = 12 + Math.hypot(across, down) * 0.08;
    this.overlay.root.querySelector<HTMLElement>('.kit-partner')?.animate(
      Array.from({ length: LEAP_STEPS + 1 }, (_step, at) => {
        const along = at / LEAP_STEPS;
        return { translate: `${Math.round(across * (1 - along)) * unit}px ${Math.round(down * (1 - along) - Math.sin(Math.PI * along) * high) * unit}px`, zIndex: 900, easing: 'steps(1, end)' };
      }),
      { duration: LEAP_MS },
    );
  }

  /** What sits on a key goes through these heights, and ends at `rests`, where it is drawn. */
  private moveThing(code: string, heights: readonly number[], rests: number): void {
    const unit = this.room?.unit ?? 2;
    this.overlay.root
      .querySelector<HTMLElement>(thingSelector(code))
      ?.animate(heights.map((up) => ({ translate: `0 ${(rests - up) * unit}px`, easing: 'steps(1, end)' })), { duration: heights.length * KNOCK_MS });
  }

  /** Nobody says so, but somebody whose name is spelt out on the keys answers to it. */
  private hearsItsName(code: string): void {
    this.typed = code.startsWith('Key') ? `${this.typed}${code.slice(3)}`.slice(-16) : '';
    const { partnerIs } = this.place;
    if (!partnerIs || !spells(this.typed, partnerIs.name)) {
      return;
    }
    this.typed = '';
    audioManager.play('cry', { species: partnerIs.dexId });
    if (this.moves()) {
      const unit = this.room?.unit ?? 2;
      this.overlay.root
        .querySelector<HTMLElement>('.kit-partner')
        ?.animate(GLAD.map((up) => ({ translate: `0 ${-up * unit}px`, easing: 'steps(1, end)' })), { duration: GLAD.length * 45, delay: LEAP_MS });
    }
  }

  private moves(): boolean {
    return screensMove() && !prefersReducedMotion();
  }
}
