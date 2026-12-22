import { describe, expect, it } from 'vitest';

import {
  CALLER_PLATE_SIZE,
  PLATE_BACK_MS,
  PLATE_DIP_MS,
  PLATE_RING_MS,
  PLATE_RISE_MS,
  callerPlatePose,
  plateSeatAt,
} from './callerPlate';

const BOX = { x: 8, y: 176, height: 56 };

describe("the caller's plate on a call over Oak's wireless", () => {
  it('stands on the box’s top edge at its left, overlapping its frame, and hangs under a box raised to the top', () => {
    const seat = plateSeatAt({ ...BOX, raised: false });
    expect(seat.x).toBeGreaterThan(BOX.x);
    expect(seat.y + CALLER_PLATE_SIZE).toBeGreaterThan(BOX.y);
    expect(seat.y).toBeLessThan(BOX.y);
    const under = plateSeatAt({ ...BOX, y: 8, raised: true });
    expect(under.y).toBeLessThan(8 + BOX.height);
    expect(under.y + CALLER_PLATE_SIZE).toBeGreaterThan(8 + BOX.height);
  });

  it('comes up out of the box the first time, and is still once it is up', () => {
    expect(callerPlatePose(0, 'rise').dy).toBeGreaterThan(0);
    expect(callerPlatePose(PLATE_RISE_MS / 2, 'rise').dy).toBeLessThan(callerPlatePose(0, 'rise').dy);
    expect(callerPlatePose(PLATE_RISE_MS, 'rise')).toEqual({ dy: 0, dx: 0, newFace: true });
    expect(callerPlatePose(10_000, 'rise')).toEqual({ dy: 0, dx: 0, newFace: true });
  });

  it('put through to somebody new, dips with the old face, comes back with the new one, and rings', () => {
    const dipping = callerPlatePose(PLATE_DIP_MS / 2, 'swap');
    expect(dipping.newFace).toBe(false);
    expect(dipping.dy).toBeGreaterThan(0);
    const back = callerPlatePose(PLATE_DIP_MS + 1, 'swap');
    expect(back.newFace).toBe(true);
    expect(back.dy).toBeGreaterThan(0);
    const ringing = [0, 50, 100, 150].map((ms) => callerPlatePose(PLATE_DIP_MS + PLATE_BACK_MS + ms, 'swap').dx);
    expect(ringing).toEqual([1, -1, 1, -1]);
    expect(callerPlatePose(PLATE_DIP_MS + PLATE_BACK_MS + PLATE_RING_MS, 'swap')).toEqual({ dy: 0, dx: 0, newFace: true });
  });

  it('moves in whole pixels only', () => {
    for (let ms = 0; ms < 700; ms += 7) {
      for (const entry of ['rise', 'swap'] as const) {
        const pose = callerPlatePose(ms, entry);
        expect(Number.isInteger(pose.dy) && Number.isInteger(pose.dx)).toBe(true);
      }
    }
  });

  it('does not move at all with reduced motion asked for: the face is simply there', () => {
    for (const ms of [0, PLATE_DIP_MS / 2, PLATE_DIP_MS + PLATE_BACK_MS + 10]) {
      expect(callerPlatePose(ms, 'swap', true)).toEqual({ dy: 0, dx: 0, newFace: true });
    }
  });
});
