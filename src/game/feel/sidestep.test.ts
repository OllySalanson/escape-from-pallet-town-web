import { describe, expect, it } from 'vitest';
import { SIDESTEP_MS, sidestepAt } from './sidestep';

describe('out of the way of a miss', () => {
  it('goes, stays for the blow to pass, and comes home', () => {
    expect(sidestepAt(0)).toEqual({ x: 0, up: 0 });
    expect(sidestepAt(SIDESTEP_MS)).toEqual({ x: 0, up: 0 });
    expect(sidestepAt(120)).toEqual({ x: 16, up: 0 });
    const way = Array.from({ length: SIDESTEP_MS }, (_, ms) => sidestepAt(ms));
    expect(Math.max(...way.map(({ up }) => up))).toBeGreaterThan(3);
    expect(Math.min(...way.map(({ x }) => x))).toBe(0);
    // Quicker than the lean it is out of the way of (`LUNGE_MS`).
    expect(SIDESTEP_MS).toBeLessThan(400);
  });
});
