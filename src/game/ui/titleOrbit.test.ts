import { describe, expect, it } from 'vitest';
import { orbitAt } from './titleOrbit';

describe('TEAM PLANET going over the title', () => {
  it('leaves the title alone at first, goes over once in a while, and is out of sight for most of it', () => {
    expect(orbitAt(0)).toBeNull();
    const seconds = Array.from({ length: 120 }, (_second, at) => orbitAt(at * 1000));
    const over = seconds.filter((at) => at !== null);
    expect(over.length).toBeGreaterThan(20);
    expect(over.length).toBeLessThan(60);
    for (const at of over) {
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(1);
    }
  });
});
