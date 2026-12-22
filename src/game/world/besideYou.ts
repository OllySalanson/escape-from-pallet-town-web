import type { GridBounds, GridPosition } from '../movement/gridMovement';
import { planTapWalk, type TapWalk } from './tapWalk';

/**
 * OK takes what is plainly beside you.
 *
 * It answered only the one tile faced, so a thing at the player's corner, or a
 * step off, was seen and could not be had: the MEOWTH was beaten, "The BOLTHOLE
 * KEY's right there", and OK did nothing for twelve seconds, for both players
 * who had never played (22 Dec 2026). With nothing in front to answer, the
 * press is for the nearest thing within a step or two, and it is walked to,
 * faced and taken as a finger on it would (`WorldScene.followTappedWalk`).
 *
 * Things alone and never people: somebody spoken to by accident is a box to
 * read, and a trainer is a fight.
 */

/** How far off a thing may lie, along and down: a guard comes from the far side of what it guards, and leaves the player two across from it. */
export const BESIDE_TILES = 2;
/** The most steps OK takes for them. */
export const BESIDE_STEPS = 2;

/**
 * The walk to the nearest of `things`, or undefined when none is beside `at`:
 * the fewest steps, then the nearest as the eye has it. A wall between is
 * walked round only if that is a step or two as well.
 */
export function walkToWhatIsBeside(
  at: GridPosition,
  things: readonly GridPosition[],
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
): TapWalk | undefined {
  const off = (tile: GridPosition): readonly [number, number] => [Math.abs(tile.x - at.x), Math.abs(tile.y - at.y)];
  // Nothing further than this is ever stood on, so no search is let out over the map.
  const tooFar = (tile: GridPosition): boolean => Math.max(...off(tile)) > BESIDE_STEPS;
  let best: { readonly walk: TapWalk; readonly away: number } | undefined;
  for (const thing of things) {
    const [across, down] = off(thing);
    if (across + down === 0 || Math.max(across, down) > BESIDE_TILES) {
      continue;
    }
    const walk = planTapWalk(at, thing, bounds, (tile) => tooFar(tile) || isBlocked(tile));
    if (!walk || walk.steps.length > BESIDE_STEPS) {
      continue;
    }
    const away = across + down;
    if (!best || walk.steps.length < best.walk.steps.length || (walk.steps.length === best.walk.steps.length && away < best.away)) {
      best = { walk, away };
    }
  }
  return best?.walk;
}
