import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { decodeRaidSnapshot, encodeRaidSnapshot } from '../run/raidSnapshot';
import { compassCosts, compassWalkOver } from './compassRoute';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import {
  ALL_GONE_MS,
  AT_REST_ROWS,
  BOSS_SAYS,
  HE_GOES_AT_MS,
  HID_ROWS,
  HOLE_AFTER,
  HOLE_SAYS,
  LAST_WORDS_AT_MS,
  PLANET_HOLE_ERRAND,
  SALUTES_AT_MS,
  SHE_GOES_AT_MS,
  STARS_AT_MS,
  THEY_LAND_AT_MS,
  goingDown,
  holeSeat,
  holeTiles,
  inTheHole,
  starInTheHole,
} from './planetHole';
import { LEAVING_ORBIT, planetSightingFor } from './planetSightings';
import { canBeWalkedRound, planetStandoffFor, type StandoffGround } from './planetStandoff';
import { trainerStandsOn } from './trainerSight';
import { playerLinks } from './sailing';

/** A field with walls where a `#` is, and grass where a `"` is. */
const field = (rows: readonly string[]): StandoffGround => {
  const at = ({ x, y }: GridPosition): string => rows[y]?.[x] ?? '#';
  return { open: (tile) => at(tile) !== '#', walked: (tile) => at(tile) !== '#', inGrass: (tile) => at(tile) === '"' };
};
const up = (x: number, from: number, to: number): GridPosition[] => Array.from({ length: from - to + 1 }, (_each, at) => ({ x, y: from - at }));
const key = ({ x, y }: GridPosition): string => `${x},${y}`;

