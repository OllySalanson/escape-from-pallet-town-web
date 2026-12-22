import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { flowForGame } from '../base/arenaKit';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import type { DeploymentFlow } from '../hub/deploymentFlow';
import {
  arrangementOf,
  footprintOf,
  getItemById,
  gridCells,
  isFoundOnly,
  isCurrency,
  itemCountTag,
  machineForItem,
  placementOf,
  seatPiece,
  shapeOf,
  withoutPiece,
  stackSizeOf,
  teachFromMachine,
  useFieldItem,
  type GridArrangement,
  type GridPacking,
  type GridPieceRef,
  type ItemDefinition,
  type ItemId,
  type PackItemId,
} from '../items';
import { evolutionByStone, getSpeciesById, type MoveBase, type Pokemon } from '../pokemon';
import { SaveManager, spareAtBase, type RestoredGame } from '../save/SaveManager';
import { pokemonCargoCells } from '../pokemon/pokemonCargo';
import { findsToKeepRoomFor } from '../hub/findRoom';
import { pokedexOwned } from '../hub/pokedex';
import { awayOnRaid, outOnRaidLine, PACKED_FOR_RAID_LINE } from '../run/raidInFlight';
import { moveChoiceMessage } from '../ui/moveChooser';
import { openMoveChooser } from '../ui/MoveChooserOverlay';
import { chestTabs } from '../ui/chestPokemonView';
import { MenuOverlay } from '../ui/MenuOverlay';
import { fromMouse, GridArranging, type ForeignDrop } from '../ui/gridArranging';
import { dropAsNewBlock, dropIntoChest, ghostBody, refusedDrop, seatWithin } from '../ui/thingsDrop';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { takeDownPixelStatus, pixelScreen } from '../ui/pixelUi';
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
import { keysLineMarkup } from '../ui/keycaps';
import {
  ALL_POCKETS,
  findRoomBody,
  handCard,
  homeUseOf,
  memberCard,
  teamDoorCard,
  findDoorCard,
  lockerDoorCard,
  pocketTabs,
  stashLayout,
  stashRowsThatFit,
  chestIsSqueezed,
  STASH_MIN_ROWS,
  staysHome,
  stoneTargetsBody,
  thingsKeysLine,
  thingsScreen,
  whereItIsUsed,
  type FindRoomRow,
  type HandPlace,
  type PocketTab,
  type ThingsScreen,
} from '../ui/thingsView';

