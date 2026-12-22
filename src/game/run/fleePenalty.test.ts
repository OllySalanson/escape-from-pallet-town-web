import { describe, expect, it } from 'vitest';
import { Pokemon } from '../pokemon';
import { CHARMANDER } from '../pokemon/species';
import { RunManager } from './RunManager';
import { formatHunterFleeCommand } from '../scenes/battlePresentation';
import { raidClockFor } from '../hub/firstRaid';
import { buildExtractionReport } from './extractionReport';
import { OPENING_RAID_DURATION_MS, RAID_DURATION_MS as FULL_CLOCK_MS } from './raidClock';
import {
  HUNTER_FLEE_BASE_PENALTY_MS,
  HUNTER_FLEE_PENALTY_CAP_MS,
  hunterFleePenaltyMs,
} from './fleePenalty';

const RAID_DURATION_MS = 18 * 60 * 1_000;

const startedRun = (durationMs = RAID_DURATION_MS) => {
  const manager = new RunManager();
  manager.startRun(
    { party: [new Pokemon(CHARMANDER, 12)], items: [] },
    { mapId: 'route-1', durationMs },
  );
  return manager;
};

describe('hunterFleePenaltyMs', () => {
  it('starts at the base cost and grows with every escape already taken', () => {
    expect(hunterFleePenaltyMs(0, FULL_CLOCK_MS)).toBe(HUNTER_FLEE_BASE_PENALTY_MS);
    expect(hunterFleePenaltyMs(1, FULL_CLOCK_MS)).toBe(60_000);
    expect(hunterFleePenaltyMs(2, FULL_CLOCK_MS)).toBe(80_000);
  });

  it('stops growing at the cap, so it stays a cost rather than an execution', () => {
    expect(hunterFleePenaltyMs(4, FULL_CLOCK_MS)).toBe(HUNTER_FLEE_PENALTY_CAP_MS);
    expect(hunterFleePenaltyMs(40, FULL_CLOCK_MS)).toBe(HUNTER_FLEE_PENALTY_CAP_MS);
  });

  // A new player who ran once on the 2:30 clock paid the five minute raid's 40
  // seconds and came home with nothing to spare (usability test, 22 Dec 2026).
  it('is the same share of whatever clock the raid went down with', () => {
    const prices = (durationMs: number) => [0, 1, 2, 3, 4, 5].map((flees) => hunterFleePenaltyMs(flees, durationMs) / 1_000);

    expect(prices(FULL_CLOCK_MS)).toEqual([40, 60, 80, 100, 120, 120]);
    expect(prices(OPENING_RAID_DURATION_MS)).toEqual([20, 30, 40, 50, 60, 60]);
    // The Pokemon Center's bill leaves an odd clock: whole seconds, because that is how the price is said.
    expect(prices(FULL_CLOCK_MS - 47_000)).toEqual([34, 51, 67, 84, 101, 101]);
    // An explorer run's eight hours are no reason to ask more.
    expect(prices(8 * 60 * 60 * 1_000)).toEqual(prices(FULL_CLOCK_MS));
  });
});

describe('one escape, said and charged', () => {
  it.each([
    [1, 20_000, 'FLEE -20s', '0:20'],
    [2, 20_000, 'FLEE -20s', '0:20'],
    [3, 20_000, 'FLEE -20s', '0:20'],
    [4, 40_000, 'FLEE -40s', '0:40'],
  ])("on a save's raid %i it is %ims, on the command, off the clock and on the result", (raid, costMs, label, said) => {
    const durationMs = raidClockFor({ raidRecord: { 'greystone-vale': { deployed: raid - 1 } } });
    const manager = startedRun(durationMs);
    const before = manager.snapshot();

    expect(formatHunterFleeCommand(manager.nextHunterFleePenaltyMs(), before.remainingMs, manager.enrageGraceRemainingMs())).toBe(label);
    expect(manager.registerHunterFlee().penaltyMs).toBe(costMs);
    expect(manager.snapshot().elapsedMs).toBe(costMs);
    manager.resolveEscape();
    expect(buildExtractionReport({ outcome: 'ESCAPED', snapshot: manager.snapshot(), durationMs, saved: true }).pressure).toContain(
      `One escape from the hunter, for ${said} off the clock`,
    );
  });
});

