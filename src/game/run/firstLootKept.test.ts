import { describe, expect, it } from 'vitest';
import { stackSizeOf } from '../items';
import { Pokemon } from '../pokemon';
import { CHARMANDER, PIDGEY } from '../pokemon/species';
import { rescuedFromLostRaid } from './firstLootKept';
import { RunManager } from './RunManager';

const FOUR = { width: 2, height: 2 };
const one = (itemId: 'potion' | 'mooring-rope' | 'great-ball' | 'antidote' | 'radio-valve' | 'poke-ball', quantity = 1) => ({ itemId, quantity }) as const;

describe('an empty square at RESCUE keeps the first find that fits', () => {
  it('keeps what was safe and is still there, and then the finds in the order they were found', () => {
    const kept = rescuedFromLostRaid(
      [one('potion', 2)],
      [one('great-ball'), one('antidote'), one('poke-ball')],
      { potion: 1, 'great-ball': 1, antidote: 1, 'poke-ball': 4 },
      FOUR,
      [],
    );
    // One of the two Potions was drunk, so its square is a find's.
    expect(kept).toEqual([one('potion'), one('great-ball'), one('antidote'), one('poke-ball')]);
  });

  it('passes over one too big for the room there is, and keeps the next', () => {
    // A radio valve is two squares, and there is one.
    const kept = rescuedFromLostRaid([one('potion', 3)], [one('radio-valve'), one('great-ball')], { potion: 3, 'radio-valve': 1, 'great-ball': 1 }, FOUR, []);
    expect(kept).toEqual([one('potion', 3), one('great-ball')]);
  });

  it('keeps no more of a find than was found, still carried, or fits', () => {
    expect(rescuedFromLostRaid([], [one('great-ball', 9)], { 'great-ball': 9 }, FOUR, [])).toEqual([one('great-ball', 4)]);
    // Put down on the way: it is not there to keep.
    expect(rescuedFromLostRaid([], [one('great-ball', 2)], {}, FOUR, [])).toEqual([]);
    // Brought at risk and found once: one of them was a find.
    expect(rescuedFromLostRaid([], [one('potion')], { potion: 3 }, FOUR, [])).toEqual([one('potion')]);
  });

  it('keeps a square\'s worth of a kind that stacks, not one of it', () => {
    const bundle = stackSizeOf('money');
    const kept = rescuedFromLostRaid([one('potion', 3)], [{ itemId: 'money', quantity: bundle * 2 }], { potion: 3, money: bundle * 2 }, FOUR, []);
    expect(kept).toEqual([one('potion', 3), { itemId: 'money', quantity: bundle }]);
  });

  it('keeps nothing where a friend has all the room', () => {
    const friend = { cargoId: 'secured-0', name: 'Pidgey', width: 2, height: 2 };
    expect(rescuedFromLostRaid([], [one('great-ball')], { 'great-ball': 1 }, FOUR, [friend])).toEqual([]);
  });
});

describe('a lost raid settles by it', () => {
  const raid = (safe: readonly { itemId: 'potion'; quantity: number }[]) => {
    const partner = new Pokemon(CHARMANDER, 6);
    const manager = new RunManager();
    manager.startRun({ party: [partner], items: [one('potion', 3)] }, { mapId: 'greystone-vale', durationMs: 60_000 }, { partner, items: safe });
    return manager;
  };

  it('banks the find, and says so in the slot the save and the card read', () => {
    const manager = raid([one('potion', 3) as { itemId: 'potion'; quantity: number }]);
    manager.registerFoundItem('great-ball', 2);
    const lost = manager.resolveWipe(undefined, { potion: 3, 'great-ball': 2 });
    expect(lost.bankedItems).toEqual([one('potion', 3), one('great-ball')]);
    expect(lost.lostItems).toEqual([one('great-ball')]);
    expect(manager.snapshot().secureSlot.items).toEqual([one('potion', 3), one('great-ball')]);
  });

  it('has a friend caught out there before any find', () => {
    const manager = raid([]);
    manager.registerFoundItem('great-ball');
    const pidgey = new Pokemon(PIDGEY, 4);
    manager.registerCaughtPokemon(pidgey);
    const lost = manager.resolveWipe(undefined, { potion: 3, 'great-ball': 1 });
    expect(lost.bankedPokemon).toContain(pidgey);
    expect(lost.bankedItems).toEqual([]);
  });

  it('changes nothing on a raid that gets out', () => {
    const manager = raid([one('potion', 1) as { itemId: 'potion'; quantity: number }]);
    manager.registerFoundItem('great-ball');
    expect(manager.snapshot().secureSlot.items).toEqual([one('potion')]);
    expect(manager.resolveEscape().bankedItems).toEqual([one('potion', 3), one('great-ball')]);
  });
});
