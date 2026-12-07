import {
  BASE_SECURE_GRID,
  growGridColumns,
  SECURE_COLUMNS_PER_UPGRADE,
  itemAmountsFor,
  type GridSize,
  type ItemId,
  type SupplyItemId,
} from '../items';
import { workshopSecureItemStacks, workshopSecurePokemon } from '../hub/workshop';
import { berthSecureColumns } from '../hub/trader';
import type { GridPosition } from '../movement/gridMovement';
import type { RunSnapshot } from '../run/RunManager';
import type { WorldMapId } from '../worldMap';
import { isMapRetired } from '../world/mapRoster';
import { fireRedCaps } from '../ui/fireRedCaps';

/**
 * The raid contracts, and everything that makes one different from a waypoint.
 *
 * A contract is not "an extra place to walk to". Every one of these changes the
 * shape of the raid it is carried on - where you go, what you pack, or which
 * exit will actually bank it - and the fields below exist only because a
 * specific contract could not be expressed without them:
 *
 * - `markers` is a list because the braid survey is three stops, not one.
 * - `requiredExitLabel` exists because the cordon ledger only banks through a
 *   sealed exit at the far end of the map, which turns the always-open gate you
 *   walk past into a temptation rather than an escape.
 * - `carriedIn` on a marker exists because the warden's resupply is a delivery:
 *   the supplies come out of your own pack and are gone when you hand them over.
 *
 * Contracts unlock in a chain (`unlockedBy`) so the board is never empty after
 * the first one is banked, and each pays once, permanently, in access,
 * capability or supplies - never in currency, because the game has none.
 */

/**
 * A quantity of one supply, which is the only kind of item a contract deals in.
 *
 * `SupplyItemId` rather than `ItemId` on purpose: a contract that asked for or
 * paid out gear would be a gear faucet, and the standing board deals for as long
 * as the player keeps banking. Gear comes off a boss, once - see
 * `../world/trainers.ts` - and this type is what stops the board undoing that.
 */
export interface ContractStack {
  readonly itemId: SupplyItemId;
  readonly quantity: number;
}

/** One thing a contract asks the player to stand on. */
export interface ContractMarker {
  /** Recorded on the run when the player steps here. Unique across contracts. */
  readonly id: string;
  readonly position: GridPosition;
  /** Drawn over the marker in the world, so a stop never has to be guessed. */
  readonly label: string;
  /** The same stop in one short line, for the raid HUD's objective chip. */
  readonly cue: string;
  /** Which of the authored objective icons this stop draws as: a case, a box, or one of Oak's painted signposts. */
  readonly icon: 'field-kit' | 'supply-cache' | 'oak-post';
  /** Supplies taken out of the bag here. The stop cannot be made without them. */
  readonly carriedIn?: readonly ContractStack[];
  /**
   * Said on making the stop. It names the stop only: stops are made in any
   * order, so how many are left is counted by `contractStopMessage`.
   */
  readonly collectedMessage: string;
  /** Shown when the player arrives without what the drop needs. */
  readonly shortMessage?: string;
}

/**
 * What banking a contract pays, once and for good.
 *
 * `summary` is the sentence the lobby and the extraction report both print,
 * so the promise cannot drift between the places it is made.
 */
/** A Pokemon a contract pays in, by species and level. It arrives at base, fit. */
export interface ContractPokemon {
  readonly speciesId: string;
  readonly level: number;
}

export interface ContractReward {
  readonly summary: string;
  /** Added to the stash the first time the contract is banked. */
  readonly items: readonly ContractStack[];
  /**
   * Pokemon added to the vault when the contract is banked. Only the standing
   * board pays this way, for a contract that cost a fight the player could not
   * decline.
   */
  readonly pokemon?: readonly ContractPokemon[];
  /** Insertions this contract opens for good. */
  readonly unlockedInsertionIds?: readonly string[];
  /** Adds one column to the secure container, for every later raid. */
  readonly secureItemStack?: boolean;
}

