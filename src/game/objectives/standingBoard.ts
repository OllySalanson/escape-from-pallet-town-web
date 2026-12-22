import type { FirstWordsId } from '../hub/firstWords';
import { workshopMaterialKinds } from '../hub/workshop';
import { ITEMS, itemNameFor, type ItemId, type SupplyItemId } from '../items';
import { fireRedCaps } from '../ui/fireRedCaps';
import type { GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { RAID_DURATION_MS } from '../run/raidClock';
import { evolutionFamily, Pokemon } from '../pokemon';
import type { WildEncounterEntry } from '../pokemon/encounters';
import { getSpeciesById } from '../pokemon/species';
import { STARTER_SPECIES } from '../stash/Stash';
import { createSeededRng, type SeededRng } from '../run/rng';
import { availableInsertionIds, frontDoorFor, insertionsOn, requireInsertion } from '../run/runGeneration';
import { EXTRACTION_UNLOCK_DELAY_MS, extractionPointsOn, isBarredExit, type ExtractionPoint } from '../world/extractionPoints';
import { trainersOn } from '../world/mapTrainers';
import {
  gateBossIds,
  gateStateKey,
  gatesForMap,
  isGateOpen,
  openedDoors,
  wallsWithKeeperBeaten,
  type MapGate,
} from '../world/gates';
import { HUNTER_TIERS } from '../world/hunter';
import { compassStepCosts, GRASS_STEP_COST } from '../world/compassRoute';
import { encounterTableAt, wildAbove } from '../world/localEncounters';
import { placedAreaAt } from '../world/mapAreas';
import { RIDE_NOUNS, rideOnMap } from '../world/exitVehicles';
import { routeDistances, routeDistancesFrom, stepDistances, type StepCosts } from '../world/mapStructure';
import { createRunTrainerEncounters, withoutDefeatedBosses } from '../world/trainers';
import { trainerSightTiles } from '../world/trainerSight';
import {
  WORLD_MAP_NAMES,
  getWorldMap,
  isBuiltInMapId,
  worldMapName,
  type BuiltInMapId,
  type WorldMapDefinition,
  type WorldMapId,
} from '../worldMap';
import {
  availableContracts,
  contractCarryIn,
  isChainFinished,
  missingCarryIn,
  STANDING_ID_PREFIX,
  type ContractMarker,
  type ContractPokemon,
  type ContractReward,
  type ContractStack,
  type RaidContract,
} from './contracts';
import { formatStacks } from './RunObjectives';
import { guardedTiles } from '../world/guards';
import { takePrebuiltBoard } from '../world/prebuiltCompositions';

/**
 * The standing board: what the contract board offers once the authored chain is
 * banked, so that raid six has a reason.
 *
 * Nothing here is stored. The save keeps one number - how many standing
 * contracts have been banked - and the whole board is derived from that and
 * from the rest of `raidProgress`: which maps the player can deploy to, which
 * bosses still hold their gates, which workshop rungs are still unbuilt. The
 * same progress always offers the same board, so the lobby that lists a
 * contract, the raid that carries it and the save that pays it can never
 * disagree, and a board cannot be re-rolled by reloading. It turns over when
 * something on it is banked, which is also what an authored contract does.
 *
 * A standing contract is still a contract. Every one is built from a template
 * that changes the shape of the raid through one of the three mechanisms
 * `contracts.ts` already has - several `markers`, a `requiredExitLabel`, or a
 * marker's `carriedIn` - and the tiles are measured off the map as this player
 * has it, in walking steps, rather than authored: far from the landing, spread
 * apart, and never on a tile that already belongs to something else.
 *
 * Two things rise with the count. The board's top contract opens the hunter one
 * tier higher for every `STANDING_BANKS_PER_PRESSURE` banked - spent through
 * `hunterThreatFor`, so it is the same ladder the loadout is priced on and not a
 * second difficulty system - and the pay rises with it. The rest of the board
 * steps down from the top to nothing, so the safe raid is still on offer: it
 * just pays what a safe raid is worth.
 *
 * It pays in Brock materials - the radio valves, cable and the like the unbuilt
 * rungs still cost - because Brock is the only thing in the game that gives a
 * banked reward somewhere to go, and in a Pokemon wherever a contract cost a
 * fight the player could not decline.
 */

/** The part of `raidProgress` the board is derived from. `RaidProgress` satisfies it. */
export interface StandingBoardProgress {
  readonly completedContracts: readonly string[];
  readonly standingContractsBanked: number;
  readonly defeatedBosses: readonly string[];
  /**
   * Field-move doors already worked open. The board measures its stops off the
   * map in the gate state the save has earned, and a cut wood is as much a part
   * of that as a beaten boss's gate - so a stake can be set on ground a field
   * move opened, and never on ground still shut. Optional with an empty
   * default, as the save field is.
   */
  readonly openedGates?: readonly string[];
  readonly workshopUpgrades: readonly string[];
  readonly unlockedInsertions: readonly string[];
  readonly reachedInsertions: readonly string[];
  /** Every raid gone on: a save with none has no job yet (`hub/firstRaid.ts`, `hub/contractBoard.ts`). */
  readonly raidRecord?: Readonly<Record<string, { readonly deployed: number }>>;
  /**
   * The first words this save has heard (`hub/firstWords.ts`). A survey job is
   * dealt only once Oak has said what a survey stake is
   * (`surveyStakesExplained`). Optional with none heard, as the save field is.
   */
  readonly firstWordsHeard?: readonly string[];
}

/**
 * Every field of `StandingBoardProgress`, so a field added to it and not here
 * is named by the compiler: these are what is handed to the worker that deals
 * the board off the page (`standingBoardProgressOf`).
 */
const STANDING_BOARD_FIELDS: Readonly<Record<keyof StandingBoardProgress, true>> = {
  completedContracts: true,
  standingContractsBanked: true,
  defeatedBosses: true,
  openedGates: true,
  workshopUpgrades: true,
  unlockedInsertions: true,
  reachedInsertions: true,
  raidRecord: true,
  firstWordsHeard: true,
};

/**
 * Only the part of a save's progress the board is derived from: a few short
 * lists, where the whole of `raidProgress` holds the raid log and every walk
 * remembered. What the title hands the worker (`world/prebuiltCompositions.ts`).
 */
export function standingBoardProgressOf(progress: StandingBoardProgress): StandingBoardProgress {
  const picked: Partial<Record<keyof StandingBoardProgress, unknown>> = {};
  for (const field of Object.keys(STANDING_BOARD_FIELDS) as (keyof StandingBoardProgress)[]) {
    if (progress[field] !== undefined) {
      picked[field] = progress[field];
    }
  }
  return picked as StandingBoardProgress;
}

/** The first words that say what a survey stake is: Oak's, as his board is read (`base/labBoard.ts`). */
const STAKES_EXPLAINED: FirstWordsId = 'stakes';

/**
 * Whether this save has been told what a survey stake is. Until it has, the
 * board deals no survey: the captain was asked to "read all 3 survey stakes"
 * from his second raid and only heard what one was on his fifth, from the Gym
 * Guide outside THE RAID ARENA (25 Nov 2026). Oak says it the first time his
 * board would pin one up (`base/labBoard.ts`, `oakExplainsStakes`), with the
 * job there to look at, so whoever walks up to the board meets them.
 */
export function surveyStakesExplained(progress: Pick<StandingBoardProgress, 'firstWordsHeard'>): boolean {
  return progress.firstWordsHeard?.includes(STAKES_EXPLAINED) ?? false;
}

/** The templates this save may be dealt, of those given: no survey before it has been explained. */
function dealable(templates: readonly StandingTemplate[], progress: StandingBoardProgress): readonly StandingTemplate[] {
  return surveyStakesExplained(progress) ? templates : templates.filter((template) => template !== 'survey');
}

/** How many standing contracts are banked before the board's top offer rises a hunter tier. */
export const STANDING_BANKS_PER_PRESSURE = 2;

export type StandingTemplate = 'survey' | 'dispatch' | 'resupply' | 'sealed';

export function isStandingContractId(id: string): boolean {
  return id.startsWith(`${STANDING_ID_PREFIX}-`);
}

/** Whether the authored chain is finished, which is when the standing board opens. */
export function isStandingBoardOpen(completedContractIds: readonly string[]): boolean {
  return isChainFinished(completedContractIds);
}

/**
 * The most hunter tiers any contract on this board adds. It climbs the hunter's
 * own ladder and stops at the top of it, so the last escalation is the enraged
 * hunter's team arriving with the veteran's lead - never something new.
 */
export function standingTopPressure(standingContractsBanked: number): number {
  return Math.min(
    HUNTER_TIERS.length - 1,
    Math.floor(Math.max(0, standingContractsBanked) / STANDING_BANKS_PER_PRESSURE),
  );
}

/**
 * The seed a board is drawn from: a function of how many have been banked and
 * of nothing else, so it is the same board until one of its contracts is paid.
 */
export function standingBoardSeed(progress: Pick<StandingBoardProgress, 'standingContractsBanked'>): number {
  return Math.imul(Math.max(0, Math.floor(progress.standingContractsBanked)) + 1, 0x9e3779b1) >>> 0;
}

/** Every map the player can deploy to, once each, in authored order. */
export function deployableMapIds(progress: StandingBoardProgress): readonly WorldMapId[] {
  return [...new Set(availableInsertionIds(progress).map((id) => requireInsertion(id).mapId))];
}

const boards = new Map<string, readonly RaidContract[]>();

/** Drops every remembered board, so a test can prove one is redrawn the same rather than recalled. */
export function forgetStandingBoards(): void {
  boards.clear();
  jobWalks.clear();
  secondJobs.clear();
}

/**
 * The standing contracts on offer: one for every map the player can deploy to,
 * and none while an authored contract is still outstanding.
 *
 * It takes the seed rather than reading it so the generator can be held to its
 * rules across many seeds; the game always passes `standingBoardSeed(progress)`
 * - see `standingBoard()`.
 */
export function standingOffers(seed: number, progress: StandingBoardProgress): readonly RaidContract[] {
  if (!isStandingBoardOpen(progress.completedContracts)) {
    return [];
  }
  const round = Math.max(0, Math.floor(progress.standingContractsBanked));
  const mapIds = deployableMapIds(progress);
  const key = boardKey(seed, round, mapIds, progress);
  // Dealt already, on this page or in the worker while the title was up.
  const remembered = boards.get(key) ?? takePrebuiltBoard(key);
  if (remembered) {
    boards.set(key, remembered);
    return remembered;
  }

  // Which map carries the top contract is the seed's choice; every map after it
  // in that order steps down a tier until the board is back to no pressure.
  const top = standingTopPressure(round);
  const boardRng = createSeededRng(seed);
  const pressureOrder = boardRng.shuffle(mapIds);
  // One order of templates for the whole board, and each map starts one further
  // along it: a board of four dispatches is one contract offered four times.
  const templateOrder = boardRng.shuffle(OPEN_GROUND_TEMPLATES);
  const offers = mapIds.flatMap((mapId, index) => {
    const pressure = Math.max(0, top - pressureOrder.indexOf(mapId));
    const templates = templateOrder.map(
      (_, step) => templateOrder[(index + step) % templateOrder.length],
    );
    // A map's contract is drawn from its own stream, so what another map is
    // offered never changes what this one asks.
    const rng = createSeededRng((seed ^ hashText(mapId)) >>> 0);
    const contract = draftContract(rng, mapId, round, pressure, templates, progress, mapIds.length > 1);
    return contract ? [contract] : [];
  });
  boards.set(key, offers);
  return offers;
}

/**
 * What a dealt board is remembered under: everything the deal reads, so two
 * progresses with one key are dealt the same board.
 */
function boardKey(seed: number, round: number, mapIds: readonly WorldMapId[], progress: StandingBoardProgress): string {
  return JSON.stringify([
    seed >>> 0,
    round,
    mapIds,
    [...openedDoors(progress)].sort(),
    workshopMaterialKinds(progress.workshopUpgrades),
    surveyStakesExplained(progress),
  ]);
}

/** The board as the game sees it for this save. */
export function standingBoard(progress: StandingBoardProgress): readonly RaidContract[] {
  return standingOffers(standingBoardSeed(progress), progress);
}

/**
 * The board for this save with the key it is remembered under, dealt as the
 * page deals it: the worker deals it while the title is up
 * (`world/valeWorker.ts`), and the page takes it when its own key is the same.
 * Undefined while the authored chain is unfinished, when there is no board.
 */
export function dealtStandingBoard(
  progress: StandingBoardProgress,
): { readonly key: string; readonly offers: readonly RaidContract[] } | undefined {
  if (!isStandingBoardOpen(progress.completedContracts)) {
    return undefined;
  }
  const seed = standingBoardSeed(progress);
  const round = Math.max(0, Math.floor(progress.standingContractsBanked));
  return { key: boardKey(seed, round, deployableMapIds(progress), progress), offers: standingOffers(seed, progress) };
}

/** What a second job's id ends with, after the board's own: `standing-3-greystone-vale-other`. */
const SECOND_JOB_SUFFIX = '-other';

const secondJobs = new Map<string, RaidContract | undefined>();

/**
 * Another job beside the board's, on the same map, for the same round and the
 * same pressure, and of another kind: the raid's job is chosen from the two at
 * the rim, or turned down (`jobChoice`). With one map in play the board held
 * one job, so the same LINE SURVEY was every raid's until it was banked, with
 * no way out (AI playtest 4, 22 Nov 2026: "pure tedium" by the tenth raid).
 *
 * Drawn on a stream of its own, so the board's job is what it always was, and
 * always on ground already open, so a board that leads with a shut door still
 * offers a job that can be done without beating its boss. Undefined for an
 * authored contract, and where the ground holds no other kind.
 */
export function secondStandingJob(main: RaidContract, progress: StandingBoardProgress): RaidContract | undefined {
  const round = standingRoundOf(main.id);
  if (round === undefined) {
    return undefined;
  }
  const seed = standingBoardSeed(progress);
  const key = JSON.stringify([
    seed >>> 0,
    main.id,
    [...openedDoors(progress)].sort(),
    workshopMaterialKinds(progress.workshopUpgrades),
    surveyStakesExplained(progress),
  ]);
  if (secondJobs.has(key)) {
    return secondJobs.get(key);
  }
  const rng = createSeededRng((seed ^ hashText(`${main.mapId}${SECOND_JOB_SUFFIX}`)) >>> 0);
  const job = draftContract(rng, main.mapId, round, main.hunterPressure ?? 0, rng.shuffle(OPEN_GROUND_TEMPLATES), progress, false, {
    besides: main.standingTemplate,
  });
  secondJobs.set(key, job);
  return job;
}

/**
 * Every job a raid onto this map may carry, the board's first: an authored
 * contract alone, or the standing board's and a second of another kind.
 */
export function jobsForMap(mapId: WorldMapId, progress: StandingBoardProgress): readonly RaidContract[] {
  const main = boardContractForMap(mapId, progress);
  if (!main) {
    return [];
  }
  const second = secondStandingJob(main, progress);
  return second ? [main, second] : [main];
}

/**
 * The jobs on offer with those that fit one raid from this landing first,
 * the board's order kept within each: the rim offers the first. A
 * newcomer's first job was a LINE SURVEY that needed
 * 5:54 of a 5:00 raid every time, with a SEALED DISPATCH that needed 2:58
 * one press away (the veteran hunt, 2 Dec 2026).
 */
export function jobsThatFitFirst(
  jobs: readonly RaidContract[],
  from: GridPosition,
  progress: StandingBoardProgress,
  raidMs: number,
): readonly RaidContract[] {
  const fits = (job: RaidContract): boolean => jobFitsTheRaid(job, from, progress, raidMs);
  return [...jobs.filter(fits), ...jobs.filter((job) => !fits(job))];
}

/** Whether what to allow for a job's walk from this landing (`JOB_WALK_ALLOWANCE`) is inside the raid's clock. */
export function jobFitsTheRaid(job: RaidContract, from: GridPosition, progress: StandingBoardProgress, raidMs: number): boolean {
  const walk = standingJobWalk(job, from, progress);
  return walk === undefined || walk * STEP_DURATION_MS * JOB_WALK_ALLOWANCE <= raidMs;
}

/**
 * The jobs on offer with those the chest can fill first, the order kept within
 * each: a delivery of something the player does not have is no job at all.
 * After mission 2, with Oak's Lab still under cloud and so one job read at the
 * rail, a chest of Great Balls and no Poké Balls was offered POKé BALL RUN and
 * nothing else; the drop refused it, and the raid went for nothing (the
 * new-player hunt, 6 Dec 2026).
 */
export function jobsTheChestCanFillFirst(
  jobs: readonly RaidContract[],
  atBase: (itemId: ItemId) => number,
): readonly RaidContract[] {
  const fills = (job: RaidContract): boolean => missingCarryIn(contractCarryIn(job), atBase).length === 0;
  return [...jobs.filter(fills), ...jobs.filter((job) => !fills(job))];
}

/** What a player who turned the job down has chosen, for these jobs: it lapses with them. */
export function noJobChoice(jobs: readonly RaidContract[]): string | undefined {
  // Keyed to the board's own job, whichever is offered first
  // (`jobsThatFitFirst`), so a job turned down stays down from any landing.
  const board = jobs.find((job) => !job.id.endsWith(SECOND_JOB_SUFFIX)) ?? jobs[0];
  return board === undefined ? undefined : `none:${board.id}`;
}

/** Whether these jobs may be turned down: a standing job may, the authored chain's may not. */
export function mayTurnJobDown(jobs: readonly RaidContract[]): boolean {
  return jobs[0] !== undefined && standingRoundOf(jobs[0].id) !== undefined;
}

/**
 * The job a raid carries, out of the jobs on offer and what the player chose
 * at the rim: the one chosen, nothing if they turned the job down, and the
 * board's own when they chose nothing that is still on offer - a choice lapses
 * with the round it was made in.
 */
export function jobChoice(jobs: readonly RaidContract[], chosen: string | undefined): RaidContract | undefined {
  if (chosen !== undefined && chosen === noJobChoice(jobs) && mayTurnJobDown(jobs)) {
    return undefined;
  }
  return jobs.find((job) => job.id === chosen) ?? jobs[0];
}

/**
 * The round a standing contract was drawn in, read back off its id. It is what
 * makes banking one idempotent without a list of banked ids: paying a contract
 * moves the save to the next round, and an id from any other round is refused.
 *
 * The contract itself is never looked up again at banking time, on purpose. A
 * board is a function of progress, and a raid can change progress before it
 * extracts - the sealed-district contract is finished by beating the boss whose
 * gate it was drawn behind - so the contract that pays is the one the raid
 * deployed with, not whatever that map would be offered now.
 */
export function standingRoundOf(id: string): number | undefined {
  const round = new RegExp(`^${STANDING_ID_PREFIX}-(\\d+)-`).exec(id)?.[1];
  return round === undefined ? undefined : Number(round);
}

/**
 * Everything the contract board lists: the authored chain until it is banked,
 * and the standing board from then on.
 */
export function boardContracts(progress: StandingBoardProgress): readonly RaidContract[] {
  const authored = availableContracts(progress.completedContracts);
  return authored.length > 0 ? authored : standingBoard(progress);
}

/**
 * The contract a raid inserting on this map would carry. It is the one rule
 * the lobby, the final check and the deploy all ask, so a standing contract is
 * taken the way an authored one is - by choosing where to drop in.
 */
export function boardContractForMap(
  mapId: WorldMapId,
  progress: StandingBoardProgress,
): RaidContract | undefined {
  return boardContracts(progress).find((contract) => contract.mapId === mapId);
}

const jobWalks = new Map<string, number | undefined>();

/**
 * The fewest steps that finish a standing contract from this landing: through
 * every stop in the best order, then out by a way that banks it, on the map as
 * this player has it (a sealed job's door open, as it must be to finish it).
 * Undefined for an authored contract, and for one that cannot be walked.
 *
 * The rim says it as time against the raid clock, because a step count means
 * nothing beside 5:00 and walking is what the clock is spent on (fights are
 * free): the characters bug hunt (11 Nov 2026) found a dispatch that was 900
 * steps - 2:15 of a 5:00 raid - which a player could only discover by running
 * out of clock. It is measured when asked rather than when the board is dealt,
 * because a board is dealt for hundreds of seeds and shown for one.
 */
/**
 * How much more than a job's straight walk a raid should allow for it: the
 * stops, the fights and the getting lost. A job that needs more of the clock
 * than the raid has is said so at the pit's edge (`base/edgeShown.ts`).
 */
export const JOB_WALK_ALLOWANCE = 2.5;

export function standingJobWalk(
  contract: RaidContract,
  from: GridPosition,
  progress: StandingBoardProgress,
): number | undefined {
  if (standingRoundOf(contract.id) === undefined || contract.markers.length === 0) {
    return undefined;
  }
  const opened = openedDoors(progress);
  const key = JSON.stringify([
    contract.id,
    contract.mapId,
    from,
    contract.markers.map((marker) => marker.position),
    contract.requiredExitLabel ?? null,
    gateStateKey(gatesForMap(contract.mapId), opened),
  ]);
  if (!jobWalks.has(key)) {
    jobWalks.set(key, measureJobWalk(contract, from, progress.defeatedBosses, opened));
  }
  return jobWalks.get(key);
}

/** How much of the clock another way in must save on a job before the rim names it. */
export const QUICKER_LANDING_MS = 30_000;

/**
 * The way in that walks this standing job quickest, when it walks it at least
 * `QUICKER_LANDING_MS` sooner than `from`. A job's stops are placed off the
 * map's front door, because the board is dealt before a landing is chosen, so
 * from a landing across the map it can be most of the raid: the north bug hunt
 * (11 Nov 2026) took a Line survey in the west and centre of the vale from the
 * Rest House, at its far east. The rim says the walk from the chosen way in
 * and, when another on offer is much shorter, which.
 */
export function quickerLandingFor<Landing extends { readonly position: GridPosition }>(
  contract: RaidContract,
  from: GridPosition,
  landings: readonly Landing[],
  progress: StandingBoardProgress,
): { readonly landing: Landing; readonly walk: number } | undefined {
  const here = standingJobWalk(contract, from, progress);
  if (here === undefined) {
    return undefined;
  }
  let best: { readonly landing: Landing; readonly walk: number } | undefined;
  for (const landing of landings) {
    const walk = standingJobWalk(contract, landing.position, progress);
    if (walk !== undefined && (best === undefined || walk < best.walk)) {
      best = { landing, walk };
    }
  }
  return best && (here - best.walk) * STEP_DURATION_MS >= QUICKER_LANDING_MS ? best : undefined;
}

function measureJobWalk(
  contract: RaidContract,
  from: GridPosition,
  defeatedBosses: readonly string[],
  opened: readonly string[],
): number | undefined {
  const ground = surveyGround(contract.mapId, defeatedBosses, opened);
  if (!ground) {
    return undefined;
  }
  // Still shut, the door's district is its own measured map; opened since the
  // board was dealt, it is part of the ground like anywhere else.
  const district = contract.sealedBehind
    ? ground.districts.find((candidate) => candidate.gate.label === contract.sealedBehind?.gateLabel)
    : undefined;
  const map = district?.map ?? ground.map;
  const exits = [...ground.exits, ...(district?.exits ?? [])]
    .filter((exit) => contract.requiredExitLabel === undefined || exit.label === contract.requiredExitLabel)
    .map((exit) => exit.position);
  const landing = ground.landing.position;
  const fromLanding =
    from.x === landing.x && from.y === landing.y
      ? (district?.steps ?? ground.steps)
      : stepDistances(map.collision, from, undefined, map.links);
  const stops = contract.markers.map((marker) => marker.position);
  const fromStop = stops.map((stop) => stepDistances(map.collision, stop, undefined, map.links));
  const at = (grid: readonly Int32Array[], tile: GridPosition): number => grid[tile.y]?.[tile.x] ?? -1;
  let best: number | undefined;
  // A job has at most three stops, so every order is tried.
  for (const order of orderings(stops.length)) {
    let total = at(fromLanding, stops[order[0]]);
    for (let leg = 1; leg < order.length && total >= 0; leg += 1) {
      const step = at(fromStop[order[leg - 1]], stops[order[leg]]);
      total = step < 0 ? -1 : total + step;
    }
    const out = exits
      .map((exit) => at(fromStop[order[order.length - 1]], exit))
      .filter((walk) => walk >= 0);
    if (total >= 0 && out.length > 0) {
      const walk = total + Math.min(...out);
      best = best === undefined ? walk : Math.min(best, walk);
    }
  }
  return best;
}

/** Every order of `count` stops, as lists of their indices. */
function orderings(count: number): readonly (readonly number[])[] {
  if (count <= 1) {
    return count === 1 ? [[0]] : [];
  }
  return orderings(count - 1).flatMap((order) =>
    Array.from({ length: count }, (_, at) => [...order.slice(0, at), count - 1, ...order.slice(at)]),
  );
}

/** The Pokemon a reward pays in, as the vault receives them. */
export function rewardPokemon(reward: ContractReward): readonly Pokemon[] {
  return (reward.pokemon ?? []).flatMap(({ speciesId, level }) => {
    const species = getSpeciesById(speciesId);
    return species ? [new Pokemon(species, level)] : [];
  });
}

// ---------------------------------------------------------------------------
// The ground a contract is drawn on
// ---------------------------------------------------------------------------

interface SealedDistrict {
  readonly gate: MapGate;
  readonly bossName: string;
  /** The map with this door open, walked empty-handed, which `steps` was measured on. */
  readonly map: WorldMapDefinition;
  /** Walking steps from the landing with this door open - the only map its distances mean anything on. */
  readonly steps: readonly Int32Array[];
  readonly tiles: readonly GridPosition[];
  readonly exits: readonly ExtractionPoint[];
}

interface Ground {
  readonly map: WorldMapDefinition;
  /** The map's front door, which every distance on this ground is measured from. */
  readonly landing: { readonly label: string; readonly position: GridPosition };
  /**
   * Walking steps from the map's front door, as the gates stand for this
   * player. It places stops and never goes into a briefing: the board is dealt
   * before a landing is chosen, so "326 steps from Greystone Vale" was wrong
   * for whoever dropped in at FARMHOUSE (the midgame bug hunt of 11 Nov 2026).
   * Oak's wireless says the walk from where the player stands instead.
   */
  readonly steps: readonly Int32Array[];
  readonly longestWalk: number;
  /** Tiles a stop may stand on that the player can walk to today. */
  readonly open: readonly GridPosition[];
  /**
   * Every way out that needs nothing carried to open it. A job that banks at
   * any exit can use any of these; one that names its exit names one that
   * `jobMayNameExit` allows.
   */
  readonly exits: readonly ExtractionPoint[];
  readonly districts: readonly SealedDistrict[];
  /**
   * Set on a save's first jobs' ground (`nearGround`) when it has any road a
   * fresh team can walk: a named exit is then one the compass's road from the
   * stop reaches without that grass.
   */
  readonly roads?: NearRoads;
}

/** The ground a save's first jobs keep off, and the ways of walking a road there are. */
interface NearRoads {
  /**
   * 1 on each tile of grass above `NEAR_JOB_TOP_WILD_LEVEL` (`wildAbove`), and
   * on each tile a guard above it reaches (`nearJobGuardReaches`).
   */
  readonly hot: Uint8Array;
  readonly hotTiles: readonly GridPosition[];
  /**
   * The compass's walk, which keeps to paths where it can (`compassRoute.ts`),
   * and the fewest steps, which is the walk a player who looks at the map
   * rather than the needle takes: the first-hour playtest's driver walked the
   * straight line from THE CROSSING to TAILRACE PATH through Pine Hollow's
   * woods, where the compass went round them.
   */
  readonly walks: readonly [compass: StepCosts, fewestSteps: StepCosts];
}

const grounds = new Map<string, Ground | undefined>();

/** The ground is the map's and the gates', never the seed's, so it is measured once per gate state. */
function surveyGround(
  mapId: WorldMapId,
  defeatedBosses: readonly string[],
  opened: readonly string[],
): Ground | undefined {
  const key = `${mapId}|${gateStateKey(gatesForMap(mapId), opened)}`;
  if (!grounds.has(key)) {
    grounds.set(key, measureGround(mapId, defeatedBosses, opened));
  }
  return grounds.get(key);
}

/**
 * `opened` is every door this save has opened and `defeatedBosses` only the
 * fights it has won. The first decides the ground - which tiles a stake may be
 * set on, and how far each is from the landing - and the second decides who is
 * still standing on the map and which keeper the board may point one gate at.
 */
function measureGround(
  mapId: WorldMapId,
  defeatedBosses: readonly string[],
  opened: readonly string[],
): Ground | undefined {
  const frontDoor = frontDoorFor(mapId);
  if (!frontDoor) {
    return undefined;
  }
  const map = walkedEmptyHanded(getWorldMap(mapId, opened));
  // Walked round every guard's square (`world/guards.ts`), so ground only a
  // guard leads to - the back of the Sailors' Rest - is never where a job is.
  const guarded = new Set(
    guardedTiles(map.entities, (tile) => map.collision[tile.y]?.[tile.x] !== false).map(tileKey),
  );
  const steps = stepDistances(map.collision, frontDoor.position, guarded, map.links);
  const taken = takenTiles(map, defeatedBosses);
  const free = (tile: GridPosition): boolean => !taken.has(tileKey(tile));
  const reached = (grid: readonly Int32Array[], tile: GridPosition): boolean => (grid[tile.y]?.[tile.x] ?? -1) >= 0;
  // A barred exit opens only to a raid that brought its Pickaxe or its key, so
  // a contract may never send a player to one.
  const mapExits = extractionPointsOn(mapId).filter((exit) => !isBarredExit(exit));

  // A district is what one more boss would add to the walk from the front door.
  // Asked boss by boss, so a door behind another door is not offered before the
  // one in front of it: the board only ever points one gate ahead.
  //
  // "Adds ground" is not enough to say that on its own. One fight may open two
  // doors, and the second can let onto ground the player already walks - the
  // Floodplain's sluice keeper stands behind the toll bridge, but the causeway
  // he also holds runs back to the Landing. Beaten alone he would add the keep
  // to the walk, and the board would point a fresh save at a door whose keeper
  // it cannot reach. So the keeper has to be someone you can walk up to today -
  // and who is there today: Koga's hall is open from the first raid, but he
  // stands in it only for a holder of Misty's badge (`challengedAfter`).
  const gates = gatesForMap(mapId);
  const trainers = createRunTrainerEncounters();
  const canBeChallengedToday = (bossId: string): boolean => {
    const boss = trainers.find((trainer) => trainer.bossId === bossId);
    return (
      boss !== undefined &&
      (boss.challengedAfter === undefined || defeatedBosses.includes(boss.challengedAfter)) &&
      [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) =>
        reached(steps, { x: boss.position.x + dx, y: boss.position.y + dy }),
      )
    );
  };
  const districts = gateBossIds(gates)
    .filter((bossId) => !defeatedBosses.includes(bossId) && canBeChallengedToday(bossId))
    .flatMap((bossId): SealedDistrict[] => {
      // The ground's own walls with this keeper's doors open, never the map
      // built again: the same walls (`wallsWithKeeperBeaten`), and the build
      // cost a phone seconds and the build of the vale everybody else was using.
      const sealedOff = walkedEmptyHanded({ ...map, collision: wallsWithKeeperBeaten(map.collision, gates, bossId) });
      const beyond = stepDistances(sealedOff.collision, frontDoor.position, undefined, sealedOff.links);
      const newlyWalkable = (tile: GridPosition): boolean => reached(beyond, tile) && !reached(steps, tile);
      const gate = gates.find(
        (candidate) => candidate.bossId === bossId && !isGateOpen(candidate, opened),
      );
      const boss = trainers.find((trainer) => trainer.bossId === bossId);
      const tiles = tilesWhere(map, (tile) => newlyWalkable(tile) && free(tile));
      return gate && boss && tiles.length > 0
        ? [
            {
              gate,
              bossName: boss.trainer.name,
              map: sealedOff,
              steps: beyond,
              tiles,
              exits: mapExits.filter((exit) => newlyWalkable(exit.position)),
            },
          ]
        : [];
    });

  const open = tilesWhere(map, (tile) => reached(steps, tile) && free(tile));
  // A loop rather than every open tile spread into one call: Safari takes no
  // more than 65,536 arguments, and the vale has 37,313 walkable tiles and grows.
  let longestWalk = 0;
  for (const tile of open) {
    longestWalk = Math.max(longestWalk, steps[tile.y][tile.x]);
  }
  return {
    map,
    landing: { label: frontDoor.label, position: frontDoor.position },
    steps,
    longestWalk,
    open,
    exits: mapExits.filter((exit) => reached(steps, exit.position)),
    districts,
  };
}

