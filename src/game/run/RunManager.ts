import { BASE_SECURE_GRID, fitsInGrid, isFoundOnly, type GridCargo, type GridSize, type ItemId } from '../items';
import { pokemonCargo } from '../pokemon/pokemonCargo';
import type { Pokemon } from '../pokemon';
import { BASE_SECURE_POKEMON } from '../objectives/contracts';
import { medicineKeptBesideCatch } from './catchKeptSafe';
import { rescuedFromLostRaid } from './firstLootKept';
import { hunterFleePenaltyMs } from './fleePenalty';

/** The first contract's one stop, kept here so the snapshot can still name it. */
const FIELD_KIT_STEP_ID = 'lost-field-kit';
const DEFAULT_SECURE_GRID = BASE_SECURE_GRID;
const MAX_SECURE_POKEMON = BASE_SECURE_POKEMON;

/** Time the player has to extract after the raid timer reaches zero. */
export const ENRAGE_GRACE_MS = 15_000;

export const RunPhase = {
  InHub: 'IN_HUB',
  InRun: 'IN_RUN',
  Extracting: 'EXTRACTING',
  Escaped: 'ESCAPED',
  Wiped: 'WIPED',
} as const;

export type RunPhase = (typeof RunPhase)[keyof typeof RunPhase];

export interface ItemStack {
  readonly itemId: ItemId;
  readonly quantity: number;
}

export interface RunLoadout {
  readonly party: readonly Pokemon[];
  readonly items: readonly ItemStack[];
  /**
   * The pack this raid is carried in, by item id. It is part of the loadout
   * rather than the config because it is a thing out of the vault that the
   * player chose and can lose - see `../items/packs`.
   */
  readonly packItemId?: string;
}

export interface RunConfig {
  readonly mapId: string;
  readonly durationMs: number;
  /**
   * How big this raid's secure container is. It is a raid parameter rather than
   * a constant because banking the cordon ledger enlarges it permanently, so
   * the size belongs to the save, not to the code.
   */
  readonly secureGrid?: GridSize;
  /** How many Pokemon it protects, which Brock's second locker raises. */
  readonly securePokemonLimit?: number;
  /**
   * Whether the secure container went in as the autofill left it, never
   * touched by the player. A lost raid's result screen only calls what it held
   * "the call you made" when the player made it.
   */
  readonly secureFilledForYou?: boolean;
}

export interface SecureSlot {
  /** The protected Pokemon, as many as the save's secure slot holds. */
  readonly pokemon?: readonly Pokemon[];
  readonly items?: readonly ItemStack[];
  /**
   * The partner, when it came on this raid: protected in a place of its own
   * beside the container rather than in it (Olly's call of 11 Nov
   * 2026). It takes none of the container's squares and none of its Pokemon,
   * so evolving - which makes a Pokemon too tall for a container that only
   * grows columns - can never cost it its protection.
   */
  readonly partner?: Pokemon;
}

