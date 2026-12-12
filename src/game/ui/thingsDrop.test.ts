import { describe, expect, it } from 'vitest';
import { EMPTY_ARRANGEMENT, packContents } from '../items';
import { stashLayout } from './thingsView';
import { dropAsNewBlock, dropIntoChest, refusedDrop, seatWithin } from './thingsDrop';

const at = (x: number, y: number, rotated = false) => ({ x, y, rotated });

describe('a thing let go at the edge of a grid', () => {
  it('stands where it was let go, moved in just far enough to be all on the grid', () => {
    // The Old Rod is a square wide and two tall: let go on the foot row it stands one higher.
    expect(seatWithin({ width: 6, height: 3 }, 'old-rod', 5, 2, false)).toMatchObject({ x: 5, y: 1, width: 1, height: 2 });
    expect(seatWithin({ width: 6, height: 3 }, 'old-rod', 5, 2, true)).toMatchObject({ x: 4, y: 2, width: 2, height: 1 });
    expect(seatWithin({ width: 6, height: 3 }, 'poke-ball', 2, 1, false)).toMatchObject({ x: 2, y: 1 });
  });
});

/**
 * The captain, 12 Dec 2026: "say, I drag a Pokeball from one place for my raid
 * pack back into my chest, and there's already a Pokeball in my chest that will
 * just stack on there, wouldn't it?" The chest keeps one pile a kind.
 */
describe('a thing from the pack let go on the chest', () => {
  // Three Poké Balls in the chest, laid at the top-left; the fourth is on its way home.
  const chest = stashLayout({ 'poke-ball': 4, potion: 2 }, EMPTY_ARRANGEMENT, 4);
  const pile = chest.cargo.find((piece) => piece.cargoId === 'poke-ball')!;
  const potion = chest.cargo.find((piece) => piece.cargoId === 'potion')!;

  it('joins its own pile where it stands, and shows the pile its new count', () => {
    const drop = dropIntoChest(chest, 'poke-ball', true, 4, at(pile.x, pile.y));
    expect(drop).toMatchObject({ x: pile.x, y: pile.y, width: 1, height: 1, valid: true });
    expect(drop.leaving).toBeUndefined();
    expect(drop.body).toContain('×</span>4');
  });

  it('let go on a free square, brings the pile to that square with it, and marks the pile leaving', () => {
    const drop = dropIntoChest(chest, 'poke-ball', true, 4, at(5, 2));
    expect(drop).toMatchObject({ x: 5, y: 2, valid: true, leaving: { kind: 'cargo', cargoId: 'poke-ball' } });
    expect(drop.body).toContain('×</span>4');
  });

  it('is refused on another kind of thing, as a block moved inside a container is', () => {
    expect(dropIntoChest(chest, 'poke-ball', true, 4, at(potion.x, potion.y)).valid).toBe(false);
  });

  it('a kind the chest has none of stands where it is let go, with nothing leaving', () => {
    const fresh = stashLayout({ potion: 2, 'great-ball': 1 }, EMPTY_ARRANGEMENT, 4);
    const drop = dropIntoChest(fresh, 'great-ball', false, 1, at(6, 3));
    expect(drop).toMatchObject({ x: 6, y: 3, valid: true });
    expect(drop.leaving).toBeUndefined();
    expect(drop.body).not.toContain('×');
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
