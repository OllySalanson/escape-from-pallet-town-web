import { describe, expect, it } from 'vitest';
import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { ARENA_DOOR_STEP, ARENA_KEEPER_TILE, ARENA_MAT, ARENA_STATIONS, ARENA_TELESCOPES, arenaCollision, isArenaDoor } from './arenaHall';
import { RIVAL_TILE } from './arenaBouts';
import { getBaseMap } from './baseMap';
import { BASE_DOORS } from './doors';
import { SLIDE_REACH, slideRound } from './arenaWalk';
import { GATEWAY } from './railGate';

const SOLID = arenaCollision();
const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;
const isPerson = (tile: GridPosition): boolean => same(tile, ARENA_KEEPER_TILE) || same(tile, RIVAL_TILE);
const isBlocked = (tile: GridPosition): boolean => (SOLID[tile.y]?.[tile.x] ?? true) || isPerson(tile);
const step = (from: GridPosition, direction: Direction): GridPosition => ({
  x: from.x + DIRECTION_DELTAS[direction].x,
  y: from.y + DIRECTION_DELTAS[direction].y,
});

/** The hall with its great doors shut, as a player coming in from the harbour finds it. */
const isBlockedShut = (tile: GridPosition): boolean => isBlocked(tile) || isArenaDoor(tile);

/** Where one held key takes a player, and every tile on the way, as the scene's walk does it. */
function hold(
  from: GridPosition,
  direction: Direction,
  blocked: (tile: GridPosition) => boolean = isBlocked,
): { readonly path: readonly GridPosition[]; readonly loops: boolean } {
  const path = [from];
  const seen = new Set([`${from.x},${from.y}`]);
  for (;;) {
    const here = path[path.length - 1];
    const ahead = step(here, direction);
    const side = blocked(ahead) ? slideRound(here, direction, blocked, isPerson) : null;
    const next = blocked(ahead) ? (side ? step(here, side) : null) : ahead;
    if (!next) {
      return { path, loops: false };
    }
    const key = `${next.x},${next.y}`;
    if (seen.has(key)) {
      return { path, loops: true };
    }
    seen.add(key);
    path.push(next);
  }
}

/** Where a run of held keys ends, each from where the last stopped. */
const holds = (from: GridPosition, ...keys: readonly Direction[]): GridPosition =>
  keys.reduce((at, direction) => {
    const { path } = hold(at, direction);
    return path[path.length - 1];
  }, from);

/** The same, with the great doors shut. */
const holdsShut = (from: GridPosition, ...keys: readonly Direction[]): GridPosition =>
  keys.reduce((at, direction) => {
    const { path } = hold(at, direction, isBlockedShut);
    return path[path.length - 1];
  }, from);

const passes = (from: GridPosition, direction: Direction, tile: GridPosition): boolean =>
  hold(from, direction).path.some((each) => same(each, tile));

const stationNamed = (id: string) => ARENA_STATIONS.find((station) => station.id === id)!;
const fronts = (id: string): readonly GridPosition[] => stationNamed(id).tiles.map((tile) => ({ x: tile.x, y: tile.y + 1 }));
/** Everywhere a station is opened from: in front of it, or of the torch or wall that answers for it. */
const facedFrom = (id: string): readonly GridPosition[] =>
  [...stationNamed(id).tiles, ...stationNamed(id).past].map((tile) => ({ x: tile.x, y: tile.y + 1 }));
const [west, east] = ARENA_TELESCOPES;
const RAIL = { x: ARENA_MAT.x, y: west.stance.y };
/** Stood in the open gate at the head of the runner, the pit under the next step. */
const IN_THE_GATE = { x: ARENA_MAT.x, y: GATEWAY.y };