/**
 * Whether a job may name this exit as the one that banks it: one that opens
 * for anybody by its own rule, no later than the wait every outer exit has.
 *
 * A barred exit opens only to a raid that brought its Pickaxe or its key. One
 * a landmark opens waits on a stop the job never asked for, and its pickup line
 * said only "Only LINESMEN'S TRACK will take it" with the RELAY MAST unworked.
 * One that opens late can be past the end of a raid that healing debt has cut
 * short: SMUGGLERS' BOAT opens at 2:30, and a clock can be cut to 2:30 (the
 * midgame bug hunt of 11 Nov 2026).
 */
function jobMayNameExit(exit: ExtractionPoint): boolean {
  const requirement = exit.requirement;
  if (requirement === undefined) {
    return exit.unlockAtMs <= EXTRACTION_UNLOCK_DELAY_MS;
  }
  return (
    requirement.kind === 'always' ||
    (requirement.kind === 'elapsed' && requirement.unlockAtMs <= EXTRACTION_UNLOCK_DELAY_MS)
  );
}

/**
 * The ground a save's first jobs are set on: outdoors, a short walk off, and on
 * a compass road that keeps to grass a fresh team can walk
 * (`NEAR_JOB_TOP_WILD_LEVEL`). All of it, on a map too small to have any.
 * Kept beside the ground it was cut from, like `farTiles`, because it is the same for every board dealt on it.
 */
