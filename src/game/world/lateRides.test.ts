import { describe, expect, it } from 'vitest';
import { BANK_MISSIONS } from '../base/bankMissions';
import { extractionPointsOn } from './extractionPoints';
import { lateRideOf, withTheRideLate } from './lateRides';
import { missionWalk, straightLandings } from './missionWalk';

/**
 * Whoever hears a mission's thing lifted needs a walk home to chase the player
 * over. THE LAST HOUSE has a way out of its own, ten steps from the PATTERN
 * BOOK, and nobody sent after it ever met anybody (the balance plan, 22 Dec 2026).
 */
describe('the ride beside a mission’s thing that is not in yet', () => {
  const late = BANK_MISSIONS.filter(({ errand }) => lateRideOf(errand.id) !== undefined);

  it('is a way out of that mission’s own map, open all day on any other raid', () => {
    expect(late.map(({ errand }) => errand.id)).toContain('pattern-book');
    for (const { errand } of late) {
      const ride = extractionPointsOn(errand.mapId).find((point) => point.label === lateRideOf(errand.id)!.exit);
      expect(ride?.requirement, errand.id).toEqual({ kind: 'always' });
    }
  });

  it('leaves a walk home worth chasing somebody over, from wherever the thing lies', () => {
    const faults: string[] = [];
    for (const { errand } of late) {
      const number = BANK_MISSIONS.findIndex((mission) => mission.errand.id === errand.id) + 1;
      for (const landing of straightLandings(number)) {
        for (let seed = 1; seed <= 8; seed += 1) {
          const walk = missionWalk(number, landing, seed)!;
          const lifted = walk.tiles.findIndex((tile) => Math.abs(tile.x - walk.thing.x) + Math.abs(tile.y - walk.thing.y) <= 1);
          const home = walk.tiles.length - lifted;
          if (home < 30 || home > 110) {
            faults.push(`${errand.id} from ${landing}, seed ${seed}: ${home} steps home by ${walk.exit.label}`);
          }
        }
      }
    }
    expect(faults).toEqual([]);
  });

  it('is never late for a job only that ride can bank, and no other raid hears of it', () => {
    const points = extractionPointsOn('greystone-vale');
    const { exit, comesAtMs } = lateRideOf('pattern-book')!;
    const at = (errandId: string | undefined, needed?: string) => withTheRideLate(points, errandId, needed).find((point) => point.label === exit)!;
    expect(at('pattern-book')).toMatchObject({ unlockAtMs: comesAtMs, requirement: { kind: 'elapsed', unlockAtMs: comesAtMs } });
    expect(at('pattern-book', exit).requirement).toEqual({ kind: 'always' });
    expect(withTheRideLate(points, 'old-amber')).toBe(points);
    expect(withTheRideLate(points, undefined)).toBe(points);
  });
});
