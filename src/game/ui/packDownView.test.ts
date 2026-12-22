import { describe, expect, it } from 'vitest';
import { packDown } from '../base/packDownArt';
import { Bag, getItemById } from '../items';
import { getSpeciesById, Pokemon } from '../pokemon';
import { PrimaryStatus } from '../pokemon/battle/status';
import { carriedFor, findFoot, firstTargetFor, giveRefusal, goesOntoAPokemon, itemWouldHelp, letGoRefusal, oneFoot, packDownScreen, reachesFor, takesItAs, thingFoot, type PackDownScreen } from './packDownView';

const mon = (species: string, level: number, hp?: number): Pokemon => {
  const pokemon = new Pokemon(getSpeciesById(species)!, level);
  if (hp !== undefined) {
    pokemon.currentHp = hp;
  }
  return pokemon;
};
const item = (id: string) => getItemById(id)!;
const words = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * The overnight retest's key masher (23 Nov 2026): Oak said "give MEOWTH a
 * POTION", and two presses of SPACE spent it on the lead, a Charmander 4 HP
 * down, because it was always held up for the lead.
 */
describe('who a thing is held up for first', () => {
  it('is whoever is most hurt for a POTION, not the lead', () => {
    const lead = mon('charmander', 9);
    lead.currentHp = lead.maxHp - 4;
    expect(firstTargetFor([lead, mon('meowth', 4, 3)], item('potion'))).toBe(1);
  });

  // The missions first-hour playtest, 6 Dec 2026: Oak said "CHARMANDER is
  // worn out!", the lead on 8/18, and it opened on the PIDGEY just caught on
  // 1/13; ENTER twice, as told, spent the Potion on the bird.
  it('is the one at the player’s heel, the first hurt, who fights next, before one lower behind it', () => {
    expect(firstTargetFor([mon('charmander', 5, 8), mon('pidgey', 2, 1)], item('potion'))).toBe(0);
  });

  it('passes over a fainted Pokémon, which medicine cannot reach', () => {
    expect(firstTargetFor([mon('pidgey', 5, 0), mon('rattata', 5, 5)], item('potion'))).toBe(1);
  });

  it('is whoever has that condition for a cure, and whoever it evolves for a stone', () => {
    const poisoned = mon('rattata', 5);
    poisoned.primaryStatus = PrimaryStatus.Poison;
    expect(firstTargetFor([mon('pidgey', 5), poisoned], item('antidote'))).toBe(1);
    expect(firstTargetFor([mon('pidgey', 5), mon('pikachu', 5)], item('thunder-stone'))).toBe(1);
  });

  it('is whoever holds nothing for a piece of gear, else the first who does not hold the same', () => {
    const [holding, free] = [mon('pidgey', 5), mon('rattata', 5)];
    holding.giveHeldItem('quick-claw');
    expect(firstTargetFor([holding, free], item('leftovers'))).toBe(1);
    expect(firstTargetFor([holding], item('leftovers'))).toBe(0);
    expect(firstTargetFor([holding], item('quick-claw'))).toBeUndefined();
  });

  it('is nobody in particular when it would help nobody', () => {
    expect(firstTargetFor([mon('pidgey', 5), mon('rattata', 5)], item('potion'))).toBeUndefined();
  });
});

/**
 * The captain, 3 Dec 2026, on a phone: an Antidote's list "didn't tell me which
 * Pokemon was poisoned". Whoever it would do nothing for stands back in the
 * shade, by the same rules that spend it.
 */
describe('who a thing would help', () => {
  it('a cure helps only the one with that very condition, and standing', () => {
    const poisoned = mon('rattata', 5);
    poisoned.primaryStatus = PrimaryStatus.Poison;
    const burned = mon('pidgey', 5);
    burned.primaryStatus = PrimaryStatus.Burn;
    const down = mon('rattata', 5, 0);
    down.primaryStatus = PrimaryStatus.Poison;
    expect([poisoned, burned, mon('pidgey', 5), down].map((pokemon) => itemWouldHelp(pokemon, item('antidote')))).toEqual([true, false, false, false]);
  });

  it('a heal helps the hurt and standing, and says why it does not help the rest', () => {
    const team = [mon('pidgey', 5, 3), mon('pidgey', 5), mon('pidgey', 5, 0)];
    expect(team.map((pokemon) => itemWouldHelp(pokemon, item('potion')))).toEqual([true, false, false]);
    expect(team.map((pokemon) => giveRefusal(item('potion'), pokemon))).toEqual([null, 'Full HP', 'Fainted']);
  });

  it('a stone has no effect on what it does not evolve', () => {
    expect(giveRefusal(item('thunder-stone'), mon('pikachu', 5))).toBeNull();
    expect(giveRefusal(item('thunder-stone'), mon('rattata', 5))).toBe('No effect');
  });

  // A berry could be handed to somebody to hold on the raid's old team screen
  // (`tools/playtest/heldBerries.mjs`), and it is eaten in a fight by itself.
  it('a berry is held by whoever has no need of it, and eaten there and then by whoever has', () => {
    const [hurt, well, down] = [mon('pidgey', 5, 3), mon('rattata', 5), mon('pikachu', 5, 0)];
    const berry = item('oran-berry');
    expect([hurt, well, down].map((pokemon) => takesItAs(berry, pokemon))).toEqual(['use', 'hold', null]);
    expect(firstTargetFor([well, hurt], berry)).toBe(1);
    expect(firstTargetFor([down, well], berry)).toBe(1);
    expect(words(oneFoot(hurt, { index: 0, giving: berry, touch: false }))).toContain('ENTER Give');
    expect(words(oneFoot(well, { index: 1, giving: berry, touch: false }))).toContain('ENTER Hold');
    expect(words(thingFoot(item('chesto-berry'), { count: 1, team: [well], riding: false, touch: false }))).toContain('ENTER Give');

    well.giveHeldItem('oran-berry');
    expect([giveRefusal(berry, well), letGoRefusal(berry, well), giveRefusal(berry, down)]).toEqual(['Has one', 'RATTATA has one.', 'Fainted']);
    // A POTION is nobody's to hold.
    expect(takesItAs(item('potion'), mon('rattata', 5))).toBeNull();
  });

  it('asks nothing of a thing that is not that kind of question', () => {
    expect(itemWouldHelp(mon('pidgey', 5), item('tm40-aerial-ace'))).toBeUndefined();
  });
});

