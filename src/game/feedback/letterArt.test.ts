import { describe, expect, it } from 'vitest';
import { LETTER_THINGS } from './letterArt';
import { flownTo } from './letterDesk';

describe('the things on the desk', () => {
  it('are drawn inside their own pictures, every one of them', () => {
    for (const [name, { wide, tall, paint }] of Object.entries(LETTER_THINGS)) {
      let drawn = 0;
      const outside: string[] = [];
      paint((x, y) => {
        drawn += 1;
        if (x < 0 || y < 0 || x >= wide || y >= tall || !Number.isInteger(x) || !Number.isInteger(y)) outside.push(`${x},${y}`);
      });
      expect(outside, name).toEqual([]);
      expect(drawn, name).toBeGreaterThan(0);
    }
  });
});

describe('the PIDGEY that takes it', () => {
  it('drops off the edge of the desk, and then climbs away to the left for good', () => {
    const heights = Array.from({ length: 60 }, (_beat, beat) => flownTo(beat));
    expect(Math.max(...heights.map(({ y }) => y))).toBeGreaterThan(0);
    expect(heights.at(-1)!.y).toBeLessThan(-150);
    expect(heights.every(({ x }, beat) => beat === 0 || x < heights[beat - 1].x)).toBe(true);
  });
});
