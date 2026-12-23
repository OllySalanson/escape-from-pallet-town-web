import { BANK_MISSIONS, GUIDED_MISSIONS } from '../base/bankMissions';
import type { WildEncounterTable } from '../pokemon/encounters';
import { errandLoot, type Errand } from '../hub/errands';
import type { GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { OPENING_RAID_DURATION_MS, RAID_DURATION_MS } from '../run/raidClock';
import { frontDoorFor, generateRunPlan, requireInsertion, type RunInsertion, type RunInsertionId, type RunPlan } from '../run/runGeneration';
import { getWorldMap, type WorldMapDefinition } from '../worldMap';
import { compassCosts, compassWalkOver } from './compassRoute';
import { districtAt } from './districts';
import { isExtractionAvailable, type ExtractionPoint } from './extractionPoints';
import { tableForStep } from './arrowRoutes';
import { guardReach } from './guards';
import { encounterTableAt, stepRolls } from './localEncounters';
import type { StepCosts } from './mapStructure';
import { nearestOpenExit } from './nearestExit';
import type { WorldEntity } from './npcs';
import { playerLinks } from './sailing';
import { trainerSightTiles, trainerStandsOn } from './trainerSight';
import type { RunTrainerEncounter } from './trainers';
import { cloudOver, VALE_CLOUD_MAP_ID } from './valeCloud';

/**
 * The walk a friend takes on a mission of the ladder (`base/bankMissions.ts`),
 * measured rather than argued: the raid generated as the game generates it
 * for the mission, so its thing lies where the game lays it - a short walk
 * from the landing on the first two, which are held (`GUIDED_MISSIONS`,
 * `guidedSeats`), and anywhere in its place from the third, which is followed -
 * walked from the landing to the thing and on to the nearest way out that is
 * open by then, both legs as the compass leads (`compassRoute.ts`: the
 * cheapest walk, a step into tall grass dearer and onto the shimmering patch
 * or the ground of a guard above a fresh team's level dearest, as
 * `WorldScene.routeCosts` prices it) and round anybody standing in the way, as
 * a player steps round them.
 *
 * What comes at the player on that walk is what a friend who fights rather
 * than runs has to beat with the team they have there: every guard whose reach
 * it crosses (`guards.ts`), every trainer whose watch it crosses
 * (`trainerSight.ts`), a Pokémon that waits to be spoken to only where it
 * stands in the only way through (`MissionWalk.inTheWay`: met, it is gone for
 * the raid, `WorldScene.meetPokemon`), and every kind the tall grass it crosses
 * can roll (`grassOnWalk`). `missionWalkGuards.test.ts` holds the walk's fights
 * to the team; `tools/missions/walks.mts` plays whole ladders of friends over
 * it and prints what they met.
 */

export interface MissionWalk {
  readonly map: WorldMapDefinition;
  readonly plan: RunPlan;
  readonly landing: RunInsertion;
  /** Where the mission's thing lies this raid: on the ground, or the landmark it is kept in. */
  readonly thing: GridPosition;
  readonly exit: ExtractionPoint;
  /** Every tile stepped onto, landing to thing to exit, in order. */
  readonly tiles: readonly GridPosition[];
  /** Pokémon that wait to be spoken to, standing where the walk has no way round them: each is met to get by. */
  readonly inTheWay: readonly WorldEntity[];
}

/** The mission that lifts the harbour's `number`th piece: 1 is JOY's MEDICINE BAG, whose ribbon says MISSION 2 (`FIRST_BANK_MISSION`). */
export function ladderErrand(number: number): Errand {
  const mission = BANK_MISSIONS[number - 1];
  if (!mission) {
    throw new Error(`the ladder has no mission ${number}`);
  }
  return mission.errand;
}

/** Whether mission `number` is held: one of the ladder's first two, its ride waiting for its thing (`guidedMission`). */
export const isHeld = (number: number): boolean => number <= GUIDED_MISSIONS;

/**
 * The ways in a friend who has played the ladder straight can jump at for a
 * mission: its own (`Errand.landsAt`), which is the only one the rim offers for
 * a held one and the one the hall opens on for the rest; and for those the front
 * door too and - from the third, once mission 2 has landed there and kept it
 * (`WorldScene.keepTheWayInLandedBy`) - THE HERON HIDE. The own landings of the
 * missions before it are kept the same way, and are not asked about here.
 */
export function straightLandings(number: number): readonly RunInsertionId[] {
  const errand = ladderErrand(number);
  if (isHeld(number) && errand.landsAt !== undefined) {
    return [errand.landsAt];
  }
  const front = frontDoorFor(errand.mapId)!.id;
  const kept = BANK_MISSIONS.slice(0, Math.min(number - 1, GUIDED_MISSIONS)).flatMap(({ errand: before }) => (before.landsAt === undefined ? [] : [before.landsAt]));
  return [...new Set([errand.landsAt ?? front, front, ...kept.filter((id) => requireInsertion(id).mapId === errand.mapId)])];
}

export { compassCosts };

/** The compass's walk (`compassWalkOver`), over a map as the raid prices it. */
export const compassWalk = (
  map: WorldMapDefinition,
  collision: readonly (readonly boolean[])[],
  from: GridPosition,
  to: GridPosition,
  costs: StepCosts = compassCosts(map),
): GridPosition[] | undefined => compassWalkOver(collision, map.width, from, to, costs, playerLinks(map));

/** A raid out for a mission, as the game generates it, and where its thing is. */
export interface MissionRaid {
  readonly map: WorldMapDefinition;
  readonly plan: RunPlan;
  readonly landing: RunInsertion;
  /** Where the mission's thing lies this raid: on the ground, or the landmark it is kept in. */
  readonly thing: GridPosition;
  /** Whether it lies on the ground there, rather than kept in a landmark's search. */
  readonly lying: boolean;
}

/**
 * The raid `seed` generates for mission `number` from `landingId`, with the
 * save's cloud as far as the missions before it lifted it. Undefined if the
 * thing was not laid.
 */
export function missionRaid(number: number, landingId: RunInsertionId, seed: number): MissionRaid | undefined {
  const errand = ladderErrand(number);
  const missionsHome = number - 1;
  const landing = requireInsertion(landingId);
  const map = getWorldMap(landing.mapId, landing.mapId === VALE_CLOUD_MAP_ID ? [...cloudOver(missionsHome)] : []);
  const plan = generateRunPlan(
    seed,
    undefined,
    landing.id,
    undefined,
    undefined,
    [],
    {
      // The first two missions are the short raids' (`hub/firstRaid.ts` `raidClockFor`).
      raidClockMs: number <= 2 ? OPENING_RAID_DURATION_MS : RAID_DURATION_MS,
      guidedMission: { errandId: errand.id, held: isHeld(number) },
      missionsHome,
      ...(number === 1 ? { firstRaid: true, catchLesson: true } : {}),
    },
    [],
    [],
    false,
    [],
    [errandLoot(errand)],
  );
  const lying = (plan.loot[map.id] ?? []).find((loot) => loot.id === `errand-${errand.id}`)?.position;
  const keptIn = errand.keptIn ? map.pois.find((poi) => poi.label === errand.keptIn!.landmark.toUpperCase())?.position : undefined;
  const thing = lying ?? keptIn;
  return thing ? { map, plan, landing, thing, lying: lying !== undefined } : undefined;
}

/**
 * The walk of mission `number` from `landingId`, on the raid `seed` generates
 * (`missionRaid`). Undefined if the thing was not laid or cannot be walked to
 * and out from.
 */
export function missionWalk(number: number, landingId: RunInsertionId, seed: number): MissionWalk | undefined {
  const raid = missionRaid(number, landingId, seed);
  if (!raid) {
    return undefined;
  }
  const { map, plan, landing, thing } = raid;
  const lying = raid.lying ? thing : undefined;
  // A thing kept in a landmark is searched from beside it.
  const goal = lying
    ? lying
    : [
        { x: thing.x, y: thing.y + 1 },
        { x: thing.x, y: thing.y - 1 },
        { x: thing.x - 1, y: thing.y },
        { x: thing.x + 1, y: thing.y },
      ].find((tile) => map.collision[tile.y]?.[tile.x] === false);
  // Everybody stands on their tile, and the player steps round them; a
  // Pokémon that waits to be spoken to and stands where there is no way round
  // is met to get by.
  const solid = map.collision.map((row) => [...row]);
  const waiting: WorldEntity[] = [];
  for (const entity of map.entities) {
    if (solid[entity.position.y]?.[entity.position.x] === false) {
      solid[entity.position.y][entity.position.x] = true;
      if (entity.pokemon !== undefined && entity.wildLevel !== undefined && entity.guards === undefined) {
        waiting.push(entity);
      }
    }
  }
  for (const stood of plan.trainers.filter((each) => each.mapId === map.id).flatMap(trainerStandsOn)) {
    solid[stood.y][stood.x] = true;
  }
  const open = solid.map((row) => [...row]);
  for (const entity of waiting) {
    open[entity.position.y][entity.position.x] = false;
  }
  const costs = compassCosts(map, plan.shimmer && plan.insertion.mapId === map.id ? plan.shimmer.position : undefined);
  const walkRound = (from: GridPosition, to: GridPosition): GridPosition[] | undefined =>
    compassWalk(map, solid, from, to, costs) ?? compassWalk(map, open, from, to, costs);
  const toThing = goal && walkRound(landing.position, goal);
  if (!goal || !toThing) {
    return undefined;
  }
  // The ride is called as the thing is had, and every way out is open by its
  // own rule from then (`WorldScene.isExtractionOpen`): the compass turns to the
  // nearest by walking steps (`nearestExitCue`).
  const elapsedMs = toThing.length * STEP_DURATION_MS;
  const exit = nearestOpenExit(
    plan.extractionPoints.filter((point) => point.mapId === map.id),
    goal,
    map.collision,
    (point) => isExtractionAvailable(point, elapsedMs, new Set()),
    map.links,
  );
  const out = exit && walkRound(goal, exit.position);
  if (!exit || !out) {
    return undefined;
  }
  const tiles = [...toThing, ...out];
  const inTheWay = waiting.filter((entity) => tiles.some((tile) => tile.x === entity.position.x && tile.y === entity.position.y));
  return { map, plan, landing, thing, exit, tiles, inTheWay };
}

/** What comes at the player on a walk, in the order the walk meets it. */
export interface WalkFight {
  /** A guard whose reach the walk crosses, or a Pokémon standing in the only way through. */
  readonly guard?: WorldEntity;
  readonly trainer?: RunTrainerEncounter;
  /** Where on the walk it comes. */
  readonly at: GridPosition;
}

/** Every guard whose reach the walk crosses, every trainer whose watch it does and every Pokémon in the way, each once, in order. */
export function fightsOnWalk(walk: MissionWalk): readonly WalkFight[] {
  const { map, plan } = walk;
  const isBlocked = (tile: GridPosition): boolean => map.collision[tile.y]?.[tile.x] ?? true;
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  const guards = map.entities
    .filter((entity) => entity.guards !== undefined && entity.wildLevel !== undefined && entity.pokemon !== undefined)
    .map((guard) => ({ guard, reach: new Set(guardReach(guard.position, isBlocked).map(key)) }));
  const watchers = plan.trainers
    .filter((trainer) => trainer.mapId === map.id && (trainer.sightRange ?? 0) > 0)
    .map((trainer) => ({ trainer, sight: new Set(trainerSightTiles(trainer, isBlocked).map(key)) }));
  const met = new Set<string>();
  const fights: WalkFight[] = [];
  for (const tile of walk.tiles) {
    for (const standing of walk.inTheWay) {
      if (!met.has(standing.id) && standing.position.x === tile.x && standing.position.y === tile.y) {
        met.add(standing.id);
        fights.push({ guard: standing, at: tile });
      }
    }
    for (const { guard, reach } of guards) {
      if (!met.has(guard.id) && reach.has(key(tile))) {
        met.add(guard.id);
        fights.push({ guard, at: tile });
      }
    }
    for (const { trainer, sight } of watchers) {
      if (!met.has(trainer.trainer.id) && sight.has(key(tile))) {
        met.add(trainer.trainer.id);
        fights.push({ trainer, at: tile });
      }
    }
  }
  return fights;
}

/** A step of the walk that rolls for wildlife, and the table it rolls on. */
export interface GrassStep {
  readonly at: GridPosition;
  readonly place: string;
  /** This raid's own table for the place (`RunPlan.districtEncounters`), eased along an arrow as the game eases it. */
  readonly table: WildEncounterTable;
}

/** Every step of the walk that rolls for wildlife, in order, with the table it rolls on. */
export function grassOnWalk(walk: MissionWalk): readonly GrassStep[] {
  const { map, plan } = walk;
  return walk.tiles.flatMap((tile) => {
    const table = stepRolls(map, tile) ? encounterTableAt(map.id, tile, plan.encounters[map.id], plan.districtEncounters) : undefined;
    return table ? [{ at: tile, place: districtAt(map.id, tile)?.name ?? map.id, table: tableForStep(table, map.id, tile, true) }] : [];
  });
}
