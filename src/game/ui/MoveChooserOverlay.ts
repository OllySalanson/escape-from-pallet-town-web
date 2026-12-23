import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { BUBBLE, learnRoom, paintBubble, paintLearnRoom, paintShine, SHINES, TYPE_INK, type LearnRoom } from '../base/learnRoomArt';
import { floorboards, type GroundTile, type Rgb } from '../base/roomGround';
import { MOVE_AFTER_MS } from '../feel/moveMotion';
import { moveSign, paintBit, shownBits, SHOWN_LANDS_MS, type SignBit, type SignRows } from '../feel/moveSigns';
import { heardOff } from '../feel/showsOff';
import { touchPlay } from '../input/touchPlay';
import type { MoveBase } from '../pokemon';
import { fromMouse } from './gridArranging';
import { KitRoomStage, LOOK_MS } from './kitRoomStage';
import { MenuDrag } from './menuDrag';
import { screensMove } from './menuMotion';
import { MenuOverlay } from './MenuOverlay';
import { moveChooserFoot, moveChooserMarkup, nextSpot, OPENS_ON, shownAt, spokenMove, spotSelector, type MoveChoice, type MoveChooserState, type MoveChooserView, type MoveSpot } from './moveChooser';
import { prefersReducedMotion } from './reducedMotion';
import { headOf } from './teamView';

/**
 * A press is only an answer when the last one was at least this long ago. It
 * opens on the key that dismissed the last line of a fight, and somebody
 * hurrying past the lines goes on pressing: that key only has the new one shown
 * again, however long they go on, and one right behind the one that changed two
 * moves about forgets nothing. So a press is never met with nothing, and never
 * loses a move that was not meant.
 */
export const MOVE_CHOOSER_ARMING_MS = 350;

const PLACES = '[data-incoming], [data-forget]';
/** How long after one is shown it is shown again. */
const AGAIN_MS = 2600;
/** Under the cursor's own sound: a move done for you, not a blow. */
const SHOWN_LOUDNESS = 0.4;
/** 1, 2, and... poof: when it shakes, when it goes, when they hop, and when it is over. */
const POOF = { shakes: [0, 170, 340], goes: 520, hops: 640, over: 1080 } as const;

const pictures = new Map<string, string>();

/** A picture painted once a pixel at a time, as something an `<img>` can show. */
function pictureOf(key: string, width: number, height: number, paint: (put: (x: number, y: number, ink: string) => void) => void): string {
  let picture = pictures.get(key);
  if (picture === undefined) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d');
    paint((x, y, ink) => {
      if (context) {
        context.fillStyle = ink;
        context.fillRect(x, y, 1, 1);
      }
    });
    picture = canvas.toDataURL();
    pictures.set(key, picture);
  }
  return picture;
}

const css = ([r, g, b]: Rgb): string => `rgb(${r} ${g} ${b})`;

const bubblePicture = (move: MoveBase, lit: boolean): string =>
  pictureOf(`${move.name}|${lit}`, BUBBLE, BUBBLE, (put) => {
    paintBubble((x, y, ink) => put(x, y, css(ink)), TYPE_INK[move.type], lit);
    moveSign(move).forEach((piece) => paintBit(piece, BUBBLE / 2 + piece.x, BUBBLE / 2 + piece.y, put));
  });

const shinePicture = (): string => pictureOf('shine', SHINES * 2, SHINES, (put) => paintShine((x, y, ink) => put(x, y, css(ink))));

const pieces = new Map<SignRows, HTMLCanvasElement>();
const RIM = '#221d1e';

