import { beforeEach, describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { frontDoorFor } from '../run/runGeneration';
import { compassStepCosts } from '../world/compassRoute';
import { extractionPointsOn, isBarredExit } from '../world/extractionPoints';
import { guardReach } from '../world/guards';
import { wildAbove } from '../world/localEncounters';
import { routeDistances, stepDistances, type StepCosts } from '../world/mapStructure';
import { isPublishedMap } from '../world/playerMaps';
import { getWorldMap, type WorldMapDefinition, type WorldMapId } from '../worldMap';
import { RAID_CONTRACTS, type RaidContract } from './contracts';
import {
  forgetStandingBoards,
  secondStandingJob,
  NEAR_JOB_TOP_WILD_LEVEL,
  NEAR_JOBS,
  standingOffers,
  type StandingBoardProgress,
} from './standingBoard';

/**
 * A save's first jobs are walked, not only placed: the first-hour playtest of
 * 2 Dec 2026 lost both its second raids on the road from a near case to the one
 * far exit that banked it, through level 6-8 woods. This walks every near job
 * as its compass leads - the front door, each stop nearest first, then the exit
 * that banks it - and asks every tile of every cheapest road, by the compass's
 * walk and by the fewest steps (a walker may take any of them, `aheadOnWalk`),
 * whether its grass is above a fresh team, or a guard above one reaches it: the
 * first-hour playtest of 3 Dec 2026 lost three raids out of three to the level
 * 9 Doduo on the Apple Cart at ORCHARD TERRACES, whose reach the SEALED
 * DISPATCH's road to PICKERS' PATH walked through.
 */

const SEEDS = Array.from({ length: 60 }, (_, index) => Math.imul(index + 1, 0x9e3779b1) >>> 0);

/**
 * A save on its near jobs, told what a survey stake is or not: a new save has
 * not been, and is dealt a dispatch first (`FIRST_JOB_TEMPLATES`) - the SEALED
 * DISPATCH from THE CROSSING to TAILRACE PATH that both playtest runs met.
 */
const progressAt = (banked: number, toldOfStakes: boolean): StandingBoardProgress => ({
  completedContracts: RAID_CONTRACTS.map((contract) => contract.id),
  standingContractsBanked: banked,
  defeatedBosses: [],
  workshopUpgrades: [],
  unlockedInsertions: [],
  reachedInsertions: [],
  firstWordsHeard: toldOfStakes ? ['stakes'] : [],
});

/** Every job a near board offers: the board's, and the second job beside each (`secondStandingJob`). */
function nearJobs(seed: number, progress: StandingBoardProgress): readonly RaidContract[] {
  return standingOffers(seed, progress).flatMap((contract) => {
    const second = secondStandingJob(contract, progress);
    return second ? [contract, second] : [contract];
  });
}

interface Walked {
  readonly map: WorldMapDefinition;
  readonly hot: Uint8Array;
  /** The compass's walk, and the fewest steps: the road a player who reads the map rather than the needle takes. */
  readonly walks: readonly StepCosts[];
}

const walkedMaps = new Map<WorldMapId, Walked>();

/** Grass above a fresh team, and every tile a guard above one comes at the player from. */
function tooHot(map: WorldMapDefinition): Uint8Array {
  const width = map.collision[0]?.length ?? 0;
  const hot = wildAbove(map, NEAR_JOB_TOP_WILD_LEVEL);
  const isBlocked = ({ x, y }: GridPosition): boolean => map.collision[y]?.[x] ?? true;
  for (const guard of map.entities.filter((entity) => entity.guards && (entity.wildLevel ?? Infinity) > NEAR_JOB_TOP_WILD_LEVEL)) {
    for (const { x, y } of guardReach(guard.position, isBlocked)) {
      hot[y * width + x] = 1;
    }
  }
  return hot;
}

/** The map as the board deals on it: walked by a raid that brought nothing, so a boulder is a wall. */
function walked(mapId: WorldMapId): Walked {
  let known = walkedMaps.get(mapId);
  if (!known) {
    const raw = getWorldMap(mapId);
    const fixed = new Set(
      raw.entities.filter((entity) => entity.boulder || entity.barrier).map(({ position }) => `${position.x},${position.y}`),
    );
    const map = { ...raw, collision: raw.collision.map((row, y) => row.map((solid, x) => solid || fixed.has(`${x},${y}`))) };
    known = {
      map,
      hot: tooHot(map),
      walks: [
        compassStepCosts(map.tallGrass, map.collision[0]?.length ?? 0),
        { width: map.collision[0]?.length ?? 0, costs: new Uint8Array(map.collision.length * (map.collision[0]?.length ?? 0)).fill(1) },
      ],
    };
    walkedMaps.set(mapId, known);
  }
  return known;
}

/** A tile of hot grass on some cheapest road from `from` to `to`, by either walk, if there is one. */
function hotTileOnRoad({ map, hot, walks }: Walked, from: GridPosition, to: GridPosition): GridPosition | undefined {
  for (const costs of walks) {
    const tile = hotTileOnWalk(map, hot, costs, from, to);
    if (tile) {
      return tile;
    }
  }
  return undefined;
}

function hotTileOnWalk(
  map: WorldMapDefinition,
  hot: Uint8Array,
  costs: StepCosts,
  from: GridPosition,
  to: GridPosition,
): GridPosition | undefined {
  const width = map.collision[0]?.length ?? 0;
  // `routeDistances` prices the walk from each tile in to its start.
  const inToFrom = routeDistances(map.collision, from, costs, map.links);
  const inToTo = routeDistances(map.collision, to, costs, map.links);
  const whole = inToTo[from.y][from.x];
  expect(whole, `a road from ${from.x},${from.y} to ${to.x},${to.y}`).toBeGreaterThanOrEqual(0);
  const price = (x: number, y: number): number => costs.costs[y * width + x];
  for (let y = 0; y < map.collision.length; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (hot[y * width + x] !== 1 || inToFrom[y][x] < 0 || inToTo[y][x] < 0) {
        continue;
      }
      // The walk out from `from` to here prices the same ground as the walk in, ends swapped.
      const outTo = inToFrom[y][x] - price(from.x, from.y) + price(x, y);
      if (outTo + inToTo[y][x] === whole) {
        return { x, y };
      }
    }
  }
  return undefined;
}