const nearGrounds = new WeakMap<Ground, Ground>();

function nearGround(ground: Ground): Ground {
  const known = nearGrounds.get(ground);
  if (known) {
    return known;
  }
  const near = ground.open.filter((tile) => {
    const walkTo = ground.steps[tile.y][tile.x];
    return walkTo >= NEAR_JOB_LEAST_WALK && walkTo <= NEAR_JOB_MOST_WALK && insidePlace(ground.map, tile) === undefined;
  });
  const roads = nearRoads(ground.map);
  const onCoolRoad = coolRoadsFrom(ground.map, roads, ground.landing.position, NEAR_JOB_MOST_WALK);
  const cool = near.filter(onCoolRoad);
  // Where no stop has a cool road the job is set as near as before: a map of
  // nothing but deep grass still deals its first jobs.
  const result: Ground =
    cool.length > 0
      ? { ...ground, open: cool, longestWalk: NEAR_JOB_MOST_WALK, roads }
      : near.length > 0
        ? { ...ground, open: near, longestWalk: NEAR_JOB_MOST_WALK }
        : ground;
  nearGrounds.set(ground, result);
  return result;
}

/**
 * The grass is the map's and never the gates', so it is read once per map:
 * every gate state's ground shares its grid (`getWorldMap`). A guard's reach
 * is read off the ground's own walls, so the whole of it is kept per ground map.
 */