export interface RaidContract {
  readonly id: string;
  /** The contract's name, as the lobby lists it. */
  readonly name: string;
  /** The objective sentence, as the board and the report print it. */
  readonly description: string;
  readonly mapId: WorldMapId;
  readonly markers: readonly ContractMarker[];
  /** When set, only this exit banks the contract. Every exit still ends the raid. */
  readonly requiredExitLabel?: string;
  /** Contract that must already be banked before this one is offered. */
  readonly unlockedBy?: string;
  /**
   * Tiers the hunter opens above what the deployed party alone would draw. It
   * is the standing board's escalation, and it is spent through
   * `hunterThreatFor` so the raid has one difficulty system rather than two.
   */
  readonly hunterPressure?: number;
  /** Which of the standing board's kinds of job this is (`standingBoard.ts`), so a second one offered beside it is another kind. */
  readonly standingTemplate?: 'survey' | 'dispatch' | 'resupply' | 'sealed';
  /**
   * Set when every stop is behind a gate that was still shut when the contract
   * was offered: the door, and who holds it. The contract is how the board
   * points at a district the player has not seen.
   */
  readonly sealedBehind?: { readonly gateLabel: string; readonly bossName: string };
  readonly reward: ContractReward;
  /** What the raid actually asks of the player, a sentence a line. */
  readonly briefing: readonly string[];
  /** The one line shown on the map as the raid opens. */
  readonly deploymentBriefing: string;
  /**
   * That line as Oak says it when the pack is short of what the drop needs:
   * without "The compass points to it.", because the compass passes a drop
   * the pack cannot fill (`WorldScene.showFirstDeploymentBriefing`).
   */
  readonly deploymentBriefingShort?: string;
}

export const FIRST_CONTRACT_ID = 'recover-lost-field-kit';

/** What every standing contract's id starts with (`standingBoard.ts`): `standing-<round>-<map>`. */
export const STANDING_ID_PREFIX = 'standing';

/**
 * Whether a raid carrying this contract is a newcomer's first job: the
 * authored chain's first contract, or the standing board's round nought - the
 * job a save whose chain was put away with its maps carries until it banks one,
 * which on Greystone Vale is every new save's first raid, however many tries it
 * takes. Its trainers field their `firstContractParty` (`trainersForContract`).
 */
export function isFirstJob(id: string | undefined): boolean {
  return id === FIRST_CONTRACT_ID || (id?.startsWith(`${STANDING_ID_PREFIX}-0-`) ?? false);
}

/**
 * Floodplain Relay. The teaching contract: one marker, three reed shelves deep,
 * and any exit banks it. Every other contract is a departure from this one.
 */
const RECOVER_LOST_FIELD_KIT: RaidContract = {
  id: FIRST_CONTRACT_ID,
  name: 'Lost field kit',
  description: 'Recover the lost field kit at the Floodplain Relay',
  mapId: 'floodplain-relay',
  markers: [
    {
      id: 'lost-field-kit',
      position: { x: 11, y: 20 },
      label: 'LOST FIELD KIT',
      cue: 'LOST KIT',
      icon: 'field-kit',
      collectedMessage: 'Recovered the lost field kit! Extract to bank it.',
    },
  ],
  reward: {
    summary:
      'Four more insertions are permanently unlocked, and a Super Potion is waiting at base.',
    items: [{ itemId: 'super-potion', quantity: 1 }],
    unlockedInsertionIds: ['town-square', 'route-1', 'viridian-forest', 'viridian-city'],
  },
  briefing: [
    'The kit is close: follow the road down from THE LANDING to the RANGER STATION, and where the road turns east carry straight on - it is beside the lone tree at the edge of the pool, a few steps into the reeds. Going on south is the real choice: the shore road is quick and dry but narrows to one tile where Maya watches it, and she fights whoever walks that; the reeds go round her and come back to the road below her, the long way, and nothing in them is free.',
    'Step onto the lost field kit marker to retrieve it.',
  ],
  deploymentBriefing:
    'The field kit is SOUTH, in the reeds past the RANGER STATION.',
};

