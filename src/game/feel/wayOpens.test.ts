import { describe, expect, it } from 'vitest';
import { CUT_AT, LEAVES_GROUND_MS, NEXT_BAG_MS, SEEN_WITHIN, TREE_CUT_MS, bagAt, bagsGoneMs, treeAt } from './wayOpens';

describe('a road that was won opening', () => {
  it('stands whole until it goes, one bag and then the next', () => {
    expect(bagAt(-1, 0, 2)).toEqual({ x: 0, y: 0, turned: false });
    expect(bagAt(NEXT_BAG_MS - 1, 1, 2)).toEqual({ x: 0, y: 0, turned: false });
  });

  it('parts them, each to its own side, up before it comes down', () => {
    const at = LEAVES_GROUND_MS + NEXT_BAG_MS + 120;
    const [left, right] = [bagAt(at, 0, 2)!, bagAt(at, 1, 2)!];
    expect(left.x).toBeLessThan(0);
    expect(right.x).toBeGreaterThan(0);
    expect(left.y).toBeLessThan(-8);
    expect(right.y).toBeLessThan(-8);
  });

  it('leaves nothing, and is over before anybody could walk to where they stood', () => {
    for (const count of [1, 2, 3]) {
      expect(bagAt(bagsGoneMs(count) - 1, count - 1, count)).not.toBeNull();
      for (let index = 0; index < count; index += 1) {
        expect(bagAt(bagsGoneMs(count), index, count)).toBeNull();
      }
    }
    // A tile is 150ms walked, and the last tile before them is where they are met.
    expect(bagsGoneMs(2) - 150).toBeLessThanOrEqual(150 * SEEN_WITHIN);
  });

  it('is drawn on whole pixels', () => {
    for (let ms = 0; ms < bagsGoneMs(2); ms += 7) {
      const pose = bagAt(ms, 1, 2);
      expect(Number.isInteger(pose?.x ?? 0) && Number.isInteger(pose?.y ?? 0)).toBe(true);
    }
  });
});

describe('a small tree cut', () => {
  it('is struck through first, and only then does its top slide off and its leaves come down', () => {
    expect(treeAt(0)).toMatchObject({ stroke: 0, top: { x: 0, y: 0 } });
    expect(treeAt(0)!.leavesMs).toBeLessThan(0);
    const falling = treeAt(TREE_CUT_MS - 40)!;
    expect(falling.stroke).toBeNull();
    expect(falling.top.x).toBeGreaterThan(4);
    expect(falling.leavesMs).toBeGreaterThan(0);
    expect(treeAt(TREE_CUT_MS)).toBeNull();
  });

  it('is cut through its own picture', () => {
    expect(CUT_AT).toBeGreaterThan(0);
    expect(CUT_AT).toBeLessThan(16);
  });
});
