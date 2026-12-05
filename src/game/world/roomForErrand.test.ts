import { describe, expect, it } from 'vitest';
import { Bag } from '../items/Bag';
import { thingsToPutDown } from './roomForErrand';

const nothingKept = (): boolean => false;

/** A pack filled to its last square with these, stacking where they stack. */
function packedFull(lines: Record<string, number>): Bag {
  const bag = new Bag();
  for (const [itemId, quantity] of Object.entries(lines)) {
    for (let each = 0; each < quantity; each += 1) {
      bag.add(itemId, 1);
    }
  }
  // Fill whatever is left with Potions, one square each.
  while (bag.add('potion', 1)) {
    // keep going
  }
  return bag;
}

describe('room for somebody’s lost thing', () => {
  it('is nothing to put down when it goes in as it is', () => {
    expect(thingsToPutDown(new Bag(), 'medicine-bag', 1, nothingKept)).toEqual([]);
  });

  it('puts down the workshop’s materials before anything a raid uses', () => {
    // The phone playtest, 5 Dec 2026: lamp oil, a Great Ball, Poké Balls and Potions walked over on the way.
    const bag = packedFull({ 'lamp-oil': 1, 'great-ball': 1, 'poke-ball': 2 });
    expect(bag.wouldTakeFind('medicine-bag', 1)).toBe(false);
    const putDown = thingsToPutDown(bag, 'medicine-bag', 1, nothingKept);
    expect(putDown).toEqual([{ itemId: 'lamp-oil', quantity: 1 }]);
  });

  it('puts down as few things as make room, and then it goes in', () => {
    const bag = packedFull({});
    const putDown = thingsToPutDown(bag, 'medicine-bag', 1, nothingKept)!;
    expect(putDown).not.toBeNull();
    for (const line of putDown) bag.remove(line.itemId, line.quantity);
    expect(bag.wouldTakeFind('medicine-bag', 1)).toBe(true);
    // Two squares' worth of Potions, never the whole stack.
    expect(putDown.reduce((sum, line) => sum + line.quantity, 0)).toBeLessThanOrEqual(2);
  });

  it('never puts down another errand’s thing', () => {
    const bag = packedFull({ 'lamp-oil': 1 });
    const putDown = thingsToPutDown(bag, 'medicine-bag', 1, (id) => id === 'lamp-oil');
    expect(putDown?.some((line) => line.itemId === 'lamp-oil')).toBe(false);
  });

  it('is null when nothing it may put down would make room', () => {
    const bag = packedFull({});
    expect(thingsToPutDown(bag, 'medicine-bag', 1, () => true)).toBeNull();
  });
});
