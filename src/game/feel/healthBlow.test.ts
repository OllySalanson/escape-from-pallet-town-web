import { describe, expect, it } from 'vitest';
import { HEALTH_BLOW_MS, healthBlow } from './healthBlow';

describe('what a hit took', () => {
  it('is all on the bar the moment it lands, and is gone by the end', () => {
    expect(healthBlow(40, 12, 0)).toEqual({ solid: 12, edge: 40, said: 40 });
    expect(healthBlow(40, 12, HEALTH_BLOW_MS)).toEqual({ solid: 12, edge: 12, said: 12 });
  });

  it('fills up to what a heal is bringing', () => {
    expect(healthBlow(12, 40, 0)).toEqual({ solid: 12, edge: 40, said: 12 });
    expect(healthBlow(12, 40, HEALTH_BLOW_MS)).toEqual({ solid: 40, edge: 40, said: 40 });
  });

  it('only ever runs one way, and no longer than the slide it takes the place of', () => {
    expect(HEALTH_BLOW_MS).toBeLessThanOrEqual(400);
    for (const [from, to] of [[40, 0], [3, 2], [1, 60]] as const) {
      const said = Array.from({ length: 28 }, (_each, i) => healthBlow(from, to, i * 15).said);
      expect(said).toEqual([...said].sort((a, b) => (to < from ? b - a : a - b)));
    }
  });
});
