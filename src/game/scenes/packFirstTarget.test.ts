import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Scene: class {} } }));
vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: () => vi.fn(() => Promise.resolve()) }),
}));

import { getItemById } from '../items';
import { getSpeciesById, Pokemon } from '../pokemon';
import { PrimaryStatus } from '../pokemon/battle/status';
import { fieldHealHint } from '../world/fieldHealHint';
import { firstTargetFor, itemWouldHelp } from './BagScene';

const mon = (species: string, level: number, hp?: number): Pokemon => {
  const pokemon = new Pokemon(getSpeciesById(species)!, level);
  if (hp !== undefined) {
    pokemon.currentHp = hp;
  }
  return pokemon;
};

/**
 * The overnight retest's key masher (23 Nov 2026): Oak said "give MEOWTH a
 * POTION", and two presses of SPACE spent it on the lead, a Charmander 4 HP
 * down, because the recipient list always opened on the lead.
 */
describe('who the recipient list opens on', () => {
  it('opens a Potion on whoever is most hurt, not the lead', () => {
    const lead = mon('charmander', 9);
    lead.currentHp = lead.maxHp - 4;
    const meowth = mon('meowth', 4, 3);
    expect(firstTargetFor([lead, meowth], getItemById('potion')!)).toBe(1);
  });

  // The missions first-hour playtest, 6 Dec 2026: Oak said "CHARMANDER is
  // worn out!", the lead on 8/18, and the list opened on the PIDGEY just
  // caught on 1/13; ENTER twice, as told, spent the Potion on the bird.
  it('opens a Potion on the one Oak names: the first worn out, who fights next, before one more hurt behind it', () => {
    const lead = mon('charmander', 5, 8);
    const caught = mon('pidgey', 2, 1);
    expect(firstTargetFor([lead, caught], getItemById('potion')!)).toBe(0);
    expect(fieldHealHint([lead, caught], 'Potion', false)).toMatch(/^OAK: CHARMANDER is worn out!/);
  });

  it('passes over a fainted Pokémon, which medicine cannot reach', () => {
    const fainted = mon('pidgey', 5, 0);
    const hurt = mon('rattata', 5, 5);
    expect(firstTargetFor([fainted, hurt], getItemById('potion')!)).toBe(1);
  });

  it('opens a cure on whoever has that condition', () => {
    const fine = mon('pidgey', 5);
    const poisoned = mon('rattata', 5);
    poisoned.primaryStatus = PrimaryStatus.Poison;
    expect(firstTargetFor([fine, poisoned], getItemById('antidote')!)).toBe(1);
  });

  it('leaves the list where it starts when the item would help nobody', () => {
    expect(firstTargetFor([mon('pidgey', 5), mon('rattata', 5)], getItemById('potion')!)).toBeUndefined();
  });
});

/**
 * The captain, 3 Dec 2026, on a phone: an Antidote's list "didn't tell me which
 * Pokemon was poisoned". The list lights the ones the item would help and dims
 * the rest, by the same rules that spend it.
 */
describe('who the item would help', () => {
  it('a cure helps only the one with that very condition, and standing', () => {
    const poisoned = mon('rattata', 5);
    poisoned.primaryStatus = PrimaryStatus.Poison;
    const burned = mon('pidgey', 5);
    burned.primaryStatus = PrimaryStatus.Burn;
    const down = mon('rattata', 5, 0);
    down.primaryStatus = PrimaryStatus.Poison;
    const antidote = getItemById('antidote')!;
    expect([poisoned, burned, mon('pidgey', 5), down].map((pokemon) => itemWouldHelp(pokemon, antidote))).toEqual([true, false, false, false]);
  });

  it('a heal helps the hurt and standing', () => {
    const potion = getItemById('potion')!;
    expect([mon('pidgey', 5, 3), mon('pidgey', 5), mon('pidgey', 5, 0)].map((pokemon) => itemWouldHelp(pokemon, potion))).toEqual([true, false, false]);
  });

  it('asks nothing of an item that is not that kind of question', () => {
    expect(itemWouldHelp(mon('pidgey', 5), getItemById('leftovers')!)).toBeUndefined();
  });
});
