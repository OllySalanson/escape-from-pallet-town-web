import { describe, expect, it } from 'vitest';
import { Bag } from '../items';
import { CHARMANDER, PIDGEY, Pokemon, PokemonParty } from '../pokemon';
import { DEFAULT_RAID_PROGRESS, SaveManager, type StorageLike } from '../save/SaveManager';
import { createStartingStash } from '../stash';
import { FIRST_CONTRACT_ID } from '../objectives';
import { RETIRED_MAPS, retireMapsForTests } from '../world/mapRoster';
import { benchToKeep, flowForGame, offeredInsertions, teamOnTheBar } from './arenaKit';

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

describe("the hall's bench", () => {
  /**
   * Veteran playtest (20 Nov 2026): Tauros added on THE BENCH ("2 of 6
   * coming"), out to ARENA SQUARE and straight back in, and the rim said one
   * Pokémon was going: the hall builds its bench from the save each visit.
   */
  it('is still holding whoever was added once the hall is walked out of and into again', () => {
    const stash = createStartingStash(CHARMANDER);
    stash.addPokemon(new Pokemon(PIDGEY, 12), 'pidgey-1');
    const saves = new SaveManager(new MemoryStorage());
    saves.save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
      raidProgress: { ...DEFAULT_RAID_PROGRESS },
    });

    const first = flowForGame(saves.load()!);
    first.packSomebodyIfBenchEmpty();
    expect(first.togglePokemon('pidgey-1')).toBeFalsy();
    const kept = benchToKeep(first, saves.load()!.raidProgress.lastBench);
    expect(kept).toContain('pidgey-1');
    saves.chooseBench(kept!);

    const again = flowForGame(saves.load()!);
    expect(again.party.map((one) => one.id)).toEqual(first.party.map((one) => one.id));
    // Put away unchanged, it writes nothing.
    expect(benchToKeep(again, saves.load()!.raidProgress.lastBench)).toBeNull();
  });
  /**
   * Playtests of 22 Nov 2026: the partner fainted on a wipe, the hall stood a
   * Lv 5 Magikarp on the empty bench, and after Nurse Joy healed the partner the
   * bench still had only Magikarp on it - the stand-in had been written back as
   * the team the moment a panel was put away.
   */
  it('has the fainted partner back once healed, not the stand-in the hall chose', () => {
    const stash = createStartingStash(CHARMANDER);
    stash.addPokemon(new Pokemon(PIDGEY, 5), 'pidgey-1');
    const partner = stash.listPokemon()[0];
    partner.pokemon.currentHp = 0;
    const saves = new SaveManager(new MemoryStorage());
    saves.save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
      raidProgress: { ...DEFAULT_RAID_PROGRESS, lastBench: [partner.id] },
    });

    const hall = flowForGame(saves.load()!);
    hall.packSomebodyIfBenchEmpty();
    expect(hall.party.map((one) => one.id)).toEqual(['pidgey-1']);
    expect(benchToKeep(hall, saves.load()!.raidProgress.lastBench)).toBeNull();

    const healed = saves.load()!;
    healed.stash.recoverPokemon(partner.id);
    saves.save(healed);
    expect(flowForGame(saves.load()!).party.map((one) => one.id)).toEqual([partner.id]);
  });

  it('keeps a fainted member in their place when the team is chosen without them', () => {
    const stash = createStartingStash(CHARMANDER);
    stash.addPokemon(new Pokemon(PIDGEY, 5), 'pidgey-1');
    stash.addPokemon(new Pokemon(PIDGEY, 6), 'pidgey-2');
    const partner = stash.listPokemon()[0];
    partner.pokemon.currentHp = 0;
    const saves = new SaveManager(new MemoryStorage());
    saves.save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
      raidProgress: { ...DEFAULT_RAID_PROGRESS, lastBench: [partner.id, 'pidgey-1'] },
    });

    const hall = flowForGame(saves.load()!);
    expect(hall.togglePokemon('pidgey-2')).toBeFalsy();
    saves.chooseBench(benchToKeep(hall, saves.load()!.raidProgress.lastBench)!);

    expect(saves.load()!.raidProgress.lastBench).toEqual([partner.id, 'pidgey-1', 'pidgey-2']);
  });
});

