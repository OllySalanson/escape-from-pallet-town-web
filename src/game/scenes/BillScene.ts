import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { billCounter, paintBillCounter, type BillCounter } from '../base/billCounterArt';
import { billShown, goodPress, type BillShown, type GoodShown } from '../base/billShown';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import type { BillGood } from '../hub/billTalk';
import type { TraderCounter } from '../hub/trader';
import { touchPlay } from '../input/touchPlay';
import { getIdleFrame } from '../playerFrames';
import { behindHisCounter } from '../ui/billAtWork';
import { billCounterScreen, billFoot, heldGood, letGoSteps, partsForIt } from '../ui/billCounterScreen';
import { flyAcross } from '../ui/bagFlight';
import { iconMarkup } from '../ui/icons';
import { KitRoomStage, LOOK_MS } from '../ui/kitRoomStage';
import { boxAt, pressesTheRail } from '../ui/kitRoomView';
import { playRefusal, screensMove } from '../ui/menuMotion';
import { MenuOverlay } from '../ui/MenuOverlay';
import { nearPicture } from '../ui/nearPicture';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { rollMoneyBox } from '../ui/pixelUi';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { RELEASE_ARMING_MS } from '../ui/spatialFocus';
import { CHARACTER_DESIGN_SHEET_COLUMNS, characterDesignTextureKey } from '../world/characterDesigns';

export interface BillSceneData {
  /** Only resume the harbour when this screen paused it. */
  readonly pausedBase: boolean;
  /** His counter by the save as it is now: another window of the game may have spent the money since. */
  readonly counter: () => TraderCounter;
  /** The pack the player wears, which stands open on his counter. */
  readonly pack?: string;
  /** Strikes the deal on the save, all of it or none; `inBag` is how many are in the bag now, or null where it had no room for them. */
  readonly deal: (good: BillGood, gives: GoodShown['gives']) => { readonly ok: boolean; readonly message: string; readonly inBag?: number | null };
}

const GOODS = '[data-good]';
const goodOf = (id: string): string => `[data-good="${CSS.escape(id)}"]`;
const BAG_FULL = 'No room in your bag. It is in THE CHEST.';

/**
 * BILL'S shop, over his counter (Olly, 22 Dec 2026: "at his counter, the goods
 * stood on it, BILL lifts up the one you point at, it drops into your green
 * bag"). `base/billShown.ts` is what is out and what is asked for it,
 * `base/billCounterArt.ts` the counter and `ui/billCounterScreen.ts` what
 * stands on it.
 *
 * Nothing is spent on one press. BUY and TRADE only have him hold the thing out
 * over the bag; PAY and HAND OVER are the second, which is not listened to
 * until the first has been let go of (`RELEASE_ARMING_MS`). He holds out
 * another at once, so three are bought by pressing four times.
 */
export class BillScene extends Phaser.Scene implements ProvidesFeedbackContext {
  private overlay: MenuOverlay | undefined;
  private asked!: BillSceneData;
  private pausedBase = false;
  private stage = new KitRoomStage();
  private room: BillCounter | undefined;
  private roomFor = '';
  private shown!: BillShown;
  /** The one he has in his hands. */
  private chosen = '';
  /** He is holding it out over the bag, and since when: what comes next pays for it. */
  private heldOutAt: number | undefined;
  /** What has just come of a deal, until the cursor goes on. */
  private said: string | undefined;
  /** It is that they have it, and not that they cannot. */
  private pleased = false;
  /** Counts what goes up into his hands, so only the last of them arrives there. */
  private lifts = 0;

  public constructor() {
    super('bill');
  }

