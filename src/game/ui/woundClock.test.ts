import { describe, expect, it } from 'vitest';
import { CLOCK_WINDS_MS, GIFT_LANDS_MS, woundClock } from './woundClock';

const FULL = 300_000;
const GAIN = 150_000;
const at = (ageMs: number, still = false) => woundClock(FULL, GAIN, ageMs, still);

describe('the clock winding itself up', () => {
  it("stands at the last raid's clock until its new time lands in it", () => {
    expect(at(-1)).toEqual({ shownMs: 150_000, gained: false, swell: 0, gift: null });
    expect(at(0)).toMatchObject({ shownMs: 150_000, gained: false, gift: { risen: 0, flown: 0 } });
    expect(at(GIFT_LANDS_MS - 1)).toMatchObject({ shownMs: 150_000, gained: false });
    expect(at(GIFT_LANDS_MS - 1).gift?.flown).toBeCloseTo(1, 1);
  });

  it('climbs a notch at a time to the raid it really has, and never past it', () => {
    const shown: number[] = [];
    for (let ageMs = GIFT_LANDS_MS; ageMs < CLOCK_WINDS_MS; ageMs += 16) {
      const clock = at(ageMs);
      expect(clock.gift).toBeNull();
      expect(clock.gained).toBe(true);
      shown.push(clock.shownMs);
    }
    expect(shown[0]).toBe(165_000);
    expect([...shown].sort((one, other) => one - other)).toEqual(shown);
    expect(new Set(shown).size).toBe(10);
    expect(shown.at(-1)).toBe(FULL);
  });

  it('is still again, at the right time, by the end', () => {
    expect(at(CLOCK_WINDS_MS)).toEqual({ shownMs: FULL, gained: false, swell: 0, gift: null });
    // Quick: it is over a player who is already walking.
    expect(CLOCK_WINDS_MS).toBeLessThanOrEqual(2_000);
  });

  it('moves nothing when less motion is asked for', () => {
    for (let ageMs = 0; ageMs < CLOCK_WINDS_MS; ageMs += 50) {
      expect(at(ageMs, true)).toEqual({ shownMs: FULL, gained: true, swell: 0, gift: { risen: 5, flown: 0 } });
    }
    expect(at(CLOCK_WINDS_MS, true).gift).toBeNull();
  });
});
