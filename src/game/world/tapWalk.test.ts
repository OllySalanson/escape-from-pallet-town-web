import { describe, expect, it } from 'vitest';
import { planTapWalk } from './tapWalk';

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
