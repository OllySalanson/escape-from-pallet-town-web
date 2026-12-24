import { describe, expect, it } from 'vitest';
import { GLAD_MS, HEARTS_AT_MS, HER_JUMPS, gladAt } from './bagComesHome';

const every = Array.from({ length: Math.ceil(GLAD_MS / 10) + 1 }, (_each, step) => ({ ms: step * 10, ...gladAt(step * 10, 'up') }));

describe('JOY at her bag come home', () => {
  it('jumps three times, the middle one the highest, and is on the ground between them and after', () => {
    const highest = HER_JUMPS.map(({ at, ms }) => Math.max(...every.filter((now) => now.ms >= at && now.ms < at + ms).map(({ lift }) => lift)));
    expect(highest).toEqual([6, 13, 5]);
    for (const { ms, lift } of every) {
      if (!HER_JUMPS.some(({ at, ms: long }) => ms > at && ms < at + long)) {
        expect(lift, `${ms} ms`).toBe(0);
      }
    }
  });

  it.each(['up', 'right', 'down', 'left'] as const)('goes right round in the air on the big one, and lands facing them: %s', (them) => {
    const [, spin] = HER_JUMPS;
    const turns = Array.from({ length: spin.ms }, (_each, ms) => gladAt(spin.at + ms, them).facing);
    expect(new Set(turns)).toEqual(new Set(['up', 'right', 'down', 'left']));
    expect(turns[0]).toBe(them);
    expect(turns.at(-1)).toBe(them);
    expect(gladAt(0, them).facing).toBe(them);
    expect(gladAt(GLAD_MS, them).facing).toBe(them);
  });

  it('has hearts come off her at the top of it, none before, and none left at the end', () => {
    expect(gladAt(HEARTS_AT_MS - 1, 'up').hearts).toEqual([]);
    expect(gladAt(HEARTS_AT_MS, 'up').hearts).toHaveLength(5);
    expect(gladAt(HEARTS_AT_MS, 'up').lift).toBeGreaterThanOrEqual(12);
    expect(gladAt(GLAD_MS, 'up').hearts).toEqual([]);
    // Never one on another, from the first of them.
    const first = gladAt(HEARTS_AT_MS, 'up').hearts;
    for (const [index, a] of first.entries()) {
      for (const b of first.slice(index + 1)) {
        expect(Math.max(Math.abs(a.across - b.across), Math.abs(a.up - b.up))).toBeGreaterThanOrEqual(4);
      }
    }
    // To both sides of her, for the player is right behind her.
    const spread = gladAt(HEARTS_AT_MS + 300, 'up').hearts.map(({ across }) => across);
    expect(Math.min(...spread)).toBeLessThan(-12);
    expect(Math.max(...spread)).toBeGreaterThan(12);
  });
});
