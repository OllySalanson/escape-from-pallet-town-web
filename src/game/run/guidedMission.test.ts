import { describe, expect, it } from 'vitest';
import { guidedMission, GUIDED_MISSIONS } from '../base/bankMissions';
import { errandLoot, ERRANDS } from '../hub/errands';
import { stepDistances } from '../world/mapStructure';
import { playerLinks } from '../world/sailing';
import { getWorldMap, isTallGrassInMap } from '../worldMap';
import { generateRunPlan, GUIDED_SEAT_STEPS } from './runGeneration';

const bag = ERRANDS.find((errand) => errand.id === 'medicine-bag')!;

/** A raid out for Joy's bag, as the hub deploys a new save's first. */
const guidedPlan = (seed: number, guided = true) =>
  generateRunPlan(
    seed, undefined, 'greystone-vale', undefined, undefined, [],
    { firstRaid: true, ...(guided ? { guidedMission: bag.id } : {}) },
    [], [], false, [], [errandLoot(bag)],
  );

describe('the ladder’s guided mission (the guided-missions plan, mission 1)', () => {
  it('is Joy’s bag while it is in hand and her Center is still under cloud, and nothing after', () => {
    expect(GUIDED_MISSIONS).toBe(1);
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