export interface RunSnapshot {
  readonly phase: RunPhase;
  readonly loadout: RunLoadout | null;
  readonly secureSlot: SecureSlot;
  readonly caughtPokemon: readonly Pokemon[];
  /**
   * The gifts handed over this raid, by gift id. The gifted Pokemon is in
   * `caughtPokemon` like any other, and at exactly the same risk; this list
   * says which of them is a gift, so extraction can record it as received.
   */
  readonly giftIds: readonly string[];
  /**
   * The gifts themselves, the same objects as in `caughtPokemon`: a raid that
   * loses one leaves it with its giver, not where the player fell
   * (`run/lostHaul.ts` `pokemonThatWait`). Absent on a raid written down before
   * this was kept.
   */
  readonly giftedPokemon?: readonly Pokemon[];
  /**
   * The Pokemon the last raid lost that came back this raid from where it fell
   * (`run/lostHaul.ts`). They are in `caughtPokemon` like any other, at exactly
   * the same risk; this says which were not caught, so the result calls them
   * home rather than caught.
   */
  readonly returnedPokemon: readonly Pokemon[];
  /**
   * The catch that walks out beside the player and takes no room in the pack:
   * a save's very first, made with the pack too full for it
   * (`world/firstCatch.ts` `firstCatchWalks`). It is in `caughtPokemon` like
   * any other, at exactly the same risk. Absent on every other raid.
   */
  readonly walkingCatch?: Pokemon;
  readonly foundItems: readonly ItemStack[];
  /**
   * What the player put down out of the pack this raid, for good - to make
   * room for a find or a catch. It was neither used up nor carried out, so the
   * result screen names it on its own rather than as supplies spent.
   */
  readonly droppedItems: readonly ItemStack[];
  /** What a hunter was given to go away (`world/handItOver.ts`): not used up either, and not put down. */
  readonly handedOver: readonly ItemStack[];
  /** See `RunConfig.secureFilledForYou`; absent reads as chosen. */
  readonly secureFilledForYou?: boolean;
  /**
   * Contract stops made this raid, by marker id. A contract is a list of stops
   * rather than one flag because the braid survey is three of them.
   */
  readonly contractSteps: readonly string[];
  /** The first contract's only stop, which several systems still ask about. */
  readonly recoveredFieldKit: boolean;
  readonly defeatedTrainers: number;
  /** Escapes from the hunter so far; the next one costs more raid time. */
  readonly hunterFlees: number;
  readonly mapId: string | null;
  readonly visitedMapIds: readonly string[];
  readonly elapsedMs: number;
  readonly remainingMs: number;
  /**
   * The clock this raid actually started with. Recovery booked at base shortens
   * it, so a result screen that assumed the base duration would misreport how
   * much of the raid was spent.
   */
  readonly durationMs: number;
  /**
   * What each deployed Pokemon's total experience was at the moment of deploy,
   * paired by position with `loadout.party`.
   *
   * A raid is played on the stash's own Pokemon objects, so by the time a raid
   * resolves the party's own numbers are the *end* of the raid and the start of
   * it is gone. Recording it here is what lets the result screen say what the
   * raid was worth without any scene keeping a private copy.
   */
  readonly deployedExperience: readonly number[];
  /**
   * What each deployed Pokemon was carrying at the moment of deploy, paired by
   * position with `loadout.party`.
   *
   * Recorded for the same reason the experience is: the raid is played on the
   * stash's own Pokemon, so by the time it resolves the slot holds whatever the
   * raid left in it. Without the before, the result screen cannot tell gear that
   * came home from gear that was given away mid-raid.
   */
  readonly deployedHeldItems: readonly (string | null)[];
  readonly isEnraged: boolean;
  /**
   * What is left of `ENRAGE_GRACE_MS` once the raid clock has run out, so the
   * HUD can keep counting the only number that still decides the raid. Equal to
   * `ENRAGE_GRACE_MS` while the raid clock is still running.
   */
  readonly enrageGraceRemainingMs: number;
}

export interface RunResult {
  readonly outcome: 'ESCAPED' | 'WIPED';
  readonly bankedPokemon: readonly Pokemon[];
  readonly bankedItems: readonly ItemStack[];
  readonly lostPokemon: readonly Pokemon[];
  readonly lostItems: readonly ItemStack[];
  readonly permadeathPokemon: readonly Pokemon[];
}

export interface RunManagerOptions {
  /** Fires once when the raid timer reaches zero. */
  readonly onEnrage?: (snapshot: RunSnapshot) => void;
  /** Fires once when the enrage grace period ends without an extraction. */
  readonly onExpire?: (snapshot: RunSnapshot) => void;
}

/**
 * Framework-independent owner of one extraction raid's transient state.
 *
 * A consumer should pass its stash-selected loadout to startRun(), report catches
 * and pickups while the phase is IN_RUN, then apply the returned RunResult to
 * persistent storage after the raid resolves.
 */
