import type Phaser from 'phaser';
import {
  consoleRoom,
  eyesOn,
  lightConsoleRoom,
  paintConsoleRoom,
  paintTelly,
  TELLY,
  TELLY_BEAT_MS,
  tellyGlow,
  tellyLit,
  tellyRings,
  type ConsoleRoom,
} from '../base/consoleRoomArt';
import { windowLight } from '../base/homeClock';
import type { RugColour } from '../base/homeLines';
import { floorboards } from '../base/roomGround';
import { blocksDemo } from '../console/blocksDemo';
import { boardRows, consoleFoot, consoleRoomMarkup, consoleThing, type ConsoleThing, type GamesMenuState } from '../console/gamesMenu';
import { touchPlay } from '../input/touchPlay';
import { KitRoomStage, LOOK_MS } from './kitRoomStage';
import { MenuOverlay } from './MenuOverlay';
import { screensMove } from './menuMotion';
import { prefersReducedMotion } from './reducedMotion';
import { peopleOf, turnFigure, type RoomPeople, type RoomPlace } from './roomFigures';

/** Going in through the glass, and how many pictures of it there are: short, for somebody who does it every night. */
const GO_IN_MS = 260;
const GO_IN_STEPS = 6;
/** A row goes, and whoever is watching jumps, in game pixels a beat. */
const CHEERS: readonly number[] = [-3, -4, -2, 0];

/** The room it is in: the player's own, with their rug and whoever is with them. */
export interface ConsolePlace extends RoomPlace {
  readonly rug?: RugColour;
}

/** What the page asks of whoever opened it. */
export interface ConsoleDesk {
  readonly read: () => GamesMenuState;
  readonly key: (event: KeyboardEvent) => void;
  readonly play: () => void;
  readonly rename: () => void;
  /** The name as it is being typed: what the line may hold of it. */
  readonly typed: (value: string) => string;
  readonly submit: (value: string) => void;
  readonly cancel: () => void;
  readonly close: () => void;
}

/**
 * THE CONSOLE on the page (`console/gamesMenu.ts` is what it says, and
 * `base/consoleRoomArt.ts` what it looks like): the player's room with the
 * telly on, playing to itself until they press it, and then in through the
 * glass of it. What a press does is `scenes/ConsoleScene.ts`'s.
 */
export class ConsoleRoomPage {
  private readonly overlay: MenuOverlay;
  private readonly scene: Phaser.Scene;
  private readonly desk: ConsoleDesk;
  private readonly place: ConsolePlace;
  private readonly people: RoomPeople;
  private readonly stage = new KitRoomStage();
  private room: ConsoleRoom | undefined;
  private roomFor = '';
  private looked: ConsoleThing = 'telly';
  /** The room in daylight and how far the light gets, worked out once and lit again as the light changes. */
  private lighting: { readonly day: Uint8ClampedArray; readonly rings: Uint8Array; readonly image: ImageData; glow: string } | undefined;
  /** Beats since the telly came on. */
  private beat = 0;
  private beating: ReturnType<typeof setInterval> | undefined;

  public constructor(scene: Phaser.Scene, place: ConsolePlace, desk: ConsoleDesk) {
    this.scene = scene;
    this.desk = desk;
    this.place = place;
    this.people = peopleOf(scene.textures, place);
    this.overlay = new MenuOverlay(scene, 'console-room pixel-ui', (event) => desk.key(event));
    const { overlay } = this;
    const { root } = overlay;
    root.setAttribute('aria-label', 'The console');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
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
    if (this.moves()) {
      this.beating = setInterval(() => this.tick(), TELLY_BEAT_MS);
    }
  }

  public get root(): HTMLElement {
    return this.overlay.root;
  }

  /** The cursor by the arrows, on to whichever of the two is that way. */
  public moveCursor(key: string): boolean {
    return this.overlay.moveCursor(key);
  }

