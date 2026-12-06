import { beforeEach, describe, expect, it } from 'vitest';
import { guardedTiles } from '../world/guards';
import { isMaterial } from '../items';
import { WORKSHOP_UPGRADES, workshopMaterialKinds } from '../hub/workshop';
import { BALLS_PREPACKED } from '../hub/deploymentFlow';
import { placedAreaAt } from '../world/mapAreas';
import { evolutionFamily } from '../pokemon';
import { STARTER_SPECIES } from '../stash/Stash';
import { generateRunPlan, frontDoorFor, insertionsOn } from '../run/runGeneration';
import { EXTRACTION_UNLOCK_DELAY_MS, extractionPointsOn, isExtractionAvailable } from '../world/extractionPoints';
import { gateBossIds, gatesForMap } from '../world/gates';
import { HUNTER_TIERS } from '../world/hunter';
import { stepDistances } from '../world/mapStructure';
import { trainersOn } from '../world/mapTrainers';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { isPublishedMap, playerMaps } from '../world/playerMaps';
import { createRunTrainerEncounters, withoutDefeatedBosses } from '../world/trainers';
import { trainerSightTiles } from '../world/trainerSight';
import { BUILT_IN_MAP_IDS, getWorldMap, isMapInProgress, type WorldMapId } from '../worldMap';
import { contractCarryIn, MAPS_OPENED_BY_THE_FINISHED_CHAIN, RAID_CONTRACTS, type RaidContract } from './contracts';
import {
  boardContractForMap,
  boardContracts,
  deployableMapIds,
  forgetStandingBoards,
  isStandingContractId,
  rewardPokemon,
  STANDING_BANKS_PER_PRESSURE,
  standingBoard,
  standingBoardSeed,
  JOB_WALK_ALLOWANCE,
  jobsForMap,
  jobsTheChestCanFillFirst,
  jobsThatFitFirst,
  noJobChoice,
  standingJobWalk,
  standingOffers,
  DISPATCH_MOST_WALK,
  NEAR_JOBS,
  NEAR_JOB_LEAST_WALK,
  NEAR_JOB_MOST_WALK,
  standingRoundOf,
  standingTopPressure,
  type StandingBoardProgress,
} from './standingBoard';

const CHAIN = RAID_CONTRACTS.map((contract) => contract.id);
const EVERY_FRONT_DOOR = ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest', 'viridian-city'];
/**
 * Every map the owner has approved. Each one's front door opens with the first
 * contract, so it is on every board below beside the shipped maps the save has
 * unlocked - and the suite always runs with at least one
 * (`publishedMapFixture.testkit.ts`), because a board test that counted only
 * the shipped maps is what kept every approved map from publishing.
 */
/**
 * The maps the finished chain opens (`MAPS_OPENED_BY_THE_FINISHED_CHAIN`), on
 * every board below, which all have the chain banked - once they are open to
 * saves at all (`MAPS_IN_PROGRESS`).
 */
const OPENED_BY_THE_CHAIN = MAPS_OPENED_BY_THE_FINISHED_CHAIN.filter((mapId) => !isMapInProgress(mapId));
const PUBLISHED_MAPS = playerMaps()
  .map((map) => map.id)
  .filter((id) => isPublishedMap(id));
// Every keeper on every map the game ships, Greystone Vale's file-drawn doors among them.
const EVERY_BOSS = gateBossIds(BUILT_IN_MAP_IDS.flatMap((mapId) => gatesForMap(mapId)));
const SEEDS = Array.from({ length: 300 }, (_, index) => Math.imul(index + 1, 0x9e3779b1) >>> 0);

const progressWith = (overrides: Partial<StandingBoardProgress> = {}): StandingBoardProgress => ({
  completedContracts: CHAIN,
  standingContractsBanked: 0,
  defeatedBosses: [],
  workshopUpgrades: [],
  unlockedInsertions: EVERY_FRONT_DOOR,
  reachedInsertions: [],
  // Told what a survey stake is, as a save is once Oak has read it his board.
  firstWordsHeard: ['stakes'],
  ...overrides,
});

/** Every gate state a board can be drawn in: all shut, each boss alone, all open. */
const GATE_STATES: readonly (readonly string[])[] = [[], ...EVERY_BOSS.map((boss) => [boss]), EVERY_BOSS];

const reaches = (grid: readonly Int32Array[], tile: { x: number; y: number }): boolean => (grid[tile.y]?.[tile.x] ?? -1) >= 0;

const walks = new Map<string, readonly Int32Array[]>();
/**
 * Walked by a raid that brought nothing: a Strength boulder and a rock barrier
 * are walls, so a stop behind the vale's Card Key shutter or the Falls Cave's
 * boulders is never one this walk reaches.
 */
