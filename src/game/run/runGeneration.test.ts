import { describe, expect, it } from 'vitest';
import { isExtractionAvailable, type ExtractionPoint } from '../world/extractionPoints';
import { gateBossIds, gateKeys, gatesForMap, NIGHT_KEY, WORLD_GATES, type BossGate } from '../world/gates';
import { BUILT_IN_MAP_IDS, getWorldMap, WORLD_MAP_NAMES, WORLD_MAPS, type BuiltInMapId, type WorldMapId } from '../worldMap';
import type { GridPosition } from '../movement/gridMovement';
import { isStakeTrail, type WorldLoot } from '../world/loot';
import { stepDistances } from '../world/mapStructure';
import { playerLinks } from '../world/sailing';
import { districtAt, districtsForMap } from '../world/districts';
import { isPlayerMapId } from '../world/mapFile';
import { RunManager } from './RunManager';
import { RAID_DURATION_MS } from './raidClock';
import { MAX_PENDING_RECOVERY_MS } from '../hub/recovery';
import { createActiveRunSession } from './RunSession';
import { FIRST_CONTRACT, RAID_CONTRACTS } from '../objectives';
import {
  availableInsertionIds,
  frontDoorFor,
  BEACON_EXIT_LABEL,
  generateRunPlan,
  insertionAt,
  isDropInPoint,
  landingPlace,
  RUN_GENERATION_BOUNDS,
  RUN_INSERTIONS,
  type RunInsertionId,
  type RunPlan,
  requireInsertion,
} from './runGeneration';

const seeds = [1, 27, 999_999];
const insertionIds = Object.keys(RUN_INSERTIONS) as RunInsertionId[];
/** The roadmap found the vanishing-exit defect by sampling this many runs. */
const SAMPLED_RUNS = 500;
/**
 * The ways out each sampled raid offered, by landing and then by seed from 0 to
 * `SAMPLED_RUNS`. Two sweeps below ask about the same raids, and making five
 * hundred of them from every landing is nearly all that either costs, so whichever
 * asks first makes them and this is what is kept for the next.
 */
const exitsOffered = new Map<RunInsertionId, readonly (readonly ExtractionPoint[])[]>();
function sampleRaids(insertionId: RunInsertionId, each?: (seed: number, plan: RunPlan) => void): readonly (readonly ExtractionPoint[])[] {
  const offered = Array.from({ length: SAMPLED_RUNS + 1 }, (_, seed) => {
    const plan = generateRunPlan(seed, undefined, insertionId);
    each?.(seed, plan);
    return plan.extractionPoints;
  });
  exitsOffered.set(insertionId, offered);
  return offered;
}
/** Every gate on every map open: the most of the world a raid could walk. */
// Every keeper on every map the game ships, a map file's own doors among them.
const EVERY_BOSS = gateBossIds(BUILT_IN_MAP_IDS.flatMap((mapId) => gatesForMap(mapId)));

/**
 * Every tile a player can walk to from a starting tile, following warps between
 * maps. Signs block movement exactly as they do in WorldScene; trainers do not,
 * because a trainer standing in a corridor can be defeated and walked past.
 */
function walkableFrom(
  mapId: WorldMapId,
  position: GridPosition,
  defeatedBosses: readonly string[] = [],
): ReadonlySet<string> {
  const visited = new Set<string>();
  // Each map's figures as a set of tiles, built once per map rather than
  // searched once per tile walked.
  const standing = new Map<WorldMapId, ReadonlySet<string>>();
  const figuresOn = (currentMapId: WorldMapId, map: ReturnType<typeof getWorldMap>): ReadonlySet<string> => {
    // A Strength boulder is pushed aside and a rock barrier lifts once its
    // switches are thrown (`world/switches.ts`), so neither shuts a way out
    // for good - as the structure rules read them (`mapStructure.testkit.ts`).
    const known =
      standing.get(currentMapId) ??
      new Set(
        map.entities
          .filter((entity) => !entity.boulder && !entity.barrier)
          .map((entity) => tileKey(entity.position)),
      );
    standing.set(currentMapId, known);
    return known;
  };
  const pending: { mapId: WorldMapId; position: GridPosition }[] = [{ mapId, position }];
  while (pending.length > 0) {
    const { mapId: currentMapId, position: tile } = pending.pop()!;
    const map = getWorldMap(currentMapId, defeatedBosses);
    const key = `${currentMapId}:${tileKey(tile)}`;
    if (
      visited.has(key) ||
      tile.x < 0 ||
      tile.y < 0 ||
      tile.x >= map.width ||
      tile.y >= map.height ||
      map.collision[tile.y][tile.x] ||
      figuresOn(currentMapId, map).has(tileKey(tile))
    ) {
      continue;
    }
    visited.add(key);
    const warp = map.warps.find((candidate) => candidate.source.x === tile.x && candidate.source.y === tile.y);
    if (warp) {
      pending.push({ mapId: warp.destinationMapId, position: warp.destination });
    }
    // A boat takes the player from its jetty to the one at its other end.
    for (const sailing of map.sailings ?? []) {
      for (const [near, far] of [[0, 1], [1, 0]] as const) {
        if (sailing.ends[near].landing.x === tile.x && sailing.ends[near].landing.y === tile.y) {
          pending.push({ mapId: currentMapId, position: sailing.ends[far].landing });
        }
      }
    }
    // And a lift from any floor it stops at to every other (`world/lifts.ts`),
    // running, as a barrier stands open.
    for (const lift of map.lifts ?? []) {
      if (lift.stops.some((stop) => stop.landing.x === tile.x && stop.landing.y === tile.y)) {
        pending.push(...lift.stops.map((stop) => ({ mapId: currentMapId, position: stop.landing })));
      }
    }
    for (const step of [
      { x: tile.x + 1, y: tile.y },
      { x: tile.x - 1, y: tile.y },
      { x: tile.x, y: tile.y + 1 },
      { x: tile.x, y: tile.y - 1 },
    ]) {
      pending.push({ mapId: currentMapId, position: step });
    }
  }
  return visited;
}