/**
 * Route 1. Three stakes, one on each road and one inside the fenced Middle
 * Field, so the braid cannot be run down one side: the survey is a zigzag, and
 * between the Route Head and the Outpost apron every way across the Meadows is
 * tall grass, which is where Route 1 keeps its fights.
 *
 * It is also the contract that keeps you in past the hunter. Reading all three
 * and reaching a gate is eighty-seven steps with June still standing, against
 * the forty-three a straight run down either road costs. She stands in the
 * one-tile gap that is both the third way across and the field's south door,
 * so beating her is worth twenty-two of those steps: sixty-five. The legs are
 * held in `world/route1.test.ts`, the whole walk in `contracts.test.ts`.
 */
const SURVEY_THE_BRAID: RaidContract = {
  id: 'survey-the-braid',
  name: 'Braid survey',
  description: 'Read all three survey stakes on Route 1',
  mapId: 'route-1',
  unlockedBy: FIRST_CONTRACT_ID,
  markers: [
    {
      id: 'braid-stake-west',
      position: { x: 8, y: 19 },
      label: 'SURVEY STAKE\nWEST ROAD',
      cue: 'WEST STAKE',
      icon: 'field-kit',
      collectedMessage: 'WEST ROAD logged.',
    },
    {
      id: 'braid-stake-field',
      position: { x: 15, y: 16 },
      label: 'SURVEY STAKE\nMIDDLE FIELD',
      cue: 'FIELD STAKE',
      icon: 'field-kit',
      collectedMessage: 'MIDDLE FIELD logged.',
    },
    {
      id: 'braid-stake-east',
      position: { x: 22, y: 21 },
      label: 'SURVEY STAKE\nEAST ROAD',
      cue: 'EAST STAKE',
      icon: 'field-kit',
      collectedMessage: 'EAST ROAD logged.',
    },
  ],
  reward: {
    summary:
      'The Cordon Ledger and the Warden’s Resupply are added to the job board, and two Great Balls are waiting at base.',
    items: [{ itemId: 'great-ball', quantity: 2 }],
  },
  briefing: [
    'Three stakes: WEST ROAD, MIDDLE FIELD, EAST ROAD. No single road passes two of them.',
    'The MIDDLE FIELD is fenced. Its two north doors open off the second way across THE MEADOWS; its south door is the third way across, a gap one tile wide, and June stands in it until you have beaten her.',
    'Between ROUTE HEAD and THE OUTPOST every way across is tall grass, so each crossing of the braid is a fight you are choosing to take.',
  ],
  deploymentBriefing:
    'Three survey stakes: WEST ROAD, MIDDLE FIELD, EAST ROAD. No one road passes two.',
};

/**
 * Pallet Town. The ledger lies in a bed gone to seed in the Allotments, and the
 * only exit that banks it is the West Culvert - sealed until the Sluice Wheel
 * is wound, and the two are at opposite ends of the south bank: the culvert on
 * the far shore of the Flood in the south-west, the sluice at the head of the
 * leat in the south-east.
 *
 * So the map's always-open South Gate stops being an escape and becomes the
 * decision: twenty-nine steps from the ledger to bank the raid, by the west
 * ford with Scout Lee still holding the bridge, against fifty-six to bank the
 * contract, with the hunter already up - and the culvert itself only twenty-two
 * away, shut. The order of the two errands is not a toss-up: the ledger is on
 * the way to the sluice, so ledger first is eighty-two steps from the square
 * and sluice first is ninety-two. `world/palletTown.test.ts` holds the walk;
 * `contracts.test.ts` holds how near the shut culvert is.
 */
