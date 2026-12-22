import { describe, expect, it } from 'vitest';
import type { Pokemon } from '../pokemon';
import { broughtHome, ridingHome } from './ridingHome';

const pokemon = (id: string, currentHp = 10): Pokemon => ({ base: { id }, currentHp, shiny: false }) as unknown as Pokemon;
const names = (members: readonly { readonly species: string }[]): string[] => members.map(({ species }) => species);

describe('who rides home with the player', () => {
  it('is the partner first, then the team, then everybody new', () => {
    const partner = pokemon('charmander');
    const rattata = pokemon('rattata');
    const { beside, cap } = ridingHome({ party: [rattata, partner], partner, secured: [], caught: [pokemon('pidgey')] });
    expect(names(beside)).toEqual(['charmander', 'rattata', 'pidgey']);
    expect(cap).toBeNull();
  });

  it('is one of them on the cap, where one rode in there, and never the same one twice', () => {
    const partner = pokemon('charmander');
    const pidgey = pokemon('pidgey');
    const { beside, cap } = ridingHome({ party: [partner, pidgey], partner, secured: [partner, pidgey], caught: [] });
    expect(cap?.species).toBe('pidgey');
    expect(names(beside)).toEqual(['charmander']);
  });

  it('is nobody who has fainted, as on the map, and no more than there are places for', () => {
    const party = ['charmander', 'rattata', 'vulpix', 'squirtle', 'pikachu', 'eevee'].map((id) => pokemon(id));
    expect(ridingHome({ party: [pokemon('charmander', 0)], secured: [pokemon('pidgey', 0)], caught: [] })).toEqual({ beside: [], cap: null });
    expect(ridingHome({ party, secured: [], caught: [pokemon('pidgey')] }).beside).toHaveLength(6);
  });
});

describe('what comes home with them', () => {
  const report = (saved: boolean, pokemonCount: number, items: readonly string[]) =>
    ({ saved, ledger: { pokemon: Array.from({ length: pokemonCount }, () => ({})), items: items.map((itemId) => ({ itemId, quantity: 2 })) } }) as never as Parameters<typeof broughtHome>[0];

  it('is a ball for everybody caught, then a picture for each kind of thing, and the money last', () => {
    expect(broughtHome(report(true, 2, ['money', 'potion', 'antidote']))).toEqual(['poke-ball', 'poke-ball', 'potion', 'antidote', expect.any(String)]);
  });

  it('is nothing for a raid that could not be saved, or with nothing in its bag', () => {
    expect(broughtHome(report(false, 1, ['potion']))).toEqual([]);
    expect(broughtHome(report(true, 0, []))).toEqual([]);
  });
});