const grassByMap = new WeakMap<WorldMapDefinition['tallGrass'], { readonly hot: Uint8Array; readonly compass: StepCosts }>();
const roadsByMap = new WeakMap<WorldMapDefinition, NearRoads>();

function nearRoads(map: WorldMapDefinition): NearRoads {
  const known = roadsByMap.get(map);
  if (known) {
    return known;
  }
  const width = map.collision[0]?.length ?? 0;
  let grass = grassByMap.get(map.tallGrass);
  if (!grass) {
    grass = { hot: wildAbove(map, NEAR_JOB_TOP_WILD_LEVEL), compass: compassStepCosts(map.tallGrass, width) };
    grassByMap.set(map.tallGrass, grass);
  }
  const hot = grass.hot.slice();
  for (const tile of nearJobGuardReaches(map)) {
    hot[tile.y * width + tile.x] = 1;
  }
  const hotTiles: GridPosition[] = [];
  hot.forEach((isHot, index) => {
    if (isHot === 1) {
      hotTiles.push({ x: index % width, y: Math.floor(index / width) });
    }
  });
  const fewestSteps: StepCosts = { width, costs: new Uint8Array(hot.length).fill(1) };
  const roads: NearRoads = { hot, hotTiles, walks: [grass.compass, fewestSteps] };
  roadsByMap.set(map, roads);
  return roads;
}

/**
 * Every tile a guard above `NEAR_JOB_TOP_WILD_LEVEL` reaches (`world/guards.ts`):
 * a step onto one is that guard's fight, as sure as a step through deep grass
 * is a wild one. A first job's road kept off level 6-8 grass and still walked
 * every new save's SEALED DISPATCH between the store wall and the Apple Cart
 * at ORCHARD TERRACES, into a level 9 Doduo's reach: it wiped the team three
 * times out of three in the first-hour playtest of 3 Dec 2026.
 */
export function nearJobGuardReaches(map: Pick<WorldMapDefinition, 'entities' | 'collision'>): GridPosition[] {
  const isBlocked = (tile: GridPosition): boolean => map.collision[tile.y]?.[tile.x] ?? true;
  return guardedTiles(
    map.entities.filter((entity) => outlevelsAFreshTeam(entity.wildLevel)),
    isBlocked,
  ).filter((tile) => !isBlocked(tile));
}

/**
 * Whether a guard at `level` is one a fresh team cannot be walked into: above
 * `NEAR_JOB_TOP_WILD_LEVEL`, or of no level said. A near job's road keeps out
 * of its reach (`nearJobGuardReaches`) and the compass's walk is priced round
 * it (`WorldScene.routeCosts`, `world/missionWalk.ts`). A gentle guard at or
 * below it - HIVE ROW's WEEDLE Lv 4, MEOWTH'S HOARD's MEOWTH Lv 3 - is left on
 * the road: it is there to teach the rule before a stone is at stake
 * (`guardsPlaced.test.ts`), and every starter's team beats it.
 */
export function outlevelsAFreshTeam(level: number | undefined): boolean {
  return (level ?? Infinity) > NEAR_JOB_TOP_WILD_LEVEL;
}

/**
 * How far every tile is from that grass, by each walk, on the ground as its
 * gates stand: kept with the ground, for `spreadTiles`'s quick answer.
 */
const hotDistances = new WeakMap<Ground, readonly (readonly Int32Array[])[]>();

function distancesToHotGrass(ground: Ground, roads: NearRoads): readonly (readonly Int32Array[])[] {
  let known = hotDistances.get(ground);
  if (!known) {
    known = roads.walks.map((costs) =>
      routeDistancesFrom(ground.map.collision, roads.hotTiles.map((tile) => ({ tile, cost: 0 })), costs, ground.map.links),
    );
    hotDistances.set(ground, known);
  }
  return known;
}

/**
 * Which tiles every cheapest road from `from` - by the compass's walk and by
 * the fewest steps (`NearRoads.walks`) - reaches without stepping on grass
 * above `NEAR_JOB_TOP_WILD_LEVEL` or into a guard's reach above it (`NearRoads.hot`). Of several roads as cheap a walker may take
 * any (`aheadOnWalk`), so a road counts only when the cheapest one by that
 * grass costs more. A walk's price is charged on the tiles it steps onto, so
 * the walk out from `from` and the walk in to it price the same ground, and
 * the answer holds either way.
 */
