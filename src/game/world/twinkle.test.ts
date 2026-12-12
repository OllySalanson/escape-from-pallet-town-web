import { describe, expect, it } from 'vitest';
import { litFromAlpha, PRIZE_GLEAM_LEAST, PRIZE_GLEAM_REACH, prizeGleamRects, twinkleHeart, twinkleReach, twinkleRects } from './twinkle';

describe('a twinkle pulses in whole pixels', () => {
  it('reaches a whole number of pixels at every brightness, full when lit and least when dim', () => {
    for (let step = 0; step <= 100; step += 1) {
      const reach = twinkleReach(8, 5, step / 100);
      expect(Number.isInteger(reach)).toBe(true);
      expect(reach).toBeGreaterThanOrEqual(5);
      expect(reach).toBeLessThanOrEqual(8);
    }
    expect(twinkleReach(8, 5, 1)).toBe(8);
    expect(twinkleReach(8, 5, 0)).toBe(5);
    expect(twinkleReach(6, 4, Number.NaN)).toBe(6);
  });

  it('reads how lit it is off its alpha, between its dimmest and full', () => {
    expect(litFromAlpha(1, 0.35)).toBe(1);
    expect(litFromAlpha(0.35, 0.35)).toBe(0);
    expect(twinkleReach(8, 5, litFromAlpha(0.675, 0.35))).toBe(7);
    expect(litFromAlpha(0.5, 1)).toBe(1);
  });

  it('draws bars of an even width on whole pixels, crossed through its middle', () => {
    for (const reach of [4, 5, 6, 7, 8]) {
      const [upright, across, heart] = twinkleRects(reach, 2, 4);
      for (const rect of [upright, across, heart]) {
        expect([rect.x, rect.y, rect.width, rect.height].every(Number.isInteger)).toBe(true);
      }
      expect(upright).toEqual({ x: -1, y: -reach, width: 2, height: reach * 2 });
      expect(across).toEqual({ x: -reach, y: -1, width: reach * 2, height: 2 });
      expect(heart).toEqual({ x: -2, y: -2, width: 4, height: 4 });
    }
  });

  it('draws its heart in with its arms, an even width and never under two, so a dim twinkle is a small star and not a blob', () => {
    expect([8, 7, 6, 5].map((reach) => twinkleHeart(4, 8, reach))).toEqual([4, 4, 4, 2]);
    expect([6, 5, 4].map((reach) => twinkleHeart(4, 6, reach))).toEqual([4, 4, 2]);
    expect([6, 5, 4].map((reach) => twinkleHeart(6, 6, reach))).toEqual([6, 6, 4]);
    for (let reach = 1; reach <= 8; reach += 1) {
      const heart = twinkleHeart(4, 8, reach);
      expect(heart % 2).toBe(0);
      expect(heart).toBeGreaterThanOrEqual(2);
    }
  });

  it("draws a prize's light as one gold star at every reach it pulses through, the same for the raid and the win card", () => {
    expect(prizeGleamRects(PRIZE_GLEAM_REACH)).toEqual(twinkleRects(8, 2, 4));
    expect(prizeGleamRects(PRIZE_GLEAM_LEAST)).toEqual(twinkleRects(5, 2, 2));
    for (let reach = PRIZE_GLEAM_LEAST; reach <= PRIZE_GLEAM_REACH; reach += 1) {
      for (const rect of prizeGleamRects(reach)) {
        // Inside the square the card cuts each reach into, on whole pixels.
        expect(rect.x).toBeGreaterThanOrEqual(-PRIZE_GLEAM_REACH);
        expect(rect.x + rect.width).toBeLessThanOrEqual(PRIZE_GLEAM_REACH);
        expect(Number.isInteger(rect.x) && Number.isInteger(rect.y)).toBe(true);
      }
    }
  });
});
