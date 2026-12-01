import { describe, expect, it } from 'vitest';
import { battleTexturesFor } from './battleTextures';
import { SPECIES_BY_ID } from './species';

const keys = (pokemon: { shiny: boolean; base: { id: string } }[]) => battleTexturesFor(pokemon).map(({ key }) => key);

describe('battleTexturesFor', () => {
  it("asks for both sides of each Pokemon's whole line in its own colours", () => {
    expect(keys([{ shiny: false, base: SPECIES_BY_ID.shellder }]).sort()).toEqual(
      ['pokemon-front-90', 'pokemon-back-90', 'pokemon-front-91', 'pokemon-back-91'].sort(),
    );
  });

  it('adds the shiny colours only for a shiny one', () => {
    const asked = keys([
      { shiny: true, base: SPECIES_BY_ID.bulbasaur },
      { shiny: false, base: SPECIES_BY_ID.shellder },
    ]);
    expect(asked).toContain('pokemon-shiny-front-3');
    expect(asked).toContain('pokemon-front-3');
    expect(asked).toContain('pokemon-back-90');
    expect(asked.filter((key) => key.includes('shiny-')).every((key) => /-(1|2|3)$/.test(key))).toBe(true);
  });

  it('names each picture once, however many of a line are on the field', () => {
    const asked = keys([
      { shiny: false, base: SPECIES_BY_ID.shellder },
      { shiny: false, base: SPECIES_BY_ID.cloyster },
    ]);
    expect(asked).toHaveLength(new Set(asked).size);
  });
});
