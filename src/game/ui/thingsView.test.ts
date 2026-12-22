import { describe, expect, it } from 'vitest';
import { getItemById, ItemCategory, ITEMS } from '../items';
import { Pokemon, getSpeciesById } from '../pokemon';
import {
  ableCount,
  homeUseOf,
  pocketOf,
  staysHome,
  storedPockets,
  THINGS_POCKETS,
  whereItIsUsed,
  MEDICINE_AT_BASE,
} from './thingsView';

const item = (id: string) => getItemById(id)!;

describe('what the player owns, by pocket', () => {
  it('puts every thing in the catalogue in a pocket, and says where every one is used', () => {
    for (const definition of Object.values(ITEMS)) {
      expect(THINGS_POCKETS).toContain(pocketOf(definition));
      expect(whereItIsUsed(definition).length).toBeGreaterThan(10);
    }
  });

  it('keeps discs and stones together under TRAINING, the two things used at home', () => {
    expect(pocketOf(item('tm40-aerial-ace'))).toBe('training');
    expect(pocketOf(item('hm01-cut'))).toBe('training');
    expect(pocketOf(item('fire-stone'))).toBe('training');
    expect(homeUseOf(item('tm40-aerial-ace'))).toBe('teach');
    expect(homeUseOf(item('fire-stone'))).toBe('evolve');
    expect(homeUseOf(item('potion'))).toBeNull();
    expect(homeUseOf(item('money'))).toBeNull();
  });

  // The phone tester, 7 Dec 2026: "Take it to whoever asked for it." under a
  // description that names JOY. Every mission's thing names its giver.
  it('says whose a mission thing is by name, for every thing an errand asks for', () => {
    expect(whereItIsUsed(item('medicine-bag'))).toBe('Take it to JOY.');
    for (const definition of Object.values(ITEMS).filter((each) => each.effect.type === 'errand')) {
      expect(whereItIsUsed(definition), definition.id).not.toMatch(/whoever/);
    }
  });

  it("gives a piece of gear with U, on TEAM, and never sends the player to a PC that opens nothing", () => {
    // Missions first-hour playtest, 6 Dec 2026: JOY's LEFTOVERS had no button
    // but PUT IN THE PACK, and U said MY PC and BILL'S PC.
    expect(homeUseOf(item('leftovers'))).toBe('give');
    expect(whereItIsUsed(item('leftovers'))).toBe('Give it to one of your Pokémon on your TEAM (P).');
    expect(whereItIsUsed(item('leftovers'))).not.toMatch(/PC/);
  });

  it('files held items as GEAR, packs with the TOOLS, and furniture and clothes as STYLE', () => {
    const byCategory = (category: ItemCategory) => Object.values(ITEMS).find((definition) => definition.category === category)!;
    expect(pocketOf(byCategory(ItemCategory.Held))).toBe('gear');
    expect(pocketOf(byCategory(ItemCategory.Pack))).toBe('tools');
    expect(pocketOf(byCategory(ItemCategory.Furniture))).toBe('style');
    expect(pocketOf(byCategory(ItemCategory.Wearable))).toBe('style');
  });

  it('files medicine, balls, salvage and money where a player would look', () => {
    expect(pocketOf(item('potion'))).toBe('medicine');
    expect(pocketOf(item('poke-ball'))).toBe('balls');
    expect(pocketOf(item('money'))).toBe('salvage');
    expect(pocketOf(item('cable-coil'))).toBe('salvage');
  });

  it('reads the pockets in their own order, empty ones left out', () => {
    const pockets = storedPockets({ 'fire-stone': 1, potion: 3, money: 120, 'poke-ball': 0, 'no-such-thing': 4 });
    expect(pockets.map(({ pocket }) => pocket)).toEqual(['medicine', 'training', 'salvage']);
  });
});

describe('medicine at base', () => {
  it('says it is packed for a raid, and that the POKÉMON CENTER heals at home for nothing', () => {
    // A Pokémon on 2 HP, three Potions, and this screen said 'nothing to use
    // it on here' (AI playtest, 22 Nov); healing at the Center is free since 25 Nov.
    for (const id of ['potion', 'super-potion', 'antidote']) {
      expect(whereItIsUsed(item(id))).toContain(MEDICINE_AT_BASE);
    }
  });
});

describe('a disc or a stone counts who it would do something for', () => {
  it('counts the Pokémon a stone would evolve', () => {
    const party = [new Pokemon(getSpeciesById('pikachu')!, 10), new Pokemon(getSpeciesById('rattata')!, 10)];
    expect(ableCount(item('thunder-stone'), party)).toBe(1);
    expect(ableCount(item('fire-stone'), party)).toBe(0);
  });
});

describe('what never leaves home', () => {
  it('is what a raid cannot use: goods, clothes, furniture and an errand, but never a pack', () => {
    for (const id of ['mooring-rope', 'money', 'medicine-bag']) {
      expect(staysHome(id), id).toBe(true);
    }
    for (const id of ['potion', 'tm28-dig', 'leftovers', 'old-rod', 'raid-pack']) {
      expect(staysHome(id), id).toBe(false);
    }
  });
});
