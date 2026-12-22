import { describe, expect, it } from 'vitest';
import type { MapFilePokemon, MapFileSpot } from './mapFile';
import { builtInFileMap } from './playerMaps';

/**
 * Two Pokemon stood three steps apart at THE WIDE WATER, a PSYDUCK that fought
 * and a FARFETCH'D that only said its name, and nothing on the screen said
 * which was which: "I need the leek duck. Why can't I throw a ball at it?" (a
 * new player on a phone, 22 Dec 2026). So a Pokemon standing on its own out in
 * the vale, or down a cave, can always be fought, and one that cannot has
 * somebody beside it whose it is.
 */

const { file } = builtInFileMap('greystone-vale')!;

/** Somebody stood this near is somebody it is with. */
const BESIDE = 3;

/** Where a Pokemon lives in somebody's house rather than in the wild. */
const HOUSES = new Set(['house', 'gatehouse']);

/** The few that stand further off and are still somebody's, by what the vale says of them. */
const SOMEBODYS: Readonly<Record<string, string>> = {
  'pidgey 90,156': "the square's, which a new save's first raid catches (`world/firstCatch.ts`)",
  'growlithe 123,156': "the east gate's dog",
  'machop 137,109': "the Navvies', who does the carrying",
  'vulpix 182,183': "the Burners', who likes to help",
  'nidoran-f 80,80': "the Shepherd's flock",
  'nidoran-m 79,82': "the Shepherd's flock",
  'tauros 85,94': "the Herd Girl's, in the fold",
  'tauros 216,219': "the Cowman's, who is Buttercup",
  'tauros 182,154': "the Old Drover's, off duty",
  'ponyta 188,154': "the Old Drover's, off duty",
  'chansey 306,147': 'the one who runs THE NURSERY',
};

const named = (standing: MapFilePokemon): string => `${standing.species} ${standing.x},${standing.y}`;

const withSomebody = (standing: MapFilePokemon): boolean =>
  [...(file.people ?? []), ...(file.trainers ?? [])].some(
    (person: MapFileSpot) =>
      person.area === standing.area && Math.max(Math.abs(person.x - standing.x), Math.abs(person.y - standing.y)) <= BESIDE,
  );

const inAHouse = (standing: MapFilePokemon): boolean =>
  HOUSES.has(file.areas?.find((area) => area.id === standing.area)?.style ?? '');

describe('a Pokemon standing on its own in the wild', () => {
  const onlyTalks = (file.pokemon ?? []).filter((standing) => standing.level === undefined);
  const alone = onlyTalks.filter((standing) => !withSomebody(standing) && !inAHouse(standing));

  it('can always be fought, and caught', () => {
    expect(alone.map(named).filter((name) => SOMEBODYS[name] === undefined)).toEqual([]);
  });

  it('keeps no Pokemon on the list of somebody else’s that is not there', () => {
    expect(Object.keys(SOMEBODYS).filter((name) => !alone.some((standing) => named(standing) === name))).toEqual([]);
  });

  it("is the FARFETCH'D of THE WIDE WATER, as the PSYDUCK beside it is", () => {
    const at = (species: string, x: number, y: number) =>
      file.pokemon?.find((standing) => standing.species === species && standing.x === x && standing.y === y);
    expect(at('psyduck', 161, 171)?.level).toBeDefined();
    // Its own level, and not the PSYDUCK's: `roadsideBruisers.test.ts` says how old each may be.
    expect(at('farfetchd', 164, 171)?.level).toBeDefined();
  });
});
