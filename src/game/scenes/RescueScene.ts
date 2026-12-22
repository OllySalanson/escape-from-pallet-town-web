import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { FLAME_FRAME_COUNT, FLAME_TEXTURE } from '../base/arenaView';
import type { WindowLight } from '../base/homeClock';
import { paintRescueRoom, rescueRoom, type RescueRoom } from '../base/rescueRoomArt';
import { hopsUp, opensOn, rescueShown, THE_BAG, type RescueFriend, type RescueShown } from '../base/rescueShown';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import { fitsOnTheCap } from '../hub/capRider';
import type { DeploymentFlow } from '../hub/deploymentFlow';
import { touchPlay } from '../input/touchPlay';
import { getIdleFrame } from '../playerFrames';
import { flyAcross } from '../ui/bagFlight';
import { fromMouse } from '../ui/gridArranging';
import { iconTextureKey, itemIconName } from '../ui/icons';
import { KitRoomStage, LOOK_MS } from '../ui/kitRoomStage';
import { pressesTheRail } from '../ui/kitRoomView';
import { MenuDrag, type DragRef, type DropAnswer } from '../ui/menuDrag';
import { playRefusal, screensMove } from '../ui/menuMotion';
import { MenuOverlay } from '../ui/MenuOverlay';
import { nearPicture, textureUrl } from '../ui/nearPicture';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { paleOnTheCap, paleRider, rescueFoot, rescuePortrait, rescueScreen } from '../ui/rescueScreen';

export interface RescueSceneData {
  /** Only resume the harbour when this screen paused it. */
  readonly pausedBase: boolean;
  /** The hall's own choices: who is going, and what is kept. */
  readonly flow: DeploymentFlow;
  /** The player as they look with nothing on their back, and the row of their frame their head starts at. */
  readonly you: { readonly texture: string; readonly headTop: number };
  /** The pit's own floor, as far as it has been painted: the vale through the arch. */
  readonly floor: () => HTMLCanvasElement | null;
  readonly sky: WindowLight;
  /** Writes down what has just been chosen. */
  readonly keeps: () => void;
  /** Asked as the screen closes for TEAM: P, or its board. */
  readonly openTeam: () => void;
  /** Asked as the screen closes for BAG: B, or its board. */
  readonly openBag: () => void;
}

const ONES = '[data-mon]';
/** How long somebody too big is sat up there before they are down again. */
const SAT_THERE_MS = 200;

const one = (id: string): string => `[data-mon="${CSS.escape(id)}"]`;

/**
 * RESCUE, at the looking glass in THE RAID ARENA's kit room and off BAG's and
 * TEAM's boards: the player with everybody who is going round them, and the
 * friend put up on their cap is the one who comes home whatever happens (Olly,
 * 22 Dec 2026: "do it on the cap"). `base/rescueShown.ts` is what is said,
 * `base/rescueRoomArt.ts` the room and `ui/rescueScreen.ts` what stands in it.
 *
 * It changes only the hall's own loadout, and asks for it to be written down
 * (`keeps`) the moment it is changed.
 */
export class RescueScene extends Phaser.Scene implements ProvidesFeedbackContext {
  private overlay: MenuOverlay | undefined;
  private asked!: RescueSceneData;
  private pausedBase = false;
  private stage = new KitRoomStage();
  private room: RescueRoom | undefined;
  private roomFor = '';
  private drag: MenuDrag | undefined;
  /** The one the foot answers for: somebody, or the bag. */
  private chosen = '';
  /** Those still in the air. */
  private readonly landing = new Set<string>();

  public constructor() {
    super('rescue');
  }