/** One piece of a move, painted once however many of it are in the air, with an ink rim: wind and a voice are white, and so is the snow it may be over. */
function pieceOf(rows: SignRows): HTMLCanvasElement {
  let piece = pieces.get(rows);
  if (!piece) {
    const [width, height] = [rows[0].length + 2, rows.length + 2];
    piece = Object.assign(document.createElement('canvas'), { width, height });
    const context = piece.getContext('2d');
    const dots: (readonly [number, number, string])[] = [];
    paintBit({ rows }, width / 2, height / 2, (x, y, ink) => dots.push([x, y, ink]));
    if (context) {
      context.fillStyle = RIM;
      dots.forEach(([x, y]) => {
        context.fillRect(x - 1, y, 3, 1);
        context.fillRect(x, y - 1, 1, 3);
      });
      dots.forEach(([x, y, ink]) => {
        context.fillStyle = ink;
        context.fillRect(x, y, 1, 1);
      });
    }
    pieces.set(rows, piece);
  }
  return piece;
}

export interface MoveChooserPlace {
  /** The ground they are on, where they are out on a raid; a room's boards where there is none. */
  readonly ground?: GroundTile;
}

/**
 * Asks which move to forget over whatever is on the screen, and calls back once
 * with the answer (`ui/moveChooser.ts` is what is drawn). Whichever of the five
 * is looked at, whoever is learning it does it there and then. A press on one
 * they know changes places with the new one, and only a second press, once a
 * hand has rested, forgets it; looking at any other puts it back. ESC goes back
 * a step at a time and never forgets.
 *
 * To a mouse it keeps the one rule every menu keeps (the captain, 28 Nov 2026,
 * `ui/menuDrag.ts`): the new move is dragged on to the one it would replace,
 * and a click on a move only looks at it.
 */
export function openMoveChooser(
  scene: Phaser.Scene,
  view: MoveChooserView,
  onChoice: (choice: MoveChoice) => void,
  place: MoveChooserPlace = {},
): MenuOverlay {
  return new MoveChooserRoom(scene, view, onChoice, place).overlay;
}

class MoveChooserRoom {
  public readonly overlay: MenuOverlay;
  private readonly scene: Phaser.Scene;
  private readonly view: MoveChooserView;
  private readonly onChoice: (choice: MoveChoice) => void;
  private readonly ground: GroundTile;
  private readonly stage = new KitRoomStage();
  private readonly drag: MenuDrag;
  private room: LearnRoom | undefined;
  private roomFor = '';
  private state: MoveChooserState = OPENS_ON;
  /** What was looked at as a finger went down, before the press moved the cursor. */
  private before: MoveSpot = 'new';
  private readonly openedAt = performance.now();
  private pressedAt = this.openedAt;
  private settled = false;
  /** Ends the poof at once, while there is one. */
  private endPoof: (() => void) | undefined;
  private showing: { readonly move: MoveBase; readonly spot: MoveSpot; at: number; lands: boolean; quiet: boolean } | undefined;
  private burst: { readonly spot: MoveSpot; readonly at: number } | undefined;
  /** What is to happen, and when: all on the one clock the pictures are drawn by. */
  private beats: readonly { readonly at: number; readonly run: () => void }[] = [];
  private frame: number | undefined;

