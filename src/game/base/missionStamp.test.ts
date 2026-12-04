import { describe, expect, it } from 'vitest';
import { STAMP_HOLD_MS, STAMP_LEAVE_MS, STAMP_WIND_UP_MS, stampPose } from './missionStamp';

describe("a mission's ribbon stamped on the screen", () => {
  it('is held up at twice its size, then comes down whole at once, never in between', () => {
    expect(stampPose(0)).toEqual({ scale: 2, away: 0 });
    expect(stampPose(STAMP_WIND_UP_MS - 1)).toEqual({ scale: 2, away: 0 });
    expect(stampPose(STAMP_WIND_UP_MS)).toEqual({ scale: 1, away: 0 });
    for (let ms = 0; ms < STAMP_WIND_UP_MS + STAMP_HOLD_MS + STAMP_LEAVE_MS; ms += 7) {
      expect([1, 2]).toContain(stampPose(ms)?.scale);
    }
  });

  it('sits long enough to read, then goes back up, and is gone', () => {
    expect(STAMP_HOLD_MS).toBeGreaterThanOrEqual(2_000);
    expect(stampPose(STAMP_WIND_UP_MS + STAMP_HOLD_MS - 1)?.away).toBe(0);
    expect(stampPose(STAMP_WIND_UP_MS + STAMP_HOLD_MS + STAMP_LEAVE_MS / 2)?.away).toBeCloseTo(0.5);
    expect(stampPose(STAMP_WIND_UP_MS + STAMP_HOLD_MS + STAMP_LEAVE_MS)).toBeNull();
  });
});
