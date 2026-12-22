import { describe, expect, it } from 'vitest';
import { stepDistances } from './mapStructure';
import { ladderErrand, missionRaid } from './missionWalk';
import {
  DROP_LANDS_MS,
  dropHeight,
  dropShare,
  HELD_HEIGHT,
  PLANET_SIGHTINGS,
  planetSightingFor,
  RUN_AT_MS,
  RUN_STEP_MS,
  RUN_STEPS,
  SEEN_WITHIN,
  seesThePlayer,
  standsOutFrom,
  standsRound,
  SHOUT_AT_MS,
  WORDS_FOR_MS,
  wayOff,
} from './planetSightings';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { isTallGrassInMap } from '../worldMap';
import { frontDoorFor } from '../run/runGeneration';
import { getCharacterDesign } from './characterDesigns';

const open = (width: number, height: number): boolean[][] => Array.from({ length: height }, () => Array.from({ length: width }, () => false));
const nobody = (): boolean => false;
const apart = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

describe('TEAM PLANET over what they took (the captain, 22 Dec 2026)', () => {
  it('is met on each of the first three missions, drawn as Team Planet and nobody else: who took it, what they want, and that somebody sent them', () => {
    expect([1, 2, 3].map((number) => planetSightingFor(ladderErrand(number).id)?.says)).toEqual([
      'LEAVING ORBIT!',
      'This town first. Next, the PLANET!',
      'Wait till THE BOSS hears!',
    ]);
    for (const { who } of PLANET_SIGHTINGS) {
      who.forEach((design) => expect(getCharacterDesign(design).description).toMatch(/Team Planet/));
    }
    expect(planetSightingFor(undefined)).toBeUndefined();
    expect(planetSightingFor('parcel-of-nobody')).toBeUndefined();
  });

  it('sees the player only once they are on the screen themselves, and near', () => {
    const laptop = { left: 0, top: 0, right: 24, bottom: 14 };
    const phone = { left: 6, top: 0, right: 18, bottom: 26 };
    const player = { x: 12, y: 7 };
    expect(seesThePlayer({ x: 12 + SEEN_WITHIN, y: 7 }, player, laptop)).toBe(true);
    expect(seesThePlayer({ x: 13 + SEEN_WITHIN, y: 7 }, player, laptop)).toBe(false);
    // At the very edge of an upright phone, not yet; a step nearer, yes.
    expect(seesThePlayer({ x: 18, y: 7 }, player, phone)).toBe(false);
    expect(seesThePlayer({ x: 16, y: 7 }, player, phone)).toBe(true);
    // Off the top of the screen, however near.
    expect(seesThePlayer({ x: 12, y: 0 }, { x: 12, y: 5 }, { left: 0, top: 0, right: 24, bottom: 14 })).toBe(false);
  });

  it('drops it at once, with one bounce, and is away before anybody walking at them could be there', () => {
    expect(dropHeight(0)).toBe(HELD_HEIGHT);
    expect(dropHeight(DROP_LANDS_MS)).toBe(0);
    expect([0, DROP_LANDS_MS, RUN_AT_MS].map(dropShare)).toEqual([0, 1, 1]);
    expect(dropHeight(DROP_LANDS_MS + 80)).toBeGreaterThan(0);
    expect(dropHeight(RUN_AT_MS)).toBe(0);
    // A held key from the moment they look up, straight at them, never catches them on the thing.
    expect(RUN_AT_MS).toBeLessThan((SEEN_WITHIN - 1) * STEP_DURATION_MS + 100);
    expect(RUN_STEP_MS).toBeLessThan(STEP_DURATION_MS);
    // The shout is up before they go, and long enough to read.
    expect(SHOUT_AT_MS).toBeLessThan(RUN_AT_MS);
    expect(WORDS_FOR_MS).toBeGreaterThanOrEqual(1800);
  });

  it('runs a walk of neighbouring open tiles, away from the player and never past them', () => {
    const field = open(60, 60);
    const from = { x: 30, y: 30 };
    for (const player of [{ x: 25, y: 30 }, { x: 30, y: 36 }, { x: 34, y: 26 }]) {
      const path = wayOff(field, from, player, nobody);
      expect(path[0]).toEqual(from);
      expect(path).toHaveLength(RUN_STEPS + 1);
      path.slice(1).forEach((tile, index) => expect(Math.abs(tile.x - path[index].x) + Math.abs(tile.y - path[index].y)).toBe(1));
      expect(apart(path[path.length - 1], player)).toBeGreaterThan(apart(from, player) + 8);
      path.forEach((tile) => expect(apart(tile, player)).toBeGreaterThanOrEqual(apart(from, player) - 1));
    }
  });

  it('stands whoever holds it beside where it lies and never on it, so their face is seen and what they drop is', () => {
    const thing = { x: 15, y: 15 };
    const all = (): boolean => true;
    expect(standsRound(2, thing, all, () => false)).toEqual([{ x: 16, y: 15 }, { x: 14, y: 15 }]);
    expect(standsRound(1, thing, ({ x }) => x < 15, () => false)).toEqual([{ x: 14, y: 15 }]);
    expect(standsRound(2, thing, () => false, () => false)).toEqual([]);
    // In the tall grass only when there is nowhere clear to stand.
    expect(standsRound(2, thing, all, ({ x }) => x > 15)).toEqual([{ x: 14, y: 15 }, { x: 15, y: 14 }]);
    expect(standsRound(2, thing, all, all)).toHaveLength(2);
  });

  it('stands a pair out from what is guarded, side by side, on the way in to it, and out of its reach', () => {
    const field = open(30, 30);
    const thing = { x: 15, y: 15 };
    const [first, second] = standsOutFrom(thing, field, { x: 0, y: 15 }, () => true);
    expect(first.y).toBe(second.y);
    expect(Math.abs(first.x - second.x)).toBe(1);
    for (const stand of [first, second]) {
      const steps = Math.abs(stand.x - thing.x) + Math.abs(stand.y - thing.y);
      expect(stand.x).toBeLessThan(thing.x);
      expect(steps).toBeGreaterThanOrEqual(3);
      expect(steps).toBeLessThanOrEqual(6);
    }
    expect(standsOutFrom(thing, field, { x: 0, y: 15 }, () => false)).toEqual([]);
  });

  it("has room for the pair out from MEOWTH's hoard and round OAK's parcel, on the raids the game lays", () => {
    for (const number of [2, 3]) {
      const landing = ladderErrand(number).landsAt ?? frontDoorFor(ladderErrand(number).mapId)!.id;
      let raids = 0;
      for (let seed = 1; seed <= 24; seed += 1) {
        const raid = missionRaid(number, landing, seed);
        if (!raid) continue;
        raids += 1;
        const { collision, layers } = raid.map;
        const standsOn = ({ x, y }: { x: number; y: number }): boolean =>
          collision[y]?.[x] === false && (layers.canopy.tiles[y]?.[x] ?? -1) < 0 && (layers.brim.tiles[y]?.[x] ?? -1) < 0;
        const inGrass = (tile: { x: number; y: number }): boolean => isTallGrassInMap(raid.map, tile);
        expect(raid.lying, `mission ${number}, seed ${seed}`).toBe(number === 3);
        const stands = raid.lying
          ? standsRound(2, raid.thing, standsOn, inGrass)
          : standsOutFrom(raid.thing, collision, raid.landing.position, (tile) => standsOn(tile) && !inGrass(tile));
        expect(stands, `mission ${number}, seed ${seed}`).toHaveLength(2);
      }
      expect(raids).toBeGreaterThan(18);
    }
  });

  it('goes round what is in the way, and stands and fades with nowhere to go', () => {
    // A low field with a wall across it, and the one gap in the wall at the foot.
    const walled = open(30, 8);
    for (let y = 0; y < 7; y += 1) walled[y][12] = true;
    const path = wayOff(walled, { x: 10, y: 4 }, { x: 5, y: 4 }, nobody);
    expect(path.every(({ x, y }) => walled[y][x] === false)).toBe(true);
    expect(path.some(({ x }) => x > 12)).toBe(true);
    const shut = open(5, 5).map((row) => row.map(() => true));
    shut[2][2] = false;
    expect(wayOff(shut, { x: 2, y: 2 }, { x: 0, y: 2 }, nobody)).toEqual([{ x: 2, y: 2 }]);
  });

  it('runs past the player from a corner with no other way out, and never through them', () => {
    // Two rows, shut at the right-hand end, and the player stood in the way out.
    const lane = open(30, 4).map((row, y) => row.map((_, x) => y === 0 || y === 3 || x > 20));
    const path = wayOff(lane, { x: 19, y: 1 }, { x: 14, y: 1 }, nobody);
    expect(path.at(-1)!.x).toBeLessThan(14);
    expect(path).not.toContainEqual({ x: 14, y: 1 });
  });

  it('is off the screen, or near it, from wherever the first mission lays the bag and the way in to it', () => {
    let raids = 0;
    for (let seed = 1; seed <= 24; seed += 1) {
      const raid = missionRaid(1, ladderErrand(1).landsAt ?? frontDoorFor(ladderErrand(1).mapId)!.id, seed);
      if (!raid) continue;
      raids += 1;
      expect(raid.lying).toBe(true);
      const { collision } = raid.map;
      const [stand] = standsRound(1, raid.thing, ({ x, y }) => collision[y]?.[x] === false, () => false);
      // The walk from the landing to the bag, as far as where they look up.
      const left = stepDistances(collision, raid.thing);
      let player = raid.landing.position;
      while (Math.hypot(player.x - stand.x, player.y - stand.y) > SEEN_WITHIN) {
        const { x, y } = player;
        player = [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }].find((tile) => left[tile.y]?.[tile.x] === left[y][x] - 1)!;
      }
      expect(wayOff(collision, stand, player, nobody).length, `seed ${seed} from ${player.x},${player.y}`).toBeGreaterThan(10);
    }
    expect(raids).toBeGreaterThan(18);
  });
});
