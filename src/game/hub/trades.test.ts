import { describe, expect, it } from 'vitest';
import { Bag } from '../items';
import { Pokemon, PokemonParty } from '../pokemon';
import { getSpeciesById } from '../pokemon/species';
import { SaveManager, type StorageLike } from '../save/SaveManager';
import { Stash } from '../stash/Stash';
import {
  clampTradesMade,
  IN_GAME_TRADES,
  matSeats,
  tradeDealFor,
  tradedPokemon,
  tradeEvolution,
  traderLines,
  tradeRefusal,
} from './trades';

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

const of = (id: string, level: number): Pokemon => new Pokemon(getSpeciesById(id)!, level);

/** A save on disk holding these Pokémon, the first of them the partner. */
function saveHolding(...pokemon: Pokemon[]): { saves: SaveManager; storage: MemoryStorage; ids: string[] } {
  const storage = new MemoryStorage();
  const stash = new Stash();
  const ids = pokemon.map((each) => stash.addPokemon(each));
  stash.adoptPartner(ids[0]);
  const saves = new SaveManager(storage);
  saves.save({ party: new PokemonParty(), mapId: 'greystone-vale', position: { x: 0, y: 0 }, bag: new Bag(), stash });
  return { saves, storage, ids };
}

describe('the TRADER', () => {
  it('makes FireRed’s own nine trades, each for a kind the game has and with FireRed’s nickname', () => {
    expect(IN_GAME_TRADES.map((trade) => `${trade.wants}>${trade.gives}`)).toEqual([
      'abra>mr-mime',
      'poliwhirl>jynx',
      'nidoran-m>nidoran-f',
      'spearow>farfetchd',
      'nidorino>nidorina',
      'golduck>lickitung',
      'raichu>electrode',
      'venonat>tangela',
      'ponyta>seel',
    ]);
    for (const trade of IN_GAME_TRADES) {
      expect(getSpeciesById(trade.wants), trade.wants).toBeDefined();
      expect(tradedPokemon(trade, 12).name).toBe(trade.nickname);
    }
  });

  it('hands back his Pokémon at the level of the one that went, as FireRed does', () => {
    const mimien = tradedPokemon(IN_GAME_TRADES[0], 9);
    expect(mimien.base.id).toBe('mr-mime');
    expect(mimien.level).toBe(9);
  });

  it('evolves the four that trading evolves, traded and back, as often as asked', () => {
    expect(['kadabra', 'machoke', 'graveler', 'haunter'].map((id) => tradeEvolution(id)?.id)).toEqual([
      'alakazam',
      'machamp',
      'golem',
      'gengar',
    ]);
    expect(tradeEvolution('pidgey')).toBeUndefined();
    expect(tradeDealFor('haunter', [])).toMatchObject({ kind: 'and-back', into: { id: 'gengar' } });
    expect(tradeDealFor('abra', [])).toMatchObject({ kind: 'swap', trade: { id: 'mimien' } });
    // Each trade of his is made once; a trade and back, any time.
    expect(tradeDealFor('abra', ['mimien'])).toBeUndefined();
    expect(tradeDealFor('haunter', ['mimien', 'marc'])?.kind).toBe('and-back');
  });

  it('says why he will not take one: no trade for it, made already, out on a raid, or the partner he would keep', () => {
    const { saves, ids } = saveHolding(of('abra', 9), of('pidgey', 5), of('golduck', 30), of('kadabra', 20));
    const stash = saves.load()!.stash;
    const none = new Set<string>();
    expect(tradeRefusal(stash, ids[1], none, [])).toBe("I've no trade for a PIDGEY.");
    expect(tradeRefusal(stash, ids[2], none, ['marc'])).toBe("I've had my GOLDUCK from you already!");
    expect(tradeRefusal(stash, ids[2], new Set([ids[2]]), [])).toContain('out on a raid');
    expect(tradeRefusal(stash, ids[0], none, [])).toBe('ABRA is your partner, and stays with you.');
    expect(tradeRefusal(stash, ids[2], none, [])).toBeUndefined();
    expect(tradeRefusal(stash, ids[3], none, [])).toBeUndefined();
  });

  it('names what he is still after in FireRed’s words, and the trade and back', () => {
    expect(traderLines([])).toEqual([
      "I'm looking for the POKéMON ABRA! Wanna trade one for my MR. MIME?",
      "I'm after 8 more besides.",
      'And a KADABRA, MACHOKE, GRAVELER or HAUNTER traded to my game and back evolves on the way.',
    ]);
    expect(traderLines(['mimien'])[0]).toBe("I'm looking for the POKéMON POLIWHIRL! Wanna trade one for my JYNX?");
    expect(traderLines(IN_GAME_TRADES.map((trade) => trade.id))[0]).toContain('every trade');
    expect(traderLines([]).join(' ')).toContain('KADABRA, MACHOKE, GRAVELER or HAUNTER');
  });

  it('keeps only trades it knows, once each', () => {
    expect(clampTradesMade(['marc', 'marc', 'nope', 3])).toEqual(['marc']);
    expect(clampTradesMade('marc')).toEqual([]);
  });
});

