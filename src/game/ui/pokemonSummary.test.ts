import { describe, expect, it } from 'vitest';
import { Pokemon, experienceForLevel } from '../pokemon';
import { CHARMANDER } from '../pokemon/species';
import { experienceLine, experienceProgress } from './pokemonSummary';

/**
 * Every Pokemon in this file is a starter or a Pidgey, and FireRed puts all
 * four on the medium-slow curve - which is the curve a level is read on here.
 */
const STARTER_CURVE = 'medium-slow' as const;

describe('experience progress', () => {
  it('measures the level from its own start, not from zero', () => {
    const pokemon = new Pokemon(CHARMANDER, 8);
    const span = experienceForLevel(9, STARTER_CURVE) - experienceForLevel(8, STARTER_CURVE);
    pokemon.experience = experienceForLevel(8, STARTER_CURVE) + Math.floor(span / 4);

    const progress = experienceProgress(pokemon);

    expect(progress.level).toBe(8);
    expect(progress.levelSpan).toBe(span);
    expect(progress.intoLevel).toBe(Math.floor(span / 4));
    expect(progress.toNextLevel).toBe(span - Math.floor(span / 4));
    expect(progress.fraction).toBeCloseTo(0.25, 2);
    expect(progress.atTopOfCurve).toBe(false);
  });

  it('reads a freshly levelled Pokemon as empty rather than full', () => {
    const pokemon = new Pokemon(CHARMANDER, 8);

    const progress = experienceProgress(pokemon);

    expect(progress.intoLevel).toBe(0);
    expect(progress.fraction).toBe(0);
    expect(experienceLine(progress)).toBe(
      `${(experienceForLevel(9, STARTER_CURVE) - experienceForLevel(8, STARTER_CURVE)).toLocaleString('en-GB')} XP to Lv 9`,
    );
  });

  /**
   * The top of the curve is read off the curve rather than from a second copy
   * of the level cap: `experienceForLevel` clamps, so the last level is the one
   * whose next costs no more than it does.
   */
  it('says a Pokemon at the top of the curve is fully grown', () => {
    const pokemon = new Pokemon(CHARMANDER, 100);

    const progress = experienceProgress(pokemon);

    expect(progress.atTopOfCurve).toBe(true);
    expect(progress.toNextLevel).toBe(0);
    expect(experienceLine(progress)).toBe('Fully grown.');
  });
});