export class RunManager {
  private phaseValue: RunPhase = RunPhase.InHub;
  private loadoutValue: RunLoadout | null = null;
  private secureSlotValue: SecureSlot = {};
  private caughtPokemonValue: Pokemon[] = [];
  private walkingCatchValue: Pokemon | null = null;
  private giftIdsValue: string[] = [];
  private giftedPokemonValue: Pokemon[] = [];
  private returnedPokemonValue: Pokemon[] = [];
  private foundItemsValue: ItemStack[] = [];
  private droppedItemsValue: ItemStack[] = [];
  private handedOverValue: ItemStack[] = [];
  private secureFilledForYouValue = false;
  private contractStepsValue: string[] = [];
  private secureFootprintsValue: readonly GridCargo[] = [];
  private secureGridValue: GridSize = DEFAULT_SECURE_GRID;
  private securePokemonLimitValue = MAX_SECURE_POKEMON;
  private defeatedTrainersValue = 0;
  private hunterFleesValue = 0;
  private deployedExperienceValue: number[] = [];
  private deployedHeldItemsValue: (string | null)[] = [];
  private mapIdValue: string | null = null;
  private visitedMapIdsValue: string[] = [];
  private durationMs = 0;
  private elapsedMsValue = 0;
  private enrageElapsedMs = 0;
  private isEnragedValue = false;
  private enrageNotified = false;
  private expiryNotified = false;
  private readonly options: RunManagerOptions;

  public constructor(options: RunManagerOptions = {}) {
    this.options = options;
  }

  public get phase(): RunPhase {
    return this.phaseValue;
  }

  /** Lets world systems escalate threats without coupling to raid resolution. */
  public get isEnraged(): boolean {
    return this.isEnragedValue;
  }

  public get isEnrageGraceExpired(): boolean {
    return this.isEnragedValue && this.enrageElapsedMs >= ENRAGE_GRACE_MS;
  }

  public enrageGraceRemainingMs(): number {
    return this.isEnragedValue ? Math.max(0, ENRAGE_GRACE_MS - this.enrageElapsedMs) : ENRAGE_GRACE_MS;
  }

  public startRun(
    loadout: RunLoadout,
    config: RunConfig,
    secureSlot: SecureSlot = {},
  ): RunSnapshot {
    this.requirePhase('start a run', RunPhase.InHub, RunPhase.Escaped, RunPhase.Wiped);
    validateRunConfig(config);
    validateItemStacks(loadout.items);
    this.secureGridValue = config.secureGrid ?? DEFAULT_SECURE_GRID;
    this.securePokemonLimitValue = config.securePokemonLimit ?? MAX_SECURE_POKEMON;
    validateSecureSlot(secureSlot, loadout.party, loadout.items, this.secureLimits());
    // What the container accepted, measured once, here. See the note on
    // `validateSecureSlot`'s own argument for why it is not measured again.
    this.secureFootprintsValue = (secureSlot.pokemon ?? []).map((member, index) =>
      pokemonCargo(`secured-${index}`, member),
    );

    this.loadoutValue = copyLoadout(loadout);
    this.deployedExperienceValue = loadout.party.map((member) => member.experience);
    this.deployedHeldItemsValue = loadout.party.map((member) => member.heldItemId);
    this.secureSlotValue = copySecureSlot(secureSlot);
    this.caughtPokemonValue = [];
    this.walkingCatchValue = null;
    this.giftIdsValue = [];
    this.giftedPokemonValue = [];
    this.returnedPokemonValue = [];
    this.foundItemsValue = [];
    this.droppedItemsValue = [];
    this.handedOverValue = [];
    this.secureFilledForYouValue = config.secureFilledForYou ?? false;
    this.contractStepsValue = [];
    this.defeatedTrainersValue = 0;
    this.hunterFleesValue = 0;
    this.mapIdValue = config.mapId;
    this.visitedMapIdsValue = [config.mapId];
    this.durationMs = config.durationMs;
    this.elapsedMsValue = 0;
    this.enrageElapsedMs = 0;
    this.isEnragedValue = false;
    this.enrageNotified = false;
    this.expiryNotified = false;
    this.phaseValue = RunPhase.InRun;
    return this.snapshot();
  }