const walkFromFrontDoor = (mapId: WorldMapId, defeatedBosses: readonly string[]): readonly Int32Array[] => {
  const key = `${mapId}|${defeatedBosses.join('+')}`;
  if (!walks.has(key)) {
    const map = getWorldMap(mapId, defeatedBosses);
    const fixed = new Set(
      map.entities
        .filter((entity) => entity.boulder || entity.barrier)
        .map((entity) => `${entity.position.x},${entity.position.y}`),
    );
    const collision = map.collision.map((row, y) => row.map((solid, x) => solid || fixed.has(`${x},${y}`)));
    walks.set(key, stepDistances(collision, frontDoorFor(mapId)!.position, undefined, map.links));
  }
  return walks.get(key)!;
};

const isMechanismBearing = (contract: RaidContract): boolean =>
  contract.markers.length > 1 ||
  contract.requiredExitLabel !== undefined ||
  contractCarryIn(contract).length > 0;

beforeEach(() => forgetStandingBoards());

describe('when the standing board opens', () => {
  it('offers nothing while any authored contract is still outstanding', () => {
    for (let banked = 0; banked < CHAIN.length; banked += 1) {
      const progress = progressWith({ completedContracts: CHAIN.slice(0, banked) });
      expect(standingBoard(progress)).toEqual([]);
      expect(boardContracts(progress).every((contract) => !isStandingContractId(contract.id))).toBe(true);
      expect(boardContracts(progress).length).toBeGreaterThan(0);
    }
  });

  it('takes over the board the moment the chain is banked, so it is never empty again', () => {
    for (let banked = 0; banked < 40; banked += 1) {
      const board = boardContracts(progressWith({ standingContractsBanked: banked }));
      expect(board.length).toBeGreaterThan(0);
      expect(board.every((contract) => isStandingContractId(contract.id))).toBe(true);
    }
  });
});

describe("a save's first jobs", () => {
  it('asks nothing out of the pack the first time, and is a short walk on open ground for the first few', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      for (const contract of standingOffers(seed, progressWith()).filter((each) => !each.sealedBehind)) {
        expect(contract.name, contract.id).toBe('Three posts');
        expect(contract.markers.every((marker) => (marker.carriedIn ?? []).length === 0)).toBe(true);
      }
      for (const banked of [0, NEAR_JOBS - 1]) {
        // A player's map may be too small to have a walk that long; the job then sets it where it can.
        for (const contract of standingOffers(seed, progressWith({ standingContractsBanked: banked })).filter((each) => !each.sealedBehind && !isPublishedMap(each.mapId))) {
          const steps = walkFromFrontDoor(contract.mapId, []);
          const map = getWorldMap(contract.mapId);
          for (const marker of contract.markers) {
            expect(steps[marker.position.y][marker.position.x], contract.id).toBeLessThanOrEqual(NEAR_JOB_MOST_WALK);
            expect(steps[marker.position.y][marker.position.x], contract.id).toBeGreaterThanOrEqual(NEAR_JOB_LEAST_WALK);
            expect(map.areas ? placedAreaAt(map.areas, marker.position)?.id : undefined, contract.id).toBeUndefined();
          }
        }
      }
    }
  });

  /**
   * The midgame bug hunt of 11 Nov 2026: dropped in at FARMHOUSE, the briefing
   * said the cache was "326 steps from Greystone Vale" - the front door, where
   * the player was not. A board is dealt before the landing is chosen, so no
   * briefing line counts steps; Oak's wireless measures from where they stand.
   */
  it('counts no steps in a briefing, because it is dealt before the landing is chosen', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      for (const banked of [0, NEAR_JOBS, 7]) {
        for (const contract of standingOffers(seed, progressWith({ standingContractsBanked: banked }))) {
          // A walk measured from the case to its exit is the same wherever the raid lands.
          expect(contract.briefing.join(' '), contract.id).not.toMatch(/\d+ steps? from (?!the case)/);
        }
      }
    }
  });

  it('never sets a stop where a guard sits or reaches (world/guards.ts)', () => {
    for (const seed of SEEDS.slice(0, 60)) {
      for (const banked of [0, NEAR_JOBS, 7]) {
        for (const contract of standingOffers(seed, progressWith({ standingContractsBanked: banked }))) {
          const map = getWorldMap(contract.mapId);
          const guarded = new Set(
            guardedTiles(map.entities, (tile) => map.collision[tile.y]?.[tile.x] !== false).map(({ x, y }) => `${x},${y}`),
          );
          for (const marker of contract.markers) {
            expect(`${contract.id} ${marker.id}: ${guarded.has(`${marker.position.x},${marker.position.y}`) ? 'guarded' : 'open'}`).toBe(
              `${contract.id} ${marker.id}: open`,
            );
          }
        }
      }
    }
  });

  it('never asks for every ball a raid packs by default', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      for (const contract of standingOffers(seed, progressWith({ standingContractsBanked: NEAR_JOBS }))) {
        const balls = contract.markers.flatMap((marker) => marker.carriedIn ?? []).filter(({ itemId }) => itemId === 'poke-ball');
        expect(balls.every(({ quantity }) => quantity < BALLS_PREPACKED)).toBe(true);
      }
    }
  });
});

