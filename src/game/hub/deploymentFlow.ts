import {
  arrangementOf,
  BASE_SECURE_GRID,
  bestPackIn,
  blocksFor,
  cargoCells,
  EMPTY_ARRANGEMENT,
  fitsInGrid,
  footprintOf,
  getItemById,
  gridCells,
  isFoundOnly,
  isPack,
  ItemCategory,
  packContents,
  packGridFor,
  packName,
  packsIn,
  packSquares,
  RAID_BAG_GRID,
  roomFor,
  stackSizeOf,
  tidyArrangement,
  type GridArrangement,
  type GridCargo,
  type GridPacking,
  type GridPlacement,
  type GridSize,
  type ItemId,
  type PackItemId,
} from '../items';
import { evolutionFamily } from '../pokemon/evolution';
import { cargoSquaresLabel, POKEMON_STAGE_FOOTPRINTS, pokemonCargo } from '../pokemon/pokemonCargo';
import {
  autofillSecureSlot,
  DEFAULT_SECURE_PREFERENCE,
  type SecurePreference,
} from './secureAutofill';
import { BASE_SECURE_POKEMON } from '../objectives/contracts';
import {
  grownSecureGrid,
  secureGrowthAdvice,
  secureGrowthLeft,
  type SecureGrowthRoute,
} from './secureGrowth';
import type { ItemStack, SecureSlot as RunSecureSlot } from '../run';
import type { RunInsertionId } from '../run/runGeneration';
import type { SecureSlot as StashSecureSlot, Stash, StashedPokemon } from '../stash';

export const MAX_RUN_PARTY = 6;

/**
 * The most of the pack the stash's medicine is packed into by default.
 *
 * The captain, 2026-09-23, on a playtest that lost its first fight with an
 * empty bag: "put the stash's medicine in the pack by default". The playtest's
 * numbers are why: a Lv 5 starter beats the first contract's checkpoint 2-8%
 * of the time with no Potions and 85-92% with the three a fresh save holds,
 * and nothing on the way to the raid said the pack was empty.
 *
 * Half, and not all of it, because a pack filled wall to wall with Potions has
 * no room for what a raid is *for*: a vault that has banked twenty Potions
 * would otherwise open every loadout with no square left for a find. A fresh
 * save's three Potions are three squares of eighteen.
 */
export const MEDICINE_PREPACK_SHARE = 0.5;

/**
 * How many Poké Balls the default packs, on the same terms as the medicine. A
 * first raid with none could catch nothing and was told so in red at the rail; three
 * squares of eighteen leave room for a catch and a find, and a Pokémon is what most
 * of the people playing this game came for.
 */
export const BALLS_PREPACKED = 3;

/**
 * Why a fainted Pokemon stays out of the raid party: the row's help line and
 * the refusal of a press on it. Said, where "has fainted and cannot fight. Joy
 * can revive your only Pokémon." read as a rule (the first-missions hunt, 6 Dec 2026).
 */
export const faintedRefusal = (name: string, only = false): string =>
  only
    ? `${name.toUpperCase()} has fainted, and it's your only Pokémon. Joy can revive it.`
    : `${name.toUpperCase()} has fainted and can't fight. Joy can revive it.`;

/**
 * What the *base* has built: the container a wipe cannot touch, and how many
 * Pokemon it protects.
 *
 * Both belong to the save rather than to this class - contracts, Brock
 * and a rented berth enlarge them - so preparation is told its capacities
 * instead of assuming them. The pack is deliberately not here: it is gear out
 * of the vault rather than a capacity of the base, so it is chosen on the
 * loadout and read off the chosen pack (`../items/packs`).
 */
export interface LoadoutCapacity {
  readonly pokemon: number;
  readonly secureGrid: GridSize;
  /**
   * The ways this save can still grow the container (`./secureGrowth`), so a
   * refusal advises only what the player can do: a container fully built
   * cannot be told to grow, and a Pokemon three squares tall fits none.
   */
  readonly secureGrowth: readonly SecureGrowthRoute[];
}

export const BASE_LOADOUT_CAPACITY: LoadoutCapacity = {
  pokemon: BASE_SECURE_POKEMON,
  secureGrid: BASE_SECURE_GRID,
  secureGrowth: secureGrowthLeft([], [], false),
};

/**
 * Whether a Pokemon could go into the secure container: `fits` when it fits the
 * container as built once nothing else is in it, `grow` when only a bigger one
 * holds it and this save can still build that, `never` when no container it
 * can ever have would.
 */
export type SecureFit = 'fits' | 'grow' | 'never';

/** What RESCUE's press on a friend or the bag did: up, down, too big to, or nothing at all. */
export type RescueAnswer = 'up' | 'down' | 'too-big' | 'no';

/**
 * Why a Pokemon fits no container, as the middle of a sentence. It is nearly
 * always its height: a third stage is three squares tall and the container is
 * two however many columns it grows (`../objectives/contracts`'s `secureGrid`).
 */
export function secureNeverReason(piece: { readonly width: number; readonly height: number }, grid: GridSize): string {
  return Math.min(piece.width, piece.height) > grid.height
    ? `it is ${piece.width}x${piece.height}, and it only ever grows sideways from ${grid.height} squares tall`
    : `it is ${piece.width}x${piece.height}, and no container this base can build is that wide`;
}

/** One pack the vault holds, as the loadout lists it. */
export interface PackChoice {
  readonly itemId: PackItemId;
  readonly name: string;
  readonly squares: number;
  /** How many of this pack are in the vault, this raid's one included. */
  readonly held: number;
  readonly chosen: boolean;
  /** Set when choosing this pack would not hold what is already packed. */
  readonly wouldNotHold?: string;
}

/**
 * Preparation is a set of choices with one way out of it. A player walks about
 * THE RAID ARENA's hall choosing what to risk, in any order and as often as they
 * like (`base/arenaKit.ts`), and only when they look down from the rim is the
 * plan `confirm`ed. `deploy()` refuses to hand anything back before that, so a
 * raid can never begin with a loadout the player did not look at.
 */
export type DeploymentStep = 'loadout' | 'confirm';

/** Everything a confirmed plan hands to the run manager and the raid scene. */
export interface Deployment {
  readonly insertionId: RunInsertionId;
  readonly party: readonly StashedPokemon[];
  readonly items: readonly ItemStack[];
  /** The pack worn into this raid, which a lost raid destroys with its contents. */
  readonly packItemId?: PackItemId;
  readonly secureSlot: RunSecureSlot;
  readonly stashSecureSlot: StashSecureSlot;
  /** What the container was filled with, so the next raid can start from it. */
  readonly securePreference: SecurePreference;
  /** True when the player never touched the container and the autofill chose. */
  readonly secureFilledForYou: boolean;
  /** How the player laid the pack out, so the raid deploys the pack they packed. */
  readonly bagArrangement: GridArrangement;
  /** How the player laid the secure container out, remembered the same way. */
  readonly secureArrangement: GridArrangement;
}

/** What goes before the reason nobody can jump (`DeploymentFlow.notReady`). */
export const RIM_REFUSED_TITLE = 'Nobody can jump yet';

/** What a save remembers about how the two containers were laid out. */
export interface LoadoutArrangements {
  readonly bag: GridArrangement;
  readonly secure: GridArrangement;
}

export const EMPTY_LOADOUT_ARRANGEMENTS: LoadoutArrangements = {
  bag: EMPTY_ARRANGEMENT,
  secure: EMPTY_ARRANGEMENT,
};

