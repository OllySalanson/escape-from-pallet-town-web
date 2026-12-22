import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import {
  BOUNCE_MS,
  CAT_GETS_DOWN_AT_MS,
  CAT_GETS_UP_AT_MS,
  HE_GOES_AT_MS,
  HONESTY_BOX,
  PLANET_BOUNCE_ERRAND,
  SHE_GOES_AT_MS,
  SHE_LOOKS_AT_YOU_AT_MS,
  bent,
  bounceEnds,
  bounceSeat,
  bounceTiles,
  bouncing,
  catGetsOn,
  practising,
  untilSheLands,
} from './planetBounce';
import { LEAVING_ORBIT, planetSightingFor } from './planetSightings';
import { planetStandoffFor } from './planetStandoff';

describe('TEAM PLANET on their own trampoline (mission 13, 22 Dec 2026)', () => {
  it('is the thirteenth mission, and nobody is fought on it', () => {
    expect(ladderErrand(13).id).toBe(PLANET_BOUNCE_ERRAND);
    expect(planetStandoffFor(PLANET_BOUNCE_ERRAND)).toBeUndefined();
    // Where there is no room to peg it out they are met over the case, and run: never nobody.
    expect(planetSightingFor(PLANET_BOUNCE_ERRAND)?.says).toBe(LEAVING_ORBIT);
  });

  it('has her up when he is down, and begins as she lands', () => {
    expect(practising(0, 0)).toBe(0);
    expect(practising(0, 1)).toBeGreaterThan(10);
    expect(practising(BOUNCE_MS / 2, 0)).toBe(practising(0, 1));
    for (const ms of [0, 1, 300, 719, 720, 5000]) {
      expect(practising(ms + untilSheLands(ms), 0)).toBe(0);
      expect(untilSheLands(ms)).toBeLessThan(BOUNCE_MS);
    }
  });

  it('sends him off when she lands hard, and leaves her trying', () => {
    const highest = (from: number, to: number): number => Math.max(...Array.from({ length: Math.ceil((to - from) / 10) }, (_each, at) => bouncing(from + at * 10, 0) ?? 0));
    expect(highest(0, HE_GOES_AT_MS)).toBeGreaterThan(45);
    expect(bouncing(HE_GOES_AT_MS - 5, 0)).toBeLessThan(3);
    expect(bouncing(HE_GOES_AT_MS - 1, 1)).toBe(0);
    expect(bouncing(HE_GOES_AT_MS, 1)).toBeUndefined();
    expect(bent(HE_GOES_AT_MS)).toBe(true);
    // Lower and lower without him, and not much of a jump on her own.
    expect(highest(HE_GOES_AT_MS, HE_GOES_AT_MS + 460)).toBeGreaterThan(highest(HE_GOES_AT_MS + 470, HE_GOES_AT_MS + 780));
    expect(highest(SHE_LOOKS_AT_YOU_AT_MS, SHE_GOES_AT_MS)).toBeLessThan(10);
    for (let ms = 0; ms < SHE_GOES_AT_MS; ms += 7) {
      expect(Number.isInteger(bouncing(ms, 0))).toBe(true);
      expect(bouncing(ms, 0)).toBeGreaterThanOrEqual(0);
    }
  });

  it('is MEOWTH who sends her after him, the moment it is down on the net', () => {
    expect(catGetsOn(CAT_GETS_UP_AT_MS)).toEqual({ share: 0, up: 0 });
    expect(catGetsOn((CAT_GETS_UP_AT_MS + SHE_GOES_AT_MS) / 2).up).toBeGreaterThan(15);
    expect(catGetsOn(SHE_GOES_AT_MS)).toEqual({ share: 1, up: 0 });
    expect(bouncing(SHE_GOES_AT_MS - 1, 0)).toBe(0);
    expect(bouncing(SHE_GOES_AT_MS, 0)).toBeUndefined();
    // Short enough to stand and watch.
    expect(CAT_GETS_DOWN_AT_MS).toBeLessThan(9000);
  });

  it('is pegged out beside the way to the case on nearly every raid, with a way all round it, and MEOWTH at his end', () => {
    const open = { open: () => true, walked: () => true, inGrass: () => false };
    const walk: GridPosition[] = Array.from({ length: 12 }, (_each, at) => ({ x: 20 - at, y: 10 }));
    const seat = bounceSeat(walk, open)!;
    expect(bounceTiles(seat.position).some((tile) => walk.some(({ x, y }) => x === tile.x && y === tile.y))).toBe(false);
    const [her, him] = bounceEnds(seat);
    expect(Math.abs(seat.cat.x - him.x)).toBe(1);
    expect(Math.abs(seat.cat.x - her.x)).toBe(2);

    const faults: string[] = [];
    let raids = 0;
    let bounced = 0;
    for (const landing of straightLandings(13)) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const raid = missionRaid(13, landing, seed);
        raids += raid ? 1 : 0;
        const bounce = raid?.plan.planetBounce;
        if (!raid || !bounce) {
          continue;
        }
        bounced += 1;
        const { map, thing, plan } = raid;
        const where = `${landing} ${seed}`;
        const tiles = bounceTiles(bounce.position);
        if (![...tiles, bounce.cat].every(({ x, y }) => map.collision[y]?.[x] === false)) faults.push(`${where}: in a wall`);
        if (tiles.some(({ x, y }) => x === thing.x && y === thing.y)) faults.push(`${where}: on the case`);
        if (plan.trainers.some(({ position }) => tiles.some(({ x, y }) => x === position.x && y === position.y))) faults.push(`${where}: on somebody`);
      }
    }
    expect(faults).toEqual([]);
    expect(bounced / raids).toBeGreaterThan(0.9);
  }, 60_000);

  it('leaves its note in the honesty box that is there', async () => {
    const { getWorldMap } = await import('../worldMap');
    const signs = getWorldMap('greystone-vale').entities.filter((entity) => entity.kind === 'sign' && entity.dialogLines[0] === HONESTY_BOX);
    expect(signs).toHaveLength(1);
  });
});
