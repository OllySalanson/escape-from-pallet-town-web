import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { floorboards, type GroundTile } from '../base/roomGround';
import { nextOne } from '../base/roomMeasures';
import { BEAT_MS, paintSettingsRoom, paintThing, PICTURES, SETTLED, settingsRoom, type SettingsRoom, type SettingsThing } from '../base/settingsRoomArt';
import { MUTE_KEY } from '../input/keyBindings';
import { touchPlay } from '../input/touchPlay';
import { KitRoomStage, LOOK_MS } from './kitRoomStage';
import { MenuOverlay } from './MenuOverlay';
import { screensMove } from './menuMotion';
import { prefersReducedMotion } from './reducedMotion';
import { peopleOf, turnedTo, turnFigure, type RoomPeople, type RoomPlace } from './roomFigures';
import { isOn, settingsFoot, settingsRoomMarkup, thingSelector, thingsHere, type SettingsState } from './settingsRoom';

const EVERYTHING = '[data-thing]';
/** What is looked at gives a little hop where it stands, in game pixels. */
const HOP: readonly number[] = [0, -2, -3, -2, 0, -1, 0];

/** What the page asks of whoever opened it: how things are set, to change one, and to be put away. */
export interface SettingsDesk {
  readonly read: () => SettingsState;
  readonly change: (thing: SettingsThing) => void;
  readonly close: () => void;
}

/**
 * SETTINGS on the page (`ui/settingsRoom.ts` is what is drawn): the things in
 * the room are the settings, and a press on one changes it there and then - the
 * radio goes quiet and your partner stops dancing to it. Whatever else changes
 * one of them (N, ALT ENTER, a phone's own buttons) is seen here as well, so
 * whoever owns it says when to look again (`refresh`).
 */
export class SettingsRoomPage {
  private readonly overlay: MenuOverlay;
  private readonly scene: Phaser.Scene;
  private readonly desk: SettingsDesk;
  private readonly ground: GroundTile;
  private readonly people: RoomPeople;
  private readonly cry: number | undefined;
  private readonly stage = new KitRoomStage();
  private state: SettingsState;
  private room: SettingsRoom | undefined;
  private roomFor = '';
  private looked: SettingsThing = 'sound';
  /** Beats since it came up, and when each thing was last changed. */
  private beat = 0;
  private readonly changedAt = new Map<SettingsThing, number>();
  private beating: ReturnType<typeof setInterval> | undefined;

  public constructor(scene: Phaser.Scene, place: RoomPlace, desk: SettingsDesk) {
    this.scene = scene;
    this.desk = desk;
    this.ground = place.ground ?? floorboards();
    this.people = peopleOf(scene.textures, place);
    this.cry = place.partnerIs?.dexId;
    this.state = desk.read();
    this.overlay = new MenuOverlay(scene, 'controls-menu settings-room pixel-ui', (event) => this.key(event));
    const { overlay } = this;
    const { root } = overlay;
    root.setAttribute('aria-label', 'Settings');
    root.classList.toggle('is-crowded', place.crowded === true);
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    root.addEventListener('click', (event) => this.click(event));
    overlay.stickyPreview = true;
    overlay.pointerRests = LOOK_MS;
    overlay.onPointed = (control) => {
      this.lookedAt(control);
      return true;
    };
    // A window drawn wider, or a phone turned over, has it all stand again.
    overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.render();
    this.stage.arrive(root, this.room?.unit ?? 2, '.kit-foot');
    if (this.moves()) {
      this.beating = setInterval(() => this.tick(), BEAT_MS);
    }
  }

  /** Something may have been changed, here or by a key of its own: whatever has moves, and the foot says so. */
  public refresh(): void {
    const [was, now] = [this.state, this.desk.read()];
    this.state = now;
    if (thingsHere(was).join() !== thingsHere(now).join()) {
      this.render();
      return;
    }
    for (const thing of thingsHere(now)) {
      if (isOn(thing, was) !== isOn(thing, now) || (thing === 'music' && was.music !== now.music)) {
        this.changedAt.set(thing, this.beat);
        if (thing === 'sound' && now.soundOn && this.cry !== undefined) {
          audioManager.play('cry', { species: this.cry });
        }
      }
    }
    this.dress();
  }

  public destroy(): void {
    clearInterval(this.beating);
    this.stage.takePhone(false);
    this.overlay.destroy();
  }

  private roomAsked(): string {
    const { root } = this.overlay;
    return JSON.stringify([root.clientWidth || 1200, root.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scene.scale?.zoom || 3, touchPlay()]);
  }