  /**
   * Puts down a raid that is being left without being settled, so the next one
   * can start. A maker's try left with Escape is the case: nothing of a try is
   * banked or lost, but the one manager every raid shares was still IN_RUN, and
   * the next jump from the rim threw and hung the player over the pit (the
   * raids bug hunt of 9 Nov 2026, fault 1). A raid already resolved, or none,
   * is left as it is.
   */
  public abandonRun(): void {
    if (this.phaseValue !== RunPhase.InRun && this.phaseValue !== RunPhase.Extracting) {
      return;
    }
    this.phaseValue = RunPhase.InHub;
  }

  public setMap(mapId: string): RunSnapshot {
    this.requirePhase('change maps', RunPhase.InRun);
    if (mapId.length === 0) {
      throw new Error('A run map id must not be empty.');
    }

    this.mapIdValue = mapId;
    if (!this.visitedMapIdsValue.includes(mapId)) {
      this.visitedMapIdsValue.push(mapId);
    }
    return this.snapshot();
  }

  /** @param walks Whether it walks out beside the player instead of riding in the pack (`RunSnapshot.walkingCatch`). */
  public registerCaughtPokemon(pokemon: Pokemon, walks = false): RunSnapshot {
    this.requirePhase('register a caught Pokemon', RunPhase.InRun);
    this.caughtPokemonValue.push(pokemon);
    if (walks) {
      this.walkingCatchValue = pokemon;
    }
    this.keepSafe(pokemon);
    return this.snapshot();
  }

  /**
   * A Pokemon handed over by an NPC. It rides in the pack with everything else
   * the raid picked up: banked on extraction, lost with the rest on a wipe.
   */
  public registerGiftedPokemon(giftId: string, pokemon: Pokemon): RunSnapshot {
    this.requirePhase('register a gifted Pokemon', RunPhase.InRun);
    if (this.giftIdsValue.includes(giftId)) {
      return this.snapshot();
    }
    this.giftIdsValue.push(giftId);
    this.giftedPokemonValue.push(pokemon);
    this.caughtPokemonValue.push(pokemon);
    return this.snapshot();
  }

  /**
   * A Pokemon the last raid lost, come back from where it fell
   * (`run/lostHaul.ts`). It rides home in the pack as a catch does, and is kept
   * or lost as one on a wipe, but it was not caught this raid.
   */
  public registerReturnedPokemon(pokemon: Pokemon): RunSnapshot {
    this.requirePhase('register a returned Pokemon', RunPhase.InRun);
    this.caughtPokemonValue.push(pokemon);
    this.returnedPokemonValue.push(pokemon);
    this.keepSafe(pokemon);
    return this.snapshot();
  }

  /**
   * Puts a Pokemon caught this raid in the secure container, medicine making
   * way for it (`catchKeptSafe.ts`), where there is a place for it. A gift is
   * not kept: its giver has it again for a raid that lost it.
   */
  private keepSafe(pokemon: Pokemon): void {
    const kept = this.secureSlotValue.pokemon ?? [];
    const footprint = pokemonCargo(`secured-${kept.length}`, pokemon);
    const items = medicineKeptBesideCatch(this.secureSlotValue.items ?? [], this.secureFootprintsValue, footprint, this.secureLimits());
    if (items === undefined) {
      return;
    }
    this.secureSlotValue = { ...this.secureSlotValue, pokemon: [...kept, pokemon], items };
    this.secureFootprintsValue = [...this.secureFootprintsValue, footprint];
  }

  public registerFoundItem(itemId: ItemId, quantity = 1): RunSnapshot {
    this.requirePhase('register a found item', RunPhase.InRun);
    validateItemStack({ itemId, quantity });
    this.foundItemsValue = combineItems([...this.foundItemsValue, { itemId, quantity }]);
    return this.snapshot();
  }