export class DeploymentFlow {
  private stash: Stash;
  private selectedPokemonIds: string[] = [];
  /** Who `packSomebodyIfBenchEmpty` stood on an empty bench, until the player changes it. */
  private standInId: string | undefined;
  private readonly selectedItems = new Map<ItemId, number>();
  private securedPokemonIds: string[] = [];
  /** How many of each kind is in the secure container, by id. */
  private readonly securedItemCounts = new Map<ItemId, number>();
  private insertion: RunInsertionId;
  private currentStep: DeploymentStep = 'loadout';
  /** The squares the secure container has. */
  public readonly secureGrid: GridSize;
  /** What is left to grow the container by, as the save stands. */
  public readonly secureGrowth: readonly SecureGrowthRoute[];
  /**
   * The pack being worn this raid, or undefined for a vault with none.
   *
   * It opens on the biggest pack in the vault and is the player's from the
   * moment they touch it, exactly as the secure container is - a default, never
   * a cage. Nothing about it is stored: which packs are owned is the vault's
   * item counts, and which one is worn is this raid's decision.
   */
  private packItemIdValue: PackItemId | undefined;
  /** How many Pokemon the secure container protects. */
  public readonly securePokemonSlots: number;
  /** What the container filled itself with last raid, and whether to lead with Pokemon. */
  private readonly preference: SecurePreference;
  /**
   * Every species of the starter's line, so the container can lead with the
   * starter once the partner itself is lost. Empty when the save names no
   * starter.
   */
  private readonly partnerSpecies: ReadonlySet<string>;
  /**
   * Set the moment the player changes anything in the container. Until then the
   * container refills itself as the loadout changes; afterwards it is theirs,
   * because an auto-fill that overwrites a decision is not a default, it is a
   * screen arguing with the person using it.
   */
  private secureTouched = false;
  /** Things a friend took the room of at RESCUE, to go back when it hops down (`rescueFriend`). */
  private readonly stoodAside = new Map<ItemId, number>();
  /**
   * The seats the player chose in each container, carried in from the save and
   * out again on deploy. Empty means nothing has been arranged, which is the
   * automatic pack exactly as it was - see `../items/itemGrid`.
   */
  private bagSeats: GridArrangement;
  /** What the pack put on last had no squares for (`wearPack`). */
  private hadNoRoom: Record<string, number> = {};
  private secureSeats: GridArrangement;
  /**
   * Set once either container has been laid out by hand. After that the whole
   * layout is written down again on every change, so packing one more Potion
   * cannot shuffle what the player placed.
   */
  private bagArranged: boolean;
  private secureArranged: boolean;
  /**
   * What the default put in the pack, by kind, so a row can say "packed for
   * you" for exactly as long as the player has not changed it. The next loadout
   * packs it again, and no less of it than this one had (`packedForYou`).
   */
  private readonly prepacked = new Map<ItemId, number>();
  /**
   * Medicine the default left out only because the pack worn had no share for
   * it: still the default's to pack, so a bigger pack brings it back, until the
   * player sets a count of that kind themselves.
   */
  private readonly squeezedOut = new Set<ItemId>();
  /**
   * Kinds the player took out of the pack themselves. The default never packs
   * one of them again: it fills in around a choice, and taking every Potion
   * off the rack is a choice too - the rack put them all back the moment the
   * hall was walked out of and into again (playtests of 22 Nov 2026).
   */
  private readonly takenOut = new Set<ItemId>();

  public constructor(
    stash: Stash,
    insertionId: RunInsertionId = 'floodplain-relay',
    capacity: LoadoutCapacity = BASE_LOADOUT_CAPACITY,
    preference: SecurePreference = DEFAULT_SECURE_PREFERENCE,
    arrangements: LoadoutArrangements = EMPTY_LOADOUT_ARRANGEMENTS,
    partnerSpeciesId: string | null = null,
    lastBench: readonly string[] = [],
    lastPack: Readonly<Record<string, number>> = {},
    leftOut: readonly string[] = [],
    lastFilled: Readonly<Record<string, number>> = {},
    lastWorn?: string,
  ) {
    this.stash = stash;
    this.partnerSpecies = new Set(
      partnerSpeciesId ? evolutionFamily(partnerSpeciesId).map((species) => species.id) : [],
    );
    this.insertion = insertionId;
    this.secureGrid = capacity.secureGrid;
    this.secureGrowth = capacity.secureGrowth;
    this.securePokemonSlots = capacity.pokemon;
    this.preference = preference;
    this.packItemIdValue = isPack(lastWorn ?? '') && stash.itemCount(lastWorn ?? '') > 0 ? (lastWorn as PackItemId) : bestPackIn(stash.listItems());
    this.bagSeats = arrangements.bag;
    this.secureSeats = arrangements.secure;
    this.bagArranged = arrangements.bag.items.length > 0 || arrangements.bag.cargo.length > 0;
    this.secureArranged =
      arrangements.secure.items.length > 0 || arrangements.secure.cargo.length > 0;
    for (const itemId of leftOut) {
      if (!(lastPack[itemId] > 0)) {
        this.takenOut.add(itemId as ItemId);
      }
    }
    this.packLastPack(lastPack);
    this.packNoLess(Object.entries(lastFilled).filter(([itemId]) => !(lastPack[itemId] > 0)) as [ItemId, number][]);
    this.packMedicine();
    this.packBalls();
    this.packLonePokemon();
    this.packLastBench(lastBench);
  }

  /**
   * Puts back what the pack held as the player left it, before the default
   * medicine and balls fill in around it (they never pack over a choice): the
   * Old Rod and the Poke Balls laid out at the rack came home from a raid and
   * were back on the shelf, and only the default was packed again (the
   * overnight playtest of 20 Nov 2026). As much of each as the vault still
   * holds and the pack will take; what was spent or lost is simply short.
   */
  private packLastPack(lastPack: Readonly<Record<string, number>>): void {
    for (const [itemId, quantity] of Object.entries(lastPack)) {
      if (this.stash.itemCount(itemId) > 0 && quantity > 0) {
        this.setItemQuantity(itemId as ItemId, quantity);
      }
    }
  }

  /**
   * Puts back who went down last raid, as a default and never a cage, the way
   * the medicine is packed: home from a raid, SPACE at the rim and ENTER are all
   * going again should ask, and a team of two or more was otherwise on the bench
   * for one raid only and walked back to it every time (the third Arena sweep).
   * Anybody lost is simply not in the vault, and anybody fainted cannot fight, so
   * neither is there; nobody left says so at the rim as an empty bench always has.
   */
  private packLastBench(lastBench: readonly string[]): void {
    const held = this.stash.listPokemon();
    for (const id of lastBench) {
      const stored = held.find((each) => each.id === id);
      if (stored && !stored.pokemon.isFainted && !this.selectedPokemonIds.includes(id)) {
        this.togglePokemon(id);
      }
    }
  }

  /**
   * Puts a vault's only Pokemon in the raid party, as a default and never a
   * cage, the way the medicine is packed: a player with one Pokemon has one
   * party to send, and was made to ADD it again on every raid under "0/6
   * POKEMON PACKED" (playtest 47). One that cannot fight is left out, because a
   * party of one fainted Pokemon is no party; a team comes back as `packLastBench`
   * puts it.
   */
  /**
   * A lone Pokemon revived while the loadout is open goes into the party as it
   * would have at the door: it was left out only because it had fainted, and a
   * fainted Pokemon is never packed (`togglePokemon`).
   */
  public packRevivedLonePokemon(): void {
    if (this.selectedPokemonIds.length === 0) {
      this.packLonePokemon();
    }
  }

  /**
   * Somebody on the bench when nobody was left there: the partner if they can
   * fight, else whoever is strongest. A save from before the bench remembered
   * anybody, or one whose last team has gone, got to the rail with Pokémon at
   * base and was sent seventeen tiles back to fetch one. One, because the rest
   * of a team is a choice, and a default that risks them is not a default.
   */
  public packSomebodyIfBenchEmpty(): void {
    if (this.selectedPokemonIds.length > 0) {
      return;
    }
    const fit = this.stash.listPokemon().filter((stored) => !stored.pokemon.isFainted);
    const partner = this.stash.partner();
    const first =
      partner && !partner.pokemon.isFainted
        ? partner
        : [...fit].sort((one, other) => other.pokemon.level - one.pokemon.level)[0];
    if (first) {
      this.togglePokemon(first.id);
      this.standInId = first.id;
    }
  }

  /**
   * Whether the bench holds only the one the hall stood there because nobody
   * else could (`packSomebodyIfBenchEmpty`), untouched since. That is not a team
   * the player chose, so it is never written back as one.
   */
  public get benchIsStandIn(): boolean {
    return this.standInId !== undefined && this.selectedPokemonIds.length === 1 && this.selectedPokemonIds[0] === this.standInId;
  }

