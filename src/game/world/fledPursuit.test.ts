import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { PURSUIT_GIVE_UP_MS, PURSUIT_LEASH, PURSUIT_TILE_MS } from './fledPursuit';
import { advanceIdleFigures, pursuingFigure, type IdleFigure } from './npcIdle';

const HOME = { x: 10, y: 10 };
const steps = (a: GridPosition, b: GridPosition): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** Plays the figure for `ms` of 100ms frames with the player wherever `player` says, on open ground but for `walls`. */
function play(
  figure: IdleFigure,
  ms: number,
  player: (elapsedMs: number) => GridPosition,
  walls: readonly GridPosition[] = [],
  from = 0,
): { figure: IdleFigure; trail: GridPosition[] } {
  const trail: GridPosition[] = [];
  let now = figure;
  for (let elapsed = from; elapsed < from + ms; elapsed += 100) {
    const at = player(elapsed);
    const free = (tile: GridPosition): boolean => !walls.some((wall) => steps(wall, tile) === 0) && steps(tile, at) !== 0;
    [now] = advanceIdleFigures([now], { deltaMs: 100, frozen: false, isTileFree: free, random: () => 0.5, player: at });
    trail.push(now.position);
  }
  return { figure: now, trail };
}

describe('a standing Pokemon run from', () => {
  it('stays where it was fought while the player stands beside it', () => {
    const beside = { x: 11, y: 10 };
    const { figure, trail } = play(pursuingFigure('onix', HOME, HOME, 'left'), 2000, () => beside);
    expect(trail.every((tile) => steps(tile, HOME) === 0)).toBe(true);
    expect(figure.facing).toBe('right');
  });

  it('follows slowly, never past its lead, gives up and walks home', () => {
    // The player walks east at their own pace and stops four tiles off, inside its lead.
    const player = (elapsed: number): GridPosition => ({ x: 11 + Math.min(4, Math.floor(elapsed / STEP_DURATION_MS)), y: 10 });
    const chase = play(pursuingFigure('onix', HOME, HOME, 'right'), 3000, player);
    const furthest = Math.max(...chase.trail.map((tile) => steps(tile, HOME)));
    // It moved after them, at a quarter of their pace or slower.
    expect(furthest).toBeGreaterThan(0);
    expect(furthest).toBeLessThanOrEqual(Math.ceil(3000 / PURSUIT_TILE_MS));
    expect(chase.figure.pursuit?.phase).toBe('chase');

    const rest = play(chase.figure, PURSUIT_GIVE_UP_MS + PURSUIT_LEASH * PURSUIT_TILE_MS * 2, player, [], 3000);
    expect(Math.max(...rest.trail.map((tile) => steps(tile, HOME)))).toBeLessThanOrEqual(PURSUIT_LEASH);
    expect(rest.figure.position).toEqual(HOME);
    expect(rest.figure.pursuit).toBeUndefined();
  });

  it('turns for home as soon as the player has walked out of its reach', () => {
    const player = (elapsed: number): GridPosition => ({ x: 11 + Math.floor(elapsed / STEP_DURATION_MS), y: 10 });
    const { figure, trail } = play(pursuingFigure('onix', HOME, HOME, 'right'), 4000, player);
    expect(Math.max(...trail.map((tile) => steps(tile, HOME)))).toBeGreaterThan(0);
    expect(figure.position).toEqual(HOME);
    expect(figure.pursuit).toBeUndefined();
  });

  it('gives up at once on a player out of its reach, and never leaves home', () => {
    const far = { x: 30, y: 30 };
    const { figure, trail } = play(pursuingFigure('onix', HOME, HOME, 'down'), 2000, () => far);
    expect(trail.every((tile) => steps(tile, HOME) === 0)).toBe(true);
    expect(figure.pursuit).toBeUndefined();
  });

  it('goes home from where it was fought, waiting while somebody stands on the way', () => {
    const fought = { x: 12, y: 10 };
    // Walls above and below the row, so the only way home is through 11,10.
    const walls = [9, 10, 11, 12, 13].flatMap((x) => [{ x, y: 9 }, { x, y: 11 }]);
    const blocking = { x: 11, y: 10 };
    const blocked = play(pursuingFigure('onix', HOME, fought, 'left'), PURSUIT_GIVE_UP_MS + 2000, () => blocking, walls);
    expect(blocked.trail.every((tile) => steps(tile, blocking) !== 0)).toBe(true);
    expect(blocked.figure.position).toEqual(fought);
    const home = play(blocked.figure, 4000, () => ({ x: 20, y: 20 }), walls);
    expect(home.figure.position).toEqual(HOME);
    expect(home.figure.pursuit).toBeUndefined();
  });
});
