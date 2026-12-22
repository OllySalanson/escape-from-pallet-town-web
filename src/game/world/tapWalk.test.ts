import { describe, expect, it } from 'vitest';
import { planGroundWalk, planTapWalk, walkEnd } from './tapWalk';

// A field five tiles square; `#` is a wall, `B` a thing, `@` the player.
const field = (rows: readonly string[]) => {
  const find = (mark: string) => {
    const y = rows.findIndex((row) => row.includes(mark));
    return { x: rows[y].indexOf(mark), y };
  };
  return {
    from: find('@'),
    target: find('B'),
    bounds: { width: rows[0].length, height: rows.length },
    isBlocked: (tile: { x: number; y: number }) => rows[tile.y]?.[tile.x] === '#' || rows[tile.y]?.[tile.x] === 'B',
  };
};

describe('a walk a tap asks for in a raid', () => {
  it('goes the shortest way to the tile beside the thing, and faces it', () => {
    const { from, target, bounds, isBlocked } = field(['@....', '.....', '.....', '...B.', '.....']);
    const walk = planTapWalk(from, target, bounds, isBlocked);
    expect(walk?.steps).toHaveLength(5);
    expect(walk?.target).toEqual(target);
    // Wherever the walk ends, the thing is the next tile the way it faces.
    let at = { ...from };
    for (const step of walk!.steps) at = { x: at.x + (step === 'right' ? 1 : step === 'left' ? -1 : 0), y: at.y + (step === 'down' ? 1 : step === 'up' ? -1 : 0) };
    const ahead = { x: at.x + (walk!.facing === 'right' ? 1 : walk!.facing === 'left' ? -1 : 0), y: at.y + (walk!.facing === 'down' ? 1 : walk!.facing === 'up' ? -1 : 0) };
    expect(ahead).toEqual(target);
  });

  it('is no steps from beside it, only the turn', () => {
    const { from, target, bounds, isBlocked } = field(['.....', '.@B..', '.....', '.....', '.....']);
    expect(planTapWalk(from, target, bounds, isBlocked)).toEqual({ steps: [], facing: 'right', target });
  });

  it('goes round a wall rather than through it', () => {
    const { from, target, bounds, isBlocked } = field(['@#...', '.#...', '.#.B.', '.#...', '.....']);
    const walk = planTapWalk(from, target, bounds, isBlocked);
    expect(walk?.steps.slice(0, 4)).toEqual(['down', 'down', 'down', 'down']);
  });

  it('is nothing when nothing beside the thing can be reached', () => {
    const { from, target, bounds, isBlocked } = field(['@.#..', '..#..', '###..', '...B.', '.....']);
    expect(planTapWalk(from, target, bounds, isBlocked)).toBeNull();
  });
});

// `G` is the ground tapped; `#` a wall, `~` water, `@` the player.
const ground = (rows: readonly string[]) => {
  const find = (mark: string) => {
    const y = rows.findIndex((row) => row.includes(mark));
    return { x: rows[y].indexOf(mark), y };
  };
  return {
    from: find('@'),
    target: find('G'),
    bounds: { width: rows[0].length, height: rows.length },
    isBlocked: (tile: { x: number; y: number }) => rows[tile.y]?.[tile.x] === '#' || rows[tile.y]?.[tile.x] === '~',
  };
};

describe('a walk a finger asks for onto the ground', () => {
  it('ends on the tile tapped, the shortest way, and turns nowhere', () => {
    const { from, target, bounds, isBlocked } = ground(['@....', '.....', '...G.', '.....']);
    const walk = planGroundWalk(from, target, bounds, isBlocked);
    expect(walk?.steps).toHaveLength(5);
    expect(walkEnd(from, walk!.steps)).toEqual(target);
    expect(walk?.facing).toBeNull();
  });

  it('goes the long way round a wall, never through it', () => {
    const { from, target, bounds, isBlocked } = ground(['@#G..', '.#...', '.#...', '.....']);
    const walk = planGroundWalk(from, target, bounds, isBlocked);
    expect(walk?.steps).toEqual(['down', 'down', 'down', 'right', 'right', 'up', 'up', 'up']);
    expect(walkEnd(from, walk!.steps)).toEqual(target);
  });

  it('is no steps on the tile already stood on', () => {
    const { from, bounds, isBlocked } = ground(['@....', '..G..']);
    expect(planGroundWalk(from, from, bounds, isBlocked)).toEqual({ steps: [], facing: null, target: from });
  });

  it('walks up beside a solid tile tapped - a wall, the water - and faces it', () => {
    const { from, bounds, isBlocked } = ground(['@...~~', '....~~', '..G.~~']);
    const water = { x: 4, y: 0 };
    const walk = planGroundWalk(from, water, bounds, isBlocked);
    expect(walk?.facing).toBe('right');
    expect(walkEnd(from, walk!.steps)).toEqual({ x: 3, y: 0 });
  });

  it('is nothing for ground nobody can get to, or off the map', () => {
    const { from, target, bounds, isBlocked } = ground(['@.#..', '..#..', '###..', '...G.']);
    expect(planGroundWalk(from, target, bounds, isBlocked)).toBeNull();
    expect(planGroundWalk(from, { x: -1, y: 0 }, bounds, isBlocked)).toBeNull();
    expect(planGroundWalk(from, { x: 0, y: 9 }, bounds, isBlocked)).toBeNull();
  });

  it('is nothing for the middle of a lake, with no shore to stand on beside it', () => {
    const { from, bounds, isBlocked } = ground(['@.~~~', '..~~~', 'G.~~~']);
    expect(planGroundWalk(from, { x: 3, y: 1 }, bounds, isBlocked)).toBeNull();
  });
});