  private packLonePokemon(): void {
    const [only, ...others] = this.stash.listPokemon();
    if (only && others.length === 0 && !only.pokemon.isFainted) {
      this.togglePokemon(only.id);
    }
  }

  /**
   * Puts back what the default had in the pack a moment ago, before it fills in
   * around the player's choices again. Beside a choice it packs less: one GREAT
   * BALL packed, THE CHEST shut and opened, and the three plain balls it had
   * packed were gone without a word, and so were Potions beside a stronger
   * medicine (the new-phone testers, 22 Dec 2026). Medicine only where it is
   * within the share of the pack now worn, so a smaller pack still takes less
   * of it and has squares for what is found.
   */
  private packNoLess(held: readonly (readonly [ItemId, number])[]): void {
    const medicineSquares = held.reduce((squares, [itemId, quantity]) => {
      const { width, height } = footprintOf(itemId);
      return isBallItem(itemId) ? squares : squares + quantity * width * height;
    }, 0);
    const withinShare = medicineSquares <= Math.floor(gridCells(this.bagGrid) * MEDICINE_PREPACK_SHARE);
    for (const [itemId, quantity] of held) {
      if (quantity > 0 && !this.takenOut.has(itemId) && this.stash.itemCount(itemId) > 0 && (withinShare || isBallItem(itemId))) {
        this.setItemQuantity(itemId, quantity);
        this.prepacked.set(itemId, this.itemQuantity(itemId));
      }
    }
  }

  /**
   * Puts the stash's medicine in the pack, as a default and never a cage - the
   * same rule the worn pack and the secure container follow. Every row can
   * take it straight back out, and each says it was packed for the player
   * until they touch it, so the pack is still visibly the player's decision.
   *
   * Medicine only: a Poke Ball is a choice about what the raid is for, while a
   * Potion is what lets the raid's first fight be won at all.
   */
  private packMedicine(only?: readonly ItemId[]): void {
    const medicine = this.stashMedicine;
    // Medicine the player packed themselves counts against the share and is
    // never re-packed: the default fills in around a choice, never over one.
    let budget = medicine.reduce((left, itemId) => {
      const { width, height } = footprintOf(itemId);
      return left - this.itemQuantity(itemId) * width * height;
    }, Math.floor(gridCells(this.bagGrid) * MEDICINE_PREPACK_SHARE));
    for (const itemId of medicine.filter((candidate) => (only === undefined || only.includes(candidate)) && !this.takenOut.has(candidate))) {
      const { width, height } = footprintOf(itemId);
      const already = this.itemQuantity(itemId);
      // A count the player packed is theirs, and already off the budget.
      if (already > 0 && !this.isPrepacked(itemId)) {
        continue;
      }
      const wanted = Math.min(this.stash.itemCount(itemId), already + Math.max(0, Math.floor(budget / (width * height))));
      if (wanted > already) {
        this.setItemQuantity(itemId, wanted);
      }
      const packed = this.itemQuantity(itemId);
      if (packed > 0) {
        this.prepacked.set(itemId, packed);
        budget -= (packed - already) * width * height;
      } else {
        this.squeezedOut.add(itemId);
      }
    }
  }

  /** A few of the plainest ball the stash holds, unless the player has packed one of their own. */
  private packBalls(only?: readonly ItemId[]): void {
    // The plainest, not the first the stash lists: a kind used up and bought
    // again is listed last, and GREAT BALLS were packed in its place.
    const [ball] = Object.keys(this.stash.listItems())
      .filter((itemId) => isBallItem(itemId) && this.stash.itemCount(itemId) > 0)
      .sort((one, other) => catchMultiplier(one) - catchMultiplier(other)) as ItemId[];
    const packed = this.items.filter(({ itemId }) => isBallItem(itemId));
    const chosen = packed.some(({ itemId }) => !this.isPrepacked(itemId));
    if (!ball || chosen || this.takenOut.has(ball) || (only !== undefined && !only.includes(ball))) {
      return;
    }
    const already = this.itemQuantity(ball);
    const others = packed.reduce((count, { quantity }) => count + quantity, 0) - already;
    const room = gridCells(this.bagGrid) - this.bagCells.used;
    const wanted = Math.min(BALLS_PREPACKED - others, this.stash.itemCount(ball), already + room);
    if (wanted > already) {
      this.setItemQuantity(ball, wanted);
      this.prepacked.set(ball, this.itemQuantity(ball));
    }
  }

  /** Every kind of medicine the stash holds, in the order the stash lists it. */
  private get stashMedicine(): ItemId[] {
    return Object.keys(this.stash.listItems())
      .filter((itemId) => getItemById(itemId)?.category === ItemCategory.Medicine)
      .map((itemId) => itemId as ItemId);
  }

  /** The medicine in the pack right now. */
  private get packedMedicine(): ItemId[] {
    return this.stashMedicine.filter((itemId) => this.itemQuantity(itemId) > 0);
  }

  /** Whether this row is still exactly what the default packed. */
  public isPrepacked(itemId: ItemId): boolean {
    const packed = this.itemQuantity(itemId);
    return packed > 0 && this.prepacked.get(itemId) === packed;
  }

  /** The seats the player chose in the pack. */
  public get bagArrangement(): GridArrangement {
    return this.bagSeats;
  }

  /** The seats the player chose in the secure container. */
  public get secureArrangement(): GridArrangement {
    return this.secureSeats;
  }

  /** Lays the pack out as the player asked, and freezes what actually packed. */
  public arrangeBag(arrangement: GridArrangement): void {
    this.bagSeats = arrangement;
    this.bagArranged = true;
    this.bagSeats = arrangementOf(this.bagLayout());
  }

  /** The same for the container a wipe cannot touch. */
  public arrangeSecure(arrangement: GridArrangement): void {
    this.secureSeats = arrangement;
    this.secureArranged = true;
    this.secureSeats = arrangementOf(this.secureLayout());
  }

  /** Packs the pack again from scratch, rotation allowed: the TIDY control. */
  public tidyBag(): void {
    this.bagSeats = tidyArrangement(this.packedContents, this.bagGrid);
    this.bagArranged = true;
  }

  public tidySecure(): void {
    this.secureSeats = tidyArrangement(this.securedContents, this.secureGrid, this.securedCargo);
    this.secureArranged = true;
  }

  /**
   * Writes both layouts down again after the loadout changed.
   *
   * Only for a container the player has arranged: one they have not still packs
   * itself every time, which is every save that never opens the grid.
   */
  private holdLayouts(): void {
    if (this.bagArranged) {
      this.bagSeats = arrangementOf(this.bagLayout());
    }
    if (this.secureArranged) {
      this.secureSeats = arrangementOf(this.secureLayout());
    }
  }

  /** The pack this raid is packed into, or undefined when the vault holds none. */
  public get packItemId(): PackItemId | undefined {
    return this.packItemIdValue !== undefined && this.stash.itemCount(this.packItemIdValue) > 0
      ? this.packItemIdValue
      : bestPackIn(this.stash.listItems());
  }

  /** The squares this raid's pack has - the one number the loadout packs against. */
  public get bagGrid(): GridSize {
    return this.packItemId === undefined ? RAID_BAG_GRID : packGridFor(this.packItemId);
  }

  /** What a lost raid takes with it besides the party and the supplies. */
  public get packName(): string {
    return packName(this.packItemId);
  }

  /**
   * Every pack in the vault, smallest first, with the one being worn marked and
   * a reason beside any that would not hold what is already packed.
   *
   * The reason is shown rather than the row being hidden: a player who packed
   * nineteen squares and then wants the Satchel is owed "it holds twelve" and
   * not a control that has quietly gone away.
   */
  public get packChoices(): readonly PackChoice[] {
    const chosen = this.packItemId;
    return packsIn(this.stash.listItems()).map(({ itemId, held }) => {
      const squares = packSquares(itemId);
      const holds = fitsInGrid(this.packToKeep, packGridFor(itemId));
      return {
        itemId,
        name: packName(itemId),
        squares,
        held,
        chosen: itemId === chosen,
        ...(holds
          ? {}
          : { wouldNotHold: `${packName(itemId)} holds ${squares} squares - take something out first.` }),
      };
    });
  }

