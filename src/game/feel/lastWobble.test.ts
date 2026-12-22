import { describe, expect, it } from 'vitest';
import { CLICK_MS, LAST_WOBBLE_MS, clickStars, darkRoundThePool, lastWobbleLineMs, wobblePose } from './lastWobble';

const through = (caught: boolean) =>
  Array.from({ length: LAST_WOBBLE_MS + CLICK_MS }, (_, ms) => wobblePose(ms, caught));

describe('the last wobble', () => {
  it('leans one way, then the other, then stands upright', () => {
    const angles = through(true).map((pose) => pose.angle);
    const left = angles.indexOf(Math.min(...angles));
    const right = angles.indexOf(Math.max(...angles));
    expect(angles[left]).toBeLessThan(-15);
    expect(angles[right]).toBeGreaterThan(15);
    expect(left).toBeLessThan(right);
    expect(wobblePose(LAST_WOBBLE_MS, true).angle).toBe(0);
  });

  it('hangs at the end of each lean', () => {
    const angles = through(true).slice(0, LAST_WOBBLE_MS).map((pose) => pose.angle);
    const still = (angle: number): number => angles.filter((each) => each === angle).length;
    expect(still(Math.min(...angles))).toBeGreaterThan(60);
    expect(still(Math.max(...angles))).toBeGreaterThan(60);
  });

  it('never gives the answer away before it is upright', () => {
    for (let ms = 0; ms < LAST_WOBBLE_MS; ms += 1) {
      expect(wobblePose(ms, true)).toEqual(wobblePose(ms, false));
      expect(clickStars(ms, true)).toEqual([]);
    }
    expect(wobblePose(LAST_WOBBLE_MS, true).clicked).toBe(true);
    expect(wobblePose(LAST_WOBBLE_MS, false).clicked).toBe(false);
    expect(clickStars(LAST_WOBBLE_MS + 50, false)).toEqual([]);
    expect(clickStars(LAST_WOBBLE_MS + 50, true)).toHaveLength(3);
  });

  it('lights the field again before the next line', () => {
    expect(wobblePose(LAST_WOBBLE_MS / 2, true).dark).toBeGreaterThan(0.4);
    expect(wobblePose(LAST_WOBBLE_MS + CLICK_MS, true).dark).toBe(0);
  });

  it('moves the ball in whole pixels, and only a catch waits for the click', () => {
    for (const pose of through(true)) {
      expect(Number.isInteger(pose.x) && Number.isInteger(pose.y)).toBe(true);
    }
    expect(lastWobbleLineMs(true) - lastWobbleLineMs(false)).toBe(CLICK_MS);
  });

  it('darkens everything once but the pool the ball lies in', () => {
    const bands = darkRoundThePool(60);
    const over = (x: number, y: number) => bands.filter((band) => x >= band.x && x < band.x + band.width && y >= band.y && y < band.y + band.height);
    for (let y = -60; y < 60; y += 1) {
      for (let x = -60; x < 60; x += 1) {
        const far = Math.hypot(x + 0.5, y + 0.5);
        expect(over(x, y).map(({ share }) => share)).toEqual(far < 22 ? [] : far > 37 ? [1] : over(x, y).length === 0 ? [] : [expect.any(Number)]);
      }
    }
    // Wide enough for the ball at the end of its roll.
    expect(Math.max(...through(true).map(({ x }) => Math.abs(x))) + 8).toBeLessThan(22);
  });
});
