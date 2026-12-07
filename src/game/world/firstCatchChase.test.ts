import { describe, expect, it } from 'vitest';
import { FIRST_CATCH_HUNTER_STEPS, liftChaseDue, stagedChaseDue } from './firstCatch';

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
    expect(liftChaseDue({ liftHeard: false, come: false, reading: false })).toBe(false);
    expect(liftChaseDue({ liftHeard: true, come: false, reading: true })).toBe(false);
    expect(liftChaseDue({ liftHeard: true, come: false, reading: false })).toBe(true);
    expect(liftChaseDue({ liftHeard: true, come: true, reading: false })).toBe(false);
  });
});