beforeEach(() => forgetStandingBoards());

describe("a save's first jobs walk only grass a fresh team can", () => {
  it("counts the Apple Cart's Doduo, above a fresh team's level, whose reach every new save's second job walked into", () => {
    const { map, hot } = walked('greystone-vale');
    const width = map.collision[0]?.length ?? 0;
    const doduo = map.entities.find((entity) => entity.guards?.name === 'Apple Cart');
    expect(doduo?.wildLevel).toBeGreaterThan(NEAR_JOB_TOP_WILD_LEVEL);
    // The tile the playtest's driver was charged on, between the store wall and the cart.
    expect(hot[204 * width + 223]).toBe(1);
  });

  it('keeps the road to every stop, and on to the exit that banks it, to grass no higher than a fresh starter and one', () => {
    const faults: string[] = [];
    let walkedJobs = 0;
    for (const seed of SEEDS) {
      for (const [banked, toldOfStakes] of Array.from({ length: NEAR_JOBS }, (_, round) => [[round, true], [round, false]] as const).flat()) {
        for (const contract of nearJobs(seed, progressAt(banked, toldOfStakes))) {
          if (contract.sealedBehind || isPublishedMap(contract.mapId)) {
            continue;
          }
          const ground = walked(contract.mapId);
          let here = frontDoorFor(contract.mapId)!.position;
          const outstanding = contract.markers.map((marker) => marker.position);
          // Nearest first by walk, as the compass leads (`WorldScene.contractTarget`).
          while (outstanding.length > 0) {
            const steps = stepDistances(ground.map.collision, here, undefined, ground.map.links);
            outstanding.sort((a, b) => steps[a.y][a.x] - steps[b.y][b.x]);
            const next = outstanding.shift()!;
            const hot = hotTileOnRoad(ground, here, next);
            if (hot) {
              faults.push(`${contract.id} ${contract.name}: ${here.x},${here.y} to stop ${next.x},${next.y} crosses ${hot.x},${hot.y}`);
            }
            here = next;
          }
          const exits = extractionPointsOn(contract.mapId).filter((exit) => !isBarredExit(exit));
          const steps = stepDistances(ground.map.collision, here, undefined, ground.map.links);
          const exit = contract.requiredExitLabel
            ? exits.find((point) => point.label === contract.requiredExitLabel)!
            : exits
                .filter((point) => steps[point.position.y][point.position.x] >= 0)
                .sort((a, b) => steps[a.position.y][a.position.x] - steps[b.position.y][b.position.x])[0];
          const hot = hotTileOnRoad(ground, here, exit.position);
          if (hot) {
            faults.push(`${contract.id} ${contract.name}: ${here.x},${here.y} out by ${exit.label} crosses ${hot.x},${hot.y}`);
          }
          walkedJobs += 1;
        }
      }
    }
    expect(faults).toEqual([]);
    expect(walkedJobs).toBeGreaterThan(SEEDS.length);
  });
});