describe('a drawn board', () => {
  it('is the same board for the same seed and progress, redrawn rather than recalled', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const first = standingOffers(seed, progressWith({ standingContractsBanked: 3 }));
      forgetStandingBoards();
      const second = standingOffers(seed, progressWith({ standingContractsBanked: 3 }));
      expect(second).not.toBe(first);
      expect(second).toEqual(first);
    }
  });

  it('is a different board for a different seed', () => {
    const drawn = new Set(SEEDS.slice(0, 40).map((seed) => JSON.stringify(standingOffers(seed, progressWith()))));
    expect(drawn.size).toBeGreaterThan(30);
  });

  it('turns over when a contract is banked and at no other time', () => {
    const seeds = Array.from({ length: 40 }, (_, banked) => standingBoardSeed({ standingContractsBanked: banked }));
    expect(new Set(seeds).size).toBe(seeds.length);
    expect(standingBoard(progressWith({ standingContractsBanked: 5 }))).toEqual(
      standingBoard(progressWith({ standingContractsBanked: 5 })),
    );
  });

  it('never offers a map the player cannot deploy to, and offers every map they can', () => {
    const partial = progressWith({ unlockedInsertions: ['floodplain-relay', 'route-1'] });
    expect(PUBLISHED_MAPS.length).toBeGreaterThan(0);
    expect(deployableMapIds(partial)).toEqual(['floodplain-relay', 'route-1', ...OPENED_BY_THE_CHAIN, ...PUBLISHED_MAPS]);
    for (const seed of SEEDS) {
      expect(standingOffers(seed, partial).map((contract) => contract.mapId)).toEqual([
        'floodplain-relay',
        'route-1',
        ...OPENED_BY_THE_CHAIN,
        ...PUBLISHED_MAPS,
      ]);
      expect(standingOffers(seed, progressWith()).map((contract) => contract.mapId)).toEqual(
        deployableMapIds(progressWith()),
      );
    }
  });

  it('counts a map reached on foot as deployable, like the lobby does', () => {
    const progress = progressWith({
      unlockedInsertions: ['floodplain-relay'],
      reachedInsertions: ['route-1-overlook'],
    });
    expect(standingBoard(progress).map((contract) => contract.mapId)).toEqual([
      'floodplain-relay',
      'route-1',
      ...OPENED_BY_THE_CHAIN,
      ...PUBLISHED_MAPS,
    ]);
  });

  it('gives every contract and every stop an id of its own, carrying the round it was drawn in', () => {
    const contracts = [0, 1, 2, 3].flatMap((banked) => standingBoard(progressWith({ standingContractsBanked: banked })));
    const ids = contracts.map((contract) => contract.id);
    const markerIds = contracts.flatMap((contract) => contract.markers.map((marker) => marker.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(markerIds).size).toBe(markerIds.length);
    for (const banked of [0, 7, 23]) {
      for (const contract of standingBoard(progressWith({ standingContractsBanked: banked }))) {
        expect(standingRoundOf(contract.id)).toBe(banked);
      }
    }
    expect(standingRoundOf('survey-the-braid')).toBeUndefined();
  });

  it('does not offer four of the same contract', () => {
    for (const seed of SEEDS) {
      const names = new Set(standingOffers(seed, progressWith({ standingContractsBanked: NEAR_JOBS })).map((contract) => contract.name));
      expect(names.size).toBeGreaterThan(1);
    }
  });
});

