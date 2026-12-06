import { describe, expect, it } from 'vitest';
import { guidedMission, GUIDED_MISSIONS } from '../base/bankMissions';
import { errandLoot, ERRANDS } from '../hub/errands';
import { stepDistances } from '../world/mapStructure';
import { playerLinks } from '../world/sailing';
import { getWorldMap, isTallGrassInMap } from '../worldMap';
import { LOST_HAUL_BAG_ID } from './lostHaul';
import { generateRunPlan, GUIDED_SEAT_STEPS } from './runGeneration';

const bag = ERRANDS.find((errand) => errand.id === 'medicine-bag')!;
const key = ERRANDS.find((errand) => errand.id === 'bolthole-key')!;

/** A raid out for Joy's bag, as the hub deploys a new save's first. */
const guidedPlan = (seed: number, guided = true) =>
  generateRunPlan(
    seed, undefined, 'greystone-vale', undefined, undefined, [],
    { firstRaid: true, ...(guided ? { guidedMission: { errandId: bag.id, held: true } } : {}) },
    [], [], false, [], [errandLoot(bag)],
  );

describe('the ladder’s guided mission (the guided-missions plan, mission 1)', () => {
  it('is Joy’s bag while it is in hand and her Center is still under cloud, and nothing after', () => {
    expect(GUIDED_MISSIONS).toBe(2);
    const given = { errands: [{ id: bag.id, status: 'started' as const, found: 0, lossesHeard: 0 }] };
    expect(guidedMission(given)?.id).toBe(bag.id);
    // Not given yet, home already, or handed over: nothing is guided.
    expect(guidedMission({ errands: [] })).toBeUndefined();
    expect(guidedMission({ ...given, cloudEarned: 1 })).toBeUndefined();
    expect(guidedMission({ errands: [{ ...given.errands[0], status: 'completed' }] })).toBeUndefined();
  });

  it('lays the bag a short walk from the landing, out of the tall grass, and says so on the plan', () => {
    const faults: string[] = [];
    for (let seed = 1; seed <= 8; seed += 1) {
      const plan = guidedPlan(seed);
      const map = getWorldMap(plan.insertion.mapId);
      const steps = stepDistances(map.collision, plan.insertion.position, undefined, playerLinks(map));
      const laid = plan.loot[plan.insertion.mapId].find((piece) => piece.id === `errand-${bag.id}`);
      if (!laid) {
        faults.push(`seed ${seed}: not laid`);
        continue;
      }
      const walk = steps[laid.position.y][laid.position.x];
      if (walk < GUIDED_SEAT_STEPS.least || walk > GUIDED_SEAT_STEPS.most) faults.push(`seed ${seed}: ${walk} steps`);
      if (isTallGrassInMap(map, laid.position)) faults.push(`seed ${seed}: in tall grass`);
      if (plan.guidedMission?.itemId !== bag.itemId || plan.guidedMission.errandId !== bag.id) faults.push(`seed ${seed}: plan says ${JSON.stringify(plan.guidedMission)}`);
    }
    expect(faults).toEqual([]);
  });

  it('moves nothing else the raid lays, and is absent on a raid not out for it', () => {
    for (const seed of [3, 11]) {
      const guided = guidedPlan(seed);
      const plain = guidedPlan(seed, false);
      expect(plain.guidedMission).toBeUndefined();
      const others = (plan: typeof guided) => plan.loot[plan.insertion.mapId].filter((piece) => piece.itemId !== bag.itemId);
      expect(others(guided)).toEqual(others(plain));
      expect(guided.trainers).toEqual(plain.trainers);
      expect(guided.hunter).toEqual(plain.hunter);
    }
  });
});

/** A raid out for THE BOLTHOLE KEY, as the hub deploys a save's second: THE CROSSING open, the rest of the vale under cloud. */
const keyPlan = (seed: number, guided = true) =>
  generateRunPlan(
    seed, undefined, 'greystone-vale', undefined, undefined, [],
    { missionsHome: 1, ...(guided ? { guidedMission: { errandId: key.id, held: true } } : {}) },
    [], [], false, [], [errandLoot(key)],
  );