  private render(): void {
    const { overlay, people, state } = this;
    this.stage.takePhone(true);
    const asked = this.roomAsked();
    const [width, height, ratio, world, touch] = JSON.parse(asked) as [number, number, number, number, boolean];
    const things = thingsHere(state);
    const room = settingsRoom({ width, height, ratio, world, touch, things });
    this.room = room;
    this.roomFor = asked;
    overlay.redraw(settingsRoomMarkup(room, state, this.looked, people, touch));
    const who = { you: people.you !== undefined, partner: people.partner !== undefined };
    this.stage.stand(overlay.root, room, `${asked}${things.join()}`, (into, over) => paintSettingsRoom(into, { ...room, ...over }, this.ground, who));
    overlay.root.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => this.desk.close();
    this.dress();
    overlay.focus(thingSelector(this.looked));
  }

  /** Everything as it is now, without standing it all up again. */
  private dress(): void {
    const { root } = this.overlay;
    for (const thing of thingsHere(this.state)) {
      const button = root.querySelector<HTMLElement>(thingSelector(thing));
      button?.classList.toggle('is-looked-at', thing === this.looked);
      if (button?.hasAttribute('role')) {
        button.setAttribute('aria-checked', String(isOn(thing, this.state)));
      }
    }
    const foot = root.querySelector('[data-hand-card]');
    if (foot) {
      foot.innerHTML = settingsFoot(this.looked, this.state, touchPlay());
    }
    const at = this.feetOf(this.looked);
    if (this.room && at) {
      turnFigure(root, 'kit-you', this.people.you, turnedTo(this.room.you, at));
    }
    this.paint();
  }

  /** Each of them as it is on this beat, and your partner, who is dancing or is not. */
  private paint(): void {
    const { root } = this.overlay;
    const moves = this.moves();
    for (const thing of thingsHere(this.state)) {
      const canvas = root.querySelector<HTMLCanvasElement>(`${thingSelector(thing)} > canvas`);
      const context = canvas?.getContext('2d');
      const { wide, tall } = PICTURES[thing];
      const image = context?.createImageData(wide, tall);
      if (context && image) {
        const since = moves ? Math.min(SETTLED, this.beat - (this.changedAt.get(thing) ?? this.beat - SETTLED)) : SETTLED;
        paintThing(image.data, thing, { on: isOn(thing, this.state), level: this.state.music, since, beat: moves ? this.beat : 0, looked: thing === this.looked });
        context.putImageData(image, 0, 0);
      }
    }
    const { room, people, beat } = this;
    const radio = this.feetOf('sound');
    if (room && radio && people.partner) {
      // To the radio and up on its toes on the beat; turned away from it once there is nothing to hear.
      const dancing = this.state.soundOn;
      const up = dancing && moves && beat % 4 < 2;
      turnFigure(root, 'kit-partner', people.partner, dancing ? turnedTo(room.partner, radio) : 'down', dancing && moves && beat % 8 < 4 ? 1 : 0);
      root.querySelector<HTMLElement>('.kit-partner')?.style.setProperty('translate', up ? `0 ${-2 * room.unit}px` : 'none');
    }
  }

  private feetOf(thing: SettingsThing): { readonly x: number; readonly y: number } | undefined {
    return this.room?.places.find((place) => place.thing === thing)?.at;
  }

  /** The cursor, a mouse at rest or a finger is on one of them. */
  private lookedAt(target: EventTarget | null): void {
    const thing = target instanceof Element ? (target.closest<HTMLElement>(EVERYTHING)?.dataset.thing as SettingsThing | undefined) : undefined;
    if (thing === undefined || thing === this.looked) {
      return;
    }
    this.looked = thing;
    this.dress();
    if (this.moves()) {
      const unit = this.room?.unit ?? 2;
      this.overlay.root
        .querySelector<HTMLElement>(`${thingSelector(thing)} > canvas`)
        ?.animate(HOP.map((y) => ({ translate: `0 ${y * unit}px`, easing: 'steps(1, end)' })), { duration: 240 });
    }
  }

  private click(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    const one = target?.closest<HTMLElement>(EVERYTHING);
    if (one) {
      this.lookedAt(one);
      this.overlay.focus(thingSelector(this.looked));
    }
    if (one || target?.closest('[data-press]')) {
      this.desk.change(this.looked);
    }
  }

  private key(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.desk.close();
    } else if ((event.key === 'Enter' || event.key === ' ') && !event.altKey && !document.activeElement?.matches('[data-close]')) {
      event.preventDefault();
      if (!event.repeat) {
        this.desk.change(this.looked);
      }
    } else if (event.key.toUpperCase() === MUTE_KEY) {
      // The game under it is paused and hears no key.
      if (!event.repeat) {
        this.desk.change('sound');
      }
    } else if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      const places = this.room?.places ?? [];
      const from = places.findIndex(({ thing }) => thing === this.looked);
      const next = from < 0 ? undefined : nextOne(places.map(({ at }) => at), from, event.key);
      if (next !== undefined) {
        audioManager.play('select');
        this.overlay.focus(thingSelector(places[next].thing));
      }
    } else if (this.overlay.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  private moves(): boolean {
    return screensMove() && !prefersReducedMotion();
  }

  private tick(): void {
    this.beat += 1;
    this.paint();
  }
}