  /**
   * Something put down this raid and picked up again off the tile it lay on.
   * It was never found and is no longer put down, so the drop is taken back
   * rather than a find recorded: the result screen names neither.
   */
  public registerPickedBackUp(itemId: ItemId, quantity = 1): RunSnapshot {
    this.requirePhase('register a dropped item picked back up', RunPhase.InRun);
    validateItemStack({ itemId, quantity });
    this.droppedItemsValue = this.droppedItemsValue.flatMap((stack) => {
      if (stack.itemId !== itemId) {
        return [stack];
      }
      const left = stack.quantity - quantity;
      return left > 0 ? [{ itemId, quantity: left }] : [];
    });
    return this.snapshot();
  }

  /** Records something a hunter was handed, and ran off with. */
  public registerHandedOver(itemId: ItemId, quantity = 1): RunSnapshot {
    this.requirePhase('register something handed over', RunPhase.InRun);
    validateItemStack({ itemId, quantity });
    this.handedOverValue = combineItems([...this.handedOverValue, { itemId, quantity }]);
    return this.snapshot();
  }

  /** Records something put down out of the pack, which lies on the ground for the rest of the raid. */
  public registerDroppedItem(itemId: ItemId, quantity = 1): RunSnapshot {
    this.requirePhase('register a dropped item', RunPhase.InRun);
    validateItemStack({ itemId, quantity });
    this.droppedItemsValue = combineItems([...this.droppedItemsValue, { itemId, quantity }]);
    return this.snapshot();
  }

  /**
   * Records one contract stop. Repeating a stop is a no-op rather than an
   * error: a marker is a tile, and stepping back onto it must not double-count.
   */
  public registerContractStep(stepId: string): RunSnapshot {
    this.requirePhase('record a contract step', RunPhase.InRun);
    if (stepId.length === 0) {
      throw new Error('A contract step id must not be empty.');
    }
    if (!this.contractStepsValue.includes(stepId)) {
      this.contractStepsValue.push(stepId);
    }
    return this.snapshot();
  }

  public recoverFieldKit(): RunSnapshot {
    return this.registerContractStep(FIELD_KIT_STEP_ID);
  }

  public registerTrainerDefeat(): RunSnapshot {
    this.requirePhase('register a trainer defeat', RunPhase.InRun);
    this.defeatedTrainersValue += 1;
    return this.snapshot();
  }

  /**
   * What the next escape from the hunter will cost, so the battle screen can print
   * the price on the command before the player commits to it.
   */
  public nextHunterFleePenaltyMs(): number {
    return hunterFleePenaltyMs(this.hunterFleesValue, this.durationMs);
  }

  /**
   * Charges an escape from the hunter to the raid clock.
   *
   * The penalty goes through tick(), so an escape that runs the clock out enrages
   * the raid on exactly the path the timer already uses. It never fails: fleeing is
   * a priced choice, not a roll, and the price is shown before the player takes it.
   */
  public registerHunterFlee(): { readonly penaltyMs: number; readonly snapshot: RunSnapshot } {
    this.requirePhase('flee the hunter', RunPhase.InRun);
    const penaltyMs = this.nextHunterFleePenaltyMs();
    this.hunterFleesValue += 1;
    return { penaltyMs, snapshot: this.tick(penaltyMs) };
  }

  public tick(elapsedMs: number): RunSnapshot {
    this.requirePhase('tick the run clock', RunPhase.InRun);
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
      throw new Error('Run clock ticks must be finite, non-negative numbers.');
    }

    if (!this.isEnragedValue) {
      const totalElapsedMs = this.elapsedMsValue + elapsedMs;
      this.elapsedMsValue = Math.min(this.durationMs, totalElapsedMs);
      if (this.elapsedMsValue === this.durationMs) {
        this.isEnragedValue = true;
        this.enrageElapsedMs = totalElapsedMs - this.durationMs;
      }
    } else {
      this.enrageElapsedMs += elapsedMs;
    }

