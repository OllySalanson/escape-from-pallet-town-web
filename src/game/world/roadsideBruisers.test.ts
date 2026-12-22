import { describe, expect, it } from 'vitest';
import { winRateAgainst } from './encounterMeasure';
import { builtInFileMap } from './playerMaps';

/**
 * Those that stood beside the early missions' roads and beat nearly everybody
 * who walked up to them (the balance plan, 22 Dec 2026: 985 raids played through
 * the first ten missions). MILLBROOK's TAUROS and the one at the foot of HIGH
 * MOOR stand by the road to OAK's PARCEL, and took 72 of the 143 raids it lost;
 * with those two beaten, the moor's SPEAROW, CLEFAIRY, PIDGEY and GEODUDE took
 * 29 of the next 50. THE CROSSING's stand by the roads to the BOLTHOLE KEY and to
 * BROCK's CRATE, which a player who fights still lost one time in three: the
 * PSYDUCK won 5 of its 15 fights, and the BEEDRILL 4 of 19. The partner is the one
 * that player brings: level 7 for the key, 8 to 10 for the parcel, already hurt by
 * the road up, and 12 for the crate.
 */
const STARTERS = ['bulbasaur', 'charmander', 'squirtle'] as const;
const { file } = builtInFileMap('greystone-vale')!;

/** The level of the one of its kind standing on this tile. */
const levelOf = (species: string, x: number, y: number): number | undefined =>
  file.pokemon?.find((standing) => standing.species === species && standing.x === x && standing.y === y)?.level;

describe('what stands beside the early missions’ roads', () => {
  it.each([
    ['tauros', 89, 132],
    ['tauros', 102, 124],
    // PECK comes at level 5, and with it a BULBASAUR of level 7 loses more often than not.
    ['spearow', 84, 104],
    ['clefairy', 101, 73],
    ['pidgey', 97, 72],
    ['geodude', 95, 82],
  ])('the road to the parcel’s %s hardly ever beats any starter at level 8', (species, x, y) => {
    const level = levelOf(species, x, y)!;
    expect(level).toBeGreaterThan(0);
    for (const starter of STARTERS) {
      expect(winRateAgainst(starter, 8, species, level), starter).toBeGreaterThanOrEqual(0.95);
    }
  });

  it.each([
    ['ponyta', 140, 165],
    ['psyduck', 161, 171],
    // HYPNOSIS comes at level 7, and with it a CHARMANDER of level 7 hardly ever wins.
    ['poliwag', 153, 174],
  ])('the road to the BOLTHOLE KEY’s %s hardly ever beats any starter at level 7', (species, x, y) => {
    const level = levelOf(species, x, y)!;
    expect(level).toBeGreaterThan(0);
    for (const starter of STARTERS) {
      expect(winRateAgainst(starter, 7, species, level), starter).toBeGreaterThanOrEqual(0.95);
    }
  });

  it.each([
    // PECK from the first, which is what a BULBASAUR likes least.
    ['farfetchd', 164, 171],
    ['spearow', 165, 139],
    ['slowpoke', 161, 136],
    ['poliwag', 151, 153],
  ])('the road to BROCK’s CRATE’s %s hardly ever beats any starter at level 12', (species, x, y) => {
    const level = levelOf(species, x, y)!;
    expect(level).toBeGreaterThan(0);
    for (const starter of STARTERS) {
      expect(winRateAgainst(starter, 12, species, level), starter).toBeGreaterThanOrEqual(0.95);
    }
  });

  // No BEEDRILL is young enough, a KAKUNA evolving at 10, and a KAKUNA cannot hit back.
  it('THE BEE GARDEN’s BEEDRILL is the Beekeeper’s, and stings nobody, as its sign says', () => {
    const bee = file.pokemon?.find(({ species, x, y }) => species === 'beedrill' && x === 182 && y === 170);
    expect(bee).toBeDefined();
    expect(bee?.level).toBeUndefined();
  });
});
