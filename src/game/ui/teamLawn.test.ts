import { describe, expect, it } from 'vitest';
import { getSpeciesById, Pokemon } from '../pokemon';
import { Stash } from '../stash';
import { pickerEntries } from './boxPicker';
import { comesHome, lawnPages, leavesLawn, moreLawn, standOnLawn } from './teamLawn';

const entriesOf = (...members: readonly (readonly [string, number])[]): ReturnType<typeof pickerEntries> => {
  const stash = new Stash();
  members.forEach(([species, level]) => stash.addPokemon(new Pokemon(getSpeciesById(species)!, level), species));
  return pickerEntries(stash);
};

describe("who stands where on TEAM's lawn", () => {
  it('stands whoever can fight first, the strongest first, and a few of them in the middle', () => {
    const entries = entriesOf(['rattata', 5], ['pidgey', 9], ['mankey', 7]);
    entries.find(({ id }) => id === 'pidgey')!.pokemon.currentHp = 0;
    expect(standOnLawn(entries, 5, 10)).toEqual([null, 'mankey', 'rattata', 'pidgey', null, null, null, null, null, null]);
  });

  it('fills it from the back when there are more than it shows', () => {
    const entries = entriesOf(['rattata', 5], ['pidgey', 9], ['mankey', 7]);
    expect(standOnLawn(entries, 2, 2)).toEqual(['pidgey', 'mankey', 'rattata']);
  });

  it('lays another row in front of them and moves nobody', () => {
    expect(moreLawn(['a', null, 'b'], 6)).toEqual(['a', null, 'b', null, null, null]);
    expect(moreLawn(['a', 'b', 'c'], 2)).toEqual(['a', 'b', 'c']);
  });

  it('leaves the place of whoever goes empty, and has them home to it', () => {
    const lawn = ['a', 'b', 'c'];
    const gone = leavesLawn(lawn, 'b');
    expect(gone).toEqual(['a', null, 'c']);
    expect(comesHome(gone, 'b', 1, 0, 3)).toEqual(lawn);
  });

  it('gives somebody else the first empty place in view', () => {
    expect(comesHome(['a', null, null, 'd'], 'e', undefined, 2, 4)).toEqual(['a', null, 'e', 'd']);
    // Their own old place has somebody on it now.
    expect(comesHome(['a', null], 'e', 0, 0, 2)).toEqual(['a', 'e']);
  });

  it('moves only one of them where every place in view is taken', () => {
    expect(comesHome(['a', 'b', 'c', null], 'e', undefined, 0, 3)).toEqual(['a', 'b', 'e', 'c']);
    expect(comesHome(['a', 'b', 'c'], 'e', undefined, 0, 3)).toEqual(['a', 'b', 'e', 'c']);
  });

  it('counts the pages anybody stands on', () => {
    expect(lawnPages([], 4)).toBe(1);
    expect(lawnPages(['a', null, null, null, null], 2)).toBe(1);
    expect(lawnPages(['a', null, null, 'd'], 2)).toBe(2);
  });
});
