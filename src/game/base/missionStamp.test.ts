import { describe, expect, it } from 'vitest';
import { RIBBON_TAIL_REACH } from '../ui/missionRibbonArt';
import { STAMP_HOLD_MS, STAMP_HOLD_WITH_PLACE_MS, STAMP_LEAST_MS, STAMP_LEAVE_MS, STAMP_WIND_UP_MS, stampHoldOnceWalking, stampMiddle, stampPose } from './missionStamp';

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

  it('sits about three seconds with a place to read under it, and then goes the same way', () => {
    expect(STAMP_HOLD_WITH_PLACE_MS).toBe(3_000);
    const read = STAMP_WIND_UP_MS + STAMP_HOLD_WITH_PLACE_MS;
    expect(stampPose(read - 1, STAMP_HOLD_WITH_PLACE_MS)).toEqual({ scale: 1, away: 0 });
    expect(stampPose(read + STAMP_LEAVE_MS / 2, STAMP_HOLD_WITH_PLACE_MS)?.away).toBeCloseTo(0.5);
    expect(stampPose(read + STAMP_LEAVE_MS, STAMP_HOLD_WITH_PLACE_MS)).toBeNull();
  });

  it('is on its way the moment the player walks on, once it has landed and been seen', () => {
    // Walked off at a second in, a step at a time: up it goes from there, and no later step puts it back.
    const walkedAt = 1_000;
    let hold = stampHoldOnceWalking(walkedAt, STAMP_HOLD_MS);
    expect(stampPose(walkedAt, hold)).toEqual({ scale: 1, away: 0 });
    hold = stampHoldOnceWalking(walkedAt + 150, hold);
    expect(stampPose(walkedAt + STAMP_LEAVE_MS / 2, hold)?.away).toBeCloseTo(0.5);
    expect(stampPose(walkedAt + STAMP_LEAVE_MS, hold)).toBeNull();
    // Already walking as it comes down, they still see whose thing it is.
    const least = stampHoldOnceWalking(0, STAMP_HOLD_MS);
    expect(stampPose(STAMP_WIND_UP_MS + STAMP_LEAST_MS - 1, least)).toEqual({ scale: 1, away: 0 });
    expect(stampPose(STAMP_WIND_UP_MS + STAMP_LEAST_MS + STAMP_LEAVE_MS, least)).toBeNull();
    // And one that was going anyway goes when it was going to.
    expect(stampHoldOnceWalking(STAMP_WIND_UP_MS + STAMP_HOLD_MS + 90, STAMP_HOLD_MS)).toBe(STAMP_HOLD_MS);
  });

  it("stands in the middle, and clear of the raid's clock where a narrow phone would tuck it under", () => {
    const ribbon = { width: 100, top: 30, bottom: 60 };
    const clock = { x: 150, y: 4, width: 80, height: 28 };
    expect(stampMiddle(240, ribbon, [])).toBe(120);
    expect(stampMiddle(400, ribbon, [{ ...clock, x: 310 }])).toBe(200);
    expect(stampMiddle(240, ribbon, [{ ...clock, height: 20 }])).toBe(120);
    const across = stampMiddle(240, ribbon, [clock]);
    expect(across + ribbon.width / 2 + RIBBON_TAIL_REACH).toBeLessThan(clock.x);
    expect(across - ribbon.width / 2 - RIBBON_TAIL_REACH).toBeGreaterThanOrEqual(0);
  });

  it('never leaves the screen at its other end to stay clear of anything', () => {
    const across = stampMiddle(140, { width: 100, top: 30, bottom: 60 }, [{ x: 80, y: 4, width: 60, height: 40 }]);
    expect(across - 50 - RIBBON_TAIL_REACH).toBeGreaterThanOrEqual(0);
  });
});