function coolRoadsFrom(
  map: WorldMapDefinition,
  roads: NearRoads,
  from: GridPosition,
  /** The longest road asked about, in steps: nothing further is searched, and nothing further is cool. */
  mostSteps: number,
): (tile: GridPosition) => boolean {
  const width = map.collision[0]?.length ?? 0;
  const fields = roads.walks.map((costs, index) => {
    // A step costs at most GRASS_STEP_COST on the compass's walk, and one on the fewest steps.
    const mostCost = index === 0 ? mostSteps * GRASS_STEP_COST : mostSteps;
    const walk = routeDistances(map.collision, from, costs, map.links, mostCost);
    // The cheapest walk in to `from` that steps onto that grass somewhere: from
    // each tile of it on, at what the rest of the walk costs from there.
    const byHotGrass = routeDistancesFrom(
      map.collision,
      roads.hotTiles.map((tile) => ({ tile, cost: walk[tile.y][tile.x] })),
      costs,
      map.links,
      mostCost,
    );
    return { walk, byHotGrass };
  });
  // Read into one mask, so a road kept for later is a byte a tile rather than four fields.
  const cool = new Uint8Array(roads.hot.length);
  for (let y = 0; y < map.collision.length; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (roads.hot[index] === 1) {
        continue;
      }
      let fits = 1;
      for (const { walk, byHotGrass } of fields) {
        const cheapest = walk[y][x];
        const throughHot = byHotGrass[y][x];
        if (cheapest < 0 || (throughHot >= 0 && throughHot <= cheapest)) {
          fits = 0;
          break;
        }
      }
      cool[index] = fits;
    }
  }
  return (tile) => tile.x >= 0 && tile.x < width && cool[tile.y * width + tile.x] === 1;
}

/** Each exit's cool roads, kept with the ground, because a board asks them of every stop it tries. */
const exitRoads = new WeakMap<Ground, Map<string, (tile: GridPosition) => boolean>>();

function coolRoadsFromExit(ground: Ground, roads: NearRoads, exit: ExtractionPoint): (tile: GridPosition) => boolean {
  let known = exitRoads.get(ground);
  if (!known) {
    known = new Map();
    exitRoads.set(ground, known);
  }
  let cool = known.get(exit.label);
  if (!cool) {
    // No job is walked further than a dispatch may ask.
    cool = coolRoadsFrom(ground.map, roads, exit.position, DISPATCH_MOST_WALK);
    known.set(exit.label, cool);
  }
  return cool;
}

/**
 * Whether every cheapest road between `from` and `tile`, by each walk, is
 * surely clear of that grass, read off how far each end is from it: a road by
 * the grass costs at least the walk from one end to it and from it to the
 * other, less what stepping on it costs over stepping on the far end
 * (`GRASS_STEP_COST - 1` on the compass's walk, nothing on the fewest steps).
 * A road cheaper than that cannot be one. False says only that a full search
 * must answer.
 */
function farFromHotGrass(
  toHot: readonly (readonly Int32Array[])[],
  /** The cheapest road between them by each walk, in `NearRoads.walks`' order; -1 where there is none. */
  roads: readonly number[],
  from: GridPosition,
  tile: GridPosition,
): boolean {
  return roads.every((road, index) => {
    const fromEnd = toHot[index][from.y]?.[from.x] ?? -1;
    const tileEnd = toHot[index][tile.y]?.[tile.x] ?? -1;
    if (road < 0) {
      return false;
    }
    if (fromEnd < 0 || tileEnd < 0) {
      // No such grass can be reached from one end, so no road between them goes by it.
      return true;
    }
    const slack = index === 0 ? GRASS_STEP_COST - 1 : 0;
    return road < fromEnd + tileEnd - slack;
  });
}

/** Each exit's compass walk, kept with the ground, for the quick answer out of every stop a board tries. */
const exitCompassWalks = new WeakMap<Ground, Map<string, readonly Int32Array[]>>();

function exitCompassWalk(ground: Ground, roads: NearRoads, exit: ExtractionPoint): readonly Int32Array[] {
  let known = exitCompassWalks.get(ground);
  if (!known) {
    known = new Map();
    exitCompassWalks.set(ground, known);
  }
  let walk = known.get(exit.label);
  if (!walk) {
    walk = routeDistances(ground.map.collision, exit.position, roads.walks[0], ground.map.links, DISPATCH_MOST_WALK * GRASS_STEP_COST);
    known.set(exit.label, walk);
  }
  return walk;
}

/**
 * The map as a raid that brought nothing walks it: a Strength boulder and a
 * rock barrier stand where they are, as `checkMapFile` asks the way out. A
 * contract is dealt to whoever is on the board, so it may never set a stop
 * behind Greystone Vale's Card Key shutter or the Falls Cave's boulders - a
 * fresh save was sent to a survey stake in the Bunker it had no way into.
 */
function walkedEmptyHanded(map: WorldMapDefinition): WorldMapDefinition {
  const fixed = map.entities.filter((entity) => entity.boulder || entity.barrier);
  if (fixed.length === 0) {
    return map;
  }
  const collision = map.collision.map((row) => [...row]);
  for (const { position } of fixed) {
    if (collision[position.y]?.[position.x] !== undefined) {
      collision[position.y][position.x] = true;
    }
  }
  return { ...map, collision };
}

/**
 * Tiles a stop may never stand on, because something else already does: a way
 * in, a way out, a landmark, a person, a door, or ground a trainer is watching
 * or a guard reaches (`world/guards.ts`) - a stop there would be a fight the
 * board never priced.
 */