describe('every standing contract', () => {
  let drawn: { contract: RaidContract; defeatedBosses: readonly string[] }[] | undefined;
  const everyBoard = (): { contract: RaidContract; defeatedBosses: readonly string[] }[] =>
    (drawn ??= GATE_STATES.flatMap((defeatedBosses) =>
      SEEDS.flatMap((seed, index) =>
        standingOffers(seed, progressWith({ defeatedBosses, standingContractsBanked: index % 9 })).map(
          (contract) => ({ contract, defeatedBosses }),
        ),
      ),
    ));

  it('changes the shape of the raid: several stops, one exit that banks it, or a delivery', () => {
    for (const { contract } of everyBoard()) {
      expect(isMechanismBearing(contract), contract.description).toBe(true);
    }
  });

  it('can be walked empty-handed: every stop from the front door, today unless it says it is behind a gate', () => {
    for (const { contract, defeatedBosses } of everyBoard()) {
      const today = walkFromFrontDoor(contract.mapId, defeatedBosses);
      const everyDoorOpen = walkFromFrontDoor(contract.mapId, EVERY_BOSS);
      for (const marker of contract.markers) {
        expect(reaches(everyDoorOpen, marker.position), contract.id).toBe(true);
        expect(reaches(today, marker.position), contract.id).toBe(contract.sealedBehind === undefined);
      }
    }
  });

  it('names a stop inside a building by the room it is in, never as a point of the compass', () => {
    // A room is laid out beside the outdoors in the grid it is played on, so
    // read as a compass point every room would be in "the east of the map".
    let indoors = 0;
    for (const { contract } of everyBoard()) {
      const map = getWorldMap(contract.mapId);
      for (const marker of contract.markers) {
        const room = (map.areas ?? []).slice(1).find(({ rect }) =>
          marker.position.x >= rect.x &&
          marker.position.y >= rect.y &&
          marker.position.x < rect.x + rect.width &&
          marker.position.y < rect.y + rect.height,
        );
        if (!room) {
          continue;
        }
        indoors += 1;
        expect(marker.label, contract.id).toContain(room.name.toUpperCase());
        expect(contract.deploymentBriefing, contract.id).toContain(room.name);
      }
    }
    // The boards drawn here put at least one stop indoors, so this is asked.
    expect(indoors).toBeGreaterThan(0);
  });

  it('names an exit that exists on its map and can be walked to once its stops can', () => {
    for (const { contract, defeatedBosses } of everyBoard()) {
      if (contract.requiredExitLabel === undefined) {
        continue;
      }
      const exit = extractionPointsOn(contract.mapId).find((point) => point.label === contract.requiredExitLabel);
      expect(exit, contract.id).toBeDefined();
      const bosses = contract.sealedBehind ? EVERY_BOSS : defeatedBosses;
      expect(reaches(walkFromFrontDoor(contract.mapId, bosses), exit!.position), contract.id).toBe(true);
    }
  });

  /**
   * The midgame bug hunt of 11 Nov 2026: a dispatch named SMUGGLERS' BOAT,
   * which opens at 2:30 on a clock healing debt can cut to 2:30, and LINESMEN'S
   * TRACK, sealed until the RELAY MAST is worked, a stop the job never asked
   * for. An exit a job names opens for anybody, by its own rule, no later than
   * the wait every outer exit has - on the boards the game deals the vale, and
   * on every board drawn here.
   */
  it('names only an exit that opens on its own, early: no landmark, no late hour', () => {
    const vale = (bosses: readonly string[], banked: number): StandingBoardProgress => ({
      ...progressWith({ defeatedBosses: bosses, standingContractsBanked: banked }),
      completedContracts: [],
      unlockedInsertions: [],
    });
    const valeBoards = [[], ['vale-gym-misty'], ['vale-gym-misty', 'vale-gym-koga']].flatMap((bosses) =>
      Array.from({ length: 60 }, (_, banked) => standingBoard(vale(bosses, banked))).flat(),
    );
    const named = [...valeBoards, ...everyBoard().map(({ contract }) => contract)].filter(
      (contract) => contract.requiredExitLabel !== undefined,
    );
    expect(named.some((contract) => contract.mapId === 'greystone-vale')).toBe(true);
    for (const contract of named) {
      const exit = extractionPointsOn(contract.mapId).find((point) => point.label === contract.requiredExitLabel)!;
      expect(isExtractionAvailable(exit, EXTRACTION_UNLOCK_DELAY_MS, new Set()), `${contract.id} ${exit.label}`).toBe(true);
    }
  });

  it('never stands a stop on a tile that belongs to something else', () => {
    // What is taken depends only on the map and who is beaten, so it is worked
    // out once per gate state rather than once per contract.
    const takenIn = new Map<string, readonly string[]>();
    for (const { contract, defeatedBosses } of everyBoard()) {
      const key = `${contract.mapId}|${defeatedBosses.join('+')}`;
      const taken = takenIn.get(key) ?? takenOn(contract.mapId, defeatedBosses);
      takenIn.set(key, taken);
      const stops = contract.markers.map((marker) => `${marker.position.x},${marker.position.y}`);
      expect(new Set(stops).size).toBe(stops.length);
      for (const stop of stops) {
        expect(taken, contract.id).not.toContain(stop);
      }
    }

    function takenOn(mapId: WorldMapId, defeatedBosses: readonly string[]): readonly string[] {
      const map = getWorldMap(mapId, defeatedBosses);
      const isBlocked = (tile: { x: number; y: number }): boolean => map.collision[tile.y]?.[tile.x] ?? true;
      return [
        ...extractionPointsOn(map.id).map((point) => point.position),
        ...insertionsOn(map.id).map((entry) => entry.position),
        ...map.pois.map((poi) => poi.position),
        ...map.warps.map((warp) => warp.source),
        ...map.entities.map((entity) => entity.position),
        ...map.gates.flatMap((gate) => gate.tiles),
        ...withoutDefeatedBosses(trainersOn(map.id), defeatedBosses)
          .filter((trainer) => trainer.fixedPosition)
          .flatMap((trainer) => [trainer.position, ...trainerSightTiles(trainer, isBlocked)]),
      ].map((tile) => `${tile.x},${tile.y}`);
    }
  });

  it('asks for a walk rather than an errand beside the landing', () => {
    // The longest walk is a fact about the map and its open doors, so it is
    // read once per walk rather than once per contract drawn on it.
    const longestOf = new Map<readonly Int32Array[], number>();
    for (const { contract, defeatedBosses } of everyBoard()) {
      if (contract.sealedBehind || (standingRoundOf(contract.id) ?? 0) < NEAR_JOBS) {
        continue;
      }
      const steps = walkFromFrontDoor(contract.mapId, defeatedBosses);
      // A loop, not a spread: Greystone Vale's grid is more numbers than one call takes.
      const longest = longestOf.get(steps) ?? steps.reduce((most, row) => row.reduce((m, value) => Math.max(m, value), most), 0);
      longestOf.set(steps, longest);
      for (const marker of contract.markers) {
        expect(steps[marker.position.y][marker.position.x], contract.id).toBeGreaterThanOrEqual(longest * 0.45);
      }
    }
  });

  it('pays only in what Brock consumes, and always pays something', () => {
    const ladderKinds = workshopMaterialKinds([]);
    for (const { contract } of everyBoard()) {
      expect(contract.reward.items.length + (contract.reward.pokemon?.length ?? 0)).toBeGreaterThan(0);
      for (const { itemId, quantity } of contract.reward.items) {
        // A delivery is paid back in a grade up of what it took out of the pack;
        // everything else is paid in materials, which is what the ladder costs.
        if (contractCarryIn(contract).length === 0) {
          expect(ladderKinds).toContain(itemId);
          expect(isMaterial(itemId), `${contract.id} pays ${itemId}`).toBe(true);
        }
        expect(quantity).toBeGreaterThan(0);
      }
      expect(rewardPokemon(contract.reward)).toHaveLength(contract.reward.pokemon?.length ?? 0);
      expect(contract.reward.unlockedInsertionIds).toBeUndefined();
      expect(contract.reward.secureItemStack).toBeUndefined();
    }
  });

  /**
   * Playtest 26 #30 and 24 B2: a board paid a Lv 4 Charmander to a Charmander
   * save. The board is a function of `raidProgress` alone, which does not know
   * the partner, and a partner can be swapped after a reward is banked - so no
   * starter's line is ever paid, whoever the save started with.
   */
  it("never pays a Pokemon of any starter's line", () => {
    const paid = everyBoard().flatMap(({ contract }) => rewardPokemon(contract.reward));
    expect(paid.length).toBeGreaterThan(0);
    const lines = new Set(
      STARTER_SPECIES.flatMap((starter) => evolutionFamily(starter.id).map((species) => species.id)),
    );
    for (const pokemon of paid) {
      expect(lines.has(pokemon.base.id), pokemon.base.name).toBe(false);
    }
  });

  it('pays a delivery back in more than it took, a grade up', () => {
    const deliveries = everyBoard().filter(({ contract }) => contractCarryIn(contract).length > 0);
    expect(deliveries.length).toBeGreaterThan(0);
    for (const { contract } of deliveries) {
      const [asked] = contractCarryIn(contract);
      const [paid] = contract.reward.items;
      expect(paid.itemId).not.toBe(asked.itemId);
      expect(['super-potion', 'great-ball']).toContain(paid.itemId);
      expect(paid.quantity).toBeGreaterThanOrEqual(2);
    }
  });

  it('is carried by the raid that inserts on its map, with every stop kept clear of loot and trainers', () => {
    for (const contract of standingBoard(progressWith({ standingContractsBanked: 4 }))) {
      const insertion = frontDoorFor(contract.mapId)!;
      for (const seed of SEEDS.slice(0, 25)) {
        const plan = generateRunPlan(seed, undefined, insertion.id, contract);
        expect(plan.contract).toBe(contract);
        const occupied = [
          ...plan.loot[contract.mapId].map((loot) => loot.position),
          ...plan.trainers.filter((trainer) => trainer.mapId === contract.mapId).map((trainer) => trainer.position),
        ].map((tile) => `${tile.x},${tile.y}`);
        for (const marker of contract.markers) {
          expect(occupied).not.toContain(`${marker.position.x},${marker.position.y}`);
        }
      }
    }
  });

  /**
   * Said where the player lands, so it says the compass and never a part of the
   * map: "in the west of the map" beside a needle pointing SOUTH told a new
   * friend two ways at once (fresh-player playtest, 2 Dec 2026).
   */
  it('lands every job on the compass, never on a part of the map', () => {
    for (const { contract } of everyBoard()) {
      if (contract.standingTemplate === 'sealed') {
        continue;
      }
      expect(contract.deploymentBriefing, contract.id).toContain('The compass points to');
      expect(contract.deploymentBriefing, contract.id).not.toMatch(/of the map|the (north|south|east|west|centre)/);
    }
  });
});

