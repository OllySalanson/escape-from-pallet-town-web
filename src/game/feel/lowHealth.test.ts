import { describe, expect, it } from 'vitest';
import { isLow, lowBeat } from './lowHealth';

describe('a Pokemon nearly down', () => {
  it('is one with a fifth of its health or less, and still standing', () => {
    expect(isLow(20, 100)).toBe(true);
    expect(isLow(21, 100)).toBe(false);
    expect(isLow(0, 100)).toBe(false);
  });

  it('beats twice and rests, the second beat softer, and never flickers faster than three a second', () => {
    const lit = Array.from({ length: 230 }, (_, step) => lowBeat(step * 5));
    const starts = lit.filter((strength, index) => strength > 0 && strength > (lit[index - 1] ?? 0)).length;
    expect(starts).toBe(2);
    expect(lowBeat(0)).toBe(1);
    expect(lowBeat(215)).toBeLessThan(1);
    expect(lowBeat(700)).toBe(0);
    expect(lowBeat(1150)).toBe(1);
  });
});
