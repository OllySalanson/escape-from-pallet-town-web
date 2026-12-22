import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { flowForGame } from '../base/arenaKit';
import { bagRoom, paintBagRoom, type BagRoom } from '../base/bagRoomArt';
import { takeWholePhone } from '../display/wholePhone';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import type { DeploymentFlow } from '../hub/deploymentFlow';
import { touchPlay } from '../input/touchPlay';
import {
  getItemById,
  isCurrency,
  itemCountTag,
  machineForItem,
  parsePieceRef,
  pieceAt,
  pieceRefKey,
  placementOf,
  seatPiece,
  shapeOf,
  stackSizeOf,
  teachFromMachine,
  useFieldItem,
  withoutPiece,
  type GridPacking,
  type GridPieceRef,
  type ItemDefinition,
  type ItemId,
  type PackItemId,
} from '../items';
import { evolutionByStone, type MoveBase, type Pokemon } from '../pokemon';
import { SaveManager, spareAtBase, type RestoredGame } from '../save/SaveManager';
import { awayOnRaid, outOnRaidLine, PACKED_FOR_RAID_LINE } from '../run/raidInFlight';
import { moveChoiceMessage } from '../ui/moveChooser';
import { openMoveChooser } from '../ui/MoveChooserOverlay';
import { MenuOverlay } from '../ui/MenuOverlay';
import { playRefusal, screensMove } from '../ui/menuMotion';
import { cellAt, fromMouse, GridArranging, type ForeignDrop } from '../ui/gridArranging';
import { bagFoot, bagScreen, chestLayout, chestPlaces, type BagPlace, type ChestPlace } from '../ui/bagView';
import { flyAcross } from '../ui/bagFlight';
import { itemIcon } from '../ui/icons';
import { dropAsNewBlock, ghostBody, refusedDrop, seatWithin } from '../ui/thingsDrop';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { pixelScreen } from '../ui/pixelUi';
import { prefersReducedMotion } from '../ui/reducedMotion';
import type { SidePanelView } from '../ui/sidePanel';
import {
  canChoosePupil,
  pupilOutcome,
  pupilVerdict,
  teachBody,
  TEACH_MOMENT_ARMING_MS,
  TEACH_MOMENT_HIT_MS,
  TEACH_MOMENT_MS,
  teachMomentBody,
  teachMomentHitSound,
  type TeachMomentView,
} from '../ui/teachScreen';
import { EVOLVE_MOMENT_ARMING_MS, evolveMomentBody, type EvolveMomentView } from '../ui/evolveMoment';
import { RELEASE_ARMING_MS } from '../ui/spatialFocus';
import { homeUseOf, staysHome, stoneTargetsBody, whereItIsUsed } from '../ui/thingsView';

export interface ThingsSceneData {
  /** Only resume the harbour when this screen paused it. */
  readonly pausedBase: boolean;
  /** The hall's own choices, while the player is in THE RAID ARENA: the bag shown is the one on the rack. */
  readonly flow?: DeploymentFlow;
  /**
   * Asked as the screen closes for TEAM: P, or its board - or U on a piece of
   * gear, which names it, to be given there.
   */
  readonly openTeam?: (give?: string) => void;
  /** Asked as the screen closes for RESCUE, which is the hall's: its board hangs here only when it can be. */
  readonly openRescue?: () => void;
  /** The harbour under the screen. The bag covers it whole, so it is only told it is uncovered. */
  readonly view?: SidePanelView;
  /** Opened at THE CHEST in THE BOLTHOLE rather than on B: what never leaves home is in it too. */
  readonly chest?: boolean;
}

/** One of the player's Pokémon, as a disc or a stone is offered to it, with its id to write back by. */
interface HomePokemon {
  readonly id: string;
  readonly pokemon: Pokemon;
}

type Using =
  | { readonly kind: 'teach'; readonly itemId: string; readonly chosen: number | null }
  | { readonly kind: 'evolve'; readonly itemId: string };

/** The things on the screen, which is all the keys move between: the X and the boards are a pointer's, and have keys of their own. */
const PIECES = '[data-grid-piece]';
const CURSOR_STOPS = `${PIECES}, [data-chest-page]`;
/** Further than this and a finger was not tapping. */
const TAP_SLOP_PX = 10;

/** The control a kind of thing in the chest is, by its id. */
export function stashPieceSelector(itemId: string): string {
  return `[data-grid-piece="cargo:${itemId}"]`;
}

/**
 * BAG, on B anywhere in the harbour, at the hall's rack and at THE CHEST: the
 * pack the player is wearing, hung open, and the chest under it with what could
 * go in (Olly, 22 Dec 2026; `ui/bagView.ts` is what is on it and
 * `base/bagRoomArt.ts` the room). One press puts a thing in or back.
 *
 * What is put in is packed for the next raid, the same choice wherever the
 * screen is opened (`DeploymentFlow`), written (`SaveManager.choosePack`) the
 * moment it is made. A disc is read and a stone used from here, each through
 * `SaveManager.useAtHome`, which loads first. Nothing can be dropped.
 */
export class ThingsScene extends Phaser.Scene implements ProvidesFeedbackContext {
  private overlay: MenuOverlay | undefined;
  private pausedBase = false;
  private hallFlow: DeploymentFlow | undefined;
  private view: SidePanelView | undefined;
  private atHome = false;
  /** What the screen is headed: the chest when opened at it, the bag anywhere else. */
  private title = 'Bag';
  private toTeam: ((give?: string) => void) | undefined;
  private toRescue: (() => void) | undefined;
  private game_: RestoredGame | undefined;
  private flow: DeploymentFlow | undefined;
  private using: Using | null = null;
  private status: string | undefined;
  private arrangingValue: GridArranging | undefined;
  /** Which of the chest's pages is open, when it holds more than it shows at once. */
  private page = 0;
  /** The room as it was last laid out, and for what: laid out again when either changes. */
  private room: BagRoom | undefined;
  private roomFor = '';
  /** The painted room, one canvas kept from draw to draw, and what is painted on it. */
  private backdrop: HTMLCanvasElement | undefined;
  private painted = '';
  /** What is in the air, over everything, kept from draw to draw. */
  private air: HTMLElement | undefined;
  /** The squares something is still on its way to. */
  private readonly landing = new Set<string>();
  /** The picture under the finger or the mouse while a thing is dragged. */
  private carried: HTMLElement | undefined;
  /** Gives the whole phone back to the game and its pad. */
  private givePhoneBack: (() => void) | undefined;
  /** The thing the foot answers for: where it is, and which piece. */
  private hand: { readonly owner: string; readonly key: string } | undefined;
  private pressedAt: { readonly x: number; readonly y: number } | undefined;
  /**
   * The thing a status line was said about, while it is up: moved off it, the
   * line is taken down rather than left answering the thing the cursor is on
   * now (AI playtest, 22 Nov 2026).
   */
  private statusThing: string | undefined;
  private shownStatusThing: string | undefined;
  /** The status line, said along the foot in place of what the thing does. */
  private handSaid: string | undefined;
  /**
   * The moment a stone has just evolved one of the player's Pokémon
   * (`evolveMomentBody`), held until it has been seen and a key ends it, or a
   * disc has just been read to one (`teachMomentBody`), the raid pack's own,
   * which ends itself after `TEACH_MOMENT_MS`. Either is the whole saying: the
   * list it returns to says nothing more, as FireRed's bag says nothing after
   * its evolution scene.
   */
  private moment:
    | ((
        | (EvolveMomentView & { readonly kind: 'evolve' })
        | (TeachMomentView & { readonly kind: 'teach' })
      ) & { readonly itemId: string; readonly openedAt: number })
    | undefined;
  /** The teach moment's hit sound and its end, stopped if a key ends it first. */
  private momentTimers: Phaser.Time.TimerEvent[] = [];
  /**
   * When the question that spends something for good last appeared: the list
   * of who a stone is for, or TEACH once a pupil is chosen. Each is drawn with
   * the cursor already on an answer, so the second press of the double-tap
   * that opened it must not be what answers it (`RELEASE_ARMING_MS`).
   */
  private askedAt = Number.NEGATIVE_INFINITY;
  private readonly saveManager = new SaveManager();