describe('the team on the controls bar at base', () => {
  function saveWithTeam(): { saves: SaveManager; ids: readonly string[] } {
    const stash = createStartingStash(CHARMANDER);
    stash.addPokemon(new Pokemon(PIDGEY, 12), 'pidgey-1');
    stash.addPokemon(new Pokemon(PIDGEY, 14), 'pidgey-2');
    const saves = new SaveManager(new MemoryStorage());
    saves.save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
      raidProgress: { ...DEFAULT_RAID_PROGRESS },
    });
    const ids = stash.listPokemon().map((stored) => stored.id);
    saves.recordBench(ids);
    return { saves, ids };
  }

  /**
   * The captain, 1 Dec 2026, home from a raid with the Soul Badge: the bar
   * showed one of the team that went down, and the whole team again only once
   * Nurse Joy had healed them. Fainted, they could not go on the next raid, and
   * the bar showed only who could.
   */
  it('shows the whole team home from a raid, the fainted ones in their places', () => {
    const { saves, ids } = saveWithTeam();
    const home = saves.load()!;
    for (const id of [ids[0], ids[1]]) {
      home.stash.listPokemon().find((stored) => stored.id === id)!.pokemon.currentHp = 0;
    }
    saves.save(home);

    const game = saves.load()!;
    // Only one of them can go on the next raid...
    expect(flowForGame(game).party.map((stored) => stored.pokemon.name)).toHaveLength(1);
    // ...and the bar shows all three, as they went down, the fainted ones as fainted.
    const shown = teamOnTheBar(game);
    const held = new Map(game.stash.listPokemon().map((stored) => [stored.pokemon, stored.id]));
    expect(shown.map((pokemon) => held.get(pokemon))).toEqual(ids);
    expect(shown.map((pokemon) => pokemon.isFainted)).toEqual([true, true, false]);
  });

  it('is the same team once Joy has healed it', () => {
    const { saves, ids } = saveWithTeam();
    const game = saves.load()!;
    const held = new Map(game.stash.listPokemon().map((stored) => [stored.pokemon, stored.id]));
    expect(teamOnTheBar(game).map((pokemon) => held.get(pokemon))).toEqual(ids);
    expect(teamOnTheBar(game).some((pokemon) => pokemon.isFainted)).toBe(false);
  });

  it('shows the one the hall would stand when nobody has been chosen yet', () => {
    const stash = createStartingStash(CHARMANDER);
    const saves = new SaveManager(new MemoryStorage());
    saves.save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
      raidProgress: { ...DEFAULT_RAID_PROGRESS },
    });
    expect(teamOnTheBar(saves.load()!).map((pokemon) => pokemon.base.id)).toEqual(['charmander']);
  });
});

// The first-session critic, 7 Dec 2026: mission 2 landed at Millbrook again, on
// raid 1's square, and its ride came 86 steps back past the landing.
describe('the ways in a guided mission is offered', () => {
  // Past the first contract, which holds a save to its own map while the suite has no map retired.
  const vale = (progress: Partial<typeof DEFAULT_RAID_PROGRESS>) =>
    offeredInsertions({ ...DEFAULT_RAID_PROGRESS, completedContracts: [FIRST_CONTRACT_ID], ...progress })
      .filter((insertion) => insertion.mapId === 'greystone-vale')
      .map((insertion) => insertion.id);
  const keyInHand = { id: 'bolthole-key', status: 'started' as const, found: 0, lossesHeard: 0, told: true as const };

  it('is THE BOLTHOLE KEY\'s HERON HIDE, beside the hoard, and nothing else on the vale - so the whole rim is over it', () => {
    expect(vale({ cloudEarned: 1, errands: [keyInHand] })).toEqual(['greystone-vale-stepping-stones']);
  });

  it('is every way in as ever once the key is home', () => {
    const home = vale({ cloudEarned: 2, errands: [{ ...keyInHand, status: 'completed' as const }] });
    expect(home).not.toEqual(['greystone-vale-stepping-stones']);
    // THE HERON HIDE stays a way in only once it has been walked to.
    expect(home).not.toContain('greystone-vale-stepping-stones');
    const walked = vale({
      cloudEarned: 2,
      errands: [{ ...keyInHand, status: 'completed' as const }],
      reachedInsertions: ['greystone-vale-stepping-stones'],
    });
    expect(walked).toContain('greystone-vale-stepping-stones');
  });

  it('has the next mission’s own landing among the rest, walked to or not, until somebody else is asking', ({ onTestFinished }) => {
    // As a player is offered them: the vale from the start, and no other map.
    retireMapsForTests(RETIRED_MAPS);
    onTestFinished(() => retireMapsForTests([]));
    const inHand = (id: string) => vale({ cloudEarned: 3, errands: [{ ...keyInHand, id }] });
    const crate = inHand('brocks-crate');
    expect(crate).toContain('greystone-vale-moor-top');
    expect(crate).toContain('greystone-vale');
    const amber = inHand('old-amber');
    expect(amber).toContain('greystone-vale-the-quarry');
    expect(amber).not.toContain('greystone-vale-moor-top');
    // Nobody has said what they want yet.
    expect(vale({ cloudEarned: 3, errands: [{ ...keyInHand, id: 'brocks-crate', told: undefined }] })).not.toContain('greystone-vale-moor-top');
  });

  it('is not changed by the key while THE CROSSING is still under cloud', () => {
    expect(vale({ cloudEarned: 0, errands: [keyInHand] })).not.toContain('greystone-vale-stepping-stones');
  });
});