  /**
   * Wears a different pack.
   *
   * A smaller pack is refused outright rather than spilling what is packed,
   * because the player packed it: this game never silently puts something of
   * theirs down. Taking things out first is the decision, and the row says so.
   *
   * @returns A message when the change was refused, otherwise undefined.
   */
  public choosePack(itemId: PackItemId): string | undefined {
    if (this.stash.itemCount(itemId) <= 0) {
      return `There is no ${packName(itemId)} at base.`;
    }
    if (itemId === this.packItemId) {
      return undefined;
    }
    if (!fitsInGrid(this.packToKeep, packGridFor(itemId))) {
      return `${packName(itemId)} holds ${packSquares(itemId)} squares and you have packed ${this.bagCells.used}. Take something out first.`;
    }
    // The medicine the default packed is not the player's choice yet, so it
    // is packed again for the pack now being worn rather than standing in the
    // way of it: a smaller pack takes less of it, a bigger one more.
    const repack = [
      ...[...this.prepacked.keys()].filter((prepacked) => this.isPrepacked(prepacked)),
      ...this.squeezedOut,
    ];
    const held = repack.map((prepacked) => [prepacked, this.itemQuantity(prepacked)] as const);
    this.squeezedOut.clear();
    for (const prepacked of repack) {
      this.selectedItems.delete(prepacked);
      this.securedItemCounts.delete(prepacked);
    }
    this.prepacked.clear();
    this.packItemIdValue = itemId;
    if (repack.length > 0) {
      this.packNoLess(held);
      this.packMedicine(repack);
      this.packBalls(repack);
    }
    this.refillSecureSlot();
    this.holdLayouts();
    return undefined;
  }

  /**
   * Puts a different pack on, and whatever it has no squares for goes back in
   * the chest: taking twelve things out by hand before the Satchel would go on
   * was an errand (the menus audit, 21 Dec 2026). It goes in again with a pack
   * that has the room, so trying one on costs nothing.
   *
   * @returns Whether it went on.
   */
  public wearPack(itemId: PackItemId): boolean {
    if (this.stash.itemCount(itemId) <= 0 || itemId === this.packItemId) {
      return false;
    }
    const wanted: Record<string, number> = { ...this.packToKeep };
    for (const [had, quantity] of Object.entries(this.hadNoRoom)) {
      wanted[had] = Math.min((wanted[had] ?? 0) + quantity, this.stash.itemCount(had));
    }
    const { overflow } = packContents(wanted, packGridFor(itemId));
    this.hadNoRoom = {};
    for (const over of overflow) {
      this.hadNoRoom[over.itemId] = (this.hadNoRoom[over.itemId] ?? 0) + over.quantity;
      wanted[over.itemId] -= over.quantity;
    }
    // Out of the old pack first, and what goes back in once the new one is on.
    const less = Object.entries(wanted).filter(([each, quantity]) => quantity < this.itemQuantity(each as ItemId));
    const more = Object.entries(wanted).filter(([each, quantity]) => quantity > this.itemQuantity(each as ItemId));
    less.forEach(([each, quantity]) => this.setItemQuantity(each as ItemId, quantity));
    if (this.choosePack(itemId) !== undefined) {
      return false;
    }
    more.forEach(([each, quantity]) => this.setItemQuantity(each as ItemId, quantity));
    return true;
  }

  /**
   * The pack with `more` of a supply in it: nothing already in it moves, and
   * only where the room is there but in pieces is the whole of it packed again.
   * Null when it is full.
   */
  private packedWith(itemId: ItemId, more: number): { readonly layout: GridPacking; readonly tidied: boolean } | null {
    if (more <= 0 || isFoundOnly(itemId) || this.itemQuantity(itemId) + more > this.stash.itemCount(itemId)) {
      return null;
    }
    const contents = { ...this.packedContents, [itemId]: this.itemQuantity(itemId) + more };
    const asItStands = packContents(contents, this.bagGrid, [], arrangementOf(this.bagLayout()));
    if (asItStands.overflow.length === 0) {
      return { layout: asItStands, tidied: false };
    }
    const again = packContents(contents, this.bagGrid);
    return again.overflow.length === 0 ? { layout: again, tidied: true } : null;
  }

  /** Whether `more` of a supply would go in, and the square it would lie on unless the pack is packed again for it. */
  public wouldLand(itemId: ItemId, more: number): { readonly seat: GridPlacement | null } | null {
    const packed = this.packedWith(itemId, more);
    if (!packed) {
      return null;
    }
    const before = this.bagLayout().placements;
    const lands = (one: GridPlacement): boolean => one.itemId === itemId && !before.some((had) => had.itemId === itemId && had.x === one.x && had.y === one.y);
    return { seat: packed.tidied ? null : (packed.layout.placements.find(lands) ?? null) };
  }

  /** Puts `more` of a supply in where `wouldLand` said. Whether it went. */
  public putInBag(itemId: ItemId, more: number): boolean {
    const packed = this.packedWith(itemId, more);
    if (!packed) {
      return false;
    }
    this.bagSeats = arrangementOf(packed.layout);
    this.bagArranged = true;
    return this.setItemQuantity(itemId, this.itemQuantity(itemId) + more) === undefined;
  }

  /** The pack worn, where it is not simply the biggest there is: a smaller one is a choice, and is kept as one. */
  public get packWorn(): PackItemId | undefined {
    return this.packItemId === bestPackIn(this.stash.listItems()) ? undefined : this.packItemId;
  }

  /**
   * What is packed less whatever the default put in and the player has not
   * touched since - the part of the pack that is the player's own choice, and
   * so the part a change of pack has to make room for, and the only part kept
   * for the next loadout (`SaveManager.choosePack`). Kept whole, the default's
   * counts came back as choices: a chest short of Poke Balls packed one, and
   * the next pack still went down with one after Oak had handed over five
   * (the bug hunt of 12 Dec 2026, F1).
   */
  public get packToKeep(): Readonly<Record<string, number>> {
    const contents: Record<string, number> = { ...this.packedContents };
    for (const itemId of this.prepacked.keys()) {
      if (this.isPrepacked(itemId)) {
        delete contents[itemId];
      }
    }
    return contents;
  }

  /**
   * The rest of the pack: what the default put in and the player has not
   * touched. Kept beside `packToKeep` and apart from it, because the next
   * loadout packs no less of it (`packNoLess`) and may still pack more.
   */
  public get packedForYou(): Readonly<Record<string, number>> {
    return Object.fromEntries([...this.prepacked].filter(([itemId]) => this.isPrepacked(itemId)));
  }

  public get step(): DeploymentStep {
    return this.currentStep;
  }

  /**
   * Carries these choices over to the vault as storage now has it: a panel
   * opened from the hall reads the save again, and another tab may have spent
   * something. Everything chosen is resolved against the live stash on every
   * read, so a Pokemon or a supply it no longer holds simply drops out.
   */
  public rebase(stash: Stash): void {
    this.stash = stash;
    this.packItemIdValue = this.packItemId;
    this.fitToPack();
  }

  /**
   * Takes out whatever the pack worn now has no squares for. The worn pack can
   * go from under an open loadout - a wipe in another tab takes it - and the
   * smaller one that stands in for it held only some of what was packed, while
   * the count said all of it was going and the raid would have carried it: the
   * rack has to say what the pack holds, nothing more.
   */
  private fitToPack(): void {
    const { overflow } = this.bagLayout();
    if (overflow.length === 0) {
      return;
    }
    for (const { itemId, quantity } of overflow) {
      const left = this.itemQuantity(itemId as ItemId) - quantity;
      if (left > 0) {
        this.selectedItems.set(itemId as ItemId, left);
      } else {
        this.selectedItems.delete(itemId as ItemId);
      }
    }
    this.refillSecureSlot();
    this.holdLayouts();
  }

  public get insertionId(): RunInsertionId {
    return this.insertion;
  }

  /** The chosen Pokemon, in selection order, resolved against the live stash. */
  public get party(): readonly StashedPokemon[] {
    return this.selectedPokemonIds
      .map((id) => this.stash.listPokemon().find((stored) => stored.id === id))
      .filter((stored): stored is StashedPokemon => stored !== undefined);
  }

