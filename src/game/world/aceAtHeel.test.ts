import { describe, expect, it } from 'vitest';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { HeelTrail } from './aceAtHeel';

const at = (x: number, y: number, facing: Direction = 'right', next: GridPosition | null = null, stepMs = 0) => ({
  position: { x, y },
  next,
  stepMs,
  stepDuration: 100,
  facing,
});
const anywhere = (): boolean => true;

describe("BLUE's starter at his heels", () => {
  it('stands behind him, and beside him with a wall at his back', () => {
    expect(new HeelTrail(at(5, 5), anywhere).follow(at(5, 5), anywhere)).toEqual({ at: { x: 4, y: 5 }, facing: 'right', pose: 0 });
    const walled = (tile: GridPosition): boolean => tile.x !== 4;
    const beside = new HeelTrail(at(5, 5), walled).follow(at(5, 5), walled).at;
    expect(beside).toEqual({ x: 5, y: 6 });
  });

  it('is never under the "!" over his head while there is anywhere else to stand', () => {
    expect(new HeelTrail(at(5, 5, 'down'), anywhere).follow(at(5, 5, 'down'), anywhere).at).toEqual({ x: 4, y: 5 });
    const lane = (tile: GridPosition): boolean => tile.x === 5;
    expect(new HeelTrail(at(5, 5, 'down'), lane).follow(at(5, 5, 'down'), lane).at).toEqual({ x: 5, y: 4 });
  });

  it('takes each tile as he leaves it, round a corner too, and never the one he is on', () => {
    const trail = new HeelTrail(at(5, 5), anywhere);
    expect(trail.follow(at(5, 5, 'right', { x: 6, y: 5 }, 50), anywhere)).toEqual({ at: { x: 4.5, y: 5 }, facing: 'right', pose: 0 });
    expect(trail.follow(at(6, 5, 'down', { x: 6, y: 6 }, 0), anywhere).at).toEqual({ x: 5, y: 5 });
    expect(trail.follow(at(6, 6, 'down', { x: 6, y: 7 }, 25), anywhere)).toEqual({ at: { x: 6, y: 5.25 }, facing: 'down', pose: 1 });
    expect(trail.follow(at(6, 7, 'down'), anywhere).at).toEqual({ x: 6, y: 6 });
  });

  it('is with him wherever he is stood next, not trailing across the map', () => {
    const trail = new HeelTrail(at(5, 5), anywhere);
    expect(trail.follow(at(40, 9, 'up'), anywhere).at).toEqual({ x: 40, y: 10 });
  });
});
