import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { HarbourWash } from '../base/harbourLight';
import type { GroundTile } from '../base/roomGround';
import { paintTradingMat, tradingMat, type TradingMat } from '../base/tradingMatArt';
import { matSeats, tradeRefusal, type MatSeat, type TradeMade } from '../hub/trades';
import { touchPlay } from '../input/touchPlay';
import { awayOnRaid } from '../run/raidInFlight';
import type { SaveManager } from '../save/SaveManager';
import type { StashedPokemon } from '../stash/Stash';
import { flyAcross, type Flight } from './bagFlight';
import { harbourBehind, type HarbourMap } from './harbourBehind';
import { fromMouse } from './gridArranging';
import { KitRoomStage, LOOK_MS } from './kitRoomStage';
import { pressesTheRail } from './kitRoomView';
import { MenuDrag } from './menuDrag';
import { playRefusal } from './menuMotion';
import { MenuOverlay } from './MenuOverlay';
import { isOverlayDismissKey } from './overlayKeyboard';
import { hisPicture, isReady, matFoot, smallOne, tradingMatScreen, yoursPicture } from './tradingMat';

const SEATS = '[data-seat]';
const seatOf = (id: string): string => `[data-seat="${CSS.escape(id)}"]`;

/** Off the mat and out in front, quicker than anybody can press on to the next. */
const COMES_OUT: Flight = { ms: 170, steps: 6, rise: 14 };
/**
 * How long between two presses before the second is an answer. A trade is for
 * good, and somebody hurrying him through his words is still pressing when his
 * mat comes up.
 */
const THOUGHT_MS = 550;

/** What the harbour lends the screen. */
export interface TraderHost {
  readonly saves: Pick<SaveManager, 'load' | 'makeTrade'>;
  /** The lawn he is stood on, the harbour round it, and the light there is out there. */
  readonly ground?: GroundTile;
  readonly harbour: HarbourMap;
  readonly hour: HarbourWash | null;
}

/** A trade made, for the harbour to say and to show. */
export interface TradeStruck {
  readonly lines: readonly string[];
  readonly traded: TradeMade;
}

/**
 * THE TRADER's mat on the page (`ui/tradingMat.ts` is what is drawn), up over
 * the harbour once he has said what he is after. The arrows go along his nine
 * and whoever they come to is out in front, across from yours. One press and the
 * two of them are nose to nose; the next is goodbye, and the screen is gone on
 * it: the trade itself is seen out on the lawn (`feel/tradedAcross.ts`).
 */
export function openTrader(scene: Phaser.Scene, host: TraderHost, onClose: (struck: TradeStruck | undefined) => void): MenuOverlay {
  return new TraderPage(scene, host, onClose).overlay;
}

class TraderPage {
  public readonly overlay: MenuOverlay;
  private readonly scene: Phaser.Scene;
  private readonly host: TraderHost;
  private readonly onClose: (struck: TradeStruck | undefined) => void;
  private readonly stage = new KitRoomStage();
  private readonly drag: MenuDrag;
  private seats: readonly MatSeat[] = [];
  private refusals: ReadonlyMap<string, string> = new Map();
  private owned: ReadonlySet<number> = new Set();
  private room: TradingMat | undefined;
  private roomFor = '';
  private chosen: string | undefined;
  /** Which of yours is out in front, where there is more than one of the kind. */
  private mine: string | undefined;
  /** They are nose to nose. */
  private close = false;
  /** When ENTER, SPACE or a finger was last on the trade, whether it did anything or not. */
  private pressedAt = Number.NEGATIVE_INFINITY;
  private closed = false;

  public constructor(scene: Phaser.Scene, host: TraderHost, onClose: (struck: TradeStruck | undefined) => void) {
    this.scene = scene;
    this.host = host;
    this.onClose = onClose;
    this.reload();
    this.overlay = new MenuOverlay(scene, 'trading-mat pixel-ui', (event) => this.onKey(event));
    const { overlay } = this;
    const { root } = overlay;
    root.setAttribute('aria-label', 'The Trader');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    // A mouse looks by hovering and moves by dragging, as in the other rooms: its press never takes the cursor.
    root.addEventListener('pointerdown', (event) => {
      const target = event.target as Element | null;
      if (target?.closest?.('[data-hand-card]') || (fromMouse(event) && target?.closest?.(`${SEATS}, [data-mine]`))) {
        event.preventDefault();
      }
    });
    root.addEventListener('click', (event) => this.click(event));
    overlay.stickyPreview = true;
    overlay.pointerRests = LOOK_MS;
    overlay.onPointed = (control) => {
      if (this.drag.dragging || this.close) {
        return false;
      }
      this.lookedAt(control);
      return true;
    };
    overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.drag = new MenuDrag({
      accepts: (source, target) => {
        const why = this.refusals.get(source.id);
        return target.kind !== 'trader' ? null : why === undefined ? { ok: true } : { ok: false, why };
      },
      drop: (source) => {
        if (source.id !== this.across?.id) {
          this.mine = source.id;
          this.showPair();
        }
        this.comeClose();
      },
      refuse: () => this.refuse(),
      miss: () => audioManager.play('denied'),
    });
    this.drag.attach(root);
    this.render();
    this.stage.arrive(root, this.room?.unit ?? 2, '.mat-seat, .mat-big');
    overlay.layout();
    scene.events.once('shutdown', () => this.ends());
  }

