import { keycapMarkup, keysLineMarkup } from '../ui/keycaps';
import { errandForItem, giverCalled } from '../hub/errands';
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import {
  canRotate,
  footprintOf,
  gridCells,
  itemRefAt,
  parsePieceRef,
  pieceRefKey,
  placementOf,
  isCurrency,
  itemAmountFor,
  itemCountTag,
  lastBlockOf,
  ITEM_CATEGORY_LABELS,
  ItemCategory,
  ITEMS,
  machineForItem,
  relicKeeper,
  stackSizeOf,
  teachFromMachine,
  useFieldItem,
  WONT_HAVE_EFFECT_LINE,
  type Bag,
  type GridPieceRef,
  type ItemDefinition,
  type ItemId,
} from '../items';
import { evolutionByStone, type Pokemon, type PokemonParty } from '../pokemon';
import { whoToHealFirst } from '../pokemon/wear';
import { moveChoiceMessage } from '../ui/moveChooser';
import { bikeAction } from '../world/bicycle';
import { openMoveChooser } from '../ui/MoveChooserOverlay';
import { itemIcon } from '../ui/icons';
import { MenuOverlay } from '../ui/MenuOverlay';
import { fireRedCaps } from '../ui/fireRedCaps';
import { fromMouse, GridArranging } from '../ui/gridArranging';
import { dragSource, dropTarget, MenuDrag, type DragRef, type DropAnswer } from '../ui/menuDrag';
import { dockSidePanel, type SidePanelView } from '../ui/sidePanel';
import { bagFocusPreference } from '../ui/menuFocus';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { pixelItemTile, pixelMonIcon, pixelPartySlot } from '../ui/monIcon';
import { describeKey, splitDescribeKey } from '../ui/hoverDescribe';
import {
  canChoosePupil,
  learnersLine,
  pupilOutcome,
  pupilVerdict,
  teachBody,
  TEACH_MOMENT_ARMING_MS,
  teachMomentBody,
  teachMomentHitSound,
  TEACH_MOMENT_HIT_MS,
  TEACH_MOMENT_MS,
  type TeachMomentView,
} from '../ui/teachScreen';
import { EVOLVE_MOMENT_ARMING_MS, evolveMomentBody, type EvolveMomentView } from '../ui/evolveMoment';
import { RELEASE_ARMING_MS } from '../ui/spatialFocus';
import { PACK_TURN_KEY } from '../input/keyBindings';
import {
  CLOCK_STOPPED,
  escapeAttribute,
  pixelGrid,
  pixelScreen,
  pixelTag,
  pixelWindow,
  pixelPokemonName,
} from '../ui/pixelUi';

/**
 * The pockets, in the order they are read, and all of them at once.
 *
 * There used to be a row of tabs above the list and one pocket on screen, which
 * is a layer between the player and the Potion at exactly the moment they have
 * least time for one. The pack holds eighteen squares: everything in it fits on
 * one screen laid out across the width (`ui/columnLayout.ts`), with a band
 * naming each pocket, so finding a thing is looking rather than tabbing.
 *
 * Gear is one of them now. It was in no pocket at all, so a Quick Claw taken
 * off a boss was carried out of the raid without ever appearing in the bag.
 * A spare pack found in the field is another: it is loot like any other and has
 * to be findable in the pocket it lands in, even though which pack you are
 * *wearing* is chosen at base (`items/packs.ts`).
 */
const POCKETS = [
  ItemCategory.Medicine,
  ItemCategory.PokeBall,
  ItemCategory.Held,
  ItemCategory.Pack,
  ItemCategory.Furniture,
  ItemCategory.Wearable,
  ItemCategory.Misc,
] as const;

/**
 * What a row's Enter does nothing about. These kinds of thing in the pocket do
 * nothing to a Pokemon and say where they are spent instead - the money used to
 * offer a live USE ITEM that could only ever refuse itself, and a rod, a
 * Pickaxe and a spare pack opened a list of Pokemon to use them on.
 */
const USELESS_IN_THE_FIELD = new Set([
  'capture-modifier',
  'material',
  'currency',
  'rod',
  'pickaxe',
  'pack',
  'lockpick',
  'key',
  'errand',
  'furniture',
  'wearable',
  'relic',
  'held',
]);

/** FireRed's own words for the flute played in the field (`gText_PlayedPokeFluteCatchy`, pret/pokefirered `src/strings.c`). */
export const POKE_FLUTE_LINE = 'Played the POKé FLUTE. Now, that\'s a catchy tune!';

/**
 * What pressing a row does, in the words of the help bar.
 *
 * A **live** action names the item it would spend - `Use Potion`, never `use
 * item` - because the line is read about whatever the cursor is on and a bare
 * verb is a sentence that can be misread. A refusal does not: the line already
 * leads with the item's own name, and saying it twice in one breath reads as a
 * fault rather than as emphasis.
 */
const useLabel = (item: ItemDefinition): string => {
  switch (item.effect.type) {
    case 'capture-modifier':
      return 'Thrown at a wild Pokémon in battle, from BALL. Nothing to do with it here.';
    case 'material':
      return 'Carry it home: Brock is the only one who takes it.';
    case 'currency':
      return 'Carry it home: Bill is the only one who takes it.';
    case 'rod':
      return 'Face open water and press SPACE.';
    case 'pickaxe':
      return 'Face the rubble over a buried exit and press SPACE.';
    case 'pack':
      return 'Carry it home: which pack is worn is chosen at base.';
    case 'lockpick':
      return 'Face a locked crate and press SPACE.';
    case 'key':
      return 'Face its own locked gate and press SPACE.';
    case 'errand': {
      // The giver, named as the game names them (JOY, the POLICEMAN): "whoever
      // asked for it" sat under a description that names JOY (the phone tester,
      // 7 Dec 2026). A thing no errand asks for has nobody to name.
      const errand = errandForItem(item.id);
      return errand ? `Carry it home to ${giverCalled(errand)}.` : 'Carry it home to whoever asked for it.';
    }
    case 'furniture':
      return 'Carry it home and put it down in THE BOLTHOLE.';
    case 'wearable':
      return "Carry it home and it's in YOUR WARDROBE, upstairs in THE BOLTHOLE.";
    case 'relic':
      return `Carry it home to ${relicKeeper(item).toUpperCase()}, or it's lost with the pack.`;
    case 'held':
      return 'Give it to a POKéMON on TEAM.';
    case 'machine':
      // Whether the disc is spent, as the flute and the repel say theirs: "A
      // move learned is learned for good." told nobody anything they had asked
      // (the AI-stank hunt, 9 Dec 2026).
      return `Read ${item.displayName} to a Pokémon. ${machineForItem(item)?.reusable ? "It's never used up." : "It's used up once it's learned."}`;
    case 'flute':
      return `Play the ${item.displayName}. It's never used up.`;
    case 'repel':
      return `Spray the ${item.displayName}. One is spent.`;
    default:
      return `Use ${item.displayName} on a Pokémon.`;
  }
};

