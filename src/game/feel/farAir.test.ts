import { describe, expect, it } from 'vitest';
import type { FAR_PLACES } from '../world/farPlaces';
import { drawAir, lightning, type AirView } from './farAir';

const VIEW: AirView = { x: 600, y: 400, width: 412, height: 240 };

interface Run {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const drawn = (place: (typeof FAR_PLACES)[number], ms: number, view = VIEW, amount = 1): readonly Run[] => {
  const runs: Run[] = [];
  drawAir(place, ms, view, amount, 0, (x, y, width, height) => runs.push({ x, y, width, height }));
  return runs;
};

describe('the air of a far place', () => {
  it('is on whole pixels, and is all over the view', () => {
    for (const place of ['frostreef', 'ember-isle', 'lost-garden', 'moor-chapel'] as const) {
      const runs = drawn(place, 4_321).slice(1);
      expect(runs.every(({ x, y, width, height }) => [x, y, width, height].every(Number.isInteger) && width > 0 && height > 0)).toBe(true);
      const quarters = new Set(runs.map(({ x, y }) => `${x < VIEW.x + VIEW.width / 2} ${y < VIEW.y + VIEW.height / 2}`));
      expect(quarters.size, place).toBe(4);
    }
  });

  it('is on the screen, and not mostly past the edge of it', () => {
    const flakes = drawn('frostreef', 4_321).slice(1).filter(({ x, y }) => x >= VIEW.x && x < VIEW.x + VIEW.width && y >= VIEW.y && y < VIEW.y + VIEW.height);
    expect(flakes.length).toBeGreaterThan(100);
  });

  it('hangs in the world as the player walks through it', () => {
    const before = drawn('frostreef', 2_000);
    const after = drawn('frostreef', 2_000, { ...VIEW, x: VIEW.x + 16 });
    const kept = after.filter(({ x, y }) => before.some((each) => each.x === x && each.y === y));
    expect(kept.length / before.length).toBeGreaterThan(0.85);
  });

  it('comes on a fleck at a time, none of them jumping as more arrive', () => {
    const some = drawn('ember-isle', 3_000, VIEW, 0.4).slice(1);
    const all = drawn('ember-isle', 3_000).slice(1);
    expect(some.length).toBeGreaterThan(0);
    expect(some.length).toBeLessThan(all.length);
    expect(some.every(({ x, y }) => all.some((each) => each.x === x && each.y === y))).toBe(true);
    expect(drawn('ember-isle', 3_000, VIEW, 0)).toEqual([]);
  });

  it('never flashes twice close together over Stormcrown', () => {
    const flashes: number[] = [];
    let was = 0;
    for (let ms = 0; ms < 120_000; ms += 10) {
      const { alpha } = lightning(ms);
      if (alpha > 0 && was === 0) flashes.push(ms);
      was = alpha;
      expect(alpha).toBeLessThan(0.4);
    }
    expect(flashes.length).toBeGreaterThan(5);
    expect(Math.min(...flashes.slice(1).map((ms, index) => ms - flashes[index]))).toBeGreaterThan(5_000);
  });
});
