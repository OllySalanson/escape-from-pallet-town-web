import { describe, expect, it } from 'vitest';
import { DIRECTION_DELTAS, type GridPosition } from '../movement/gridMovement';
import { decodeRaidSnapshot, encodeRaidSnapshot } from '../run/raidSnapshot';
import { isFishingWater } from './fishing';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import {
  HOLD_ON_AT_MS,
  HOLD_ON_MS,
  PLANET_FISHING_ERRAND,
  SHADOW_AT_MS,
  TOWED_AT_MS,
  fishingSeat,
  shadowLong,
  skipping,
  towedBy,
  towedOffMs,
} from './planetFishing';
import { planetSightingFor } from './planetSightings';
import { planetStandoffFor } from './planetStandoff';

/** Water where a `~` is, walls where a `#` is, grass where a `"` is. */
const shore = (rows: readonly string[]) => {
  const at = ({ x, y }: GridPosition): string => rows[y]?.[x] ?? '#';
  return { ground: { open: (tile: GridPosition) => at(tile) === '.' || at(tile) === '"', inGrass: (tile: GridPosition) => at(tile) === '"' }, water: (tile: GridPosition) => at(tile) === '~' };
};
const river = [...Array.from({ length: 12 }, () => '##~~~###'), '........', '........', '........', '........'];

describe("TEAM PLANET gone fishing with the ANGLER's lures (two new players of the fifth mission, 22 Dec 2026: 'They STOLE it. Where are they?')", () => {
  it('is the fifth mission, where nobody is fought and nobody was seen before', () => {
    expect(ladderErrand(5).id).toBe(PLANET_FISHING_ERRAND);
    expect(planetStandoffFor(PLANET_FISHING_ERRAND)).toBeUndefined();
    expect(planetSightingFor(PLANET_FISHING_ERRAND)).toBeUndefined();
  });

  it('is at the water’s edge, with a long way to be towed and room behind for the two of them', () => {
    const { ground, water } = shore(river);
    const seat = fishingSeat({ x: 6, y: 14 }, ground, water)!;
    expect(seat).toEqual({ cat: { x: 4, y: 12 }, out: 'up', him: { x: 4, y: 13 }, her: { x: 5, y: 13 }, water: 12 });
    // Never on the thing itself, nor in the grass; and a puddle is no use to anybody.
    expect(fishingSeat({ x: 4, y: 12 }, ground, water)!.cat).toEqual({ x: 3, y: 12 });
    // Grass behind is no trouble, since nobody stands in it but to take hold: THE ANGLERS' STAGE is two boards deep.
    const stage = shore(river.map((row, y) => (y >= 14 ? row.replaceAll('.', '"') : row)));
    expect(fishingSeat({ x: 6, y: 13 }, stage.ground, stage.water)!.cat).toEqual({ x: 4, y: 12 });
    const grown = shore(river.map((row) => row.replaceAll('.', '"')));
    expect(fishingSeat({ x: 6, y: 14 }, grown.ground, grown.water)).toBeUndefined();
    const puddle = shore(river.slice(8));
    expect(fishingSeat({ x: 6, y: 6 }, puddle.ground, puddle.water)).toBeUndefined();
  });

  it('takes hold of the line, then each other, and then they are off faster and faster', () => {
    expect(shadowLong(SHADOW_AT_MS)).toBe(0);
    expect(shadowLong(HOLD_ON_AT_MS + HOLD_ON_MS)).toBeGreaterThan(40);
    expect(HOLD_ON_AT_MS + HOLD_ON_MS).toBeLessThan(TOWED_AT_MS);
    expect(towedBy(TOWED_AT_MS)).toBe(0);
    expect(skipping(TOWED_AT_MS - 1, 0)).toBe(0);
    const [first, second] = [towedBy(TOWED_AT_MS + 400), towedBy(TOWED_AT_MS + 800) - towedBy(TOWED_AT_MS + 400)];
    expect(second).toBeGreaterThan(first);
    // Seen going, and gone before anybody has to wait for it.
    expect(towedOffMs(16) - TOWED_AT_MS).toBeGreaterThan(700);
    expect(towedOffMs(24) - TOWED_AT_MS).toBeLessThan(1600);
  });

  it('is on the raids the game lays for the tackle box, near enough to it to be seen, and lasts a reload', () => {
    const faults: string[] = [];
    let raids = 0;
    let fished = 0;
    for (const landing of straightLandings(5)) {
      for (let seed = 1; seed <= 8; seed += 1) {
        const raid = missionRaid(5, landing, seed);
        if (!raid) {
          continue;
        }
        raids += 1;
        const { map, plan, thing } = raid;
        const fishing = plan.planetFishing;
        if (!fishing) {
          continue;
        }
        fished += 1;
        const where = `${landing} ${seed}`;
        const { x: dx, y: dy } = DIRECTION_DELTAS[fishing.out];
        for (const tile of [fishing.cat, fishing.him, fishing.her]) {
          if (map.collision[tile.y][tile.x]) faults.push(`${where}: stood in a wall at ${tile.x},${tile.y}`);
          if (map.entities.some((entity) => entity.position.x === tile.x && entity.position.y === tile.y)) faults.push(`${where}: stood on somebody at ${tile.x},${tile.y}`);
        }
        for (let out = 1; out <= fishing.water; out += 1) {
          if (!isFishingWater(map, { x: fishing.cat.x + dx * out, y: fishing.cat.y + dy * out })) faults.push(`${where}: towed over land`);
        }
        if (Math.hypot(fishing.cat.x - thing.x, fishing.cat.y - thing.y) > 13) faults.push(`${where}: too far from the box to be anything to do with it`);
        expect((decodeRaidSnapshot(encodeRaidSnapshot({ fishing })) as { fishing: typeof fishing }).fishing).toEqual(fishing);
      }
    }
    expect(faults).toEqual([]);
    expect(raids).toBeGreaterThan(8);
    expect(fished).toBe(raids);
    expect(missionRaid(4, straightLandings(4)[0], 1)?.plan.planetFishing).toBeUndefined();
  }, 60_000);
});
