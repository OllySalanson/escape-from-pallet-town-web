import { describe, expect, it } from 'vitest';
import { PUFF_MS, puffAt, speckInk } from './heelPuffs';

describe("the puff at a runner's heels", () => {
  it('is two or three specks, gone before the next step but one, in whole pixels', () => {
    for (let since = 0; since < PUFF_MS; since += 10) {
      const specks = puffAt(since, 3, { x: 1, y: 0 });
      expect(specks.length === 2 || specks.length === 3).toBe(true);
      expect(specks.every(({ x, y, size }) => [x, y, size].every(Number.isInteger) && size >= 1)).toBe(true);
    }
    expect(puffAt(PUFF_MS, 3, { x: 1, y: 0 })).toEqual([]);
    expect(PUFF_MS).toBeLessThanOrEqual(300);
  });

  it('is thrown back from the way the runner is going, and shrinks as it goes', () => {
    const middle = (since: number, x: number): number => puffAt(since, 4, { x, y: 0 }).reduce((sum, speck) => sum + speck.x, 0);
    expect(middle(200, 1)).toBeLessThan(middle(0, 1));
    expect(middle(200, -1)).toBeGreaterThan(middle(0, -1));
    expect(puffAt(PUFF_MS - 10, 4, { x: 1, y: 0 })[0].size).toBeLessThan(puffAt(0, 4, { x: 1, y: 0 })[0].size);
  });

  it("wears the ground's own colour, lighter and darker", () => {
    expect(speckInk([100, 100, 100], false)).toBe(0x4a4a4a);
    expect(speckInk([100, 100, 100], true)).toBeGreaterThan(0x646464);
  });
});
