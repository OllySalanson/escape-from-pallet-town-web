import { describe, expect, it } from 'vitest';
import { MoveCategory } from '../pokemon/MoveBase';
import { PokemonType } from '../pokemon/PokemonType';
import { heardOff, shownOff } from './showsOff';

describe('a move it has just learned', () => {
  it("is shown as what it is, and as a blow's star where it has no picture of its own", () => {
    expect(shownOff({ name: 'Ember', type: PokemonType.Fire, power: 40, category: MoveCategory.Special })).toBe('fire');
    expect(shownOff({ name: 'Growl', type: PokemonType.Normal, power: 0, category: MoveCategory.Status })).toBe('voice');
    expect(shownOff({ name: 'Bite', type: PokemonType.Dark, power: 60, category: MoveCategory.Special })).toBe('blow');
  });

  it('is only the lean for one that does nothing to be seen, and never a blow', () => {
    expect(shownOff({ name: 'Focus Energy', type: PokemonType.Normal, power: 0, category: MoveCategory.Status })).toBeNull();
    expect(heardOff({ category: MoveCategory.Status })).toBe('statusMove');
    expect(heardOff({ category: MoveCategory.Physical })).toBe('hitPhysical');
    expect(heardOff({ category: MoveCategory.Special })).toBe('hitSpecial');
  });
});