  /**
   * The chosen supplies, resolved against the live stash exactly as the party
   * is. Treating a Pokemon at base spends items out of the same vault this
   * loadout is drawn from, so a stack the stash no longer holds shrinks here
   * rather than deploying supplies that no longer exist.
   */
  public get items(): readonly ItemStack[] {
    return [...this.selectedItems]
      .map(([itemId, quantity]) => ({
        itemId,
        quantity: Math.min(quantity, this.stash.itemCount(itemId)),
      }))
      .filter((item) => item.quantity > 0);
  }

  /**
   * The partner, when it is on the bench. It is protected in a place of its own
   * beside the container rather than in it (the captain's call of 11 Nov 2026,
   * option B): the container only ever grows columns, so a starter that had
   * evolved was too tall for it and a wipe deleted it. A wipe never takes the
   * partner, and the partner never takes a square (`Stash.applyWipeLoss`).
   */
  public get partnerOnRaid(): StashedPokemon | undefined {
    const partnerId = this.stash.partnerId();
    return partnerId === null ? undefined : this.party.find((stored) => stored.id === partnerId);
  }

  /** Whether this one is the partner, which the container never holds. */
  public isPartnerPlace(id: string): boolean {
    return this.partnerOnRaid?.id === id;
  }

  /** The protected Pokemon in the container, in party order, resolved against the live party. */
  public get securedPokemon(): readonly StashedPokemon[] {
    return this.party.filter((stored) => this.securedPokemonIds.includes(stored.id) && !this.isPartnerPlace(stored.id));
  }

  /** Who a wipe would take: the party, less the partner and whoever is in the container. */
  public get riskedPokemon(): readonly StashedPokemon[] {
    const secured = this.securedPokemon;
    return this.party.filter((stored) => !secured.includes(stored) && !this.isPartnerPlace(stored.id));
  }

  /** What a wipe would take of the pack's contents: what was packed, less what is in the container. */
  public get riskedItems(): readonly ItemStack[] {
    const secured = this.securedItems;
    return this.items
      .map(({ itemId, quantity }) => ({
        itemId,
        quantity: quantity - (secured.find((held) => held.itemId === itemId)?.quantity ?? 0),
      }))
      .filter((item) => item.quantity > 0);
  }

  /**
   * What is in the secure container: supplies out of the pack, each capped at
   * what is actually packed, so a stack shrunk at base cannot protect more than
   * deploys. Nothing is asked about finds: a square left empty keeps the first
   * one that fits (`run/firstLootKept.ts`).
   */
  public get securedItems(): readonly ItemStack[] {
    return [...this.securedItemCounts]
      .map(([itemId, quantity]) => ({
        itemId,
        quantity: Math.min(quantity, this.itemQuantity(itemId)),
      }))
      .filter((item) => item.quantity > 0);
  }

  /** The secure container's contents as a record, for the packer and the view. */
  public get securedContents(): Readonly<Record<string, number>> {
    return Object.fromEntries(this.securedItems.map(({ itemId, quantity }) => [itemId, quantity]));
  }

  /**
   * The protected Pokemon as squares of the container.
   *
   * A Pokemon takes squares by evolution stage (`../pokemon/pokemonCargo.ts`),
   * and they are the container's own squares rather than a second allowance, so
   * the base 2x2 holds exactly one first-stage Pokemon and nothing else. That
   * is the point: growing the container is then a real reward rather than more
   * room for Potions.
   */
  public get securedCargo(): readonly GridCargo[] {
    return this.securedPokemon.map((stored) => pokemonCargo(stored.id, stored.pokemon));
  }

  /** Where the secure container's contents sit, for the screen that draws it. */
  public secureLayout(): GridPacking {
    return packContents(this.securedContents, this.secureGrid, this.securedCargo, this.secureSeats);
  }

  /**
   * What the container was left holding, for the save to start next raid from.
   *
   * Only a container the player touched says anything new. One the autofill
   * filled is the preference it was filled from: read back off its contents, a
   * raid whose party had no Pokemon small enough went home remembering "no
   * Pokemon", and every later raid deployed its best unprotected.
   */
  public get securePreference(): SecurePreference {
    if (!this.secureTouched) {
      return this.preference;
    }
    const pokemonIds = this.securedPokemon.map((stored) => stored.id);
    return {
      pokemon: pokemonIds.length > 0,
      items: this.securedItems.map(({ itemId, quantity }) => ({ itemId, quantity })),
      ...(pokemonIds.length > 0 ? { pokemonIds } : {}),
    };
  }

  /**
   * Whether anything packed is a ball, and whether the base holds one to pack.
   * The default packs medicine only, so a first loadout carries no ball and its
   * raid cannot catch; the loadout says so rather than packing one unasked.
   */
  public get packsABall(): boolean {
    return this.items.some(({ itemId }) => isBallItem(itemId));
  }

  /**
   * Whether the pack as laid out would still take the smallest Pokémon a catch
   * can be (four squares). A Satchel packed with ten Poké Balls carries them
   * out and has nowhere to put what they catch, and the first anybody heard of
   * it was "No room in the pack!" in the fight (scenario loop, 22 Nov 2026).
   */
  public get packHasRoomForACatch(): boolean {
    const smallest = POKEMON_STAGE_FOOTPRINTS[0];
    return fitsInGrid(
      this.packedContents,
      this.bagGrid,
      // Tidied, not as laid out: said only when no layout of this pack has the room.
      [{ cargoId: 'a-catch', name: 'a catch', width: smallest.width, height: smallest.height }],
    );
  }

  public get packsMedicine(): boolean {
    return this.packedMedicine.length > 0;
  }

  public get ballAtBase(): boolean {
    return Object.keys(this.stash.listItems()).some(
      (itemId) => isBallItem(itemId) && this.stash.itemCount(itemId) > 0,
    );
  }

  /** The packed supplies as a record, for the packer and the view. */
  public get packedContents(): Readonly<Record<string, number>> {
    return Object.fromEntries(this.items.map(({ itemId, quantity }) => [itemId, quantity]));
  }

  /** The kinds the player took out of the pack, which the default leaves out next time too. */
  public get leftOut(): readonly ItemId[] {
    return [...this.takenOut];
  }

  /** Where the packed supplies sit in the raid pack. */
  public bagLayout(): GridPacking {
    return packContents(this.packedContents, this.bagGrid, [], this.bagSeats);
  }

  /** Squares filled and squares there are, for the line that reads the pack back. */
  public get bagCells(): { readonly used: number; readonly total: number } {
    return { used: this.bagLayout().cellsUsed, total: gridCells(this.bagGrid) };
  }

  public get secureCells(): { readonly used: number; readonly total: number } {
    return { used: this.secureLayout().cellsUsed, total: gridCells(this.secureGrid) };
  }

  /**
   * A fainted Pokemon cannot fight, so a loadout of nothing but fainted Pokemon
   * is not a raid, it is a wipe with extra steps. Recovering it at base is the
   * way out - see `../hub/recovery`.
   */
  public get isDeployable(): boolean {
    return this.party.some((stored) => !stored.pokemon.isFainted);
  }

  public includesPokemon(id: string): boolean {
    return this.selectedPokemonIds.includes(id);
  }

  public itemQuantity(itemId: ItemId): number {
    return Math.min(this.selectedItems.get(itemId) ?? 0, this.stash.itemCount(itemId));
  }

  public securesPokemon(id: string): boolean {
    return this.securedPokemonIds.includes(id);
  }

  public securesItem(itemId: ItemId): boolean {
    return this.secureQuantity(itemId) > 0;
  }

  /** How many of one kind is in the secure container. */
  public secureQuantity(itemId: ItemId): number {
    return Math.min(this.securedItemCounts.get(itemId) ?? 0, this.itemQuantity(itemId));
  }

  /**
   * Puts one of the team in front: the first in the party is the one sent out
   * first in every fight. Before YOUR TEAM
   * had this, choosing a lead was taking everybody off and putting them back
   * in order (the 20 Nov AI playtest, #25, #136; Olly's pick of 22 Nov).
   * @returns A message when it was refused, otherwise undefined.
   */
  public leadWith(id: string): string | undefined {
    return this.placeAt(id, 0);
  }