describe('a trade, written', () => {
  it('swaps the Pokémon for his in one write, puts its gear back in the vault and never makes it twice', () => {
    const golduck = of('golduck', 30);
    golduck.giveHeldItem('leftovers');
    const { saves, storage, ids } = saveHolding(of('pidgey', 5), golduck, of('golduck', 31));

    const made = saves.makeTrade(ids[1]);
    expect(made?.lines).toEqual(['GOLDUCK went to the TRADER. MARC came back!', 'Hey, thanks! It went into THE CHEST.']);
    // Who the harbour shows going, and who it shows coming.
    expect(made?.traded).toEqual({ gave: { speciesId: 'golduck', isShiny: false }, got: { speciesId: 'lickitung', isShiny: false }, comesBack: false, isPartner: false });
    const after = new SaveManager(storage).load()!;
    const kinds = after.stash.listPokemon().map((stored) => stored.pokemon.base.id);
    expect(kinds).toEqual(['pidgey', 'golduck', 'lickitung']);
    const marc = after.stash.listPokemon().find((stored) => stored.pokemon.base.id === 'lickitung')!.pokemon;
    expect([marc.name, marc.level]).toEqual(['MARC', 30]);
    expect(after.stash.itemCount('leftovers')).toBe(1);
    expect(after.raidProgress.tradesMade).toEqual(['marc']);
    // The other Golduck is nothing to him now.
    expect(saves.makeTrade(ids[2])).toBeUndefined();
  });

  it('evolves a trade and back where it stands, keeping its gear and its place', () => {
    const haunter = of('haunter', 25);
    haunter.giveHeldItem('leftovers');
    haunter.shiny = true;
    const { saves, storage, ids } = saveHolding(haunter);

    const made = saves.makeTrade(ids[0]);
    expect(made?.lines.at(-1)).toBe('Congratulations! Your HAUNTER evolved into GENGAR!');
    expect(made?.traded).toEqual({ gave: { speciesId: 'haunter', isShiny: true }, got: { speciesId: 'gengar', isShiny: true }, comesBack: true, isPartner: true });
    const after = new SaveManager(storage).load()!;
    const gengar = after.stash.listPokemon().find((stored) => stored.id === ids[0])!.pokemon;
    expect(gengar.base.id).toBe('gengar');
    expect(gengar.heldItemId).toBe('leftovers');
    // The partner comes back, so a trade and back is no reason to refuse one.
    expect(after.stash.partnerId()).toBe(ids[0]);
    expect(after.raidProgress.pokedexOwned).toContain(getSpeciesById('gengar')!.dexId);
  });
});

describe('who is sat on his mat', () => {
  const none = new Set<string>();

  it('is his nine, always in the same places, each with whoever you have of the kind it is for', () => {
    const { saves, ids } = saveHolding(of('pidgey', 5), of('spearow', 7), of('spearow', 12), of('abra', 9));
    const seats = matSeats(saves.load()!.stash, none, []);
    expect(seats.map(({ id }) => id)).toEqual(IN_GAME_TRADES.map(({ id }) => id));
    expect(seats.every(({ kind }) => kind === 'swap')).toBe(true);
    const farfetchd = seats.find(({ sits }) => sits.id === 'farfetchd')!;
    // The highest of yours is the one across from it, and the other behind.
    expect(farfetchd.yours.map(({ id }) => id)).toEqual([ids[2], ids[1]]);
    expect(seats.filter(({ yours }) => yours.length > 0).map(({ wants }) => wants.id)).toEqual(['abra', 'spearow']);
  });

  it('puts your partner and a shiny last, whatever their level', () => {
    const shiny = of('spearow', 40);
    shiny.shiny = true;
    const { saves, ids } = saveHolding(of('spearow', 50), shiny, of('spearow', 6));
    const seat = matSeats(saves.load()!.stash, none, []).find(({ wants }) => wants.id === 'spearow')!;
    expect(seat.yours.map(({ id }) => id)).toEqual([ids[2], ids[1], ids[0]]);
  });

  it('has the one you gave him where the one he gave you sat, for good', () => {
    const { saves, ids } = saveHolding(of('pidgey', 5), of('golduck', 30), of('golduck', 31));
    saves.makeTrade(ids[1]);
    const game = saves.load()!;
    const seats = matSeats(game.stash, none, game.raidProgress.tradesMade ?? []);
    const at = IN_GAME_TRADES.findIndex(({ id }) => id === 'marc');
    expect(seats[at]).toMatchObject({ id: 'marc', kind: 'settled', nickname: 'MARC', yours: [] });
    expect(seats[at].sits.id).toBe('golduck');
  });

  it('makes a place for each kind of yours that only a trade evolves, while there is one at home', () => {
    const { saves } = saveHolding(of('pidgey', 5), of('kadabra', 20), of('haunter', 25), of('haunter', 27));
    const seats = matSeats(saves.load()!.stash, none, []);
    expect(seats.slice(IN_GAME_TRADES.length).map(({ kind, sits, yours }) => [kind, sits.id, yours.length])).toEqual([
      ['and-back', 'alakazam', 1],
      ['and-back', 'gengar', 2],
    ]);
  });
});