  private ends(): void {
    this.closed = true;
    this.drag.forget();
    this.stage.takePhone(false);
  }

  /** Everybody on the mat and yours for them, as the save stands. */
  private reload(): void {
    const game = this.host.saves.load();
    if (!game) {
      this.seats = [];
      return;
    }
    const [away, made] = [awayOnRaid(game), game.raidProgress.tradesMade ?? []];
    this.seats = matSeats(game.stash, away, made);
    this.owned = new Set(game.raidProgress.pokedexOwned ?? []);
    this.refusals = new Map(
      this.seats.flatMap(({ yours }) =>
        yours.flatMap(({ id }): [string, string][] => {
          const why = tradeRefusal(game.stash, id, away, made);
          return why === undefined ? [] : [[id, why]];
        }),
      ),
    );
    this.chosen ??= (this.seats.find((seat) => this.mayGo(seat) !== undefined) ?? this.seats.find(isReady) ?? this.seats[0])?.id;
  }

  private mayGo({ yours }: MatSeat): StashedPokemon | undefined {
    return yours.find(({ id }) => !this.refusals.has(id));
  }

  private get seat(): MatSeat | undefined {
    return this.seats.find(({ id }) => id === this.chosen);
  }

  /** Yours that is across from the one that is out: the one asked for, or the first there is. */
  private get across(): StashedPokemon | undefined {
    const yours = this.seat?.yours ?? [];
    return yours.find(({ id }) => id === this.mine) ?? yours[0];
  }

  // -- drawing it ----------------------------------------------------------------------------------------

  private roomAsked(): string {
    const { root } = this.overlay;
    return JSON.stringify([root.clientWidth || 1200, root.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scene.scale?.zoom || 3, touchPlay()]);
  }

  private layOut(): TradingMat {
    const asked = this.roomAsked();
    if (!this.room || asked !== this.roomFor) {
      const [width, height, ratio, world, touch] = JSON.parse(asked) as [number, number, number, number, boolean];
      this.room = tradingMat({ width, height, ratio, world, touch, seats: this.seats.length, waits: this.seats.some(({ yours }) => yours.length > 1) });
      this.roomFor = asked;
    }
    return this.room;
  }

  private render(): void {
    const { overlay } = this;
    const { root } = overlay;
    this.stage.takePhone(true);
    const room = this.layOut();
    const { ground, harbour, hour } = this.host;
    overlay.redraw(tradingMatScreen(room, this.seats, touchPlay()));
    this.stage.stand(root, room, this.roomFor, (into, over) =>
      paintTradingMat(into, room, over, { tile: ground, harbour: harbourBehind(this.scene.textures, harbour, room.behind, over.width, room.behind.tall), hour }),
    );
    root.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.shut();
    overlay.keepCursorIn?.(SEATS);
    overlay.refocus(...(this.chosen === undefined ? [] : [seatOf(this.chosen)]), SEATS, '[data-close]');
    this.drag.refresh();
    this.showPair();
  }

  private lookedAt(target: EventTarget | null): void {
    const id = target instanceof Element ? target.closest<HTMLElement>(SEATS)?.dataset.seat : undefined;
    if (id === undefined || id === this.chosen) {
      return;
    }
    this.chosen = id;
    this.mine = undefined;
    this.stepBack();
    this.showPair(true);
  }

  /** Whoever is out in front, yours across from it, and what is said of them. `comes` is seen to leave the mat. */
  private showPair(comes = false): void {
    const { root } = this.overlay;
    const { seat, room } = this;
    const [his, yours] = [root.querySelector<HTMLElement>('[data-his]'), root.querySelector<HTMLElement>('[data-yours]')];
    root.querySelectorAll('.mat-seat.is-out').forEach((each) => each.classList.remove('is-out'));
    if (!seat || !room || !his || !yours) {
      return;
    }
    const left = root.querySelector<HTMLElement>(seatOf(seat.id));
    left?.classList.add('is-out');
    his.innerHTML = hisPicture(room, seat);
    yours.innerHTML = yoursPicture(room, seat, this.across?.id);
    yours.classList.toggle('is-coming', comes && isReady(seat));
    this.drag.refresh();
    this.showFoot();
    const [{ air }, big] = [this.stage, his.firstElementChild];
    const [from, to] = [left?.getBoundingClientRect(), big?.querySelector('.px-portrait')?.getBoundingClientRect()];
    if (comes && air && big && from && to) {
      air.querySelectorAll('.kit-flying').forEach((each) => each.remove());
      big.classList.add('is-landing');
      flyAcross(air, smallOne(seat.sits), from, to, room.unit, () => big.classList.remove('is-landing'), COMES_OUT);
    }
  }