  public init(data: RescueSceneData): void {
    this.overlay = undefined;
    this.asked = data;
    this.pausedBase = data.pausedBase;
    this.stage = new KitRoomStage();
    this.room = undefined;
    this.roomFor = '';
    this.landing.clear();
    this.chosen = opensOn(this.shown);
    const covered = (): void => this.stage.takePhone(false);
    const uncovered = (): void => this.stage.takePhone(true);
    this.events.on(Phaser.Scenes.Events.PAUSE, covered);
    this.events.on(Phaser.Scenes.Events.RESUME, uncovered);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, covered);
      this.events.off(Phaser.Scenes.Events.RESUME, uncovered);
      this.drag?.forget();
      this.overlay?.destroy();
      this.overlay = undefined;
      this.stage.takePhone(false);
    });
    recordAction('Opened RESCUE');
  }

  public create(): void {
    this.overlay = new MenuOverlay(this, 'rescue-menu pixel-ui wood-floor', (event) => this.onKey(event));
    const { root } = this.overlay;
    root.setAttribute('aria-label', 'Rescue');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    // A mouse looks by hovering and moves by dragging, as on TEAM: its press never takes the cursor.
    root.addEventListener('pointerdown', (event) => {
      const target = event.target as Element | null;
      if (target?.closest?.('[data-hand-card]') || (fromMouse(event) && target?.closest?.(ONES))) {
        event.preventDefault();
      }
    });
    this.overlay.stickyPreview = true;
    this.overlay.pointerRests = LOOK_MS;
    this.overlay.onPointed = (control) => {
      if (this.drag?.dragging) {
        return false;
      }
      this.lookedAt(control);
      return true;
    };
    // A window drawn wider, or a phone turned over, lays the room out again.
    this.overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.drag?.forget();
    this.drag = new MenuDrag({
      accepts: (source, target) => this.dropAnswer(source, target),
      drop: (source) => this.act(source.id),
      refuse: (source) => this.refuse(source.id),
      miss: () => audioManager.play('denied'),
    });
    this.drag.attach(root);
    this.render();
    this.stage.arrive(root, this.room?.unit ?? 2, '.team-one.is-rider .px-portrait');
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    return [
      { label: 'Screen', value: 'Rescue' },
      { label: 'Kept safe', value: this.shown.friends.filter(({ safe }) => safe).map(({ pokemon }) => pokemon.name).join(', ') || 'nobody' },
    ];
  }

  /** For a playtest driver: the one the foot is about, how it is with each of them, and whether anybody is in the air. */
  public describeForTest(): unknown {
    const { friends, bag } = this.shown;
    return {
      chosen: this.chosen,
      moving: this.landing.size > 0,
      friends: friends.map(({ id, pokemon, partner, safe, rides, tooBig }) => ({ id, who: pokemon.base.id, partner, safe, onTheCap: rides, tooBig })),
      bag: bag.safe.map(({ itemId }) => itemId),
    };
  }

  private get shown(): RescueShown {
    return rescueShown(this.asked.flow);
  }

  private friend(id: string): RescueFriend | undefined {
    return this.shown.friends.find((each) => each.id === id);
  }

  // -- drawing it ----------------------------------------------------------------------------------------

  private roomAsked(): string {
    const root = this.overlay?.root;
    return JSON.stringify([root?.clientWidth || 1200, root?.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scale?.zoom || 3, touchPlay(), this.shown.friends.length]);
  }

  private layOutRoom(): RescueRoom {
    const asked = this.roomAsked();
    if (!this.room || asked !== this.roomFor) {
      const [width, height, ratio, world, touch, friends] = JSON.parse(asked) as [number, number, number, number, boolean, number];
      this.room = rescueRoom({ width, height, ratio, world, touch, friends });
      this.roomFor = asked;
    }
    return this.room;
  }

  private render(): void {
    const { overlay, asked, shown } = this;
    if (!overlay) {
      return;
    }
    const { root } = overlay;
    this.stage.takePhone(true);
    const room = this.layOutRoom();
    overlay.redraw(
      rescueScreen({
        room,
        shown,
        touch: touchPlay(),
        you: nearPicture(this, asked.you.texture, getIdleFrame('down')),
        headTop: asked.you.headTop,
        bag: nearPicture(this, iconTextureKey(itemIconName(shown.bag.itemId))),
        fire: { src: textureUrl(this, FLAME_TEXTURE), frames: FLAME_FRAME_COUNT },
      }),
    );
    const floor = asked.floor();
    this.stage.stand(root, room, `${this.roomFor}${asked.sky}${floor !== null}`, (into) =>
      paintRescueRoom(into, room, floor?.getContext('2d')?.getImageData(0, 0, floor.width, floor.height) ?? null, asked.sky),
    );
    this.landing.forEach((id) => root.querySelector(one(id))?.classList.add('is-landing'));
    overlay.keepCursorIn?.(ONES);
    this.on('[data-close]', () => this.close());
    this.on('[data-team-open]', () => this.goTo(asked.openTeam));
    this.on('[data-bag-open]', () => this.goTo(asked.openBag));
    this.on(ONES, (button) => this.pressed(button));
    this.on('[data-you], [data-cap]', () => this.pressedYou());
    root.querySelector<HTMLElement>('[data-hand-card]')?.addEventListener('click', (event) => {
      if ((event.target as Element | null)?.closest('[data-hand]')) {
        this.act(this.chosen);
      }
    });
    if (!root.querySelector(one(this.chosen))) {
      this.chosen = opensOn(shown);
    }
    overlay.refocus(one(this.chosen), ONES, '[data-close]');
    this.drag?.refresh();
    this.showChosen();
  }

  private on(selector: string, act: (button: HTMLElement) => void): void {
    this.overlay?.root.querySelectorAll<HTMLElement>(selector).forEach((button) => {
      button.onclick = (event) => {
        event.stopPropagation();
        act(button);
      };
    });
  }

  /** The cursor, a finger or the mouse is on one of them: the foot is theirs. */
  private lookedAt(target: EventTarget | null): void {
    const id = target instanceof Element ? target.closest<HTMLElement>(ONES)?.dataset.mon : undefined;
    if (id !== undefined) {
      this.chosen = id;
      this.showChosen();
    }
  }

  /** The gold corners round the chosen one, them pale up on the cap when they could be there, and the foot. */
  private showChosen(): void {
    const root = this.overlay?.root;
    const foot = root?.querySelector<HTMLElement>('[data-hand-card]');
    if (!root || !foot) {
      return;
    }
    const { shown } = this;
    foot.innerHTML = rescueFoot(shown, this.chosen, touchPlay());
    root.querySelectorAll('.team-pale').forEach((each) => each.remove());
    const pale = paleRider(shown, this.chosen);
    if (pale) {
      root.querySelector('[data-cap]')?.insertAdjacentHTML('beforeend', paleOnTheCap(pale));
    }
    root.querySelectorAll('.is-looked-at').forEach((each) => each.classList.remove('is-looked-at'));
    const stood = root.querySelector<HTMLElement>(one(this.chosen));
    const mark = root.querySelector<HTMLElement>('[data-mark]');
    stood?.classList.add('is-looked-at');
    if (mark) {
      mark.hidden = !stood;
      mark.style.cssText = stood?.style.cssText ?? '';
    }
  }

  // -- them moving ----------------------------------------------------------------------------------------

  private boxOf(id: string): DOMRect | undefined {
    return this.overlay?.root.querySelector(`${one(id)} > .px-portrait`)?.getBoundingClientRect?.();
  }

  /** Draws them where they are now: whoever went up or came down hops across, and is felt when they land. */
  private moveThem(before: RescueShown): void {
    const wasUp = before.friends.find(({ rides }) => rides)?.id;
    const nowUp = this.shown.friends.find(({ rides }) => rides)?.id;
    const hopping = wasUp === nowUp ? [] : [wasUp, nowUp].filter((id): id is string => id !== undefined);
    const from = new Map(hopping.map((id) => [id, this.boxOf(id)]));
    const { air } = this.stage;
    if (air) {
      hopping.forEach((id) => this.landing.add(id));
    }
    this.overlay?.forgetLook?.();
    this.render();
    for (const id of hopping) {
      const land = (): void => {
        this.landing.delete(id);
        const stood = this.overlay?.root.querySelector(one(id));
        stood?.classList.remove('is-landing');
        stood?.classList.add('is-landed');
        if (id === nowUp) {
          this.sag(2, 110);
          this.cry(id);
        }
      };
      const [was, box, friend] = [from.get(id), this.boxOf(id), this.friend(id)];
      if (air && was && box && friend) {
        flyAcross(air, rescuePortrait(friend), was, box, this.room?.unit ?? 2, land);
      } else {
        land();
      }
    }
  }

  /** The player feels it: down so many pixels under whoever has landed on them, and up again. */
  private sag(by: number, forMs: number): void {
    const unit = this.room?.unit ?? 2;
    this.overlay?.root
      .querySelectorAll<HTMLElement>('[data-you] > img, .is-rider > *')
      .forEach((each) => screensMove() && !prefersReducedMotion() && each.animate?.([{ translate: `0 ${by * unit}px` }, { translate: `0 ${by * unit}px` }], { duration: forMs }));
  }

  private cry(id: string): void {
    const friend = this.friend(id);
    if (friend) {
      const species = friend.pokemon.base.dexId;
      void audioManager.loadCries([species]).then(() => audioManager.play('cry', { species }));
    }
  }

  /**
   * They will not go up, whatever is taken out of the way: they try it, sit on
   * the player's head as heavily as they are, and get down again, so nobody has
   * to be told why.
   */
  private tries(id: string): void {
    const { air } = this.stage;
    const [friend, from, cap] = [this.friend(id), this.boxOf(id), this.overlay?.root.querySelector('[data-cap]')?.getBoundingClientRect?.()];
    const stood = this.overlay?.root.querySelector(one(id));
    if (this.landing.has(id)) {
      return;
    }
    if (!air || !friend || !from || !cap || !screensMove() || prefersReducedMotion()) {
      this.refuse(id);
      return;
    }
    const unit = this.room?.unit ?? 2;
    const to = new DOMRect(cap.left + cap.width / 2 - from.width / 2, cap.bottom - from.height, from.width, from.height);
    const picture = rescuePortrait(friend);
    this.landing.add(id);
    stood?.classList.add('is-landing');
    flyAcross(air, picture, from, to, unit, () => {
      audioManager.play('denied');
      this.sag(5, SAT_THERE_MS);
      // Whoever is up there already is under them for as long as they stay.
      const rider = this.overlay?.root.querySelector('.is-rider');
      rider?.classList.add('is-sat-on');
      const sat = Object.assign(document.createElement('span'), { className: 'kit-flying', innerHTML: picture });
      const over = air.getBoundingClientRect();
      sat.style.transform = `translate(${to.left + to.width / 2 - over.left}px, ${to.top + to.height / 2 - over.top + 5 * unit}px)`;
      air.append(sat);
      this.time.delayedCall(SAT_THERE_MS, () => {
        sat.remove();
        rider?.classList.remove('is-sat-on');
        flyAcross(air, picture, to, from, unit, () => {
          this.landing.delete(id);
          this.overlay?.root.querySelector(one(id))?.classList.remove('is-landing');
        });
      });
    });
  }

  /** There is nothing to do with them: they say so themselves. */
  private refuse(id: string): void {
    audioManager.play('denied');
    playRefusal(this.overlay?.root.querySelector<HTMLElement>(`${one(id)} > :is(.px-portrait, .rescue-near)`));
  }

  // -- what a press does ----------------------------------------------------------------------------------

  /** The one press there is for them. */
  private act(id: string): void {
    const { flow, keeps } = this.asked;
    const before = this.shown;
    const answer = id === THE_BAG ? flow.rescueBag() : flow.rescueFriend(id);
    this.chosen = id;
    if (answer === 'too-big') {
      this.showChosen();
      this.tries(id);
      return;
    }
    if (answer === 'no') {
      // The partner, who always comes home, and is glad to be asked.
      if (id !== THE_BAG) {
        this.cry(id);
        this.overlay?.root.querySelector(one(id))?.classList.add('is-landed');
      }
      return;
    }
    recordAction(id === THE_BAG ? 'Kept what heals in the bag safe' : `${answer === 'up' ? 'Kept' : 'Stopped keeping'} ${this.friend(id)?.pokemon.name ?? 'a Pokémon'} safe`);
    audioManager.play(answer === 'up' ? 'ledgeHop' : 'cancel');
    keeps();
    this.moveThem(before);
  }

  /** A finger's tap on one of them, or a click: it chooses them, and the foot has the button for it. */
  private pressed(button: HTMLElement): void {
    audioManager.play('select');
    button.focus();
  }

  /** A tap on the player's own head: whoever is chosen goes up on it. */
  private pressedYou(): void {
    if (touchPlay() && hopsUp(this.shown, this.chosen, fitsOnTheCap)) {
      this.act(this.chosen);
    }
  }

  /** What the cap or the floor says to one dragged over it. */
  private dropAnswer(source: DragRef, target: DragRef): DropAnswer | null {
    const friend = this.friend(source.id);
    if (!friend || friend.partner) {
      return null;
    }
    if (target.kind === 'cap') {
      return friend.safe ? null : { ok: true };
    }
    return target.kind === 'floor' && friend.safe ? { ok: true } : null;
  }

  private onKey(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (event.repeat && (key === 'p' || key === 'b' || key === 'h')) {
      event.preventDefault();
      return;
    }
    if (isOverlayDismissKey(event, 'h')) {
      event.preventDefault();
      this.close();
    } else if (key === 'p' || key === 'b') {
      event.preventDefault();
      this.goTo(key === 'p' ? this.asked.openTeam : this.asked.openBag);
    } else if (pressesTheRail(event.key)) {
      return;
    } else if (key === 'enter' || key === ' ') {
      event.preventDefault();
      this.act(this.chosen);
    } else if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  /** On to another of the three: this screen closes and the harbour opens it. */
  private goTo(there: () => void): void {
    there();
    this.close();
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
