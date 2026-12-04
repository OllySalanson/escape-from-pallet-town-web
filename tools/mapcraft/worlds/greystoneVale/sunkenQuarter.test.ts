import { describe, expect, it } from 'vitest';
import { buildingDoorways, type MapFileSpot } from '../../../../src/game/world/mapFile';
import { everyDoorOpen, gatesForMap } from '../../../../src/game/world/gates';
import { createRunTrainerEncounters } from '../../../../src/game/world/trainers';
import { MISTY_BOSS_ID } from '../../../../src/game/world/valeQuarters';
import { KEEPER, sunkenQuarter } from './sunkenQuarter';
import { bareDistrict, valeSolid, walkDistrict } from './walkedTwoAbreast.testkit';

/**
 * The captain, 1 Dec 2026, of THE SUNKEN QUARTER: "it's too cluttered. Like
 * the top promenade, I can't walk all the way through it because there's like
 * a blue bazaar in the way. And then there's just too many crates and barrels
 * that are kind of getting the way. You can't go in the houses. There isn't any
 * grass here. So I don't really understand what the purpose of this area is."
 *
 * Held to the rule the filled vale is walked by (`highMoor.test.ts`): a walker
 * two tiles wide gets from the jetty to every way out, door, sign, landmark,
 * berry tree, person, trainer and find, to within the one last step a porch is,
 * with every figure on every tile of its beat and the quarter's trainers
 * (`trainers.ts`, Boatswain Cragg among them) standing where they stand; no way
 * out or door is further than the same ground walked bare; and the promenade,
 * every street, the jetty and the smugglers' path are clear their whole width.
 * Against the quarter before it was gone over this names forty-four places a
 * pair could not reach - a pair could not get past the foot of the jetty,
 * because barrels, a crate pair and a sack filled the quay and the
 * Harbourmaster stood on the upper street - and Cragg, the sandbag gang and
 * Diver Coral stood on the streets they keep.
 */
