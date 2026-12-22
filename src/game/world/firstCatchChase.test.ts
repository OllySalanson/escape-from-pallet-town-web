import { describe, expect, it } from 'vitest';
import { FIRST_CATCH_HUNTER_STEPS, FIRST_RAID_CHASE_MS, firstRaidBackstopDue, LIFT_CHASE_STEPS, LIFT_CHASE_WAITS_MS, liftChaseDue, stagedChaseDue } from './firstCatch';

/** The first raid's one staged hunter (the fresh-phone hunt, 2 Dec 2026, finding 2). */
describe("the first raid's staged hunter", () => {
  const raid = { spawnDelayMs: 40_000, reading: false };

  it('comes forty seconds in when nothing has been caught', () => {
    expect(stagedChaseDue({ ...raid, elapsedMs: 39_000, stepsTaken: 30, caughtAtStep: undefined })).toBe(false);
    expect(stagedChaseDue({ ...raid, elapsedMs: 40_000, stepsTaken: 30, caughtAtStep: undefined })).toBe(true);
  });

  it("waits out Oak's words about the catch, however long a reader takes over them", () => {
    // The Pidgey caught at 36 seconds and Oak's three boxes read for 23
    // more: BLUE walked up and started the fight under them.
    const caught = { ...raid, caughtAtStep: 20 };
    expect(stagedChaseDue({ ...caught, elapsedMs: 59_000, stepsTaken: 20, reading: true })).toBe(false);
    expect(stagedChaseDue({ ...caught, elapsedMs: 59_000, stepsTaken: 20 })).toBe(false);
    expect(stagedChaseDue({ ...caught, elapsedMs: 61_000, stepsTaken: 20 + FIRST_CATCH_HUNTER_STEPS - 1 })).toBe(false);
    expect(stagedChaseDue({ ...caught, elapsedMs: 61_000, stepsTaken: 20 + FIRST_CATCH_HUNTER_STEPS })).toBe(true);
  });

  it('never comes while a line is being read', () => {
    expect(stagedChaseDue({ ...raid, reading: true, elapsedMs: 90_000, stepsTaken: 60, caughtAtStep: undefined })).toBe(false);
  });
});

/**
 * The first-session critic's round 1 (7 Dec 2026): the first two raids were a
 * calm walk out with the mission's thing in hand, and the chase the title
 * promises was never felt. Lifting the thing is heard instead.
 */
describe('lifting a mission\'s thing', () => {
  it('stands the first raid\'s staged hunter down while the raid is out for a held mission: the lift sends it', () => {
    const raid = { spawnDelayMs: 40_000, reading: false, outForAHeldMission: true };
    expect(stagedChaseDue({ ...raid, elapsedMs: 90_000, stepsTaken: 60, caughtAtStep: undefined })).toBe(false);
    expect(stagedChaseDue({ ...raid, elapsedMs: 90_000, stepsTaken: 60, caughtAtStep: 20 })).toBe(false);
  });

  it('sends a hunter once the lines about the find are read, and once only', () => {
    const walked = { stepsSince: LIFT_CHASE_STEPS, msSince: 1_000 };
    expect(liftChaseDue({ liftHeard: false, come: false, reading: false, ...walked })).toBe(false);
    expect(liftChaseDue({ liftHeard: true, come: false, reading: true, ...walked })).toBe(false);
    expect(liftChaseDue({ liftHeard: true, come: false, reading: false, ...walked })).toBe(true);
    expect(liftChaseDue({ liftHeard: true, come: true, reading: false, ...walked })).toBe(false);
  });

  // The first ten minutes watched as one film, 22 Dec 2026: BLUE came on the
  // very frame the last box shut, on all three films.
  it('lets them set off with it first, and comes in the end for one who does not', () => {
    const read = { liftHeard: true, come: false, reading: false };
    expect(liftChaseDue({ ...read, stepsSince: 0, msSince: 0 })).toBe(false);
    expect(liftChaseDue({ ...read, stepsSince: LIFT_CHASE_STEPS - 1, msSince: LIFT_CHASE_WAITS_MS - 1 })).toBe(false);
    expect(liftChaseDue({ ...read, stepsSince: 0, msSince: LIFT_CHASE_WAITS_MS })).toBe(true);
  });
});

/**
 * The distracted player of the 10 Dec 2026 playtest: a new save's first raid,
 * out for its held mission, left alone. The lift never came, so the chase
 * never did, and 0:00 brought BLUE's best team to a player who had never
 * moved. The one chase comes anyway, forty seconds after the player last got
 * on with the raid.
 */
describe("the first raid's backstop chase", () => {
  const alone = { settledAtMs: undefined, lifted: false, come: false, reading: false };

  it('comes forty seconds after the landing to a player who has not met the Pidgey', () => {
    expect(firstRaidBackstopDue({ ...alone, elapsedMs: FIRST_RAID_CHASE_MS - 1 })).toBe(false);
    expect(firstRaidBackstopDue({ ...alone, elapsedMs: FIRST_RAID_CHASE_MS })).toBe(true);
  });

  it("counts again from the Pidgey's fight, so a player walking on to the thing is chased by the lift", () => {
    const met = { ...alone, settledAtMs: 25_000 };
    expect(firstRaidBackstopDue({ ...met, elapsedMs: 60_000 })).toBe(false);
    expect(firstRaidBackstopDue({ ...met, elapsedMs: 25_000 + FIRST_RAID_CHASE_MS })).toBe(true);
  });

  it('never comes after the lift, a second time, or under a line', () => {
    const late = { ...alone, elapsedMs: 200_000 };
    expect(firstRaidBackstopDue({ ...late, lifted: true })).toBe(false);
    expect(firstRaidBackstopDue({ ...late, come: true })).toBe(false);
    expect(firstRaidBackstopDue({ ...late, reading: true })).toBe(false);
  });
});