describe('the sealed district', () => {
  // Every map on the board that has a keeper.
  const gatedMaps = deployableMapIds(progressWith()).filter((mapId) =>
    gatesForMap(mapId).some((gate) => gate.bossId !== undefined),
  );

  it('is pointed at while its gate is shut: the board names the door and who holds it', () => {
    for (const mapId of gatedMaps) {
      const sealed = SEEDS.map((seed) => standingOffers(seed, progressWith()).find((c) => c.mapId === mapId)!).filter(
        (contract) => contract.sealedBehind !== undefined,
      );
      // Often enough to be found, never so often it is all that map offers.
      expect(sealed.length).toBeGreaterThan(SEEDS.length * 0.3);
      expect(sealed.length).toBeLessThan(SEEDS.length * 0.7);
      for (const contract of sealed) {
        const gate = gatesForMap(mapId).find((candidate) => candidate.label === contract.sealedBehind!.gateLabel);
        expect(gate).toBeDefined();
        const boss = createRunTrainerEncounters().find((trainer) => trainer.bossId === gate!.bossId);
        expect(contract.sealedBehind!.bossName).toBe(boss!.trainer.name);
        expect(contract.briefing.join(' ')).toContain(gate!.label);
        expect(contract.briefing.join(' ')).toContain(boss!.trainer.name);
        expect(contract.deploymentBriefing).toContain(gate!.label);
      }
    }
  });

  it('can be banked in the raid that opens the door: past the gate the stop and its exit join the map', () => {
    for (const seed of SEEDS) {
      for (const contract of standingOffers(seed, progressWith()).filter((c) => c.sealedBehind)) {
        const gate = gatesForMap(contract.mapId).find((c) => c.label === contract.sealedBehind!.gateLabel)!;
        const opened = walkFromFrontDoor(contract.mapId, [gate.bossId!]);
        for (const marker of contract.markers) {
          expect(reaches(opened, marker.position)).toBe(true);
        }
        // The boss is reachable today, or the door could never be opened.
        const boss = createRunTrainerEncounters().find((trainer) => trainer.bossId === gate.bossId)!;
        const today = walkFromFrontDoor(contract.mapId, []);
        const besideBoss = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) =>
          reaches(today, { x: boss.position.x + dx, y: boss.position.y + dy }),
        );
        expect(besideBoss).toBe(true);
      }
    }
  });

  it('is never offered once the boss is beaten, because nothing is sealed any more', () => {
    for (const mapId of gatedMaps) {
      const defeatedBosses = gateBossIds(gatesForMap(mapId));
      for (const seed of SEEDS) {
        const contract = standingOffers(seed, progressWith({ defeatedBosses })).find((c) => c.mapId === mapId)!;
        expect(contract.sealedBehind).toBeUndefined();
      }
    }
  });

  it('pays a Pokemon, because it cost a fight that could not be declined', () => {
    for (const seed of SEEDS) {
      for (const contract of standingOffers(seed, progressWith()).filter((c) => c.sealedBehind)) {
        expect(rewardPokemon(contract.reward)).toHaveLength(1);
      }
    }
  });
});