/**
 * The kind of thing beside its name in the pane, when the kind says something.
 * OTHER, the catch-all, named nothing beside a TM, a stone or a coil of cable,
 * and gear said GEAR twice, as this label and as a tag after it (the AI-stank
 * hunt, 8 Dec 2026).
 */
const kindLabel = (item: ItemDefinition): string =>
  item.category === ItemCategory.Misc ? '' : `<small class="px-label">${ITEM_CATEGORY_LABELS[item.category]}</small>`;

/** What the pack's letter keys would do on the thing under the cursor. */
export interface PackKeys {
  /** X puts one of it down: the cursor is on a thing, and nothing is in hand. */
  readonly drops: boolean;
  /** R turns it, or the piece in hand: it is a different shape lying down. */
  readonly turns: boolean;
  /** ENTER takes it: the cursor is on one of the finds the pack was opened over. */
  readonly takes?: boolean;
}

/**
 * The pack's keys line: a letter key is named only where it would do
 * something, because the touch pad offers exactly the letters the line names.
 * R turn and X drop are never both named - the five keys ran past the panel's
 * edge at 1280x720 as "ESC ..." for four players of five (the first-hour test,
 * 12 Dec 2026) - and on a thing that turns R is named, since the card beside
 * the line has its own DROP ONE button (X) and nothing else turns a piece by
 * finger. Before, R was named wherever anything in the pack turned, which in a
 * first raid with JOY's MEDICINE BAG was everywhere.
 */
export function packKeys({ drops, turns, takes = false }: PackKeys): string {
  const letter = turns ? ` · ${PACK_TURN_KEY} turn` : drops ? ' · X drop' : '';
  return `ARROWS move · ENTER ${takes ? 'take' : 'use'}${letter} · ESC back`;
}

const arrangeHelp = (turns: boolean): string =>
  `ENTER picks this up and puts it down · arrows carry it${turns ? ` · ${PACK_TURN_KEY} turns it` : ''} · ESC puts it back.`;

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
 * What the pack was opened over: the cache being gone through, or the pile at
 * the player's feet. Room is made for something, and the panel that listed it
 * stood under this one, so what to put down was chosen from memory (a player
 * of many hours, 22 Dec 2026). It is drawn beside the squares instead, and
 * goes in from there.
 */
export interface BagFinds {
  /** The cache's name, or the ground. */
  readonly title: string;
  /** What is still there and has come to light. Asked again at every press: a thing put down joins a pile. */
  readonly left: () => readonly WaitingFind[];
  /**
   * Takes a row's thing, as its number key does in the world. `over` is when
   * there is nothing more to take, or something the world has to say about it.
   */
  readonly take: (row: number) => 'taken' | 'refused' | 'over';
}

interface BagSceneData {
  readonly bag: Bag;
  readonly party: PokemonParty;
  readonly onItemUsed: () => void;
  /** Told what was put down for good, so the raid's result can name it. */
  readonly onItemDropped?: (itemId: string, quantity: number) => void;
  /** Absent where nothing can be ridden - the bag is only ever opened in a raid today. */
  readonly bike?: BagBike;
  /** Absent where nothing can be kept away - the bag is only ever opened in a raid today. */
  readonly repel?: BagRepel;
  /** The world beside the panel, told what the panel covers. */
  readonly view?: SidePanelView;
  /** Absent when nothing was being gone through as the pack was opened. */
  readonly finds?: BagFinds;
  /**
   * The partner, when it came on this raid. It has a place of its own that no
   * wipe can touch, and the pack is where a player looks to see what the raid
   * is risking, so it is said here beside the squares it takes none of.
   */
  readonly partner?: Pokemon;
}

/**
 * The raid's pack, in the game's own visual language.
 *
 * The screen a player opens under the clock with the hunter somewhere on the
 * map, so it is the one shape every other screen in the game already is (see
 * the `Pixel UI` block of `src/style.css`) and is read in one look, in a side
 * panel with the map still there beside it (`ui/sidePanel.ts`): every pocket at
 * once, and under them the squares the pack actually is, with the pointed-at
 * item's own blocks lit. Where the window is too narrow for a column it is the
 * whole screen, with the squares beside the pockets.
 *
 * The cursor is the selection, as it is everywhere else here - there is no
 * second highlighted row - so the whole of using a Potion is four presses:
 * open, point, Enter, point, Enter.
 */
export class BagScene extends Phaser.Scene {
  private bag!: Bag;
  private party!: PokemonParty;
  private onItemUsed!: () => void;
  private onItemDropped?: (itemId: string, quantity: number) => void;
  private bike?: BagBike;
  private repel?: BagRepel;
  private view?: SidePanelView;
  private finds?: BagFinds;
  private partner?: Pokemon;
  /** The item whose recipient list is open, if one is. */
  private usingItemId?: string;
  /** The thing a finger came down on away from the cursor: its tap only looks. */
  private tapLooksFirst?: HTMLElement;
  /**
   * The party member chosen to read the disc that is open, before TEACH is
   * pressed. Choosing is not teaching: the card is marked and the bar asks.
   */
  private pupilIndex?: number;
  /**
   * When the question that gives something away last appeared: the list of who
   * an item is for, or TEACH once a pupil is chosen. Each is drawn with the
   * cursor already on an answer, so the second press of the double-tap that
   * opened it must not be what answers it (`RELEASE_ARMING_MS`).
   */
  private askedAt = Number.NEGATIVE_INFINITY;
  /** Said once, over the help bar, about what just happened. */
  private status?: string;
  /**
   * The thing X put the last of down, until the cursor moves: the row it was
   * on is gone and the cursor has landed on whatever came next, which the
   * player never pointed at. X again does nothing until they do (the
   * overnight retest's key masher, 23 Nov 2026: two X presses put down the
   * last Potion and then every Pokédollar).
   */
  private droppedLastOf?: string;
  /**
   * The moment a disc has just been read (`teachMomentBody`): the move tried
   * once at a practice post, for `TEACH_MOMENT_MS` or until any key. What the
   * pack says afterwards waits in `said`.
   */
  private moment?: TeachMomentView & { readonly said: string; readonly openedAt: number };
  private momentTimers: Phaser.Time.TimerEvent[] = [];
  /**
   * The moment a stone has just evolved a Pokemon in the party
   * (`evolveMomentBody`), held until it has been seen and a key ends it, so the
   * press after the one that used the stone cannot wipe it unseen.
   */
  private evolving?: EvolveMomentView & { readonly itemId: string; readonly openedAt: number };
  private menuOverlay?: MenuOverlay;
  /**
   * The pack is the player's to lay out here too: a coil of rope found in a
   * wood is the one moment the room in the bag is a decision, and the bag is
   * one key away from it. Built on first use rather than as a field, because a
   * Phaser scene is not guaranteed to have been constructed before `init`.
   */
  private arrangingValue: GridArranging | undefined;
  /**
   * The one mouse rule for the things carried (the captain, 28 Nov 2026): a
   * tile is dragged onto a Pokémon to use or give it, and a click on it is
   * nothing. The list of who it is for opens as the drag begins, so there is
   * somewhere to let it go (`startDrag`).
   */
  private dragValue: MenuDrag | undefined;
  /** The tile the cursor was on before a mouse drag opened the list, so a drag leaves it there. */
  private cursorBeforeDrag?: string;