    const snapshot = this.snapshot();
    if (this.isEnragedValue && !this.enrageNotified) {
      this.enrageNotified = true;
      this.options.onEnrage?.(snapshot);
    }
    if (this.isEnrageGraceExpired && !this.expiryNotified) {
      this.expiryNotified = true;
      this.options.onExpire?.(snapshot);
    }
    return snapshot;
  }

  public remainingMs(): number {
    return Math.max(0, this.durationMs - this.elapsedMsValue);
  }

  public beginExtraction(): RunSnapshot {
    this.requirePhase('begin extraction', RunPhase.InRun);
    this.phaseValue = RunPhase.Extracting;
    return this.snapshot();
  }

  public resolveEscape(): RunResult {
    this.beginResolution();
    const bankedPokemon = this.allPokemon();
    const bankedItems = this.allItems();
    const result: RunResult = {
      outcome: 'ESCAPED',
      bankedPokemon,
      bankedItems,
      lostPokemon: [],
      lostItems: [],
      permadeathPokemon: [],
    };
    this.phaseValue = RunPhase.Escaped;
    return result;
  }

  /**
   * Resolves a lost raid's Pokemon, and what of its things RESCUE brings home.
   *
   * `carriedOut` is the pack as the raid ended, which this class never sees for
   * itself. With it, what was safe is cut to what is still there and an empty
   * square keeps the first find that fits (`firstLootKept.ts`); the slot is
   * left saying so, and the save and the result card both read it from there.
   *
   * Its item split is deliberately not what the wipe path uses: this class
   * never sees the pack, so `lostItems` counts a Potion the raid drank as
   * though it were still being carried. `buildWipeSettlement()` in
   * `./raidSettlement` divides the pack itself into what the secure slot
   * brought home, what went down with the raid, and what was spent.
   */
  public resolveWipe(secureSlot?: SecureSlot, carriedOut?: Readonly<Record<string, number>>): RunResult {
    this.requirePhase('resolve a run', RunPhase.InRun, RunPhase.Extracting);
    if (secureSlot === undefined && carriedOut !== undefined) {
      this.secureSlotValue = {
        ...this.secureSlotValue,
        items: rescuedFromLostRaid(
          this.secureSlotValue.items ?? [],
          this.foundItemsValue,
          carriedOut,
          this.secureGridValue,
          this.secureFootprintsValue,
        ),
      };
    }
    const allPokemon = this.allPokemon();
    const allItems = this.allItems();
    const resolvedSecureSlot = secureSlot ?? this.secureSlotValue;
    validateSecureSlot(
      resolvedSecureSlot,
      allPokemon,
      allItems,
      this.secureLimits(),
      this.acceptedFootprints(resolvedSecureSlot),
    );
    this.beginResolution();

    const bankedPokemon = [
      ...(resolvedSecureSlot.partner === undefined ? [] : [resolvedSecureSlot.partner]),
      ...(resolvedSecureSlot.pokemon ?? []),
    ];
    const bankedItems = combineItems(resolvedSecureSlot.items ?? []);
    const lostPokemon = removePokemon(allPokemon, bankedPokemon);
    const lostItems = subtractItems(allItems, bankedItems);
    const result: RunResult = {
      outcome: 'WIPED',
      bankedPokemon,
      bankedItems,
      lostPokemon,
      lostItems,
      permadeathPokemon: lostPokemon,
    };
    this.phaseValue = RunPhase.Wiped;
    return result;
  }

  /**
   * The squares the container gave each Pokemon in `secureSlot` when it was
   * filled, matched by the Pokemon rather than by the slot object: a slot
   * handed over is a copy, so comparing the slot itself never matched and an
   * evolved Pokemon was measured again - which threw on every frame of a lost
   * raid and left the save unwritten. A Pokemon the container never accepted
   * is measured as it stands.
   */
  private acceptedFootprints(secureSlot: SecureSlot): GridCargo[] {
    const accepted = this.secureSlotValue.pokemon ?? [];
    return (secureSlot.pokemon ?? []).map((member, index) => {
      const acceptedIndex = accepted.indexOf(member);
      return acceptedIndex === -1
        ? pokemonCargo(`secured-${index}`, member)
        : this.secureFootprintsValue[acceptedIndex];
    });
  }

  public snapshot(): RunSnapshot {
    return {
      phase: this.phaseValue,
      loadout: this.loadoutValue === null ? null : copyLoadout(this.loadoutValue),
      secureSlot: copySecureSlot(this.secureSlotValue),
      caughtPokemon: [...this.caughtPokemonValue],
      giftIds: [...this.giftIdsValue],
      giftedPokemon: [...this.giftedPokemonValue],
      returnedPokemon: [...this.returnedPokemonValue],
      ...(this.walkingCatchValue ? { walkingCatch: this.walkingCatchValue } : {}),
      foundItems: [...this.foundItemsValue],
      droppedItems: [...this.droppedItemsValue],
      handedOver: [...this.handedOverValue],
      ...(this.secureFilledForYouValue ? { secureFilledForYou: true } : {}),
      contractSteps: [...this.contractStepsValue],
      recoveredFieldKit: this.contractStepsValue.includes(FIELD_KIT_STEP_ID),
      defeatedTrainers: this.defeatedTrainersValue,
      hunterFlees: this.hunterFleesValue,
      mapId: this.mapIdValue,
      visitedMapIds: [...this.visitedMapIdsValue],
      elapsedMs: this.elapsedMsValue,
      remainingMs: this.remainingMs(),
      durationMs: this.durationMs,
      isEnraged: this.isEnragedValue,
      deployedExperience: [...this.deployedExperienceValue],
      deployedHeldItems: [...this.deployedHeldItemsValue],
      enrageGraceRemainingMs: this.enrageGraceRemainingMs(),
    };
  }

  private secureLimits(): SecureLimits {
    return {
      pokemon: this.securePokemonLimitValue,
      grid: this.secureGridValue,
    };
  }

  private beginResolution(): void {
    if (this.phaseValue === RunPhase.InRun) {
      this.phaseValue = RunPhase.Extracting;
      return;
    }
    this.requirePhase('resolve a run', RunPhase.Extracting);
  }

  private allPokemon(): Pokemon[] {
    return [...(this.loadoutValue?.party ?? []), ...this.caughtPokemonValue];
  }

  private allItems(): ItemStack[] {
    return combineItems([...(this.loadoutValue?.items ?? []), ...this.foundItemsValue]);
  }

  private requirePhase(action: string, ...allowedPhases: readonly RunPhase[]): void {
    if (!allowedPhases.includes(this.phaseValue)) {
      throw new RunTransitionError(action, this.phaseValue, allowedPhases);
    }
  }
}