  public init(data: BillSceneData): void {
    this.overlay = undefined;
    this.asked = data;
    this.pausedBase = data.pausedBase;
    this.stage = new KitRoomStage();
    this.room = undefined;
    this.roomFor = '';
    this.heldOutAt = undefined;
    this.said = undefined;
    this.lifts = 0;
    this.shown = billShown(data.counter());
    this.chosen = (this.shown.goods.find(({ share }) => share >= 1) ?? this.shown.goods[0])?.id ?? '';
    const covered = (): void => this.stage.takePhone(false);
    const uncovered = (): void => this.stage.takePhone(true);
    this.events.on(Phaser.Scenes.Events.PAUSE, covered);
    this.events.on(Phaser.Scenes.Events.RESUME, uncovered);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, covered);
      this.events.off(Phaser.Scenes.Events.RESUME, uncovered);
      this.overlay?.destroy();
      this.overlay = undefined;
      this.stage.takePhone(false);
    });
    recordAction('Opened BILL’S SHOP');
  }

  public create(): void {
    this.overlay = new MenuOverlay(this, 'bill-menu pixel-ui wood-floor', (event) => this.onKey(event));
    const { root } = this.overlay;
    root.setAttribute('aria-label', 'Bill’s Shop');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    this.overlay.stickyPreview = true;
    this.overlay.pointerRests = LOOK_MS;
    this.overlay.onPointed = (control) => {
      this.lookedAt(control);
      return true;
    };
    // A window drawn wider, or a phone turned over, lays the room out again.
    this.overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.render();
    this.stage.arrive(root, this.room?.unit ?? 2, '.bill-thing');
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    return [
      { label: 'Screen', value: 'Bill’s Shop' },
      { label: 'Looking at', value: this.good?.name ?? 'nothing' },
    ];
  }

  /** For a playtest driver: what he has out, the one in his hands and whether it is over the bag. */
  public describeForTest(): unknown {
    return { chosen: this.chosen, heldOut: this.heldOut, money: this.shown.money, goods: this.shown.goods.map(({ id, price, share }) => ({ id, price, share })) };
  }

  private get good(): GoodShown | undefined {
    return this.shown.goods.find(({ id }) => id === this.chosen);
  }

  private get heldOut(): boolean {
    return this.heldOutAt !== undefined;
  }

  // -- drawing it ----------------------------------------------------------------------------------------

  private roomAsked(): string {
    const root = this.overlay?.root;
    return JSON.stringify([root?.clientWidth || 1200, root?.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scale?.zoom || 3, touchPlay(), this.shown.goods.length]);
  }

  private layOutRoom(): BillCounter {
    const asked = this.roomAsked();
    if (!this.room || asked !== this.roomFor) {
      const [width, height, ratio, world, touch, goods] = JSON.parse(asked) as [number, number, number, number, boolean, number];
      this.room = billCounter({ width, height, ratio, world, touch, goods });
      this.roomFor = asked;
    }
    return this.room;
  }

  private render(): void {
    const { overlay, shown } = this;
    if (!overlay) {
      return;
    }
    const { root } = overlay;
    this.stage.takePhone(true);
    const room = this.layOutRoom();
    const bill = nearPicture(this, characterDesignTextureKey('bill'), getIdleFrame('down', CHARACTER_DESIGN_SHEET_COLUMNS), { called: 'counter', by: behindHisCounter });
    overlay.redraw(billCounterScreen({ room, shown, touch: touchPlay(), bill }));
    this.stage.stand(root, room, this.roomFor, (into) => paintBillCounter(into, room, this.asked.pack));
    overlay.keepCursorIn?.(GOODS);
    this.on('[data-close]', () => this.close());
    this.on(GOODS, (button) => this.pressed(button));
    this.on('[data-near]', () => this.act());
    root.querySelector<HTMLElement>('[data-hand-card]')?.addEventListener('click', (event) => {
      const deed = (event.target as Element | null)?.closest<HTMLElement>('[data-hand]')?.dataset.hand;
      if (deed === 'back') {
        this.takeBack();
      } else if (deed) {
        this.act();
      }
    });
    overlay.refocus(goodOf(this.chosen), GOODS, '[data-close]');
    this.showChosen();
    this.inHisHands();
  }

  private on(selector: string, act: (button: HTMLElement) => void): void {
    this.overlay?.root.querySelectorAll<HTMLElement>(selector).forEach((button) => {
      button.onclick = (event) => {
        event.stopPropagation();
        act(button);
      };
    });
  }

  /** The cursor, a finger or a mouse at rest is on one of them: it is the one he lifts. */
  private lookedAt(target: EventTarget | null): void {
    const id = target instanceof Element ? target.closest<HTMLElement>(GOODS)?.dataset.good : undefined;
    if (id !== undefined && id !== this.chosen) {
      this.chosen = id;
      this.heldOutAt = undefined;
      this.said = undefined;
      this.showChosen();
      this.lift();
    }
  }

  /** Everything about the one in his hands but the thing itself: how he stands, its place bare on the counter, what he wants for it and what it does. */
  private showChosen(): void {
    const { room, good } = this;
    const root = this.overlay?.root;
    const foot = root?.querySelector<HTMLElement>('[data-hand-card]');
    const parts = root?.querySelector<HTMLElement>('[data-parts]');
    if (!root || !room || !foot || !parts) {
      return;
    }
    root.querySelector('.kit-room')?.classList.toggle('is-held-out', this.heldOut);
    root.querySelectorAll('.is-lifted').forEach((each) => each.classList.remove('is-lifted'));
    const mark = root.querySelector<HTMLElement>('[data-mark]');
    if (mark) {
      mark.hidden = !good;
    }
    if (!good) {
      foot.innerHTML = '';
      parts.innerHTML = '';
      return;
    }
    root.querySelector(goodOf(good.id))?.classList.add('is-lifted');
    const place = room.places[this.shown.goods.indexOf(good)];
    if (mark && place) {
      mark.style.cssText = boxAt(place);
    }
    parts.innerHTML = partsForIt(good);
    foot.innerHTML = billFoot(good, { heldOut: this.heldOut, said: this.said, pleased: this.pleased, touch: touchPlay() });
  }

  /** The thing in his hands, there already. */
  private inHisHands(): void {
    const near = this.overlay?.root.querySelector<HTMLElement>('[data-near]');
    if (near) {
      near.innerHTML = this.good ? heldGood(this.good) : '';
    }
  }

  /** It goes up off the counter into his hands. */
  private lift(): void {
    const root = this.overlay?.root;
    const { good, room } = this;
    const near = root?.querySelector<HTMLElement>('[data-near]');
    const { air } = this.stage;
    this.lifts += 1;
    const lifting = this.lifts;
    if (!root || !near || !good || !room || !air) {
      this.inHisHands();
      return;
    }
    // Where it will be, worked out with it there and out of sight.
    this.inHisHands();
    const held = near.querySelector<HTMLElement>('.bill-held');
    const from = root.querySelector<HTMLElement>(`${goodOf(good.id)} .bill-thing`)?.getBoundingClientRect?.();
    const to = held?.getBoundingClientRect?.();
    if (!held || !from || !to) {
      return;
    }
    held.classList.add('is-on-its-way');
    flyAcross(air, iconMarkup(good.icon, ''), from, to, room.unit, () => {
      if (lifting === this.lifts) {
        held.classList.remove('is-on-its-way');
      }
    });
  }

  // -- what a press does ----------------------------------------------------------------------------------

  /** BUY holds it out, PAY lets go of it. Short of what he wants, that shakes, and so does he. */
  private act(): void {
    // Another window of the game may have been here since: what it left is shown before anything is pressed for.
    const before = this.shown;
    this.shown = billShown(this.asked.counter());
    if (this.redrawIfChanged(before)) {
      return;
    }
    this.countTheMoney(before.money);
    const { good } = this;
    if (!good) {
      return;
    }
    const { does } = goodPress(good, this.heldOut);
    if (does === 'hold-out') {
      audioManager.play('confirm');
      this.heldOutAt = this.time.now;
      this.said = undefined;
      this.showChosen();
      return;
    }
    if (does === 'pay') {
      // A second tap of the press that asked is no answer to it.
      if (this.time.now - (this.heldOutAt ?? 0) >= RELEASE_ARMING_MS) {
        this.pay(good);
      }
      return;
    }
    this.sayNo();
  }

  private sayNo(message?: string): void {
    audioManager.play('denied');
    this.heldOutAt = undefined;
    this.said = message;
    this.pleased = false;
    this.showChosen();
    const root = this.overlay?.root;
    [...(root?.querySelectorAll<HTMLElement>('.works-floor .part-tag.is-short, .is-lifted .price-tag.is-off') ?? []), root?.querySelector<HTMLElement>('.bill-him')].forEach((each) => playRefusal(each));
  }

  private pay(good: GoodShown): void {
    const before = this.shown;
    const struck = this.asked.deal(good.good, good.gives);
    this.shown = billShown(this.asked.counter());
    if (!struck.ok) {
      this.sayNo(struck.message);
      this.redrawIfChanged(before);
      return;
    }
    recordAction(`Had ${good.name} from BILL`);
    audioManager.play('coinPlink');
    this.countTheMoney(before.money);
    this.said = struck.inBag === null ? BAG_FULL : struck.inBag === undefined ? undefined : `${struck.inBag} in your bag.`;
    this.pleased = true;
    // He goes for another while there is one, and what it costs.
    const again = this.good !== undefined && this.good.share >= 1;
    this.heldOutAt = again ? this.time.now : undefined;
    this.letGo(() => {
      audioManager.play('haulDrop');
      if (this.redrawIfChanged(before)) {
        return;
      }
      this.showChosen();
      this.lift();
    });
  }

  /** The money in the corner goes from what it was to what there is. */
  private countTheMoney(from: number): void {
    if (from !== this.shown.money) {
      rollMoneyBox(this.overlay?.root, from, this.shown.money, (delay, run) => this.time.delayedCall(delay, run));
    }
  }

  /** Another set of things on his counter: it is laid out again, with whatever is where the last one was in his hands. */
  private redrawIfChanged(before: BillShown): boolean {
    const ids = ({ goods }: BillShown): string => goods.map(({ id }) => id).join(' ');
    if (ids(before) === ids(this.shown)) {
      // What each costs is dull now or not as the money goes.
      this.shown.goods.forEach(({ id, price, share }) =>
        this.overlay?.root.querySelector(`${goodOf(id)} .price-tag`)?.classList.toggle('is-off', price !== undefined && share < 1),
      );
      return false;
    }
    if (!this.good) {
      const was = before.goods.findIndex(({ id }) => id === this.chosen);
      this.chosen = this.shown.goods[Math.min(was, this.shown.goods.length - 1)]?.id ?? '';
      this.heldOutAt = undefined;
      this.said = undefined;
    }
    this.render();
    return true;
  }

  /** It falls out of his hands and down behind the lip of the bag. */
  private letGo(landed: () => void): void {
    const { room } = this;
    const held = this.overlay?.root.querySelector<HTMLElement>('.bill-held');
    if (!held || !room || typeof held.animate !== 'function' || !screensMove() || prefersReducedMotion()) {
      landed();
      return;
    }
    const { frames, ms } = letGoSteps(room);
    const falling = this.lifts;
    held.animate(frames, { duration: ms, fill: 'forwards' });
    this.time.delayedCall(ms, () => {
      // The cursor has gone on to another since, and that is in his hands.
      if (falling === this.lifts) {
        landed();
      } else {
        audioManager.play('haulDrop');
      }
    });
  }

  /** Back up over his head: nothing is paid. */
  private takeBack(): void {
    audioManager.play('cancel');
    this.heldOutAt = undefined;
    this.said = undefined;
    this.showChosen();
  }

  /** A finger's tap on one of them, or a click: it chooses it, and the foot has the button for it. */
  private pressed(button: HTMLElement): void {
    audioManager.play('select');
    button.focus();
    this.lookedAt(button);
  }

  private onKey(event: KeyboardEvent): void {
    if (isOverlayDismissKey(event)) {
      event.preventDefault();
      if (this.heldOut) {
        this.takeBack();
      } else {
        this.close();
      }
    } else if (pressesTheRail(event.key)) {
      return;
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) {
        this.act();
      }
    } else if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  private close(): void {
    audioManager.play('menuClose');
    const resumeBase = this.pausedBase && this.scene.isPaused('base');
    this.pausedBase = false;
    this.scene.stop();
    if (resumeBase) {
      this.scene.resume('base');
    }
  }
}