const CORDON_LEDGER: RaidContract = {
  id: 'cordon-ledger',
  name: 'Cordon ledger',
  description: 'Carry the cordon ledger out of Pallet Town through the West Culvert',
  mapId: 'pallet-town',
  unlockedBy: 'survey-the-braid',
  requiredExitLabel: 'WEST CULVERT',
  markers: [
    {
      id: 'cordon-ledger',
      position: { x: 11, y: 23 },
      label: 'CORDON LEDGER',
      cue: 'LEDGER',
      icon: 'field-kit',
      collectedMessage: 'Ledger recovered. Only the WEST CULVERT will take it.',
    },
  ],
  reward: {
    summary: 'THE LOCKER grows a column: more of what you carry comes home from every raid, even a lost one.',
    items: [],
    secureItemStack: true,
  },
  briefing: [
    'The ledger is in THE ALLOTMENTS, in one of the beds gone to seed below the sheds.',
    'Only the WEST CULVERT banks it - the mouth on the far shore of THE FLOOD, in the south-west - and it stays sealed until the SLUICE WHEEL is wound, at the head of the leat at the east end of the south bank.',
    'The SOUTH GATE will still take you home. It will not take the ledger.',
  ],
  deploymentBriefing:
    'Ledger in THE ALLOTMENTS, SLUICE WHEEL in the south-east, out through the WEST CULVERT.',
};

/**
 * Viridian Forest. A delivery, so this one is decided at the loadout screen:
 * two Potions have to leave base in your pack and be handed over at East Rise,
 * which is forty-three steps from the North Landing with thirty-four of them in
 * tall grass, and no way there that misses the grass.
 *
 * The pressure is not the clock, it is your health bar. Three steps in every
 * four on the way in are an encounter roll, and the cure for that is in the
 * pack you promised away. The Fire Tower is four steps off that walk - its foot
 * is a nook beside the lane, so it is lit on purpose or not at all - and opens
 * the Tower Steps twenty-one steps from the cache; the Forest Clearing is
 * eighteen but opens late, and the Brook Ford is forty-seven.
 * `world/viridianForest.test.ts` holds those numbers.
 */
const WARDENS_RESUPPLY: RaidContract = {
  id: 'wardens-resupply',
  name: 'Warden’s resupply',
  description: 'Deliver 2 Potions to the warden’s cache at East Rise',
  mapId: 'viridian-forest',
  unlockedBy: 'survey-the-braid',
  markers: [
    {
      id: 'warden-cache-drop',
      position: { x: 28, y: 20 },
      label: 'WARDEN’S CACHE\nNEEDS 2 POTIONS',
      cue: 'CACHE DROP',
      icon: 'supply-cache',
      carriedIn: [{ itemId: 'potion', quantity: 2 }],
      collectedMessage: 'Two Potions into the warden’s cache. Now get out of the forest.',
      shortMessage: 'The warden’s cache is empty. It needs 2 Potions out of your own pack.',
    },
  ],
  reward: {
    // Paid once. This used to raise the kit base restocks after a wipe as well,
    // which made the last contract a subscription: supplies that refill
    // themselves are supplies no extraction has to bring home.
    summary:
      'The warden pays the delivery back a grade up: two Super Potions and two Great Balls are waiting at base now.',
    items: [
      { itemId: 'super-potion', quantity: 2 },
      { itemId: 'great-ball', quantity: 2 },
    ],
  },
  briefing: [
    'Pack the two Potions at base. Nothing in this forest replaces them.',
    'The cache is at EAST RISE, in the east of the map. Every trail there is tall grass.',
    'Light the FIRE TOWER on the way in - it is four steps out of your way - and the TOWER STEPS open twenty-one steps from the cache. Skip it and the only near exit is the FOREST CLEARING, which opens late; the BROOK FORD is the whole forest away.',
  ],
  deploymentBriefing:
    'Two Potions to the warden’s cache at EAST RISE, in the east. Every trail is grass.',
};

export const RAID_CONTRACTS: readonly RaidContract[] = [
  RECOVER_LOST_FIELD_KIT,
  SURVEY_THE_BRAID,
  CORDON_LEDGER,
  WARDENS_RESUPPLY,
];

/** The teaching contract, named because several systems treat it specially. */
export const FIRST_CONTRACT = RECOVER_LOST_FIELD_KIT;

