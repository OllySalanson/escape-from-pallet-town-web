import { describe, expect, it } from 'vitest';
import { postersAreUp } from '../base/wantedPosters';
import type { GridPosition } from '../movement/gridMovement';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import { PLANET_STANDOFFS, isPlanetStandoff, planetStandoffFor } from './planetStandoff';
import { planetSightingFor } from './planetSightings';
import { BACK, HEAVE_MS, LET_GO_AT_MS, LOOK_AT_MS, TUG_CAT_GOES_AT_MS, flownOff, heave, comparing, offTheEdge, posterSeat, posterSide, tugSeat } from './planetTug';

const field = (rows: readonly string[]) => {
  const at = ({ x, y }: GridPosition): string => rows[y]?.[x] ?? '#';
  return { open: (tile: GridPosition) => at(tile) === '.' || at(tile) === '"', walked: (tile: GridPosition) => at(tile) !== '#', inGrass: (tile: GridPosition) => at(tile) === '"' };
};
const open = field(Array.from({ length: 11 }, () => '...........'));
const walkTo = (thing: GridPosition): GridPosition[] => [{ x: thing.x, y: thing.y + 3 }, { x: thing.x, y: thing.y + 2 }, { x: thing.x, y: thing.y + 1 }, thing];

describe('TEAM PLANET at both ends of the feed sack (mission 10, 22 Dec 2026)', () => {
  it('is the tenth mission, once the posters are up and everybody of theirs knows that face', () => {
    const errand = ladderErrand(10).id;
    expect(planetStandoffFor(errand)?.tug).toBe(true);
    expect(planetSightingFor(errand)).toBeDefined();
    const done = Array.from({ length: 9 }, (_each, at) => ({ id: ladderErrand(at + 1).id, status: 'completed' as const, found: 1, lossesHeard: 0 }));
    expect(postersAreUp({ errands: done })).toBe(true);
    // And on every mission before the posters, nobody of theirs has a word about whose face it is.
    const strangers = Array.from({ length: 7 }, (_each, at) => ladderErrand(at + 1).id);
    for (const standoff of PLANET_STANDOFFS.filter(({ errandId }) => strangers.includes(errandId))) {
      expect(standoff.says.join(' ')).not.toMatch(/kid|poster/i);
    }
  });

  it('stands them either side of it, looking at each other, with the way in between them left open', () => {
    const thing = { x: 5, y: 5 };
    expect(tugSeat(walkTo(thing), open)).toEqual({ lead: { x: 4, y: 5 }, alongside: { x: 6, y: 5 }, facing: 'right', alongsideFacing: 'left' });
    // Up and down it where there is a wall at the side, and nowhere at all in a lane they would shut.
    const wall = field(Array.from({ length: 11 }, () => '#####......'));
    expect(tugSeat(walkTo(thing), wall)).toMatchObject({ lead: { x: 5, y: 4 }, alongside: { x: 5, y: 6 }, facing: 'down' });
    const lane = field(Array.from({ length: 11 }, () => '#####.#####'));
    expect(tugSeat(walkTo(thing), lane)).toBeUndefined();
  });

  it('puts MEOWTH and its poster to one side, and never where somebody walks in', () => {
    const thing = { x: 5, y: 5 };
    const stands = [{ x: 4, y: 5 }, { x: 6, y: 5 }] as const;
    const seat = posterSeat(stands, thing, open.open, open.inGrass)!;
    expect(seat).toEqual({ x: 3, y: 6 });
    expect(posterSeat(stands, thing, () => false, open.inGrass)).toBeUndefined();
    // Held up on the far side of it from them, unless there is a wall there and not on the other.
    expect(posterSide(seat, thing, open.open)).toBe(-1);
    expect(posterSide({ x: 7, y: 6 }, thing, open.open)).toBe(1);
    expect(posterSide(seat, thing, (tile) => tile.x !== 2)).toBe(1);
    expect(posterSide(seat, thing, () => false)).toBe(-1);
  });

  it('pulls one way and then the other, by whole pixels, and back to where it was', () => {
    const goes = Array.from({ length: 8 }, (_each, at) => heave(at * HEAVE_MS + HEAVE_MS / 2));
    expect(goes.map(({ whose }) => whose)).toEqual([0, 0, 1, 1, 0, 0, 1, 1]);
    expect(goes.slice(0, 4).reduce((sum, { by }) => sum + by, 0)).toBe(0);
    for (let ms = 0; ms < HEAVE_MS * 4; ms += 7) {
      expect(Number.isInteger(heave(ms).by)).toBe(true);
      expect(Math.abs(heave(ms).by)).toBeLessThanOrEqual(5);
    }
  });

  it('has MEOWTH look from the poster to the player and back, and only jump once it is sure', () => {
    const looks: string[] = [];
    for (let ms = 0; ms < 3000; ms += 10) {
      const { at, jumped } = comparing(ms);
      if (looks.at(-1) !== at) looks.push(at);
      expect(Number.isInteger(jumped) && jumped >= 0 && jumped <= 6).toBe(true);
      if (jumped > 0) expect([at, looks.length]).toEqual(['player', 4]);
    }
    expect(looks).toEqual(['poster', 'player', 'poster', 'player']);
  });

  it('flings them apart, off any screen, and slower than MEOWTH takes to walk off', () => {
    expect(LOOK_AT_MS).toBeLessThan(LET_GO_AT_MS);
    expect(flownOff(-1)).toEqual({ along: 0, up: 0, turn: 0 });
    // A laptop's half screen, and then some.
    expect(flownOff(1100).along).toBeGreaterThan(240);
    expect(LET_GO_AT_MS + 1100).toBeLessThan(TUG_CAT_GOES_AT_MS);
    expect(BACK.left).toBe('right');
    const view = { left: 0, right: 100, top: 0, bottom: 100 };
    expect([offTheEdge(50, 50, view), offTheEdge(5, 50, view), offTheEdge(50, 95, view)]).toEqual([false, true, true]);
  });

  it('has room for them on three raids out for the sack in four, with a way in to it, and they are met running with it on the rest', () => {
    const faults: string[] = [];
    let raids = 0;
    let pulled = 0;
    let across = 0;
    for (const landing of straightLandings(10)) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const raid = missionRaid(10, landing, seed);
        const pair = raid?.plan.trainers.find(isPlanetStandoff);
        raids += raid ? 1 : 0;
        if (!raid || !pair?.alongside) {
          continue;
        }
        pulled += 1;
        across += pair.facing === 'right' ? 1 : 0;
        const { map, thing } = raid;
        const where = `${landing} ${seed}`;
        if (pair.sightRange !== 0 || pair.alongside.facing !== BACK[pair.facing]) faults.push(`${where}: looking for somebody`);
        const [a, b] = [pair.position, pair.alongside.position];
        if ((a.x + b.x) / 2 !== thing.x || (a.y + b.y) / 2 !== thing.y) faults.push(`${where}: not either side of it`);
        const ways = pair.facing === 'right' ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
        if (!ways.some(([dx, dy]) => !map.collision[thing.y + dy][thing.x + dx])) faults.push(`${where}: no way in to it`);
      }
    }
    expect(faults).toEqual([]);
    expect(pulled / raids).toBeGreaterThan(0.75);
    expect(across / pulled).toBeGreaterThan(0.5);
  }, 60_000);
});