export interface ThingsSceneData {
  /** Only resume the harbour when this screen paused it. */
  readonly pausedBase: boolean;
  /** The hall's own choices, while the player is in THE RAID ARENA: the pack shown is the one on the rack. */
  readonly flow?: DeploymentFlow;
  /**
   * Asked as the screen closes for YOUR TEAM: P, or a click on the team - or U
   * on a piece of gear, which names it, to be given on the POKÉMON tab.
   */
  readonly openTeam?: (give?: string) => void;
  /** Where the cursor starts: THE RAID ARENA's locker opens this screen on the locker. */
  readonly start?: 'locker';
  /** The harbour under the screen. YOUR THINGS covers it whole, so it is only told it is uncovered. */
  readonly view?: SidePanelView;
  /** Opened at THE CHEST in THE BOLTHOLE rather than on B: the screen is headed with it. */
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

/** What the card under the stash answers for: a thing in a container, one of the team, or a door. */
const HAND_PIECES = '[data-grid-piece], [data-team-member], [data-team-open], [data-find-open]';

/** The card's keys a mouse click presses: its doors to other screens, never a deed done to a thing. */
const MOUSE_DEEDS: ReadonlySet<string> = new Set(['team', 'finds']);

/** A find kept at home that the locker keeps room for: dragged from the chest onto the locker, it is kept a square. */
function lockableFromHome(itemId: string): boolean {
  return isFoundOnly(itemId) && staysHome(itemId);
}

/** The control a kind of thing in the stash is, by its id. */
export function stashPieceSelector(itemId: string): string {
  return `[data-grid-piece="cargo:${itemId}"]`;
}

/**
 * YOUR THINGS, on B anywhere in the harbour (`ui/thingsView.ts` says what and
 * why): the stash as squares, the next raid's pack beside it and the locker
 * under that, over the dimmed harbour (the captain, 25 Nov 2026: "how you can
 * drag things around, just like Tarkov").
 *
 * A thing moved from the stash into the pack is packed for the next raid, and
 * back out of it is unpacked - the same choices the arena hall's rack makes
 * (`DeploymentFlow`), written as the rack writes them (`SaveManager.choosePack`)
 * the moment they are made. The stash's own layout is the save's
 * `stashArrangement`. A disc is read and a stone used from here, each through
 * `SaveManager.useAtHome`, which loads first. Nothing can be dropped.
 */
export class ThingsScene extends Phaser.Scene implements ProvidesFeedbackContext {
  private overlay: MenuOverlay | undefined;
  private pausedBase = false;
  private hallFlow: DeploymentFlow | undefined;
  private view: SidePanelView | undefined;
  private startAt: ThingsSceneData['start'];
  /** What the screen is headed: THE CHEST when opened at it, YOUR THINGS on B. */
  private title = 'Your things';
  private toTeam: ((give?: string) => void) | undefined;
  private game_: RestoredGame | undefined;
  private flow: DeploymentFlow | undefined;
  private using: Using | null = null;
  /** Whether ROOM FOR A FIND is showing, over the locker card's button. */
  private keepingRoom = false;
  private status: string | undefined;
  /** Which pocket's things the stash shows lit; the rest stand back. */
  private pocket: PocketTab = ALL_POCKETS;
  private arrangingValue: GridArranging | undefined;
  /**
   * The thing a status line was said about, while it is up: moved off it, the
   * line is taken down rather than left answering the thing the cursor is on
   * now (AI playtest, 22 Nov 2026).
   */
  private statusThing: string | undefined;
  private shownStatusThing: string | undefined;
  /**
   * The status line, on the main screen, said in the card under the stash in
   * place of the thing's description: what was said is about the thing the
   * card answers for, and the help strip it stood in was two empty lines the
   * rest of the time, which at 800x600 left the chest a sliver (the cynic's
   * row 18). Taken down with the strip's own `takeDownPixelStatus`.
   */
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
    this.startAt = data.start;
    this.toTeam = data.openTeam;
    this.title = data.chest ? 'The chest' : 'Your things';
    this.using = null;
    this.keepingRoom = false;
    this.status = undefined;
    this.handSaid = undefined;
    this.moment = undefined;
    this.momentTimers = [];
    this.pocket = ALL_POCKETS;
    this.arrangingValue = undefined;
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
      this.view?.covers(0);
    });
    recordAction('Opened your things');
  }

  public create(): void {
    this.overlay = new MenuOverlay(this, 'things-menu pixel-ui wood-floor', (event) => this.onKey(event));
    this.overlay.root.setAttribute('aria-label', this.title);
    // The card under the stash answers for the thing the cursor is on: written
    // into its own card, never a redraw of the screen under the cursor.
    this.overlay.root.addEventListener('focusin', (event) => {
      const piece =
        event.target instanceof Element ? event.target.closest<HTMLElement>(HAND_PIECES) : null;
      if (!piece) {
        return;
      }
      const thing = this.thingOf(piece);
      if (this.shownStatusThing !== undefined && thing !== this.shownStatusThing && this.overlay) {
        takeDownPixelStatus(this.overlay.root);
        this.shownStatusThing = undefined;
        this.handSaid = undefined;
      }
      this.showHand(piece);
    });
    // A mouse looks by hovering and moves by dragging (the captain, 28 Nov
    // 2026): its press never takes the cursor, so a click on a thing does
    // nothing, and the card answers for whatever it rests on - and keeps
    // answering for it once the mouse moves off, until it rests on another
    // thing or a key moves the cursor, as THE CHEST's POKéMON tab does.
    this.overlay.root.addEventListener('pointerdown', (event) => {
      if (fromMouse(event) && (event.target as Element | null)?.closest?.(`${HAND_PIECES}, [data-hand-card]`)) {
        event.preventDefault();
      }
    });
    this.overlay.stickyPreview = true;
    this.overlay.onPointed = (control) => this.answerPointed(control);
    // The chest shows the rows its pane holds, known once it is measured: a
    // change redraws it once, and the redraw measures the same.
    this.stashRows = STASH_MIN_ROWS;
    this.drawnScreen = undefined;
    const root = this.overlay.root;
    this.overlay.onMeasure = () => {
      root.toggleAttribute('data-chest-squeezed', chestIsSqueezed(root));
      const fit = stashRowsThatFit(root);
      if (fit !== null && fit !== this.stashRows) {
        this.stashRows = fit;
        this.render();
      }
    };
    this.render(this.startAt === 'locker' ? ['.things-locker .px-grid-block', '.things-locker [data-find-open]', '.things-pack .px-grid-block'] : []);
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
    // As YOUR TEAM does: an empty bench stands the partner on it, so the
    // locker shows who it would keep and the pack is the one they would carry.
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
   * What is at base and not in the next raid's pack, by id: what the stash
   * draws. Money is the title's, and the pack being worn is on the player's back.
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

  /** The rows the chest's pane holds, once measured (`stashRowsThatFit`). */
  private stashRows = STASH_MIN_ROWS;
  /** Which of its screens was drawn last, so drawing the same one again keeps its panes' scroll. */
  private drawnScreen: string | undefined;

  private get stashArrangement(): GridArrangement {
    return this.game_?.raidProgress.stashArrangement ?? { items: [], cargo: [] };
  }

  /** A container as it stands: the stash, the locker or the pack. */
  private packingOf(name: string): GridPacking | null {
    return name === 'stash'
      ? stashLayout(this.stashContents(), this.stashArrangement, this.stashRows)
      : name === 'locker'
        ? (this.flow?.secureLayout() ?? null)
        : (this.flow?.bagLayout() ?? null);
  }

  /** Picking up, carrying and putting down, in the stash and the pack and across them. */
  private get arranging(): GridArranging {
    this.arrangingValue ??= new GridArranging({
      packing: (name) => this.packingOf(name),
      commit: (name, arrangement) => {
        if (name === 'stash') {
          this.keepStashArrangement(arrangement);
        } else if (name === 'locker') {
          this.flow?.arrangeSecure(arrangement);
          this.keepPack();
        } else {
          this.flow?.arrangeBag(arrangement);
          this.keepPack();
        }
        this.render();
      },
      redraw: () => this.render(),
      remove: (name, ref) => {
        if (name === 'pack' && ref.kind === 'item') {
          this.takeOut(ref);
        } else if (name === 'locker' && ref.kind === 'item') {
          this.lock(ref.itemId, false);
        } else if (name === 'locker' && ref.kind === 'cargo' && this.keptPokemon(ref.cargoId)) {
          this.lockPokemon(ref.cargoId);
        } else {
          audioManager.play('denied');
        }
        return true;
      },
      transfer: (from, to, ref, x, y, rotated) => this.transfer(from, to, ref, x, y, rotated),
      dropAt: (from, to, ref, x, y, rotated) => this.dropAt(from, to, ref, x, y, rotated),
      refused: (from, to, ref) => this.dropRefused(from, to, ref),
      sound: (kind) => audioManager.play(kind === 'refused' ? 'denied' : kind === 'take' ? 'menuOpen' : 'haulDrop'),
      mouseDragOnly: true,
    });
    return this.arrangingValue;
  }

  /** The kind of thing a stash or pack piece is. */
  private thingOf(piece: HTMLElement): string | undefined {
    const key = piece.dataset.gridPiece ?? '';
    return key.startsWith('cargo:') ? key.slice('cargo:'.length) : /^item:\d+:(.+)$/.exec(key)?.[1];
  }

  private screenView(): ThingsScreen | undefined {
    const flow = this.flow;
    if (!flow) {
      return undefined;
    }
    const layout = flow.bagLayout();
    const locker = flow.secureLayout();
    const partnerId = flow.partnerOnRaid?.id;
    return {
      stash: this.stashContents(),
      stashArrangement: this.stashArrangement,
      stashRows: this.stashRows,
      pocket: this.pocket,
      team: flow.party.map((one) => ({
        id: one.id,
        name: one.pokemon.name,
        speciesId: one.pokemon.base.id,
        currentHp: one.pokemon.currentHp,
        maxHp: one.pokemon.maxHp,
        fate: one.id === partnerId ? 'partner' : flow.securesPokemon(one.id) ? 'locked' : 'risk',
      })),
      pack: {
        name: flow.packName,
        itemId: flow.packItemId,
        layout,
        used: layout.cellsUsed,
        total: gridCells(flow.bagGrid),
        locked: flow.securedContents,
      },
      locker: { layout: locker, used: locker.cellsUsed, total: gridCells(flow.secureGrid) },
      findRoom: true,
      ghosts: {
        stash: this.arranging.ghostFor('stash'),
        pack: this.arranging.ghostFor('pack'),
        locker: this.arranging.ghostFor('locker'),
      },
    };
  }

  /**
   * The card answers for the thing the mouse rests on. Moving off onto nothing,
   * or onto a control that is not a thing (CLOSE, a tab), leaves it on the last
   * thing looked at (`MenuOverlay.stickyPreview`).
   */
  private answerPointed(control: HTMLElement | null): boolean {
    // Nor while a press is down: a drag's first move can cross another thing
    // before it takes the one pressed, and the card then named the Super
    // Potion with a Poké Ball in hand.
    if (this.arranging.held || this.arranging.pressing) {
      return false;
    }
    if (this.using || this.keepingRoom || this.moment) {
      return true;
    }
    const piece = control?.closest('[data-hand-card]') ? null : (control?.closest<HTMLElement>(HAND_PIECES) ?? null);
    if (piece) {
      this.showHand(piece);
    }
    return true;
  }

  /**
   * A screen opened over this one - FEEDBACK, on F - pauses it and stands down
   * its right, over the team, the pack and the locker. The cursor stays where
   * it was, under the panel, and the card went on answering for it: an empty
   * chest beside FEEDBACK said POKé BALL, 1 square, for a Poké Ball nobody
   * could see (the 10 Dec playtest, fault 5). The card answers only for a
   * thing the player can see, so while the screen is covered it says nothing
   * of one outside the chest, and it answers again once it is uncovered.
   */
  private onCovered(): void {
    const focused = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
    const piece = focused?.closest<HTMLElement>(HAND_PIECES) ?? null;
    const card = this.overlay?.root.querySelector<HTMLElement>('[data-hand-card]');
    if (card && !piece?.closest('.things-stash')) {
      card.innerHTML = '';
    }
  }

  private onUncovered(): void {
    const focused = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
    const piece = focused?.closest<HTMLElement>(HAND_PIECES) ?? null;
    if (piece && this.overlay?.root.contains(piece)) {
      this.showHand(piece);
    }
  }

  private showHand(piece: HTMLElement | null): void {
    const card = this.overlay?.root.querySelector<HTMLElement>('[data-hand-card]');
    if (!card) {
      return;
    }
    card.innerHTML = this.handFor(piece);
    this.nameKeys(piece, card);
    const words = this.handSaid === undefined ? null : card.querySelector('.things-hand-words');
    if (words && this.handSaid !== undefined) {
      const line = words.ownerDocument.createElement('small');
      line.className = 'px-status-line';
      line.setAttribute('role', 'status');
      line.textContent = this.handSaid;
      words.append(line);
      words.classList.add('has-status');
    }
    this.markTwins(piece);
  }

  /**
   * The keys line, for where the cursor is now: the keys its card offers
   * (`thingsKeysLine`), read off the card's own buttons so the two never
   * disagree, and changed in place as the cursor moves, as THE MAP's is,
   * carrying the line it was written from (`data-keys`) for the touch pad.
   */
  private nameKeys(piece: HTMLElement | null, card: HTMLElement): void {
    const keys = this.overlay?.root.querySelector?.<HTMLElement>('.px-keys[data-keys]');
    if (!keys || this.drawnScreen !== 'things') {
      return;
    }
    const offered = [...card.querySelectorAll<HTMLElement>('[data-hand]')].map((button) => {
      const cap = button.querySelector('.things-cap')?.textContent ?? '';
      return {
        key: cap,
        deed: button.dataset.hand ?? '',
        words: (button.textContent ?? '').slice(cap.length).trim(),
        disabled: button.getAttribute('aria-disabled') === 'true',
      };
    });
    const inChest = !this.arranging.held && (piece === null || piece.dataset.gridOwner === 'stash');
    const line = thingsKeysLine(offered, { pockets: inChest && pocketTabs(this.stashContents()).length > 1 });
    if (keys.dataset.keys !== line) {
      keys.dataset.keys = line;
      keys.innerHTML = keysLineMarkup(line);
    }
  }

  /**
   * A kept thing is drawn twice - lined in the pack, and in the locker that
   * keeps it - so the cursor on either lights the other: one thing, kept.
   */
  private markTwins(piece: HTMLElement | null): void {
    const root = this.overlay?.root;
    if (!root?.querySelectorAll) {
      return;
    }
    root.querySelectorAll('.is-twin').forEach((each) => each.classList.remove('is-twin'));
    const owner = piece?.dataset.gridOwner;
    const thing = piece ? this.thingOf(piece) : undefined;
    if (!thing || !piece?.classList.contains('is-locked') || (owner !== 'pack' && owner !== 'locker')) {
      return;
    }
    // The n-th kept block of a kind in one is the n-th in the other: one pair lit.
    const kept = (grid: string): HTMLElement[] => [
      ...root.querySelectorAll<HTMLElement>(`[data-grid-owner="${grid}"].is-locked[data-grid-piece$=":${thing}"]`),
    ];
    const at = kept(owner).indexOf(piece);
    kept(owner === 'pack' ? 'locker' : 'pack')[at]?.classList.add('is-twin');
  }

  private handFor(piece: HTMLElement | null): string {
    if (piece?.hasAttribute('data-team-open')) {
      return teamDoorCard();
    }
    if (piece?.closest('.things-locker.is-shut') && this.flow) {
      const locker = this.flow.secureLayout();
      return lockerDoorCard(locker.cellsUsed, gridCells(this.flow.secureGrid));
    }
    if (piece?.hasAttribute('data-find-open')) {
      return findDoorCard();
    }
    // One of the team: over the pack, or kept on the locker's own squares.
    const lockerThing = piece?.dataset.gridOwner === 'locker' ? this.thingOf(piece) : undefined;
    const memberId = piece?.dataset.teamMember ?? (lockerThing && this.keptPokemon(lockerThing) ? lockerThing : undefined);
    const member = memberId ? this.flow?.party.find((one) => one.id === memberId) : undefined;
    if (member && this.flow) {
      const flow = this.flow;
      const partner = flow.partnerOnRaid?.id === member.id;
      return memberCard(member.pokemon, {
        fate: partner ? 'partner' : flow.securesPokemon(member.id) ? 'locked' : 'risk',
        squares: pokemonCargoCells(member.pokemon.base.id),
        canLock: flow.secureFit(member.id) === 'fits',
        ...(this.swapsOut(member.id) ? { swapsOut: this.swapsOut(member.id) } : {}),
      });
    }
    const held = this.arranging.held;
    if (held) {
      const itemId = held.ref.kind === 'cargo' ? held.ref.cargoId : held.ref.itemId;
      return handCard(getItemById(itemId), 'carrying', { canPack: false });
    }
    const thing = piece ? this.thingOf(piece) : undefined;
    const item = thing ? getItemById(thing) : undefined;
    const owner = piece?.dataset.gridOwner;
    const place: HandPlace = owner === 'pack' || owner === 'locker' ? owner : 'stash';
    return handCard(item, place, {
      canPack: item ? this.canPack(item) : false,
      locked: Boolean(piece?.classList.contains('is-locked')),
      canLock: item ? (this.flow?.secureHasRoomFor(item.id as ItemId) ?? false) : false,
      roomKept: Boolean(item && place === 'stash' && (this.flow?.secureQuantity(item.id as ItemId) ?? 0) > 0),
      canGive: this.toTeam !== undefined,
    });
  }

  /** Who the locker would let go to keep this one: its places are all taken by others. */
  private swapsOut(id: string): string | undefined {
    const flow = this.flow;
    if (!flow || flow.securesPokemon(id) || flow.securedPokemon.length < flow.securePokemonSlots) {
      return undefined;
    }
    return flow.securedPokemon[0]?.pokemon.name.toUpperCase();
  }

  /** Whether a thing in the stash can go in the pack at all, before asking for room. */
  private canPack(item: ItemDefinition): boolean {
    if (item.effect.type === 'pack') {
      return true;
    }
    return (this.flow?.packLimit(item.id as ItemId) ?? 0) > (this.flow?.itemQuantity(item.id as ItemId) ?? 0);
  }

  private render(prefer: readonly string[] = []): void {
    const overlay = this.overlay;
    const game = this.game_;
    if (!overlay) {
      return;
    }
    if (this.moment) {
      this.drawnScreen = 'moment';
      overlay.root.innerHTML = pixelScreen({
        title: this.moment.kind === 'teach' ? 'Teach a move' : this.title,
        body:
          this.moment.kind === 'teach'
            ? teachMomentBody(this.moment, 'Back to your things.')
            : evolveMomentBody(this.moment, 'Back to your things.'),
        hints: 'Any key · back to your things',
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
    const money = itemCountTag('money', game ? spareAtBase(game, 'money') : 0);
    let title = this.title;
    let back: { label: string; attribute: string } | undefined;
    let body: string;
    // The main screen's line is the keys its card offers, written in by
    // `showHand` at the end of this and as the cursor moves (`nameKeys`).
    let hints = 'ARROWS move · ESC back';
    // The chest's two tabs, where the other one can be gone to: not while a
    // disc, a stone or the locker's room has the screen.
    let tabs = this.toTeam ? chestTabs('things') : undefined;
    // The main screen says its status in the card under the stash, and has no
    // help of its own to say over its keys: its strip is the keys line alone.
    let inHand = false;
    const machine = item ? machineForItem(item) : undefined;
    if (item && this.using?.kind === 'teach' && machine) {
      title = 'Teach a move';
      tabs = undefined;
      back = { label: 'Things', attribute: 'data-stop' };
      body = teachBody({
        item,
        machine,
        party: this.pupils(item).map((one) => one.pokemon),
        carried: game?.stash.itemCount(item.id) ?? 0,
        chosen: this.using.chosen,
        home: true,
      });
      hints =
        this.using.chosen === null
          ? 'ARROWS move · ENTER choose · ESC back'
          : 'ENTER teach · ESC choose someone else';
    } else if (item && this.using?.kind === 'evolve') {
      title = 'Use a stone';
      tabs = undefined;
      back = { label: 'Things', attribute: 'data-stop' };
      body = stoneTargetsBody(
        item,
        this.stoneTargets(item).map(({ pokemon }) => ({ pokemon })),
      );
      hints = 'ARROWS move · ENTER use it · ESC back';
    } else if (this.keepingRoom && this.flow) {
      title = 'Room for a find';
      tabs = undefined;
      back = { label: 'Things', attribute: 'data-find-close' };
      const locker = this.flow.secureLayout();
      body = findRoomBody(this.findRows(), { layout: locker, used: locker.cellsUsed, total: gridCells(this.flow.secureGrid) });
      hints = 'ARROWS move · ENTER keep room · BKSP let it go · ESC back';
    } else {
      const view = game ? this.screenView() : undefined;
      body = view ? thingsScreen(view, '') : '<main class="px-body"><p class="px-empty">There is no saved game.</p></main>';
      inHand = view !== undefined;
    }
    this.handSaid = inHand ? status : undefined;
    const markup = pixelScreen({
      title,
      back,
      close: { attribute: 'data-close' },
      aside: money,
      tabs,
      body,
      hints,
      ...(inHand ? { keysOnly: true } : { status }),
    });
    // The same screen drawn again keeps THE CHEST scrolled where it was: drawn
    // afresh, a thing let go on a row below the chest's fold - carried there
    // by the drag scrolling it - came back with the chest at its top and the
    // thing gone under the fold again (the captain, 12 Dec 2026). Another
    // screen - a disc's pupils, the locker's finds - starts at its own top.
    const screen = this.using ? `using:${this.using.kind}` : this.keepingRoom ? 'finds' : 'things';
    if (screen === this.drawnScreen) {
      overlay.redraw(markup);
    } else {
      overlay.root.innerHTML = markup;
    }
    this.drawnScreen = screen;
    const on = (selector: string, act: (button: HTMLButtonElement) => void): void => {
      overlay.root.querySelectorAll<HTMLButtonElement>(selector).forEach((button) => {
        button.onclick = () => act(button);
      });
    };
    on('[data-close]', () => this.close());
    on('[data-stop]', () => this.stopUsing());
    on('[data-target]', (button) => this.useStoneOn(Number(button.dataset.target)));
    on('[data-pupil]', (button) => this.choosePupil(Number(button.dataset.pupil)));
    on('[data-teach]', () => this.teach());
    on('[data-teach-cancel]', () => {
      audioManager.play('cancel');
      this.unchoosePupil();
    });
    on('[data-pocket-tab]', (button) => this.showPocket(button.dataset.pocketTab as PocketTab));
    on('[data-team-open]', () => this.goToTeam());
    on('[data-chest-tab="pokemon"]', () => this.goToTeam());
    on('[data-find-open]', () => this.openFindRoom());
    on('[data-find-close]', () => this.closeFindRoom());
    on('[data-find]', (button) => this.keepRoomFor(button.dataset.find ?? '', true));
    // The card's buttons act on the thing the cursor is on, and never take the
    // cursor off it: a pressed button would otherwise be what ENTER pressed next.
    const card = overlay.root.querySelector<HTMLElement>('[data-hand-card]');
    card?.addEventListener('mousedown', (event) => event.preventDefault());
    card?.addEventListener('click', (event) => {
      const button = (event.target as Element | null)?.closest<HTMLElement>('[data-hand]');
      // To a mouse the card's keys are what they say, keys: the card is what it
      // hovers, and a click moves nothing - only a drag does. Its doors open.
      if (fromMouse(event) && !MOUSE_DEEDS.has(button?.dataset.hand ?? '')) {
        return;
      }
      if (button && button.getAttribute('aria-disabled') !== 'true') {
        this.handDeed(button.dataset.hand ?? '');
      }
    });
    if (!this.using && !this.keepingRoom) {
      this.arranging.attach(overlay.root);
    }
    overlay.refocus(
      ...prefer,
      '[data-teach]:not([aria-disabled])',
      '[data-pupil]:not([aria-disabled])',
      '[data-target]:not([aria-disabled])',
      '[data-find]:not([aria-disabled])',
      // A full locker leaves every find row shut, and the cursor fell to the X,
      // so the ENTER the keys line said would keep room closed the screen (the
      // harbour critic tour, 26 Nov 2026): it holds a shut row, or the way back.
      '[data-find]',
      '[data-find-close]',
      '.things-stash .px-grid-block:not(.is-dim)',
      '.things-pack .px-grid-block',
      '[data-close]',
    );
    const focused = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
    this.showHand(focused?.closest<HTMLElement>(HAND_PIECES) ?? null);
  }

  /** A pocket tab: its things lit and the rest stood back, the cursor on its first. */
  private showPocket(pocket: PocketTab): void {
    this.pocket = pocket;
    audioManager.play('select');
    this.render(['.things-stash .px-grid-block:not(.is-dim)']);
    // The cursor goes to the pocket's first thing, never stays on one it stood back.
    this.overlay?.focus('.things-stash .px-grid-block:not(.is-dim)');
  }

  /** Q and E walk the pocket tabs. */
  private stepPocket(step: 1 | -1): void {
    const tabs = pocketTabs(this.stashContents());
    const at = Math.max(0, tabs.indexOf(this.pocket));
    const next = tabs[Math.min(tabs.length - 1, Math.max(0, at + step))];
    if (next && next !== this.pocket) {
      this.showPocket(next);
    }
  }

  /** What a button on the in-hand card does: the same as its key. */
  private handDeed(deed: string): void {
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const piece = focused?.closest<HTMLElement>('[data-grid-piece], [data-team-member]') ?? null;
    const key: Partial<Record<string, string>> = { drop: 'Enter', take: 'Enter', turn: 'r', cancel: 'Escape', out: 'Backspace' };
    if (deed === 'team') {
      this.goToTeam();
    } else if (deed === 'finds') {
      this.openFindRoom();
    } else if (deed === 'lock' && piece) {
      this.toggleLock(piece);
    } else if (deed === 'pack' && piece) {
      this.packOne(this.thingOf(piece));
    } else if (deed === 'use' && piece) {
      const thing = this.thingOf(piece);
      if (thing) {
        this.pressThing(thing);
      }
    } else if (key[deed]) {
      this.onKey(new KeyboardEvent('keydown', { key: key[deed] }));
    }
  }

  /** The pack as it stands now, written as the rack writes it. */
  private keepPack(): void {
    const flow = this.flow;
    if (!flow) {
      return;
    }
    this.saveManager.choosePack(flow.packToKeep, flow.leftOut, flow.packedForYou);
    this.saveManager.recordContainerArrangements(flow.bagArrangement, flow.secureArrangement);
    // What the locker keeps is remembered as its preference, which is what the
    // next screen fills it from (`secureAutofill.ts`).
    this.saveManager.recordSecurePreference(flow.securePreference);
  }

  /** L on a block of the pack: the locker keeps one more of it, or one fewer if this block is kept. */
  private toggleLock(piece: HTMLElement): void {
    const member = piece.closest<HTMLElement>('[data-team-member]')?.dataset.teamMember;
    if (member) {
      this.lockPokemon(member);
      return;
    }
    const thing = this.thingOf(piece);
    const owner = piece.dataset.gridOwner;
    // One of the team the locker keeps, on the locker's own squares: let go,
    // as from the team over the pack, which is only drawn while one is at risk.
    if (thing && owner === 'locker' && this.keptPokemon(thing)) {
      this.lockPokemon(thing);
      return;
    }
    if (thing && owner === 'pack') {
      this.lock(thing, !piece.classList.contains('is-locked'));
    } else if (thing && owner === 'locker') {
      this.lock(thing, false);
    } else if (thing && owner === 'stash' && isFoundOnly(thing) && staysHome(thing)) {
      // Room kept in the locker for a find of this kind: it is not carried out,
      // so the locker keeps its squares free for one carried home.
      this.lock(thing, true, [stashPieceSelector(thing)]);
    } else {
      audioManager.play('denied');
    }
  }

  /** Whether a locker block is one of the team the locker keeps, by its cargo id. */
  private keptPokemon(cargoId: string): boolean {
    return this.flow?.securedPokemon.some((stored) => stored.id === cargoId) ?? false;
  }

  /** L on one of the team: the locker keeps that Pokémon, or lets it go. The partner has its own place. */
  private lockPokemon(id: string): void {
    const flow = this.flow;
    if (!flow) {
      return;
    }
    const again = [`[data-team-member="${id}"]`];
    if (flow.partnerOnRaid?.id === id) {
      audioManager.play('denied');
      this.render(again);
      return;
    }
    const was = flow.securesPokemon(id);
    const refusal = flow.toggleSecurePokemon(id);
    if (refusal !== undefined || flow.securesPokemon(id) === was) {
      audioManager.play('denied');
      this.status = refusal;
      this.render(again);
      this.overlay?.root.querySelector?.('.things-locker')?.classList.add('is-refusing');
      return;
    }
    audioManager.play(was ? 'cancel' : 'haulDrop');
    recordAction(`${was ? 'Unlocked' : 'Locked'} ${flow.party.find((one) => one.id === id)?.pokemon.name ?? id}`);
    this.keepPack();
    this.render(again);
  }

  /**
   * One more block of a kind in the locker, or one fewer; one more dragged
   * there stands on the square it was let go on (`at`).
   */
  private lock(
    itemId: string,
    more: boolean,
    prefer?: readonly string[],
    at?: { readonly x: number; readonly y: number; readonly rotated: boolean },
  ): boolean {
    const flow = this.flow;
    if (!flow) {
      return false;
    }
    if (more && at) {
      // Everything already in the locker stays where it is: only the new one moves.
      flow.arrangeSecure(arrangementOf(flow.secureLayout()));
    }
    const id = itemId as ItemId;
    const blocks = Math.ceil(flow.secureQuantity(id) / stackSizeOf(id));
    const refusal = flow.setSecureSquares(id, blocks + (more ? 1 : -1));
    const moved = Math.ceil(flow.secureQuantity(id) / stackSizeOf(id)) !== blocks;
    if (!moved) {
      this.refuse(
        refusal ?? 'The locker is full.',
        itemId,
        ...(prefer ?? [`.things-pack [data-grid-piece$=":${itemId}"]${more ? ':not(.is-locked)' : ''}`]),
      );
      this.overlay?.root.querySelector?.('.things-locker')?.classList.add('is-refusing');
      return false;
    }
    if (more && at) {
      const layout = flow.secureLayout();
      const blocks = layout.placements.filter((placement) => placement.itemId === itemId).length;
      const seated = seatPiece(layout, { kind: 'item', itemId, index: blocks - 1 }, at.x, at.y, at.rotated);
      if (seated) {
        flow.arrangeSecure(seated);
      }
    }
    audioManager.play(more ? 'haulDrop' : 'cancel');
    recordAction(`${more ? 'Locked' : 'Unlocked'} ${getItemById(itemId)?.displayName ?? itemId}`);
    this.keepPack();
    this.render([
      ...(prefer ?? []),
      more
        ? `.things-pack [data-grid-piece$=":${itemId}"].is-locked`
        : `.things-pack [data-grid-piece$=":${itemId}"]:not(.is-locked)`,
      `.things-locker [data-grid-piece$=":${itemId}"]`,
      '.things-pack .px-grid-block',
    ]);
    return true;
  }

  private keepStashArrangement(arrangement: GridArrangement): void {
    this.saveManager.recordStashArrangement(arrangement);
    this.game_ = this.saveManager.load() ?? this.game_;
    if (this.hallFlow && this.game_) {
      this.hallFlow.rebase(this.game_.stash);
    }
  }

  /**
   * One stack of a thing from the stash into the pack - or, for a pack, the
   * pack itself onto the player's back - seated where it was let go when it
   * was dragged there. Returns whether it went.
   */
  private packOne(itemId: string | undefined, at?: { readonly x: number; readonly y: number; readonly rotated: boolean }): boolean {
    const flow = this.flow;
    const item = itemId ? getItemById(itemId) : undefined;
    if (!flow || !item) {
      return false;
    }
    if (item.effect.type === 'pack') {
      const refusal = flow.choosePack(item.id as PackItemId);
      if (refusal !== undefined) {
        this.refuse(refusal, item.id);
        return false;
      }
      audioManager.play('haulDrop');
      this.keepPack();
      this.render([stashPieceSelector(item.id), '.things-pack .px-grid-block']);
      return true;
    }
    if (staysHome(item.id)) {
      // It never goes on a raid: the house on it and HOME ONLY on its card say so.
      audioManager.play('denied');
      return false;
    }
    const atHome = this.stashContents()[item.id] ?? 0;
    const packed = flow.itemQuantity(item.id as ItemId);
    // Dragged there, it goes on the squares it was let go on or not at all -
    // never somewhere else in the pack (`dropAsNewBlock`), and nothing already
    // in the pack moves to make room for it.
    const drop = at ? dropAsNewBlock(flow.bagLayout(), item.id, 1, at) : undefined;
    if (drop && !drop.valid) {
      audioManager.play('denied');
      return false;
    }
    if (drop) {
      flow.arrangeBag(arrangementOf(flow.bagLayout()));
      this.keepStashArrangement(arrangementOf(stashLayout(this.stashContents(), this.stashArrangement, this.stashRows)));
    }
    const refusal = flow.setItemQuantity(item.id as ItemId, packed + Math.min(stackSizeOf(item.id), atHome));
    if (refusal !== undefined || flow.itemQuantity(item.id as ItemId) <= packed) {
      this.refuse(refusal ?? `${item.displayName}: ${whereItIsUsed(item)}`, item.id);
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
    audioManager.play('haulDrop');
    recordAction(`Packed ${item.displayName}`);
    this.keepPack();
    const still = (this.stashContents()[item.id] ?? 0) > 0;
    this.render(still ? [stashPieceSelector(item.id)] : ['.things-pack .px-grid-block']);
    return true;
  }

  /** One of a thing out of the pack and back to the stash: BACKSPACE, or a right-click. */
  private takeOut(ref: Extract<GridPieceRef, { kind: 'item' }>): void {
    const flow = this.flow;
    if (!flow) {
      return;
    }
    const itemId = ref.itemId as ItemId;
    const placement = placementOf(flow.bagLayout(), ref);
    // A block of one goes whole, and the square it stood on is the one that empties.
    const keep = placement && 'quantity' in placement && placement.quantity <= 1 ? withoutPiece(flow.bagLayout(), ref) : undefined;
    const refusal = flow.setItemQuantity(itemId, flow.itemQuantity(itemId) - 1);
    if (refusal !== undefined) {
      this.refuse(refusal, itemId);
      return;
    }
    if (keep) {
      flow.arrangeBag(keep);
    }
    audioManager.play('cancel');
    this.keepPack();
    this.render([`[data-grid-piece="item:${ref.index}:${itemId}"]`, `[data-grid-piece^="item:"][data-grid-piece$=":${itemId}"]`, stashPieceSelector(itemId)]);
  }

  /** A piece let go over the other grid: stash into pack packs it, pack into stash unpacks it. */
  private transfer(from: string, to: string, ref: GridPieceRef, x: number, y: number, rotated: boolean): boolean {
    const flow = this.flow;
    if (!flow) {
      return false;
    }
    if (from === 'stash' && to === 'pack' && ref.kind === 'cargo') {
      return this.packOne(ref.cargoId, { x, y, rotated });
    }
    if (from === 'pack' && to === 'locker' && ref.kind === 'item') {
      return this.lock(ref.itemId, true, undefined, { x, y, rotated });
    }
    if (from === 'stash' && to === 'locker' && ref.kind === 'cargo' && lockableFromHome(ref.cargoId)) {
      return this.lock(ref.cargoId, true, [stashPieceSelector(ref.cargoId)], { x, y, rotated });
    }
    if (from === 'locker' && to !== 'locker' && ref.kind === 'item') {
      return this.lock(ref.itemId, false);
    }
    if (from === 'pack' && to === 'stash' && ref.kind === 'item') {
      const itemId = ref.itemId as ItemId;
      const going = this.chestDrop(ref, { x, y, rotated });
      if (!going || !going.drop.valid) {
        audioManager.play('denied');
        return false;
      }
      // Only the thing moved moves: the pack holds to its picture less this
      // block, and the chest to its own, rather than either packing itself again.
      const keep = withoutPiece(flow.bagLayout(), ref);
      this.keepStashArrangement(arrangementOf(stashLayout(this.stashContents(), this.stashArrangement, this.stashRows)));
      const refusal = flow.setItemQuantity(itemId, flow.itemQuantity(itemId) - going.quantity);
      if (refusal !== undefined) {
        this.refuse(refusal, itemId);
        return false;
      }
      flow.arrangeBag(keep);
      this.keepPack();
      // Onto its own pile it joins it where it stands; anywhere else the pile
      // is on the square it was let go on (`dropIntoChest`).
      const joined = going.hadPile && !going.drop.leaving;
      if (!joined) {
        const stash = stashLayout(this.stashContents(), this.stashArrangement, this.stashRows);
        const seated = seatPiece(stash, { kind: 'cargo', cargoId: itemId }, going.drop.x, going.drop.y, rotated);
        if (seated) {
          this.keepStashArrangement(seated);
        }
      }
      audioManager.play('haulDrop');
      this.render([stashPieceSelector(itemId)]);
      return true;
    }
    return false;
  }

  /**
   * What a thing out of the pack would make of the chest let go at `at`: the
   * chest as it would stand with it in, the answer drawn, and how many go.
   */
  private chestDrop(
    ref: Extract<GridPieceRef, { kind: 'item' }>,
    at: { readonly x: number; readonly y: number; readonly rotated: boolean },
  ): { readonly drop: ForeignDrop; readonly quantity: number; readonly hadPile: boolean } | undefined {
    const flow = this.flow;
    const placement = flow ? placementOf(flow.bagLayout(), ref) : null;
    if (!placement) {
      return undefined;
    }
    const quantity = 'quantity' in placement ? placement.quantity : 1;
    const contents = this.stashContents();
    const home = contents[ref.itemId] ?? 0;
    const chest = stashLayout({ ...contents, [ref.itemId]: home + quantity }, this.stashArrangement, this.stashRows);
    return { drop: dropIntoChest(chest, ref.itemId, home > 0, home + quantity, at), quantity, hadPile: home > 0 };
  }

  /**
   * Where a piece carried over another container would land, square by square
   * (`GridArrangingHost.dropAt`), asked on every square the pointer crosses:
   * it changes nothing. Null only for a pack carried onto the raid pack, which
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
      if (!item || staysHome(item.id) || isFoundOnly(item.id)) {
        return refusedDrop(target.size, ref.cargoId, at);
      }
      return dropAsNewBlock(target, item.id, Math.min(stackSizeOf(item.id), this.stashContents()[item.id] ?? 0), at);
    }
    if (from === 'pack' && to === 'stash' && ref.kind === 'item') {
      return this.chestDrop(ref, at)?.drop ?? refusedDrop(target.size, ref.itemId, at);
    }
    if (to === 'locker' && ((from === 'pack' && ref.kind === 'item') || (from === 'stash' && ref.kind === 'cargo' && lockableFromHome(ref.cargoId)))) {
      const itemId = ref.kind === 'item' ? ref.itemId : ref.cargoId;
      return dropAsNewBlock(target, itemId, 1, at);
    }
    if (from === 'locker' && to !== 'locker' && ref.kind === 'item') {
      // Out of the locker it stays in the pack, no longer kept: its ghost is on the block that loses its padlock.
      const block = this.lastLockedBlock(ref.itemId);
      return block ? { on: 'pack', ...block, valid: true, body: ghostBody(ref.itemId, 1) } : null;
    }
    // Anything else the other container will not take: the piece's own shape, red.
    const own = this.packingOf(from);
    const shape = own ? shapeOf(own, ref, rotated) : null;
    const seat = shape
      ? {
          x: Math.max(0, Math.min(x, target.size.width - shape.width)),
          y: Math.max(0, Math.min(y, target.size.height - shape.height)),
          ...shape,
        }
      : seatWithin(target.size, ref.kind === 'item' ? ref.itemId : ref.cargoId, x, y, rotated);
    return { ...seat, valid: false };
  }

  /** The pack's block of a kind that unlocking one would take the padlock off: the last of those the locker keeps. */
  private lastLockedBlock(itemId: string): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | undefined {
    const flow = this.flow;
    if (!flow) {
      return undefined;
    }
    let kept = flow.secureQuantity(itemId as ItemId);
    let last: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | undefined;
    for (const placement of flow.bagLayout().placements) {
      if (placement.itemId !== itemId || kept <= 0) {
        continue;
      }
      kept -= placement.quantity;
      last = { x: placement.x, y: placement.y, width: placement.width, height: placement.height };
    }
    return last;
  }

  /** A drag let go where it is refused: a thing that never goes on a raid says where it is used instead, as ENTER on it does. */
  private dropRefused(from: string, to: string, ref: GridPieceRef): void {
    const item = ref.kind === 'cargo' ? getItemById(ref.cargoId) : undefined;
    if (from === 'stash' && to === 'pack' && item && isFoundOnly(item.id) && !staysHome(item.id)) {
      this.status = `${item.displayName}: ${whereItIsUsed(item)}`;
      this.statusThing = item.id;
    }
  }

  private refuse(message: string, itemId: string, ...prefer: readonly string[]): void {
    audioManager.play('denied');
    this.status = message;
    this.statusThing = itemId;
    this.render([...prefer, stashPieceSelector(itemId)]);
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
    const focused = typeof document === 'undefined' ? null : document.activeElement;
    if (this.keepingRoom) {
      const find = focused instanceof HTMLElement ? focused.dataset.find : undefined;
      if (find && (event.key === 'Enter' || event.key === ' ' || event.key === 'Backspace' || event.key === 'Delete')) {
        event.preventDefault();
        this.keepRoomFor(find, event.key === 'Enter' || event.key === ' ');
        return;
      }
      if (isOverlayDismissKey(event, 'b') || event.key === 'Backspace') {
        event.preventDefault();
        this.closeFindRoom();
        return;
      }
      if (this.overlay?.moveCursor(event.key)) {
        event.preventDefault();
      }
      return;
    }
    if (!this.using && this.overlay) {
      const piece = focused instanceof HTMLElement ? focused.closest<HTMLElement>('[data-grid-piece]') : null;
      // ENTER on a thing in the stash puts one in the pack; carrying, or in
      // the pack, it is the arranging's: pick up and put down.
      if (!this.arranging.held && piece?.dataset.gridOwner === 'stash' && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        this.packOne(this.thingOf(piece));
        return;
      }
      const member = focused instanceof HTMLElement ? focused.closest<HTMLElement>('[data-team-member]') : null;
      if (!this.arranging.held && (piece ?? member) && event.key.toLowerCase() === 'l') {
        event.preventDefault();
        this.toggleLock((piece ?? member) as HTMLElement);
        return;
      }
      if (!this.arranging.held && piece?.dataset.gridOwner === 'stash' && event.key.toLowerCase() === 'u') {
        event.preventDefault();
        const thing = this.thingOf(piece);
        if (thing) {
          this.pressThing(thing);
        }
        return;
      }
      if (this.arranging.handleKey(event, focused)) {
        event.preventDefault();
        return;
      }
      const door = focused instanceof HTMLElement && focused.hasAttribute('data-team-open');
      if (!this.arranging.held && this.toTeam && (event.key.toLowerCase() === 'p' || (door && (event.key === 'Enter' || event.key === ' ')))) {
        event.preventDefault();
        this.goToTeam();
        return;
      }
      if (!this.arranging.held && (event.key.toLowerCase() === 'q' || event.key.toLowerCase() === 'e')) {
        event.preventDefault();
        this.stepPocket(event.key.toLowerCase() === 'q' ? -1 : 1);
        return;
      }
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

  private pressThing(itemId: string): void {
    const item = getItemById(itemId);
    if (!item) {
      return;
    }
    const use = homeUseOf(item);
    // Gear is given on the POKÉMON tab, where TO GIVE stands beside the one chosen.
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

  /** Every find the locker can keep room for, with how much it keeps now. */
  private findRows(): readonly FindRoomRow[] {
    const flow = this.flow;
    const game = this.game_;
    if (!flow || !game) {
      return [];
    }
    const ids = findsToKeepRoomFor({
      progress: game.raidProgress,
      held: (itemId) => game.stash.itemCount(itemId) + (game.raidProgress.fossil?.itemId === itemId ? 1 : 0),
      owns: (speciesId) => {
        const dexId = getSpeciesById(speciesId)?.dexId;
        return dexId !== undefined && pokedexOwned(game.raidProgress.pokedexOwned, game.stash).includes(dexId);
      },
    });
    return ids.flatMap((itemId) => {
      const item = getItemById(itemId);
      if (!item) {
        return [];
      }
      const { width, height } = footprintOf(itemId);
      return [
        {
          itemId,
          name: item.displayName,
          squares: width * height,
          kept: Math.ceil(flow.secureQuantity(itemId) / stackSizeOf(itemId)),
          canKeep: flow.secureHasRoomFor(itemId),
        },
      ];
    });
  }

  private openFindRoom(): void {
    audioManager.play('select');
    this.keepingRoom = true;
    this.render(['[data-find]:not([aria-disabled])']);
  }

  private closeFindRoom(): void {
    audioManager.play('cancel');
    this.keepingRoom = false;
    this.render(['[data-find-open]']);
  }

  /** ENTER on a find keeps room for one more of it; BACKSPACE lets one go. */
  private keepRoomFor(itemId: string, more: boolean): void {
    if (!itemId) {
      return;
    }
    this.lock(itemId, more, [`[data-find="${itemId}"]`]);
  }

  /** On to YOUR TEAM, where who goes is chosen: this screen closes and the harbour opens that one. */
  private goToTeam(give?: string): void {
    const toTeam = this.toTeam;
    if (!toTeam) {
      return;
    }
    toTeam(give);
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
