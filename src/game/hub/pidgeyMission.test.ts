import { describe, expect, it } from 'vitest';
import { withJoysMission } from '../base/bankMissions';
import { JOYS_MISSION, PIDGEY_DEX, isPidgeyRaid, isTheFrightRaid, pidgeyStep, type PidgeyProgress } from './pidgeyMission';

const jumped = (deployed: number): Pick<PidgeyProgress, 'raidRecord'> => ({ raidRecord: { 'greystone-vale': { deployed } } });
const wanted = { id: JOYS_MISSION, status: 'started', found: 0, lossesHeard: 0 } as const;

describe('MISSION 1, A PIDGEY', () => {
  it('is what a new game is out for, and still is after a raid home without one', () => {
    expect(pidgeyStep({})).toBe('catch');
    expect(pidgeyStep({ ...jumped(1), pokedexOwned: [4] })).toBe('catch');
    expect(isPidgeyRaid({ ...jumped(3), pokedexOwned: [4] })).toBe(true);
  });

  it('waits on JOY once there is a PIDGEY home, and is over once she has said what she wants', () => {
    const home = { ...jumped(1), pokedexOwned: [4, PIDGEY_DEX] };
    expect(pidgeyStep(home)).toBe('joy');
    expect(isPidgeyRaid(home)).toBe(false);
    expect(pidgeyStep({ ...home, errands: withJoysMission(undefined) })).toBeNull();
  });
});

describe('a save from before MISSION 1 was a PIDGEY', () => {
  it('is out for the PIDGEY if it never jumped, whatever it had been given', () => {
    expect(pidgeyStep({ errands: [wanted] })).toBe('catch');
  });

  it('is never sent for one once it has jumped: the most it meets is JOY', () => {
    expect(pidgeyStep({ ...jumped(1), errands: [wanted] })).toBe('joy');
    expect(pidgeyStep({ completedContracts: ['floodplain-kit'] })).toBe('joy');
    expect(pidgeyStep({ standingContractsBanked: 1 })).toBe('joy');
  });

  it('is past it altogether with her bag found, told, handed over or its cloud gone', () => {
    for (const bag of [{ ...wanted, found: 1 }, { ...wanted, told: true }, { ...wanted, status: 'completed' as const }]) {
      expect(pidgeyStep({ ...jumped(2), errands: [bag] })).toBeNull();
    }
    expect(pidgeyStep({ ...jumped(2), cloudEarned: 1 })).toBeNull();
  });
});

describe('the raid with the fright in it', () => {
  const asked = { ...jumped(1), pokedexOwned: [4, PIDGEY_DEX], errands: withJoysMission(undefined) };

  it("is the one out for JOY's bag, until somebody has laid a hand on it", () => {
    expect(isTheFrightRaid(asked, JOYS_MISSION)).toBe(true);
    // Lost on the way, and out for it again.
    expect(isTheFrightRaid({ ...asked, errands: [{ ...wanted, told: true, found: 1 }] }, JOYS_MISSION)).toBe(false);
  });

  it('is never the PIDGEY raid, however many of those it takes', () => {
    expect(isTheFrightRaid({ ...jumped(4) }, undefined)).toBe(false);
    expect(isTheFrightRaid({ ...asked, ...jumped(5) }, JOYS_MISSION)).toBe(true);
  });
});
