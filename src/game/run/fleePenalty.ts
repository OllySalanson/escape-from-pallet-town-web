import { RAID_DURATION_MS } from './raidClock';

/**
 * What it costs to break away from the hunter, in raid-clock time.
 *
 * The hunter threatens the raid clock - it grows a tier at 120s and 240s and the
 * clock ends the raid - so the clock is the resource an escape spends. The cost is
 * deterministic and escalates, so a player who flees every contact hands over a
 * visible, growing share of their raid instead of escaping for free.
 *
 * These are the prices on the full clock, `RAID_DURATION_MS`.
 */
export const HUNTER_FLEE_BASE_PENALTY_MS = 40_000;
export const HUNTER_FLEE_PENALTY_STEP_MS = 20_000;
export const HUNTER_FLEE_PENALTY_CAP_MS = 120_000;

/**
 * The clock cost of the next hunter escape, given how many were already taken
 * and the clock the raid went down with (`RunSnapshot.durationMs`).
 *
 * It is a share of that clock: 40 seconds is an eighth of five minutes, but on
 * the 2:30 of a save's first two raids it was over a quarter, and a new player
 * who ran once came home with nothing to spare (usability test, 22 Dec 2026).
 * So there it is 20 seconds, then 30, and never over 60. Whole seconds, because
 * that is how it is said; and no more than the full clock's prices on a longer
 * one, or an explorer run's eight hours would ask an hour for it.
 *
 * Everything that charges an escape or says its price asks here.
 */
export const hunterFleePenaltyMs = (previousFlees: number, raidDurationMs: number): number => {
  const onTheFullClock = Math.min(
    HUNTER_FLEE_PENALTY_CAP_MS,
    HUNTER_FLEE_BASE_PENALTY_MS + Math.max(0, previousFlees) * HUNTER_FLEE_PENALTY_STEP_MS,
  );
  const share = Math.min(1, Math.max(0, raidDurationMs) / RAID_DURATION_MS);
  return Math.round((onTheFullClock * share) / 1_000) * 1_000;
};
