import { describe, expect, it } from 'vitest';
import { EMPTY_ARRANGEMENT, packContents } from '../items';
import { dropAsNewBlock, refusedDrop, seatWithin } from './thingsDrop';

const at = (x: number, y: number, rotated = false) => ({ x, y, rotated });

describe('a thing let go at the edge of a grid', () => {
  it('stands where it was let go, moved in just far enough to be all on the grid', () => {
    // The Old Rod is a square wide and two tall: let go on the foot row it stands one higher.
    expect(seatWithin({ width: 6, height: 3 }, 'old-rod', 5, 2, false)).toMatchObject({ x: 5, y: 1, width: 1, height: 2 });
    expect(seatWithin({ width: 6, height: 3 }, 'old-rod', 5, 2, true)).toMatchObject({ x: 4, y: 2, width: 2, height: 1 });
    expect(seatWithin({ width: 6, height: 3 }, 'poke-ball', 2, 1, false)).toMatchObject({ x: 2, y: 1 });
  });
});

describe('a thing from the chest let go on the pack', () => {
  const pack = packContents({ 'poke-ball': 2 }, { width: 6, height: 3 }, [], EMPTY_ARRANGEMENT);
  const ball = pack.placements[0];

  it('takes free squares of its own', () => {
    expect(dropAsNewBlock(pack, 'poke-ball', 1, at(4, 2))).toMatchObject({ x: 4, y: 2, width: 1, height: 1, valid: true });
  });

  it('is refused on a block already there, of its own kind or any other: a block a stack', () => {
    expect(dropAsNewBlock(pack, 'poke-ball', 1, at(ball.x, ball.y)).valid).toBe(false);
  });

  it('is refused where any square of a long thing would land on something', () => {
    // An Old Rod two tall, its foot on the first Poké Ball.
    expect(dropAsNewBlock(pack, 'old-rod', 1, at(ball.x, Math.max(0, ball.y - 1))).valid).toBe(false);
    expect(dropAsNewBlock(pack, 'old-rod', 1, at(5, 0))).toMatchObject({ x: 5, y: 0, height: 2, valid: true });
  });

  it('a thing the pack never takes is red wherever it goes', () => {
    expect(refusedDrop(pack.size, 'mooring-rope', at(5, 2)).valid).toBe(false);
  });
});
