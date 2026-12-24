import { describe, expect, it } from 'vitest';
import { raidsDeployed, type MapRaidRecord, type RaidProgress } from '../save/SaveManager';
import type { RaidLogEnding } from '../run/raidLog';
import { HUNTER_RIVALS, hunterRival, rivalForRaid } from '../world/hunters';
import { baseGame } from './baseGames.testkit';
import {
  bedLines,
  calendarDay,
  GIOVANNI_TONIGHT,
  calendarLines,
  dreamtHunter,
  nextRival,
  partnerRug,
  pokedexNote,
  tellyLines,
  WAKING_WORDS,
} from './homeLines';

const raids = (record: Record<string, MapRaidRecord>) => baseGame({ progress: { raidRecord: record } });

describe("what the things in THE BOLTHOLE say", () => {
  /**
   * The telly is the hunter forecast, so it has to name the rival the next raid
   * is actually hunted by - the same rotation `HubScene` hands the raid.
   */
  it('forecasts the rival who will hunt the next raid, raid after raid', () => {
    for (let deployed = 0; deployed < HUNTER_RIVALS.length * 2; deployed += 1) {
      const game = raids({ 'route-1': { deployed, extracted: 0, wiped: deployed } });
      const rival = hunterRival(rivalForRaid(raidsDeployed(game.raidProgress)));
      expect(nextRival(game)).toBe(rival.id);
      const lines = tellyLines(game);
      expect(lines[0].startsWith('KANTO TONIGHT')).toBe(true);
      expect(lines.join(' ')).toContain(rival.name);
    }
  });

  /** The telly is the first place a save hears GIOVANNI is out, from its sixth raid (`hardHunterForRaid`). */
  it('warns of GIOVANNI from the sixth raid, and never before', () => {
    for (let deployed = 0; deployed < 8; deployed += 1) {
      const lines = tellyLines(raids({ 'route-1': { deployed, extracted: 0, wiped: deployed } }));
      expect(lines.includes(GIOVANNI_TONIGHT), `after ${deployed} raids`).toBe(deployed >= 5);
    }
    expect(GIOVANNI_TONIGHT).toContain('GIOVANNI');
  });

  it('gives every rival a report of their own on the telly', () => {
    const reports = HUNTER_RIVALS.map(
      (_rival, index) => tellyLines(raids({ 'route-1': { deployed: index + 1, extracted: 0, wiped: index + 1 } }))[0],
    );
    expect(new Set(reports).size).toBe(HUNTER_RIVALS.length);
  });

  it('keeps the raid log on the calendar, from the save\'s own record', () => {
    const game = raids({
      'floodplain-relay': { deployed: 7, extracted: 5, wiped: 2 },
      'route-1': { deployed: 2, extracted: 1, wiped: 1 },
    });
    expect(calendarLines(game)).toEqual([
      'DAY 10. 9 days crossed off, one for each raid.',
      '6 of them have a tick for coming home.',
      'In the margin: FLOODPLAIN RELAY, 7 times.',
    ]);
  });

  /**
   * Oak pays the Pokédex in his lab (`hub/pokedex.ts`), and nothing else in the
   * game said the count: a player never heard there was a Pokédex at all until
   * the tenth kind. MY PC counts what Oak counts and names what he has for it.
   */
  it('counts the Pokédex as Oak does, and says what he has for it', () => {
    const pokedex = (progress: Partial<RaidProgress>) => pokedexNote(baseGame({ progress }));
    // The vault holds a Charmander and a Pidgey.
    expect(pokedex({})).toBe('Pokédex 2 · reward at 10');
    const twelve = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 16]; // Charmander (4) and Pidgey (16) among them
    expect(pokedex({ pokedexOwned: twelve })).toBe('Pokédex 12 · Oak has a reward');
    expect(pokedex({ pokedexOwned: twelve, pokedexRewards: [10] })).toBe('Pokédex 12 · reward at 25');
    const all = Array.from({ length: 151 }, (_, index) => index + 1);
    expect(pokedex({ pokedexOwned: all })).toBe('Pokédex complete · 151');
  });

  it('turns the calendar a day for every raid', () => {
    expect(calendarDay(baseGame())).toBe(1);
    expect(calendarLines(baseGame())[0]).toContain('DAY 1');
    const game = raids({ 'route-1': { deployed: 3, extracted: 2, wiped: 1 } });
    expect(calendarDay(game)).toBe(4);
    // One place raided: the margin would only say the total again (the harbour critic tour).
    expect(calendarLines(game)).toEqual([
      'DAY 4. 3 days crossed off, one for each raid.',
      '2 of them have a tick for coming home.',
    ]);
    const two = raids({ 'route-1': { deployed: 3, extracted: 2, wiped: 1 }, 'pallet-town': { deployed: 1, extracted: 1, wiped: 0 } });
    expect(calendarLines(two).at(-1)).toBe('In the margin: ROUTE 1, 3 times.');
  });

  it("says yesterday's square: what came home, or what ended it", () => {
    const side = (ids: string[], items: Record<string, number> = {}) => ({
      pokemon: ids.map((id) => ({ id, species: 'pidgey', level: 3 })),
      items,
    });
    const logged = (ending: RaidLogEnding, home = side([])) =>
      calendarLines(
        baseGame({
          progress: {
            raidRecord: { 'greystone-vale': { deployed: 1, extracted: ending === 'out' ? 1 : 0, wiped: ending === 'out' ? 0 : 1 } },
            raidLog: [{ at: '2026-11-26T12:00:00Z', mapId: 'greystone-vale', ending, took: side(['a'], { potion: 1 }), home, lost: side([]) }],
          },
        }),
      ).at(-1);
    // The partner who went and came back is no catch.
    // Nor is the Potion packed and brought back.
    expect(logged('out', side(['a', 'b'], { potion: 2, 'parts-crate': 1 }))).toBe("Yesterday's square: a tick, with 2 finds and 1 catch.");
    expect(logged('out', side(['a'], { potion: 1 }))).toBe("Yesterday's square: a tick, and empty hands.");
    expect(logged('clock')).toBe("Yesterday's square: a cross. The clock ran out.");
    expect(calendarLines(baseGame()).join(' ')).not.toContain('Yesterday');
  });

  it('says the ticks as a sentence, whatever the count', () => {
    const tick = (deployed: number, extracted: number) =>
      calendarLines(raids({ 'route-1': { deployed, extracted, wiped: deployed - extracted } }))[1];
    expect(tick(1, 1)).toBe('It has a tick for coming home.');
    expect(tick(1, 0)).toBe('It has no tick for coming home.');
    expect(tick(3, 1)).toBe('1 of them has a tick for coming home.');
    expect(tick(3, 0)).toBe('None of them has a tick for coming home.');
    expect(tick(3, 3)).toBe('Every one of them has a tick for coming home.');
  });

  /**
   * The bed is somewhere to lie down, never a heal: healing is Joy's and is
   * priced in raid time, and the bed has to say so rather than leave a player
   * thinking their team is fit.
   */
  it('dreams of where the player keeps going, and sends them to Joy only when somebody is hurt', () => {
    const game = raids({ 'viridian-forest': { deployed: 4, extracted: 3, wiped: 1 } });
    const lines = bedLines(game);
    expect(lines.join(' ')).toContain('VIRIDIAN FOREST');
    expect(bedLines(baseGame()).join(' ')).toContain('the jump');
    // A fit team is not sent to Joy: the bed said so to a healed team (the harbour critic tour, 26 Nov 2026).
    expect(lines.at(-1)).not.toContain('NURSE JOY');
    const [first] = game.stash.listPokemon();
    first.pokemon.currentHp = 1;
    expect(bedLines(game).at(-1)).toContain('NURSE JOY');
  });

  it('shows whoever the words say it dreams of, and wakes on the last of them', () => {
    const been = raids({ 'viridian-forest': { deployed: 4, extracted: 3, wiped: 1 } });
    const hunter = dreamtHunter(been);
    expect(hunter).toBe(nextRival(been));
    expect(bedLines(been)[1]).toContain(hunterRival(hunter ?? 'blue').name);
    expect(dreamtHunter(baseGame())).toBeNull();
    [been, baseGame()].forEach((game) => expect(bedLines(game)[1].endsWith(WAKING_WORDS)).toBe(true));
  });

  it("colours the upstairs rug after the player's partner", () => {
    const game = baseGame();
    expect(partnerRug({ ...game, starterSpeciesId: 'charmander' })).toBe('red');
    expect(partnerRug({ ...game, starterSpeciesId: 'squirtle' })).toBe('blue');
    expect(partnerRug({ ...game, starterSpeciesId: 'bulbasaur' })).toBe('green');
    expect(partnerRug({ ...game, starterSpeciesId: null })).toBe('green');
  });
});
