import { describe, expect, it } from 'vitest';
import { getItemById } from '../items';
import { cacheSurprise, SURPRISE_ONE_IN, SURPRISES } from './cacheSurprise';

const HIDE = [
  { itemId: 'poke-ball', quantity: 2 },
  { itemId: 'lamp-oil', quantity: 1 },
];
const SEEDS = Array.from({ length: 6_000 }, (_, index) => Math.imul(index + 1, 0x9e3779b1) >>> 0);

describe('something under the usual thing in a hiding place', () => {
  it('comes about one time in six, and is the same however often the raid is asked', () => {
    const found = SEEDS.map((seed) => cacheSurprise(seed, 'heron-hide', HIDE));
    const share = found.filter(Boolean).length / SEEDS.length;
    expect(share).toBeGreaterThan(1 / SURPRISE_ONE_IN - 0.02);
    expect(share).toBeLessThan(1 / SURPRISE_ONE_IN + 0.02);
    expect(SEEDS.map((seed) => cacheSurprise(seed, 'heron-hide', HIDE))).toEqual(found);
    // Every one of them turns up.
    expect(new Set(found.filter(Boolean))).toEqual(new Set(SURPRISES));
  });

  it('is rolled for each place by itself, so two beside each other do not both have one or neither', () => {
    const same = SEEDS.filter((seed) => Boolean(cacheSurprise(seed, 'heron-hide', HIDE)) && Boolean(cacheSurprise(seed, 'hive-row', HIDE)));
    expect(same.length / SEEDS.length).toBeLessThan(0.05);
    expect(same.length).toBeGreaterThan(0);
  });

  it('is never more of what the place pays anyway', () => {
    const pays = [{ itemId: 'sitrus-berry' }, { itemId: 'great-ball' }];
    for (const seed of SEEDS) {
      expect(['super-potion', 'repel', undefined]).toContain(cacheSurprise(seed, 'orchard', pays));
    }
  });

  it('takes one square of the pack', () => {
    for (const itemId of SURPRISES) {
      expect(getItemById(itemId)?.footprint, itemId).toEqual({ width: 1, height: 1 });
    }
  });
});