export class RunTransitionError extends Error {
  public readonly currentPhase: RunPhase;
  public readonly allowedPhases: readonly RunPhase[];

  public constructor(
    action: string,
    currentPhase: RunPhase,
    allowedPhases: readonly RunPhase[],
  ) {
    super(`Cannot ${action} while run phase is ${currentPhase}.`);
    this.name = 'RunTransitionError';
    this.currentPhase = currentPhase;
    this.allowedPhases = allowedPhases;
  }
}

function copyLoadout(loadout: RunLoadout): RunLoadout {
  return {
    party: [...loadout.party],
    items: combineItems(loadout.items),
    ...(loadout.packItemId === undefined ? {} : { packItemId: loadout.packItemId }),
  };
}

function copySecureSlot(secureSlot: SecureSlot): SecureSlot {
  return {
    ...(secureSlot.pokemon === undefined ? {} : { pokemon: [...secureSlot.pokemon] }),
    ...(secureSlot.items === undefined ? {} : { items: combineItems(secureSlot.items) }),
    ...(secureSlot.partner === undefined ? {} : { partner: secureSlot.partner }),
  };
}

function validateRunConfig(config: RunConfig): void {
  if (config.mapId.length === 0) {
    throw new Error('A run map id must not be empty.');
  }
  if (!Number.isFinite(config.durationMs) || config.durationMs < 0) {
    throw new Error('Run duration must be a finite, non-negative number.');
  }
}

interface SecureLimits {
  readonly pokemon: number;
  readonly grid: GridSize;
}

