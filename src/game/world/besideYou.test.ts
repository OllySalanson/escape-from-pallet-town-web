import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { walkToWhatIsBeside } from './besideYou';
import { walkEnd } from './tapWalk';

/** `P` stood on, `#` solid, letters are things, and a thing is solid when it is a capital. */
function from(...rows: string[]) {
  const find = (wanted: (mark: string) => boolean): { mark: string; at: GridPosition }[] =>
    rows.flatMap((row, y) => [...row].flatMap((mark, x) => (wanted(mark) ? [{ mark, at: { x, y } }] : [])));
  const [{ at }] = find((mark) => mark === 'P');
  const things = find((mark) => /[a-zA-OQ-Z]/.test(mark));
  const walk = walkToWhatIsBeside(
    at,
    things.map((thing) => thing.at),
    { width: rows[0].length, height: rows.length },
    ({ x, y }) => /[#A-Z]/.test(rows[y][x]) && rows[y][x] !== 'P',
  );
  return walk && { takes: things.find((thing) => thing.at === walk.target)!.mark, steps: walk.steps.length, facing: walk.facing, stands: walkEnd(at, walk.steps) };
}

describe('what OK takes with nothing in front of you', () => {
  it('is the box the MEOWTH sat on: two along and one up', () => {
    // Where the fight leaves a player who walked up to it from the east.
    expect(from('.....', '.B...', '...P.', '.....')).toMatchObject({ takes: 'B', steps: 2, facing: 'left' });
  });

  it('is at your corner, a step off, or beside you and not faced', () => {
    expect(from('B..', '.P.', '...')).toMatchObject({ takes: 'B', steps: 1 });
    expect(from('....', 'B.P.', '....')).toMatchObject({ takes: 'B', steps: 1, facing: 'left' });
    expect(from('...', 'BP.', '...')).toEqual({ takes: 'B', steps: 0, facing: 'left', stands: { x: 1, y: 1 } });
  });

  it('is the nearest of two', () => {
    expect(from('.....', 'A.P..', '...B.', '.....')?.steps).toBe(1);
    expect(from('.....', 'A.PB.', '.....')).toMatchObject({ takes: 'B', steps: 0 });
  });

  it('is never a walk: nothing further off than it looks, or shut away', () => {
    expect(from('.......', 'B..P...', '.......')).toBeUndefined();
    expect(from('B....', '.....', '..P..')).toBeUndefined();
    // Over a wall with the way round it a long one.
    expect(from('.B...', '####.', '.P...', '.....')).toBeUndefined();
    expect(from('B#...', '#P...', '.....')).toBeUndefined();
  });

  it('goes round what stands at one side', () => {
    expect(from('B#..', '.P..', '....')).toMatchObject({ takes: 'B', steps: 1, facing: 'up', stands: { x: 0, y: 1 } });
  });

  it('is not what is under your own feet, nor anything on a map with nothing on it', () => {
    expect(walkToWhatIsBeside({ x: 1, y: 1 }, [{ x: 1, y: 1 }], { width: 3, height: 3 }, () => false)).toBeUndefined();
    expect(from('...', '.P.', '...')).toBeUndefined();
  });
});
