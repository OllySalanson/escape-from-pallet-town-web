import { describe, expect, it } from 'vitest';
import { HAT_LANDS_MS, hatComesDown } from './hatWorn';

const FALL = 13;
const hat = hatComesDown(FALL);
const every = (until: number): readonly number[] => Array.from({ length: Math.ceil(until / 15) }, (_each, step) => step * 15);

describe('the sun hat found', () => {
  it('is held up to be seen, then comes down from side to side and ends on their head', () => {
    expect(every(300).map((up) => hat.moves(up))).toEqual(every(300).map(() => ({ x: 0, y: 0 })));
    const down = every(HAT_LANDS_MS + 15).map((up) => hat.moves(up));
    expect(Math.min(...down.map(({ x }) => x))).toBeLessThan(0);
    expect(Math.max(...down.map(({ x }) => x))).toBeGreaterThan(1);
    down.slice(1).forEach(({ y }, step) => expect(y).toBeGreaterThanOrEqual(down[step].y));
    expect(hat.moves(HAT_LANDS_MS)).toEqual({ x: 0, y: FALL });
    // On before most people have read the line, and a tap has it on at once (`HandedOver.landed`).
    expect(HAT_LANDS_MS).toBeLessThan(1_300);
  });

  it('has the light gone from behind it by the time it is on them, so their face is seen', () => {
    expect(hat.lit(0)).toBe(1);
    expect(hat.lit(HAT_LANDS_MS)).toBe(0);
  });

  it('puffs a little straw as it lands, both ways, and that is all', () => {
    const drawn = (up: number): readonly number[] => {
      const across: number[] = [];
      hat.draws((x) => across.push(x), { x: 100, y: 50 }, up);
      return across;
    };
    expect(drawn(HAT_LANDS_MS - 1)).toEqual([]);
    expect(drawn(HAT_LANDS_MS + 60).filter((x) => x < 100)).toHaveLength(3);
    expect(drawn(HAT_LANDS_MS + 60).filter((x) => x > 100)).toHaveLength(3);
    expect(drawn(HAT_LANDS_MS + 600)).toEqual([]);
  });
});