describe('what the cursor is put on as the bag is put down', () => {
  const carried = ['poke-ball', 'potion', 'antidote'].map(item);
  it('is what would do somebody good, else the first thing there is', () => {
    const poisoned = mon('rattata', 5);
    poisoned.primaryStatus = PrimaryStatus.Poison;
    expect(reachesFor(carried, [mon('pidgey', 5, 3)])).toBe('potion');
    expect(reachesFor(carried, [poisoned])).toBe('antidote');
    expect(reachesFor(carried, [mon('pidgey', 5)])).toBe('poke-ball');
    expect(reachesFor([], [mon('pidgey', 5)])).toBeUndefined();
  });
});

describe('the one line along the foot', () => {
  const foot = (id: string, team: readonly Pokemon[], count = 1): string => words(thingFoot(item(id), { count, team, touch: false }));

  it('has one big press for a thing used here, and none for one that is not', () => {
    expect(foot('potion', [mon('pidgey', 5, 3)], 2)).toMatch(/^POTION ×2 .*ENTER Give X Drop$/);
    expect(foot('poke-ball', [mon('pidgey', 5, 3)])).toMatch(/Thrown in a fight, from BALL\. X Drop$/);
    expect(foot('tm40-aerial-ace', [mon('pidgey', 5)])).toContain('ENTER Teach');
    expect(foot('thunder-stone', [mon('pikachu', 5)])).toContain('ENTER Use');
    expect(foot('leftovers', [mon('pikachu', 5)])).toContain('ENTER Give');
  });

  it('names R only on a thing that turns', () => {
    expect(foot('medicine-bag', [mon('pidgey', 5)])).toContain('R Turn');
    expect(foot('potion', [mon('pidgey', 5)])).not.toContain('Turn');
  });

  it('names no key to a finger, and has the way back a finger has no key for', () => {
    expect(words(thingFoot(item('potion'), { count: 1, team: [mon('pidgey', 5, 3)], touch: true }))).not.toMatch(/ENTER| X /);
    expect(words(oneFoot(mon('pidgey', 5, 3), { index: 0, giving: item('potion'), touch: true }))).toMatch(/Give Back$/);
    expect(words(oneFoot(mon('pidgey', 5, 3), { index: 0, giving: item('potion'), touch: false }))).toMatch(/ENTER Give$/);
  });

  it('says a thing on the ground goes in, or that there is no room', () => {
    const find = { row: 0, item: item('potion'), quantity: 2 };
    expect(words(findFoot({ ...find, fits: true }, { touch: false }))).toContain('ENTER Put in bag');
    expect(words(findFoot({ ...find, fits: false }, { touch: false }))).toContain('No room');
  });
});

describe('what is on the ground', () => {
  const screen = (more: Partial<PackDownScreen> = {}): string => {
    const layout = new Bag({ potion: 1 }).layout();
    const team = [mon('squirtle', 8), mon('pidgey', 5, 3)];
    const room = packDown({ width: 1280, height: 720, ratio: 1, world: 3, touch: false, pack: layout.size, team: team.length });
    return packDownScreen({ room, touch: false, layout, team, ground: [], ...more });
  };

  it('has no sign, no boards, no keys line and no words but the foot’s', () => {
    const html = screen();
    expect(html).not.toMatch(/kit-sign|kit-board|data-keys/);
    // The first letter of each name is what a portrait with no picture yet has in its place.
    expect(words(html.replace(/<span aria-hidden="true">\w<\/span>/g, ''))).toBe('');
  });

  it('puts whoever it is no use to back in the shade while a thing is held up', () => {
    const html = screen({ giving: item('potion') });
    expect(/<button[^>]*data-member="0"/.exec(html)?.[0]).toContain('is-no');
    expect(/<button[^>]*data-member="1"/.exec(html)?.[0]).not.toContain('is-no');
  });

  it('draws the arrow to the rest where more lies there than it shows', () => {
    const ground = [{ row: 0, item: item('potion'), quantity: 1, fits: true }];
    expect(screen({ ground })).not.toContain('data-ground-page');
    expect(screen({ ground, turnsGround: true })).toContain('data-ground-page');
  });
});

describe('a thing that goes on to nobody', () => {
  it('is one spent elsewhere, or done there and then', () => {
    for (const id of ['poke-ball', 'old-rod', 'money', 'poke-flute', 'bicycle', 'repel']) {
      expect(goesOntoAPokemon(item(id)), id).toBe(false);
    }
    for (const id of ['potion', 'antidote', 'thunder-stone', 'leftovers', 'tm40-aerial-ace']) {
      expect(goesOntoAPokemon(item(id)), id).toBe(true);
      expect(carriedFor(item(id)), id).toBeNull();
    }
  });
});
