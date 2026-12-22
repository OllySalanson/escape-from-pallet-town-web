import { describe, expect, it } from 'vitest';
import { MOMENT_ARMING_MS } from '../moments/raidMoment';
import { lastSeconds } from './lastSeconds';
import { COLOUR_GOES_MS, NOTHING_MS, zeroHour } from './zeroHour';

const AT_ZERO = lastSeconds({ remainingMs: 0, enraged: true, graceRemainingMs: 15_000, graceMs: 15_000 });

describe('0:00 where BLUE said he would come', () => {
  it('starts from the grey the clock left, closes in on the player, and never gives any colour back', () => {
    const seen = Array.from({ length: 19 }, (_, at) => zeroHour(at * 50, AT_ZERO)!);
    expect(seen[0]).toEqual({ share: AT_ZERO, round: 1 });
    for (const [at, { share, round }] of seen.entries()) {
      expect(share).toBeGreaterThanOrEqual(seen[Math.max(0, at - 1)].share);
      expect(round).toBeLessThanOrEqual(seen[Math.max(0, at - 1)].round);
    }
    expect(seen.at(-1)!.share).toBe(1);
    // Down to the two of them: their partner a tile off is still in it, and the valley is not.
    expect(seen.at(-1)!.round).toBeGreaterThan(0.3);
    expect(seen.at(-1)!.round).toBeLessThan(0.5);
  });

  it('is nothing at all for half a second, and then over', () => {
    const still = zeroHour(COLOUR_GOES_MS, AT_ZERO);
    expect(NOTHING_MS).toBe(500);
    for (const ms of [100, 250, NOTHING_MS - 1]) {
      expect(zeroHour(COLOUR_GOES_MS + ms, AT_ZERO)).toEqual(still);
    }
    expect(zeroHour(COLOUR_GOES_MS + NOTHING_MS, AT_ZERO)).toBeNull();
    // However long a frame is.
    expect(zeroHour(60_000, AT_ZERO)).toBeNull();
  });

  it('is not long enough to be waited for', () => {
    expect(COLOUR_GOES_MS + NOTHING_MS + MOMENT_ARMING_MS).toBeLessThanOrEqual(2_000);
  });
});