describe("walking THE RAID ARENA's great hall on a held key", () => {
  it('goes up the tunnel from the mat on one key, and stops at the great doors to push them', () => {
    expect(holdsShut(ARENA_MAT, 'up')).toEqual(ARENA_DOOR_STEP);
    // Pressing on into them is pressing at them, never a walk round them.
    expect(slideRound(ARENA_DOOR_STEP, 'up', isBlockedShut, isPerson)).toBeNull();
  });

  it('goes from the doors to the bench, and to the rack, on one key each, and stops facing what it opens', () => {
    for (const [direction, id] of [
      ['left', 'bench'],
      ['right', 'rack'],
    ] as const) {
      const end = holdsShut(ARENA_DOOR_STEP, direction);
      const faced = step(end, direction);
      const station = stationNamed(id);
      expect([...station.tiles, ...station.past], id).toContainEqual(faced);
      expect(slideRound(end, direction, isBlockedShut, isPerson), id).toBeNull();
    }
  });

  it('goes along the front of the stations past the rack to the locker on one key, and stops in front of it', () => {
    const { path } = hold({ x: ARENA_DOOR_STEP.x, y: ARENA_DOOR_STEP.y + 1 }, 'right', isBlockedShut);
    expect(facedFrom('locker')).toContainEqual(path[path.length - 1]);
    for (const front of fronts('rack')) {
      expect(path).toContainEqual(front);
    }
    const { path: west } = hold({ x: ARENA_DOOR_STEP.x, y: ARENA_DOOR_STEP.y + 1 }, 'left', isBlockedShut);
    expect(facedFrom('bench')).toContainEqual(west[west.length - 1]);
  });

  it('goes up the runner through the open doors and into the gate on one key, and stays in it', () => {
    expect(holds(ARENA_MAT, 'up')).toEqual(IN_THE_GATE);
    expect(slideRound(IN_THE_GATE, 'up', isBlocked, isPerson)).toBeNull();
  });

  it('goes along the rail over the plate of each telescope on one key from the head of the runner', () => {
    expect(passes(RAIL, 'right', east.stance)).toBe(true);
    expect(passes(RAIL, 'left', west.stance)).toBe(true);
  });

  it('turns a press up near a telescope into walking up to it, facing it, and nearer the gate into walking into that', () => {
    for (const telescope of ARENA_TELESCOPES) {
      const way = telescope.side === 'east' ? -1 : 1;
      for (let away = 1; away < SLIDE_REACH; away += 1) {
        const from = { x: telescope.stance.x + way * away, y: telescope.stance.y };
        // The gate stands four along from either of them, so the nearer of the two has it.
        const gate = { x: telescope.side === 'east' ? GATEWAY.x + GATEWAY.width - 1 : GATEWAY.x, y: GATEWAY.y };
        expect(holds(from, 'up'), `${telescope.side} ${away}`).toEqual(away < Math.abs(gate.x - from.x) ? telescope.stance : gate);
      }
    }
  });

  it('never goes round what is pressed into on purpose', () => {
    for (const station of ARENA_STATIONS) {
      for (const tile of [...station.tiles, ...station.past]) {
        expect(slideRound({ x: tile.x, y: tile.y + 1 }, 'up', isBlocked, isPerson), `${tile.x},${tile.y}`).toBeNull();
      }
    }
    for (const telescope of ARENA_TELESCOPES) {
      expect(slideRound(telescope.stance, 'up', isBlocked, isPerson)).toBeNull();
    }
    const below = { x: ARENA_KEEPER_TILE.x, y: ARENA_KEEPER_TILE.y + 1 };
    expect(slideRound(below, 'up', isBlocked, isPerson)).toBeNull();
    const underTheRival = { x: RIVAL_TILE.x, y: RIVAL_TILE.y + 1 };
    expect(slideRound(underTheRival, 'up', isBlocked, isPerson)).toBeNull();
  });

  it('takes the whole way round on four held keys, one for each side of the hall', () => {
    const start = holds(ARENA_MAT, 'up');
    const eastEnd = holds(start, 'right');
    const northEnd = holds(eastEnd, 'up');
    const westEnd = holds(northEnd, 'left');
    const southEnd = holds(westEnd, 'down');
    const home = holds(southEnd, 'right');
    expect(eastEnd.x).toBeGreaterThan(60);
    expect(northEnd.y).toBeLessThan(10);
    expect(westEnd.x).toBeLessThan(10);
    expect(southEnd.y).toBeGreaterThan(50);
    expect(home).toEqual(eastEnd);
  });

  it('goes round the rail itself on one key, hugging the fence from the end of its straight to the far side', () => {
    const start = { x: east.tile.x + 1, y: east.tile.y };
    const { path } = hold(start, 'up');
    const hugging = path.filter((tile) => SOLID[tile.y][tile.x - 1] === true).length;
    expect(path[path.length - 1].y).toBeLessThan(10);
    expect(hugging).toBeGreaterThanOrEqual(25);
  });

  it('comes back from everything on two held keys', () => {
    const benchEnd = holdsShut({ x: ARENA_DOOR_STEP.x, y: ARENA_DOOR_STEP.y + 1 }, 'left');
    expect(passes(benchEnd, 'right', { x: ARENA_MAT.x, y: benchEnd.y })).toBe(true);
    for (const telescope of ARENA_TELESCOPES) {
      const back = telescope.side === 'east' ? 'left' : 'right';
      expect(passes(telescope.stance, back, RAIL), telescope.side).toBe(true);
    }
    // Pressing down anywhere along the stations' row near the runner goes down the tunnel to the mat.
    for (const x of [ARENA_MAT.x - 4, ARENA_MAT.x - 3, ARENA_MAT.x - 2, ARENA_MAT.x + 2, ARENA_MAT.x + 3, ARENA_MAT.x + 4]) {
      expect(passes({ x, y: benchEnd.y }, 'down', { x: ARENA_MAT.x + Math.sign(x - ARENA_MAT.x), y: ARENA_MAT.y }), `${x}`).toBe(true);
    }
  });

  it('never walks a held key in circles or against nothing, from any tile, any way', () => {
    const faults: string[] = [];
    SOLID.forEach((row, y) =>
      row.forEach((blocked, x) => {
        if (blocked) {
          return;
        }
        for (const direction of ['up', 'down', 'left', 'right'] as const) {
          const walked = hold({ x, y }, direction);
          if (walked.loops) {
            faults.push(`${x},${y} ${direction}`);
          }
        }
      }),
    );
    expect(faults).toEqual([]);
  });

  it('leaves every tile a way on: nothing wedges, and everything gets back to the mat', () => {
    const faults: string[] = [];
    SOLID.forEach((row, y) =>
      row.forEach((blocked, x) => {
        if (blocked) {
          return;
        }
        const ways = (['up', 'down', 'left', 'right'] as const).filter((direction) => !isBlocked(step({ x, y }, direction)));
        if (ways.length === 0 && !same({ x, y }, ARENA_KEEPER_TILE) && !same({ x, y }, RIVAL_TILE)) {
          faults.push(`${x},${y}`);
        }
      }),
    );
    expect(faults).toEqual([]);
  });
});

describe('the first walk up FOSSIL AVENUE', () => {
  const { collision } = getBaseMap([]);
  const shut = (tile: GridPosition): boolean => collision[tile.y]?.[tile.x] ?? true;
  const door = BASE_DOORS.find((each) => each.id === 'raid-arena')!;

  it('holds one key up the runner from the keepers\' path to the Arena\'s tunnel, and nothing on the way stops it', () => {
    // The colosseum stood at the west end once, and a key held west along the
    // keepers' path ran into the foot of its banner (the yard's one stair). It
    // stands at the top of the avenue now, on the line of the square's
    // fountain, so the walk to it is one key straight up.
    for (const row of [36, 37]) {
      let at: GridPosition = { x: door.returnTo.x, y: row };
      while (at.y > door.returnTo.y) {
        const ahead = step(at, 'up');
        expect(shut(ahead), `stopped at ${at.x},${at.y}`).toBe(false);
        at = ahead;
      }
      expect(at).toEqual(door.returnTo);
      expect(shut(step(at, 'up'))).toBe(false);
    }
  });
});