function isOpenAtStart(point: ExtractionPoint): boolean {
  return isExtractionAvailable(point, 0, new Set());
}

function tileKey(position: { x: number; y: number }): string {
  return `${position.x},${position.y}`;
}

function expectValidTile(mapId: WorldMapId, position: { x: number; y: number }): void {
  const map = getWorldMap(mapId);
  const warps = new Set(map.warps.map((warp) => tileKey(warp.source)));
  expect(position.x).toBeGreaterThanOrEqual(0);
  expect(position.y).toBeGreaterThanOrEqual(0);
  expect(position.x).toBeLessThan(map.width);
  expect(position.y).toBeLessThan(map.height);
  expect(map.collision[position.y][position.x]).toBe(false);
  expect(warps.has(tileKey(position))).toBe(false);
}

describe('run generation', () => {
  it('is deterministic for a seed and varies across seeds', () => {
    expect(generateRunPlan(12345)).toEqual(generateRunPlan(12345));
    expect(generateRunPlan(12345)).not.toEqual(generateRunPlan(54321));
  });

  it('adds Brock beacon as one late exit on the landing of every map', () => {
    for (const insertionId of insertionIds) {
      const insertion = requireInsertion(insertionId);
      const plain = generateRunPlan(27, undefined, insertionId);
      const plan = generateRunPlan(27, undefined, insertionId, undefined, undefined, [], { beaconUnlockAtMs: 150_000 });
      const beacons = plan.extractionPoints.filter((point) => point.label === BEACON_EXIT_LABEL);

      expect(plain.extractionPoints.some((point) => point.label === BEACON_EXIT_LABEL)).toBe(false);
      expect(beacons).toHaveLength(1);
      expect(beacons[0]).toMatchObject({ mapId: insertion.mapId, position: insertion.position });
      // It opens late and on the clock alone: nothing in the raid can open it early.
      expect(isExtractionAvailable(beacons[0], 149_999, new Set())).toBe(false);
      expect(isExtractionAvailable(beacons[0], 150_000, new Set())).toBe(true);
      // The beacon is extra. It takes no authored exit's place and spends no
      // randomness, so the same seed is the same raid with or without it.
      expect(plan.extractionPoints.filter((point) => point.label !== BEACON_EXIT_LABEL))
        .toEqual(plain.extractionPoints);
      expect({ ...plan, extractionPoints: [] }).toEqual({ ...plain, extractionPoints: [] });
    }
  });

  it('never stacks the beacon on a tile that is already an exit or a contract stop', () => {
    for (const insertionId of insertionIds) {
      const insertion = requireInsertion(insertionId);
      const plan = generateRunPlan(1, undefined, insertionId, undefined, undefined, [], { beaconUnlockAtMs: 1 });
      const onLanding = plan.extractionPoints.filter(
        (point) =>
          point.mapId === insertion.mapId &&
          point.position.x === insertion.position.x &&
          point.position.y === insertion.position.y,
      );
      expect(onLanding).toHaveLength(1);
      for (const contract of RAID_CONTRACTS.filter(({ mapId }) => mapId === insertion.mapId)) {
        for (const marker of contract.markers) {
          expect(marker.position).not.toEqual(insertion.position);
        }
      }
    }
  });

  it('gives sessions a reproducible runtime stream derived from the plan seed', () => {
    const plan = generateRunPlan(12345);
    const first = createActiveRunSession(new RunManager(), {}, {}, [], [], undefined, plan);
    const second = createActiveRunSession(new RunManager(), {}, {}, [], [], undefined, plan);

    expect(first.seed).toBe(plan.seed);
    expect([first.rng!.next(), first.rng!.next()]).toEqual([second.rng!.next(), second.rng!.next()]);
  });

  /**
   * Field loot is a faucet, and a faucet on the same tiles every raid is a
   * route the player memorises once and walks for ever. The authored table is
   * only the pool: each raid draws which of it is live and where it lies, so
   * what is on the ground has to be found again. Held here because the design
   * review of the supply economy read the authored table and took it for what
   * the player sees.
   */
  it.each(insertionIds)('never lays the same loot on the same tiles raid after raid: %s', (insertionId) => {
    {
      const insertion = requireInsertion(insertionId);
      const mapId = insertion.mapId;
      // Only the ordinary pool this landing can reach: a piece with its own
      // `chance` is rolled separately and so is neither part of the
      // half-the-pool floor nor able to crowd a supply out of it, and a piece
      // in a place behind a shut door - Ember Isle's hoard, past Misty - is not
      // laid from here at all.
      const shut = getWorldMap(mapId);
      const walk = stepDistances(shut.collision, insertion.position, undefined, playerLinks(shut));
      const reached = (district: string): boolean =>
        (districtsForMap(mapId).find((one) => one.id === district)?.areas ?? []).some((area) =>
          Array.from({ length: area.width * area.height }).some(
            (_, cell) => (walk[area.y + Math.floor(cell / area.width)]?.[area.x + (cell % area.width)] ?? -1) >= 0,
          ),
        );
      // Nor is a piece whose own spot is out of reach: a piece is laid at the
      // density its map was drawn with, never piled onto what is open.
      const layable = (item: WorldLoot): boolean =>
        !isPlayerMapId(mapId) && item.district !== undefined
          ? reached(item.district)
          : (walk[item.position.y]?.[item.position.x] ?? -1) >= 0;
      // A secret's nook is laid by its secret, never from the pool (`world/secrets.ts`).
      const pool = shut.loot.filter(
        (item) => item.secret === undefined && item.chance === undefined && layable(item),
      );
      const rare = getWorldMap(mapId).loot.filter((item) => item.chance !== undefined);
      const rareSeen = new Map<string, number>();
      const layouts = new Map<string, number>();
      const liveCounts = new Set<number>();
      const rareIds = new Set(rare.map(({ id }) => id));
      const poolIds = new Set(getWorldMap(mapId).loot.map(({ id }) => id));
      // Every raid's faults, gathered and asked about once: five hundred raids
      // of twenty-odd pieces is ten thousand assertions a landing otherwise,
      // and the bookkeeping of that many was most of what this test cost.
      const faults: string[] = [];
      sampleRaids(insertionId, (seed, plan) => {
        if (seed === SAMPLED_RUNS) {
          return;
        }
        // The raid's own stake is no part of the map's pool (`world/raidStake.ts`).
        const loot = plan.loot[mapId].filter((item) => !isStakeTrail(item));
        loot
          .filter((item) => rareIds.has(item.id))
          .forEach((item) => rareSeen.set(item.id, (rareSeen.get(item.id) ?? 0) + 1));
        liveCounts.add(loot.filter((item) => !rareIds.has(item.id)).length);
        // Only the map's own pool is ever drawn from, each entry at most once.
        if (new Set(loot.map((item) => item.id)).size !== loot.length) {
          faults.push(`seed ${seed}: a piece laid twice`);
        }
        loot
          .filter((item) => !poolIds.has(item.id))
          .forEach((item) => faults.push(`seed ${seed}: ${item.id} is not in the pool`));
        const layout = loot.map((item) => `${item.id}@${tileKey(item.position)}`).sort().join('|');
        layouts.set(layout, (layouts.get(layout) ?? 0) + 1);
      });
      expect(faults).toEqual([]);
      // How much is live varies, from half the pool to all of it... Never
      // outside those two, and reaching to within a few of each: asking for
      // every one of seventy-odd counts to turn up in five hundred raids was a
      // roll, and a new rare piece anywhere on the map moved the stream and
      // lost it (TM28 Dig and TM09 Bullet Seed in Millbrook, #924). Missing the
      // top four counts in five hundred raids by fair rolls is one in 10^11.
      const half = Math.ceil(pool.length / 2);
      const counts = [...liveCounts].sort((a, b) => a - b);
      const ends = { fewest: counts[0], most: counts[counts.length - 1] };
      expect(counts.filter((count) => count < half || count > pool.length)).toEqual([]);
      expect(ends.fewest - half, `fewest live ${ends.fewest} of ${pool.length}`).toBeLessThan(4);
      expect(pool.length - ends.most, `most live ${ends.most} of ${pool.length}`).toBeLessThan(4);
      // ...a rare piece is neither guaranteed nor a formality: where this raid
      // can reach the place it belongs to, it lies on the ground about as often
      // as it is authored to and never every raid; where it cannot - the Water
      // Stone is on a headland behind a keeper, and this asks with every gate
      // shut - it is not laid at all rather than re-seated somewhere it does
      // not belong. See `WorldLoot.district`.
      for (const item of rare) {
        const share = (rareSeen.get(item.id) ?? 0) / SAMPLED_RUNS;
        const unseenFairly = share === 0 && (item.district !== undefined || !layable(item));
        const verdict = unseenFairly
          ? 'out of reach from here'
          : share > 0 && share < item.chance! * 2
            ? 'within twice its rate'
            : share;
        expect(`${item.id}: ${verdict}`).toBe(
          `${item.id}: ${unseenFairly ? 'out of reach from here' : 'within twice its rate'}`,
        );
      }
      // ...and no one layout is what a player can expect to find twice - where
      // there is a pool to lay out. A landing in a pocket behind a shut gate
      // (The Far Bank, The Ridge) is drawn with one spot or none, and lays that
      // and no more: it once had the whole map's pool piled onto it instead.
      if (pool.length < 2) {
        return;
      }
      const commonest = Math.max(...layouts.values());
      expect(`${insertionId}: commonest layout in ${commonest} of ${SAMPLED_RUNS} raids`).toBe(
        `${insertionId}: commonest layout in ${Math.min(commonest, SAMPLED_RUNS / 50)} of ${SAMPLED_RUNS} raids`,
      );
    }
  // Sixty seconds rather than the default thirty: this samples five hundred
  // raids on four maps, two of which are 64x72, and `generateLoot` shuffles
  // every walkable tile of every map for each of them. It ran at about twenty
  // seconds alone and timed out under a loaded four-worker suite, which is the
  // second test in this repo to meet that wall (see `hunterFlee.test.ts`).
  }, 60_000);

  it('keeps generated loot, trainers, and extraction points on valid tiles', () => {
    for (const seed of seeds) {
      const plan = generateRunPlan(seed, undefined, 'floodplain-relay', FIRST_CONTRACT);
      expectValidTile(plan.insertion.mapId, plan.insertion.position);
      plan.contract!.markers.forEach((marker) => expectValidTile(plan.contract!.mapId, marker.position));
      for (const [mapId, loot] of Object.entries(plan.loot) as [WorldMapId, typeof plan.loot[WorldMapId]][]) {
        loot.forEach((item) => expectValidTile(mapId, item.position));
      }
      plan.trainers.forEach((trainer) => expectValidTile(trainer.mapId, trainer.position));
      plan.extractionPoints.forEach((point) => expectValidTile(point.mapId, point.position));
      expect(plan.trainers.map((trainer) => `${trainer.mapId}:${tileKey(trainer.position)}`)).not.toContain(
        `${plan.insertion.mapId}:${tileKey(plan.insertion.position)}`,
      );
      expect(plan.loot[plan.insertion.mapId].map((loot) => tileKey(loot.position))).not.toContain(
        tileKey(plan.insertion.position),
      );
    }
  });

  it('never seats loot or a trainer on ground something is drawn over', () => {
    // A tip, a roof's back edge or an arch's span is drawn above whatever
    // stands under it, so a piece seated there is a piece nobody sees.
    const underCanopy = (mapId: WorldMapId, position: { x: number; y: number }): boolean =>
      getWorldMap(mapId).layers.canopy.tiles[position.y][position.x] >= 0;
    const hidden: string[] = [];
    for (const seed of seeds) {
      const plan = generateRunPlan(seed, undefined, 'floodplain-relay', FIRST_CONTRACT);
      for (const [mapId, loot] of Object.entries(plan.loot) as [WorldMapId, typeof plan.loot[WorldMapId]][]) {
        loot
          .filter((item) => underCanopy(mapId, item.position))
          .forEach((item) => hidden.push(`${mapId} ${item.itemId} at ${tileKey(item.position)}`));
      }
      plan.trainers
        .filter((trainer) => underCanopy(trainer.mapId, trainer.position))
        .forEach((trainer) => hidden.push(`${trainer.mapId} ${trainer.trainer.id} at ${tileKey(trainer.position)}`));
    }
    expect(hidden).toEqual([]);
  });

  it('always supplies encounters and an exit that is open the second a raid starts', () => {
    for (const insertionId of insertionIds) {
      for (const seed of seeds) {
        const plan = generateRunPlan(seed, undefined, insertionId);
        expect(Object.values(plan.encounters).some((table) => (table?.entries.length ?? 0) > 0)).toBe(true);
        expect(plan.extractionPoints.filter(isOpenAtStart).length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  /**
   * Randomised exit *existence* used to leave 89 of 500 town-square runs with a
   * single gate, which is the opposite of the several-exits-under-different-
   * conditions the product direction promises. The guarantee is now structural:
   * two or more exits, all of them walkable from the insertion, at least one
   * open immediately and at least one that has to be earned or waited for.
   *
   * A boss-held gate makes "walkable" a question with two answers. An exit behind
   * a shut gate is still offered - the boss can be beaten and the door walked
   * through in this same raid, and an exit seen across a fence is the reason to
   * try - so every offered exit is held to the map with its doors open, the
   * night's among them (a night track is a door the hour opens, and the Moor
   * Chapel's ways out are behind one). The exit promised open from the first
   * second is held to the map as it stands.
   */
  it.each(insertionIds)('never generates a run with one exit, and every offered exit can be walked to: %s', (insertionId) => {
    {
      const insertion = requireInsertion(insertionId);
      const walkable = walkableFrom(insertion.mapId, insertion.position, [...EVERY_BOSS, NIGHT_KEY]);
      const walkableNow = walkableFrom(insertion.mapId, insertion.position);
      const offered = exitsOffered.get(insertionId) ?? sampleRaids(insertionId);
      for (let seed = 1; seed <= SAMPLED_RUNS; seed += 1) {
        const extractionPoints = offered[seed];

        expect(extractionPoints.length).toBeGreaterThanOrEqual(2);
        for (const point of extractionPoints) {
          expect(walkable.has(`${point.mapId}:${tileKey(point.position)}`)).toBe(true);
        }
        expect(
          extractionPoints.some(
            (point) =>
              isOpenAtStart(point) && walkableNow.has(`${point.mapId}:${tileKey(point.position)}`),
          ),
        ).toBe(true);
        expect(extractionPoints.some((point) => !isOpenAtStart(point))).toBe(true);
      }
    }
  });

  /**
   * The promise of an exit open from the first second is kept by forcing one
   * open - but only where the map has not already authored one. It used to
   * force the first exit with no authored requirement regardless, which on
   * three maps out of four is the timed one: the Mill Stair, the Route Outpost
   * and the Forest Clearing read EXTRACT OPEN at 0:00 on every seed, under town
   * signs that say they open later, and a playtest driver told to wait for one
   * never waited.
   */
  it('leaves a timed exit timed wherever the map already has one that is always open', () => {
    const timed: Readonly<Record<string, string>> = {
      'town-square': 'MILL STAIR',
      'route-1': 'ROUTE OUTPOST',
      'viridian-forest': 'FOREST CLEARING',
    };
    for (const [insertionId, label] of Object.entries(timed)) {
      for (let seed = 1; seed <= SAMPLED_RUNS; seed += 1) {
        const { extractionPoints } = generateRunPlan(seed, undefined, insertionId as RunInsertionId);
        const exit = extractionPoints.find((point) => point.label === label)!;
        expect(`${label} seed ${seed}: ${isOpenAtStart(exit) ? 'open at the start' : 'timed'}`).toBe(
          `${label} seed ${seed}: timed`,
        );
      }
    }
  });

  it('puts the first contract and its map on a raid the default insertion can complete', () => {
    const plan = generateRunPlan(2024, undefined, 'floodplain-relay', FIRST_CONTRACT);
    const walkable = walkableFrom(plan.insertion.mapId, plan.insertion.position);

    expect(plan.insertion.id).toBe('floodplain-relay');
    expect(plan.contract?.mapId).toBe('floodplain-relay');
    for (const marker of plan.contract!.markers) {
      expect(walkable.has(`${plan.contract!.mapId}:${tileKey(marker.position)}`)).toBe(true);
    }
    // The Floodplain has doors now, so "every landmark from the front door" is
    // no longer one question. The ranger station opens the home bank's own exit
    // and has to be walkable today; the supply vault is behind two bosses and
    // must *not* be, or the doors seal nothing; and with every door open no
    // landmark may be left walled off for good.
    const reached = (from: ReadonlySet<string>, id: string): boolean => {
      const poi = WORLD_MAPS['floodplain-relay'].pois.find((candidate) => candidate.id === id)!;
      return from.has(`floodplain-relay:${tileKey(poi.position)}`);
    };
    expect(reached(walkable, 'floodplain-ranger-radio')).toBe(true);
    expect(reached(walkable, 'floodplain-supply-vault')).toBe(false);

    // Every door, not every boss: one of this map's is a field-move door, and
    // "with every door open" has to mean the same thing to it.
    const everyDoorOpen = walkableFrom(
      plan.insertion.mapId,
      plan.insertion.position,
      gateKeys(gatesForMap('floodplain-relay')),
    );
    for (const poi of WORLD_MAPS['floodplain-relay'].pois) {
      expect(`${poi.label} reachable with every door open: ${reached(everyDoorOpen, poi.id)}`).toBe(
        `${poi.label} reachable with every door open: true`,
      );
    }
  });

  it('refuses to attach a contract to a raid that starts on another map', () => {
    expect(generateRunPlan(7, undefined, 'town-square', FIRST_CONTRACT).contract).toBeUndefined();
    expect(generateRunPlan(7, undefined, 'floodplain-relay', FIRST_CONTRACT).contract).toBeDefined();
  });

  /**
   * Every contract, on its own map, from its own insertion. A contract whose
   * marker the generator rolled a supply crate onto would be unreachable in
   * exactly the raid it is the point of.
   */
  it('carries every contract on its own map and reserves each of its stops', () => {
    for (const contract of RAID_CONTRACTS) {
      const insertionId = Object.values(RUN_INSERTIONS).find(
        (insertion) => insertion.mapId === contract.mapId,
      )!.id;
      for (const seed of seeds) {
        const plan = generateRunPlan(seed, undefined, insertionId, contract);
        expect(plan.contract?.id).toBe(contract.id);
        const walkable = walkableFrom(plan.insertion.mapId, plan.insertion.position);
        const taken = new Set([
          ...plan.loot[contract.mapId].map((item) => tileKey(item.position)),
          ...plan.trainers.filter((t) => t.mapId === contract.mapId).map((t) => tileKey(t.position)),
        ]);
        for (const marker of contract.markers) {
          expect(`${contract.id} ${marker.id}: ${walkable.has(`${contract.mapId}:${tileKey(marker.position)}`) ? 'reachable' : 'unreachable'}, ${taken.has(tileKey(marker.position)) ? 'occupied' : 'clear'}`)
            .toBe(`${contract.id} ${marker.id}: reachable, clear`);
        }
      }
    }
  });

  it('keeps encounter, extraction, and hunter values within configured bounds', () => {
    for (const seed of seeds) {
      const plan = generateRunPlan(seed);
      for (const [mapId, table] of Object.entries(plan.encounters) as [WorldMapId, NonNullable<typeof plan.encounters[WorldMapId]>][]) {
        const baseTable = getWorldMap(mapId).encounters;
        if (!baseTable) {
          throw new Error(`Missing base encounters for ${mapId}.`);
        }
        const baseEntries = baseTable.entries;
        expect(table.stepEncounterRate).toBeGreaterThanOrEqual(RUN_GENERATION_BOUNDS.encounterRateMinimum);
        expect(table.stepEncounterRate).toBeLessThanOrEqual(RUN_GENERATION_BOUNDS.encounterRateMaximum);
        table.entries.forEach((entry, index) => {
          const base = baseEntries[index];
          expect(Math.abs(entry.minLevel - base.minLevel)).toBeLessThanOrEqual(RUN_GENERATION_BOUNDS.encounterLevelVariance);
          expect(Math.abs(entry.maxLevel - base.maxLevel)).toBeLessThanOrEqual(RUN_GENERATION_BOUNDS.encounterLevelVariance);
          expect(entry.minLevel).toBeGreaterThanOrEqual(1);
        });
      }
      plan.extractionPoints.forEach((point) => {
        expect(point.unlockAtMs).toBeGreaterThanOrEqual(RUN_GENERATION_BOUNDS.extractionUnlockMinimumMs);
        expect(point.unlockAtMs).toBeLessThanOrEqual(RUN_GENERATION_BOUNDS.extractionUnlockMaximumMs);
      });
      expect(plan.hunter.spawnDelayMs).toBeGreaterThanOrEqual(RUN_GENERATION_BOUNDS.hunterSpawnDelayMinimumMs);
      expect(plan.hunter.spawnDelayMs).toBeLessThanOrEqual(RUN_GENERATION_BOUNDS.hunterSpawnDelayMaximumMs);
      expect(plan.hunter.aggressionStepsPerPlayerStep).toBeGreaterThanOrEqual(RUN_GENERATION_BOUNDS.hunterAggressionMinimum);
      expect(plan.hunter.aggressionStepsPerPlayerStep).toBeLessThanOrEqual(RUN_GENERATION_BOUNDS.hunterAggressionMaximum);
      expect(plan.hunter.teamTierOffset).toBeGreaterThanOrEqual(RUN_GENERATION_BOUNDS.hunterTeamTierMinimum);
      expect(plan.hunter.teamTierOffset).toBeLessThanOrEqual(RUN_GENERATION_BOUNDS.hunterTeamTierMaximum);
    }
  });

  /**
   * A shut gate cuts the insertion's own map in two, so "on this map" stopped
   * meaning "somewhere this raid can walk". Loot rolled behind a door the player
   * has not opened is loot the raid was promised and cannot have.
   */
  describe('with a boss-held gate on the map', () => {
    // The proving-ground boss gate, whose key is the boss's own id.
    const gate = WORLD_GATES[0] as BossGate;
    const gatedInsertions = insertionIds.filter(
      (id) => requireInsertion(id).mapId === gate.mapId,
    );

    it('only ever rolls loot this raid can walk to, whichever side of the gate it starts', () => {
      for (const insertionId of gatedInsertions) {
        const insertion = requireInsertion(insertionId);
        for (const defeatedBosses of [[], [gate.bossId]]) {
          const walkable = walkableFrom(insertion.mapId, insertion.position, defeatedBosses);
          for (let seed = 1; seed <= 100; seed += 1) {
            const plan = generateRunPlan(seed, undefined, insertionId, undefined, undefined, defeatedBosses);
            for (const loot of plan.loot[insertion.mapId]) {
              expect(
                `${insertionId} seed ${seed}: loot at ${tileKey(loot.position)} ${walkable.has(`${insertion.mapId}:${tileKey(loot.position)}`) ? 'reachable' : 'sealed off'}`,
              ).toBe(`${insertionId} seed ${seed}: loot at ${tileKey(loot.position)} reachable`);
            }
          }
        }
      }
    });

    it('promises an exit that is open at once on this side of the gate', () => {
      for (const insertionId of gatedInsertions) {
        const insertion = requireInsertion(insertionId);
        const walkable = walkableFrom(insertion.mapId, insertion.position);
        for (let seed = 1; seed <= 100; seed += 1) {
          const { extractionPoints } = generateRunPlan(seed, undefined, insertionId);
          const open = extractionPoints.filter(
            (point) =>
              isOpenAtStart(point) && walkable.has(`${point.mapId}:${tileKey(point.position)}`),
          );
          expect(open.length).toBeGreaterThanOrEqual(1);
        }
      }
    });

    it('lists the exits on this side of the gate first, so nothing that names the first one names a sealed one', () => {
      // Only a raid sealed behind the gate sees the difference: every exit but
      // the Overlook's own is on the far side of the fence.
      const sealed = RUN_INSERTIONS['route-1-overlook'];
      const walkable = walkableFrom(sealed.mapId, sealed.position);
      const { extractionPoints } = generateRunPlan(3, undefined, 'route-1-overlook');
      const reachableFlags = extractionPoints
        .filter((point) => point.mapId === sealed.mapId)
        .map((point) => walkable.has(`${point.mapId}:${tileKey(point.position)}`));
      expect(reachableFlags[0]).toBe(true);
      expect(reachableFlags).toEqual([...reachableFlags].sort((a, b) => Number(b) - Number(a)));
      // With the gate open nothing is sealed, and the authored order stands.
      const open = generateRunPlan(3, undefined, 'route-1-overlook', undefined, undefined, [gate.bossId]);
      const authored = generateRunPlan(3, undefined, 'route-1', undefined, undefined, [gate.bossId]);
      expect(open.extractionPoints.map((point) => point.label))
        .toEqual(authored.extractionPoints.map((point) => point.label));
    });

    it('never rolls a cache onto a drop-in point, so reaching one is never spoken over', () => {
      // Gathered and asked once: a hundred raids from every landing against
      // every drop-in is sixty thousand assertions otherwise.
      const spokenOver: string[] = [];
      for (const insertionId of insertionIds) {
        for (let seed = 1; seed <= 100; seed += 1) {
          const plan = generateRunPlan(seed, undefined, insertionId, undefined, undefined, EVERY_BOSS);
          for (const dropIn of Object.values(RUN_INSERTIONS)) {
            // A vast map is laid only for a raid on itself (`LAZY_MAPS`).
            if ((plan.loot[dropIn.mapId] ?? []).some((loot) => tileKey(loot.position) === tileKey(dropIn.position))) {
              spokenOver.push(`${insertionId} seed ${seed}: loot on ${dropIn.id}`);
            }
          }
        }
      }
      expect(spokenOver).toEqual([]);
    });

    it('sends a boss into the raid until they are beaten, and never again', () => {
      const fresh = generateRunPlan(7, undefined, 'route-1');
      expect(fresh.defeatedBosses).toEqual([]);
      expect(fresh.trainers.some((trainer) => trainer.bossId === gate.bossId)).toBe(true);

      const after = generateRunPlan(7, undefined, 'route-1', undefined, undefined, [gate.bossId]);
      expect(after.defeatedBosses).toEqual([gate.bossId]);
      expect(after.trainers.some((trainer) => trainer.bossId === gate.bossId)).toBe(false);
      // Everyone who is not a boss is still there.
      expect(after.trainers.length).toBe(fresh.trainers.length - 1);
    });
  });

  describe('drop-in points', () => {
    it('offers what contracts unlocked plus what the player has walked to, in authored order', () => {
      expect(
        availableInsertionIds({ unlockedInsertions: ['floodplain-relay'], reachedInsertions: [] }),
      ).toEqual(['floodplain-relay']);
      expect(
        availableInsertionIds({
          unlockedInsertions: ['viridian-forest', 'floodplain-relay'],
          reachedInsertions: ['route-1-overlook', 'an-insertion-that-was-retired'],
        }),
      ).toEqual(['floodplain-relay', 'route-1-overlook', 'viridian-forest']);
    });

    it('gives every map exactly one front door, and calls every other insertion a drop-in', () => {
      for (const mapId of Object.keys(WORLD_MAPS) as WorldMapId[]) {
        const onMap = Object.values(RUN_INSERTIONS).filter((insertion) => insertion.mapId === mapId);
        expect(frontDoorFor(mapId)).toBe(onMap[0]);
        expect(onMap.filter((insertion) => !isDropInPoint(insertion))).toEqual([onMap[0]]);
      }
      expect(isDropInPoint(RUN_INSERTIONS['route-1-overlook'])).toBe(true);
    });

    it('finds the insertion a tile belongs to, and nothing on any other tile', () => {
      const overlook = RUN_INSERTIONS['route-1-overlook'];
      expect(insertionAt('route-1', overlook.position)).toBe(overlook);
      expect(insertionAt('pallet-town', overlook.position)).toBeUndefined();
      expect(insertionAt('route-1', { x: overlook.position.x, y: overlook.position.y + 1 }))
        .toBeUndefined();
    });

    it('never puts two insertions on one tile', () => {
      const tiles = Object.values(RUN_INSERTIONS).map(
        (insertion) => `${insertion.mapId}:${tileKey(insertion.position)}`,
      );
      expect(new Set(tiles).size).toBe(tiles.length);
    });
  });
});

describe('what a landing says of itself', () => {
  it('describes a finished place: no landing says its map is still being drawn', () => {
    // Greystone Vale's front door said "The rest of the vale is still being
    // drawn." on the drop-in screen long after every district of it was drawn
    // (the vale's playtest, B3): the first sentence a player reads about it.
    const stale = Object.values(RUN_INSERTIONS).filter((insertion) => /still being drawn/i.test(insertion.description));
    expect(stale.map((insertion) => insertion.id)).toEqual([]);
  });

  it('names every front door after its map, so choosing Pallet Town says Pallet Town (playtest 47)', () => {
    // Pallet's front door was "Town Square", so the drop-in list and the
    // contract board never named the town the game is called after while
    // Brock's errand sent the player to "THE QUARRY, Pallet Town".
    const named = (Object.keys(WORLD_MAP_NAMES) as BuiltInMapId[]).map((mapId) => ({
      mapId,
      door: frontDoorFor(mapId)?.label,
    }));
    expect(named).toEqual(
      (Object.keys(WORLD_MAP_NAMES) as BuiltInMapId[]).map((mapId) => ({ mapId, door: WORLD_MAP_NAMES[mapId] })),
    );
  });
});

describe('a raid the Pokemon Center cut short', () => {
  // Every authored timed exit is drawn against the full clock and is about how
  // long is left. Read against the elapsed clock alone, a raid cut short met
  // the islands' last boats home after it had ended, under captions counting
  // down to them (the vale's playtest, B1). At the deepest debt the Center can
  // book, each opens as far before the end as it was drawn to, or from the
  // first second.
  const shortest = RAID_DURATION_MS - MAX_PENDING_RECOVERY_MS;
  const landings = ['floodplain-relay', 'greystone-vale-cove-steps', 'greystone-vale-salvage-camp'] as RunInsertionId[];

  it.each(landings)('%s: every timed exit opens before the end, as far before it as drawn', (insertionId) => {
    const full = generateRunPlan(7, undefined, insertionId, undefined);
    const short = generateRunPlan(7, undefined, insertionId, undefined, undefined, [], { raidClockMs: shortest });
    expect(short.clockShortfallMs).toBe(MAX_PENDING_RECOVERY_MS);
    const timed = full.extractionPoints.filter((point) => point.requirement?.kind === 'elapsed');
    expect(timed.length).toBeGreaterThan(0);
    for (const point of timed) {
      const drawn = (point.requirement as { unlockAtMs: number }).unlockAtMs;
      const met = short.extractionPoints.find((each) => each.label === point.label)!;
      const opens = (met.requirement as { unlockAtMs: number }).unlockAtMs;
      expect(`${point.label} ${opens}`).toBe(`${point.label} ${Math.max(0, drawn - MAX_PENDING_RECOVERY_MS)}`);
      expect(met.unlockAtMs).toBe(opens);
      expect(opens).toBeLessThan(shortest);
    }
    // Nothing else about the raid moves: the same seed lays the same ground.
    expect(short.loot).toEqual(full.loot);
    expect(short.hunter).toEqual(full.hunter);
  });
});

describe("Greystone Vale's landings", () => {
  it('are each called by the place they drop you among the others at the rim', () => {
    // The rim read "JUMP IN AT GREYSTONE VALE" beside "JUMP IN AT OLD QUAY"
    // (veteran playtest, 20 Nov 2026): the front door is Mill Square there,
    // and keeps the map's name in lists of maps (playtest 47).
    const vale = Object.values(RUN_INSERTIONS).filter((insertion) => insertion.mapId === 'greystone-vale');
    expect(vale.length).toBeGreaterThan(1);
    for (const insertion of vale) {
      expect(landingPlace(insertion), insertion.id).not.toBe(WORLD_MAP_NAMES['greystone-vale']);
    }
    expect(landingPlace(RUN_INSERTIONS['greystone-vale'])).toBe('Mill Square');
    expect(RUN_INSERTIONS['greystone-vale'].label).toBe('Greystone Vale');
  });
});

describe('a piece that names a district', () => {
  // The later-missions hunt, 6 Dec 2026: THE LITTLE STONES overlaps the top of
  // THE GREY STONES, and the plate names the first listed, so a mission's
  // CHAMPION BELT lay under THE LITTLE STONES' plate while its keeper said
  // "It's up at THE GREY STONES."
  it('lies under that district\'s own plate, wherever any of its ground is named for it', () => {
    const door = frontDoorFor('greystone-vale')!;
    const districts = districtsForMap('greystone-vale');
    const namedAnywhere = new Set(
      districts
        .filter((district) =>
          district.areas.some((area) =>
            Array.from({ length: area.width * area.height }, (_, index) => ({ x: area.x + (index % area.width), y: area.y + Math.floor(index / area.width) })).some(
              (tile) => districtAt('greystone-vale', tile)?.id === district.id,
            ),
          ),
        )
        .map((district) => district.id),
    );
    // Overlapping places are real on the vale, or this would ask nothing.
    expect(namedAnywhere.size).toBeGreaterThan(0);
    const faults: string[] = [];
    let named = 0;
    for (let seed = 0; seed < 40; seed += 1) {
      for (const piece of generateRunPlan(seed, undefined, door.id).loot['greystone-vale'] ?? []) {
        if (piece.district === undefined || !namedAnywhere.has(piece.district)) continue;
        named += 1;
        const under = districtAt('greystone-vale', piece.position)?.id;
        if (under !== piece.district) faults.push(`seed ${seed}: ${piece.id} in ${piece.district} lies under ${under}`);
      }
    }
    expect(named).toBeGreaterThan(40);
    expect(faults.slice(0, 5)).toEqual([]);
  });
});
