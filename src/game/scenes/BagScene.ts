import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { packDown, paintPackDown, paintPutDown, type PackDown } from '../base/packDownArt';
import type { GroundTile } from '../base/roomGround';
import { touchPlay } from '../input/touchPlay';
import { PACK_TURN_KEY } from '../input/keyBindings';
import {
  footprintOf,
  getHeldItem,
  isCurrency,
  ItemCategory,
  ITEMS,
  lastBlockOf,
  machineForItem,
  parsePieceRef,
  pieceAt,
  pieceRefKey,
  placementOf,
  teachFromMachine,
  useFieldItem,
  type Bag,
  type GridPieceRef,
  type ItemDefinition,
  type ItemId,
} from '../items';
import type { Pokemon, PokemonParty } from '../pokemon';
import { flyAcross } from '../ui/bagFlight';
import { CarriedThing } from '../ui/carriedThing';
import { EVOLVE_MOMENT_ARMING_MS, evolveMomentScreen, type EvolveMomentView } from '../ui/evolveMoment';
import { soundsEvolved, StoneMoment } from '../ui/StoneMoment';
import { TeachMoment } from '../ui/TeachMoment';
import { fireRedCaps } from '../ui/fireRedCaps';
import { cellAt, fromMouse, GridArranging, seatCovering } from '../ui/gridArranging';
import { itemIcon } from '../ui/icons';
import { KitRoomStage, LOOK_MS } from '../ui/kitRoomStage';
import { pressesTheRail } from '../ui/kitRoomView';
import { MenuDrag, type DragRef, type DropAnswer } from '../ui/menuDrag';
import { bagFocusPreference } from '../ui/menuFocus';
import { playRefusal, screensMove } from '../ui/menuMotion';
import { MenuOverlay } from '../ui/MenuOverlay';
import { moveChoiceMessage } from '../ui/moveChooser';
import { openMoveChooser } from '../ui/MoveChooserOverlay';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import {
  carriedFor,
  findFoot,
  firstTargetFor,
  giveRefusal,
  goesOntoAPokemon,
  letGoRefusal,
  markAt,
  oneFoot,
  packDownScreen,
  reachesFor,
  riderFoot,
  takesItAs,
  thingFoot,
  thingName,
  type GroundThing,
} from '../ui/packDownView';
import { CLOCK_STOPPED, pixelScreen } from '../ui/pixelUi';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { RELEASE_ARMING_MS } from '../ui/spatialFocus';
import { inHandPicture, teamLook } from '../ui/teamView';
import {
  canChoosePupil,
  pupilOutcome,
  pupilVerdict,
  teachBody,
  TEACH_MOMENT_ARMING_MS,
  teachMomentScreen,
  teachMomentHitSound,
  TEACH_MOMENT_HIT_MS,
  TEACH_MOMENT_MS,
  type TeachMomentView,
} from '../ui/teachScreen';

/** The kinds in the order they are reached for: medicine first, and what only rides home last. */
const POCKETS = [
  ItemCategory.Medicine,
  ItemCategory.PokeBall,
  ItemCategory.Held,
  ItemCategory.Pack,
  ItemCategory.Furniture,
  ItemCategory.Wearable,
  ItemCategory.Misc,
] as const;

/** FireRed's own words for the flute played in the field (`gText_PlayedPokeFluteCatchy`, pret/pokefirered `src/strings.c`). */
export const POKE_FLUTE_LINE = 'Played the POKé FLUTE. Now, that\'s a catchy tune!';

/** Said when the pack had to re-seat itself to take a piece of gear back. */
const PACK_RESEATED = 'Your pack re-packed itself to fit it.';

/** What the keys move between: a kind of thing once however many squares it has, whoever rides home, what lies on the ground, and the team. */
const CURSOR_STOPS = '[data-item], [data-grid-piece^="cargo:"], [data-take], [data-ground-page], [data-member]';
/** Further than this and a finger was not tapping. */
const TAP_SLOP_PX = 10;
/** Further than this and a mouse was dragging. */
const CLICK_SLOP_PX = 4;
/** How long somebody takes to step out to the front, and how long health takes to come back. */
const STEP_MS = 160;
const FILL_MS = 320;

/**
 * The Bicycle, as the world it is ridden in sees it: whether the player is on
 * it, and the pack's USE or WALK, which answers null when it was done - and the
 * pack closes, as FireRed's does - or the line to say why not.
 */
export interface BagBike {
  readonly riding: boolean;
  readonly toggle: () => string | null;
}

/** A Repel, as the raid it is sprayed in sees it (`world/repel.ts`): sprayed, or why not. */
export interface BagRepel {
  readonly spray: (item: ItemDefinition) => { readonly used: boolean; readonly message: string };
}

/** One thing still to take where the player stands, and the row of the search it is. */
export interface WaitingFind {
  readonly row: number;
  readonly itemId: ItemId;
  readonly quantity: number;
}

/**
 * What lies where the pack is put down: the cache being gone through, the pile
 * at the player's feet, or what they have put down there themselves. Room is
 * made for something, and the panel that listed it stood under the pack, so
 * what to put down was chosen from memory (a player of many hours, 22 Dec
 * 2026). It lies in front of the bag instead, and goes in from there.
 */
export interface BagFinds {
  /** The cache's name, or the ground. */
  readonly title: string;
  /** What is still there and has come to light. Asked again at every press: a thing put down joins it. */
  readonly left: () => readonly WaitingFind[];
  /**
   * Takes a row's thing, as its number key does in the world. `over` is when
   * there is nothing more to take, or something the world has to say about it.
   */
  readonly take: (row: number) => 'taken' | 'refused' | 'over';
}

export interface BagSceneData {
  readonly bag: Bag;
  readonly party: PokemonParty;
  /** Which half it was opened for: B is the things in the bag, P is the team round it. */
  readonly at?: 'bag' | 'team';
  readonly onItemUsed: () => void;
  /** Told what was put down for good, so the raid's result can name it. */
  readonly onItemDropped?: (itemId: string, quantity: number) => void;
  /** What is not put down whatever is pressed: somebody's thing (`hub/errands.ts`, `somebodysThings`). */
  readonly keeps?: (itemId: string) => boolean;
  /** Absent where nothing can be ridden - the bag is only ever opened in a raid today. */
  readonly bike?: BagBike;
  /** Absent where nothing can be kept away - the bag is only ever opened in a raid today. */
  readonly repel?: BagRepel;
  readonly finds?: BagFinds;
  /** The partner, when it came on this raid: whatever happens to the pack, it comes home. */
  readonly partner?: Pokemon;
  /** The pack on the player's back, whose cloth this is. */
  readonly packItemId?: string;
  /** What the raid clock was stopped at. */
  readonly clock?: string;
  /** The ground they are stood on. */
  readonly ground?: GroundTile;
}

/** What the cursor or the mouse is on, which the foot answers for. */
type Hand =
  | { readonly kind: 'thing'; readonly itemId: string; readonly key?: string }
  | { readonly kind: 'rider'; readonly cargoId: string }
  | { readonly kind: 'find'; readonly row: number }
  | { readonly kind: 'one'; readonly index: number };

const handId = (hand: Hand | undefined): string | undefined =>
  hand && (hand.kind === 'thing' ? `thing:${hand.itemId}` : hand.kind === 'rider' ? `rider:${hand.cargoId}` : hand.kind === 'find' ? `find:${hand.row}` : `one:${hand.index}`);

/** The control for one of them. */
const stopFor = (hand: Hand): string =>
  hand.kind === 'thing'
    ? `[data-item="${hand.itemId}"]`
    : hand.kind === 'rider'
      ? `[data-grid-piece="cargo:${hand.cargoId}"]`
      : hand.kind === 'find'
        ? `[data-take="${hand.row}"]`
        : `[data-member="${hand.index}"]`;

/**
 * PACK and TEAM on a raid (Olly, 22 Dec 2026): the player's own green bag put
 * down open where they stand, with their team round it and the raid clock
 * stopped (`ui/packDownView.ts` is what is on the ground, and
 * `base/packDownArt.ts` the ground). B opens it with the cursor on what would
 * do somebody good, P with it on the team; they are the one place.
 *
 * It is the screen opened with a hunter somewhere on the map, so nothing in it
 * waits to be watched: B, ENTER, ENTER is a POTION in whoever is hurt.
 */
