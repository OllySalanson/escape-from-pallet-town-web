import { audioManager } from '../audio/AudioManager';
import { paintTippedBag, paintTippedOut, TIPPED, tippedOut, type TippedOut } from '../base/tippedOutArt';
import { touchPlay } from '../input/touchPlay';
import type { TippedOutShown } from '../run/tippedOut';
import { KitRoomStage, LOOK_MS } from './kitRoomStage';
import type { MenuOverlay } from './MenuOverlay';
import { standAt } from './teamView';
import { isWritten, tippedOutScreen, tippedSaid } from './tippedOutView';

const POINTED = '[data-tipped]';
const WAY_ON = '[data-continue]';

export interface TippedOutOptions {
  /** How big the game draws one of its pixels. */
  readonly zoom: () => number;
  /** Where the way on goes, as its button says it. */
  readonly goesTo: string;
  readonly leave: () => void;
}

/**
 * FULL REPORT after a raid that got out (`scenes/ExtractionScene.ts`): the bag
 * tipped out on the floor of THE RAID ARENA (Olly, 22 Dec 2026). It is shown on
 * the result's own overlay, and the one thing it does is go on: ENTER, ESC and
 * the big button all do that whatever is pointed at. The arrows, a mouse at
 * rest and a finger point at a thing or at somebody, and the foot says what
 * they are.
 */
export class TippedOutRoom {
  private readonly stage = new KitRoomStage();
  private room: TippedOut | undefined;
  private roomFor = '';
  private pointed: string | undefined;
  private readonly overlay: MenuOverlay;
  private readonly shown: TippedOutShown;
  private readonly options: TippedOutOptions;

  public constructor(overlay: MenuOverlay, shown: TippedOutShown, options: TippedOutOptions) {
    this.overlay = overlay;
    this.shown = shown;
    this.options = options;
  }

  /** The bag comes down, and everything tumbles out of it. */
  public open(): void {
    const { overlay } = this;
    overlay.root.setAttribute('aria-label', 'Full report');
    overlay.root.addEventListener('focusin', (event) => this.pointAt(event.target));
    overlay.stickyPreview = true;
    overlay.pointerRests = LOOK_MS;
    overlay.onPointed = (control) => {
      this.pointAt(control);
      return true;
    };
    // A window drawn wider, or a phone turned over, lays it all out again.
    overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.render();
    overlay.focus(WAY_ON);
    this.stage.tipOut(overlay.root, this.room?.unit ?? 2, this.mouth(), (what) => audioManager.play(what === 'bag' ? 'menuOpen' : 'haulDrop'));
  }

  /** A phone has its pad again. */
  public close(): void {
    this.stage.takePhone(false);
  }

  /** Where in the room everything comes out of. */
  private mouth(): { readonly x: number; readonly y: number } {
    const bag = this.room?.bag;
    return bag ? { x: bag.x + bag.width / 2, y: bag.y + bag.height + TIPPED.flap / 2 } : { x: 0, y: 0 };
  }

  private roomAsked(): string {
    const { root } = this.overlay;
    const { things, team, caught } = this.shown;
    return JSON.stringify([root.clientWidth || 1200, root.clientHeight || 720, globalThis.devicePixelRatio || 1, this.options.zoom(), touchPlay(), things.map(isWritten), team.length, caught.length]);
  }

  private render(): void {
    const { overlay, shown } = this;
    this.stage.takePhone(true);
    const asked = this.roomAsked();
    const [width, height, ratio, world, touch, things, team, caught] = JSON.parse(asked) as [number, number, number, number, boolean, boolean[], number, number];
    const room = tippedOut({ width, height, ratio, world, touch, things, team, caught });
    this.room = room;
    this.roomFor = asked;
    overlay.redraw(tippedOutScreen({ room, shown, touch, goesTo: this.options.goesTo }));
    this.stage.stand(
      overlay.root,
      room,
      asked,
      (into) => paintTippedOut(into, room),
      (into) => paintTippedBag(into, room, shown.pack),
    );
    const way = overlay.root.querySelector<HTMLButtonElement>(WAY_ON);
    if (way) {
      way.onclick = () => this.options.leave();
    }
    overlay.root.querySelectorAll<HTMLElement>(POINTED).forEach((button) => {
      button.onclick = () => {
        audioManager.play('select');
        button.focus();
        this.pointAt(button);
      };
    });
    this.say();
  }

  private pointAt(target: EventTarget | null): void {
    const pointed = target instanceof Element ? target.closest<HTMLElement>(POINTED)?.dataset.tipped : undefined;
    if (target !== null && pointed !== this.pointed) {
      this.pointed = pointed;
      this.say();
    }
  }

  /** The foot, and the gold corners round what it is about. */
  private say(): void {
    const { root } = this.overlay;
    const { pointed, room, shown } = this;
    const words = root.querySelector<HTMLElement>('[data-said]');
    if (words) {
      words.innerHTML = tippedSaid(shown, pointed);
    }
    root.querySelectorAll('.is-looked-at').forEach((each) => each.classList.remove('is-looked-at'));
    if (pointed) {
      root.querySelector(`[data-tipped="${pointed}"]`)?.classList.add('is-looked-at');
    }
    const mark = root.querySelector<HTMLElement>('[data-mark]');
    const [kind, at] = pointed?.split(':') ?? [];
    const stand = kind === 'team' ? room?.team[Number(at)] : kind === 'caught' ? room?.caught[Number(at)] : undefined;
    if (mark && room) {
      mark.hidden = !stand;
      mark.style.cssText = stand ? standAt(stand, room.pitch - 4 - (room.pitch % 2)) : '';
    }
  }
}
