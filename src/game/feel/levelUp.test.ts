import { describe, expect, it } from 'vitest';
import { LEVEL_LIGHT_MS, expFills, fillMs, levelHop, levelLight } from './levelUp';

describe('experience going in', () => {
  it('runs from where the bar stood to where it stands', () => {
    expect(expFills(0.2, 0.6, 0)).toEqual([{ from: 0.2, to: 0.6 }]);
  });

  it('fills to the end for a level and begins again, once for each', () => {
    expect(expFills(0.7, 0.3, 1)).toEqual([{ from: 0.7, to: 1 }, { from: 0, to: 0.3 }]);
    expect(expFills(0.7, 0.3, 3)).toEqual([{ from: 0.7, to: 1 }, { from: 0, to: 1 }, { from: 0, to: 1 }, { from: 0, to: 0.3 }]);
  });

  it('is never slower than a beat and a half', () => {
    expect(fillMs({ from: 0, to: 1 })).toBeLessThanOrEqual(700);
    expect(fillMs({ from: 0.5, to: 0.51 })).toBeGreaterThan(150);
  });
});

describe('a level going up', () => {
  it('climbs in whole pixels, and is gone when it says it is', () => {
    const at = (since: number) => levelLight(since);
    for (let since = 0; since < LEVEL_LIGHT_MS; since += 20) {
      expect(at(since).every(({ x, y, width, height }) => [x, y, width, height].every(Number.isInteger) && height > 0)).toBe(true);
    }
    expect(at(300).length).toBeGreaterThan(3);
    expect(Math.max(...at(400).map(({ y }) => y))).toBeGreaterThan(Math.max(...at(100).map(({ y }) => y)));
    expect(at(LEVEL_LIGHT_MS)).toEqual([]);
  });

  it('hops once, once smaller, and stands', () => {
    expect(levelHop(140)).toBeGreaterThan(levelHop(370));
    expect(levelHop(370)).toBeGreaterThan(0);
    expect([levelHop(0), levelHop(280), levelHop(460), levelHop(5000)]).toEqual([0, 0, 0, 0]);
  });
});
