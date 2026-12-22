import { describe, expect, it } from 'vitest';
import { MAX_STAGE_WIDTH } from '../display/stage';
import type { GridPosition } from '../movement/gridMovement';
import { compassCosts, compassWalkOver } from './compassRoute';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import {
  CROWS_WIDE,
  FOUND_OUT_MS,
  FREEZES_AT_MS,
  HOPPED_OFF_MS,
  HOP_MS,
  HOP_PIXELS,
  PERCHES,
  PLANET_SCARECROWS_ERRAND,
  crowTiles,
  hopping,
  idling,
  perched,
  scarecrowSeat,
  startOf,
} from './planetScarecrows';
import { LEAVING_ORBIT, planetSightingFor } from './planetSightings';
import { canBeWalkedRound, planetStandoffFor, type StandoffGround } from './planetStandoff';
import { playerLinks } from './sailing';
import { trainerStandsOn } from './trainerSight';

/** A field with walls where a `#` is. */
const field = (rows: readonly string[]): StandoffGround => {
  const open = ({ x, y }: GridPosition): boolean => (rows[y]?.[x] ?? '#') !== '#';
  return { open, walked: open, inGrass: () => false };
};
const key = ({ x, y }: GridPosition): string => `${x},${y}`;

describe('TEAM PLANET being scarecrows (mission 8, 22 Dec 2026)', () => {
  it('is the eighth mission, and nobody is fought on it: where there is no room for them they are met over the can, and run', () => {
    expect(ladderErrand(8).id).toBe(PLANET_SCARECROWS_ERRAND);
    expect(planetStandoffFor(PLANET_SCARECROWS_ERRAND)).toBeUndefined();
    expect(planetSightingFor(PLANET_SCARECROWS_ERRAND)?.says).toBe(LEAVING_ORBIT);
  });

  it('stands them side by side beside the walk, and nowhere they would shut it', () => {
    const walk = Array.from({ length: 11 }, (_each, at) => ({ x: 6, y: 12 - at }));
    const seat = scarecrowSeat(walk, field(Array.from({ length: 14 }, () => '.............')))!;
    const tiles = crowTiles(seat.position);
    expect(tiles).toHaveLength(CROWS_WIDE);
    expect(new Set(tiles.map(({ y }) => y)).size).toBe(1);
    expect(tiles.some((tile) => walk.some((step) => key(step) === key(tile)))).toBe(false);
    expect([...tiles, ...walk].map(key)).not.toContain(key(seat.cat));
    expect(scarecrowSeat(walk, field(Array.from({ length: 14 }, () => '#####...#####')))).toBeUndefined();
  });

  it('has them leaning about until somebody comes, never both scratching for long, and then stock still', () => {
    const seen = Array.from({ length: 400 }, (_each, at) => [idling(at * 20, 0, false), idling(at * 20, 1, false)]);
    expect(new Set(seen.flat())).toEqual(new Set(['lean', 'scratch']));
    expect(seen.filter(([her, him]) => her === 'scratch' && him === 'scratch').length).toBeLessThan(40);
    expect(idling(1600, 0, true)).toBe('lean');
    // Her, and then him once he has seen what she is doing.
    expect(FREEZES_AT_MS[1]).toBeGreaterThan(FREEZES_AT_MS[0]);
    expect(startOf(FREEZES_AT_MS[0] + 80, 0)).toBeGreaterThan(0);
    expect([startOf(0, 0), startOf(Number.POSITIVE_INFINITY, 0), startOf(Number.POSITIVE_INFINITY, 1)]).toEqual([0, 0, 0]);
  });

  it('hops them off a pole at a time, he never in step with her, and off the widest screen by the end', () => {
    expect(hopping(FOUND_OUT_MS - 1, 0)).toEqual({ along: 0, high: 0, hop: -1 });
    expect(hopping(FOUND_OUT_MS + HOP_MS * 2, 0)).toEqual({ along: HOP_PIXELS * 2, high: 0, hop: 2 });
    expect(hopping(FOUND_OUT_MS + HOP_MS * 2.5, 0).high).toBeGreaterThan(hopping(FOUND_OUT_MS + HOP_MS * 2.5, 1).high);
    for (let ms = 0; ms < HOPPED_OFF_MS; ms += 13) {
      const { along, high } = hopping(ms, 1);
      expect([along, high].every(Number.isInteger)).toBe(true);
      expect(high).toBeGreaterThanOrEqual(0);
    }
    // The can is in the middle of the screen, and the far end of them no more than nine tiles from it.
    expect(hopping(HOPPED_OFF_MS, 1).along).toBeGreaterThan(MAX_STAGE_WIDTH / 2 + 9 * 16);
  });

  it('has birds on both of them, which peck now and then and keep still for whoever asks for less motion', () => {
    expect(new Set(PERCHES.map(({ who }) => who))).toEqual(new Set([0, 1]));
    expect(new Set(Array.from({ length: 300 }, (_each, at) => perched(at * 20, 0, false)))).toEqual(new Set(['stand', 'peck']));
    expect(perched(0, 0, true)).toBe('stand');
  });

  it('is on the raids the game lays for the watering can, in nobody’s way and on nothing that was there', () => {
    const faults: string[] = [];
    let raids = 0;
    let stood = 0;
    for (const landing of straightLandings(8)) {
      for (let seed = 1; seed <= 6; seed += 1) {
        const raid = missionRaid(8, landing, seed);
        if (!raid) {
          continue;
        }
        raids += 1;
        const { map, plan, thing } = raid;
        const crows = plan.planetScarecrows;
        if (!crows) {
          continue;
        }
        stood += 1;
        const where = `${landing} ${seed}`;
        const tiles = crowTiles(crows.position);
        const walk = compassWalkOver(map.collision, map.width, raid.landing.position, thing, compassCosts(map, plan.shimmer?.position), playerLinks(map))!;
        const taken = new Set([
          ...(plan.loot[map.id] ?? []).map((piece) => piece.position),
          ...map.entities.map((entity) => entity.position),
          ...plan.trainers.filter((trainer) => trainer.mapId === map.id).flatMap(trainerStandsOn),
          ...walk,
        ].map(key));
        for (const tile of [...tiles, crows.cat]) {
          if (tiles.includes(tile) && taken.has(key(tile))) faults.push(`${where}: stood where something is, at ${key(tile)}`);
          if (map.collision[tile.y][tile.x]) faults.push(`${where}: stood in a wall at ${key(tile)}`);
        }
        if (tiles.some(({ x, y }) => x === thing.x && y > thing.y && y - thing.y <= 2)) faults.push(`${where}: stood in front of the can`);
        if (!canBeWalkedRound(tiles, { walked: (tile) => map.collision[tile.y]?.[tile.x] === false })) faults.push(`${where}: no way round them`);
      }
    }
    expect(faults).toEqual([]);
    expect(raids).toBeGreaterThan(8);
    expect(stood / raids).toBeGreaterThan(0.8);
    expect(missionRaid(9, straightLandings(9)[0], 1)?.plan.planetScarecrows).toBeUndefined();
  }, 60_000);
});