function validateSecureSlot(
  secureSlot: SecureSlot,
  availablePokemon: readonly Pokemon[],
  availableItems: readonly ItemStack[],
  limits: SecureLimits,
  /**
   * The squares each secured Pokemon took when the container was filled, for
   * the check made on the way home. A Pokemon is measured by its evolution
   * stage, and one that evolved in the field is a stage taller than the room it
   * was given - a Bulbasaur crossing 16 goes from four squares to six, which
   * does not fit the 2x2 every save starts with. Re-measuring it at settlement
   * threw, and the raid ended on an uncaught error rather than a result screen.
   * The container was filled at the door and what it accepted is what it is
   * holding: growing is not a reason to lose protection.
   */
  pokemonFootprints?: readonly GridCargo[],
): void {
  const securePokemon = secureSlot.pokemon ?? [];
  if (securePokemon.length > limits.pokemon) {
    throw new Error(`A secure slot can protect at most ${limits.pokemon} Pokemon.`);
  }
  if (new Set(securePokemon).size !== securePokemon.length) {
    throw new Error('A secure slot cannot protect the same Pokemon twice.');
  }
  if (securePokemon.some((secured) => !availablePokemon.includes(secured))) {
    throw new Error('The secure-slot Pokemon must come from the current run.');
  }
  const partner = secureSlot.partner;
  if (partner !== undefined && !availablePokemon.includes(partner)) {
    throw new Error('The partner must come from the current run.');
  }
  if (partner !== undefined && securePokemon.includes(partner)) {
    throw new Error('The partner has a place of its own and never takes the container\'s.');
  }

  const secureItems = combineItems(secureSlot.items ?? []);
  validateItemStacks(secureItems);
  // Squares rather than a count of entries: what the container protects is what
  // fits in it, and that is asked of the same packer the loadout screen drew -
  // Pokemon included, because a Pokemon takes squares of this same container by
  // its evolution stage and does not have an allowance of its own.
  if (
    !fitsInGrid(
      Object.fromEntries(secureItems.map(({ itemId, quantity }) => [itemId, quantity])),
      limits.grid,
      pokemonFootprints ??
        securePokemon.map((member, index) => pokemonCargo(`secured-${index}`, member)),
    )
  ) {
    throw new Error(
      `A secure container of ${limits.grid.width}x${limits.grid.height} cannot hold that.`,
    );
  }

  const availableQuantities = toItemQuantities(availableItems);
  for (const item of secureItems) {
    // A raid written down before 22 Dec 2026 may still hold room for a kind of
    // find, which its loadout never carried.
    if (!isFoundOnly(item.itemId) && (availableQuantities.get(item.itemId) ?? 0) < item.quantity) {
      throw new Error(`The secure slot contains unavailable item "${item.itemId}".`);
    }
  }
}

function validateItemStacks(items: readonly ItemStack[]): void {
  for (const item of items) {
    validateItemStack(item);
  }
}

function validateItemStack(item: ItemStack): void {
  if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
    throw new Error('Item quantities must be positive integers.');
  }
}

function combineItems(items: readonly ItemStack[]): ItemStack[] {
  const quantities = toItemQuantities(items);
  return [...quantities].map(([itemId, quantity]) => ({ itemId, quantity }));
}

function toItemQuantities(items: readonly ItemStack[]): Map<ItemId, number> {
  const quantities = new Map<ItemId, number>();
  for (const item of items) {
    quantities.set(item.itemId, (quantities.get(item.itemId) ?? 0) + item.quantity);
  }
  return quantities;
}

function removePokemon(pokemon: readonly Pokemon[], kept: readonly Pokemon[]): Pokemon[] {
  const remainingKept = [...kept];
  return pokemon.filter((member) => {
    const keptIndex = remainingKept.indexOf(member);
    if (keptIndex === -1) {
      return true;
    }
    remainingKept.splice(keptIndex, 1);
    return false;
  });
}

function subtractItems(items: readonly ItemStack[], kept: readonly ItemStack[]): ItemStack[] {
  const keptQuantities = toItemQuantities(kept);
  return combineItems(items)
    .map((item) => ({
      itemId: item.itemId,
      quantity: item.quantity - (keptQuantities.get(item.itemId) ?? 0),
    }))
    .filter((item) => item.quantity > 0);
}
