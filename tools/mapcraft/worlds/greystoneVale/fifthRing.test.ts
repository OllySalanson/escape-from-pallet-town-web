import { describe, expect, it } from 'vitest';
import { beatSpots } from '../../../../src/game/world/mapFile';
import { emberIsle } from './emberIsle';
import { frostreef } from './frostreef';
import { lostGarden } from './lostGarden';
import { moorChapel } from './moorChapel';
import { stormcrown } from './stormcrown';

/**
 * The fifth ring out from Mill Square: the far places, past three hundred
 * steps or reached only by boat, cave or night (`tools/tileset/screens.mts --
 * --rings`). On 1 Dec 2026 they showed 0.6 to 1.6 figures a screen against
 * Millbrook's 4.6, and were filled in the terms the fourth ring was: every
 * screen a place with somebody there, each keeping the one idea it was
 * drawn for.
 */
const SCREEN = { width: 25, height: 16 };
const OUTDOORS = (spot: { readonly area?: string }) => spot.area === undefined;

/** How many figures a screen holds on average round every tile of a district, and the screens with nobody on them. */
function screensOf(file: ReturnType<typeof frostreef>['file']) {
  const figures = [...(file.people ?? []), ...(file.pokemon ?? []), ...(file.trainers ?? [])].filter(OUTDOORS);
  let total = 0;
  let screens = 0;
  const empty: { x: number; y: number }[] = [];
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      if ('TCWFB#'.includes(file.ground[y]?.[x] ?? 'T')) continue;
      const left = Math.max(0, Math.min(64 - SCREEN.width, x - 12));
      const top = Math.max(0, Math.min(64 - SCREEN.height, y - 8));
      const inView = figures.filter(
        (one) => one.x >= left && one.x < left + SCREEN.width && one.y >= top && one.y < top + SCREEN.height,
      ).length;
      total += inView;
      screens += 1;
      if (inView === 0) empty.push({ x, y });
    }
  }
  return { mean: total / screens, empty };
}

describe('the fifth ring out from Mill Square', () => {
  const districts = {
    'the moor chapel': moorChapel().file,
    stormcrown: stormcrown().file,
    'the lost garden': lostGarden().file,
    frostreef: frostreef().file,
    'ember isle': emberIsle().file,
  };

  it.each(Object.entries(districts))('has somebody on every screen of %s', (name, file) => {
    const { mean, empty } = screensOf(file);
    // Frostreef's lagoon is a sheet of sliding ice, and a figure on it or
    // beside it is a boulder a slide stops against: its puzzle is drawn, so
    // the middle of the ice is the one ground left with nobody in view.
    const onIce = (tile: { x: number; y: number }) => name === 'frostreef' && file.ground[tile.y][tile.x] === 'i';
    expect(empty.filter((tile) => !onIce(tile)).map(({ x, y }) => `${x},${y}`)).toEqual([]);
    // Millbrook shows 4.6 at a time; this ring showed 0.6 to 1.6 before it was filled.
    expect(mean).toBeGreaterThan(4);
  });

  it.each(Object.entries(districts))('keeps every moving figure off the roads of %s', (_name, file) => {
    const onRoad = [...(file.people ?? []), ...(file.pokemon ?? [])]
      .filter((one) => OUTDOORS(one) && (one.beat?.roam?.length ?? 0) > 0)
      .flatMap((figure) =>
        beatSpots(figure)
          .filter((spot) => file.ground[spot.y][spot.x] === 'd')
          .map((spot) => `${spot.x},${spot.y}`),
      );
    expect(onRoad).toEqual([]);
  });

  it('opens the doors a place tells you about, with somebody or something behind each', () => {
    for (const file of Object.values(districts)) {
      for (const area of (file.areas ?? []).filter((one) => one.kind !== 'cave' && one.kind !== 'tower')) {
        const held = [...(file.people ?? []), ...file.itemSpots, ...(file.pokemon ?? [])].filter((spot) => spot.area === area.id);
        expect(`${area.name}: ${held.length > 0}`).toBe(`${area.name}: true`);
      }
    }
    // The three it opened on 1 Dec 2026.
    const rooms = Object.values(districts).flatMap((file) => (file.areas ?? []).map((area) => area.name));
    expect(rooms).toEqual(expect.arrayContaining(["The Drovers' Bothy", 'The Storm Shelter', 'The Glasshouse']));
  });

  it('names its places, none big enough to be a hunter’s patch', () => {
    for (const file of Object.values(districts)) {
      expect((file.districts ?? []).filter(OUTDOORS).length).toBeGreaterThanOrEqual(8);
      for (const place of (file.districts ?? []).filter(OUTDOORS)) {
        expect(Math.min(place.width, place.height)).toBeLessThan(32);
      }
    }
  });

  it('keeps each place’s one idea', () => {
    // The chapel is still a night place with its crypt and its Spell Tag.
    const chapel = districts['the moor chapel'];
    expect(chapel.doors?.some((door) => door.kind === 'night')).toBe(true);
    expect(chapel.itemSpots.some((spot) => spot.prize === 'spell-tag')).toBe(true);
    // Mew still watches the storm from the cairn, which is still in the rain.
    const summit = districts.stormcrown;
    expect(summit.pokemon?.find((one) => one.species === 'mew')).toMatchObject({ level: 50, legendary: true });
    expect((summit.districts ?? []).filter(OUTDOORS).every((place) => place.rain === true)).toBe(true);
    // The Old Bloom still holds the Miracle Seed.
    const garden = districts['the lost garden'];
    expect(garden.itemSpots.some((spot) => spot.prize === 'miracle-seed')).toBe(true);
    // Nobody new stands on Frostreef's ice: its puzzle is the drawing.
    const reef = districts.frostreef;
    const standing = [...(reef.people ?? []), ...(reef.pokemon ?? [])].filter(OUTDOORS);
    expect(standing.filter((one) => reef.ground[one.y][one.x] === 'i').map((one) => one.species ?? one.name)).toEqual([]);
    expect(standing.map((one) => one.species)).toEqual(expect.arrayContaining(['lapras', 'articuno']));
    // The crater is still ash that rolls on every step, with Moltres and the hoard in it.
    const isle = districts['ember isle'];
    expect((isle.districts ?? []).find((place) => place.name === 'THE CRATER')?.floorRolls).toBe(true);
    expect(isle.pokemon?.some((one) => one.species === 'moltres' && one.legendary)).toBe(true);
  });
});
