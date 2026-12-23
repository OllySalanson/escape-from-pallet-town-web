import { describe, expect, it } from 'vitest';
import { DIRECTION_DELTAS, type GridPosition } from '../movement/gridMovement';
import { decodeRaidSnapshot, encodeRaidSnapshot } from '../run/raidSnapshot';
import { compassCosts, compassWalkOver } from './compassRoute';
import { isFishingWater } from './fishing';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import {
  CASTS,
  CAST_EVERY_MS,
  FLOAT_GOES_AT_MS,
  HOLD_ON_AT_MS,
  PATS_AT_MS,
  PLANET_FISHING_ERRAND,
  SHADOW_AT_MS,
  THEY_ARE_OFF_MS,
  THEY_TURN_AT_MS,
  TOWED_AT_MS,
  TURNS_AT_MS,
  castOut,
  fishingSeat,
  fishingTiles,
  groping,
  rummaging,
  shadowLong,
  skipping,
  towedBy,
  towedOffMs,
} from './planetFishing';
import { planetSightingFor } from './planetSightings';
import { planetStandoffFor } from './planetStandoff';
import { playerLinks } from './sailing';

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

  it('sits them in a row at the water’s edge, with a long way to be towed and the box behind MEOWTH', () => {
    const { ground, water } = shore(river);
    // The landing is at the bottom of it.
    const steps = ({ x, y }: GridPosition): number => (ground.open({ x, y }) ? 15 - y + Math.abs(x - 7) : -1);
    const seat = fishingSeat({ x: 6, y: 14 }, ground, water, steps)!;
    expect(seat).toEqual({ cat: { x: 4, y: 12 }, out: 'up', her: { x: 5, y: 12 }, him: { x: 3, y: 12 }, start: { x: 4, y: 13 }, water: 12 });
    // The box was laid on one of their own tiles: it is lifted off it, and put behind them.
    expect(fishingSeat({ x: 4, y: 12 }, ground, water, steps)).toEqual(seat);
    // Nobody sits in the grass, and the box is never put in it.
    const deep = (from: number) => shore(river.map((row, y) => (y >= from ? row.replaceAll('.', '"') : row)));
    expect(fishingSeat({ x: 6, y: 13 }, deep(14).ground, water, steps)).toEqual(seat);
    expect(fishingSeat({ x: 6, y: 13 }, deep(13).ground, water, steps)).toBeUndefined();
    const puddle = shore(river.slice(8));
    expect(fishingSeat({ x: 6, y: 6 }, puddle.ground, puddle.water, steps)).toBeUndefined();
  });

  it('never puts the box where only they could get to it', () => {
    // One board deep behind them, and the way in is along the water: they are sat across it.
    const seatOn = (behind: string) => {
      const { ground, water } = shore([...river.slice(0, 12), '........', behind, '########']);
      return fishingSeat({ x: 7, y: 12 }, ground, water, ({ x, y }) => (ground.open({ x, y }) ? x + (y - 12) : -1));
    };
    expect(seatOn('####.###')).toBeUndefined();
    // And here there is a way round.
    expect(seatOn('........')).toBeDefined();
  });

  it('has a paw that goes back into the box without looking, and brings a lure out of it', () => {
    const cast = Array.from({ length: CAST_EVERY_MS / 20 }, (_, at) => rummaging(at * 20, false));
    expect(cast[0]).toEqual({ back: 0, across: 0, lure: false });
    expect(cast.some(({ back, lure }) => back > 0 && !lure)).toBe(true);
    expect(cast.filter(({ lure }) => lure).length).toBeGreaterThan(5);
    // The line is in while it has a new one put on it, and goes out again in an arc.
    expect(castOut(0, false)).toEqual({ out: 1, high: 0 });
    expect(castOut(CASTS - 1, false).out).toBe(0);
    expect(castOut(CASTS + 150, false).high).toBeGreaterThan(5);
    // Less motion asked for: they sit there.
    expect(cast.map((_, at) => rummaging(at * 20, true)).every(({ back }) => back === 0)).toBe(true);
  });

  it('pats about for it, on whoever is stood there; and only then does it look round', () => {
    const last = PATS_AT_MS[PATS_AT_MS.length - 1];
    // Back from MEOWTH's feet is down the screen: on the boards, and then up on top of a head.
    expect(groping(PATS_AT_MS[0], true, false).back).toBeGreaterThan(0);
    expect(groping(last, true, false).back).toBeLessThan(0);
    expect(groping(last, false, false).back).toBeGreaterThan(0);
    expect(groping(TURNS_AT_MS, true, false)).toEqual({ back: 0, across: 0, lure: false });
    expect(last).toBeLessThan(TURNS_AT_MS);
    expect(Math.max(...THEY_TURN_AT_MS)).toBeLessThan(FLOAT_GOES_AT_MS);
  });

  it('is off with them faster and faster, each taking hold of the last as it goes', () => {
    const [hers, his] = HOLD_ON_AT_MS;
    expect(shadowLong(SHADOW_AT_MS)).toBe(0);
    expect(shadowLong(TOWED_AT_MS)).toBeGreaterThan(40);
    expect(towedBy(TOWED_AT_MS)).toBe(0);
    expect(skipping(TOWED_AT_MS - 1, 0)).toBe(0);
    expect(his).toBeGreaterThan(TOWED_AT_MS);
    expect(hers).toBeGreaterThan(his);
    const [first, second] = [towedBy(TOWED_AT_MS + 400), towedBy(TOWED_AT_MS + 800) - towedBy(TOWED_AT_MS + 400)];
    expect(second).toBeGreaterThan(first);
    // Seen going, and gone before anybody has to wait for it.
    expect(towedOffMs(16) - TOWED_AT_MS).toBeGreaterThan(700);
    expect(towedOffMs(24) - TOWED_AT_MS).toBeLessThan(1600);
    expect(THEY_ARE_OFF_MS).toBeLessThan(3600);
  });

  it('is on the raids the game lays for the tackle box, with the box behind them and a way to it, and lasts a reload', () => {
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
        for (const tile of [...fishingTiles(fishing), fishing.start]) {
          if (map.collision[tile.y][tile.x]) faults.push(`${where}: stood in a wall at ${tile.x},${tile.y}`);
          if (map.entities.some((entity) => entity.position.x === tile.x && entity.position.y === tile.y)) faults.push(`${where}: stood on somebody at ${tile.x},${tile.y}`);
        }
        for (let out = 1; out <= fishing.water; out += 1) {
          if (!isFishingWater(map, { x: fishing.cat.x + dx * out, y: fishing.cat.y + dy * out })) faults.push(`${where}: towed over land`);
        }
        if (thing.x !== fishing.start.x || thing.y !== fishing.start.y) faults.push(`${where}: the box is not behind them`);
        const sat = new Set(fishingTiles(fishing).map(({ x, y }) => `${x},${y}`));
        const shut = map.collision.map((row, y) => row.map((wall, x) => wall || sat.has(`${x},${y}`)));
        if (!compassWalkOver(shut, map.width, raid.landing.position, thing, compassCosts(map, undefined), playerLinks(map))) faults.push(`${where}: no way to the box but through them`);
        expect((decodeRaidSnapshot(encodeRaidSnapshot({ fishing })) as { fishing: typeof fishing }).fishing).toEqual(fishing);
      }
    }
    expect(faults).toEqual([]);
    expect(raids).toBeGreaterThan(8);
    expect(fished).toBe(raids);
    expect(missionRaid(4, straightLandings(4)[0], 1)?.plan.planetFishing).toBeUndefined();
  }, 60_000);
});