  /**
   * Stands one of the team at `index` in the order (0 is the lead), the others
   * moved along to make room and kept in their order: YOUR TEAM's stage, where
   * a Pokémon dragged onto another's place stands there (the captain, 29 Nov
   * 2026: only the first place could be reached). An index past the end is
   * the end.
   * @returns A message when it was refused, otherwise undefined.
   */
  public placeAt(id: string, index: number): string | undefined {
    if (!this.selectedPokemonIds.includes(id)) {
      return 'Take it on the team first.';
    }
    this.standInId = undefined;
    const others = this.selectedPokemonIds.filter((selected) => selected !== id);
    const at = Math.max(0, Math.min(others.length, Math.floor(index)));
    this.selectedPokemonIds = [...others.slice(0, at), id, ...others.slice(at)];
    return undefined;
  }

  /**
   * One from the chest goes in for one of the team, in that one's place - the
   * lead's too, so the one going in leads - and the one it went in for stays
   * home: a full team changed in one move rather than two (the captain, 1 Dec
   * 2026: a KOFFING dragged onto a full team said only that it was full).
   * @returns A message when it was refused, otherwise undefined.
   */
  public swapPokemon(incomingId: string, outgoingId: string): string | undefined {
    const place = this.selectedPokemonIds.indexOf(outgoingId);
    if (place < 0) {
      return 'Take it on the team first.';
    }
    if (this.selectedPokemonIds.includes(incomingId)) {
      return this.placeAt(incomingId, place);
    }
    const incoming = this.stash.listPokemon().find((stored) => stored.id === incomingId)?.pokemon;
    if (!incoming) {
      return "That Pokémon isn't in the chest.";
    }
    if (incoming.isFainted) {
      return faintedRefusal(incoming.name);
    }
    this.standInId = undefined;
    this.selectedPokemonIds = this.selectedPokemonIds.map((id) => (id === outgoingId ? incomingId : id));
    this.securedPokemonIds = this.securedPokemonIds.filter((secured) => secured !== outgoingId);
    this.refillSecureSlot();
    return undefined;
  }

  /** @returns A message when the change was refused, otherwise undefined. */
  /**
   * What `read` sees with this Pokemon toggled, the flow left exactly as it
   * was afterwards. The rail asks about a catch waiting at base with a picture
   * of the kit as it would go with the catch along (`hub/benchOffer.ts`), and
   * toggling it on and off again was not the same flow: it forgot the stand-in
   * (`benchIsStandIn`), so the bench was written back as a team chosen.
   */
  public withPokemonToggled<T>(id: string, read: () => T): T {
    const fields = this as unknown as Record<string, unknown>;
    const before = Object.entries(fields).map(([key, value]): [string, unknown, unknown] => [
      key,
      value,
      value instanceof Map ? new Map(value) : value instanceof Set ? new Set(value) : Array.isArray(value) ? [...(value as unknown[])] : undefined,
    ]);
    try {
      this.togglePokemon(id);
      return read();
    } finally {
      for (const [key, value, copy] of before) {
        if (value instanceof Map && copy instanceof Map) {
          value.clear();
          copy.forEach((entry, entryKey) => value.set(entryKey, entry));
        } else if (value instanceof Set && copy instanceof Set) {
          value.clear();
          copy.forEach((entry) => value.add(entry));
        }
        fields[key] = Array.isArray(copy) ? copy : value;
      }
    }
  }

  public togglePokemon(id: string): string | undefined {
    this.standInId = undefined;
    if (this.selectedPokemonIds.includes(id)) {
      this.selectedPokemonIds = this.selectedPokemonIds.filter((selected) => selected !== id);
      this.securedPokemonIds = this.securedPokemonIds.filter((secured) => secured !== id);
      this.refillSecureSlot();
      return undefined;
    }
    // A fainted Pokemon cannot fight and nothing in a raid revives one, so in
    // the party it is only something a wipe can take: the row used to read ADD
    // and pack it, secure slot and all, under a help line saying it could not
    // fight.
    const fainted = this.stash.listPokemon().find((stored) => stored.id === id)?.pokemon;
    if (fainted?.isFainted) {
      return faintedRefusal(fainted.name, this.stash.listPokemon().length === 1);
    }
    if (this.selectedPokemonIds.length >= MAX_RUN_PARTY) {
      return `Your run party can hold up to ${MAX_RUN_PARTY} Pokémon.`;
    }
    this.selectedPokemonIds.push(id);
    this.refillSecureSlot();
    return undefined;
  }

  /**
   * Fills the container from the remembered preference: the highest-level
   * Pokemon in the party first, then whatever else was in it last raid.
   *
   * It runs on every change to the loadout for as long as the player has not
   * touched the container themselves, because the party it protects is chosen
   * on the screen before it - a container filled once, when the loadout was
   * empty, would protect nothing.
   */
  /**
   * Whether the container should lead with this one. The partner itself never
   * goes in - it has its own place - so this is only ever a save whose partner
   * was lost before that place existed: the vault marks nobody, and then any of
   * the starter's line stands in for it - the starter a wipe hands back is that.
   */
  private leadsAsStarter(stored: StashedPokemon): boolean {
    return this.stash.partnerId() === null && this.partnerSpecies.has(stored.pokemon.base.id);
  }

  private refillSecureSlot(): void {
    if (this.secureTouched) {
      // Still drop anyone no longer in the party: a protected place nobody can
      // see is the one thing an untouched container and a touched one agree on.
      this.securedPokemonIds = this.securedPokemon.map((stored) => stored.id);
      return;
    }
    const fill = autofillSecureSlot(
      this.party.filter((stored) => !this.isPartnerPlace(stored.id)).map((stored) => ({
        id: stored.id,
        level: stored.pokemon.level,
        cargo: pokemonCargo(stored.id, stored.pokemon),
        partner: this.leadsAsStarter(stored),
      })),
      this.preference,
      this.secureGrid,
      this.securePokemonSlots,
      (itemId) => this.itemQuantity(itemId),
      // When no Pokemon fits - or the partner, in its own place, is the only one
      // going - the medicine the loadout carries rather than nothing. An empty
      // bench is no raid yet, so its container is left as it is.
      this.party.length > 0 ? this.packedMedicine : [],
    );
    this.securedPokemonIds = [...fill.pokemonIds];
    this.securedItemCounts.clear();
    for (const { itemId, quantity } of fill.items) {
      this.securedItemCounts.set(itemId as ItemId, quantity);
    }
    this.holdLayouts();
  }

  /**
   * Packs or unpacks one supply.
   *
   * @returns A message when the pack had no room, otherwise undefined. The pack
   *   is the second cap, after the vault: a stash of twenty Potions still only
   *   deploys with what fits in the squares.
   */
  public adjustItem(itemId: ItemId, direction: number): string | undefined {
    return this.setItemQuantity(itemId, this.itemQuantity(itemId) + direction);
  }

  /**
   * Packs a supply up to `target`, or as near it as the pack allows.
   *
   * A count selector asks for whole numbers at a time, so a request the pack
   * cannot hold is met as far as it can be rather than refused outright - the
   * selector shows `packLimit` as its ceiling, so what lands is what it said
   * would. Only a request that moves nothing answers with a reason.
   */
  public setItemQuantity(itemId: ItemId, target: number): string | undefined {
    // Materials are for Brock and money is for Bill: neither
    // does anything in a raid, so packing one only puts it at risk.
    if (isFoundOnly(itemId)) {
      return undefined;
    }
    this.squeezedOut.delete(itemId);
    const current = this.itemQuantity(itemId);
    const next = Math.max(0, Math.min(this.packLimit(itemId), target));
    if (target <= 0) {
      this.takenOut.add(itemId);
    } else if (next > 0) {
      this.takenOut.delete(itemId);
    }
    if (next === current) {
      return target > current && this.packLimit(itemId) < this.stash.itemCount(itemId)
        ? 'No room in the pack. Take something out first.'
        : undefined;
    }
    if (next === 0) {
      this.selectedItems.delete(itemId);
      this.securedItemCounts.delete(itemId);
      this.refillSecureSlot();
      this.holdLayouts();
      return undefined;
    }
    this.selectedItems.set(itemId, next);
    this.refillSecureSlot();
    this.holdLayouts();
    return undefined;
  }