function takenTiles(map: WorldMapDefinition, defeatedBosses: readonly string[]): ReadonlySet<string> {
  const isBlocked = (tile: GridPosition): boolean => map.collision[tile.y]?.[tile.x] ?? true;
  const fixedTrainers = withoutDefeatedBosses(trainersOn(map.id), defeatedBosses).filter(
    (trainer) => trainer.fixedPosition,
  );
  return new Set(
    [
      ...map.warps.map((warp) => warp.source),
      ...map.entities.map((entity) => entity.position),
      ...map.pois.map((poi) => poi.position),
      ...map.gates.flatMap((gate) => gate.tiles),
      ...extractionPointsOn(map.id).map((point) => point.position),
      ...insertionsOn(map.id).map((insertion) => insertion.position),
      ...fixedTrainers.flatMap((trainer) => [trainer.position, ...trainerSightTiles(trainer, isBlocked)]),
      ...guardedTiles(map.entities, isBlocked),
    ].map(tileKey),
  );
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

/**
 * The jobs a save is dealt first are near (the character tests: raid two's job
 * was 237 steps away in a cave, took every Poké Ball the save had and went on the
 * chip whether anybody wanted it or not). Until this many standing contracts are
 * banked its stops are on open ground a short walk from the landing, in the same
 * stretch of the map the raid's stake is; after that they are as far as they like.
 */
/**
 * The longest walk a dispatch may ask, from the map's front door to the case
 * and out by its one exit: a quarter of the raid clock walked straight, so the
 * rim's allowance for fights, turns and finds (two and a half times the walk,
 * `HubScene`'s `JOB_WALK_ALLOWANCE`) still leaves a third of the clock over.
 * Uncapped, a returning save was dealt a case 442 steps from the only exit that
 * took it - 'allow 4:45' of 5:00 - and the clock ran out on it into the 0:00
 * hunter (first-hour playtest, 26 Nov 2026).
 */
export const DISPATCH_MOST_WALK = Math.floor(RAID_DURATION_MS / 4 / STEP_DURATION_MS);

export const NEAR_JOBS = 2;
export const NEAR_JOB_LEAST_WALK = 40;
export const NEAR_JOB_MOST_WALK = 130;
/**
 * The highest wild level a first job's road may cross: a fresh starter's 5 and
 * one. A first job's stop was near, but the one exit that banked it was not:
 * every new save's second raid carried the SEALED DISPATCH case from THE
 * CROSSING to TAILRACE PATH through Pine Hollow's level 6-8 woods, and both
 * runs of the first-hour playtest of 2 Dec 2026 lost there - one wiped, its pack
 * gone, the other's partner knocked out 35 steps from the case. So while a save
 * is on its near jobs, the compass's road to each stop and on to the exit that
 * banks it keeps to grass no higher than this (`nearGround`, `coolRoadsFrom`),
 * and out of the reach of any guard above it (`nearJobGuardReaches`).
 */
export const NEAR_JOB_TOP_WILD_LEVEL = 6;

/**
 * Whether Oak's first jobs are done: the authored chain banked and the near
 * jobs after it. It is the finish line's "Contract chain banked"
 * (`dev/runProgress.ts`).
 */
export function isFirstJobsBanked(progress: Pick<StandingBoardProgress, 'completedContracts' | 'standingContractsBanked'>): boolean {
  return isChainFinished(progress.completedContracts) && progress.standingContractsBanked >= NEAR_JOBS;
}

/**
 * The very first asks for nothing out of the pack: it is the one a save learns
 * what a job is from. A survey, once a survey stake has been explained; a
 * dispatch before then, which says what to do in its own words.
 */
const FIRST_JOB_TEMPLATES: readonly StandingTemplate[] = ['survey', 'dispatch'];

/** A stop is "far" when it is at least this share of the map's longest walk from the landing. */
const FAR_SHARE = 0.45;
/** Survey stakes start this share of the longest walk apart, relaxed only if the map cannot hold it. */
const SPREAD_SHARE = 0.3;
const SURVEY_STAKES = 3;
/** The same, as the job's name says it: THREE POSTS. */
const POSTS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'][SURVEY_STAKES];
/** The share of boards on which a map with a shut gate offers what is behind it. */
const SEALED_SHARE = 0.5;
/** Every template that is played on ground the player can already walk. */
const OPEN_GROUND_TEMPLATES: readonly StandingTemplate[] = ['survey', 'dispatch', 'resupply'];

/** What a delivery asks for, and the grade up it is paid back in. */
const DELIVERIES: readonly { readonly asks: ContractStack; readonly paysIn: SupplyItemId }[] = [
  { asks: { itemId: 'potion', quantity: 2 }, paysIn: 'super-potion' },
  // Fewer than a raid packs by default, so it never takes the last ball.
  { asks: { itemId: 'poke-ball', quantity: 2 }, paysIn: 'great-ball' },
];

/**
 * How many of each supply is one share of pay. Every item is priced, so a new
 * one cannot be paid out at a quantity nobody chose.
 */
const MATERIAL_SHARE: Readonly<Record<SupplyItemId, number>> = {
  potion: 2,
  'poke-ball': 2,
  antidote: 2,
  'super-potion': 1,
  'great-ball': 1,
  'radio-valve': 1,
  'cable-coil': 1,
  'parts-crate': 1,
  'lamp-oil': 1,
  'mooring-rope': 1,
  // Never actually paid out - a stone is found, not awarded, and
  // `workshopMaterialKinds()` is what the board draws from - but priced here
  // because this record is exhaustive on purpose, so that adding an item makes
  // the compiler ask what it is worth instead of a default answering for it.
  'thunder-stone': 1,
  'fire-stone': 1,
  'water-stone': 1,
  'leaf-stone': 1,
  'moon-stone': 1,
  'linen-roll': 1,
  // Zero on purpose, every one, and they must stay zero. A machine is found in
  // the field or bartered off Bill, and a board that paid one out every
  // few raids would turn the one permanent thing a raid can bring home into a
  // subscription. The board cannot reach them anyway - it draws only from
  // `workshopMaterialKinds()` - so these exist to make the compiler ask.
  'tm09-bullet-seed': 0,
  'tm11-sunny-day': 0,
  'tm13-ice-beam': 0,
  'tm18-rain-dance': 0,
  'tm23-iron-tail': 0,
  'tm28-dig': 0,
  'tm39-rock-tomb': 0,
  'tm40-aerial-ace': 0,
  'hm01-cut': 0,
  'hm03-surf': 0,
  'hm04-strength': 0,
  // A tool Bill barters, never a reward: zero for the reason the machines are.
  pickaxe: 0,
  'old-rod': 0,
  'good-rod': 0,
  // The rarest thing a raid can carry, and never pay: a find, or Bill's
  // dearest deal (`../world/bicycle.ts`).
  bicycle: 0,
  // A prize window's, bought with tickets and never handed out by a board.
  'poke-flute': 0,
  // Bill's, for lamp oil: the board pays in what it pays, never in the barter.
  repel: 0,
  // A Lockpick is a tool Bill barters and the maps lay, and a key is found on
  // the map it opens and nowhere else: neither is ever pay.
  lockpick: 0,
  'weir-key': 0,
  'paddock-key': 0,
  'forester-key': 0,
  'garden-key': 0,
  'market-key': 0,
  'card-key': 0,
  'hm06-rock-smash': 0,
  // Berries grow only on the trees a map maker plants, and the board never pays
  // one: a berry is picked, not awarded. Priced like the medicine it is.
  'oran-berry': 2,
  'sitrus-berry': 1,
  'pecha-berry': 2,
  'cheri-berry': 2,
  'rawst-berry': 2,
  'chesto-berry': 2,
  'aspear-berry': 2,
  // Zero on purpose, and it must stay zero. Money is found in a raid and lost
  // with the pack; a board that paid it out would be a faucet that repeats for
  // as long as the player keeps banking, which is the one thing the captain's
  // fourth constraint forbids. The board cannot reach it anyway - it draws only
  // from `workshopMaterialKinds()`, which is Brock prices or
  // `FINISHED_BASE_PAY`, and money is in neither - so this entry exists to make
  // the compiler ask rather than to be read.
  money: 0,
};

/**
 * "on Route 1", "in Pallet Town" - typed by map id, so a new shipped map has to
 * say which it is. A map from a file is a place with a name, so it is "in" it.
 */
function mapPhrase(mapId: WorldMapId): string {
  return isBuiltInMapId(mapId) ? MAP_PHRASE[mapId] : `in ${worldMapName(mapId)}`;
}

const MAP_PHRASE: Readonly<Record<BuiltInMapId, string>> = {
  'floodplain-relay': `at the ${WORLD_MAP_NAMES['floodplain-relay']}`,
  'pallet-town': `in ${WORLD_MAP_NAMES['pallet-town']}`,
  'route-1': `on ${WORLD_MAP_NAMES['route-1']}`,
  'viridian-forest': `in ${WORLD_MAP_NAMES['viridian-forest']}`,
  'viridian-city': `in ${WORLD_MAP_NAMES['viridian-city']}`,
  'greystone-vale': `in ${WORLD_MAP_NAMES['greystone-vale']}`,
};

function draftContract(
  rng: SeededRng,
  mapId: WorldMapId,
  round: number,
  pressure: number,
  templates: readonly StandingTemplate[],
  progress: StandingBoardProgress,
  anotherMapOnTheBoard: boolean,
  /** The second job offered beside the board's: never the board's kind, and an id of its own. */
  second?: { readonly besides: StandingTemplate | undefined },
): RaidContract | undefined {
  const wholeGround = surveyGround(mapId, progress.defeatedBosses, openedDoors(progress));
  if (!wholeGround) {
    return undefined;
  }
  const ground = round < NEAR_JOBS ? nearGround(wholeGround) : wholeGround;
  // The first template the ground can hold is taken, so a map too small for one
  // still gets a contract. A map with a door still shut leads with what is
  // behind it on a share of boards rather than all of them: the tease must not
  // be the only contract that map ever offers a player who cannot beat the boss.
  // A board stands until one of its contracts is banked, so a door is never
  // dealt on a board with nothing else on it: that player's contracts would
  // stop dead until they could win the fight.
  const leadsWithTheDoor = ground.districts.length > 0 && rng.chance(SEALED_SHARE) && anotherMapOnTheBoard;
  const preferred: readonly StandingTemplate[] = dealable(second
    ? templates.filter((template) => template !== second.besides)
    : leadsWithTheDoor
      ? ['sealed', ...templates]
      : round === 0
        ? [...FIRST_JOB_TEMPLATES, ...templates]
        : templates, progress);
  for (const template of preferred) {
    const draft = DRAFTERS[template](rng, ground);
    if (!draft) {
      continue;
    }
    const id = `${STANDING_ID_PREFIX}-${round}-${mapId}${second ? SECOND_JOB_SUFFIX : ''}`;
    return {
      id,
      mapId,
      standingTemplate: draft.template,
      name: draft.name,
      description: draft.description,
      markers: draft.markers.map((marker, index) => ({ ...marker, id: `${id}-${index + 1}` })),
      ...(draft.requiredExitLabel ? { requiredExitLabel: draft.requiredExitLabel } : {}),
      ...(pressure > 0 ? { hunterPressure: pressure } : {}),
      ...(draft.sealedBehind ? { sealedBehind: draft.sealedBehind } : {}),
      reward: draftReward(rng, ground.map, pressure, draft, progress.workshopUpgrades),
      briefing: draft.briefing,
      deploymentBriefing: draft.deploymentBriefing,
      ...(draft.deploymentBriefingShort ? { deploymentBriefingShort: draft.deploymentBriefingShort } : {}),
    };
  }
  return undefined;
}

interface Draft {
  readonly template: StandingTemplate;
  readonly name: string;
  readonly description: string;
  readonly markers: readonly Omit<ContractMarker, 'id'>[];
  readonly requiredExitLabel?: string;
  readonly sealedBehind?: RaidContract['sealedBehind'];
  /** The supply this contract is paid back in, when the template decides it. */
  readonly paysIn?: SupplyItemId;
  readonly briefing: readonly string[];
  readonly deploymentBriefing: string;
  readonly deploymentBriefingShort?: string;
}

const DRAFTERS: Readonly<Record<StandingTemplate, (rng: SeededRng, ground: Ground) => Draft | undefined>> = {
  /** Three stakes, far from the landing and far from each other: the raid is a circuit. */
  survey(rng, ground) {
    const stakes = spreadTiles(rng, ground, farTiles(ground), SURVEY_STAKES, { out: 'nearest' });
    if (stakes.length < SURVEY_STAKES) {
      return undefined;
    }
    const where = mapPhrase(ground.map.id);
    return {
      template: 'survey',
      // Named for what the player does (the captain's pick of 3 Dec 2026): it
      // was 'Line survey', of 'survey stakes', which were the board's "ley
      // lines" to him (25 Nov 2026). A stake is one of Oak's signposts, and is
      // drawn as one: painted, so it is never taken for a map's own sign.
      name: `${POSTS} posts`,
      description: `Find my ${POSTS.toLowerCase()} signposts ${where} and touch each one`,
      markers: stakes.map((position, index) => ({
        position,
        label: `SIGNPOST ${index + 1}\n${compass(ground.map, position).toUpperCase()}`,
        cue: `POST ${index + 1}`,
        icon: 'oak-post',
        collectedMessage: `Signpost ${index + 1} found.`,
      })),
      briefing: [
        `${POSTS} signposts, in any order: ${regions(ground.map, stakes)}.`,
        "They're spread out, so it's the long way round.",
        'Any way home counts, once you have touched them all.',
      ],
      // Said where the player lands, so it says the compass rather than a part of
      // the map: "in the west of the map" beside a needle pointing SOUTH was a
      // newcomer told two ways at once (fresh-player playtest, 2 Dec 2026).
      deploymentBriefing: `OAK: Find my ${POSTS.toLowerCase()} signposts and touch each one${roomsOf(ground.map, stakes)}. The compass points to the nearest.`,
    };
  },

  /** One case, and one exit that will take it - never the exit nearest the case. */
  dispatch(rng, ground) {
    const [position] = spreadTiles(rng, ground, farTiles(ground), 1);
    if (!position || ground.exits.length < 2) {
      return undefined;
    }
    const fromCase = stepDistances(ground.map.collision, position, undefined, ground.map.links);
    const byWalk = [...ground.exits].sort(
      (a, b) => fromCase[a.position.y][a.position.x] - fromCase[b.position.y][b.position.x],
    );
    const [nearest, ...others] = byWalk;
    const toCase = ground.steps[position.y][position.x];
    // On a first job the road out to it keeps to grass a fresh team can walk:
    // the quick answer first, and a full search from the case only if it is not one.
    const roads = ground.roads;
    let caseRoads: ((tile: GridPosition) => boolean) | undefined;
    let caseCompass: readonly Int32Array[] | undefined;
    const onCoolRoad = (exit: ExtractionPoint): boolean => {
      if (!roads) {
        return true;
      }
      caseCompass ??= routeDistances(ground.map.collision, position, roads.walks[0], ground.map.links, DISPATCH_MOST_WALK * GRASS_STEP_COST);
      const at = exit.position;
      if (farFromHotGrass(distancesToHotGrass(ground, roads), [caseCompass[at.y][at.x], fromCase[at.y][at.x]], position, at)) {
        return true;
      }
      caseRoads ??= coolRoadsFrom(ground.map, roads, position, DISPATCH_MOST_WALK);
      return caseRoads(exit.position);
    };
    const nameable = others.filter(
      (exit) => {
        const out = fromCase[exit.position.y][exit.position.x];
        return jobMayNameExit(exit) && out >= 0 && toCase + out <= DISPATCH_MOST_WALK && onCoolRoad(exit);
      },
    );
    if (nameable.length === 0) {
      return undefined;
    }
    const exit = rng.pick(nameable);
    const exitWalk = fromCase[exit.position.y][exit.position.x];
    const nearestWalk = fromCase[nearest.position.y][nearest.position.x];
    const where = mapPhrase(ground.map.id);
    return {
      template: 'dispatch',
      // It was 'Sealed dispatch', of a 'dispatch case' that "only PICKERS' PATH
      // takes home". The way home is said as its ride, which can be seen.
      name: 'The case',
      description: `Find the blue case ${where} and carry it home`,
      requiredExitLabel: exit.label,
      markers: [
        {
          position,
          label: `THE CASE\n${compass(ground.map, position).toUpperCase()}`,
          cue: 'THE CASE',
          icon: 'field-kit',
          collectedMessage: `You've got the case! ${onlyOneRide(ground.map, exit)}`,
        },
      ],
      briefing: [
        `The case is in ${regions(ground.map, [position])}.`,
        `${onlyOneRide(ground.map, exit)} That is ${exitWalk} steps from the case. The nearest way home is ${nearestWalk}.`,
        'The nearest way home will still take you. It will not take the case.',
      ],
      deploymentBriefing: `OAK: The compass points to the case${roomsOf(ground.map, [position])}. ${onlyOneRide(ground.map, exit)}`,
    };
  },

  /** A delivery: decided at the loadout screen, and paid back a grade up. */
  resupply(rng, ground) {
    const [position] = spreadTiles(rng, ground, farTiles(ground), 1, { out: 'nearest' });
    if (!position) {
      return undefined;
    }
    const delivery = rng.pick(DELIVERIES);
    const item = ITEMS[delivery.asks.itemId].displayName;
    const asked = `${delivery.asks.quantity} ${itemNameFor(delivery.asks.itemId, delivery.asks.quantity)}`;
    // Said in the raid as the raid names things: "2 Poké Balls left in the
    // box." came a step after "You found 2 POKé BALLS!", and its caption
    // shouted "NEEDS 2 POKÉ BALLS" with the accent no other box writes (the
    // AI-stank hunt, 7 Dec 2026). The board's description stays in the
    // sentence case its screens name things in.
    const said = fireRedCaps(asked);
    const where = mapPhrase(ground.map.id);
    return {
      template: 'resupply',
      // It was 'Outpost resupply', to an 'outpost cache'. Named for what is
      // carried: a Potion run, a Poké Ball run. The cache is Oak's box.
      name: `${item} run`,
      description: `Leave ${asked} in my box ${where}`,
      paysIn: delivery.paysIn,
      markers: [
        {
          position,
          label: `OAK'S BOX${roomLine(ground.map, position)}\nNEEDS ${said}`,
          cue: "OAK'S BOX",
          icon: 'supply-cache',
          carriedIn: [delivery.asks],
          collectedMessage: `${said} left in the box. Now get home!`,
          shortMessage: `The box is empty. It needs ${said} out of your own pack.`,
        },
      ],
      briefing: [
        `Pack ${asked} at base. They are left in the box and do not come back.`,
        `The box is in ${regions(ground.map, [position])} - and whatever you spend getting there, you cannot spend those.`,
        'Any way home counts, once they are in the box.',
      ],
      deploymentBriefing: `OAK: Take ${said} to my box${roomsOf(ground.map, [position])}. The compass points to it.`,
      deploymentBriefingShort: `OAK: Take ${said} to my box${roomsOf(ground.map, [position])}.`,
    };
  },

  /**
   * A stop behind a door the player has not opened. The boss is the contract:
   * nothing else on the board can be finished only by winning a fight, and
   * nothing else shows the player a part of the map they have never stood in.
   * Where the district has its own way out, that is the exit that banks it.
   */
  sealed(rng, ground) {
    const district = rng.pick(ground.districts);
    const nameable = district.exits.filter(jobMayNameExit);
    const exit = nameable.length > 0 ? rng.pick(nameable) : undefined;
    const deepest = deepestFirst(district);
    // The far half of the district, so the stop is never the tile behind the door.
    const deep = deepest.slice(0, Math.max(1, Math.ceil(deepest.length / 2)));
    const stops = exit ? [rng.pick(deep)] : rng.shuffle(deep).slice(0, 2);
    if (!exit && stops.length < 2) {
      return undefined;
    }
    const where = mapPhrase(ground.map.id);
    const gate = district.gate.label;
    // A stop indoors is named by its room here too: past the door is not where
    // it is, only what is in the way.
    const rooms = [...new Set(stops.map((stop) => insidePlace(ground.map, stop)).filter((room) => room !== undefined))];
    const inRooms = rooms.length > 0 ? `, in ${rooms.join(' and ')}` : '';
    return {
      template: 'sealed',
      // It was 'Past the Weir Gate', of a 'sealed cache'. The gate is named in
      // what the job asks (`contractBoardRow`) and on the box's own caption.
      name: 'Behind the gate',
      description: `Fetch ${stops.length > 1 ? 'my two boxes' : 'my box'} from behind ${gate} ${where}`,
      sealedBehind: { gateLabel: gate, bossName: district.bossName },
      ...(exit ? { requiredExitLabel: exit.label } : {}),
      markers: stops.map((position, index) => ({
        position,
        label: `OAK'S BOX${stops.length > 1 ? ` ${index + 1}` : ''}${roomLine(ground.map, position)}\nBEHIND ${gate}`,
        cue: stops.length > 1 ? `BOX ${index + 1}` : "OAK'S BOX",
        icon: 'supply-cache',
        collectedMessage: exit ? `You've got the box! ${onlyOneRide(ground.map, exit)}` : "You've got the box!",
      })),
      briefing: [
        `The box is behind ${gate}, and ${district.bossName} holds it shut. Nobody walks round: beat them and the gate opens, in this raid and every one after.`,
        exit
          ? `${onlyOneRide(ground.map, exit)} It is on the far side of the gate.`
          : 'Both boxes are behind the gate. Any way home counts, once you have both.',
      ],
      deploymentBriefing: `OAK: My ${stops.length > 1 ? 'boxes are' : 'box is'} behind ${gate}${inRooms}. Beat ${district.bossName} and it opens!`,
    };
  },
};

/**
 * A district's tiles, furthest from the landing first. It is the same list for
 * every board dealt from the same ground, so it is sorted once per district
 * rather than once per board - and it lives exactly as long as the ground does.
 */
const deepestByDistrict = new WeakMap<SealedDistrict, readonly GridPosition[]>();

function deepestFirst(district: SealedDistrict): readonly GridPosition[] {
  const known = deepestByDistrict.get(district);
  if (known) {
    return known;
  }
  const beyond = district.steps;
  const deepest = [...district.tiles].sort((a, b) => beyond[b.y][b.x] - beyond[a.y][a.x]);
  deepestByDistrict.set(district, deepest);
  return deepest;
}

/** The far share of a ground's open tiles, cut once per ground rather than once per board. */
const farByGround = new WeakMap<Ground, readonly GridPosition[]>();

function farTiles(ground: Ground): readonly GridPosition[] {
  const known = farByGround.get(ground);
  if (known) {
    return known;
  }
  // Out of doors: a far tile inside a place is a far floor of a cave, and a
  // stake on GREYSTONE CAVES B5F could not be read and walked out from in one
  // raid (AI playtest, tester 4's release blocker 3).
  const far = ground.open.filter(
    (tile) => ground.steps[tile.y][tile.x] >= ground.longestWalk * FAR_SHARE && insidePlace(ground.map, tile) === undefined,
  );
  const tiles = far.length > 0 ? far : ground.open;
  farByGround.set(ground, tiles);
  return tiles;
}

/**
 * Up to `count` tiles, each at least a share of the map's longest walk from
 * every other in walking steps. The share is relaxed only when the ground
 * cannot hold it, so a cramped map gets closer stakes rather than fewer.
 *
 * On a save's first jobs (`Ground.roads`) a tile is taken only if the roads
 * from it to every tile already taken keep to grass a fresh team can walk,
 * and - for a job any exit banks, `out: 'nearest'` - so does the road from it
 * to the exit nearest it, which is where the compass sends a finished job
 * (`WorldScene.contractTarget`).
 *
 * A walk from a chosen tile is searched only when a later tile is held to it,
 * and once for the whole call: on Greystone Vale one search is a few
 * milliseconds, and searching from every tile as it was chosen - the last
 * one too, whose walk nothing reads, and again on every relaxed round - made
 * drawing a board most of its cost and the board sweeps a minute long.
 */
function spreadTiles(
  rng: SeededRng,
  ground: Ground,
  candidates: readonly GridPosition[],
  count: number,
  { out }: { readonly out?: 'nearest' } = {},
): readonly GridPosition[] {
  const shuffled = rng.shuffle(candidates);
  const walks = new Map<GridPosition, readonly Int32Array[]>();
  const walkFrom = (tile: GridPosition): readonly Int32Array[] => {
    let walk = walks.get(tile);
    if (walk === undefined) {
      walk = stepDistances(ground.map.collision, tile, undefined, ground.map.links);
      walks.set(tile, walk);
    }
    return walk;
  };
  const roads = ground.roads;
  const cools = new Map<GridPosition, (tile: GridPosition) => boolean>();
  const coolFrom = (tile: GridPosition): ((other: GridPosition) => boolean) => {
    let cool = cools.get(tile);
    if (cool === undefined) {
      // Two stops near the landing are at most two near walks apart.
      cool = roads ? coolRoadsFrom(ground.map, roads, tile, 2 * NEAR_JOB_MOST_WALK) : () => true;
      cools.set(tile, cool);
    }
    return cool;
  };
  // The quick answer for a road between two tiles: cheaper than the walk to any
  // of that grass from both ends can be (`farFromHotGrass`), and only a road
  // that is not is searched for in full.
  const compassWalks = new Map<GridPosition, readonly Int32Array[]>();
  const quicklyCool = (from: GridPosition, tile: GridPosition): boolean => {
    if (!roads) {
      return true;
    }
    // Two stops near the landing are at most two near walks apart.
    let compass = compassWalks.get(from);
    if (compass === undefined) {
      compass = routeDistances(ground.map.collision, from, roads.walks[0], ground.map.links, 2 * NEAR_JOB_MOST_WALK * GRASS_STEP_COST);
      compassWalks.set(from, compass);
    }
    const roadsBetween = [compass[tile.y]?.[tile.x] ?? -1, walkFrom(from)[tile.y]?.[tile.x] ?? -1];
    return farFromHotGrass(distancesToHotGrass(ground, roads), roadsBetween, from, tile);
  };
  const leavesCool = new Map<GridPosition, boolean>();
  const roadsFit = (tile: GridPosition, chosen: readonly GridPosition[]): boolean => {
    if (!roads) {
      return true;
    }
    if (!chosen.every((other) => quicklyCool(other, tile) || coolFrom(other)(tile))) {
      return false;
    }
    if (out !== 'nearest') {
      return true;
    }
    let fits = leavesCool.get(tile);
    if (fits === undefined) {
      const steps = walkFrom(tile);
      const stepsTo = (exit: ExtractionPoint): number => steps[exit.position.y]?.[exit.position.x] ?? -1;
      const reached = ground.exits.filter((exit) => stepsTo(exit) >= 0);
      const fewest = Math.min(...reached.map(stepsTo));
      // Every exit as near, because the compass may send the player to any of them.
      const nearest = reached.filter((exit) => stepsTo(exit) === fewest);
      fits =
        nearest.length > 0 &&
        nearest.every((exit) => {
          // Read off the exit's own walk, which every stop tried on this ground shares.
          const compass = exitCompassWalk(ground, roads, exit)[tile.y]?.[tile.x] ?? -1;
          return (
            farFromHotGrass(distancesToHotGrass(ground, roads), [compass, stepsTo(exit)], exit.position, tile) ||
            coolRoadsFromExit(ground, roads, exit)(tile)
          );
        });
      leavesCool.set(tile, fits);
    }
    return fits;
  };
  for (let spread = ground.longestWalk * SPREAD_SHARE; ; spread *= 0.75) {
    const chosen: GridPosition[] = [];
    for (const tile of shuffled) {
      if (chosen.length === count) {
        break;
      }
      if (chosen.every((other) => (walkFrom(other)[tile.y]?.[tile.x] ?? -1) >= spread) && roadsFit(tile, chosen)) {
        chosen.push(tile);
      }
    }
    if (chosen.length === count || spread < 1) {
      return chosen;
    }
  }
}

// ---------------------------------------------------------------------------
// Pay
// ---------------------------------------------------------------------------

/**
 * Every species of the three starters' lines. A starter is the one Pokemon a
 * save chooses rather than meets, so the board never hands one out - whoever
 * the save started with, because the board is a function of `raidProgress`
 * alone and a partner can be swapped after a reward is banked.
 */
const STARTER_LINES: ReadonlySet<string> = new Set(
  STARTER_SPECIES.flatMap((starter) => evolutionFamily(starter.id).map((species) => species.id)),
);

/**
 * What a contract pays. The supply is one Brock's unbuilt rungs still
 * cost (a delivery is instead paid back a grade up on what it took), a share
 * larger for every tier of hunter the contract adds. A Pokemon is paid on top
 * wherever the contract cost a fight the player could not decline - a boss, or
 * a raised hunter - and never on a safe contract, which would make the board a
 * place to collect a team rather than catch one.
 */
function draftReward(
  rng: SeededRng,
  map: WorldMapDefinition,
  pressure: number,
  draft: Draft,
  builtUpgradeIds: readonly string[],
): ContractReward {
  const kind = draft.paysIn ?? rng.pick(workshopMaterialKinds(builtUpgradeIds));
  // A delivery pays one share more than any other contract: it has to clear
  // what was handed over before it is pay at all.
  const items: ContractStack[] = [
    { itemId: kind, quantity: MATERIAL_SHARE[kind] + pressure + (draft.paysIn ? 1 : 0) },
  ];
  const paysAPokemon = pressure > 0 || draft.template === 'sealed';
  const met = paysAPokemon ? wildlifeMetOn(map, draft.markers[0].position) : [];
  const pokemon: ContractPokemon[] =
    met.length > 0
      ? [rng.pick(met)].map((entry) => ({ speciesId: entry.speciesId, level: entry.minLevel }))
      : [];
  return {
    summary: `${rewardLine({ items, pokemon })}, waiting at base.`,
    items,
    ...(pokemon.length > 0 ? { pokemon } : {}),
  };
}

/**
 * What a contract's Pokemon is drawn from: the wildlife of the place the job
 * goes to, as often as that place's grass rolls each - so a rarity is as rare
 * here as it is there. A stop with nothing of its own, or nothing the board may
 * pay, falls back on the map's table.
 */
function wildlifeMetOn(map: WorldMapDefinition, stop: GridPosition): readonly WildEncounterEntry[] {
  const payable = (entries: readonly WildEncounterEntry[] = []): readonly WildEncounterEntry[] =>
    entries
      .filter((entry) => !STARTER_LINES.has(entry.speciesId))
      .flatMap((entry) => Array<WildEncounterEntry>(entry.weight).fill(entry));
  const here = payable(encounterTableAt(map.id, stop, map.encounters)?.entries);
  return here.length > 0 ? here : payable(map.encounters?.entries);
}

// ---------------------------------------------------------------------------
// Wording
// ---------------------------------------------------------------------------

/** What a reward hands over, as a list: "3× Poke Ball and a Lv 4 Bulbasaur". */
export function rewardLine(reward: Pick<ContractReward, 'items' | 'pokemon'>): string {
  return [
    ...(reward.items.length > 0 ? [formatStacks(reward.items)] : []),
    ...(reward.pokemon ?? []).map(
      ({ speciesId, level }) => `a Lv ${level} ${getSpeciesById(speciesId)?.name ?? speciesId}`,
    ),
  ].join(' and ');
}

/**
 * Where on the map a tile is, in the eight points and "centre" of its
 * outdoors - or the name of the room it is in, because a room is laid out
 * beside the outdoors in the grid it is played on (`mapAreas.ts`), and read as
 * a point of the compass every room would be in "the east".
 */
function compass(map: WorldMapDefinition, tile: GridPosition): string {
  const place = insidePlace(map, tile);
  if (place) {
    return place;
  }
  const outdoors = map.areas?.[0]?.rect ?? map;
  const band = (value: number, size: number, low: string, high: string): string =>
    value < size / 3 ? low : value >= (2 * size) / 3 ? high : '';
  const point = [band(tile.y, outdoors.height, 'north', 'south'), band(tile.x, outdoors.width, 'west', 'east')]
    .filter(Boolean)
    .join('-');
  return point || 'centre';
}

/**
 * Where these tiles are, as parts of the map: "the north-west of the map". A
 * part of the map and never a heading - Oak's wireless says the heading from
 * where the player is standing, and "to the north-west" beside its "to the
 * south-west" read as Oak contradicting himself.
 */
function regions(map: WorldMapDefinition, tiles: readonly GridPosition[]): string {
  const andList = (parts: readonly string[]): string =>
    parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  const outside = [
    ...new Set(tiles.filter((tile) => !insidePlace(map, tile)).map((tile) => `the ${compass(map, tile)}`)),
  ];
  const inside = [...new Set(tiles.map((tile) => insidePlace(map, tile)).filter((place) => place !== undefined))];
  return andList([...(outside.length > 0 ? [`${andList(outside)} of the map`] : []), ...inside]);
}

/**
 * A caption's line naming the room a stop is in, and nothing outdoors: a stop
 * whose label otherwise says what it needs or what it is past still says where
 * it is once it is indoors, because a room has no point of the compass.
 */
function roomLine(map: WorldMapDefinition, tile: GridPosition): string {
  const place = insidePlace(map, tile);
  return place ? `\n${place.toUpperCase()}` : '';
}

/**
 * ", in THE OLD MILL" for stops indoors, and nothing for stops outdoors: a room
 * is where a thing is in a way the compass cannot say, and a part of the map is
 * not (`deploymentBriefing`).
 */
function roomsOf(map: WorldMapDefinition, tiles: readonly GridPosition[]): string {
  const rooms = [...new Set(tiles.map((tile) => insidePlace(map, tile)).filter((room) => room !== undefined))];
  return rooms.length > 0 ? `, in ${rooms.join(' and ')}` : '';
}

/**
 * "Only one bike can carry it home!" The one way home that takes a job, said
 * as the ride standing on it - a thing the player can see - and never as its
 * gate's name (the captain, 3 Dec 2026). The compass turns to it as the thing
 * is lifted, so nothing here says where.
 */
function onlyOneRide(map: WorldMapDefinition, exit: ExtractionPoint): string {
  return `Only one ${RIDE_NOUNS[rideOnMap(map, exit.position).vehicle]} can carry it home!`;
}

/** The name of the room a tile is in, or undefined outdoors. */
function insidePlace(map: WorldMapDefinition, tile: GridPosition): string | undefined {
  const place = map.areas ? placedAreaAt(map.areas, tile) : undefined;
  return place && place.id !== undefined ? place.name : undefined;
}

/**
 * The tiles of a map that `keep` holds, in reading order. Only those are made:
 * the vale is 210,000 tiles, and a list of all of them, made again for every
 * keeper whose district the board measures and thrown away by a filter, was a
 * large part of a save's first deal on a phone (the phone hunt, 9 Dec 2026).
 */
function tilesWhere(map: WorldMapDefinition, keep: (tile: GridPosition) => boolean): GridPosition[] {
  const tiles: GridPosition[] = [];
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      const tile = { x, y };
      if (keep(tile)) {
        tiles.push(tile);
      }
    }
  }
  return tiles;
}

function tileKey(tile: GridPosition): string {
  return `${tile.x},${tile.y}`;
}

function hashText(text: string): number {
  let hash = 0x811c9dc5;
  for (const char of text) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  }
  return hash >>> 0;
}