export function getContract(id: string | undefined): RaidContract | undefined {
  return id === undefined ? undefined : RAID_CONTRACTS.find((contract) => contract.id === id);
}

/**
 * The contracts on the board: every one whose prerequisite is banked and which
 * is not banked itself, on a map that is not retired. A banked contract never
 * comes back, so the board is a queue of things still worth a raid rather than
 * a repeatable chore list.
 *
 * When this is empty the chain is finished and `./standingBoard` takes the
 * board over; `boardContracts()` there is what the lobby actually lists.
 */
export function availableContracts(completedContractIds: readonly string[]): readonly RaidContract[] {
  const completed = new Set(completedContractIds);
  return RAID_CONTRACTS.filter(
    (contract) =>
      // A contract on a retired map is put away with it (`world/mapRoster.ts`),
      // so a chain whose maps are all retired is finished before it starts.
      !isMapRetired(contract.mapId) &&
      !completed.has(contract.id) &&
      (contract.unlockedBy === undefined || completed.has(contract.unlockedBy)),
  );
}

/**
 * Whether the authored chain is finished: every contract banked, and the
 * standing board dealing from now on (`standingBoard.ts`).
 */
export function isChainFinished(completedContractIds: readonly string[]): boolean {
  return availableContracts(completedContractIds).length === 0;
}

/**
 * The maps no contract opens, whose front door is offered once the chain is
 * finished instead (`availableInsertionIds`).
 *
 * The chain teaches the four maps round the Floodplain and then hands the
 * board over; Greystone Vale is the country past them - six times the
 * Floodplain's ground, its keeper and its far places the hardest things to
 * reach in the game - so it is what a save is offered when there is nothing
 * left to be taught. A save that finished the chain before the vale opened is
 * offered it the next time it looks, because this is derived and never stored.
 */
export const MAPS_OPENED_BY_THE_FINISHED_CHAIN: readonly WorldMapId[] = ['greystone-vale'];

/**
 * The contract a raid inserting here would carry. A contract belongs to its map,
 * so choosing where to drop in is choosing which contract to take: there is no
 * separate acceptance step to get out of step with the insertion.
 */
export function contractForMap(
  mapId: WorldMapId,
  completedContractIds: readonly string[],
): RaidContract | undefined {
  return availableContracts(completedContractIds).find((contract) => contract.mapId === mapId);
}

/** Every stop still outstanding on this contract. */
export function remainingMarkers(
  contract: RaidContract,
  contractSteps: readonly string[],
): readonly ContractMarker[] {
  return contract.markers.filter((marker) => !contractSteps.includes(marker.id));
}

export function contractStopsDone(contract: RaidContract, contractSteps: readonly string[]): number {
  return contract.markers.filter((marker) => contractSteps.includes(marker.id)).length;
}

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/**
 * What the player is told on making a stop: the stop's own line and, on a
 * contract of several stops, how many are left - counted from the stops
 * actually made (`contractSteps` includes this one), because they can be made
 * in any order and a line written for one order ("Two stakes left.") was wrong
 * in every other.
 */
export function contractStopMessage(
  contract: RaidContract,
  marker: ContractMarker,
  contractSteps: readonly string[],
): string {
  const total = contract.markers.length;
  if (total < 2) {
    return marker.collectedMessage;
  }
  const left = remainingMarkers(contract, contractSteps).length;
  const word = (count: number): string => COUNT_WORDS[count] ?? String(count);
  // The last stop says where to now, as every other job's finishing line does
  // ("Now get home!"): it stopped at "That's all three." (the AI-stank hunt, 7 Dec 2026).
  const count = left === 0 ? `That's all ${word(total)}! Now get home!` : `${word(left)} left.`;
  return `${marker.collectedMessage} ${count.charAt(0).toUpperCase()}${count.slice(1)}`;
}

/** Whether every stop has been made. Says nothing about which exit banks it. */
export function areContractStopsComplete(
  contract: RaidContract,
  contractSteps: readonly string[],
): boolean {
  return contractStopsDone(contract, contractSteps) === contract.markers.length;
}