export class BagScene extends Phaser.Scene {
  private bag!: Bag;
  private party!: PokemonParty;
  private onItemUsed!: () => void;
  private onItemDropped?: (itemId: string, quantity: number) => void;
  private keeps?: (itemId: string) => boolean;
  private bike?: BagBike;
  private repel?: BagRepel;
  private finds?: BagFinds;
  private partner?: Pokemon;
  private packItemId?: string;
  private clock?: string;
  private groundTile?: GroundTile;
  /** The half it was opened for, whose key shuts it; the other's goes over to the other half. */
  private door: 'bag' | 'team' = 'bag';
  /** The item held up for one of the team, or the disc whose pupils are listed, if one is. */
  private usingItemId?: string;
  /**
   * The party member chosen to read the disc that is open, before TEACH is
   * pressed. Choosing is not teaching: the card is marked and the bar asks.
   */
  private pupilIndex?: number;
  /**
   * When the question that gives something away last appeared: who an item is
   * for, or TEACH once a pupil is chosen. Each is drawn with the cursor already
   * on an answer, so the second press of the double-tap that opened it must not
   * be what answers it (`RELEASE_ARMING_MS`).
   */
  private askedAt = Number.NEGATIVE_INFINITY;
  /** Said once, along the foot, about what just happened. */
  private status?: string;
  /** What is said there now, until the cursor goes elsewhere. */
  private said?: string;
  /**
   * The thing X put the last of down, until the cursor moves: it has landed on
   * whatever came next, which the player never pointed at. X again does nothing
   * until they do (the overnight retest's key masher, 23 Nov 2026: two X
   * presses put down the last Potion and then every Pokédollar).
   */
  private droppedLastOf?: string;
  /**
   * The moment a disc has just been read (`teachMomentScreen`): the move tried
   * once, on you, for `TEACH_MOMENT_MS` or until any key. It is
   * the whole saying: the pack says nothing of it afterwards.
   */
  private moment?: TeachMomentView & { readonly openedAt: number };
  private momentTimers: Phaser.Time.TimerEvent[] = [];
  /**
   * The moment a stone has just evolved a Pokemon in the party
   * (`evolveMomentBody`), held until it has been seen and a key ends it, so the
   * press after the one that used the stone cannot wipe it unseen.
   */
  private evolving?: EvolveMomentView & { readonly openedAt: number };
  /** It being drawn, where there is a page to draw it on (`feel/stoneMoment.ts`). */
  private stoneMoment: StoneMoment | null = null;
  /** The move being tried on you, the same way (`feel/triedOnYou.ts`). */
  private teachMoment: TeachMoment | null = null;
  private menuOverlay?: MenuOverlay;
  private hand?: Hand;
  /** One of the team is looked at close up. */
  private looking = false;
  /** The room as it was last laid out, and for what: laid out again when either changes. */
  private room?: PackDown;
  private roomFor = '';
  /** Which of what lies there is shown, where more does than the row has room for. */
  private groundPage = 0;
  /** The ground and the bag are drawn, rather than a list or a moment. */
  private onTheGround = false;
  /** Whose health has just been filled, and what it was. */
  private healed?: { readonly index: number; readonly from: number };
  /** Where a finger came down, and what was looked at before it did. */
  private pressedAt?: { readonly x: number; readonly y: number; readonly looked: string | undefined };
  private stageValue?: KitRoomStage;
  private carriedValue?: CarriedThing;
  /**
   * The pack is the player's to lay out here too: a coil of rope found in a
   * wood is the one moment the room in the bag is a decision. These are built
   * on first use rather than as fields, because a Phaser scene is not
   * guaranteed to have been constructed before `init`.
   */
  private arrangingValue: GridArranging | undefined;
  /** A mouse's drags that begin off the squares: a thing off the ground, or one of the team on to another. */
  private dragValue: MenuDrag | undefined;

  private get stage(): KitRoomStage {
    this.stageValue ??= new KitRoomStage();
    return this.stageValue;
  }

  private get carried(): CarriedThing {
    this.carriedValue ??= new CarriedThing();
    return this.carriedValue;
  }

  private get drag(): MenuDrag {
    this.dragValue ??= new MenuDrag({
      accepts: (source, target) => this.dropAnswer(source, target),
      drop: (source, target) => (source.kind === 'find' ? this.takeFind(Number(source.id)) : this.swap(Number(source.id), Number(target.id))),
      start: () => this.holdNothingUp(),
      refuse: (source) => this.sayNo(source.element),
      miss: () => audioManager.play('denied'),
    });
    return this.dragValue;
  }

  private get arranging(): GridArranging {
    this.arrangingValue ??= new GridArranging({
      packing: () => this.bag.layout(),
      commit: (_name, arrangement) => {
        this.bag.arrange(arrangement);
        this.onItemUsed();
        this.render();
      },
      redraw: () => this.render(),
      sound: (kind) => audioManager.play(kind === 'refused' ? 'denied' : kind === 'take' ? 'menuOpen' : 'haulDrop'),
      overElsewhere: (ref, over) => this.heldOver(ref, over),
      letGoElsewhere: (ref, over) => this.letGoOver(ref, over),
      // THE CHEST's mouse rule (the captain, 28 Nov 2026): hover to look, drag to move.
      mouseDragOnly: true,
    });
    return this.arrangingValue;
  }

  public constructor() {
    super('bag');
  }

  public init(data: BagSceneData): void {
    this.bag = data.bag;
    this.party = data.party;
    this.door = data.at ?? 'bag';
    this.onItemUsed = data.onItemUsed;
    this.onItemDropped = data.onItemDropped;
    this.keeps = data.keeps;
    this.bike = data.bike;
    this.repel = data.repel;
    this.finds = data.finds;
    this.partner = data.partner;
    this.packItemId = data.packItemId;
    this.clock = data.clock;
    this.groundTile = data.ground;
    this.droppedLastOf = undefined;
    this.usingItemId = undefined;
    this.pupilIndex = undefined;
    this.askedAt = Number.NEGATIVE_INFINITY;
    this.status = undefined;
    this.said = undefined;
    this.moment = undefined;
    this.momentTimers = [];
    this.evolving = undefined;
    this.stoneMoment = null;
    this.teachMoment = null;
    this.hand = undefined;
    this.looking = false;
    this.room = undefined;
    this.roomFor = '';
    this.groundPage = 0;
    this.onTheGround = false;
    this.healed = undefined;
    this.pressedAt = undefined;
    this.stageValue = undefined;
    this.carriedValue = undefined;
    this.arranging.release();
  }