  public constructor() {
    super('things');
  }

  public init(data: ThingsSceneData): void {
    this.overlay = undefined;
    this.pausedBase = data.pausedBase;
    this.hallFlow = data.flow;
    this.view = data.view;
    this.toTeam = data.openTeam;
    this.toRescue = data.openRescue;
    this.atHome = data.chest === true;
    this.title = this.atHome ? 'Chest' : 'Bag';
    this.using = null;
    this.status = undefined;
    this.handSaid = undefined;
    this.moment = undefined;
    this.momentTimers = [];
    this.arrangingValue = undefined;
    this.page = 0;
    this.room = undefined;
    this.roomFor = '';
    this.backdrop = undefined;
    this.painted = '';
    this.air = undefined;
    this.landing.clear();
    this.carried = undefined;
    this.givePhoneBack = undefined;
    this.hand = undefined;
    this.pressedAt = undefined;
    this.askedAt = Number.NEGATIVE_INFINITY;
    this.reload();
    const covered = (): void => this.onCovered();
    const uncovered = (): void => this.onUncovered();
    this.events.on(Phaser.Scenes.Events.PAUSE, covered);
    this.events.on(Phaser.Scenes.Events.RESUME, uncovered);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, covered);
      this.events.off(Phaser.Scenes.Events.RESUME, uncovered);
      this.overlay?.destroy();
      this.overlay = undefined;
      this.takePhone(false);
      this.view?.covers(0);
    });
    recordAction('Opened the bag');
  }

  public create(): void {
    this.overlay = new MenuOverlay(this, 'things-menu pixel-ui wood-floor', (event) => this.onKey(event));
    const { root } = this.overlay;
    root.setAttribute('aria-label', this.title);
    // The foot answers for the thing the cursor is on: written into its own
    // place, never a redraw of the screen under the cursor.
    root.addEventListener('focusin', (event) => {
      const piece = event.target instanceof Element ? event.target.closest<HTMLElement>(PIECES) : null;
      if (piece) {
        this.lookAt(piece);
      }
    });
    // A mouse looks by hovering and moves by dragging (the captain, 28 Nov
    // 2026): its press never takes the cursor, so a click on a thing does
    // nothing, and the foot goes on answering for the last thing it rested on.
    root.addEventListener('pointerdown', (event) => {
      this.pressedAt = { x: event.clientX, y: event.clientY };
      if ((event.target as Element | null)?.closest?.('[data-hand-card], [data-chest-page]') || (fromMouse(event) && (event.target as Element | null)?.closest?.(PIECES))) {
        event.preventDefault();
      }
    });
    // Before the squares hear it: a tap chooses, and a tap on an empty square
    // puts what is chosen there.
    root.addEventListener('click', (event) => this.tapped(event), true);
    root.addEventListener('pointermove', (event) => this.carry(event));
    root.addEventListener('pointerup', () => this.carry(null));
    root.addEventListener('pointercancel', () => this.carry(null));
    this.overlay.stickyPreview = true;
    this.overlay.onPointed = (control) => this.answerPointed(control);
    this.drawnScreen = undefined;
    // The room is laid out for the screen it is on: a window drawn wider, or
    // a phone turned over, lays it out again.
    this.overlay.onMeasure = () => {
      if (this.drawnScreen === 'bag' && this.roomAsked() !== this.roomFor) {
        this.render();
      }
    };
    this.render();
    this.arrive();
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    return [
      { label: 'Screen', value: this.title },
      ...(this.using ? [{ label: 'Using', value: this.using.itemId }] : []),
    ];
  }

  /**
   * Why a disc or a stone cannot be used here on this Pokémon while a raid is
   * out in another window, or undefined when it can: the Pokémon went on it,
   * or the last of the thing was packed for it. That raid's ending writes its
   * own copy of both back (`SaveManager.raidHoldRefusal`).
   */
  private heldByRaid(itemId: string, pokemonId: string, name: string): string | undefined {
    const game = this.saveManager.load() ?? this.game_;
    if (!game) {
      return undefined;
    }
    if (awayOnRaid(game).has(pokemonId)) {
      return outOnRaidLine(name);
    }
    return game.stash.itemCount(itemId) > 0 && spareAtBase(game, itemId) < 1 ? PACKED_FOR_RAID_LINE : undefined;
  }

  /** The vault as it is stored now, and the next raid's pack worked out from it. */
  private reload(): void {
    this.game_ = this.saveManager.load() ?? this.game_;
    if (this.hallFlow && this.game_) {
      this.hallFlow.rebase(this.game_.stash);
    }
    this.flow = this.hallFlow ?? (this.game_ ? flowForGame(this.game_) : undefined);
    // As TEAM does: an empty bench stands the partner on it, so the bag is
    // the one they would carry.
    if (!this.hallFlow) {
      this.flow?.packSomebodyIfBenchEmpty();
    }
  }

  private get homePokemon(): readonly HomePokemon[] {
    const stash = this.game_?.stash;
    if (!stash) {
      return [];
    }
    return stash.listPokemon().map(({ id, pokemon }) => ({ id, pokemon }));
  }

  /** Who a stone is offered to: those it would evolve first, then everybody else, each in the order kept. */
  private stoneTargets(item: ItemDefinition): readonly HomePokemon[] {
    const all = this.homePokemon;
    const able = (one: HomePokemon): boolean => evolutionByStone(one.pokemon.base.id, item.id) !== undefined;
    return [...all.filter(able), ...all.filter((one) => !able(one))];
  }

  /** Who a disc is offered to: those who can learn it first, as the stone's list is. */
  private pupils(item: ItemDefinition): readonly HomePokemon[] {
    const machine = machineForItem(item);
    const all = this.homePokemon;
    if (!machine) {
      return all;
    }
    const able = (one: HomePokemon): boolean => canChoosePupil(pupilVerdict(machine, one.pokemon));
    return [...all.filter(able), ...all.filter((one) => !able(one))];
  }

  /**
   * What is at base and not in the next raid's bag, by id. Money is the
   * title's, and the pack being worn is on the player's back.
   */
  private stashContents(): Readonly<Record<string, number>> {
    const game = this.game_;
    const flow = this.flow;
    if (!game || !flow) {
      return {};
    }
    return Object.fromEntries(
      Object.keys(game.stash.listItems())
        .filter((itemId) => !isCurrency(itemId))
        .map((itemId) => {
          const worn = flow.packItemId === itemId ? 1 : 0;
          return [itemId, spareAtBase(game, itemId) - flow.itemQuantity(itemId as ItemId) - worn] as const;
        })
        .filter(([, quantity]) => quantity > 0),
    );
  }

  /** Which of its screens was drawn last, so drawing the same one again keeps its panes' scroll. */
  private drawnScreen: string | undefined;

  /**
   * What the chest has a place for: what can go on a raid, and at THE CHEST
   * itself what never leaves home as well. The pack on the player's back and
   * whatever is all in the bag keep theirs, so nothing moves up as a thing goes.
   */
  private places(): readonly ChestPlace[] {
    const { flow } = this;
    if (!flow) {
      return [];
    }
    const inBag: Record<string, number> = Object.fromEntries(flow.items.map(({ itemId, quantity }) => [itemId, quantity]));
    if (flow.packItemId) {
      inBag[flow.packItemId] = 1;
    }
    return chestPlaces(this.stashContents(), inBag).filter(({ itemId }) => this.atHome || !staysHome(itemId));
  }

  /** How many places a page of the chest shows: all of them, or all but the one its arrow stands on. */
  private get perPage(): number {
    const shown = this.room ? this.room.columns * this.room.rows : Number.POSITIVE_INFINITY;
    return this.places().length > shown ? Math.max(1, shown - 1) : shown;
  }

  private get pages(): number {
    return Math.max(1, Math.ceil(this.places().length / this.perPage));
  }

  /** The places on the page that is open. */
  private openPlaces(): readonly ChestPlace[] {
    const { perPage } = this;
    return perPage === Number.POSITIVE_INFINITY ? this.places() : this.places().slice(this.page * perPage, (this.page + 1) * perPage);
  }

  /** The chest's squares as the player may take from them. */
  private chestSquares(): GridPacking {
    return chestLayout(this.openPlaces(), this.room?.columns ?? 8, this.room?.rows ?? 3);
  }

  /** The chest, or the bag, as it stands. */
  private packingOf(name: string): GridPacking | null {
    if (name !== 'stash') {
      return this.flow?.bagLayout() ?? null;
    }
    const chest = this.chestSquares();
    const there = new Set(this.openPlaces().filter(({ count }) => count > 0).map(({ itemId }) => itemId));
    return { ...chest, cargo: chest.cargo.filter(({ cargoId }) => there.has(cargoId)) };
  }

  /** Picking up, dragging and putting down, in the bag and between it and the chest. */
  private get arranging(): GridArranging {
    this.arrangingValue ??= new GridArranging({
      packing: (name) => this.packingOf(name),
      commit: (name, arrangement) => {
        // The chest keeps its own order: a thing put back in it is in its place.
        if (name !== 'stash') {
          this.flow?.arrangeBag(arrangement);
          this.keepPack();
        }
        this.render();
      },
      redraw: () => this.render(),
      remove: (name, ref) => {
        if (name === 'pack' && ref.kind === 'item') {
          this.putBack(ref);
        } else {
          audioManager.play('denied');
        }
        return true;
      },
      transfer: (from, to, ref, x, y, rotated) => this.transfer(from, to, ref, x, y, rotated),
      dropAt: (from, to, ref, x, y, rotated) => this.dropAt(from, to, ref, x, y, rotated),
      sound: (kind) => audioManager.play(kind === 'refused' ? 'denied' : kind === 'take' ? 'menuOpen' : 'haulDrop'),
      mouseDragOnly: true,
    });
    return this.arrangingValue;
  }

  /** The kind of thing a piece is, by its key. */
  private thingOf(key: string | undefined): string | undefined {
    const ref = parsePieceRef(key);
    return ref?.kind === 'cargo' ? ref.cargoId : ref?.itemId;
  }

  // -- the room it is all in ----------------------------------------------------------------------------

  /** What the room is laid out for: laid out again when any of it changes. */
  private roomAsked(): string {
    const root = this.overlay?.root;
    const flow = this.flow;
    return JSON.stringify([
      root?.clientWidth || 1200,
      root?.clientHeight || 720,
      globalThis.devicePixelRatio || 1,
      this.scale?.zoom || 3,
      touchPlay(),
      flow?.bagGrid ?? { width: 4, height: 3 },
      this.places().length,
    ]);
  }

  private layOutRoom(): BagRoom {
    const asked = this.roomAsked();
    if (!this.room || asked !== this.roomFor) {
      const [width, height, ratio, world, touch, pack, kinds] = JSON.parse(asked) as [number, number, number, number, boolean, { width: number; height: number }, number];
      this.room = bagRoom({ width, height, ratio, world, touch, pack, kinds });
      this.roomFor = asked;
    }
    return this.room;
  }

  /** The wall, the open pack and the chest, painted when they change and stood behind the things on them. */
  private standRoom(root: HTMLElement, room: BagRoom): void {
    if (typeof document === 'undefined') {
      return;
    }
    this.backdrop ??= Object.assign(document.createElement('canvas'), { className: 'bag-painted' });
    this.air ??= Object.assign(document.createElement('div'), { className: 'bag-air' });
    const pack = this.flow?.packItemId;
    const picture = `${this.roomFor}|${pack}`;
    if (picture !== this.painted) {
      this.painted = picture;
      this.backdrop.width = room.width;
      this.backdrop.height = room.height;
      const context = this.backdrop.getContext('2d');
      const image = context?.createImageData(room.width, room.height);
      if (context && image) {
        paintBagRoom(image.data, room, pack);
        context.putImageData(image, 0, 0);
      }
    }
    const place = `width:${room.width * room.unit}px;height:${room.height * room.unit}px`;
    this.backdrop.style.cssText = place;
    this.air.style.cssText = place;
    root.prepend(this.backdrop);
    root.append(this.air);
  }

  /** It opens: the room comes up out of the dark and everything in it drops the last of the way in. */
  private arrive(): void {
    const root = this.overlay?.root;
    if (!root || typeof root.animate !== 'function' || !screensMove() || prefersReducedMotion()) {
      return;
    }
    const drop = (this.room?.unit ?? 2) * 6;
    [...root.querySelectorAll<HTMLElement>('.bag-painted, .bag-room')].forEach((part) =>
      part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'steps(4, end)' }),
    );
    root
      .querySelectorAll<HTMLElement>('.bag-pack, .bag-chest')
      .forEach((part, index) =>
        part.animate([{ transform: `translateY(${-drop}px)` }, { transform: 'none' }], {
          duration: 150,
          delay: 60 + index * 50,
          easing: 'steps(3, end)',
          fill: 'backwards',
        }),
      );
  }

  /** The bag is worked with a finger on the things themselves, so on a phone it has all of it. */
  private takePhone(take: boolean): void {
    if (take && !this.givePhoneBack && touchPlay()) {
      this.givePhoneBack = takeWholePhone();
    } else if (!take && this.givePhoneBack) {
      const giveBack = this.givePhoneBack;
      this.givePhoneBack = undefined;
      giveBack();
    }
  }

  // -- what the foot says --------------------------------------------------------------------------------

  /**
   * The foot answers for the thing the mouse rests on. Moving off onto nothing,
   * or onto a control that is not a thing, leaves it on the last thing looked
   * at (`MenuOverlay.stickyPreview`).
   */
  private answerPointed(control: HTMLElement | null): boolean {
    // Nor while a press is down: a drag's first move can cross another thing
    // before it takes the one pressed, and the foot then named the Super
    // Potion with a Poké Ball in hand.
    if (this.arranging.held || this.arranging.pressing) {
      return false;
    }
    const piece = control?.closest<HTMLElement>(PIECES);
    if (piece && !this.using && !this.moment) {
      this.lookAt(piece);
    }
    return true;
  }

  /**
   * A screen opened over this one - FEEDBACK, on F - pauses it and stands over
   * its right. The foot answers only for a thing the player can see, so while
   * the screen is covered it says nothing of one outside the chest, and it
   * answers again once it is uncovered. A phone has its pad back meanwhile.
   */
  private onCovered(): void {
    const foot = this.overlay?.root.querySelector<HTMLElement>('[data-hand-card]');
    if (foot && this.hand?.owner !== 'stash') {
      foot.innerHTML = '';
    }
    this.takePhone(false);
  }

  private onUncovered(): void {
    if (this.drawnScreen === 'bag') {
      this.takePhone(true);
      this.showHand();
    }
  }

  /** The thing the foot answers for from now on. */
  private lookAt(piece: HTMLElement): void {
    const key = piece.dataset.gridPiece ?? '';
    const thing = this.thingOf(key);
    if (this.shownStatusThing !== undefined && thing !== this.shownStatusThing) {
      this.shownStatusThing = undefined;
      this.handSaid = undefined;
    }
    this.hand = { owner: piece.dataset.gridOwner ?? 'stash', key };
    this.showHand();
  }

  /** The piece on the screen the foot answers for. */
  private get handPiece(): HTMLElement | null {
    return this.hand ? this.pieceAt(this.hand.key, this.hand.owner) : null;
  }

  private pieceAt(key: string, owner: string): HTMLElement | null {
    return this.overlay?.root.querySelector<HTMLElement>(`[data-grid-owner="${owner}"][data-grid-piece="${key}"]`) ?? null;
  }

  /** The foot for the thing in hand or looked at, and the square it would lie on in the bag. */
  private showHand(): void {
    const root = this.overlay?.root;
    const foot = root?.querySelector<HTMLElement>('[data-hand-card]');
    if (!root || !foot) {
      return;
    }
    const held = this.arranging.held;
    const piece = this.handPiece;
    const itemId = held ? this.thingOf(pieceRefKey(held.ref)) : this.thingOf(this.hand?.key);
    const place: BagPlace = held ? 'carried' : this.hand?.owner === 'pack' ? 'bag' : 'chest';
    foot.innerHTML = bagFoot(itemId, place, {
      count: itemId ? (this.stashContents()[itemId] ?? 0) : 0,
      fits: itemId ? this.landingFor(itemId) !== null : false,
      safe: piece?.classList.contains('is-safe') ?? false,
      canGive: this.toTeam !== undefined,
      touch: touchPlay(),
      said: this.handSaid,
    });
    root.querySelectorAll('.is-looked-at').forEach((each) => each.classList.remove('is-looked-at'));
    piece?.classList.add('is-looked-at');
    this.drawPale(root, place === 'chest' && !this.using ? itemId : undefined);
  }

  /** How many of a thing one press puts in: a stack of it, or what there is. */
  private stackAtHome(itemId: string): number {
    return Math.min(stackSizeOf(itemId), this.stashContents()[itemId] ?? 0);
  }

  /** Where one more of a thing would go in the bag; null when it would not. */
  private landingFor(itemId: string): ReturnType<DeploymentFlow['wouldLand']> {
    return this.flow?.wouldLand(itemId as ItemId, this.stackAtHome(itemId)) ?? null;
  }

  /** The thing the cursor is on, pale, on the square one press would put it: seen before it is pressed. */
  private drawPale(root: HTMLElement, itemId: string | undefined): void {
    root.querySelectorAll('.bag-pale').forEach((each) => each.remove());
    const seat = itemId ? this.landingFor(itemId)?.seat : null;
    const blocks = root.querySelector<HTMLElement>('.bag-squares .px-grid-blocks');
    if (!itemId || !seat || !blocks || typeof document === 'undefined') {
      return;
    }
    const pale = document.createElement('span');
    pale.className = `bag-pale${Math.min(seat.width, seat.height) >= 2 ? ' is-big' : ''}${seat.rotated ? ' is-turned' : ''}`;
    pale.style.cssText = `grid-column:${seat.x + 1}/span ${seat.width};grid-row:${seat.y + 1}/span ${seat.height}`;
    pale.innerHTML = itemIcon(itemId);
    blocks.append(pale);
  }

  // -- drawing it ----------------------------------------------------------------------------------------

  private render(prefer: readonly string[] = []): void {
    const overlay = this.overlay;
    if (!overlay) {
      return;
    }
    if (this.moment) {
      this.leaveRoom();
      this.drawnScreen = 'moment';
      overlay.root.innerHTML = pixelScreen({
        title: this.moment.kind === 'teach' ? 'Teach a move' : this.title,
        body:
          this.moment.kind === 'teach'
            ? teachMomentBody(this.moment, 'Back to your bag.')
            : evolveMomentBody(this.moment, 'Back to your bag.'),
        hints: 'Any key · back to your bag',
      });
      overlay.root.querySelector<HTMLButtonElement>('[data-moment-done]')?.addEventListener('click', () => this.endMoment());
      overlay.refocus('[data-moment-done]');
      return;
    }
    const status = this.status;
    this.status = undefined;
    this.shownStatusThing = status === undefined ? undefined : this.statusThing;
    this.statusThing = undefined;
    const item = this.using ? getItemById(this.using.itemId) : undefined;
    if (item && this.using) {
      this.renderUsing(item, this.using, status);
      return;
    }
    this.renderBag(status, prefer);
  }

  /** Who a disc or a stone is for: a list of the player's Pokémon, in the menus' own look. */
  private renderUsing(item: ItemDefinition, using: Using, status: string | undefined): void {
    const overlay = this.overlay;
    const machine = machineForItem(item);
    if (!overlay || (using.kind === 'teach' && !machine)) {
      return;
    }
    this.leaveRoom();
    this.handSaid = undefined;
    const markup = pixelScreen({
      title: using.kind === 'teach' ? 'Teach a move' : 'Use a stone',
      back: { label: this.title, attribute: 'data-stop' },
      close: { attribute: 'data-close' },
      aside: itemCountTag('money', this.game_ ? spareAtBase(this.game_, 'money') : 0),
      body:
        using.kind === 'teach' && machine
          ? teachBody({
              item,
              machine,
              party: this.pupils(item).map((one) => one.pokemon),
              carried: this.game_?.stash.itemCount(item.id) ?? 0,
              chosen: using.chosen,
              home: true,
            })
          : stoneTargetsBody(
              item,
              this.stoneTargets(item).map(({ pokemon }) => ({ pokemon })),
            ),
      hints:
        using.kind === 'evolve'
          ? 'ARROWS move · ENTER use it · ESC back'
          : using.chosen === null
            ? 'ARROWS move · ENTER choose · ESC back'
            : 'ENTER teach · ESC choose someone else',
      status,
    });
    this.draw(markup, `using:${using.kind}`);
    this.on('[data-close]', () => this.close());
    this.on('[data-stop]', () => this.stopUsing());
    this.on('[data-target]', (button) => this.useStoneOn(Number(button.dataset.target)));
    this.on('[data-pupil]', (button) => this.choosePupil(Number(button.dataset.pupil)));
    this.on('[data-teach]', () => this.teach());
    this.on('[data-teach-cancel]', () => {
      audioManager.play('cancel');
      this.unchoosePupil();
    });
    overlay.refocus(
      '[data-teach]:not([aria-disabled])',
      '[data-pupil]:not([aria-disabled])',
      '[data-target]:not([aria-disabled])',
      '[data-close]',
    );
  }

  /** The bag and the chest. */
  private renderBag(status: string | undefined, prefer: readonly string[]): void {
    const { overlay, flow } = this;
    if (!overlay) {
      return;
    }
    if (!flow) {
      this.leaveRoom();
      this.draw(pixelScreen({ title: this.title, close: { attribute: 'data-close' }, body: '<main class="px-body"><p class="px-empty">There is no saved game.</p></main>', hints: 'ESC back' }), 'none');
      this.on('[data-close]', () => this.close());
      overlay.refocus('[data-close]');
      return;
    }
    const { root } = overlay;
    this.takePhone(true);
    root.classList?.add('is-bag');
    const room = this.layOutRoom();
    root.style?.setProperty('--px', `${room.unit}px`);
    this.page = Math.min(this.page, this.pages - 1);
    const ghosts = { stash: this.arranging.ghostFor('stash'), pack: this.arranging.ghostFor('pack') };
    const markup = bagScreen({
      title: this.title,
      room,
      touch: touchPlay(),
      chest: this.openPlaces(),
      turnsPage: this.pages > 1,
      pack: { name: flow.packName, layout: flow.bagLayout(), safe: flow.securedContents },
      ghosts,
      team: this.toTeam !== undefined,
      rescue: this.toRescue !== undefined,
    });
    this.handSaid = status;
    this.draw(markup, 'bag');
    this.standRoom(root, room);
    for (const key of this.landing) {
      root.querySelector(`[data-grid-piece="${key}"]`)?.classList.add('is-landing');
    }
    overlay.keepCursorIn?.(CURSOR_STOPS);
    this.on('[data-close]', () => this.close());
    this.on('[data-team-open]', () => this.goToTeam());
    this.on('[data-rescue-open]', () => this.goToRescue());
    this.on('[data-chest-page]', () => this.turnPage());
    root.querySelector<HTMLElement>('[data-hand-card]')?.addEventListener('click', (event) => {
      const button = (event.target as Element | null)?.closest<HTMLElement>('[data-hand]');
      if (button) {
        this.handDeed(button.dataset.hand ?? '');
      }
    });
    this.arranging.attach(root);
    // A thing that has just moved is looked at where it went, or where it was.
    if (this.hand && !this.handPiece) {
      this.hand = undefined;
    }
    overlay.refocus(...prefer, '.bag-things .px-grid-block:not(.is-gone)', '.bag-things .px-grid-block', '.bag-squares .px-grid-block', '[data-close]');
    this.showHand();
  }

  /** The same screen drawn again keeps its panes scrolled where they were; another starts at its own top. */
  private draw(markup: string, screen: string): void {
    const overlay = this.overlay;
    if (!overlay) {
      return;
    }
    if (screen === this.drawnScreen) {
      overlay.redraw(markup);
    } else {
      overlay.root.innerHTML = markup;
    }
    this.drawnScreen = screen;
  }

  private on(selector: string, act: (button: HTMLButtonElement) => void): void {
    this.overlay?.root.querySelectorAll<HTMLButtonElement>(selector).forEach((button) => {
      button.onclick = () => act(button);
    });
  }

  /** Out of the bag's room, into a list in the menus' own look: its size, and a phone's pad, again. */
  private leaveRoom(): void {
    const overlay = this.overlay;
    overlay?.root.classList?.remove('is-bag');
    overlay?.root.style?.removeProperty('--px');
    overlay?.keepCursorIn?.(null);
    this.hand = undefined;
    this.landing.clear();
    this.takePhone(false);
  }

  /** The chest's next page, and round to the first again. */
  private turnPage(): void {
    this.page = (this.page + 1) % this.pages;
    audioManager.play('select');
    this.hand = undefined;
    this.render(['[data-chest-page]']);
    this.overlay?.focus('[data-chest-page]');
  }

  /** Opens the chest at the page a kind of thing is on. */
  private openAt(itemId: string): void {
    const index = this.places().findIndex((place) => place.itemId === itemId);
    const { perPage } = this;
    if (index >= 0 && perPage !== Number.POSITIVE_INFINITY) {
      this.page = Math.floor(index / perPage);
    }
  }

  // -- what is done to a thing ---------------------------------------------------------------------------

  /** The one press the foot offers for the thing it names. */
  private act(): boolean {
    const { hand } = this;
    const ref = parsePieceRef(hand?.key);
    if (!hand || !ref) {
      return false;
    }
    if (ref.kind === 'item') {
      this.putBack(ref);
    } else {
      this.packOne(ref.cargoId);
    }
    return true;
  }

  /** What a button along the foot does: the same as its key. */
  private handDeed(deed: string): void {
    const thing = this.thingOf(this.hand?.key);
    if (deed === 'pack' || deed === 'out') {
      this.act();
    } else if (deed === 'use' && thing) {
      this.pressThing(thing);
    } else if (deed === 'turn' || deed === 'drop') {
      this.arranging.handleKey(new KeyboardEvent('keydown', { key: deed === 'turn' ? 'r' : 'Enter' }), this.handPiece);
    }
  }

  /**
   * A finger's tap. On a thing it chooses it, and the foot has the button for
   * it; on an empty square it puts what is chosen there, out of the chest or
   * across the bag; on the chest, with something of the bag's chosen, it puts
   * that back.
   */
  private tapped(event: MouseEvent): void {
    const target = event.target as Element | null;
    const grid = target?.closest?.<HTMLElement>('[data-grid]');
    if (!grid || this.using || this.moment || fromMouse(event) || event.detail === 0) {
      return;
    }
    event.stopPropagation();
    this.arranging.release();
    const from = this.pressedAt;
    if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > TAP_SLOP_PX) {
      return;
    }
    const cell = cellAt(grid, from?.x ?? event.clientX, from?.y ?? event.clientY);
    const name = grid.dataset.grid ?? '';
    const packing = name === 'stash' ? this.chestSquares() : this.packingOf(name);
    const there = cell && packing ? pieceAt(packing, cell.x, cell.y) : null;
    if (there) {
      this.pieceAt(pieceRefKey(there), name)?.focus();
      audioManager.play('select');
      return;
    }
    const chosen = parsePieceRef(this.hand?.key);
    if (!cell || !chosen) {
      return;
    }
    if (name === 'stash') {
      if (chosen.kind === 'item') {
        this.putBack(chosen);
      }
      return;
    }
    this.putOn(chosen, cell);
  }

  /** Puts what is chosen on a square of the bag that was tapped, so that it covers the square. */
  private putOn(chosen: GridPieceRef, cell: { readonly x: number; readonly y: number }): void {
    const { flow } = this;
    const layout = flow?.bagLayout();
    if (!flow || !layout) {
      return;
    }
    const from = this.packingOf(chosen.kind === 'cargo' ? 'stash' : 'pack');
    const standing = from ? placementOf(from, chosen) : null;
    const rotated = chosen.kind === 'item' ? (standing?.rotated ?? false) : false;
    const itemId = chosen.kind === 'cargo' ? chosen.cargoId : chosen.itemId;
    const shape = seatWithin(layout.size, itemId, 0, 0, rotated);
    for (let up = 0; up < shape.height; up += 1) {
      for (let left = 0; left < shape.width; left += 1) {
        const at = { x: cell.x - left, y: cell.y - up, rotated };
        if (at.x < 0 || at.y < 0) {
          continue;
        }
        if (chosen.kind === 'cargo') {
          if (dropAsNewBlock(layout, itemId, 1, at).valid) {
            this.packOne(itemId, at);
            return;
          }
          continue;
        }
        const moved = seatPiece(layout, chosen, at.x, at.y, rotated);
        if (moved) {
          flow.arrangeBag(moved);
          audioManager.play('haulDrop');
          this.keepPack();
          this.render();
          return;
        }
      }
    }
    this.sayNo(this.pieceAt(pieceRefKey(chosen), chosen.kind === 'cargo' ? 'stash' : 'pack'));
  }

  /** The thing under the pointer while it is dragged, a game pixel at a time. */
  private carry(event: PointerEvent | null): void {
    const held = this.arranging.held;
    const air = this.air;
    const itemId = held ? this.thingOf(pieceRefKey(held.ref)) : undefined;
    if (!event || !held || !air || !itemId || typeof document === 'undefined') {
      this.carried?.remove();
      this.carried = undefined;
      return;
    }
    if (!this.carried) {
      const { width, height } = seatWithin({ width: 99, height: 99 }, itemId, 0, 0, held.rotated);
      this.carried = Object.assign(document.createElement('span'), {
        className: `bag-flying is-carried${Math.min(width, height) >= 2 ? ' is-big' : ''}`,
        innerHTML: itemIcon(itemId),
      });
      air.append(this.carried);
      this.showHand();
    }
    const unit = this.room?.unit ?? 2;
    const over = air.getBoundingClientRect();
    const snap = (value: number): number => Math.round(value / unit) * unit;
    // Clear of a fingertip, which is what hid it.
    const lift = fromMouse(event) ? 0 : 18 * unit;
    this.carried.style.transform = `translate(${snap(event.clientX - over.left)}px, ${snap(event.clientY - over.top - lift)}px)`;
    this.carried.classList.toggle('is-turned', held.rotated);
  }

  /** The bag as it stands now, written as the rack writes it. */
  private keepPack(): void {
    const flow = this.flow;
    if (!flow) {
      return;
    }
    this.saveManager.choosePack(flow.packToKeep, flow.leftOut, flow.packedForYou);
    this.saveManager.recordContainerArrangements(flow.bagArrangement, flow.secureArrangement);
    // What RESCUE keeps is remembered as its preference, which is what the
    // next screen fills it from (`secureAutofill.ts`).
    this.saveManager.recordSecurePreference(flow.securePreference);
  }

  /** It will not: whatever it was shakes its head. */
  private sayNo(piece: HTMLElement | null | undefined): void {
    audioManager.play('denied');
    playRefusal(piece);
  }

  /**
   * One stack of a thing out of the chest and into the bag - or, for a pack,
   * the pack itself onto the player's back, with what it has no squares for
   * put back in the chest. Seated where it was let go when it was dragged or
   * tapped there. Returns whether it went.
   */
  private packOne(itemId: string | undefined, at?: { readonly x: number; readonly y: number; readonly rotated: boolean }): boolean {
    const flow = this.flow;
    const item = itemId ? getItemById(itemId) : undefined;
    if (!flow || !item) {
      return false;
    }
    const slot = this.pieceAt(`cargo:${item.id}`, 'stash');
    if (item.effect.type === 'pack') {
      if (!flow.wearPack(item.id as PackItemId)) {
        this.sayNo(slot);
        return false;
      }
      audioManager.play('haulDrop');
      recordAction(`Wore ${item.displayName}`);
      this.keepPack();
      this.openAt(item.id);
      this.render([stashPieceSelector(item.id)]);
      return true;
    }
    const more = this.stackAtHome(item.id);
    if (more <= 0 || staysHome(item.id)) {
      // None left to put in, or it never goes on a raid: its house says so.
      this.sayNo(slot);
      return false;
    }
    const id = item.id as ItemId;
    // Dragged there, it goes on the squares it was let go on or not at all -
    // never somewhere else in the bag (`dropAsNewBlock`), and nothing already
    // in the bag moves to make room for it.
    const drop = at ? dropAsNewBlock(flow.bagLayout(), item.id, 1, at) : undefined;
    if (drop && !drop.valid) {
      audioManager.play('denied');
      return false;
    }
    const seat = drop ?? flow.wouldLand(id, more)?.seat;
    if (!flow.putInBag(id, more)) {
      this.sayNo(this.overlay?.root.querySelector<HTMLElement>('.bag-pack'));
      return false;
    }
    if (drop && at) {
      const layout = flow.bagLayout();
      const blocks = layout.placements.filter((placement) => placement.itemId === item.id).length;
      const seated = seatPiece(layout, { kind: 'item', itemId: item.id, index: blocks - 1 }, drop.x, drop.y, at.rotated);
      if (seated) {
        flow.arrangeBag(seated);
      }
    }
    recordAction(`Packed ${item.displayName}`);
    this.keepPack();
    const from = slot?.getBoundingClientRect?.();
    const landed = seat ? pieceAt(flow.bagLayout(), seat.x, seat.y) : null;
    this.arrivesAt(landed ? pieceRefKey(landed) : undefined, 'pack', item.id, at ? undefined : from, [stashPieceSelector(item.id)]);
    return true;
  }

  /** A thing out of the bag and back in its place in the chest. */
  private putBack(ref: Extract<GridPieceRef, { kind: 'item' }>, dragged = false): void {
    const flow = this.flow;
    const layout = flow?.bagLayout();
    const placement = layout ? placementOf(layout, ref) : null;
    if (!flow || !layout || !placement) {
      return;
    }
    const itemId = ref.itemId as ItemId;
    const from = dragged ? undefined : this.pieceAt(pieceRefKey(ref), 'pack')?.getBoundingClientRect?.();
    // Only the square it stood on empties: nothing else in the bag moves.
    const keep = withoutPiece(layout, ref);
    const quantity = 'quantity' in placement ? placement.quantity : 1;
    if (flow.setItemQuantity(itemId, flow.itemQuantity(itemId) - quantity) !== undefined) {
      this.sayNo(this.handPiece);
      return;
    }
    flow.arrangeBag(keep);
    recordAction(`Put back ${getItemById(itemId)?.displayName ?? itemId}`);
    this.keepPack();
    this.openAt(itemId);
    // The cursor goes on to the next of them, or follows the last one home.
    this.arrivesAt(`cargo:${itemId}`, 'stash', itemId, from, [
      `[data-grid-piece="item:${ref.index}:${itemId}"]`,
      `[data-grid-piece^="item:"][data-grid-piece$=":${itemId}"]`,
      stashPieceSelector(itemId),
    ]);
  }

  /** Draws the screen with a thing where it has gone, and flies it there from where it was. */
  private arrivesAt(key: string | undefined, owner: string, itemId: string, from: DOMRect | undefined, prefer: readonly string[]): void {
    const flies = key !== undefined && from !== undefined && this.air !== undefined;
    if (flies) {
      this.landing.add(key);
    }
    this.render(prefer);
    const land = (): void => {
      if (key !== undefined) {
        this.landing.delete(key);
        const square = this.pieceAt(key, owner);
        square?.classList.remove('is-landing');
        square?.classList.add('is-landed');
      }
      audioManager.play('haulDrop');
    };
    const to = flies ? this.pieceAt(key, owner)?.getBoundingClientRect() : undefined;
    if (!flies || !to || !this.air) {
      land();
      return;
    }
    flyAcross(this.air, itemIcon(itemId), from, to, this.room?.unit ?? 2, land);
  }

  /** A piece let go over the other place: out of the chest it is packed, out of the bag it goes back. */
  private transfer(from: string, to: string, ref: GridPieceRef, x: number, y: number, rotated: boolean): boolean {
    if (from === 'stash' && to === 'pack' && ref.kind === 'cargo') {
      return this.packOne(ref.cargoId, { x, y, rotated });
    }
    if (from === 'pack' && to === 'stash' && ref.kind === 'item') {
      this.putBack(ref, true);
      return true;
    }
    return false;
  }

  /**
   * Where a piece dragged over the other place would land, square by square
   * (`GridArrangingHost.dropAt`), asked on every square the pointer crosses:
   * it changes nothing. Null only for a pack dragged onto the open one, which
   * goes on the player's back - the whole pack is what changes.
   */
  private dropAt(from: string, to: string, ref: GridPieceRef, x: number, y: number, rotated: boolean): ForeignDrop | null {
    const flow = this.flow;
    const target = this.packingOf(to);
    if (!flow || !target) {
      return null;
    }
    const at = { x, y, rotated };
    if (from === 'stash' && to === 'pack' && ref.kind === 'cargo') {
      const item = getItemById(ref.cargoId);
      if (item?.effect.type === 'pack') {
        return null;
      }
      if (!item || staysHome(item.id)) {
        return refusedDrop(target.size, ref.cargoId, at);
      }
      return dropAsNewBlock(target, item.id, Math.max(1, this.stackAtHome(item.id)), at);
    }
    if (from === 'pack' && to === 'stash' && ref.kind === 'item') {
      // It goes to its own place, wherever in the chest it is let go.
      const own = placementOf(this.chestSquares(), { kind: 'cargo', cargoId: ref.itemId });
      const count = (this.stashContents()[ref.itemId] ?? 0) + 1;
      return { x: own?.x ?? x, y: own?.y ?? y, width: 1, height: 1, valid: true, body: ghostBody(ref.itemId, own ? count : 1) };
    }
    const own = this.packingOf(from);
    const shape = own ? shapeOf(own, ref, rotated) : null;
    return { x, y, width: shape?.width ?? 1, height: shape?.height ?? 1, valid: false };
  }

  private onKey(event: KeyboardEvent): void {
    // Any key ends a moment once it has been seen - but not the ENTER that
    // used the stone or read the disc, still held or repeating, nor the one
    // pressed straight after it, or the moment would never be seen at all.
    if (this.moment) {
      event.preventDefault();
      const arming = this.moment.kind === 'teach' ? TEACH_MOMENT_ARMING_MS : EVOLVE_MOMENT_ARMING_MS;
      if (!event.repeat && this.time.now - this.moment.openedAt >= arming) {
        this.endMoment();
      }
      return;
    }
    // The B that opened it, still held, repeats: it must not close it again.
    if (event.repeat && event.key.toLowerCase() === 'b') {
      event.preventDefault();
      return;
    }
    if (!this.using && this.bagKey(event)) {
      event.preventDefault();
      return;
    }
    if (isOverlayDismissKey(event, 'b')) {
      event.preventDefault();
      if (this.using?.kind === 'teach' && this.using.chosen !== null) {
        audioManager.play('cancel');
        this.unchoosePupil();
      } else if (this.using) {
        audioManager.play('cancel');
        this.stopUsing();
      } else {
        this.close();
      }
      return;
    }
    if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  /** A key on the bag itself, for the thing the foot names. Whether it was one of its keys. */
  private bagKey(event: KeyboardEvent): boolean {
    const key = event.key.toLowerCase();
    const focused = typeof document === 'undefined' ? null : document.activeElement;
    const onArrow = focused instanceof HTMLElement && focused.hasAttribute('data-chest-page');
    if (!this.arranging.held) {
      if ((key === 'enter' || key === ' ') && !onArrow) {
        return this.act();
      }
      if (key === 'u') {
        const ref = parsePieceRef(this.hand?.key);
        if (ref?.kind === 'cargo') {
          this.pressThing(ref.cargoId);
        }
        return true;
      }
      if (key === 'p' && this.toTeam) {
        this.goToTeam();
        return true;
      }
    }
    return this.arranging.handleKey(event, this.handPiece ?? focused);
  }

  private pressThing(itemId: string): void {
    const item = getItemById(itemId);
    if (!item || (this.stashContents()[itemId] ?? 0) <= 0) {
      return;
    }
    const use = homeUseOf(item);
    // Gear is given on TEAM, where it is handed to the one chosen.
    if (use === 'give' && this.toTeam) {
      audioManager.play('select');
      this.goToTeam(item.id);
      return;
    }
    if (!use || use === 'give') {
      audioManager.play('denied');
      this.status = `${item.displayName}: ${whereItIsUsed(item)}`;
      this.statusThing = item.id;
      this.render([stashPieceSelector(item.id)]);
      return;
    }
    audioManager.play('select');
    this.using = use === 'teach' ? { kind: 'teach', itemId, chosen: null } : { kind: 'evolve', itemId };
    this.askedAt = this.time.now;
    this.render();
  }


  private stopUsing(): void {
    const was = this.using?.itemId;
    this.using = null;
    this.render(was ? [stashPieceSelector(was)] : []);
  }

  private choosePupil(index: number): void {
    const using = this.using;
    const item = using?.kind === 'teach' ? getItemById(using.itemId) : undefined;
    const machine = item ? machineForItem(item) : undefined;
    const pupil = item ? this.pupils(item)[index] : undefined;
    if (!item || !machine || !pupil) {
      return;
    }
    const held = this.heldByRaid(item.id, pupil.id, pupil.pokemon.name);
    if (held !== undefined) {
      audioManager.play('denied');
      this.status = held;
      this.render([`[data-pupil="${index}"]`]);
      return;
    }
    if (!canChoosePupil(pupilVerdict(machine, pupil.pokemon))) {
      audioManager.play('denied');
      this.status = `${pupil.pokemon.name.toUpperCase()}: ${pupilOutcome(machine, pupil.pokemon)}`;
      this.render([`[data-pupil="${index}"]`]);
      return;
    }
    audioManager.play('select');
    this.using = { kind: 'teach', itemId: item.id, chosen: index };
    this.askedAt = this.time.now;
    this.render(['[data-teach]']);
    requestAnimationFrame(() => this.overlay?.root.querySelector('.teach-pupil.is-selected')?.scrollIntoView({ block: 'nearest' }));
  }

  private unchoosePupil(): void {
    const using = this.using;
    if (using?.kind !== 'teach') {
      return;
    }
    this.using = { ...using, chosen: null };
    this.render(using.chosen === null ? [] : [`[data-pupil="${using.chosen}"]`]);
  }

  /**
   * TEACH: the one press that reads the disc. A free slot learns it there and
   * then; a full moveset asks which move goes, on the move chooser a level-up
   * opens, and only a move actually forgotten writes anything.
   */
  private teach(): void {
    if (this.askedTooRecently()) {
      return;
    }
    const using = this.using;
    const item = using?.kind === 'teach' ? getItemById(using.itemId) : undefined;
    const machine = item ? machineForItem(item) : undefined;
    const pupil = item && using?.kind === 'teach' && using.chosen !== null ? this.pupils(item)[using.chosen] : undefined;
    if (!item || !machine || !pupil) {
      audioManager.play('denied');
      return;
    }
    if (pupilVerdict(machine, pupil.pokemon) !== 'replaces') {
      let message = '';
      const written = this.saveManager.useAtHome(item.id, pupil.id, (stored) => {
        const outcome = teachFromMachine(item, stored);
        message = outcome.kind === 'choose' ? '' : outcome.message;
        return { changed: outcome.kind === 'learned', spent: outcome.kind === 'learned' && outcome.machineIsSpent };
      });
      this.settle(item, pupil.pokemon, written !== undefined, message || `${pupil.pokemon.name.toUpperCase()} could not learn it.`);
      return;
    }
    const move = machine.move;
    openMoveChooser(
      this,
      {
        pokemon: pupil.pokemon,
        incoming: move,
        canDefer: false,
        source: `${machine.number} ${move.name}`,
        spendsSource: !machine.reusable,
        beside: true,
      },
      (choice) => {
        if (choice.kind !== 'forget') {
          this.settle(item, pupil.pokemon, false, moveChoiceMessage(pupil.pokemon.name, move, null));
          return;
        }
        let forgotten: MoveBase | null = null;
        const written = this.saveManager.useAtHome(item.id, pupil.id, (stored) => {
          const outcome = teachFromMachine(item, stored);
          if (outcome.kind !== 'choose') {
            return { changed: false, spent: false };
          }
          forgotten = stored.resolvePendingMove(outcome.move, choice.index)?.forgotten ?? null;
          return { changed: forgotten !== null, spent: forgotten !== null && !machine.reusable };
        });
        this.settle(item, pupil.pokemon, written !== undefined, moveChoiceMessage(pupil.pokemon.name, move, written ? forgotten : null));
      },
    );
  }

  /** A stone on one of the player's Pokémon: it evolves, with the fanfare and the new cry, or nothing is spent. */
  private useStoneOn(index: number): void {
    if (this.askedTooRecently()) {
      return;
    }
    const using = this.using;
    const item = using?.kind === 'evolve' ? getItemById(using.itemId) : undefined;
    const target = item ? this.stoneTargets(item)[index] : undefined;
    if (!item || !target) {
      return;
    }
    const held = this.heldByRaid(item.id, target.id, target.pokemon.name);
    if (held !== undefined) {
      audioManager.play('denied');
      this.status = held;
      this.render([`[data-target="${index}"]`]);
      return;
    }
    let message = '';
    let species: number | undefined;
    let before: { readonly dexId: number; readonly name: string } | undefined;
    let after: { readonly name: string; readonly shiny: boolean } | undefined;
    const written = this.saveManager.useAtHome(item.id, target.id, (stored) => {
      before = { dexId: stored.base.dexId, name: stored.base.name };
      const result = useFieldItem(item, stored);
      message = result.message;
      species = stored.base.dexId;
      after = { name: stored.base.name, shiny: stored.shiny };
      return { changed: result.used, spent: result.used };
    });
    if (!written) {
      audioManager.play('denied');
      this.status = message || `${target.pokemon.name}: it won't have any effect.`;
      this.render([`[data-target="${index}"]`]);
      return;
    }
    audioManager.play('evolved');
    if (species !== undefined) {
      const dexId = species;
      void audioManager.loadCries([dexId]).then(() => audioManager.play('cry', { species: dexId }));
    }
    recordAction(`Used ${item.displayName} at home`);
    this.reload();
    this.using = null;
    if (before && after && species !== undefined) {
      this.moment = {
        kind: 'evolve',
        fromDexId: before.dexId,
        fromName: before.name,
        toDexId: species,
        toName: after.name,
        shiny: after.shiny,
        said: message,
        itemId: item.id,
        openedAt: this.time.now,
      };
      // An evolution waits for a key, with nothing timed to stop.
      this.momentTimers = [];
      this.render();
      return;
    }
    this.status = message;
    this.render([stashPieceSelector(item.id)]);
  }

  /** Whether a press is the second half of the double-tap that asked the question it would answer. */
  private askedTooRecently(): boolean {
    return this.time.now - this.askedAt < RELEASE_ARMING_MS;
  }

  /**
   * Back to the list from the evolution moment, saying nothing: the moment
   * said it. Said again on the card, in the description's place under the
   * cursor, "Congratulations! Your Pikachu evolved into Raichu!" stood under
   * GREAT BALL and its icon, because the stone it was about was used up (the
   * AI-stank hunt, 8 Dec 2026).
   */
  private endMoment(): void {
    const moment = this.moment;
    if (!moment) {
      return;
    }
    this.openAt(moment.itemId);
    this.momentTimers.forEach((timer) => timer.remove(false));
    this.momentTimers = [];
    this.moment = undefined;
    this.status = undefined;
    this.render([stashPieceSelector(moment.itemId)]);
  }

  /**
   * The end of a reading at home. A move learned plays the raid pack's teach
   * moment, and the list after it says nothing: said on the card, "PIKACHU
   * learned IRON TAIL!" stood under the next thing in the chest once the TM was
   * used up (the AI-stank hunt, 9 Dec 2026). Nothing learned is said on the
   * disc's own card, which is still there.
   */
  private settle(item: ItemDefinition, pupil: Pokemon, learned: boolean, message: string): void {
    audioManager.play(learned ? 'heal' : 'denied');
    if (learned) {
      recordAction(`Read ${item.displayName} at home`);
    }
    this.reload();
    this.using = null;
    const machine = machineForItem(item);
    if (learned && machine) {
      this.moment = { kind: 'teach', item, machine, pokemon: pupil, itemId: item.id, openedAt: this.time.now };
      this.momentTimers = [
        this.time.delayedCall(TEACH_MOMENT_HIT_MS, () => audioManager.play(teachMomentHitSound(machine))),
        this.time.delayedCall(TEACH_MOMENT_MS, () => this.endMoment()),
      ];
      this.render();
      return;
    }
    this.status = message;
    this.render([stashPieceSelector(item.id)]);
  }

  /** On to TEAM, where who goes is chosen: this screen closes and the harbour opens that one. */
  private goToTeam(give?: string): void {
    const toTeam = this.toTeam;
    if (!toTeam) {
      return;
    }
    toTeam(give);
    this.close();
  }

  /** On to RESCUE, where who and what comes home is chosen. */
  private goToRescue(): void {
    const toRescue = this.toRescue;
    if (!toRescue) {
      return;
    }
    toRescue();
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