/**
 * Whether extracting through this exit banks the contract. The stops and the
 * exit are one question because a contract with `requiredExitLabel` is not
 * finished by touching its marker - leaving the right way is the objective.
 */
export function isContractBankable(
  contract: RaidContract,
  snapshot: Pick<RunSnapshot, 'contractSteps'>,
  exitLabel: string,
): boolean {
  return (
    areContractStopsComplete(contract, snapshot.contractSteps) &&
    (contract.requiredExitLabel === undefined || contract.requiredExitLabel === exitLabel)
  );
}

/** What the loadout screen has to make sure leaves base with the player. */
export function contractCarryIn(contract: RaidContract): readonly ContractStack[] {
  return contract.markers.flatMap((marker) => marker.carriedIn ?? []);
}

/**
 * What a delivery still needs, given what is actually in the bag.
 *
 * The rule lives here rather than inline in the raid because it is asked twice
 * from two places - on deployment, to warn before the walk, and at the drop, to
 * refuse it - and the two must never disagree about what "short" means.
 */
export function missingCarryIn(
  required: readonly ContractStack[],
  held: (itemId: ItemId) => number,
): readonly ContractStack[] {
  return required
    .map(({ itemId, quantity }) => ({ itemId, quantity: quantity - held(itemId) }))
    .filter(({ quantity }) => quantity > 0);
}

/**
 * What Oak says as a raid lands with the pack short of its drop: what is
 * missing, and that the compass will point to the drop once it is found. Said
 * after the job's own line (`deploymentBriefingShort`), which leaves the
 * compass out.
 */
export function shortOfTheDropLine(missing: readonly ContractStack[]): string {
  const them = missing.reduce((count, { quantity }) => count + quantity, 0) === 1 ? 'it' : 'them';
  // Named as the raid names things (`fireRedCaps`), as the job's own line before it is.
  return `OAK: You're ${fireRedCaps(itemAmountsFor(missing))} short, though! Find ${them} on the way, and the compass will point to it.`;
}

/** The secure container before any contract or upgrade has enlarged it. */
export const BASE_SECURE_POKEMON = 1;

/**
 * How big the secure container is for this save: what has been banked, what has
 * been built, and what has been rented for the coming raid.
 *
 * The cordon ledger's whole reward is one column of it, Brock's first
 * locker is another, and Bill's berth is a column for one trip
 * (`../hub/trader`), so the size is derived from what the save records rather
 * than stored, and a save can never disagree with any of the three.
 *
 * All three are required. A defaulted argument reads as harmless and is not: a
 * caller that forgot one would silently price the player's locker at nothing,
 * and the wipe that followed would destroy a square they paid for.
 *
 * Columns rather than a number of stacks, because the container is squares now:
 * two more of them is a Potion and a Poké Ball, or half a parts crate, and
 * which of those it turns out to be is the decision the upgrade buys.
 */
export function secureGrid(
  completedContractIds: readonly string[],
  workshopUpgradeIds: readonly string[],
  berthPaid: boolean,
): GridSize {
  const columns =
    RAID_CONTRACTS.filter(
      (contract) => contract.reward.secureItemStack && completedContractIds.includes(contract.id),
    ).length +
    workshopSecureItemStacks(workshopUpgradeIds) +
    berthSecureColumns(berthPaid);
  return growGridColumns(BASE_SECURE_GRID, columns * SECURE_COLUMNS_PER_UPGRADE);
}

/** How many Pokemon the secure slot protects for this save. */
export function securePokemonLimit(workshopUpgradeIds: readonly string[]): number {
  return BASE_SECURE_POKEMON + workshopSecurePokemon(workshopUpgradeIds);
}

/** Insertions every banked contract has opened, in the order they were listed. */
export function contractUnlockedInsertionIds(
  completedContractIds: readonly string[],
): readonly string[] {
  return RAID_CONTRACTS.filter((contract) => completedContractIds.includes(contract.id)).flatMap(
    (contract) => contract.reward.unlockedInsertionIds ?? [],
  );
}