describe("TEAM PLANET down the hole they dug for the player (Olly, 22 Dec 2026: 'start implementing Team Planet')", () => {
  it('is BILL’s amber, the sixth mission, which nobody is fought for', () => {
    expect(ladderErrand(6).id).toBe(PLANET_HOLE_ERRAND);
    expect(planetStandoffFor(PLANET_HOLE_ERRAND)).toBeUndefined();
    // Where there is no room to dig they are met over it, and run: never nobody.
    expect(planetSightingFor(PLANET_HOLE_ERRAND)?.says).toBe(LEAVING_ORBIT);
  });

  it('is beside the walk and never on it, near the thing and out of the grass where it can be', () => {
    const open = field(Array.from({ length: 14 }, () => '.............'));
    const walk = up(6, 12, 2);
    const seat = holeSeat(walk, open)!;
    const tiles = holeTiles(seat.position);
    expect(tiles).toHaveLength(6);
    expect(tiles.some((tile) => walk.some((step) => key(step) === key(tile)))).toBe(false);
    expect([...tiles, ...walk].map(key)).not.toContain(key(seat.cat));
    expect(Math.min(...tiles.map((tile) => Math.max(Math.abs(tile.x - 6), Math.abs(tile.y - 2))))).toBe(3);

    const halfGrass = field(Array.from({ length: 14 }, () => '"""""".......'));
    expect(holeTiles(holeSeat(walk, halfGrass)!.position).some(halfGrass.inGrass)).toBe(false);
    // All of it grass, and it is dug in the grass.
    expect(holeSeat(walk, field(Array.from({ length: 14 }, () => '"""""""""""""')))).toBeDefined();
  });

  it('shuts no lane: where there is no room for it there is no hole', () => {
    expect(holeSeat(up(4, 12, 2), field(Array.from({ length: 14 }, () => '###...#######')))).toBeUndefined();
    expect(holeSeat([], field(['.']))).toBeUndefined();
  });

  it('has them jump for the edge and miss, one after the other, until somebody comes', () => {
    const of = (who: 0 | 1, near = false, still = false) => Array.from({ length: 340 }, (_each, at) => inTheHole(at * 10, who, 'you', near, still).rows);
    for (const who of [0, 1] as const) {
      expect(Math.min(...of(who))).toBe(AT_REST_ROWS);
      expect(Math.max(...of(who))).toBeGreaterThan(AT_REST_ROWS + 5);
      expect(new Set(of(who, false, true)), 'less motion asked for').toEqual(new Set([AT_REST_ROWS]));
    }
    // Never the two of them at once: it is one joke at a time.
    expect(of(0).some((rows, at) => rows > AT_REST_ROWS && of(1)[at] > AT_REST_ROWS)).toBe(false);
    // She hides, all but the hat, and he waves.
    expect(inTheHole(0, 0, 'left', true, false)).toEqual({ rows: HID_ROWS, look: 'left', hands: 'edge' });
    expect(inTheHole(0, 1, 'left', true, false).hands).toBe('waving');
  });

  it('is over in five seconds: he lets go to salute, and goes; she sees it, and goes; and a star each', () => {
    expect(goingDown(SALUTES_AT_MS, 1, false).hands).toBe('saluting');
    expect(goingDown(HE_GOES_AT_MS - 1, 1, false).rows).toBeGreaterThan(AT_REST_ROWS);
    expect(goingDown(SHE_GOES_AT_MS - 1, 0, false).look).toBe('right');
    for (const still of [false, true]) {
      expect(goingDown(THEY_LAND_AT_MS, 0, still).rows + goingDown(THEY_LAND_AT_MS, 1, still).rows).toBe(0);
      expect(starInTheHole(STARS_AT_MS - 1, 0, still)).toBe(0);
      expect(starInTheHole(ALL_GONE_MS + 60_000, 0, still)).toBeGreaterThan(0);
    }
    expect(ALL_GONE_MS).toBeLessThanOrEqual(5100);
    expect(LAST_WORDS_AT_MS).toBeGreaterThan(THEY_LAND_AT_MS);
  });

  it('says little, and says who is on the radio', () => {
    expect(HOLE_SAYS).toHaveLength(2);
    expect(HOLE_AFTER).toHaveLength(1);
    expect(BOSS_SAYS).toBe('THE BOSS: Six pieces!\nWho IS this kid?');
  });

  it('is dug on the raids the game lays for BILL’s amber, in nobody’s way and on nothing that was there, and lasts a reload', () => {
    const faults: string[] = [];
    let raids = 0;
    let dug = 0;
    for (const landing of straightLandings(6)) {
      for (let seed = 1; seed <= 6; seed += 1) {
        const raid = missionRaid(6, landing, seed);
        if (!raid) {
          continue;
        }
        raids += 1;
        const { map, plan, thing } = raid;
        const hole = plan.planetHole;
        if (!hole) {
          continue;
        }
        dug += 1;
        const where = `${landing} ${seed}`;
        const tiles = holeTiles(hole.position);
        const walk = compassWalkOver(map.collision, map.width, raid.landing.position, thing, compassCosts(map, plan.shimmer?.position), playerLinks(map))!;
        const taken = new Set([
          ...(plan.loot[map.id] ?? []).map((piece) => piece.position),
          ...map.entities.map((entity) => entity.position),
          ...plan.trainers.filter((trainer) => trainer.mapId === map.id).flatMap(trainerStandsOn),
          ...walk,
        ].map(key));
        for (const tile of tiles) {
          if (taken.has(key(tile))) faults.push(`${where}: dug where something is, at ${key(tile)}`);
          if (map.collision[tile.y][tile.x]) faults.push(`${where}: dug in a wall at ${key(tile)}`);
        }
        if (!canBeWalkedRound(tiles, { walked: (tile) => map.collision[tile.y]?.[tile.x] === false })) faults.push(`${where}: no way round it`);
        expect((decodeRaidSnapshot(encodeRaidSnapshot({ hole })) as { hole: typeof hole }).hole).toEqual(hole);
      }
    }
    expect(faults).toEqual([]);
    expect(raids).toBeGreaterThan(8);
    expect(dug / raids).toBeGreaterThan(0.8);
    expect(missionRaid(5, straightLandings(5)[0], 1)?.plan.planetHole).toBeUndefined();
  }, 60_000);
});