describe('escalation', () => {
  it('rises a hunter tier for every few contracts banked and stops at the top of the hunter ladder', () => {
    expect(standingTopPressure(0)).toBe(0);
    expect(standingTopPressure(STANDING_BANKS_PER_PRESSURE - 1)).toBe(0);
    expect(standingTopPressure(STANDING_BANKS_PER_PRESSURE)).toBe(1);
    expect(standingTopPressure(STANDING_BANKS_PER_PRESSURE * 2)).toBe(2);
    expect(standingTopPressure(10_000)).toBe(HUNTER_TIERS.length - 1);
    expect(standingTopPressure(-3)).toBe(0);
  });

  it('puts the top pressure on exactly one contract and steps the rest of the board down to a safe raid', () => {
    for (let banked = 0; banked < 12; banked += 1) {
      const top = standingTopPressure(banked);
      const pressures = standingBoard(progressWith({ standingContractsBanked: banked }))
        .map((contract) => contract.hunterPressure ?? 0)
        .sort((a, b) => b - a);
      // One map a rank, each a tier under the last until the board is back to
      // a safe raid: however many maps there are, the rest carry none.
      expect(pressures).toEqual(deployableMapIds(progressWith()).map((_map, rank) => Math.max(0, top - rank)));
      expect(pressures[pressures.length - 1]).toBe(0);
    }
  });

  it('pays more for more hunter: a share larger per tier, and a Pokemon on top', () => {
    const paid = (contract: RaidContract): number => contract.reward.items[0].quantity;
    for (const seed of SEEDS.slice(0, 60)) {
      const lower = standingOffers(seed, progressWith({ standingContractsBanked: STANDING_BANKS_PER_PRESSURE }));
      for (const banked of [STANDING_BANKS_PER_PRESSURE, STANDING_BANKS_PER_PRESSURE * 2]) {
        const raised = standingOffers(seed, progressWith({ standingContractsBanked: banked }));
        raised.forEach((contract, index) => {
          const pressure = contract.hunterPressure ?? 0;
          // Same seed, same stream: the contract is the same one, priced higher.
          expect(contract.markers.map((m) => m.position)).toEqual(lower[index].markers.map((m) => m.position));
          expect(paid(contract) - pressure).toBe(paid(lower[index]) - (lower[index].hunterPressure ?? 0));
          if (pressure > 0) {
            expect(rewardPokemon(contract.reward)).toHaveLength(1);
          }
        });
      }
    }
  });
});