  private get drag(): MenuDrag {
    this.dragValue ??= new MenuDrag({
      start: (source) => this.startDrag(source),
      accepts: (source, target) => this.dropAnswer(source, target),
      drop: (source, target) => this.dropOn(source, target),
      refuse: (_source, target, why) => this.refuseDrop(target, why),
      miss: () => this.missDrop(),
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
      sound: (kind) =>
        audioManager.play(kind === 'refused' ? 'denied' : kind === 'take' ? 'menuOpen' : 'select'),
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
    this.onItemUsed = data.onItemUsed;
    this.onItemDropped = data.onItemDropped;
    this.droppedLastOf = undefined;
    this.bike = data.bike;
    this.repel = data.repel;
    this.view = data.view;
    this.finds = data.finds;
    this.partner = data.partner;
    this.usingItemId = undefined;
    this.pupilIndex = undefined;
    this.askedAt = Number.NEGATIVE_INFINITY;
    this.status = undefined;
    this.moment = undefined;
    this.momentTimers = [];
    this.evolving = undefined;
    this.arranging.release();
  }

  public create(): void {
    this.menuOverlay = new MenuOverlay(this, 'bag-menu side-panel is-hugging pixel-ui wood-floor', (event) => this.handleKey(event));
    this.menuOverlay.root.setAttribute('aria-label', 'Raid Pack');
    dockSidePanel(this, this.menuOverlay, this.view);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.view?.covers(0));
    // Lighting the pointed-at item's squares is a class on a block, not a
    // render: the cursor moves on every arrow key and a rebuilt screen would
    // cost the player a beat each time.
    // Both listeners sit on the overlay root and die with it: `MenuOverlay`
    // removes itself from the page on the scene's own shutdown, so there is
    // nothing here for a `close()` to take down by hand.
    this.menuOverlay.root.addEventListener('focusin', (event) => {
      const control = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-item]') : null;
      this.markPack(control?.dataset.item);
      this.nameKeysWhereTheyWork();
    });
    // A square in the pack and the row above it are the same thing asked about
    // two ways (`ui/hoverDescribe.ts`), so pointing at one answers for the
    // other: an item's square moves the cursor to its row, and a Pokemon being
    // carried home - which has no row, because it is not a supply - says what
    // it is on the help line and lights its own blocks.
    this.menuOverlay.root.addEventListener('mouseover', (event) => this.pointAtPack(event));
    // A tap on a thing is a look first, as a click on it is (`menuDrag.ts`):
    // it puts the cursor there, and a tap on the thing under the cursor uses
    // it. One tap went straight to "USE POTION ON" before the pane had said
    // what was tapped (the fresh-phone hunt, 2 Dec 2026, finding 17).
    const root = this.menuOverlay.root;
    root.addEventListener('pointerdown', (event) => {
      const item = (event.target as Element | null)?.closest?.<HTMLElement>('[data-item]');
      this.tapLooksFirst = item !== null && item !== undefined && !fromMouse(event) && root.ownerDocument.activeElement !== item ? item : undefined;
    });
    root.addEventListener(
      'click',
      (event) => {
        const looked = this.tapLooksFirst;
        this.tapLooksFirst = undefined;
        if (looked && (event.target as Element | null)?.closest?.('[data-item]') === looked) {
          event.preventDefault();
          event.stopPropagation();
          looked.focus();
          audioManager.play('select');
        }
      },
      true,
    );
    this.dragValue?.forget();
    this.drag.attach(this.menuOverlay.root);
    this.render();
  }