  /**
   * The most of a supply the pack can carry: what the base holds, cut to what
   * the squares will take beside everything else already packed.
   */
  public packLimit(itemId: ItemId): number {
    if (isFoundOnly(itemId)) {
      return 0;
    }
    const others = { ...this.packedContents };
    delete others[itemId];
    return roomFor(others, this.bagGrid, itemId, this.stash.itemCount(itemId), [], this.bagSeats);
  }

  /**
   * The most of a supply the pack would take if it were packed again from
   * scratch, which is never less than `packLimit`.
   *
   * The difference between the two is the sentence a row owes the player: a
   * plus that stops at four when a tidy would take six is not full, it is
   * arranged, and those are different facts.
   */
  public packLimitTidied(itemId: ItemId): number {
    if (isFoundOnly(itemId)) {
      return 0;
    }
    const others = { ...this.packedContents };
    delete others[itemId];
    return roomFor(others, this.bagGrid, itemId, this.stash.itemCount(itemId));
  }

  /** Whether one more of a supply would go into the pack beside what is packed. */
  public packHasRoomFor(itemId: ItemId): boolean {
    return fitsInGrid(
      { ...this.packedContents, [itemId]: this.itemQuantity(itemId) + 1 },
      this.bagGrid,
      [],
      this.bagSeats,
    );
  }

  /**
   * Protecting one more Pokemon than the slot holds moves the protection rather
   * than refusing it: with a single slot that is "secure this one instead", and
   * with two it lets go of whichever was chosen first.
   *
   * The squares are the second, harder cap, and the one that has to be said out
   * loud: a Pokemon takes four squares, six or nine by its evolution stage, so
   * an Ivysaur does not go into a 2x2 container at all and the player is owed
   * the reason rather than a control that does nothing.
   *
   * @returns A message when the container had no room, otherwise undefined.
   */
  public toggleSecurePokemon(id: string): string | undefined {
    const partner = this.partnerOnRaid;
    if (partner?.id === id) {
      // Not a touch of the container: nothing in it changed.
      return partnerPlaceLine(partner.pokemon.name);
    }
    this.secureTouched = true;
    if (this.securedPokemonIds.includes(id)) {
      this.securedPokemonIds = this.securedPokemonIds.filter((secured) => secured !== id);
      this.holdLayouts();
      return undefined;
    }
    // Only Pokemon still in the party count against the slot, so one removed
    // from the vault since it was secured cannot hold a place nobody can see.
    const held = this.securedPokemon.map((stored) => stored.id);
    const previous = this.securedPokemonIds;
    this.securedPokemonIds = [...held, id].slice(-Math.max(1, this.securePokemonSlots));
    if (fitsInGrid(this.securedContents, this.secureGrid, this.securedCargo, this.secureSeats)) {
      this.holdLayouts();
      return undefined;
    }
    this.securedPokemonIds = previous;
    return this.noRoomForPokemonMessage(id);
  }

  /**
   * RESCUE's one press on a friend (`../base/atRescue.ts`): up on to the
   * player's cap, so it comes home whatever happens, or down off it again.
   *
   * A friend takes the room it needs rather than being refused it: whatever
   * things were in its way step out, and step back in when it hops down. With
   * nobody up there the medicine in the bag is what is kept, as it always is
   * when no Pokemon is (`autofillSecureSlot`), until a catch wants the place
   * (`../run/catchKeptSafe.ts`).
   */
  public rescueFriend(id: string): RescueAnswer {
    if (!this.party.some((stored) => stored.id === id) || this.isPartnerPlace(id)) {
      return 'no';
    }
    const kept = this.securedPokemon.map((stored) => stored.id);
    if (kept.includes(id)) {
      this.keepOnly(kept.filter((other) => other !== id));
      return 'down';
    }
    if (this.secureFit(id) !== 'fits') {
      return 'too-big';
    }
    // The one just asked for first: whoever will not go in beside it makes way.
    this.keepOnly([id, ...[...kept].reverse()]);
    return 'up';
  }

  /** RESCUE's press on the bag: everybody down, and what heals in it kept instead. */
  public rescueBag(): RescueAnswer {
    if (this.securedPokemon.length === 0) {
      return 'no';
    }
    this.keepOnly([]);
    return 'up';
  }

  /** Keeps these, the first of them first, and then as many of the things kept before them as still go in. */
  private keepOnly(pokemonIds: readonly string[]): void {
    for (const { itemId, quantity } of this.securedItems) {
      this.stoodAside.set(itemId, Math.max(quantity, this.stoodAside.get(itemId) ?? 0));
    }
    const fill = autofillSecureSlot(
      this.party
        .filter(({ id }) => pokemonIds.includes(id))
        .map((stored) => ({ id: stored.id, level: stored.pokemon.level, cargo: pokemonCargo(stored.id, stored.pokemon) })),
      { pokemon: true, pokemonIds, items: [...this.stoodAside].map(([itemId, quantity]) => ({ itemId, quantity })) },
      this.secureGrid,
      this.securePokemonSlots,
      (itemId) => this.itemQuantity(itemId),
      this.packedMedicine,
    );
    this.secureTouched = true;
    this.securedPokemonIds = [...fill.pokemonIds];
    this.securedItemCounts.clear();
    for (const { itemId, quantity } of fill.items) {
      this.securedItemCounts.set(itemId as ItemId, quantity);
    }
    this.holdLayouts();
  }

  /**
   * Whether a Pokemon in the party could be secured at all (`SecureFit`).
   *
   * Asked of the packer rather than worked out from widths and heights, because
   * a piece may lie on its side and the packer is what decides a seat.
   */
  public secureFit(id: string): SecureFit {
    const stored = this.stash.listPokemon().find((member) => member.id === id);
    if (!stored) {
      return 'never';
    }
    const piece = [pokemonCargo(stored.id, stored.pokemon)];
    if (fitsInGrid({}, this.secureGrid, piece)) {
      return 'fits';
    }
    return fitsInGrid({}, grownSecureGrid(this.secureGrid, this.secureGrowth), piece) ? 'grow' : 'never';
  }

  /**
   * How to grow the container, as the end of a sentence, or empty when it is as
   * big as this save can make it.
   */
  public get secureGrowthAdvice(): string {
    return secureGrowthAdvice(this.secureGrowth);
  }

  /**
   * Why one named Pokemon will not go into the container, in the player's terms.
   *
   * A refusal is a doorway, never an instruction the player cannot follow: it
   * says "take something out" only when emptying the container would seat it,
   * names a way to grow it only when one is left, and says plainly when no
   * container ever will - the characters bug hunt (11 Nov 2026) found a
   * Charizard told to do both with an empty locker and every rung built.
   */
  private noRoomForPokemonMessage(id: string): string {
    const stored = this.party.find((member) => member.id === id);
    if (!stored) {
      return 'RESCUE is full. Take something out of it first.';
    }
    const name = stored.pokemon.name.toUpperCase();
    const piece = pokemonCargo(stored.id, stored.pokemon);
    const squares = cargoSquaresLabel(cargoCells(piece));
    const shape = `${this.secureGrid.width}x${this.secureGrid.height}`;
    const fit = this.secureFit(id);
    if (fit === 'never') {
      return `${name} is too big for RESCUE at any size: ${secureNeverReason(piece, this.secureGrid)}. A wipe will take it.`;
    }
    const grow = this.secureGrowthAdvice;
    if (fit === 'grow') {
      return `${name} needs ${squares} - RESCUE is only ${shape}. To make it safe, ${grow}.`;
    }
    const total = gridCells(this.secureGrid);
    const free = total - this.secureLayout().cellsUsed;
    const room =
      free === 0
        ? 'RESCUE is full'
        : `only ${cargoSquaresLabel(free)} of it ${free === 1 ? 'is' : 'are'} free`;
    return `${name} needs ${squares} - ${room}. Take something out${grow ? ', or grow RESCUE' : ''}.`;
  }

