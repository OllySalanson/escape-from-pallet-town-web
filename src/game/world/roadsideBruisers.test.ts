import { describe, expect, it } from 'vitest';
import { winRateAgainst } from './encounterMeasure';
import { builtInFileMap } from './playerMaps';

/**
 * Those that stood beside the early missions' roads and beat nearly everybody
 * who walked up to them (the balance plan, 22 Dec 2026: 985 raids played through
 * the first ten missions). MILLBROOK's TAUROS and the one at the foot of HIGH
 * MOOR stand by the road to OAK's PARCEL, and took 72 of the 143 raids it lost;
 * with those two beaten, the moor's SPEAROW, CLEFAIRY, PIDGEY and GEODUDE took
 * 29 of the next 50. The BEEDRILL stands by the landing for BROCK's CRATE and
 * won 10 of its 13 fights. The partner is the one a player who fights brings:
 * level 8 to 10 for the parcel, already hurt by the road up, and 12 for the crate.
 */
const STARTERS = ['bulbasaur', 'charmander', 'squirtle'] as const;
/** The BEEDRILL's level is the youngest FireRed has: a KAKUNA evolves at 10. */
const KAKUNA_EVOLVES = 10;

const { file } = builtInFileMap('greystone-vale')!;

/** The level of the one of its kind standing on this tile. */
const levelOf = (species: string, x: number, y: number): number | undefined =>
  file.pokemon?.find((standing) => standing.species === species && standing.x === x && standing.y === y)?.level;

describe('what stands beside the early missions’ roads', () => {
  it.each([
    ['MILLBROOK’s TAUROS', 89, 132],
    ['HIGH MOOR’s TAUROS', 102, 124],
  ])('%s is beaten three times in four by any starter at level 8', (_name, x, y) => {
    const level = levelOf('tauros', x, y)!;
    expect(level).toBeGreaterThan(0);
    for (const starter of STARTERS) {
      expect(winRateAgainst(starter, 8, 'tauros', level), starter).toBeGreaterThanOrEqual(0.75);
    }
  });

  it.each([
    ['spearow', 84, 104],
    ['clefairy', 101, 73],
    ['pidgey', 97, 72],
    ['geodude', 95, 82],
  ])('HIGH MOOR’s %s hardly ever beats any starter at level 8', (species, x, y) => {
    const level = levelOf(species, x, y)!;
    expect(level).toBeGreaterThan(0);
    for (const starter of STARTERS) {
      expect(winRateAgainst(starter, 8, species, level), starter).toBeGreaterThanOrEqual(0.95);
    }
  });

  it('the BEEDRILL by the landing for BROCK’s CRATE is the youngest there can be', () => {
    expect(levelOf('beedrill', 183, 170)).toBe(KAKUNA_EVOLVES);
  });
});
