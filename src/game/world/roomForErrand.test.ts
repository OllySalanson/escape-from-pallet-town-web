import { describe, expect, it } from 'vitest';
import { Bag } from '../items/Bag';
import { thingsToPutDown, thingsToPutDownForPokemon } from './roomForErrand';
import { Pokemon } from '../pokemon';
import { PIDGEY } from '../pokemon/species';
import { pokemonCargo } from '../pokemon/pokemonCargo';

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

  // THE DAY-CARE's FEED SACK, four squares of a full pack: it took the balls and the SUPER POTION (playtest, 23 Dec 2026).
  it('puts the cheapest down first, and no more of it than makes room', () => {
    const bag = packedFull({ 'poke-ball': 3, 'super-potion': 1, antidote: 1, 'oran-berry': 3, 'pecha-berry': 2 });
    expect(bag.wouldTakeFind('feed-sack', 1)).toBe(false);
    const putDown = thingsToPutDown(bag, 'feed-sack', 1, nothingKept)!;
    expect(putDown).toEqual([{ itemId: 'oran-berry', quantity: 3 }, { itemId: 'pecha-berry', quantity: 1 }]);
    for (const line of putDown) bag.remove(line.itemId, line.quantity);
    expect(bag.wouldTakeFind('feed-sack', 1)).toBe(true);
  });

  it('goes on to money and then to what Bill asks least for, and leaves what he never sells', () => {
    const bag = packedFull({ leftovers: 1, 'great-ball': 1, 'poke-ball': 1, antidote: 1, money: 40, 'oran-berry': 1 });
    expect(thingsToPutDown(bag, 'feed-sack', 1, nothingKept)).toEqual([
      { itemId: 'oran-berry', quantity: 1 },
      { itemId: 'money', quantity: 40 },
      { itemId: 'antidote', quantity: 1 },
      { itemId: 'poke-ball', quantity: 1 },
    ]);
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

// Missions first-hour playtest, 6 Dec 2026: a second raid's smaller pack
// filled on the way, and the PIDGEY waiting by YOUR THINGS was refused.
describe('room for a Pokémon waiting where the last raid fell', () => {
  const pidgey = () => pokemonCargo('incoming', new Pokemon(PIDGEY, 2));

  it('is nothing to put down when it goes in as it is', () => {
    expect(thingsToPutDownForPokemon(new Bag(), pidgey(), nothingKept)).toEqual([]);
  });

  it('puts down the workshop’s materials first, as little as makes room, and then it goes in', () => {
    // A cable coil is a 2x2 square, a PIDGEY's own shape.
    const bag = packedFull({ 'cable-coil': 1, 'great-ball': 1, 'poke-ball': 2 });
    expect(bag.fitsCargo(pidgey())).toBe(false);
    const putDown = thingsToPutDownForPokemon(bag, pidgey(), nothingKept)!;
    expect(putDown).toEqual([{ itemId: 'cable-coil', quantity: 1 }]);
    for (const line of putDown) bag.remove(line.itemId, line.quantity);
    expect(bag.fitsCargo(pidgey()) || bag.tidyWouldFitCargo(pidgey())).toBe(true);
  });

  it('puts down only as many of one thing as make room', () => {
    const bag = packedFull({});
    const putDown = thingsToPutDownForPokemon(bag, pidgey(), nothingKept)!;
    expect(putDown).toEqual([{ itemId: 'potion', quantity: 4 }]);
  });

  it('never puts down a favour’s thing, and is null when nothing else would make room', () => {
    const bag = packedFull({});
    expect(thingsToPutDownForPokemon(bag, pidgey(), (id) => id === 'potion')).toBeNull();
  });
});