  /**
   * Puts one more *square* of a kind into the secure container, or takes one
   * out.
   *
   * A square rather than a unit, because that is what the container is measured
   * in and what the row's own line says one of these costs. For everything a
   * square holds one of they are the same number; for the money, which stacks a
   * bundle to a square, they are not - one press used to reserve a square and
   * protect a single note, and a wipe brought one note home out of forty.
   *
   * @returns A message when the container had no room, otherwise undefined.
   */
  public adjustSecureItem(itemId: ItemId, direction: number): string | undefined {
    return this.setSecureSquares(itemId, blocksFor(itemId, this.secureQuantity(itemId)) + direction);
  }

  /**
   * Sets how many squares of a kind the secure container holds, or as many as
   * it can. A count selector asks in whole numbers, so a request the container
   * cannot seat is met as far as it can be (`secureLimit` is the ceiling the
   * selector shows) and only one that moves nothing answers with a reason.
   */
  public setSecureSquares(itemId: ItemId, squares: number): string | undefined {
    this.secureTouched = true;
    const step = stackSizeOf(itemId);
    const ceiling = this.itemQuantity(itemId);
    const current = this.secureQuantity(itemId);
    const wanted = Math.max(0, Math.min(this.secureLimit(itemId), squares));
    const next = Math.min(ceiling, wanted * step);
    if (next === current) {
      if (squares > blocksFor(itemId, current)) {
        if (ceiling === 0) {
          return 'Pack some of this first - RESCUE protects what you carry.';
        }
        return this.noRoomInContainerMessage();
      }
      return undefined;
    }
    if (next === 0) {
      this.securedItemCounts.delete(itemId);
      this.holdLayouts();
      return undefined;
    }
    this.securedItemCounts.set(itemId, next);
    this.holdLayouts();
    return undefined;
  }

  /**
   * The most squares of a kind the container can seat, beside everything else
   * in it - the number a count selector stops at.
   */
  public secureLimit(itemId: ItemId): number {
    const step = stackSizeOf(itemId);
    const ceiling = this.itemQuantity(itemId);
    const others = { ...this.securedContents };
    delete others[itemId];
    let squares = 0;
    while (
      squares * step < ceiling &&
      fitsInGrid(
        { ...others, [itemId]: Math.min(ceiling, (squares + 1) * step) },
        this.secureGrid,
        this.securedCargo,
        this.secureSeats,
      )
    ) {
      squares += 1;
    }
    return squares;
  }

  private noRoomInContainerMessage(): string {
    return this.securedCargo.length > 0
      ? `No room - ${this.securedCargo.map((piece) => piece.name.toUpperCase()).join(' and ')} ${this.securedCargo.length === 1 ? 'is' : 'are'} taking RESCUE. Take a Pokémon out, or grow it.`
      : 'RESCUE is full. Take something out of it first.';
  }

  /** Whether one more square of a kind would go into the secure container. */
  public secureHasRoomFor(itemId: ItemId): boolean {
    const step = stackSizeOf(itemId);
    return (
      this.secureQuantity(itemId) < this.itemQuantity(itemId) &&
      fitsInGrid(
        { ...this.securedContents, [itemId]: this.secureQuantity(itemId) + step },
        this.secureGrid,
        this.securedCargo,
        this.secureSeats,
      )
    );
  }

  public chooseInsertion(insertionId: RunInsertionId): void {
    this.insertion = insertionId;
  }

  /** Whether every Pokemon the player has is fainted: Nurse Joy is the only way on. */
  public get everyoneFainted(): boolean {
    return !this.stash.listPokemon().some((stored) => !stored.pokemon.isFainted);
  }

  /**
   * Why nobody can jump yet, in the marshal's own terms, or undefined when
   * somebody can. A fainted Pokemon cannot fight and nothing in a raid revives
   * one, and a bench with nobody on it is not a raid party.
   */
  public get notReady(): string | undefined {
    if (this.isDeployable) {
      return undefined;
    }
    if (this.everyoneFainted) {
      return 'Everyone you have has fainted. Joy can revive them, out of the door and across the yard.';
    }
    // Said as the rim's Team tile says it ("pick who comes at THE BENCH"), where
    // "Choose at least one Pokémon to take into the raid." read like a form
    // refusing a field (the first-missions hunt, 6 Dec 2026). The rim's banner
    // puts RIM_REFUSED_TITLE before it, so it never opens on "Nobody" again.
    return this.party.length === 0
      ? "You haven't picked a team. Pick who comes at THE BENCH."
      : 'Everyone you picked has fainted. Pick somebody who can fight at THE BENCH, or see Joy.';
  }

  /**
   * Looks the plan over: the player is at the rim and the raid is one press away.
   *
   * @returns A message when nobody can go yet, otherwise undefined.
   */
  public advance(): string | undefined {
    const refusal = this.notReady;
    if (refusal === undefined) {
      this.currentStep = 'confirm';
    }
    return refusal;
  }

  /** Steps back from the rim, keeping what the player picked. */
  public restart(): void {
    this.currentStep = 'loadout';
  }

  /**
   * @throws When called before the player confirmed the plan, so no code path
   *   can skip preparation and deploy a loadout the player never approved.
   */
  public deploy(): Deployment {
    if (this.currentStep !== 'confirm') {
      throw new Error('A raid can only start from a confirmed loadout.');
    }
    const party = this.party;
    if (party.length === 0) {
      throw new Error('A raid needs at least one Pokemon.');
    }
    if (!this.isDeployable) {
      throw new Error('A raid needs at least one Pokemon that has not fainted.');
    }
    const securedPokemon = this.securedPokemon.slice(0, this.securePokemonSlots);
    // The container is squares, so it is cut by what fits in them rather than
    // by a count of entries - the one cut, made once, that the run manager and
    // the wipe both check again from their own side.
    const securedItems = this.securedItems;
    return {
      insertionId: this.insertion,
      party,
      items: this.items,
      // The pack is named on the deployment because the raid has to be able to
      // destroy it: it never enters the bag, so nothing else on this object
      // knows it was risked.
      ...(this.packItemId === undefined ? {} : { packItemId: this.packItemId }),
      secureSlot: {
        ...(securedPokemon.length === 0
          ? {}
          : { pokemon: securedPokemon.map((stored) => stored.pokemon) }),
        items: securedItems,
        // The partner's own place. The stash keeps it by its own mark whatever
        // this says; the raid is told so its result can say so too.
        ...(this.partnerOnRaid === undefined ? {} : { partner: this.partnerOnRaid.pokemon }),
      },
      stashSecureSlot: {
        ...(securedPokemon.length === 0
          ? {}
          : { pokemonIds: securedPokemon.map((stored) => stored.id) }),
        items: securedItems.map(({ itemId, quantity }) => ({ itemId, quantity })),
      },
      securePreference: this.securePreference,
      secureFilledForYou: !this.secureTouched,
      // The pack deploys laid out the way the player left it, so what they
      // arranged at base is the pack they open in the field.
      bagArrangement: this.bagSeats,
      secureArrangement: this.secureSeats,
    };
  }
}

/**
 * What the locker says about the partner, on its row and when it is pressed.
 * Who it is, and no more: the row's PARTNER tag and its own place outside
 * the squares show the rest (the captain, 25 Nov
 * 2026: no advice lines).
 */
export function partnerPlaceLine(name: string): string {
  return `${name.toUpperCase()} is your partner.`;
}

/**
 * Whether the default packs this kind - medicine (`packMedicine`) or a ball
 * (`packBalls`) - and so whether a count of it in a pack could be the
 * default's rather than the player's. A save written before 12 Dec 2026 kept
 * the whole pack, the default's counts with the player's, and these are the
 * kinds its record cannot vouch for (`SaveManager`'s `readPackChosen`).
 */
export function isPackedByDefault(itemId: string): boolean {
  return getItemById(itemId)?.category === ItemCategory.Medicine || isBallItem(itemId);
}

/** A ball of any kind, as the battle's BALL command counts one (`carriedBalls`). */
function isBallItem(itemId: string): boolean {
  return getItemById(itemId)?.category === ItemCategory.PokeBall;
}

/** How well a ball catches: the plainest is the least. */
function catchMultiplier(itemId: string): number {
  const effect = getItemById(itemId)?.effect;
  return effect?.type === 'capture-modifier' ? effect.multiplier : 1;
}