describe('what it pays in', () => {
  it('prefers the materials the unbuilt rungs still cost', () => {
    const allButMast = WORKSHOP_UPGRADES.filter((upgrade) => upgrade.id !== 'radio-mast').map((upgrade) => upgrade.id);
    expect(workshopMaterialKinds(allButMast)).toEqual(['radio-valve', 'mooring-rope']);
    for (const seed of SEEDS.slice(0, 60)) {
      for (const contract of standingOffers(seed, progressWith({ workshopUpgrades: allButMast }))) {
        if (contractCarryIn(contract).length === 0) {
          expect(['radio-valve', 'mooring-rope']).toContain(contract.reward.items[0].itemId);
        }
      }
    }
  });

  it('still pays once the whole ladder stands, in supplies because nothing wants a material any more', () => {
    const everything = WORKSHOP_UPGRADES.map((upgrade) => upgrade.id);
    expect(workshopMaterialKinds(everything).length).toBeGreaterThan(1);
    expect(workshopMaterialKinds(everything).some((itemId) => isMaterial(itemId))).toBe(false);
    expect(standingBoard(progressWith({ workshopUpgrades: everything })).length).toBe(
      deployableMapIds(progressWith()).length,
    );
  });
});

describe('boardContractForMap', () => {
  it('is the authored contract while the chain runs and the standing one after it', () => {
    expect(boardContractForMap('route-1', progressWith({ completedContracts: [CHAIN[0]] }))?.id).toBe(
      'survey-the-braid',
    );
    const standing = boardContractForMap('route-1', progressWith({ standingContractsBanked: 2 }));
    expect(standing?.id).toBe('standing-2-route-1');
    expect(standing?.mapId).toBe('route-1');
  });
});

/**
 * The characters bug hunt (11 Nov 2026): a sealed dispatch was 900 steps, 2:15
 * of a 5:00 clock, and nothing said so before the clock ran out. The rim says
 * it now, from `standingJobWalk`.
 */