describe('the ladder’s second guided mission (the guided-missions plan, mission 2)', () => {
  const hoard = getWorldMap('greystone-vale').pois.find((poi) => poi.label === 'MEOWTH’S HOARD')!;

  it('is THE BOLTHOLE KEY once Joy’s bag is home and the key is in hand', () => {
    const given = { cloudEarned: 1, errands: [{ id: key.id, status: 'started' as const, found: 0, lossesHeard: 0 }] };
    expect(guidedMission(given)?.id).toBe(key.id);
    expect(guidedMission({ ...given, cloudEarned: 2 })).toBeUndefined();
  });

  it('keeps the key in MEOWTH’S HOARD with one of the house’s pieces, and lays it nowhere else', () => {
    expect(hoard).toBeDefined();
    const keepsakes = key.keptIn!.keepsakes;
    const faults: string[] = [];
    for (let seed = 1; seed <= 12; seed += 1) {
      const plan = keyPlan(seed);
      if (Object.values(plan.loot).flat().some((piece) => piece.itemId === key.itemId)) faults.push(`seed ${seed}: laid on the ground`);
      const finds = plan.cacheFinds?.[hoard.id] ?? [];
      if (finds[0]?.itemId !== key.itemId) faults.push(`seed ${seed}: the hoard holds ${JSON.stringify(finds)}`);
      const pieces = finds.slice(1).map((find) => find.itemId);
      if (pieces.length < 1 || pieces.length > 2 || new Set(pieces).size !== pieces.length || pieces.some((piece) => !keepsakes.includes(piece))) {
        faults.push(`seed ${seed}: keepsakes ${pieces.join(', ')}`);
      }
      if (plan.guidedMission?.itemId !== key.itemId || plan.guidedMission.cache !== hoard.id) faults.push(`seed ${seed}: plan says ${JSON.stringify(plan.guidedMission)}`);
    }
    expect(faults).toEqual([]);
  });

  it('holds a second piece about one raid in two, and the same one every time for the same raid', () => {
    const seeds = Array.from({ length: 200 }, (_, index) => index + 1);
    const seconds = seeds.filter((seed) => (keyPlan(seed).cacheFinds?.[hoard.id]?.length ?? 0) === 3).length;
    expect(seconds).toBeGreaterThan(70);
    expect(seconds).toBeLessThan(130);
    expect(keyPlan(7).cacheFinds).toEqual(keyPlan(7).cacheFinds);
  });

  it('moves nothing else the raid lays, and keeps the key there on a raid not guided to it', () => {
    for (const seed of [3, 11]) {
      const guided = keyPlan(seed);
      const plain = keyPlan(seed, false);
      expect(plain.guidedMission).toBeUndefined();
      expect(plain.cacheFinds).toEqual(guided.cacheFinds);
      expect(guided.loot).toEqual(plain.loot);
      expect(guided.trainers).toEqual(plain.trainers);
      expect(guided.hunter).toEqual(plain.hunter);
    }
  });

  // The key went down with the pack and waits in the bag where the player
  // fell: the next raid is still out for it, and the compass goes to that bag
  // (missions first-hour playtest, 6 Dec 2026: the rim offered THE CASE).
  it('goes on to the bag the last raid lost when the key went down with it, and lays the key nowhere', () => {
    for (const seed of [3, 11]) {
      const plan = generateRunPlan(
        seed, undefined, 'greystone-vale', undefined, undefined, [],
        { missionsHome: 1, guidedMission: { errandId: key.id, held: true, inTheLostHaul: key.itemId } },
        [], [], false, [], [],
      );
      expect(plan.guidedMission).toEqual({ errandId: key.id, itemId: key.itemId, cache: LOST_HAUL_BAG_ID, held: true });
      expect(Object.values(plan.loot).flat().some((piece) => piece.itemId === key.itemId)).toBe(false);
      expect(Object.values(plan.cacheFinds ?? {}).flat().some((find) => find.itemId === key.itemId)).toBe(false);
    }
  });
});