  private showFoot(): void {
    const { seat, across: mine } = this;
    const foot = this.overlay.root.querySelector<HTMLElement>('[data-hand-card]');
    if (foot) {
      foot.innerHTML = matFoot({
        seat,
        mine,
        refusal: mine && this.refusals.get(mine.id),
        close: this.close,
        isNew: seat !== undefined && seat.kind !== 'settled' && !this.owned.has(seat.sits.dexId),
        touch: touchPlay(),
      });
    }
    this.overlay.root.classList.toggle('is-close', this.close);
  }

  // -- the trade -----------------------------------------------------------------------------------------

  private refuse(): void {
    audioManager.play('denied');
    playRefusal(this.overlay.root.querySelector<HTMLElement>('.mat-yours:not(.is-waiting) > .px-portrait'));
  }

  /** A step nearer, both of them, and the next press is for good. */
  private comeClose(): void {
    const { across: mine } = this;
    if (!mine || this.refusals.has(mine.id)) {
      this.refuse();
      return;
    }
    if (!this.close) {
      this.close = true;
      this.pressedAt = this.scene.time.now;
      audioManager.play('select');
      this.showFoot();
    }
  }

  private stepBack(): boolean {
    if (!this.close) {
      return false;
    }
    this.close = false;
    this.showFoot();
    return true;
  }

  private act(): void {
    const since = this.scene.time.now - this.pressedAt;
    this.pressedAt = this.scene.time.now;
    const { across: mine } = this;
    if (!this.close) {
      this.comeClose();
      return;
    }
    // A second press on the heels of the first is the same press, pressed twice.
    if (!mine || since < THOUGHT_MS) {
      return;
    }
    const struck = this.host.saves.makeTrade(mine.id);
    if (!struck) {
      // The save has moved on in the other window: everybody as they are now.
      this.close = false;
      this.mine = undefined;
      this.reload();
      this.roomFor = '';
      this.render();
      this.refuse();
      return;
    }
    this.ends();
    this.overlay.destroy();
    this.onClose(struck);
  }

  /** The next of yours of the kind, where there is more than one. */
  private another(id?: string): void {
    const yours = this.seat?.yours ?? [];
    if (yours.length < 2 || this.close) {
      return;
    }
    const at = yours.findIndex((each) => each.id === this.across?.id);
    this.mine = id ?? yours[(at + 1) % yours.length].id;
    audioManager.play('select');
    this.showPair();
  }

  private click(event: MouseEvent): void {
    const at = event.target instanceof Element ? event.target : undefined;
    const deed = at?.closest<HTMLElement>('[data-hand]')?.dataset.hand;
    const seat = at?.closest<HTMLElement>(SEATS);
    const mine = at?.closest<HTMLElement>('[data-mine]');
    if (deed === 'act') {
      this.act();
    } else if (deed === 'keep') {
      audioManager.play('select');
      this.stepBack();
    } else if (seat) {
      audioManager.play('select');
      seat.focus();
    } else if (mine?.classList.contains('is-waiting')) {
      this.another(mine.dataset.mine);
    }
  }

  private onKey(event: KeyboardEvent): void {
    const { key } = event;
    if (isOverlayDismissKey(event)) {
      event.preventDefault();
      if (this.stepBack()) {
        audioManager.play('select');
      } else {
        this.shut();
      }
      return;
    }
    if (pressesTheRail(key)) {
      return;
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (this.seat && isReady(this.seat)) {
        this.act();
      } else {
        this.refuse();
      }
      return;
    }
    const before = typeof document === 'undefined' ? null : document.activeElement;
    if (this.overlay.moveCursor(key)) {
      event.preventDefault();
      // Down off the mat is to yours: there is nowhere under it for the cursor to be.
      if (key === 'ArrowDown' && document.activeElement === before) {
        this.another();
      }
    }
  }

  private shut(): void {
    if (this.closed) {
      return;
    }
    this.ends();
    audioManager.play('menuClose');
    this.overlay.destroy();
    this.onClose(undefined);
  }
}
