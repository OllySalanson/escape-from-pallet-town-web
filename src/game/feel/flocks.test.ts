import { describe, expect, it } from 'vitest';
import { BIRD_ART, BIRD_HEIGHT, BIRD_WIDTH, FLIGHT_MS, PATCH_TILES, awayFrom, birdFlying, birdPecking, flockIn } from './flocks';

const open = (): boolean => true;
const patches = Array.from({ length: 400 }, (_patch, index) => [index % 20, Math.floor(index / 20)] as const);

describe('the small birds about the ground', () => {
  it('stand where the raid says and nowhere else: the same raid, the same birds', () => {
    const settled = patches.map(([x, y]) => flockIn(x, y, 77, open));
    expect(settled).toEqual(patches.map(([x, y]) => flockIn(x, y, 77, open)));
    expect(settled).not.toEqual(patches.map(([x, y]) => flockIn(x, y, 78, open)));
  });

  it('are in about half the patches, three to five together, inside their own patch', () => {
    const flocks = patches.map(([x, y]) => ({ x, y, flock: flockIn(x, y, 5, open) })).filter(({ flock }) => flock !== null);
    expect(flocks.length).toBeGreaterThan(140);
    expect(flocks.length).toBeLessThan(260);
    for (const { x, y, flock } of flocks) {
      expect(Math.floor(flock!.tile.x / PATCH_TILES)).toBe(x);
      expect(Math.floor(flock!.tile.y / PATCH_TILES)).toBe(y);
      expect(flock!.birds.length).toBeGreaterThanOrEqual(3);
      expect(flock!.birds.length).toBeLessThanOrEqual(5);
    }
  });

  it('are never put on ground that is not open', () => {
    expect(patches.every(([x, y]) => flockIn(x, y, 5, () => false) === null)).toBe(true);
    const even = patches.map(([x, y]) => flockIn(x, y, 5, (tile) => tile.x % 2 === 0)).filter((flock) => flock !== null);
    expect(even.length).toBeGreaterThan(0);
    expect(even.every((flock) => flock.tile.x % 2 === 0)).toBe(true);
  });

  it('peck now and then, and stand still where less motion is asked for', () => {
    const bird = flockIn(...patches.find(([x, y]) => flockIn(x, y, 5, open))!, 5, open)!.birds[0];
    const frames = Array.from({ length: 260 }, (_frame, index) => birdPecking(bird, index * 10, false).frame);
    expect(new Set(frames)).toEqual(new Set(['stand', 'peck']));
    expect(frames.filter((frame) => frame === 'peck').length).toBeLessThan(frames.length / 4);
    expect(Array.from({ length: 260 }, (_frame, index) => birdPecking(bird, index * 10, true).frame).every((frame) => frame === 'stand')).toBe(true);
  });

  it('go up and away from whoever ran at them, and are gone', () => {
    const away = awayFrom({ x: 10, y: 10 }, { x: 8, y: 10 });
    expect(away).toEqual({ x: 1, y: 0 });
    for (const beat of [0, 500, 999]) {
      const bird = { x: 0, y: 0, flipX: false, beat };
      const [early, late] = [birdFlying(bird, 300, away)!, birdFlying(bird, 1000, away)!];
      expect(late.x).toBeGreaterThan(early.x);
      expect(late.height).toBeGreaterThan(early.height);
      expect(late.flipX).toBe(true);
      expect(Number.isInteger(late.x) && Number.isInteger(late.y) && Number.isInteger(late.height)).toBe(true);
      expect(birdFlying(bird, FLIGHT_MS + 200, away)).toBeNull();
    }
  });

  it('are drawn whole, every frame on the same grid', () => {
    for (const rows of Object.values(BIRD_ART)) {
      expect(rows).toHaveLength(BIRD_HEIGHT);
      expect(rows.every((row) => row.length === BIRD_WIDTH)).toBe(true);
    }
  });
});
