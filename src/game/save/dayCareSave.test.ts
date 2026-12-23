import { describe, expect, it } from 'vitest';

import { Bag } from '../items';
import { CHARMANDER, Pokemon, PokemonParty, getSpeciesById } from '../pokemon';
import { createStartingStash } from '../stash';
import { SaveManager, type StorageLike } from './SaveManager';
import { checkOnLines, dayCareReport, raidsCompleted, takenBackReport } from '../hub/dayCare';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

/** The partner, a Pidgey, and a Charmander one level short of a move it has no room for. */
function seedSave(storage: MemoryStorage): { charmander: string; pidgey: string } {
  const stash = createStartingStash();
  const charmander = stash.addPokemon(new Pokemon(CHARMANDER, 18));
  const pidgey = stash.addPokemon(new Pokemon(getSpeciesById('pidgey')!, 4));
  new SaveManager(storage).save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 0, y: 0 },
    bag: new Bag(),
    stash,
  });
  return { charmander, pidgey };
}

describe('leaving somebody with the Day-Care Man, and having them back', () => {
  it('takes them out of the vault in one write, and says who it was', () => {
    const storage = new MemoryStorage();
    const ids = seedSave(storage);

    expect(new SaveManager(storage).leaveAtDayCare(ids.charmander)).toEqual({ name: 'Charmander' });

    const saved = new SaveManager(storage).load()!;
    expect(saved.stash.dayCare()?.id).toBe(ids.charmander);
    expect(saved.stash.listPokemon().map((stored) => stored.id)).not.toContain(ids.charmander);
  });

  it('gives it back grown, saying so, and the next screen asks about a move with no room', () => {
    const storage = new MemoryStorage();
    const ids = seedSave(storage);
    new SaveManager(storage).leaveAtDayCare(ids.charmander);

    // Two raids go out and come home without it.
    new SaveManager(storage).recordDeployment('pallet-town');
    new SaveManager(storage).recordDeployment('pallet-town');

    const saved = new SaveManager(storage).load()!;
    const report = dayCareReport(saved.stash.dayCare()!, raidsCompleted(saved.raidProgress, saved.raidInFlight));
    expect(checkOnLines(report).join(' ')).toContain('By level, it’s grown by 1.');
    // Saying so takes nothing back.
    expect(saved.stash.dayCare()?.pokemon.level).toBe(18);

    const taken = new SaveManager(storage).takeBackFromDayCare()!;
    expect(takenBackReport(taken)).toContain('CHARMANDER is Lv 19 now.');
    expect(takenBackReport(taken)).toContain('It wants to learn SMOKESCREEN, but it has no room.');

    const back = new SaveManager(storage)
      .load()!
      .stash.listPokemon()
      .find((stored) => stored.id === ids.charmander)!;
    expect(back.pokemon.level).toBe(19);
    expect(back.pokemon.base.id).toBe('charmander');
    expect(back.pokemon.pendingMoves.map((move) => move.name)).toEqual(['Smokescreen']);
    expect(new SaveManager(storage).load()!.stash.dayCare()).toBeNull();
  });

  it('refuses the only Pokémon at base without writing anything', () => {
    const storage = new MemoryStorage();
    const stash = createStartingStash();
    new SaveManager(storage).save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 0, y: 0 },
      bag: new Bag(),
      stash,
    });
    const before = storage.getItem([...(storage as unknown as { values: Map<string, string> }).values.keys()][0]);

    expect(new SaveManager(storage).leaveAtDayCare(stash.partnerId()!)).toEqual({ refusal: 'Oh? You only have one Pokémon.' });

    expect(storage.getItem([...(storage as unknown as { values: Map<string, string> }).values.keys()][0])).toBe(before);
  });
});
