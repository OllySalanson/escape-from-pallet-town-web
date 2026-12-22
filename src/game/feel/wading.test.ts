import { describe, expect, it } from 'vitest';
import { BITS_MS, bitsAt, bladeShiver } from './wading';

describe('wading into tall grass', () => {
  it('shivers the blades a pixel either way, and then they are still', () => {
    expect(new Set([0, 60, 120, 180].map(bladeShiver))).toEqual(new Set([1, -1, 0]));
    expect(bladeShiver(400)).toBe(0);
    expect(bladeShiver(100_000)).toBe(0);
  });

  it('throws a few bits up, in whole pixels, and they are gone inside half a second', () => {
    const heights = [0, 60, 150, 300, 400].map((since) => bitsAt(since, 0));
    expect(heights.flat().every(({ x, y }) => Number.isInteger(x) && Number.isInteger(y))).toBe(true);
    expect(Math.min(...bitsAt(150, 0).map(({ y }) => y))).toBeLessThan(Math.min(...bitsAt(0, 0).map(({ y }) => y)));
    expect(bitsAt(BITS_MS, 0)).toEqual([]);
    expect(BITS_MS).toBeLessThan(500);
  });

  it('leads with one side and then the other', () => {
    expect(bitsAt(0, 0)[0].x).toBeLessThan(0);
    expect(bitsAt(0, 1)[0].x).toBeGreaterThan(0);
  });
});