describe('charging an escape to the raid clock', () => {
  it('quotes the next cost before it is spent, so the battle screen can print it', () => {
    const manager = startedRun();

    expect(manager.nextHunterFleePenaltyMs()).toBe(40_000);
    manager.registerHunterFlee();
    expect(manager.nextHunterFleePenaltyMs()).toBe(60_000);
  });

  it('takes the quoted time off the raid clock and counts the escape', () => {
    const manager = startedRun();

    const { penaltyMs, snapshot } = manager.registerHunterFlee();

    expect(penaltyMs).toBe(40_000);
    expect(snapshot.elapsedMs).toBe(40_000);
    expect(snapshot.remainingMs).toBe(RAID_DURATION_MS - 40_000);
    expect(snapshot.hunterFlees).toBe(1);
  });

  it('makes a habit of fleeing cost a visible share of the raid', () => {
    const manager = startedRun();

    for (let flee = 0; flee < 5; flee += 1) {
      manager.registerHunterFlee();
    }

    // 40 + 60 + 80 + 100 + 120 seconds: over a third of an eighteen minute raid.
    expect(manager.snapshot().elapsedMs).toBe(400_000);
    expect(manager.snapshot().elapsedMs / RAID_DURATION_MS).toBeGreaterThan(0.35);
  });

  it('enrages the raid on the ordinary timer path when an escape runs the clock out', () => {
    const enraged: number[] = [];
    const manager = new RunManager({ onEnrage: (snapshot) => enraged.push(snapshot.elapsedMs) });
    manager.startRun(
      { party: [new Pokemon(CHARMANDER, 12)], items: [] },
      { mapId: 'route-1', durationMs: RAID_DURATION_MS },
    );
    manager.tick(RAID_DURATION_MS - 30_000);

    manager.registerHunterFlee();

    expect(manager.isEnraged).toBe(true);
    expect(enraged).toEqual([RAID_DURATION_MS]);
  });

  it('resets the escalation for the next raid', () => {
    const manager = startedRun();
    manager.registerHunterFlee();
    manager.resolveEscape();

    manager.startRun(
      { party: [new Pokemon(CHARMANDER, 12)], items: [] },
      { mapId: 'route-1', durationMs: RAID_DURATION_MS },
    );

    expect(manager.nextHunterFleePenaltyMs()).toBe(HUNTER_FLEE_BASE_PENALTY_MS);
    expect(manager.snapshot().hunterFlees).toBe(0);
  });
});

describe('a flee priced past the clock and the enrage after it', () => {
  // The label the battle prints must say what the escape does: with 0:25 left
  // a 0:40 escape uses up the clock and all fifteen seconds of the enrage, and
  // the raid is over the moment the world comes back (break-it test, 23 Nov 2026).
  it.each([
    [30_000, false, 'FLEE: CLOCK OUT'],
    [25_000, true, 'FLEE: RAID LOST'],
    [5_000, true, 'FLEE: RAID LOST'],
  ])('with %ims left, the raid is lost: %s, and the command says %s', (left, lost, label) => {
    const manager = startedRun();
    manager.tick(RAID_DURATION_MS - left);
    const before = manager.snapshot();

    expect(formatHunterFleeCommand(manager.nextHunterFleePenaltyMs(), before.durationMs - before.elapsedMs, manager.enrageGraceRemainingMs())).toBe(label);
    manager.registerHunterFlee();
    expect(manager.isEnrageGraceExpired).toBe(lost);
  });

  it('is always lost once ENRAGED', () => {
    const manager = startedRun();
    manager.tick(RAID_DURATION_MS + 3_000);
    const before = manager.snapshot();

    expect(formatHunterFleeCommand(manager.nextHunterFleePenaltyMs(), before.durationMs - before.elapsedMs, manager.enrageGraceRemainingMs())).toBe('FLEE: RAID LOST');
    manager.registerHunterFlee();
    expect(manager.isEnrageGraceExpired).toBe(true);
  });
});