  public create(): void {
    const overlay = new MenuOverlay(this, 'bag-menu raid-pack pixel-ui wood-floor', (event) => this.handleKey(event));
    this.menuOverlay = overlay;
    const { root } = overlay;
    root.setAttribute('aria-label', 'Raid Pack');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    // Before the squares hear it, so what was looked at before a finger came down is known.
    root.addEventListener(
      'pointerdown',
      (event) => {
        this.pressedAt = { x: event.clientX, y: event.clientY, looked: handId(this.hand) };
      },
      true,
    );
    root.addEventListener('pointerdown', (event) => {
      // A mouse looks by hovering: its press never takes the cursor, and a button along the foot never does.
      const target = event.target as Element | null;
      if (target?.closest?.('[data-hand-card], [data-look]') || (fromMouse(event) && target?.closest?.(CURSOR_STOPS))) {
        event.preventDefault();
      }
    });
    root.addEventListener('click', (event) => this.tapped(event), true);
    root.addEventListener('pointermove', (event) => this.carry(event));
    root.addEventListener('pointerup', () => this.carry(null));
    root.addEventListener('pointercancel', () => this.carry(null));
    overlay.stickyPreview = true;
    overlay.pointerRests = LOOK_MS;
    overlay.onPointed = (control) => this.answerPointed(control);
    // Laid out for the window it is in: one drawn wider, or a phone turned over, lays it out again.
    overlay.onMeasure = () => {
      if (this.onTheGround && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    // FEEDBACK, opened over it, pauses it: a phone has its pad back meanwhile.
    const covered = (): void => this.stage.takePhone(false);
    const uncovered = (): void => {
      if (this.onTheGround) {
        this.stage.takePhone(true);
      }
    };
    this.events.on(Phaser.Scenes.Events.PAUSE, covered);
    this.events.on(Phaser.Scenes.Events.RESUME, uncovered);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, covered);
      this.events.off(Phaser.Scenes.Events.RESUME, uncovered);
      this.stage.takePhone(false);
    });
    this.dragValue?.forget();
    this.drag.attach(root);
    this.render(this.opensOn());
    this.stage.putDown(root, this.room?.unit ?? 2, () => audioManager.play('haulDrop'));
  }

  /** Where the cursor is as it opens: on the first of the team for P, on what would do somebody good for B. */
  private opensOn(): readonly string[] {
    const reached = this.door === 'bag' ? reachesFor(this.carriedKinds, this.party.pokemon) : undefined;
    return reached ? [`[data-item="${reached}"]`] : this.door === 'team' ? ['[data-member="0"]'] : [];
  }

  // -- the keys --------------------------------------------------------------------------------------------

  private handleKey(event: KeyboardEvent): void {
    // Any key ends the moment after a disc is read - but not the key that read
    // it, still held or repeating, or the moment would never be seen.
    if (this.moment) {
      event.preventDefault();
      if (!event.repeat && this.time.now - this.moment.openedAt >= TEACH_MOMENT_ARMING_MS) {
        this.endMoment();
      }
      return;
    }
    if (this.evolving) {
      event.preventDefault();
      if (!event.repeat && (this.stoneMoment || this.time.now - this.evolving.openedAt >= EVOLVE_MOMENT_ARMING_MS)) {
        this.pressEvolving();
      }
      return;
    }
    const key = event.key.toLowerCase();
    // The B or P that opened it, still held, repeats: it must not close it again.
    if (event.repeat && (key === 'b' || key === 'p')) {
      event.preventDefault();
      return;
    }
    if (this.looking) {
      this.keyUpClose(event, key);
      return;
    }
    if (this.teaching) {
      this.keyOnTheList(event);
      return;
    }
    if (pressesTheRail(event.key) || this.onTheArrow(event.key)) {
      return;
    }
    if (!this.usingItemId && this.packKey(event, key)) {
      event.preventDefault();
      return;
    }
    if (key === 'enter' || key === ' ') {
      event.preventDefault();
      if (!event.repeat) {
        this.act();
      }
      return;
    }
    if (isOverlayDismissKey(event, 'b', 'p')) {
      event.preventDefault();
      this.stepBack(key);
      return;
    }
    if (this.menuOverlay?.moveCursor(event.key)) {
      event.preventDefault();
      this.droppedLastOf = undefined;
    }
  }

  /** ENTER or SPACE on the arrow to the rest of what lies there, which presses it as it does any button. */
  private onTheArrow(key: string): boolean {
    return (key === 'Enter' || key === ' ') && typeof document !== 'undefined' && document.activeElement?.matches?.('[data-ground-page]') === true;
  }

  /** A key for the thing the foot names, with nothing held up for anybody. Whether it was one of them. */
  private packKey(event: KeyboardEvent, key: string): boolean {
    // A piece in the player's hand owns the arrow keys, R, ENTER and ESC: ESC
    // puts it back where it came from rather than shutting the bag on it.
    if (this.arranging.handleKey(event, this.handElement)) {
      return true;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return false;
    }
    if (key === PACK_TURN_KEY.toLowerCase()) {
      audioManager.play('denied');
      return true;
    }
    if (key === 'x' && !event.repeat && (this.arranging.held || this.hand?.kind === 'thing')) {
      // Never while a piece is in the player's hand: it answers rather than being a dead key.
      if (this.arranging.held || this.hand?.kind !== 'thing') {
        audioManager.play('denied');
      } else {
        this.dropByKey(this.hand.itemId);
      }
      return true;
    }
    if (key === 'e' && this.hand?.kind === 'one') {
      this.lookCloser();
      return true;
    }
    return false;
  }

  /**
   * ESC, B or P: nobody is being given anything any more, or it is shut - by
   * ESC, or by the key that opened it. The other half's key goes over there.
   */
  private stepBack(key: string): void {
    if (this.usingItemId) {
      audioManager.play('cancel');
      this.stopUsing();
      return;
    }
    const half = key === 'b' ? 'bag' : key === 'p' ? 'team' : this.door;
    if (half === this.door) {
      this.close();
      return;
    }
    this.door = half;
    audioManager.play('select');
    this.menuOverlay?.focus(...this.opensOn(), '[data-item]', '[data-close]');
  }

  /** The list of who could learn a disc: a screen of its own, and its own keys. */
  private keyOnTheList(event: KeyboardEvent): void {
    if (isOverlayDismissKey(event, 'b')) {
      event.preventDefault();
      audioManager.play('cancel');
      if (this.pupilIndex !== undefined) {
        this.unchoosePupil();
      } else {
        this.stopUsing();
      }
      return;
    }
    if (this.menuOverlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  // -- what is looked at ----------------------------------------------------------------------------------

  /** What a control is, or a square of the bag: which thing, who, or what on the ground. */
  private handOf(target: EventTarget | null): Hand | undefined {
    const at = (target as Element | null)?.closest?.<HTMLElement>('[data-member], [data-take], [data-grid-piece]');
    if (!at) {
      return undefined;
    }
    if (at.dataset.member !== undefined) {
      return { kind: 'one', index: Number(at.dataset.member) };
    }
    if (at.dataset.take !== undefined) {
      return { kind: 'find', row: Number(at.dataset.take) };
    }
    const ref = parsePieceRef(at.dataset.gridPiece);
    return ref?.kind === 'cargo' ? { kind: 'rider', cargoId: ref.cargoId } : ref ? { kind: 'thing', itemId: ref.itemId, key: at.dataset.gridPiece } : undefined;
  }

  private lookedAt(target: EventTarget | null): void {
    const hand = this.onTheGround ? this.handOf(target) : undefined;
    if (hand) {
      this.lookAt(hand);
    }
  }

  /** The foot answers for this from now on. */
  private lookAt(hand: Hand): void {
    if (handId(hand) !== handId(this.hand)) {
      this.said = undefined;
    }
    this.hand = hand;
    this.showHand();
  }

  /**
   * The foot answers for what the mouse rests on; moving off on to nothing
   * leaves it on the last thing looked at (`MenuOverlay.stickyPreview`). With a
   * thing held up, only somebody to give it to is an answer.
   */
  private answerPointed(control: HTMLElement | null): boolean {
    // Nor while a press is down: a drag's first move can cross another thing before it takes the one pressed.
    if (!this.onTheGround || this.looking || this.arranging.held || this.arranging.pressing || this.drag.dragging) {
      return false;
    }
    const hand = this.handOf(control);
    if (hand && (!this.usingItemId || hand.kind === 'one')) {
      this.droppedLastOf = undefined;
      this.lookAt(hand);
    }
    return true;
  }

  /** The foot, the gold corners round what it is about, and over whoever is chosen what they would have. */
  private showHand(): void {
    const root = this.menuOverlay?.root;
    const foot = root?.querySelector<HTMLElement>('[data-hand-card]');
    if (!root || !foot) {
      return;
    }
    const { hand, room } = this;
    foot.innerHTML = this.footFor(hand);
    root.querySelectorAll('.is-looked-at').forEach((each) => each.classList.remove('is-looked-at'));
    if (hand?.kind === 'thing') {
      // However many squares of the bag it has, all of them.
      root.querySelectorAll<HTMLElement>('[data-grid-piece]').forEach((block) => {
        const ref = parsePieceRef(block.dataset.gridPiece);
        block.classList.toggle('is-looked-at', ref?.kind === 'item' && ref.itemId === hand.itemId);
      });
    } else if (hand) {
      root.querySelector(stopFor(hand))?.classList?.add('is-looked-at');
    }
    const mark = root.querySelector<HTMLElement>('[data-mark]');
    const pokemon = hand?.kind === 'one' ? this.party.pokemon[hand.index] : undefined;
    if (mark?.style) {
      mark.hidden = !pokemon || !room;
      mark.style.cssText = pokemon && room && hand?.kind === 'one' ? markAt(room, hand.index, pokemon.base.dexId) : '';
      mark.innerHTML = this.usingItemId ? inHandPicture({ kind: 'gift', itemId: this.usingItemId }, () => undefined) : '';
    }
  }

  private footFor(hand: Hand | undefined): string {
    const touch = touchPlay();
    const said = this.said;
    if (hand?.kind === 'one') {
      const pokemon = this.party.pokemon[hand.index];
      return pokemon ? oneFoot(pokemon, { index: hand.index, giving: this.usingItem, touch, said }) : '';
    }
    if (hand?.kind === 'find') {
      const thing = this.groundThings().find(({ row }) => row === hand.row);
      return thing ? findFoot(thing, { touch, said }) : '';
    }
    if (hand?.kind === 'rider') {
      const piece = this.bag.layout().cargo.find(({ cargoId }) => cargoId === hand.cargoId);
      return piece ? riderFoot(piece.name, { touch, said }) : '';
    }
    const item = hand ? this.itemById(hand.itemId) : undefined;
    return item ? thingFoot(item, { count: this.bag.count(item.id), team: this.party.pokemon, riding: this.bike?.riding, kept: this.keeps?.(item.id), touch, said }) : '';
  }

  /** The element for what the foot is about: the very block looked at, or its kind's first. */
  private get handElement(): HTMLElement | null {
    const { hand } = this;
    const root = this.menuOverlay?.root;
    if (!hand || !root) {
      return null;
    }
    const block = hand.kind === 'thing' && hand.key ? root.querySelector<HTMLElement>(`[data-grid-piece="${hand.key}"]`) : null;
    return block ?? root.querySelector<HTMLElement>(stopFor(hand));
  }

  // -- drawing it -----------------------------------------------------------------------------------------

  /** What the room is laid out for: laid out again when any of it changes. */
  private roomAsked(): string {
    const root = this.menuOverlay?.root;
    return JSON.stringify([
      root?.clientWidth || 1200,
      root?.clientHeight || 720,
      globalThis.devicePixelRatio || 1,
      this.scale?.zoom || 3,
      touchPlay(),
      this.bag.layout().size,
      this.party.pokemon.length,
    ]);
  }

  private layOutRoom(): PackDown {
    const asked = this.roomAsked();
    if (!this.room || asked !== this.roomFor) {
      const [width, height, ratio, world, touch, pack, team] = JSON.parse(asked) as [number, number, number, number, boolean, { width: number; height: number }, number];
      this.room = packDown({ width, height, ratio, world, touch, pack, team });
      this.roomFor = asked;
    }
    return this.room;
  }

  /** Everything lying in front of the bag. */
  private groundThings(): readonly GroundThing[] {
    return (this.finds?.left() ?? []).map(({ row, itemId, quantity }) => ({ row, item: ITEMS[itemId], quantity, fits: this.bag.wouldTakeFind(itemId) }));
  }

  /**
   * `prefer` is where the cursor should land when the control it was on has
   * gone - the last Potion used up, the choosing over. The cursor is otherwise
   * put straight back where it was.
   */
  private render(prefer: readonly string[] = []): void {
    const status = this.status;
    this.status = undefined;
    const using = this.usingItem;
    if (this.moment || this.evolving || (using && machineForItem(using))) {
      this.said = undefined;
      this.renderList(status);
      return;
    }
    this.said = status;
    this.renderGround(prefer);
  }

  /** The bag on the ground, and everybody round it. */
  private renderGround(prefer: readonly string[]): void {
    const overlay = this.menuOverlay!;
    const { root } = overlay;
    const things = this.groundThings();
    this.stage.takePhone(true);
    this.onTheGround = true;
    const room = this.layOutRoom();
    const places = room.columns;
    const each = things.length > places ? places - 1 : places;
    this.groundPage = Math.min(this.groundPage ?? 0, Math.max(0, Math.ceil(things.length / each) - 1));
    const using = this.usingItem;
    root.innerHTML = packDownScreen({
      room,
      touch: touchPlay(),
      clock: this.clock,
      layout: this.bag.layout(),
      ghost: this.arranging.ghostFor('pack'),
      team: this.party.pokemon,
      partner: this.partner,
      healed: this.healed?.index,
      groundName: this.finds?.title,
      ground: things.slice(this.groundPage * each, (this.groundPage + 1) * each),
      turnsGround: things.length > each,
      giving: using,
    });
    const { packItemId, groundTile } = this;
    this.stage.stand(
      root,
      room,
      this.roomFor,
      (into, over) => paintPackDown(into, { ...room, ...over }, groundTile),
      (into, over) => paintPutDown(into, { ...room, ...over }, packItemId),
    );
    this.on('[data-close]', () => (this.looking ? this.lookAway() : this.close()));
    this.on('[data-ground-page]', () => this.turnGround());
    this.on('[data-take]', (button) => this.takeFind(Number(button.dataset.take)));
    this.on('[data-member]', (button) => this.pressOne(Number(button.dataset.member)));
    root.querySelector<HTMLElement>('[data-hand-card]')?.addEventListener?.('click', (event) => {
      const button = (event.target as Element | null)?.closest<HTMLElement>('[data-hand]');
      if (button) {
        this.handDeed(button.dataset.hand ?? '');
      }
    });
    this.arranging.attach(root);
    // Choosing who has a thing, the keys go along the team and nowhere else.
    overlay.keepCursorIn(using ? '[data-target]' : CURSOR_STOPS);
    // What the foot is about is where the cursor is: there is the one, whether a key, a finger or a mouse put it there.
    const before = this.hand && this.stillThere(this.hand) ? this.hand : undefined;
    this.hand = this.handAmong(prefer) ?? before ?? this.handAmong(bagFocusPreference({ choosingPokemon: Boolean(using) }));
    overlay.focus(this.hand ? stopFor(this.hand) : '[data-close]');
    this.drag.refresh();
    this.showHand();
    this.showLook();
  }

  /** The first of these there is on the screen as it is now drawn. */
  private handAmong(selectors: readonly string[]): Hand | undefined {
    for (const selector of selectors) {
      const hand = this.handOf(this.menuOverlay?.root.querySelector(selector) ?? null);
      if (hand) {
        return hand;
      }
    }
    return undefined;
  }

  /** Whether what the foot was about is still there to be about. */
  private stillThere(hand: Hand): boolean {
    if (this.usingItemId) {
      return hand.kind === 'one';
    }
    return hand.kind === 'thing' ? this.bag.count(hand.itemId) > 0 : hand.kind === 'one' ? hand.index < this.party.pokemon.length : hand.kind === 'rider' || this.groundThings().some(({ row }) => row === hand.row);
  }

  /** Out of the bag, into one of the menus' own screens: who could learn a disc, or a moment to be watched. */
  private renderList(status: string | undefined): void {
    const overlay = this.menuOverlay!;
    const { root } = overlay;
    this.onTheGround = false;
    this.stage.leave(root);
    overlay.keepCursorIn(null);
    if (this.moment || this.evolving) {
      const hints = 'Any key · back to the pack';
      root.innerHTML = this.moment
        ? teachMomentScreen(this.moment, { title: 'Teach a move', aside: CLOCK_STOPPED, back: 'Back to the pack.', hints })
        : evolveMomentScreen(this.evolving!, { title: 'Raid Pack', aside: CLOCK_STOPPED, back: 'Back to the pack.', hints });
      this.stoneMoment?.stand(root);
      this.teachMoment?.stand(root);
      root.querySelector<HTMLButtonElement>('[data-moment-done]')!.onclick = () => (this.moment ? this.endMoment() : this.pressEvolving());
      overlay.refocus('[data-moment-done]');
      return;
    }
    const using = this.usingItem!;
    root.innerHTML = pixelScreen({
      title: 'Teach a move',
      back: { label: 'Pack', attribute: 'data-teach-back' },
      close: { attribute: 'data-close' },
      aside: CLOCK_STOPPED,
      body: teachBody({
        item: using,
        machine: machineForItem(using)!,
        party: this.party.pokemon,
        carried: this.bag.count(using.id),
        chosen: this.pupilIndex ?? null,
      }),
      hints: this.pupilIndex === undefined ? 'ARROWS move · ENTER choose · ESC back' : 'ENTER teach · ESC choose someone else',
      status,
    });
    this.on('[data-close]', () => this.close());
    this.on('[data-pupil]', (button) => this.choosePupil(Number(button.dataset.pupil)));
    this.on('[data-teach]', () => this.teachPupil());
    this.on('[data-teach-cancel]', () => {
      audioManager.play('cancel');
      this.unchoosePupil();
    });
    this.on('[data-teach-back]', () => {
      audioManager.play('cancel');
      this.stopUsing();
    });
    overlay.refocus(...bagFocusPreference({ choosingPokemon: true, teaching: true }));
  }

  private on(selector: string, act: (button: HTMLButtonElement) => void): void {
    this.menuOverlay?.root.querySelectorAll<HTMLButtonElement>(selector).forEach((button) => {
      button.onclick = () => act(button);
    });
  }

  private turnGround(): void {
    this.groundPage += 1;
    const places = this.room?.columns ?? 1;
    if (this.groundPage * Math.max(1, places - 1) >= this.groundThings().length) {
      this.groundPage = 0;
    }
    audioManager.play('select');
    this.render();
    this.menuOverlay?.focus('[data-ground-page]');
  }

  // -- by finger and by mouse -----------------------------------------------------------------------------

  /**
   * A finger's tap. On anything not looked at it looks, and the foot has the
   * press for it; on what is looked at already it is that press, so PACK and
   * two taps is a POTION given. On an empty square it puts the thing looked at
   * there. What lies on the ground goes in at once, and with a thing held up
   * whoever is tapped has it.
   */
  private tapped(event: MouseEvent): void {
    const target = event.target as Element | null;
    if (!this.onTheGround || target?.closest?.('[data-look], [data-hand-card]')) {
      return;
    }
    if (event.detail === 0) {
      this.pressedByNoHand(event);
      return;
    }
    const pressed = this.pressedAt;
    this.pressedAt = undefined;
    if (fromMouse(event)) {
      this.clicked(event, pressed);
      return;
    }
    // A press no finger made (a program's) has nothing before it but the cursor it put there.
    const looked = pressed ? pressed.looked : handId(this.hand);
    const grid = target?.closest?.<HTMLElement>('[data-grid]');
    if (!grid) {
      const hand = this.handOf(target);
      if (hand?.kind === 'one' && !this.usingItemId && looked !== handId(hand)) {
        event.preventDefault();
        event.stopPropagation();
        this.choose(hand);
      }
      return;
    }
    event.stopPropagation();
    this.arranging.release();
    if (this.usingItemId) {
      // Not for any of them, after all.
      audioManager.play('cancel');
      this.stopUsing();
      return;
    }
    if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > TAP_SLOP_PX) {
      return;
    }
    const cell = pressed ? cellAt(grid, pressed.x, pressed.y) : null;
    const there = cell ? pieceAt(this.bag.layout(), cell.x, cell.y) : null;
    const hand = there ? this.handOf(this.blockOf(there)) : pressed ? undefined : this.handOf(target);
    if (hand) {
      // Pointed at, even where the cursor was already.
      this.droppedLastOf = undefined;
    }
    if (hand && looked === handId(hand)) {
      this.hand = hand;
      this.act();
    } else if (hand) {
      this.choose(hand);
    } else if (cell) {
      this.putOn(cell);
    }
  }

  /** A press with no finger or mouse behind it, as a screen reader's is: the thing's own, with nothing to look at first. */
  private pressedByNoHand(event: MouseEvent): void {
    const hand = (event.target as Element | null)?.closest?.('[data-grid]') ? this.handOf(event.target) : undefined;
    if (!hand) {
      return;
    }
    event.stopPropagation();
    this.droppedLastOf = undefined;
    this.holdNothingUp();
    this.hand = hand;
    this.act();
  }

  /** A mouse's click on a thing in the bag, which hovering has looked at already: its press, unless the button came up at the end of a drag. */
  private clicked(event: MouseEvent, pressed: { readonly x: number; readonly y: number } | undefined): void {
    const hand = (event.target as Element | null)?.closest?.('[data-grid]') ? this.handOf(event.target) : undefined;
    if (!hand || !pressed || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > CLICK_SLOP_PX) {
      return;
    }
    if (this.usingItemId) {
      audioManager.play('cancel');
      this.stopUsing();
      return;
    }
    this.droppedLastOf = undefined;
    this.hand = hand;
    this.act();
  }

  /** The cursor goes to it, and the foot is about it. */
  private choose(hand: Hand): void {
    this.droppedLastOf = undefined;
    this.menuOverlay?.focus(stopFor(hand));
    this.lookAt(hand);
    audioManager.play('select');
  }

  private blockOf(ref: GridPieceRef): HTMLElement | null {
    return this.menuOverlay?.root.querySelector<HTMLElement>(`[data-grid-piece="${pieceRefKey(ref)}"]`) ?? null;
  }

  /** The thing looked at, stood on a square of the bag that was tapped. */
  private putOn(cell: { readonly x: number; readonly y: number }): void {
    const ref = parsePieceRef(this.handElement?.dataset.gridPiece);
    const moved = ref ? seatCovering(this.bag.layout(), ref, cell) : null;
    if (!moved) {
      this.sayNo(this.handElement);
      return;
    }
    this.bag.arrange(moved);
    this.onItemUsed();
    audioManager.play('haulDrop');
    this.render();
  }

  /** The picture of a thing under the pointer while it is dragged. */
  private carry(event: PointerEvent | null): void {
    const held = this.arranging.held;
    const itemId = held?.ref.kind === 'item' ? held.ref.itemId : undefined;
    const { width, height } = footprintOf(itemId ?? '');
    const thing = held && itemId ? { itemId, rotated: held.rotated, big: Math.min(width, height) >= 2 } : undefined;
    if (this.carried.follow(event, thing, this.stage.air, this.room?.unit ?? 2) && itemId) {
      this.holdNothingUp();
      this.lookAt({ kind: 'thing', itemId });
    }
    if (!event || !held) {
      this.lightNobody();
    }
  }

  /** Something is being carried or picked up: whatever was held up for one of them is not any more. */
  private holdNothingUp(): void {
    if (this.usingItemId) {
      this.usingItemId = undefined;
      this.render();
    }
  }

  private lightNobody(): void {
    const root = this.menuOverlay?.root;
    root?.classList?.remove('is-over-somebody');
    root?.querySelectorAll('.team-one, .pack-ground').forEach((each) => each.classList.remove('is-no', 'is-drag-over'));
  }

  /** A piece out of the bag is held over whatever is not the bag: whoever would have it steps up, and whoever would not is dimmed. */
  private heldOver(ref: GridPieceRef, over: Element | null): void {
    const root = this.menuOverlay?.root;
    const item = ref.kind === 'item' ? this.itemById(ref.itemId) : undefined;
    if (!root || !item) {
      return;
    }
    const one = over?.closest<HTMLElement>('[data-member]') ?? null;
    const ground = this.keeps?.(item.id) ? null : (over?.closest<HTMLElement>('[data-pack-ground], [data-take]') ?? null);
    root.classList.toggle('is-over-somebody', one !== null || ground !== null);
    root.querySelectorAll<HTMLElement>('[data-member]').forEach((each) => {
      const pokemon = this.party.pokemon[Number(each.dataset.member)];
      const takes = pokemon !== undefined && goesOntoAPokemon(item) && giveRefusal(item, pokemon) === null;
      each.classList.toggle('is-no', !takes);
      each.classList.toggle('is-drag-over', takes && each === one);
    });
    root.querySelector('[data-pack-ground]')?.classList.toggle('is-drag-over', ground !== null);
  }

  /** It is let go there: given to them, or put down on the ground. */
  private letGoOver(ref: GridPieceRef, over: Element): boolean {
    this.lightNobody();
    const item = ref.kind === 'item' ? this.itemById(ref.itemId) : undefined;
    if (!item || ref.kind !== 'item') {
      return false;
    }
    const one = over.closest<HTMLElement>('[data-member]');
    if (one) {
      return this.giveByHand(item, Number(one.dataset.member));
    }
    if (!this.keeps?.(item.id) && over.closest('[data-pack-ground], [data-take]')) {
      const placement = placementOf(this.bag.layout(), ref);
      this.dropOne(item.id, placement && 'quantity' in placement ? placement.quantity : undefined);
      return true;
    }
    return false;
  }

  /** Let go on somebody, which is the deed itself. A disc only chooses the pupil and asks, because reading it cannot be undone. */
  private giveByHand(item: ItemDefinition, index: number): boolean {
    const pokemon = this.party.pokemon[index];
    if (!pokemon || !goesOntoAPokemon(item)) {
      return false;
    }
    const machine = machineForItem(item);
    const why = machine
      ? canChoosePupil(pupilVerdict(machine, pokemon))
        ? null
        : `${pokemon.name.toUpperCase()}: ${pupilOutcome(machine, pokemon)}`
      : letGoRefusal(item, pokemon);
    if (why !== null) {
      audioManager.play('denied');
      this.status = why;
      this.render();
      return true;
    }
    this.usingItemId = item.id;
    if (machine) {
      this.choosePupil(index);
    } else {
      this.giveTo(index, true);
    }
    return true;
  }

  /** What a place says to a thing off the ground, or to one of the team, held over it by a mouse. */
  private dropAnswer(source: DragRef, target: DragRef): DropAnswer | null {
    if (source.kind === 'find') {
      const find = this.groundThings().find(({ row }) => row === Number(source.id));
      return find && target.kind === 'pack' ? { ok: find.fits } : null;
    }
    if (source.kind !== 'member' || target.kind !== 'member' || source.id === target.id) {
      return null;
    }
    // Whoever would be put first has to be able to stand.
    const [from, to] = [Number(source.id), Number(target.id)];
    const first = from === 0 ? this.party.pokemon[to] : to === 0 ? this.party.pokemon[from] : undefined;
    return { ok: !first?.isFainted };
  }

  // -- what one press does --------------------------------------------------------------------------------

  /** ENTER, or the big button along the foot: whatever the foot says. */
  private act(): void {
    const { hand } = this;
    if (hand?.kind === 'one') {
      if (this.usingItemId) {
        this.giveTo(hand.index);
      } else if (hand.index === 0) {
        this.lookCloser();
      } else {
        this.goFirst(hand.index);
      }
    } else if (hand?.kind === 'find') {
      this.takeFind(hand.row);
    } else if (hand?.kind === 'thing') {
      this.pressItem(hand.itemId);
    } else if (hand) {
      this.sayNo(this.handElement);
    }
  }

  /** One of the team pressed by a finger or a mouse, which has chosen them by pressing. */
  private pressOne(index: number): void {
    this.hand = { kind: 'one', index };
    this.act();
  }

  /** What a button along the foot does: the same as its key. */
  private handDeed(deed: string): void {
    const { hand } = this;
    if (deed === 'act') {
      this.act();
    } else if (deed === 'drop' && hand?.kind === 'thing') {
      this.dropByKey(hand.itemId);
    } else if (deed === 'turn') {
      this.arranging.handleKey(new KeyboardEvent('keydown', { key: PACK_TURN_KEY }), this.handElement);
    } else if (deed === 'look') {
      this.lookCloser();
    } else if (deed === 'back') {
      audioManager.play('cancel');
      this.stopUsing();
    }
  }

  /** It will not: whatever it was shakes its head. */
  private sayNo(piece: HTMLElement | null | undefined): void {
    audioManager.play('denied');
    playRefusal(piece);
  }

  /** A thing's own press: held up for one of them, done there and then, or no. */
  private pressItem(itemId: string): void {
    const item = this.itemById(itemId);
    if (!item) {
      return;
    }
    if (item.effect.type === 'flute') {
      audioManager.play('pokeFlute');
      this.status = POKE_FLUTE_LINE;
      this.render();
      return;
    }
    if (item.effect.type === 'bike') {
      this.rideOrWalk();
      return;
    }
    if (item.effect.type === 'repel') {
      this.spray(item);
      return;
    }
    // Spent somewhere else, as its own line along the foot says, or no use to anybody here.
    if (carriedFor(item) !== null || (!machineForItem(item) && this.party.pokemon.every((pokemon) => giveRefusal(item, pokemon) !== null))) {
      this.sayNo(this.handElement);
      return;
    }
    this.usingItemId = itemId;
    this.askedAt = this.time.now;
    this.status = undefined;
    const first = firstTargetFor(this.party.pokemon, item);
    audioManager.play('select');
    this.render(first === undefined ? [] : [`[data-target="${first}"]`]);
  }

  private stopUsing(): void {
    const wasUsing = this.usingItemId;
    this.usingItemId = undefined;
    this.pupilIndex = undefined;
    this.status = undefined;
    this.hand = undefined;
    this.render(wasUsing ? [`[data-item="${wasUsing}"]`] : []);
  }

  /** `byDrop`: let go on the Pokémon by hand, which is the deed itself rather than a second press. */
  private giveTo(index: number, byDrop = false): void {
    if (!byDrop && this.askedTooRecently()) {
      return;
    }
    const target = this.party.pokemon[index];
    const item = this.usingItem;
    if (!target || !item) {
      return;
    }
    if (takesItAs(item, target) === 'hold') {
      this.giveGear(item, index, byDrop);
      return;
    }
    // Asked for by the press rather than let go there: it stays held up for somebody it is for.
    if (!byDrop && giveRefusal(item, target) !== null) {
      this.sayNo(this.menuOverlay?.root.querySelector<HTMLElement>(`[data-member="${index}"]`));
      return;
    }
    const before = { id: target.base.id, dexId: target.base.dexId, name: target.base.name, hp: target.currentHp };
    const from = byDrop ? undefined : this.boxOf(item.id);
    const result = useFieldItem(item, target);
    // An evolution sounds as it does in a fight (`BattleScene.finishEvolution`), once it has happened.
    if (!result.used || item.effect.type !== 'evolution-stone') {
      audioManager.play(result.used ? 'heal' : 'denied');
    }
    if (result.used) {
      this.spend(item);
    }
    this.usingItemId = undefined;
    if (result.used && item.effect.type === 'evolution-stone') {
      this.evolving = {
        fromId: before.id,
        fromDexId: before.dexId,
        fromName: before.name,
        toDexId: target.base.dexId,
        toName: target.base.name,
        shiny: target.shiny,
        said: result.message,
        itemId: item.id,
        openedAt: this.time.now,
      };
      this.stoneMoment = StoneMoment.of(this, this.evolving, prefersReducedMotion());
      if (!this.stoneMoment) {
        soundsEvolved(target.base.dexId);
      }
      this.render();
      return;
    }
    this.status = result.message;
    this.healed = result.used && target.currentHp !== before.hp ? { index, from: before.hp } : undefined;
    this.hand = undefined;
    // The next one, if there is another; else whoever has just had it, who is what the line is about.
    this.render([`[data-item="${item.id}"]`, `[data-member="${index}"]`]);
    if (result.used) {
      this.goesTo(item.id, from, index);
    }
    this.healed = undefined;
  }

  /**
   * Puts a piece out of the bag on a Pokémon. Whatever it was holding comes back
   * into the bag, so the swap is refused, with nothing changed, when the bag
   * has no room for it even with the given piece out.
   */
  private giveGear(item: ItemDefinition, index: number, byDrop = false): void {
    const pokemon = this.party.pokemon[index];
    if (!pokemon || pokemon.heldItemId === item.id) {
      this.sayNo(this.menuOverlay?.root.querySelector<HTMLElement>(`[data-member="${index}"]`));
      return;
    }
    const from = byDrop ? undefined : this.boxOf(item.id);
    if (!this.bag.remove(item.id, 1)) {
      return;
    }
    const holding = pokemon.heldItemId;
    const back = holding ? this.bag.takeFind(holding, 1) : 'seated';
    this.usingItemId = undefined;
    this.hand = undefined;
    if (back === 'refused') {
      this.bag.add(item.id, 1);
      this.refuseForRoom(holding!);
      return;
    }
    pokemon.giveHeldItem(item.id);
    this.onItemUsed();
    audioManager.play('confirm');
    this.status = back === 'reseated' ? PACK_RESEATED : undefined;
    this.render([`[data-member="${index}"]`]);
    this.goesTo(item.id, from, index);
  }

  /**
   * Takes a Pokemon's gear back into the pack, or leaves it where it is when
   * the pack has no room: gear comes off a boss once per save, and the pack
   * refusing it used to destroy it.
   */
  private takeGear(index: number): void {
    const pokemon = this.party.pokemon[index];
    const holding = pokemon?.heldItemId;
    if (!pokemon || !holding) {
      return;
    }
    const taken = this.bag.takeFind(holding, 1);
    if (taken === 'refused') {
      this.looking = false;
      this.refuseForRoom(holding);
      return;
    }
    pokemon.takeHeldItem();
    this.onItemUsed();
    audioManager.play('haulDrop');
    this.status = taken === 'reseated' ? PACK_RESEATED : undefined;
    this.render();
  }

  /** The pack had no room for a piece coming off a Pokemon, so it stays on. */
  private refuseForRoom(itemId: string): void {
    audioManager.play('denied');
    this.status = `No room in the bag for the ${fireRedCaps(getHeldItem(itemId)?.displayName ?? itemId)}. Drop something first.`;
    this.render();
  }

  /** Somebody goes out first now: they step up into the ring, and whoever was in it takes their place. */
  private goFirst(index: number): void {
    if (this.party.pokemon[index]?.isFainted) {
      this.sayNo(this.menuOverlay?.root.querySelector<HTMLElement>(`[data-member="${index}"]`));
      return;
    }
    this.swap(index, 0);
  }

  private swap(from: number, to: number): void {
    const stood = this.whereTheyStand();
    if (!this.party.swapPokemon(from, to)) {
      audioManager.play('denied');
      return;
    }
    audioManager.play('confirm');
    this.onItemUsed();
    this.hand = { kind: 'one', index: to };
    this.render([`[data-member="${to}"]`]);
    this.stepAcross(stood);
  }

  /** Takes one of the finds: it hops in, the squares it lands on light up, and the cursor stays among what is left. */
  private takeFind(row: number): void {
    const find = this.finds?.left().find((each) => each.row === row);
    if (!this.finds || !find) {
      return;
    }
    this.holdNothingUp();
    const from = this.boxAt(`[data-take="${row}"]`);
    const answer = this.finds.take(row);
    if (answer === 'over') {
      this.close();
      return;
    }
    if (answer === 'refused') {
      this.status = `No room for the ${fireRedCaps(ITEMS[find.itemId].displayName)} yet.`;
      this.render([`[data-take="${row}"]`]);
      this.sayNo(this.menuOverlay?.root.querySelector<HTMLElement>(`[data-take="${row}"]`));
      return;
    }
    this.hand = undefined;
    this.render([`[data-take="${row}"]`, '[data-take]', `[data-item="${find.itemId}"]`]);
    const { placements } = this.bag.layout();
    const last = placements.map(({ itemId }) => itemId).lastIndexOf(find.itemId);
    const landed = last < 0 ? null : pieceAt(this.bag.layout(), placements[last].x, placements[last].y);
    this.lands(find.itemId, from, landed ? this.blockOf(landed) : null);
  }

  /**
   * USE or WALK on the Bicycle: done, and the pack closes onto the world with
   * the player on it or off it, as FireRed's does - or refused, and said here.
   */
  private rideOrWalk(): void {
    const refusal = this.bike ? this.bike.toggle() : "There's nowhere to ride it.";
    if (refusal !== null) {
      audioManager.play('denied');
      this.status = refusal;
      this.render();
      return;
    }
    this.scene.stop();
    this.scene.resume('world');
  }

  /** A Repel's own press: sprayed and spent, or refused and kept. */
  private spray(item: ItemDefinition): void {
    const result = this.repel?.spray(item) ?? { used: false, message: "There's nothing to keep away here." };
    audioManager.play(result.used ? 'repelSpray' : 'denied');
    if (result.used) {
      this.spend(item);
    }
    this.status = result.message;
    this.render();
  }

  /** Takes one of an item out of the pack. */
  private spend(item: ItemDefinition): void {
    this.bag.remove(item.id);
    this.onItemUsed();
  }

  /**
   * X on the thing the foot names - unless X has just put the last of something
   * down, and the cursor is on one the player has not pointed at since
   * (`droppedLastOf`). Somebody's thing shakes its head and stays.
   */
  private dropByKey(itemId: string): void {
    if (this.keeps?.(itemId)) {
      this.sayNo(this.handElement);
      return;
    }
    if (this.droppedLastOf !== undefined) {
      audioManager.play('denied');
      this.status = `That was the last ${this.droppedLastOf}.`;
      this.render([`[data-item="${itemId}"]`]);
      return;
    }
    const item = this.itemById(itemId);
    this.dropOne(itemId);
    if (item && this.bag.count(itemId) === 0) {
      this.droppedLastOf = isCurrency(itemId) ? 'of your money' : thingName(item);
    }
  }

  /**
   * Puts one of a thing on the ground in front of the bag - a part-filled
   * bundle of money (`lastBlockOf`), or as many as were carried there by hand -
   * where it lies for the rest of the raid, and one press picks it up again.
   */
  private dropOne(itemId: string, amount?: number): void {
    const item = this.itemById(itemId);
    const quantity = item ? (amount ?? lastBlockOf(item.id, this.bag.count(item.id))) : 0;
    const from = amount === undefined ? this.boxOf(itemId) : undefined;
    if (!item || !this.bag.remove(item.id, quantity)) {
      return;
    }
    audioManager.play('menuClose');
    this.onItemDropped?.(item.id, quantity);
    this.onItemUsed();
    this.render([`[data-item="${item.id}"]`]);
    this.lands(item.id, from, this.menuOverlay?.root.querySelector<HTMLElement>(`[data-take][data-kind="${item.id}"]`) ?? null);
  }

  // -- it moves -------------------------------------------------------------------------------------------

  private boxAt(selector: string): DOMRect | undefined {
    return this.menuOverlay?.root.querySelector<HTMLElement>(selector)?.getBoundingClientRect?.();
  }

  /** Where a kind of thing is in the bag now. */
  private boxOf(itemId: string): DOMRect | undefined {
    return this.boxAt(`[data-item="${itemId}"]`);
  }

  /** A thing hops across to where it has gone, which is empty until it is there. */
  private lands(itemId: string, from: DOMRect | undefined, square: HTMLElement | null): void {
    const { air } = this.stage;
    const to = square?.getBoundingClientRect?.();
    if (!air || !from || !to || !square) {
      return;
    }
    square.classList.add('is-landing');
    flyAcross(air, itemIcon(itemId), from, to, this.room?.unit ?? 2, () => {
      square.classList.remove('is-landing');
      square.classList.add('is-landed');
    });
  }

  /** A thing hops out of the bag to whoever has it now, and their health comes back. */
  private goesTo(itemId: string, from: DOMRect | undefined, index: number): void {
    const root = this.menuOverlay?.root;
    const one = root?.querySelector<HTMLElement>(`[data-member="${index}"]`);
    const { air } = this.stage;
    const { healed, room } = this;
    if (!one || typeof one.animate !== 'function' || !screensMove() || prefersReducedMotion()) {
      return;
    }
    const unit = room?.unit ?? 2;
    const portrait = one.querySelector<HTMLElement>('.px-portrait');
    const wait = from && air ? 240 : 0;
    if (healed) {
      const pokemon = this.party.pokemon[index];
      root!.querySelectorAll<HTMLElement>(`[data-member="${index}"] .px-hp-fill, [data-hand-card] .px-hp-fill`).forEach((bar) => {
        const full = bar.parentElement?.getBoundingClientRect().width ?? 0;
        const now = bar.getBoundingClientRect().width;
        const was = Math.max(unit, Math.min(now, (full * healed.from) / Math.max(1, pokemon.maxHp)));
        bar.animate([{ width: `${was}px` }, { width: `${now}px` }], { duration: FILL_MS, delay: wait, easing: `steps(${Math.max(2, Math.round((now - was) / unit))}, end)`, fill: 'backwards' });
      });
    }
    const hop = (): void => {
      portrait?.animate(
        [0, -4, -6, -4, 0, -2, 0].map((y) => ({ translate: `0 ${y * unit}px`, easing: 'steps(1, end)' })),
        { duration: 240 },
      );
    };
    const box = portrait?.getBoundingClientRect();
    if (from && air && box) {
      flyAcross(air, itemIcon(itemId), from, box, unit, hop);
    } else {
      hop();
    }
  }

  /** Where each of the team is drawn now. */
  private whereTheyStand(): ReadonlyMap<Pokemon, DOMRect> {
    const stood = new Map<Pokemon, DOMRect>();
    this.party.pokemon.forEach((pokemon, index) => {
      const box = this.boxAt(`[data-member="${index}"]`);
      if (box) {
        stood.set(pokemon, box);
      }
    });
    return stood;
  }

  /** Whoever stands somewhere else now is seen to go there. */
  private stepAcross(stood: ReadonlyMap<Pokemon, DOMRect>): void {
    if (!screensMove() || prefersReducedMotion()) {
      return;
    }
    const unit = this.room?.unit ?? 2;
    const snap = (value: number): number => Math.round(value / unit) * unit;
    this.party.pokemon.forEach((pokemon, index) => {
      const one = this.menuOverlay?.root.querySelector<HTMLElement>(`[data-member="${index}"]`);
      const was = stood.get(pokemon);
      const now = one?.getBoundingClientRect?.();
      if (!one?.animate || !was || !now || (was.left === now.left && was.top === now.top)) {
        return;
      }
      const [x, y] = [was.left - now.left, was.top - now.top];
      one.animate(
        Array.from({ length: 7 }, (_, step) => {
          const left = 1 - step / 6;
          return { translate: `${snap(x * left)}px ${snap(y * left - Math.sin(Math.PI * left) * 8 * unit)}px`, easing: 'steps(1, end)' };
        }),
        { duration: STEP_MS },
      );
    });
  }

  // -- a closer look --------------------------------------------------------------------------------------

  /** Whoever the foot is about comes up close, with their figures and their moves. */
  private lookCloser(): void {
    if (this.hand?.kind !== 'one' || this.usingItemId) {
      return;
    }
    this.looking = true;
    audioManager.play('menuOpen');
    this.showLook();
  }

  private lookAway(): void {
    this.looking = false;
    audioManager.play('cancel');
    this.showLook();
  }

  private showLook(): void {
    const root = this.menuOverlay?.root;
    root?.querySelector('[data-look]')?.remove?.();
    const pokemon = this.looking && this.hand?.kind === 'one' ? this.party.pokemon[this.hand.index] : undefined;
    const ground = root?.querySelector('.kit-room');
    if (!pokemon || !ground) {
      this.looking = false;
      return;
    }
    const big = this.room !== undefined && (!this.room.stackedFoot || this.room.height >= 390);
    ground.insertAdjacentHTML('beforeend', teamLook({ id: `${this.hand?.kind === 'one' ? this.hand.index : 0}`, pokemon, safe: pokemon === this.partner }, { touch: touchPlay(), big }));
    this.on('[data-look-deed]', () => this.hand?.kind === 'one' && this.takeGear(this.hand.index));
    root?.querySelector<HTMLElement>('[data-look]')?.addEventListener('click', (event) => {
      if (!(event.target as Element | null)?.closest('.team-look-card')) {
        this.lookAway();
      }
    });
    this.menuOverlay?.remeasure?.();
  }

  /** The keys while somebody is up close: T takes back what they hold, the arrows go along the team, and anything that leaves leaves. */
  private keyUpClose(event: KeyboardEvent, key: string): void {
    const { hand } = this;
    const by = key === 'arrowright' || key === 'arrowdown' ? 1 : key === 'arrowleft' || key === 'arrowup' ? -1 : 0;
    if (isOverlayDismissKey(event, 'b', 'p', 'e', 'enter', ' ')) {
      event.preventDefault();
      if (!event.repeat) {
        this.lookAway();
      }
    } else if (key === 't' && hand?.kind === 'one') {
      event.preventDefault();
      this.takeGear(hand.index);
    } else if (by !== 0 && hand?.kind === 'one') {
      event.preventDefault();
      const { length } = this.party.pokemon;
      const next: Hand = { kind: 'one', index: (hand.index + by + length) % length };
      audioManager.play('select');
      this.menuOverlay?.focus(stopFor(next));
      this.lookAt(next);
      this.showLook();
    }
  }

  // -- a disc ---------------------------------------------------------------------------------------------

  /** A disc is up, and who could learn it is listed. */
  private get teaching(): boolean {
    const item = this.usingItem;
    return item !== undefined && machineForItem(item) !== undefined;
  }

  /**
   * ENTER or a click on a party member's card: marks them as the one to learn
   * the disc and asks, rather than reading it. A card that cannot read it says
   * why and chooses nothing.
   */
  private choosePupil(index: number): void {
    const item = this.usingItem;
    const machine = item ? machineForItem(item) : undefined;
    const pokemon = this.party.pokemon[index];
    if (!machine || !pokemon) {
      return;
    }
    if (!canChoosePupil(pupilVerdict(machine, pokemon))) {
      audioManager.play('denied');
      this.status = `${pokemon.name.toUpperCase()}: ${pupilOutcome(machine, pokemon)}`;
      this.render();
      return;
    }
    audioManager.play('select');
    this.pupilIndex = index;
    this.askedAt = this.time.now;
    this.render();
    // The next thing to press is TEACH, so the cursor goes there; the card
    // stays marked and in view, and the bar says who and what.
    this.menuOverlay?.focus('[data-teach]');
    requestAnimationFrame(() =>
      this.menuOverlay?.root.querySelector('.teach-pupil.is-selected')?.scrollIntoView({ block: 'nearest' }),
    );
  }

  /** Cancel: nobody is chosen, and the cursor goes back to the card that was. */
  private unchoosePupil(): void {
    const was = this.pupilIndex;
    this.pupilIndex = undefined;
    this.status = undefined;
    this.render();
    if (was !== undefined) {
      this.menuOverlay?.focus(`[data-pupil="${was}"]`);
    }
  }

  /** TEACH: the one press that reads the disc. */
  private teachPupil(): void {
    if (this.askedTooRecently()) {
      return;
    }
    const item = this.usingItem;
    const target = this.pupilIndex === undefined ? undefined : this.party.pokemon[this.pupilIndex];
    if (!item || !target) {
      audioManager.play('denied');
      return;
    }
    this.readMachine(item, target);
  }

  /** Whether a press is the second half of the double-tap that asked the question it would answer. */
  private askedTooRecently(): boolean {
    return this.time.now - this.askedAt < RELEASE_ARMING_MS;
  }

  /** A press or a tap on it: it goes to the end of itself first. */
  private pressEvolving(): void {
    if (!this.stoneMoment || this.stoneMoment.press()) {
      this.endEvolving();
    }
  }

  /** Back to the pack from the evolution moment, saying nothing, as at home. */
  private endEvolving(): void {
    const evolving = this.evolving;
    if (!evolving) {
      return;
    }
    this.evolving = undefined;
    this.stoneMoment?.destroy();
    this.stoneMoment = null;
    // The moment said it: said again here it stood under whatever the cursor lands on once the stone is gone.
    this.status = undefined;
    this.hand = undefined;
    this.render(this.bag.count(evolving.itemId) > 0 ? [`[data-item="${evolving.itemId}"]`] : []);
  }

  /**
   * Reads a disc to one Pokemon.
   *
   * The rule is `teachFromMachine`; all this adds is the screen the third
   * answer needs. A full moveset opens the move chooser from PR #118 - the same
   * one a level-up opens, because it was written against a Pokemon and a move
   * for exactly this - with no "decide later" on offer: the disc is in your hand
   * now, and a queued move riding home with nothing spent would be a TM used up
   * by a decision the player never made. Nothing is spent unless a move is
   * actually learned, so backing out of the chooser leaves the disc in the pack.
   */
  private readMachine(item: ItemDefinition, target: Pokemon): void {
    const outcome = teachFromMachine(item, target);
    if (outcome.kind !== 'choose') {
      this.settleTeaching(item, target, outcome.kind === 'learned', outcome.machineIsSpent, outcome.message);
      return;
    }
    const source = `${outcome.machine.number} ${outcome.move.name}`;
    openMoveChooser(this, { pokemon: target, incoming: outcome.move, canDefer: false, source, spendsSource: !outcome.machine.reusable }, (choice) => {
      const result = target.resolvePendingMove(
        outcome.move,
        choice.kind === 'forget' ? choice.index : null,
      );
      const forgotten = result?.forgotten ?? null;
      this.settleTeaching(
        item,
        target,
        forgotten !== null,
        forgotten !== null && !outcome.machine.reusable,
        moveChoiceMessage(target.name, outcome.move, forgotten),
      );
    }, { ground: this.groundTile });
  }

  /**
   * The end of a reading, whichever way it went. The disc leaves the pack only
   * when a move was learned *and* the machine is used up by it, so an HM and a
   * refusal both leave the pack as it was.
   */
  private settleTeaching(item: ItemDefinition, target: Pokemon, learned: boolean, spend: boolean, message: string): void {
    audioManager.play(learned ? 'heal' : 'denied');
    if (spend) {
      this.spend(item);
    } else if (learned) {
      this.onItemUsed();
    }
    this.usingItemId = undefined;
    this.pupilIndex = undefined;
    this.hand = undefined;
    const machine = machineForItem(item);
    if (learned && machine) {
      this.startMoment({ item, machine, pokemon: target });
      return;
    }
    this.status = message;
    this.render([`[data-item="${item.id}"]`]);
  }

  /**
   * The disc is read: the move is tried once, on you, for two
   * seconds, then the pack again. Nothing in it
   * spends anything or costs the raid clock - the world is paused under the
   * pack - and any key cuts it short.
   */
  private startMoment(view: TeachMomentView): void {
    this.moment = { ...view, openedAt: this.time.now };
    this.teachMoment = TeachMoment.of(this, view.machine, prefersReducedMotion());
    this.momentTimers = [
      // Drawn, it sounds for itself.
      ...(this.teachMoment ? [] : [this.time.delayedCall(TEACH_MOMENT_HIT_MS, () => audioManager.play(teachMomentHitSound(view.machine)))]),
      this.time.delayedCall(TEACH_MOMENT_MS, () => this.endMoment()),
    ];
    this.render();
  }

  private endMoment(): void {
    const moment = this.moment;
    if (!moment) {
      return;
    }
    this.momentTimers.forEach((timer) => timer.remove(false));
    this.momentTimers = [];
    this.moment = undefined;
    this.teachMoment?.destroy();
    this.teachMoment = null;
    // Said again here it stood under whatever the cursor lands on once the disc is used up, as a stone's did.
    this.status = undefined;
    const itemId = moment.item.id;
    this.render(this.bag.count(itemId) > 0 ? [`[data-item="${itemId}"]`] : []);
  }

  private close(): void {
    this.dragValue?.forget();
    audioManager.play('menuClose');
    this.scene.stop();
    this.scene.resume('world');
  }

  private get carriedKinds(): readonly ItemDefinition[] {
    return POCKETS.flatMap((pocket) => this.bag.itemsInCategory(pocket));
  }

  private itemById(itemId: string): ItemDefinition | undefined {
    return this.carriedKinds.find((item) => item.id === itemId);
  }

  private get usingItem(): ItemDefinition | undefined {
    return this.usingItemId === undefined ? undefined : this.itemById(this.usingItemId);
  }}
