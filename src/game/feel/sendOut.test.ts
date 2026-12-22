import { describe, expect, it } from 'vitest';
import { BALL_IN_MS, CALL_BACK_MS, SEND_OUT_MS, comingOut, goingBack } from './sendOut';

describe('out of a ball, and back into one', () => {
  it('drops the ball in from its own side, and opens it where the Pokemon stands', () => {
    expect(comingOut(0, -1).ball!.x).toBeLessThan(0);
    expect(comingOut(0, 1).ball!.x).toBeGreaterThan(0);
    const last = comingOut(BALL_IN_MS - 1, 1).ball!;
    expect(Math.hypot(last.x, last.y)).toBeLessThan(4);
    expect(comingOut(BALL_IN_MS - 1, 1).out).toBeNull();
  });

  it('is never a Pokemon and a ball at once, and leaves it itself: full size, in its own colours, nothing flying', () => {
    for (let ms = 0; ms <= SEND_OUT_MS; ms += 10) {
      const now = comingOut(ms, 1);
      expect(now.ball === null).toBe(now.out !== null);
    }
    const over = comingOut(SEND_OUT_MS, 1);
    expect(over.out).toEqual({ size: 1, lit: false });
    expect(over.bits).toEqual([]);
    // Over before its line has been read.
    expect(SEND_OUT_MS).toBeLessThan(600);
  });

  it('takes one called back all the way in', () => {
    expect(goingBack(0)).toEqual({ size: 1, along: 0 });
    expect(goingBack(CALL_BACK_MS)).toEqual({ size: 0, along: 1 });
  });
});