  public constructor(scene: Phaser.Scene, view: MoveChooserView, onChoice: (choice: MoveChoice) => void, { ground }: MoveChooserPlace) {
    this.scene = scene;
    this.view = view;
    this.onChoice = onChoice;
    this.ground = ground ?? floorboards();
    this.overlay = new MenuOverlay(scene, 'move-chooser learn-room pixel-ui', (event) => this.key(event));
    const { overlay } = this;
    const { root } = overlay;
    root.setAttribute('aria-label', 'Learn a move');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    root.addEventListener('pointerdown', () => { this.before = this.state.pointed; }, true);
    root.addEventListener('click', (event) => this.click(event));
    overlay.stickyPreview = true;
    overlay.pointerRests = LOOK_MS;
    overlay.onPointed = (control) => {
      // With two changed places, a mouse on its way to the button changes nothing on the way.
      if (this.state.swapped === null) {
        this.lookedAt(control);
      }
      return true;
    };
    overlay.keepCursorIn(PLACES);
    // A window drawn wider, or a phone turned over, lays it all out again.
    overlay.onMeasure = () => {
      if (this.room && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.drag = new MenuDrag({
      accepts: (source, target) => (source.kind === 'move' && target.kind === 'move' && this.state.swapped === null ? { ok: true } : null),
      drop: (_source, target) => this.swap(Number(target.id)),
    });
    this.drag.attach(root);
    // A fight or a raid can end under it, and a phone has its pad again whatever ends it.
    scene.events?.once?.('shutdown', () => this.leave());
    this.render();
    this.stage.arrive(root, this.room?.unit ?? 2, '.learn-move');
    this.show('new', true);
  }

  private roomAsked(): string {
    const { root } = this.overlay;
    return JSON.stringify([root.clientWidth || 1200, root.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scene.scale?.zoom || 3, touchPlay()]);
  }

  private render(): void {
    const { overlay, view, state, ground } = this;
    this.stage.takePhone(true);
    const asked = this.roomAsked();
    const [width, height, ratio, world, touch] = JSON.parse(asked) as [number, number, number, number, boolean];
    const room = learnRoom({ width, height, ratio, world, touch, head: headOf(view.pokemon.base.dexId) });
    this.room = room;
    this.roomFor = asked;
    overlay.redraw(moveChooserMarkup(room, view, state, touch));
    this.stage.stand(overlay.root, room, asked, (into, over) => paintLearnRoom(into, { ...room, ...over }, ground));
    this.dress();
    overlay.focus(spotSelector(state.pointed));
  }

  /** Each of the five as it is now, without drawing the screen again: a hand is on it. */
  private dress(): void {
    const { root } = this.overlay;
    const { view, state } = this;
    for (const button of root.querySelectorAll<HTMLElement>(PLACES)) {
      const spot = spotOf(button);
      const shown = shownAt(view, state.swapped, spot);
      const looked = state.pointed === spot;
      button.classList.toggle('is-looked-at', looked);
      button.classList.toggle('is-new', shown.isNew);
      button.classList.toggle('is-leaving', shown.leaves);
      button.setAttribute('aria-label', spokenMove(shown));
      button.querySelector<HTMLImageElement>('.learn-bubble')!.src = bubblePicture(shown.move, looked);
      button.querySelector<HTMLElement>('.learn-shine')!.style.backgroundImage = `url(${shinePicture()})`;
      button.querySelector('span')!.textContent = shown.move.name.toUpperCase();
    }
    const foot = root.querySelector('[data-hand-card]');
    if (foot) {
      foot.innerHTML = moveChooserFoot(view, state, touchPlay());
    }
  }

  /** The cursor, a mouse at rest or a finger is on one of them: that is the one looked at, and they do it. */
  private lookedAt(target: EventTarget | null): void {
    const button = target instanceof Element ? target.closest<HTMLElement>(PLACES) : null;
    const spot = button ? spotOf(button) : null;
    if (spot === null || spot === this.state.pointed || this.settled) {
      return;
    }
    const { swapped } = this.state;
    this.state = { pointed: spot, swapped: null };
    this.dress();
    if (swapped !== null) {
      this.crossOver(swapped);
    }
    this.show(spot);
  }

  private click(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>(`[data-hand], ${PLACES}`) : null;
    if (!target) {
      return;
    }
    if (this.settled) {
      this.endPoof?.();
      return;
    }
    if (target.dataset.hand !== undefined) {
      this.deed(target.dataset.hand);
      return;
    }
    // A press with no finger behind it (`detail` is 0) moved no cursor on its way down.
    if (fromMouse(event) || (event.detail === 0 ? this.state.pointed : this.before) !== spotOf(target)) {
      this.lookedAt(target);
      this.overlay.focus(spotSelector(this.state.pointed));
      return;
    }
    // Pressed again where it was looked at already: its big button. But only FORGET forgets, never a second tap.
    this.deed(this.state.swapped !== null ? 'back' : this.bigButton());
  }

  /** What the big button along the foot does as it stands; the new one is only shown again where a no would be for good. */
  private bigButton(): string {
    const { pointed, swapped } = this.state;
    return swapped !== null ? 'forget' : pointed !== 'new' ? 'swap' : this.view.canDefer ? 'later' : 'show';
  }

  private key(event: KeyboardEvent): void {
    if (this.settled) {
      if (['Enter', ' ', 'Escape'].includes(event.key)) {
        event.preventDefault();
        this.endPoof?.();
      }
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      // For whichever is looked at, by the keys or by a mouse at rest, as the foot says it.
      event.preventDefault();
      this.deed(this.bigButton());
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.deed(this.state.swapped !== null || this.state.pointed !== 'new' ? 'back' : this.view.canDefer ? 'later' : 'decline');
    } else if (event.key.toLowerCase() === 'x' && this.view.canDefer && this.state.pointed === 'new' && this.state.swapped === null) {
      event.preventDefault();
      this.deed('decline');
    } else if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      const next = nextSpot(this.state.pointed, event.key, this.room?.stackedFoot === true);
      if (next !== undefined) {
        audioManager.play('select');
        this.lookedAt(this.overlay.root.querySelector(spotSelector(next)));
        this.overlay.focus(spotSelector(next));
      }
    } else if (this.overlay.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  /** What a button along the foot does, and its key. */
  private deed(deed: string): void {
    const { pointed, swapped } = this.state;
    if (deed === 'back') {
      // One step back: what changed places changes back, and from one of the four to the new one.
      this.state = { pointed: swapped === null ? 'new' : pointed, swapped: null };
      this.dress();
      if (swapped !== null) {
        this.crossOver(swapped);
      }
      audioManager.play('cancel');
      this.overlay.focus(spotSelector(this.state.pointed));
      this.show(this.state.pointed, true);
      return;
    }
    const now = performance.now();
    // A no is on a key and a button of its own, which nobody hurries on: it only has to be this screen it was meant for.
    const rested = now - (deed === 'later' || deed === 'decline' ? this.openedAt : this.pressedAt) >= MOVE_CHOOSER_ARMING_MS;
    this.pressedAt = now;
    if (!rested || deed === 'show') {
      this.show(pointed);
    } else if (deed === 'swap' && pointed !== 'new') {
      this.swap(pointed);
    } else if (deed === 'forget' && swapped !== null) {
      this.poof({ kind: 'forget', index: swapped });
    } else if (deed === 'later' || deed === 'decline') {
      audioManager.play('cancel');
      this.settle({ kind: deed });
    }
  }

  /** The new one goes down where an old one was, and that one up over their head to be looked at one last time. */
  private swap(index: number): void {
    this.pressedAt = performance.now();
    this.state = { pointed: index, swapped: index };
    this.dress();
    this.crossOver(index);
    audioManager.play('confirm');
    this.overlay.focus(spotSelector(index));
    this.show(index, true);
  }

  private settle(choice: MoveChoice): void {
    if (this.settled) {
      return;
    }
    this.settled = true;
    this.finish(choice);
  }

  private finish(choice: MoveChoice): void {
    this.endPoof = undefined;
    this.leave();
    this.overlay.destroy();
    this.onChoice(choice);
  }

  private leave(): void {
    if (this.frame !== undefined) {
      cancelAnimationFrame(this.frame);
      this.frame = undefined;
    }
    this.showing = undefined;
    this.beats = [];
    this.drag.forget();
    this.stage.takePhone(false);
  }

  /* --- What moves ----------------------------------------------------------- */

  private moves(): boolean {
    return screensMove() && !prefersReducedMotion() && typeof this.overlay.root.animate === 'function';
  }

  private spotAt(spot: MoveSpot): { readonly x: number; readonly y: number } {
    const { room } = this;
    return (spot === 'new' ? room?.incoming : room?.places[spot]) ?? { x: 0, y: 0 };
  }

  /** The two of them go past each other, one up and over and the other down and under. */
  private crossOver(index: number): void {
    const { room } = this;
    if (!this.moves() || !room) {
      return;
    }
    const [over, down] = [this.spotAt('new'), this.spotAt(index)];
    const STEPS = 8;
    for (const [spot, from, to, side] of [['new', down, over, -1], [index, over, down, 1]] as const) {
      const steps = Array.from({ length: STEPS + 1 }, (_step, at) => {
        const along = at / STEPS;
        const aside = Math.sin(along * Math.PI) * 12 * side;
        return { translate: `${Math.round((from.x - to.x) * (1 - along) + aside) * room.unit}px ${Math.round((from.y - to.y) * (1 - along)) * room.unit}px`, easing: 'steps(1, end)' };
      });
      this.overlay.root.querySelector<HTMLElement>(spotSelector(spot))?.animate(steps, { duration: 200 });
    }
  }

  /** They do the move, at its own bubble, and again every so often for as long as it is looked at. */
  private show(spot: MoveSpot, quiet = false): void {
    if (!this.moves()) {
      return;
    }
    const { move } = shownAt(this.view, this.state.swapped, spot);
    this.showing = { move, spot, at: performance.now() + (quiet ? 260 : 40), lands: false, quiet };
    this.keepDrawing();
  }

  private keepDrawing(): void {
    this.frame ??= requestAnimationFrame(() => {
      this.frame = undefined;
      this.keepDrawing();
      this.draw();
    });
  }

  private draw(): void {
    const now = performance.now();
    const due = this.beats.filter(({ at }) => at <= now);
    this.beats = this.beats.filter(({ at }) => at > now);
    due.forEach(({ run }) => run());
    const { room, showing, burst } = this;
    const air = this.overlay.root.querySelector<HTMLCanvasElement>('.learn-air')?.getContext('2d');
    if (!room || !air) {
      return;
    }
    air.clearRect(0, 0, room.width, room.height);
    const put = (bits: readonly SignBit[], from: { readonly x: number; readonly y: number }): void =>
      bits.forEach(({ rows, x, y, flipX, flipY }) => {
        const piece = pieceOf(rows);
        air.save();
        air.translate(Math.round(from.x + x - piece.width / 2) + (flipX ? piece.width : 0), Math.round(from.y + y - piece.height / 2) + (flipY ? piece.height : 0));
        air.scale(flipX ? -1 : 1, flipY ? -1 : 1);
        air.drawImage(piece, 0, 0);
        air.restore();
      });
    if (burst) {
      put(burstBits(now - burst.at), this.spotAt(burst.spot));
    }
    if (!showing) {
      return;
    }
    const since = now - showing.at;
    const body = { x: room.stand.x, y: room.stand.y - Math.round(room.stand.tall / 2) };
    const at = this.spotAt(showing.spot);
    const to = { x: at.x - body.x, y: at.y - body.y };
    put(shownBits(showing.move, since, to), body);
    if (!showing.lands && since >= SHOWN_LANDS_MS - 140) {
      showing.lands = true;
      this.lean(to);
      this.nudge(showing.spot, to);
      if (!showing.quiet) {
        audioManager.play(heardOff(showing.move), { loudness: SHOWN_LOUDNESS });
      }
      if (showing.spot === 'new' && this.state.swapped === null) {
        this.whichOfUs();
      }
    }
    if (since >= SHOWN_LANDS_MS + MOVE_AFTER_MS + AGAIN_MS) {
      showing.at = now;
      showing.lands = false;
      showing.quiet = true;
    }
  }

  /** The four of them, one after another, on their toes: the new one is to go where one of them is. */
  private whichOfUs(): void {
    const unit = this.room?.unit ?? 2;
    this.overlay.root.querySelectorAll<HTMLElement>('[data-forget]').forEach((button, index) =>
      button.animate(
        [0, -3, -5, -5, -3, 0].map((y) => ({ translate: `0 ${y * unit}px`, easing: 'steps(1, end)' })),
        { duration: 260, delay: 420 + index * 130 },
      ));
  }

  /** Whoever does it goes a little way with it, as they do in a fight. */
  private lean(to: { readonly x: number; readonly y: number }): void {
    const unit = this.room?.unit ?? 2;
    const far = Math.hypot(to.x, to.y) || 1;
    const by = (much: number): string => `${Math.round((to.x / far) * much) * unit}px ${Math.round((to.y / far) * much) * unit}px`;
    this.overlay.root.querySelector<HTMLElement>('.learn-who > .px-portrait')?.animate(
      [{ translate: '0 0' }, { translate: by(4), offset: 0.3 }, { translate: by(6), offset: 0.5 }, { translate: by(2), offset: 0.8 }, { translate: '0 0' }].map((step) => ({ ...step, easing: 'steps(1, end)' })),
      { duration: 260 },
    );
  }

  /** And the bubble gives as it is hit. */
  private nudge(spot: MoveSpot, to: { readonly x: number; readonly y: number }): void {
    const unit = this.room?.unit ?? 2;
    const far = Math.hypot(to.x, to.y) || 1;
    const by = (much: number): string => `${Math.round((to.x / far) * much) * unit}px ${Math.round((to.y / far) * much) * unit}px`;
    this.overlay.root.querySelector<HTMLElement>(`${spotSelector(spot)}`)?.animate(
      [{ translate: '0 0' }, { translate: by(4) }, { translate: by(2) }, { translate: by(-2) }, { translate: '0 0' }].map((step) => ({ ...step, easing: 'steps(1, end)' })),
      { duration: 240, delay: 140 },
    );
  }

  /** 1, 2, and... poof: it shakes three times and is gone, and whoever forgot it hops. A press goes straight on. */
  private poof(choice: MoveChoice): void {
    if (this.settled) {
      return;
    }
    this.settled = true;
    if (!this.moves()) {
      this.finish(choice);
      return;
    }
    const { root } = this.overlay;
    const unit = this.room?.unit ?? 2;
    root.classList.add('is-over');
    this.showing = undefined;
    const from = performance.now();
    const beats: { at: number; run: () => void }[] = [];
    const after = (ms: number, run: () => void): void => void beats.push({ at: from + ms, run });
    const leaving = root.querySelector<HTMLElement>('[data-incoming]');
    for (const [index, ms] of POOF.shakes.entries()) {
      after(ms, () => {
        audioManager.play('ballShake', { loudness: 0.6 });
        const far = 1 + index;
        leaving?.animate([-far, far, -far, 0].map((x) => ({ translate: `${x * unit}px 0`, easing: 'steps(1, end)' })), { duration: 130 });
      });
    }
    after(POOF.goes, () => {
      if (leaving) {
        leaving.style.visibility = 'hidden';
      }
      this.burst = { spot: 'new', at: performance.now() };
      audioManager.play('moveForgotten');
    });
    after(POOF.hops, () =>
      root.querySelector<HTMLElement>('.learn-who > .px-portrait')?.animate(
        [0, -4, -7, -8, -7, -4, 0, -3, -4, -3, 0].map((y) => ({ translate: `0 ${y * unit}px`, easing: 'steps(1, end)' })),
        { duration: 360 },
      ));
    this.endPoof = () => this.finish(choice);
    after(POOF.over, this.endPoof);
    this.beats = beats;
    this.keepDrawing();
  }
}

const spotOf = (button: HTMLElement): MoveSpot => (button.dataset.forget === undefined ? 'new' : Number(button.dataset.forget));

const DUST: SignRows = ['.ww.', 'wwws', 'wwss', '.ss.'];
const PUFF: SignRows = ['..www..', '.wwwws.', 'wwwwwss', 'wwwwsss', 'wwwssss', '.sssss.', '..sss..'];

/** Where it was: a cloud as big as it, and then a ring of puffs going out, down to their dust. */
function burstBits(since: number): readonly SignBit[] {
  const share = since / 360;
  const ring = (count: number, out: number, rows: SignRows): readonly SignBit[] =>
    Array.from({ length: count }, (_puff, at) => {
      const turn = (at / count) * Math.PI * 2;
      return { rows, x: Math.cos(turn) * out, y: Math.sin(turn) * out - share * 5 };
    });
  if (share < 0 || share >= 1) {
    return [];
  }
  return share < 0.25 ? [...ring(9, 12, PUFF), ...ring(5, 5, PUFF)] : ring(10, 12 + (share - 0.25) ** 0.6 * 18, share < 0.7 ? PUFF : DUST);
}