  public update(_time: number, deltaMs: number): void {
    this.view?.frame(deltaMs);
  }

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
      if (!event.repeat && this.time.now - this.evolving.openedAt >= EVOLVE_MOMENT_ARMING_MS) {
        this.endEvolving();
      }
      return;
    }
    // A piece in the player's hand owns the arrow keys, R, ENTER and ESC: ESC
    // puts it back where it came from rather than shutting the bag on it. R
    // with the cursor on a CARRIED tile turns that thing in the pack.
    const turning = isTurnKey(event) && !this.usingItemId;
    if (this.arranging.handleKey(event, turning ? this.pieceToTurn(document.activeElement) : document.activeElement)) {
      event.preventDefault();
      return;
    }
    // R on what does not turn answers with the refusal rather than nothing,
    // while anything in the pack turns (the keys line names R only on those).
    if (turning && this.packTurns) {
      event.preventDefault();
      audioManager.play('denied');
      return;
    }
    // B is what opened this, so B is what the player will press to leave it.
    if (isOverlayDismissKey(event, 'b')) {
      event.preventDefault();
      if (this.pupilIndex !== undefined) {
        audioManager.play('cancel');
        this.unchoosePupil();
      } else if (this.usingItemId) {
        audioManager.play('cancel');
        this.stopUsing();
      } else {
        this.close();
      }
      return;
    }
    // X puts one of the thing under the cursor down, as the row says: it lies
    // on the tile the player is standing on for the rest of the raid. Never
    // while a piece is in the player's hand - the pad still offers DROP, so it
    // answers rather than being a dead key, as R does on what does not turn.
    if (!this.usingItemId && !event.repeat && event.key.toLowerCase() === 'x') {
      if (this.arranging.held) {
        event.preventDefault();
        audioManager.play('denied');
        return;
      }
      const itemId = this.shownItem();
      if (itemId) {
        event.preventDefault();
        this.dropByKey(itemId);
        return;
      }
    }
    if (this.menuOverlay?.moveCursor(event.key)) {
      event.preventDefault();
      this.droppedLastOf = undefined;
    }
  }

  /**
   * `prefer` is where the cursor should land when the control it was on has
   * gone - the last Potion used up, the recipient list closing again. The
   * cursor is otherwise put straight back where it was.
   */
  private render(prefer: readonly string[] = []): void {
    const root = this.menuOverlay!.root;
    const using = this.usingItem;
    // A message is about the press that caused this render and is spent on it:
    // the next press is answered by the help bar again, as everywhere else.
    const status = this.status;
    this.status = undefined;
    const machine = using ? machineForItem(using) : undefined;
    if (this.moment) {
      root.innerHTML = pixelScreen({
        title: 'Teach a move',
        aside: CLOCK_STOPPED,
        body: teachMomentBody(this.moment),
        hints: 'Any key · back to the pack',
      });
      root.querySelector<HTMLButtonElement>('[data-moment-done]')!.onclick = () => this.endMoment();
      this.menuOverlay!.refocus('[data-moment-done]');
      return;
    }
    if (this.evolving) {
      root.innerHTML = pixelScreen({
        title: 'Raid Pack',
        aside: CLOCK_STOPPED,
        body: evolveMomentBody(this.evolving, 'Back to the pack.'),
        hints: 'Any key · back to the pack',
      });
      root.querySelector<HTMLButtonElement>('[data-moment-done]')!.onclick = () => this.endEvolving();
      this.menuOverlay!.refocus('[data-moment-done]');
      return;
    }
    root.innerHTML = pixelScreen(
      using && machine
        ? {
            title: 'Teach a move',
            back: { label: 'Pack', attribute: 'data-teach-back' },
            close: { attribute: 'data-close' },
            aside: CLOCK_STOPPED,
            body: teachBody({
              item: using,
              machine,
              party: this.party.pokemon,
              carried: this.bag.count(using.id),
              chosen: this.pupilIndex ?? null,
            }),
            hints:
              this.pupilIndex === undefined
                ? 'ARROWS move · ENTER choose · ESC back'
                : 'ENTER teach · ESC choose someone else',
            status,
          }
        : {
            title: 'Pack',
            close: { attribute: 'data-close' },
            aside: CLOCK_STOPPED,
            body: using ? this.recipientBody(using) : this.pocketBody(),
            // The keys that work on the thing under the cursor, rewritten in
            // place as it moves (`nameKeysWhereTheyWork`).
            hints: using ? 'ARROWS move · ENTER give it · ESC back' : packKeys(this.keysUnderCursor()),
            status,
          },
    );
    const on = (selector: string, handler: (button: HTMLButtonElement) => void): void => {
      root.querySelectorAll<HTMLButtonElement>(selector).forEach((button) => {
        button.onclick = () => handler(button);
      });
    };
    this.arranging.attach(root);
    on('[data-close]', () => this.close());
    on('[data-tidy]', () => {
      this.bag.tidy();
      this.arranging.release();
      this.onItemUsed();
      audioManager.play('select');
      this.render();
    });
    on('[data-item]', (button) => this.pressItem(button.dataset.item!));
    on('[data-take]', (button) => this.takeFind(Number(button.dataset.take)));
    on('[data-drop]', (button) => this.dropOne(button.dataset.drop!));
    on('[data-target]', (button) => this.giveTo(Number(button.dataset.target)));
    on('[data-pupil]', (button) => this.choosePupil(Number(button.dataset.pupil)));
    on('[data-teach]', () => this.teachPupil());
    on('[data-teach-cancel]', () => {
      audioManager.play('cancel');
      this.unchoosePupil();
    });
    on('[data-teach-back]', () => {
      audioManager.play('cancel');
      this.stopUsing();
    });
    // Choosing who gets an item, the arrows walk the cards and nothing else:
    // the pack beside them is there to look at and drag from, and ENTER in it
    // would pick a piece up rather than give the item.
    this.menuOverlay!.keepCursorIn(using && !machine ? '[data-target]' : null);
    this.menuOverlay!.refocus(...prefer, ...bagFocusPreference({ choosingPokemon: Boolean(using), teaching: Boolean(machine) }));
    this.drag.refresh();
    this.nameKeysWhereTheyWork();
  }

  /**
   * The pocket's keys line with X and R only where they work on the thing
   * under the cursor or in hand (`packKeys`), rewritten in place as THE MAP's
   * and TEAM's are: the touch pad offers its tray keys off this line.
   */
  private nameKeysWhereTheyWork(): void {
    if (this.usingItemId || this.moment || this.evolving) {
      return;
    }
    const keys = this.menuOverlay?.root.querySelector<HTMLElement>('[data-keys]');
    const line = packKeys(this.keysUnderCursor());
    if (!keys?.dataset || keys.dataset.keys === line) {
      return;
    }
    keys.dataset.keys = line;
    keys.innerHTML = keysLineMarkup(line);
  }

  /** What X and R would do now: X drops what the cursor is on, R turns it or the piece in hand. */
  private keysUnderCursor(): PackKeys {
    const held = this.arranging.held;
    if (held) {
      return { drops: false, turns: this.refTurns(held.ref) };
    }
    // Off the overlay's own document: drawn before the screen is on a page,
    // nothing is under the cursor yet.
    const focused = this.menuOverlay?.root.ownerDocument?.activeElement;
    if (!focused || !this.menuOverlay?.root.contains(focused)) {
      return { drops: false, turns: false };
    }
    const piece = this.pieceToTurn(focused);
    const ref = piece instanceof HTMLElement ? parsePieceRef(piece.closest<HTMLElement>('[data-grid-piece]')?.dataset.gridPiece) : null;
    return { drops: this.shownItem() !== undefined, turns: ref !== null && this.refTurns(ref), takes: focused.closest('[data-take]') !== null };
  }

  /** Whether a piece in the pack is a different shape lying down. */
  private refTurns(ref: GridPieceRef): boolean {
    const placement = placementOf(this.bag.layout(), ref);
    return placement !== null && canRotate(placement);
  }

  /**
   * Every pocket at once, as a grid of the things themselves - HeartGold's bag
   * and Tarkov's stash: each kind its icon at twice its size with how many are
   * carried on its corner, pocket after pocket, and the words for the one under
   * the cursor in the pane below. The squares they are packed
   * into stand beside.
   */
  private pocketBody(): string {
    // In pocket order and without the pockets' bands: a band took a whole row of
    // the grid for two or three tiles, and the next pocket went under the MORE
    // strip. The pictures tell a Potion from a Poké Ball; the pocket is named in
    // the pane for the one under the cursor.
    const tiles = POCKETS.flatMap((pocket) => this.bag.itemsInCategory(pocket).map((item) => this.itemRow(item))).join('');
    const details = POCKETS.flatMap((pocket) => this.bag.itemsInCategory(pocket))
      .map((item, index) => this.itemDetail(item, index === 0))
      .join('');
    const carried = pixelWindow(
      `${
        tiles
          ? `<div class="px-item-tiles px-scroll">${tiles}</div>`
          : '<p class="px-empty">The pack is empty.</p>'
      }${details}`,
      { className: 'raid-pockets', heading: 'Carried', note: `${this.kinds} ${this.kinds === 1 ? 'kind' : 'kinds'}` },
    );
    return `<main class="px-body raid-bag-layout">${carried}<div class="raid-bag-side">${this.packWindow()}${this.findsWindow() || this.partnerWindow()}</div></main>`;
  }

  /**
   * What the room is being made for, in the partner's place while there is any
   * of it: the same tiles as what is carried, each lit once it would go in as
   * the pack now stands. ENTER or a tap takes one, and a mouse drags it onto
   * the squares.
   */
  private findsWindow(): string {
    const left = this.finds?.left() ?? [];
    if (!this.finds || left.length === 0) {
      return '';
    }
    const tiles = left
      .map(({ row, itemId, quantity }) => {
        const item = ITEMS[itemId];
        const squares = this.squares(itemId);
        const fits = this.bag.wouldTakeFind(itemId);
        const help = `${fireRedCaps(item.displayName)}, ${squares} ${squares === 1 ? 'square' : 'squares'}. ${fits ? 'ENTER takes it.' : 'No room for it yet.'}`;
        return pixelItemTile(item, itemCountTag(itemId, quantity), `data-take="${row}" data-help="${escapeAttribute(help)}" ${dragSource('find', row)}`, fits ? [] : ['no-room']);
      })
      .join('');
    return pixelWindow(`<div class="px-item-tiles">${tiles}</div>`, { className: 'finds-window', heading: this.finds.title });
  }

  /** Takes one of the finds: the squares it lands on light up, and the cursor stays among what is left. */
  private takeFind(row: number): void {
    const find = this.finds?.left().find((each) => each.row === row);
    if (!this.finds || !find) {
      return;
    }
    const answer = this.finds.take(row);
    if (answer === 'over') {
      this.close();
      return;
    }
    if (answer === 'refused') {
      this.status = `No room for the ${fireRedCaps(ITEMS[find.itemId].displayName)} yet.`;
    }
    this.render([`[data-take="${row}"]`, '[data-take]']);
    if (answer === 'taken') {
      this.markPack(find.itemId);
    }
  }

  /**
   * The partner's own place, under the squares it takes none of: whatever
   * happens to the pack, it comes home.
   */
  private partnerWindow(): string {
    const partner = this.partner;
    if (!partner || !this.party.pokemon.includes(partner)) {
      return '';
    }
    return pixelWindow(
      // Its icon and its name: the heading already says it comes home, so a
      // sentence or a SAFE tag beside the name only said it again.
      `<div class="px-list"><div class="px-row has-icon is-secured is-partner-place pack-partner">${pixelMonIcon(partner)}<span class="px-row-main"><span class="px-row-line">${pixelPokemonName(partner)}</span></span></div></div>`,
      { className: 'partner-place-window', heading: 'Partner', note: 'comes home' },
    );
  }

  /**
   * One kind carried, as a tile: its icon twice its size, how many on the
   * corner, and what it is said of in the pane and on the help bar. A disc's
   * learners and the Bicycle's riding are said there too, so the grid is all
   * pictures and counts.
   */
  private itemRow(item: ItemDefinition): string {
    // What the keys do with it, and no more: its name, its words and a disc's
    // learners are the pane's beside it, and said again here the help bar read
    // as the pane twice (the fresh-phone hunt, 2 Dec 2026, finding 17).
    // It names the letter the keys line names on it (`packKeys`): R on a thing
    // that turns, where DROP ONE is the card's own button.
    const keys = canRotate(footprintOf(item.id)) ? `${PACK_TURN_KEY} turns it` : `X drops ${this.dropWords(item)}`;
    const help = `${this.useLabel(item)} ${keys}.`;
    const count = itemCountTag(item.id, this.bag.count(item.id));
    const riding = item.effect.type === 'bike' && this.bike?.riding;
    // A thing that goes onto a Pokémon is dragged there; one that is ridden,
    // sprayed or played is a plain button, clicked as it always was.
    const source = goesOntoAPokemon(item) ? ` ${dragSource('item', item.id)}` : '';
    return pixelItemTile(item, count, `data-item="${item.id}" data-shows="${item.id}" data-describes="${describeKey('item', item.id)}" data-help="${escapeAttribute(help)}"${source}`, riding ? ['is-riding'] : []);
  }

  /** What one X puts down: one of a thing, or a money bundle's worth. */
  private dropWords(item: ItemDefinition): string {
    return isCurrency(item.id)
      ? itemAmountFor(item.id, lastBlockOf(item.id, this.bag.count(item.id)))
      : `one ${item.displayName}`;
  }

  /**
   * What the row's Enter does. The Bicycle's is FireRed's own pair of words,
   * because whether the player is riding is the one thing about it that changes.
   */
  private useLabel(item: ItemDefinition): string {
    if (item.effect.type === 'bike') {
      return this.bike?.riding
        ? `${bikeAction(true)}: get off the ${item.displayName}.`
        : `${bikeAction(false)}: ride the ${item.displayName}.`;
    }
    return useLabel(item);
  }

  /**
   * What the pointed-at thing is, under the list: the sentence on the item and
   * the room it is taking, which is the pack's own currency, plus the one deed
   * that is not the row's own Enter.
   */
  private itemDetail(item: ItemDefinition, first: boolean): string {
    const shows = `data-shows="${item.id}"`;
    const squares = this.squares(item.id);
    const freed = squares === 1 ? '1 square' : `${squares} squares`;
    const carried = this.bag.count(item.id);
    // Money is carried in bundles, a square each: what frees a square is the
    // part-filled bundle, and that is what is put down (`lastBlockOf`).
    const dropped = this.dropWords(item);
    const drop = `<button class="px-window px-chip" data-drop="${item.id}" ${shows} data-help="${escapeAttribute(
      `Put ${dropped} on the ground where you stand. It lies there for the rest of the raid, and frees ${freed}.`,
    )}">${keycapMarkup(`${isCurrency(item.id) ? `Drop ${dropped}` : 'Drop one'} [X]`)}</button>`;
    const holding = isCurrency(item.id)
      ? `${itemCountTag(item.id, carried)} carried · ${itemCountTag(item.id, stackSizeOf(item.id))} to ${freed}`
      : `${carried} carried · ${freed} each`;
    const machine = machineForItem(item);
    const learners = machine ? learnersLine(machine, this.party.pokemon) : undefined;
    const tag = item.effect.type === 'bike' && this.bike?.riding ? pixelTag('Riding', 'plain') : '';
    return `<div class="px-detail pack-detail" data-shown-by="${item.id}"${first ? '' : ' hidden'}><span class="px-row-line"><strong class="px-name">${item.displayName}</strong>${kindLabel(item)}${tag}</span><span class="px-wrap">${item.description}</span>${learners ? `<small class="px-wrap">${learners}</small>` : ''}<div class="care-options"><small class="px-label">${holding}</small>${drop}</div></div>`;
  }

  /**
   * Who is getting a Potion. The pocket list gives way to the party rather than
   * standing beside it, because at this point there is exactly one question on
   * the screen and the pack is still drawn alongside to answer the other one.
   * A disc is not given this way: it has a screen of its own (`teachBody`),
   * because what it does depends on who reads it.
   */
  private recipientBody(item: ItemDefinition): string {
    // FireRed's party when an item is being used: the six slots, each with its
    // answer - its HP for a Potion, ABLE or NOT ABLE for a stone - under it.
    const slots = this.party.pokemon
      .map((pokemon, index) => {
        const note = this.targetNote(pokemon, item);
        return pixelPartySlot(pokemon, {
          lead: index === 0,
          note,
          helps: itemWouldHelp(pokemon, item),
          attributes: `data-target="${index}" ${dropTarget('mon', index)} data-item="${item.id}" aria-label="${escapeAttribute(`${pokemon.name}, ${note}`)}" data-help="${escapeAttribute(
            `Use ${item.displayName} on ${pokemon.name}. ${this.targetHelp(pokemon, item) ?? note}`,
          )}"`,
        });
      })
      .join('');
    const list = pixelWindow(
      slots ? `<div class="px-party-slots">${slots}</div>` : '<p class="px-empty">Nobody is deployed.</p>',
      {
        className: 'raid-pockets',
        heading: `Use ${item.displayName} on`,
        note: `${this.bag.count(item.id)} carried`,
      },
    );
    return `<main class="px-body raid-bag-layout">${list}<div class="raid-bag-side">${this.packWindow()}</div></main>`;
  }

  /**
   * The pack, drawn as the squares it is. It stands beside the list rather than
   * over it because the question it answers - how much room is left - is the
   * one the screen is opened with when there is a crate on the ground outside.
   */
  private packWindow(): string {
    const grid = pixelGrid(this.bag.layout(), (itemId) => itemIcon(itemId), {
      label: 'The raid pack',
      arrange: { name: 'pack', ghost: this.arranging.ghostFor('pack'), help: arrangeHelp },
      blockShowsDetail: true,
    });
    // TIDY is the automatic pack made into a deed rather than the only
    // behaviour there is, and it says what it will do because it throws away an
    // arrangement somebody made.
    const tidy = `<div class="px-grid-bar"><button class="px-window px-chip" data-tidy data-help="${escapeAttribute(
      "Pack the bag again from scratch, turning pieces on their side to make them fit. It undoes your own layout.",
    )}">Tidy</button></div>`;
    return pixelWindow(`${grid}${tidy}`, {
      className: 'pack-window',
      heading: 'Pack',
      note: this.packLabel(),
      attributes: dropTarget('pack', 'squares'),
    });
  }

  /** Lights the blocks one thing is standing on, without rebuilding the screen. */
  private markPack(itemId: string | undefined, kind = 'item'): void {
    const key = itemId === undefined ? null : describeKey(kind, itemId);
    this.menuOverlay?.root.querySelectorAll<HTMLElement>('.px-grid-block').forEach((block) => {
      block.classList.toggle('is-marked', key !== null && block.dataset.describes === key);
    });
  }

  /**
   * The pointer resting on the pocket list or the pack. A row and the squares
   * it takes up are the same thing asked about two ways (`ui/hoverDescribe.ts`),
   * so pointing at either lights the squares and reads the row's own line on
   * the help bar - and moves no cursor, because this screen's pointer only
   * previews (`ui/pointerPreview.ts`). A piece of cargo has no row, so it
   * answers on the help line itself. Pointing at nothing puts the squares back
   * on whatever the cursor is on.
   */
  private pointAtPack(event: Event): void {
    const root = this.menuOverlay?.root;
    // A piece in the hand owns the grid: lighting another while one is being
    // carried would say the wrong thing about where it is going.
    if (!root || this.arranging.held) {
      return;
    }
    const pointed = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-describes]') : null;
    if (!pointed?.dataset.describes) {
      this.markPack(this.cursorItem());
      return;
    }
    const { kind, id } = splitDescribeKey(pointed.dataset.describes);
    const line = root.querySelector<HTMLElement>('[data-help-text]');
    if (kind === 'item') {
      this.markPack(id);
      const row = root.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`);
      if (line && row?.dataset.help && pointed.classList.contains('px-grid-block')) {
        line.textContent = row.dataset.help;
      }
      return;
    }
    const piece = this.bag.layout().cargo.find((placement) => placement.cargoId === id);
    if (!piece) {
      return;
    }
    this.markPack(id, 'cargo');
    if (line) {
      const squares = piece.width * piece.height;
      line.textContent = `${piece.name} is riding home in your pack, and is only yours once the raid banks. ${squares} squares.`;
    }
  }

  /** The item whose row the cursor is on, if it is on one. */
  private cursorItem(): string | undefined {
    const active = document.activeElement;
    return active instanceof HTMLElement && this.menuOverlay?.root.contains(active)
      ? active.closest<HTMLElement>('[data-item]')?.dataset.item
      : undefined;
  }

  /**
   * The item the card is answering for: the row the cursor is on, or the piece
   * of it in the squares (`blockShowsDetail`), whose card offers DROP ONE (X)
   * too - a key that did nothing there.
   */
  private shownItem(): string | undefined {
    const active = document.activeElement;
    const piece = active instanceof HTMLElement && this.menuOverlay?.root.contains(active) ? active.closest<HTMLElement>('[data-grid-piece][data-shows]') : null;
    return this.cursorItem() ?? piece?.dataset.shows;
  }

  /**
   * What the row on the recipient list says on its end: the HP a Potion is
   * for, or - for an evolution stone - whether it would work at all, which is
   * FireRed's ABLE / NOT ABLE on its own party screen. HP says nothing about a
   * stone, and a list of HP made a player try the stone on each in turn.
   */
  private targetNote(pokemon: Pokemon, item: ItemDefinition): string {
    if (item.effect.type === 'evolution-stone') {
      return evolutionByStone(pokemon.base.id, item.id) ? 'Able' : 'Not able';
    }
    return `${pokemon.currentHp}/${pokemon.maxHp}\u00a0HP`;
  }

  /** The help line's answer where the tag alone is too short to say it. */
  private targetHelp(pokemon: Pokemon, item: ItemDefinition): string | undefined {
    if (item.effect.type !== 'evolution-stone') {
      return undefined;
    }
    const species = evolutionByStone(pokemon.base.id, item.id);
    return species ? `It would evolve into ${species.name}.` : WONT_HAVE_EFFECT_LINE;
  }

  /** The row's own press: open the recipient list, or say why there is nobody to open it for. */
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
    if (USELESS_IN_THE_FIELD.has(item.effect.type)) {
      audioManager.play('denied');
      this.status = `${item.displayName}: ${useLabel(item)}`;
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
    this.usingItemId = itemId;
    this.askedAt = this.time.now;
    this.status = undefined;
    const first = firstTargetFor(this.party.pokemon, item);
    this.render(first === undefined ? [] : [`[data-target="${first}"]`]);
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

  private stopUsing(): void {
    const wasUsing = this.usingItemId;
    this.usingItemId = undefined;
    this.pupilIndex = undefined;
    this.status = undefined;
    this.render(wasUsing ? [`[data-item="${wasUsing}"]`] : []);
  }

  /** `byDrop`: let go on the Pokémon by a mouse, which is the deed itself rather than a second press. */
  private giveTo(index: number, byDrop = false): void {
    if (!byDrop && this.askedTooRecently()) {
      return;
    }
    const target = this.party.pokemon[index];
    const item = this.usingItem;
    if (!target || !item) {
      return;
    }
    const before = { dexId: target.base.dexId, name: target.base.name };
    const result = useFieldItem(item, target);
    if (result.used && item.effect.type === 'evolution-stone') {
      // An evolution sounds as it does in a fight (`BattleScene.finishEvolution`):
      // the fanfare, then the species it became. Its cry is fetched now, and
      // waits for the fanfare to finish however soon it arrives.
      audioManager.play('evolved');
      const species = target.base.dexId;
      void audioManager.loadCries([species]).then(() => audioManager.play('cry', { species }));
    } else {
      audioManager.play(result.used ? 'heal' : 'denied');
    }
    if (result.used) {
      this.spend(item);
    }
    this.usingItemId = undefined;
    if (result.used && item.effect.type === 'evolution-stone') {
      this.evolving = {
        fromDexId: before.dexId,
        fromName: before.name,
        toDexId: target.base.dexId,
        toName: target.base.name,
        shiny: target.shiny,
        said: result.message,
        itemId: item.id,
        openedAt: this.time.now,
      };
      this.render();
      return;
    }
    this.status = result.message;
    this.render([`[data-item="${item.id}"]`]);
  }

  // --- the mouse's drag (`ui/menuDrag.ts`) -------------------------------------

  /** A tile picked up: the list of who it is for opens under the pointer. */
  private startDrag(source: DragRef): void {
    const item = source.kind === 'item' ? this.itemById(source.id) : undefined;
    if (!item) {
      return;
    }
    this.cursorBeforeDrag = this.cursorItem();
    this.usingItemId = item.id;
    this.pupilIndex = undefined;
    this.askedAt = this.time.now;
    this.status = undefined;
    this.render();
  }

  /** Whether the Pokémon under a carried thing would take it - lit green, or greyed with why. */
  private dropAnswer(source: DragRef, target: DragRef): DropAnswer | null {
    if (source.kind === 'find') {
      const find = this.finds?.left().find(({ row }) => row === Number(source.id));
      return find && target.kind === 'pack' ? (this.bag.wouldTakeFind(find.itemId) ? { ok: true } : { ok: false, why: `No room for the ${fireRedCaps(ITEMS[find.itemId].displayName)} yet.` }) : null;
    }
    const item = source.kind === 'item' ? this.itemById(source.id) : undefined;
    const pokemon = target.kind === 'mon' ? this.party.pokemon[Number(target.id)] : undefined;
    if (!item || !pokemon) {
      return null;
    }
    const machine = machineForItem(item);
    if (machine) {
      return canChoosePupil(pupilVerdict(machine, pokemon))
        ? { ok: true }
        : { ok: false, why: `${pokemon.name.toUpperCase()}: ${pupilOutcome(machine, pokemon)}` };
    }
    const why = fieldItemRefusal(item, pokemon);
    return why === null ? { ok: true } : { ok: false, why };
  }

  /**
   * Let go on a Pokémon: what ENTER on its card does. A disc only chooses the
   * pupil and asks, because reading it cannot be undone - TEACH is the deed.
   */
  private dropOn(source: DragRef, target: DragRef): void {
    if (source.kind === 'find') {
      this.takeFind(Number(source.id));
      return;
    }
    const index = Number(target.id);
    const item = this.itemById(source.id);
    if (item && machineForItem(item)) {
      this.choosePupil(index);
      return;
    }
    this.giveTo(index, true);
    this.restoreCursorAfterDrag();
  }

  /** Let go on a Pokémon it would do nothing for: back in the pack, and why. */
  private refuseDrop(_target: DragRef, why: string | undefined): void {
    audioManager.play('denied');
    this.usingItemId = undefined;
    this.pupilIndex = undefined;
    this.status = why;
    this.render();
    this.restoreCursorAfterDrag();
  }

  /** Let go on nobody: back in the pack, with nothing chosen. */
  private missDrop(): void {
    audioManager.play('denied');
    this.usingItemId = undefined;
    this.pupilIndex = undefined;
    this.status = undefined;
    this.render();
    this.restoreCursorAfterDrag();
  }

  /** A mouse's deed leaves the cursor where it was before the drag (the captain, 28 Nov 2026). */
  private restoreCursorAfterDrag(): void {
    const was = this.cursorBeforeDrag;
    this.cursorBeforeDrag = undefined;
    if (was && !this.usingItemId && !this.moment && !this.evolving) {
      this.menuOverlay?.refocus(`[data-item="${CSS.escape(was)}"]`);
    }
  }

  /** Whether a press is the second half of the double-tap that asked the question it would answer. */
  private askedTooRecently(): boolean {
    return this.time.now - this.askedAt < RELEASE_ARMING_MS;
  }

  /** Back to the pack from the evolution moment, with its line said there. */
  private endEvolving(): void {
    const evolving = this.evolving;
    if (!evolving) {
      return;
    }
    this.evolving = undefined;
    this.status = evolving.said;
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
    openMoveChooser(this, { pokemon: target, incoming: outcome.move, canDefer: false, source, spendsSource: !outcome.machine.reusable, beside: true }, (choice) => {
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
    });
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
    const machine = machineForItem(item);
    if (learned && machine) {
      this.startMoment({ item, machine, pokemon: target }, message);
      return;
    }
    this.status = message;
    this.render([`[data-item="${item.id}"]`]);
  }

  /**
   * The disc is read: the move is tried once at a practice post for two
   * seconds, then the pack again with the line that says so. Nothing in it
   * spends anything or costs the raid clock - the world is paused under the
   * pack - and any key cuts it short.
   */
  private startMoment(view: TeachMomentView, said: string): void {
    this.moment = { ...view, said, openedAt: this.time.now };
    this.momentTimers = [
      this.time.delayedCall(TEACH_MOMENT_HIT_MS, () => audioManager.play(teachMomentHitSound(view.machine))),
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
    this.status = moment.said;
    const itemId = moment.item.id;
    this.render(this.bag.count(itemId) > 0 ? [`[data-item="${itemId}"]`] : []);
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

  /** The row's own press on a Repel: sprayed and spent, or refused and kept. */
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
   * X on the row under the cursor - unless X has just put the last of
   * something down, and the cursor is on a row the player has not pointed at
   * since (`droppedLastOf`).
   */
  private dropByKey(itemId: string): void {
    if (this.droppedLastOf !== undefined) {
      audioManager.play('denied');
      this.status = `That was the last ${this.droppedLastOf}. Point at what to drop next, then DROP ONE (X).`;
      this.render([`[data-item="${itemId}"]`]);
      return;
    }
    const item = this.itemById(itemId);
    this.dropOne(itemId);
    if (item && this.bag.count(itemId) === 0) {
      this.droppedLastOf = isCurrency(itemId) ? 'of your money' : item.displayName;
    }
  }

  /** Puts one of the chosen item on the ground, and says the room it bought. */
  private dropOne(itemId: string): void {
    const item = this.itemById(itemId);
    const quantity = item ? lastBlockOf(item.id, this.bag.count(item.id)) : 0;
    if (!item || !this.bag.remove(item.id, quantity)) {
      return;
    }
    audioManager.play('menuClose');
    this.onItemDropped?.(item.id, quantity);
    this.onItemUsed();
    const dropped = isCurrency(item.id) ? itemAmountFor(item.id, quantity) : item.displayName;
    this.status = `Dropped ${dropped}. ${this.packLabel()}.`;
    this.render([`[data-item="${item.id}"]`]);
  }

  private close(): void {
    this.dragValue?.forget();
    audioManager.play('menuClose');
    this.scene.stop();
    this.scene.resume('world');
  }

  private get carried(): readonly ItemDefinition[] {
    return POCKETS.flatMap((pocket) => this.bag.itemsInCategory(pocket));
  }

  private get kinds(): number {
    return this.carried.length;
  }

  private itemById(itemId: string): ItemDefinition | undefined {
    return this.carried.find((item) => item.id === itemId);
  }

  private get usingItem(): ItemDefinition | undefined {
    return this.usingItemId === undefined ? undefined : this.itemById(this.usingItemId);
  }

  private packLabel(): string {
    const layout = this.bag.layout();
    const total = this.bag.capacity === null ? layout.cellsTotal : gridCells(this.bag.capacity);
    return `${layout.cellsUsed}/${total} squares`;
  }

  private squares(itemId: string): number {
    const footprint = footprintOf(itemId);
    return footprint.width * footprint.height;
  }

  /** Whether anything in the pack is longer one way than the other, and so turns. */
  private get packTurns(): boolean {
    const layout = this.bag.layout();
    return layout.placements.some(canRotate) || layout.cargo.some(canRotate);
  }

  /**
   * The piece R turns: the one the cursor is on in the pack, or, with the
   * cursor on a CARRIED tile, the first of that thing's own pieces that turns.
   */
  private pieceToTurn(focused: Element | null): Element | null {
    const tile = focused instanceof HTMLElement && !focused.closest('[data-grid]') ? focused.closest<HTMLElement>('[data-item]') : null;
    const itemId = tile?.dataset.item;
    if (!itemId) {
      return focused;
    }
    const layout = this.bag.layout();
    const index = layout.placements.findIndex((placement) => placement.itemId === itemId && canRotate(placement));
    if (index < 0) {
      return focused;
    }
    const key = pieceRefKey(itemRefAt(layout, index)).replace(/["\\]/g, '\\$&');
    return this.menuOverlay?.root.querySelector(`[data-grid="pack"] [data-grid-piece="${key}"]`) ?? focused;
  }
}

/** R, the key that turns a piece in the pack, with no modifier (`arrangeIntentFor`). */
function isTurnKey(event: KeyboardEvent): boolean {
  return !event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === PACK_TURN_KEY.toLowerCase();
}

/**
 * Whether a carried thing is used or given by putting it on a Pokémon, and so
 * is dragged there: medicine, a stone, a disc. The Bicycle, a Repel and the
 * flute are pressed, and what does nothing in the field is pressed to be told so.
 */
function goesOntoAPokemon(item: ItemDefinition): boolean {
  const type = item.effect.type;
  return type !== 'flute' && type !== 'bike' && type !== 'repel' && !USELESS_IN_THE_FIELD.has(type);
}

/**
 * What a Pokémon would say to a thing put on it, asked before anything is
 * spent: null when it would work, else the line `useFieldItem` would answer.
 * It is that function's rule read without its deed, so a tile held over a
 * Pokémon at full health is greyed before it is let go.
 */
export function fieldItemRefusal(item: ItemDefinition, pokemon: Pokemon): string | null {
  const effect = item.effect;
  if (effect.type === 'heal') {
    return pokemon.isFainted || pokemon.currentHp >= pokemon.maxHp ? WONT_HAVE_EFFECT_LINE : null;
  }
  if (effect.type === 'cure-status') {
    return pokemon.isFainted || pokemon.primaryStatus !== effect.status ? WONT_HAVE_EFFECT_LINE : null;
  }
  if (effect.type === 'evolution-stone') {
    return evolutionByStone(pokemon.base.id, item.id) ? null : WONT_HAVE_EFFECT_LINE;
  }
  return null;
}

/**
 * Who the recipient list opens on: the one the item is for - for medicine that
 * heals, the first hurt in the team, who walks at the player's heel and fights
 * next (`whoToHealFirst`), the first it would cure or evolve otherwise - and the lead when it would do nothing for
 * anybody. It opened on the lead whatever the item, so Oak's "give MEOWTH a
 * POTION" and two presses of SPACE spent it on a Charmander 4 HP down (the
 * overnight retest's key masher, 23 Nov 2026).
 */
export function firstTargetFor(party: readonly Pokemon[], item: ItemDefinition): number | undefined {
  if (item.effect.type === 'heal') {
    return whoToHealFirst(party.map((pokemon) => ({ currentHp: pokemon.isFainted ? 0 : pokemon.currentHp, maxHp: pokemon.maxHp })));
  }
  const helped = party.findIndex((pokemon) => itemWouldHelp(pokemon, item));
  return helped === -1 ? undefined : helped;
}

/**
 * Whether giving the item to this one would do anything: a heal for one hurt
 * and standing, a cure for one with that very status, a stone for one it
 * evolves - `useFieldItem`'s own rules, asked before it is spent. The
 * recipient list lights the ones it would help and dims the rest, so the
 * poisoned one is seen before a name is read (the captain, 3 Dec 2026: "it
 * didn't tell me which Pokemon was poisoned"). Undefined for an item that is
 * not that kind of question.
 */
export function itemWouldHelp(pokemon: Pokemon, item: ItemDefinition): boolean | undefined {
  const effect = item.effect;
  switch (effect.type) {
    case 'heal':
      return !pokemon.isFainted && pokemon.currentHp < pokemon.maxHp;
    case 'cure-status':
      return !pokemon.isFainted && pokemon.primaryStatus === effect.status;
    case 'evolution-stone':
      return evolutionByStone(pokemon.base.id, item.id) !== undefined;
    default:
      return undefined;
  }
}
