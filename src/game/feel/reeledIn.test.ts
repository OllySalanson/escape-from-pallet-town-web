import { describe, expect, it } from 'vitest';
import { DIVES_MS, kicks, LET_GO_MS, letGoAt, REELED_IN } from './reeledIn';
import { BANK_PX, comesDown, FARTHEST, OPEN_WATER_PX } from './theCast';

const HELD = { x: 100, y: 60 };
const WATER = { x: 148, y: 88 };

describe('something reeled in and let go', () => {
  it('is on, and is back in the water in under a second', () => {
    expect(REELED_IN).toBe(true);
    expect(LET_GO_MS).toBeLessThan(1_000);
  });

  it('kicks for as long as it is held, and is still while it flies to the hand', () => {
    expect([-200, -1, 0].map(kicks)).toEqual([0, 0, 0]);
    expect(new Set(Array.from({ length: 60 }, (_step, index) => kicks(index * 20)))).toEqual(new Set([0, 1]));
  });

  it('goes from the hand, up first, and into the water nose down, with its splash after it', () => {
    expect(letGoAt(0, HELD, WATER)).toEqual({ fish: { ...HELD, angle: 0 }, rings: [], drops: [] });
    const early = letGoAt(DIVES_MS * 0.25, HELD, WATER)!;
    expect(early.fish!.y).toBeLessThan(HELD.y);
    const late = letGoAt(DIVES_MS - 1, HELD, WATER)!;
    expect(Math.hypot(late.fish!.x - WATER.x, late.fish!.y - WATER.y)).toBeLessThan(3);
    expect(late.fish!.angle).toBeGreaterThan(80);
    const under = letGoAt(DIVES_MS + 60, HELD, WATER)!;
    expect(under.fish).toBeNull();
    expect(under.drops.length).toBeGreaterThan(4);
    expect(letGoAt(LET_GO_MS, HELD, WATER)).toBeNull();
  });

  it('goes over the way the water is', () => {
    expect(letGoAt(DIVES_MS - 1, HELD, { x: 60, y: 88 })!.fish!.angle).toBeLessThan(-80);
  });
});

describe('where a float comes down', () => {
  const water = (tiles: readonly string[]) => (at: { readonly x: number; readonly y: number }): boolean => tiles.includes(`${at.x},${at.y}`);

  it('is as far out as the water goes, and no further than it can be cast', () => {
    const lake = (): boolean => true;
    expect(comesDown({ x: 5, y: 5 }, 'right', lake)).toEqual({ far: FARTHEST, tile: { x: 5 + FARTHEST - 1, y: 5 }, room: { up: OPEN_WATER_PX, down: OPEN_WATER_PX, left: OPEN_WATER_PX, right: OPEN_WATER_PX } });
    expect(comesDown({ x: 5, y: 5 }, 'up', water(['5,5', '5,4'])).tile).toEqual({ x: 5, y: 4 });
  });

  it('is in front of them in a pool one tile wide, with a bank all round', () => {
    expect(comesDown({ x: 5, y: 5 }, 'down', water(['5,5']))).toEqual({ far: 1, tile: { x: 5, y: 5 }, room: { up: BANK_PX, down: BANK_PX, left: BANK_PX, right: BANK_PX } });
  });
});
