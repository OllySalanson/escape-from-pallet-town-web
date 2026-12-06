import { describe, expect, it } from 'vitest';
import { fieldHealHint, whoToHealFirst } from './fieldHealHint';

describe("Oak's word after a fight that left somebody worn out", () => {
  it('names who, and where the medicine is', () => {
    expect(fieldHealHint([{ name: 'Bulbasaur', currentHp: 4, maxHp: 23 }], 'Potion', false)).toBe(
      'OAK: BULBASAUR is worn out! Open your PACK (B) and give it a POTION before the next fight.',
    );
  });

  it('speaks below half, as the rim calls a Pokémon hurt: a Squirtle on 6/22 walked into its last fight unwarned', () => {
    expect(fieldHealHint([{ name: 'Squirtle', currentHp: 6, maxHp: 22 }], 'Potion', false)).toMatch(/^OAK: SQUIRTLE is worn out!/);
  });

  it('says nothing at half or above, of a fainted Pokémon, with nothing to give, or once the pack is known', () => {
    expect(fieldHealHint([{ name: 'Bulbasaur', currentHp: 11, maxHp: 22 }], 'Potion', false)).toBeNull();
    expect(fieldHealHint([{ name: 'Bulbasaur', currentHp: 0, maxHp: 23 }], 'Potion', false)).toBeNull();
    expect(fieldHealHint([{ name: 'Bulbasaur', currentHp: 4, maxHp: 23 }], null, false)).toBeNull();
    expect(fieldHealHint([{ name: 'Bulbasaur', currentHp: 4, maxHp: 23 }], 'Potion', true)).toBeNull();
  });
});

describe('who medicine that heals is for first', () => {
  it('is the first worn out in the team, who fights next, though one behind is more hurt', () => {
    expect(whoToHealFirst([{ name: 'Charmander', currentHp: 8, maxHp: 18 }, { name: 'Pidgey', currentHp: 1, maxHp: 13 }])).toBe(0);
  });

  it('is the most hurt of the standing when nobody is worn out, and nobody when all are whole or down', () => {
    expect(whoToHealFirst([{ name: 'Charmander', currentHp: 16, maxHp: 18 }, { name: 'Pidgey', currentHp: 8, maxHp: 13 }])).toBe(1);
    expect(whoToHealFirst([{ name: 'Charmander', currentHp: 0, maxHp: 18 }, { name: 'Pidgey', currentHp: 13, maxHp: 13 }])).toBeUndefined();
  });

  it('passes over a fainted lead for the worn out one behind it', () => {
    expect(whoToHealFirst([{ name: 'Charmander', currentHp: 0, maxHp: 18 }, { name: 'Pidgey', currentHp: 2, maxHp: 13 }])).toBe(1);
  });
});
