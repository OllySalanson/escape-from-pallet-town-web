import { describe, expect, it } from 'vitest';
import { BANK_MISSIONS } from '../base/bankMissions';
import { liftChaseOf } from './liftChase';

/**
 * The balance plan's first line (22 Dec 2026): in 310 raids that followed the
 * compass on missions 2 to 10, one hunter was fought. Lifting a mission's thing
 * is heard on every mission now, and each is its own chase.
 */
describe('who hears a mission’s thing lifted, and where they come from', () => {
  it('is the chase missions 1 and 2 have always had', () => {
    expect(liftChaseOf(1)).toEqual({ from: 'behind', inSight: true, least: 4, most: 10, setsOffMs: 1_500 });
    expect(liftChaseOf(2)).toEqual(liftChaseOf(1));
  });

  it('is never the same chase on two of missions 3 to 10, nor the last one over again', () => {
    const said = Array.from({ length: 8 }, (_, index) => JSON.stringify(liftChaseOf(index + 3)));
    expect(new Set(said).size).toBe(said.length);
    for (let number = 3; number < 30; number += 1) {
      expect(liftChaseOf(number + 1), `missions ${number} and ${number + 1}`).not.toEqual(liftChaseOf(number));
    }
  });

  it('comes from both sides, near and far, seen and only heard', () => {
    const chases = Array.from({ length: 8 }, (_, index) => liftChaseOf(index + 3));
    expect(new Set(chases.map((chase) => chase.from))).toEqual(new Set(['behind', 'beside']));
    expect(new Set(chases.map((chase) => chase.inSight))).toEqual(new Set([true, false]));
    expect(chases.some((chase) => chase.most <= 6)).toBe(true);
    expect(chases.some((chase) => chase.inSight && chase.least >= 7)).toBe(true);
    // Never on top of you: there is always a step to take first.
    expect(chases.every((chase) => chase.least >= 4 && chase.least <= chase.most)).toBe(true);
  });

  it('starts as far off as it ever does for somebody going back for the bag they lost', () => {
    for (let number = 3; number <= 10; number += 1) {
      const back = liftChaseOf(number, true);
      expect(back.setsOffMs).toBeGreaterThanOrEqual(liftChaseOf(number).setsOffMs);
      expect(back.from).toBe('behind');
    }
  });

  it('has one for every mission the compass leads to', () => {
    BANK_MISSIONS.forEach((_, index) => expect(liftChaseOf(index + 1).most).toBeGreaterThan(0));
  });
});