  /** What the cursor is on is pressed. */
  public press(): void {
    if (this.looked === 'telly') {
      this.desk.play();
    } else {
      this.desk.rename();
    }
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

  /** All of it, as it is now. `selectName`: a name opened to be changed is selected, so what is typed or pasted is in place of it. */
  public render(selectName = false): void {
    const { overlay, people, place } = this;
    this.stage.takePhone(true);
    const asked = this.roomAsked();
    const [width, height, ratio, world, touch] = JSON.parse(asked) as [number, number, number, number, boolean];
    const room = consoleRoom({ width, height, ratio, world, touch });
    this.room = room;
    this.roomFor = asked;
    const state = this.desk.read();
    overlay.redraw(consoleRoomMarkup(room, state, this.looked, people, touch));
    this.stage.stand(overlay.root, room, asked, (into, over) => {
      const whole = { ...room, ...over };
      const day = new Uint8ClampedArray(into.length);
      paintConsoleRoom(day, whole, { tile: place.ground ?? floorboards(), rug: place.rug ?? 'green', hour: windowLight(new Date()) });
      this.lighting = { day, rings: tellyRings(whole), image: new ImageData(over.width, over.height), glow: '' };
    });
    this.wire(state.naming !== null, selectName);
    this.paint();
  }

  /** A board came: only what is written on the sheet is written again, never what is about to be pressed. */
  public showBoard(): void {
    const written = this.overlay.root.querySelector('[data-board]');
    if (written) {
      written.innerHTML = boardRows(this.desk.read().board);
    }
    this.paint();
  }

  /** In through the glass of the telly, as somebody sits down to it; `then` is at once where nothing moves. */
  public goIn(then: () => void): void {
    const { room } = this;
    if (!room || !this.moves() || typeof this.overlay.root.animate !== 'function') {
      then();
      return;
    }
    const { unit, glass, width, height } = room;
    const origin = `${(glass.x + glass.width / 2) * unit}px ${(glass.y + glass.height / 2) * unit}px`;
    const [across, down] = [(width / 2 - glass.x - glass.width / 2) * unit, (height / 2 - glass.y - glass.height / 2) * unit];
    const near = Math.max(width / glass.width, height / glass.height);
    const parts = [...this.overlay.root.querySelectorAll<HTMLElement>('.kit-painted, .kit-room')];
    // Nearer by as much again each picture, as walking up to something is.
    const steps = Array.from({ length: GO_IN_STEPS + 1 }, (_, step) => {
      const way = step / GO_IN_STEPS;
      return { transformOrigin: origin, transform: `translate(${Math.round(across * way)}px, ${Math.round(down * way)}px) scale(${near ** way})`, easing: 'steps(1, end)' };
    });
    parts.forEach((part) => part.animate(steps, { duration: GO_IN_MS, fill: 'forwards' }));
    setTimeout(then, GO_IN_MS);
  }

  private wire(naming: boolean, selectName: boolean): void {
    const { overlay, desk } = this;
    const { root } = overlay;
    root.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => desk.close();
    root.querySelector<HTMLButtonElement>('[data-play]')!.onclick = () => desk.play();
    if (!naming) {
      root.querySelector<HTMLButtonElement>('[data-name]')!.onclick = () => desk.rename();
      root.querySelector<HTMLButtonElement>('[data-press]')!.onclick = () => this.press();
      overlay.focus(consoleThing(this.looked));
      return;
    }
    const field = root.querySelector<HTMLInputElement>('[data-name-form] .px-field')!;
    // Only what a name may hold ever stands on the line, so what is typed is what goes on the board.
    field.oninput = () => {
      const value = desk.typed(field.value);
      if (value !== field.value) {
        field.value = value;
      }
    };
    root.querySelector<HTMLFormElement>('[data-name-form]')!.onsubmit = (event) => {
      event.preventDefault();
      desk.submit(field.value);
    };
    root.querySelector<HTMLButtonElement>('[data-name-cancel]')!.onclick = () => desk.cancel();
    // A field owns its keys (`overlayKeyboard.ts`); key up is how it hands the
    // cursor back, exactly as the stash's box name does.
    field.onkeyup = (event) => {
      if (event.key === 'Escape') {
        desk.cancel();
      }
    };
    overlay.focus('.px-field');
    // One handed back (too short, or taken) keeps the caret at its end, to go
    // on typing. Focused as drawn, the caret sat at the start and 'SAM' pasted
    // over BREAKER made 'SAMBREAKER' (break-it test, 23 Nov 2026).
    if (selectName) {
      field.select();
    } else {
      field.setSelectionRange(field.value.length, field.value.length);
    }
  }

  /** The cursor, a mouse at rest or a finger is on one of them. */
  private lookedAt(target: EventTarget | null): void {
    const on = target instanceof Element ? target : null;
    const thing = on?.closest(consoleThing('telly')) ? 'telly' : on?.closest(consoleThing('sheet')) ? 'sheet' : undefined;
    if (thing === undefined || thing === this.looked) {
      return;
    }
    this.looked = thing;
    const { root } = this.overlay;
    root.querySelector('.console-sheet')?.classList.toggle('is-looked-at', thing === 'sheet');
    const foot = root.querySelector('[data-hand-card]');
    if (foot) {
      foot.innerHTML = consoleFoot(thing, this.desk.read(), touchPlay());
      foot.querySelector<HTMLButtonElement>('[data-press]')!.onclick = () => this.press();
    }
    this.paint();
  }

  private moves(): boolean {
    return screensMove() && !prefersReducedMotion();
  }

  private tick(): void {
    this.beat += 1;
    this.paint();
  }

  /** The telly as it is on this beat, the room in the light of it, and whoever is watching. */
  private paint(): void {
    if (typeof document === 'undefined') {
      return;
    }
    const { room, lighting, beat } = this;
    const { root } = this.overlay;
    const still = !this.moves();
    const context = root.querySelector<HTMLCanvasElement>('.console-telly > canvas')?.getContext('2d');
    const { board, naming } = this.desk.read();
    if (context) {
      const image = context.createImageData(TELLY.wide, TELLY.tall);
      paintTelly(image.data, { beat, top: board?.entries[0]?.score, looked: this.looked === 'telly' && naming === null, still });
      context.putImageData(image, 0, 0);
    }
    const [glow, lit] = [tellyGlow(beat), tellyLit({ beat, still })];
    // The light is the same from one beat to the next until another piece is on its way down.
    if (lighting && lighting.glow !== `${glow.join()} ${lit}`) {
      lighting.glow = `${glow.join()} ${lit}`;
      lightConsoleRoom(lighting.image.data, lighting.day, lighting.rings, glow, lit);
      root.querySelector<HTMLCanvasElement>('.kit-painted')?.getContext('2d')?.putImageData(lighting.image, 0, 0);
    }
    const partner = root.querySelector<HTMLElement>('.kit-partner');
    if (partner && room) {
      let gone = 0;
      while (gone < CHEERS.length && !still && blocksDemo(beat - gone).clearing.length > 0) {
        gone += 1;
      }
      turnFigure(root, 'kit-partner', this.people.partner, still ? 'left' : eyesOn(beat));
      partner.style.setProperty('translate', gone > 0 ? `0 ${CHEERS[gone - 1] * room.unit}px` : 'none');
    }
  }
}