describe('how far a standing job is walked', () => {
  const contractsOn = (seeds: readonly number[]): RaidContract[] =>
    // Past the first, near jobs, so every template is dealt.
    seeds.flatMap((seed) => standingOffers(seed, progressWith({ standingContractsBanked: NEAR_JOBS })));

  it('is the walk to the case and out through the one exit that takes it, for a dispatch', () => {
    const dispatches = contractsOn(SEEDS.slice(0, 40)).filter(
      (contract) => contract.requiredExitLabel !== undefined && contract.sealedBehind === undefined && contract.markers.length === 1,
    );
    expect(dispatches.length).toBeGreaterThan(0);
    for (const contract of dispatches.slice(0, 6)) {
      const landing = frontDoorFor(contract.mapId)!.position;
      const [stop] = contract.markers.map((marker) => marker.position);
      const toCase = walkFromFrontDoor(contract.mapId, [])[stop.y][stop.x];
      const map = getWorldMap(contract.mapId, []);
      const fixed = new Set(
        map.entities.filter((entity) => entity.boulder || entity.barrier).map((entity) => `${entity.position.x},${entity.position.y}`),
      );
      const collision = map.collision.map((row, y) => row.map((solid, x) => solid || fixed.has(`${x},${y}`)));
      const exit = extractionPointsOn(contract.mapId).find((point) => point.label === contract.requiredExitLabel)!;
      const out = stepDistances(collision, stop, undefined, map.links)[exit.position.y][exit.position.x];
      expect(standingJobWalk(contract, landing, progressWith()), contract.id).toBe(toCase + out);
    }
  });

  it('is never more for a dispatch than a quarter of the raid clock walked straight', () => {
    // A returning save was dealt a case 442 steps from the one exit that took
    // it - 'allow 4:45' of 5:00 - and ran out of clock (first-hour playtest, 26 Nov 2026).
    const dispatches = [NEAR_JOBS, NEAR_JOBS + 7, NEAR_JOBS + 20]
      .flatMap((banked) => SEEDS.slice(0, 30).flatMap((seed) => standingOffers(seed, progressWith({ standingContractsBanked: banked }))))
      .filter((contract) => contract.standingTemplate === 'dispatch' && contract.sealedBehind === undefined);
    expect(dispatches.length).toBeGreaterThan(10);
    const tooFar = dispatches
      .map((contract) => ({ id: contract.id, walk: standingJobWalk(contract, frontDoorFor(contract.mapId)!.position, progressWith()) }))
      .filter(({ walk }) => walk === undefined || walk > DISPATCH_MOST_WALK);
    expect(tooFar).toEqual([]);
  });

  it('is never shorter than the farthest stop, and is there for every standing job', () => {
    for (const contract of contractsOn(SEEDS.slice(0, 12))) {
      const landing = frontDoorFor(contract.mapId)!.position;
      const walk = standingJobWalk(contract, landing, progressWith());
      expect(walk, contract.id).toBeDefined();
      if (contract.sealedBehind === undefined) {
        const steps = walkFromFrontDoor(contract.mapId, []);
        const farthest = Math.max(...contract.markers.map(({ position }) => steps[position.y][position.x]));
        expect(walk!, contract.id).toBeGreaterThanOrEqual(farthest);
      }
    }
  });

  it('offers a job that fits the raid first, and keeps the board order within each', () => {
    // A newcomer's first job was a LINE SURVEY needing 5:54 of a 5:00 raid,
    // with a SEALED DISPATCH needing 2:58 one press away (the veteran hunt).
    const ms = (walk: number): number => walk * STEP_DURATION_MS * JOB_WALK_ALLOWANCE;
    const pairs = [NEAR_JOBS, NEAR_JOBS + 1, NEAR_JOBS + 2, NEAR_JOBS + 3].flatMap((banked) => {
      const progress = progressWith({ standingContractsBanked: banked });
      return deployableMapIds(progress).flatMap((mapId) => {
        const jobs = jobsForMap(mapId, progress);
        const landing = frontDoorFor(mapId)?.position;
        const walks = landing ? jobs.map((job) => standingJobWalk(job, landing, progress)) : [];
        return landing && jobs.length === 2 && walks[0] !== undefined && walks[1] !== undefined && walks[0] !== walks[1]
          ? [{ jobs, landing, progress, walks: [walks[0], walks[1]] }]
          : [];
      });
    });
    expect(pairs.length).toBeGreaterThan(0);
    for (const { jobs, landing, progress, walks } of pairs.slice(0, 6)) {
      const between = (ms(walks[0]) + ms(walks[1])) / 2;
      const fitting = walks[0] < walks[1] ? jobs[0] : jobs[1];
      expect(jobsThatFitFirst(jobs, landing, progress, between)[0]).toBe(fitting);
      // Both fit, or neither: the board's own order.
      expect(jobsThatFitFirst(jobs, landing, progress, ms(Math.max(...walks)))).toEqual(jobs);
      expect(jobsThatFitFirst(jobs, landing, progress, 0)).toEqual(jobs);
      // Turning the job down is the same choice whichever is offered first.
      expect(noJobChoice(jobsThatFitFirst(jobs, landing, progress, between))).toBe(noJobChoice(jobs));
    }
  });

  it('offers a job the chest can fill first, and keeps the board order within each', () => {
    // A chest of Great Balls and no Poké Balls was offered POKé BALL RUN alone
    // at the rail, and the drop refused it (the new-player hunt, 6 Dec 2026).
    const pairs = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((banked) => {
      const progress = progressWith({ standingContractsBanked: banked });
      return deployableMapIds(progress).flatMap((mapId) => {
        const jobs = jobsForMap(mapId, progress);
        return jobs.length === 2 && contractCarryIn(jobs[0]).length > 0 && contractCarryIn(jobs[1]).length === 0 ? [jobs] : [];
      });
    });
    expect(pairs.length).toBeGreaterThan(0);
    for (const jobs of pairs.slice(0, 6)) {
      const [delivery, other] = jobs;
      const [asked] = contractCarryIn(delivery);
      expect(jobsTheChestCanFillFirst(jobs, () => 0)).toEqual([other, delivery]);
      // One short is still short.
      expect(jobsTheChestCanFillFirst(jobs, (itemId) => (itemId === asked.itemId ? asked.quantity - 1 : 99))).toEqual([other, delivery]);
      // A chest that holds them: the board's own order.
      expect(jobsTheChestCanFillFirst(jobs, (itemId) => (itemId === asked.itemId ? asked.quantity : 0))).toEqual(jobs);
      // Turning the job down is the same choice whichever is offered first.
      expect(noJobChoice(jobsTheChestCanFillFirst(jobs, () => 0))).toBe(noJobChoice(jobs));
    }
  });

  it('says nothing of an authored contract', () => {
    const authored = RAID_CONTRACTS[0];
    expect(standingJobWalk(authored, frontDoorFor(authored.mapId)!.position, progressWith())).toBeUndefined();
  });
});