describe('THE SUNKEN QUARTER, walked two abreast', () => {
  const { file } = sunkenQuarter();
  // The Sunken Quarter is the plan's cell [1, 3].
  const ORIGIN = { x: 128, y: 256 };
  // The jetty in from Gull Strand, its first tile in the quarter.
  const JETTY = { x: 44, y: 0 };
  const OLD_QUAY = { x: 37, y: 14 };
  // The quarter's trainers stand in `trainers.ts`, in the vale's own tiles.
  const trainers = createRunTrainerEncounters()
    .filter((one) => one.mapId === 'greystone-vale')
    .map(({ position }) => ({ x: position.x - ORIGIN.x, y: position.y - ORIGIN.y }))
    .filter(({ x, y }) => x >= 0 && y >= 0 && x < 64 && y < 64);
  const standing = new Set(trainers.map(({ x, y }) => `${x},${y}`));
  const withTrainers = (solid: (x: number, y: number) => boolean) => (x: number, y: number) =>
    solid(x, y) || standing.has(`${x},${y}`);
  const opened = everyDoorOpen(gatesForMap('greystone-vale'));
  const walked = walkDistrict(file, withTrainers(valeSolid(ORIGIN, opened)), [JETTY]);
  // Misty beaten and Cragg not: what a raid that has not fought him walks.
  const beforeCragg = walkDistrict(file, withTrainers(valeSolid(ORIGIN, [MISTY_BOSS_ID])), [JETTY]);

  /** The tiles of a rectangle that are not free to walk, in words. */
  const inTheWay = (walk: typeof walked, x0: number, y0: number, x1: number, y1: number) => {
    const blocked: string[] = [];
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) if (!walk.free(x, y)) blocked.push(`${x},${y}`);
    return blocked;
  };

  it('comes in off the jetty, and lands on the Old Quay, with room to walk two abreast', () => {
    expect(walked.twoAbreast(JETTY.x, JETTY.y)).toBe(0);
    expect(walked.twoAbreast(OLD_QUAY.x, OLD_QUAY.y)).toBeGreaterThan(0);
  });

  it('reaches every way out, door, sign, landmark, berry tree, person, trainer and find two abreast', () => {
    const snagged = walked
      .places()
      .filter((place) => place.steps < 0)
      .map((place) => `${place.name} (${place.x},${place.y})`);
    expect(snagged).toEqual([]);
    const trainersSnagged = trainers
      .filter(({ x, y }) => walked.toFace(x, y) < 0)
      .map(({ x, y }) => `the trainer at ${x},${y}`);
    expect(trainersSnagged).toEqual([]);
  });

  it('never makes a pair walk further to a way out or a door than the same ground with nothing in it', () => {
    const bare = bareDistrict(file);
    expect(walked.longerTwoAbreast(walkDistrict(bare.file, bare.solid, [JETTY]))).toEqual([]);
  });

  it('keeps the whole top promenade clear, from the west steps to the east end', () => {
    // The quay's lip, rows 12-14, is the fish market and the moorings; the
    // promenade behind it is rows 15-17. Only the striped stall's two posts
    // and the fish wife under its awning stand on its first row.
    expect(inTheWay(walked, 8, 16, 53, 17)).toEqual([]);
    expect(inTheWay(walked, 9, 15, 53, 15)).toEqual(['18,15', '20,15', '22,15']);
  });

  it('keeps every street clear its whole width, and the jetty and the smugglers’ path', () => {
    const streets: Record<string, readonly [number, number, number, number]> = {
      'the jetty': [44, 0, 45, 11],
      'the upper street': [8, 22, 53, 23],
      'the lower street': [8, 28, 49, 29],
      'the high street, down from the quay': [30, 12, 31, 29],
      // Its last row is the stair, one step wide at the sea.
      'the high street, through the drowned town': [30, 30, 31, 62],
      'the low street': [10, 46, 45, 47],
      'the smugglers’ path': [8, 30, 9, 38],
    };
    const blocked = Object.entries(streets).flatMap(([name, [x0, y0, x1, y1]]) =>
      inTheWay(walked, x0, y0, x1, y1).map((tile) => `${name}: ${tile}`),
    );
    expect(blocked).toEqual([]);
  });

  it('opens every door in the quarter on somebody or something', () => {
    const insides = new Map((file.links ?? []).flatMap((link) => {
      const [outside, inside] = link.ends;
      return outside.area === undefined && inside.area !== undefined ? [[`${outside.x},${outside.y}`, inside.area]] : [];
    }));
    const held = (area: string) =>
      [...(file.people ?? []), ...(file.pokemon ?? []), ...file.itemSpots].some((spot) => spot.area === area);
    const shut = (file.buildings ?? [])
      .filter((building) => building.area === undefined)
      .flatMap((building) =>
        buildingDoorways(building).map((door) => ({ door, kind: building.kind, area: insides.get(`${door.x},${door.y}`) })),
      )
      .filter(({ area }) => area === undefined || !held(area))
      .map(({ door, kind }) => `the ${kind}'s door at ${door.x},${door.y}`);
    expect(shut).toEqual([]);
    expect(insides.size).toBeGreaterThanOrEqual(11);
  });

  it('has sea-grass to wade on both sides of Cragg, and the smugglers’ path down to the shingle without passing him', () => {
    const grass: MapFileSpot[] = [];
    for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) if (file.ground[y][x] === 'g') grass.push({ x, y });
    const before = grass.filter(({ x, y }) => beforeCragg.single(x, y) >= 0);
    const behind = grass.filter(({ x, y }) => beforeCragg.single(x, y) < 0 && walked.single(x, y) >= 0);
    expect(before.length).toBeGreaterThan(40);
    expect(behind.length).toBeGreaterThan(80);
    // The shingle, and the trail round to the cove, on Cragg's near side.
    const cove = (file.exits ?? []).find((exit) => exit.name.includes("SMUGGLERS' COVE"));
    expect(cove).toBeDefined();
    expect(beforeCragg.toStand(cove!.x, cove!.y)).toBeGreaterThan(0);
    // ...and Cragg faced from the street, his barricade shut.
    const keeper = createRunTrainerEncounters().find((one) => one.bossId === KEEPER)!;
    expect(beforeCragg.toFace(keeper.position.x - ORIGIN.x, keeper.position.y - ORIGIN.y)).toBeGreaterThan(0);
  });
});
