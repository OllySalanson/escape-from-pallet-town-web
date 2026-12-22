import { describe, expect, it } from 'vitest';
import { BANK_MISSIONS } from '../base/bankMissions';
import { liftChaseOf } from './liftChase';

/**
 * The balance plan's first line (22 Dec 2026): in 310 raids that followed the
 * compass from the BOLTHOLE KEY on, one hunter was fought. Lifting a mission's
 * thing is heard on every mission now, and each is its own chase.
 */
describe('who hears a mission’s thing lifted, and where they come from', () => {
  const missions = BANK_MISSIONS.map(({ errand }) => errand.id);
  const lessons = ['medicine-bag', 'bolthole-key'];
  const inFreePlay = missions.filter((id) => !lessons.includes(id));

  it('is the chase the MEDICINE BAG and the BOLTHOLE KEY have always had', () => {
    for (const id of lessons) {
      expect(liftChaseOf(id), id).toEqual({ from: 'behind', inSight: true, least: 4, most: 10, setsOffMs: 1_500 });
      expect(liftChaseOf(id, true), id).toEqual(liftChaseOf(id));
    }
  });

  it('has one of its own for every other mission', () => {
    expect(inFreePlay.filter((id) => liftChaseOf(id) === liftChaseOf(undefined))).toEqual([]);
  });

  it('is never the last mission\'s chase over again', () => {
    for (let next = 1; next < inFreePlay.length; next += 1) {
      expect(liftChaseOf(inFreePlay[next]), `${inFreePlay[next - 1]} and ${inFreePlay[next]}`).not.toEqual(liftChaseOf(inFreePlay[next - 1]));
    }
  });

  it('comes from both sides, near and far, seen and only heard', () => {
    const chases = inFreePlay.map((id) => liftChaseOf(id));
    expect(new Set(chases.map((chase) => JSON.stringify(chase))).size).toBeGreaterThanOrEqual(8);
    expect(new Set(chases.map((chase) => chase.from))).toEqual(new Set(['behind', 'beside']));
    expect(new Set(chases.map((chase) => chase.inSight))).toEqual(new Set([true, false]));
    expect(chases.some((chase) => chase.most <= 6)).toBe(true);
    expect(chases.some((chase) => chase.inSight && chase.least >= 7)).toBe(true);
    // Never on top of you: there is always a step to take first.
    expect(chases.every((chase) => chase.least >= 4 && chase.least <= chase.most)).toBe(true);
  });

  it('starts as far off as it ever does for somebody going back for the bag they lost', () => {
    for (const id of inFreePlay) {
      const back = liftChaseOf(id, true);
      expect(back.setsOffMs, id).toBeGreaterThanOrEqual(liftChaseOf(id).setsOffMs);
      expect(back.from, id).toBe('behind');
    }
  });
});
