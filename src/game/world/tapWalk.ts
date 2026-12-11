import {
  type Direction,
  type GridBounds,
  type GridPosition,
  isWithinBounds,
  nextTileFromDirection,
  STEP_DIRECTIONS,
} from '../movement/gridMovement';

/**
 * A walk a tap asked for: up to the tile beside the thing tapped, then facing
 * it, as THE RAID ARENA's hall already walks up to what it is tapped on
 * (`BaseScene.walkThen`) - or, on a touch screen, onto the open ground tapped,
 * the first thing every phone player tries (Mia's first move, the launch
 * morning, 11 Dec 2026). A player who learned to tap in the hall was ignored
 * in the raid (the missions tester's phone pass, 6 Dec 2026).
 *
 * The steps are taken by the world's own walking, one tile at a time, so
 * everything a step costs or sets off still happens; any key, a box to read,
 * a fight or the hunter calls the rest off (`WorldScene.callOffTappedWalk`).
 */
export interface TapWalk {
  /** The steps still to take, first first. */
  readonly steps: Direction[];
  /** The way to face once there: towards the thing tapped, or null on open ground, which is stood on. */
  readonly facing: Direction | null;
  /** The tile tapped. */
  readonly target: GridPosition;
}

/** The facing that looks from `from` at the tile next to it, `to`. */
const facingTowards = (from: GridPosition, to: GridPosition): Direction | null =>
  STEP_DIRECTIONS.find((direction) => {
    const next = nextTileFromDirection(from, direction);
    return next.x === to.x && next.y === to.y;
  }) ?? null;

/**
 * The shortest walk from `from` to the nearest of `goals`, round whatever is
 * blocked, a step to a neighbour at a time: the tile reached and the steps,
 * or null when none of them can be reached. Already on one, no steps.
 */
function shortestWalkToAny(
  from: GridPosition,
  goals: readonly GridPosition[],
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
): { readonly reached: GridPosition; readonly steps: Direction[] } | null {
  const key = (tile: GridPosition): number => tile.y * bounds.width + tile.x;
  const wanted = new Set(goals.filter((tile) => isWithinBounds(tile, bounds)).map(key));
  if (wanted.size === 0) {
    return null;
  }
  const came = new Map<number, { readonly from: GridPosition; readonly step: Direction } | null>([[key(from), null]]);
  const queue: GridPosition[] = [from];
  let reached: GridPosition | null = wanted.has(key(from)) ? from : null;
  for (let head = 0; head < queue.length && !reached; head += 1) {
    const at = queue[head];
    for (const step of STEP_DIRECTIONS) {
      const next = nextTileFromDirection(at, step);
      if (!isWithinBounds(next, bounds) || came.has(key(next)) || isBlocked(next)) {
        continue;
      }
      came.set(key(next), { from: at, step });
      if (wanted.has(key(next))) {
        reached = next;
        break;
      }
      queue.push(next);
    }
  }
  if (!reached) {
    return null;
  }
  const steps: Direction[] = [];
  for (let link = came.get(key(reached)); link; link = came.get(key(link.from))) {
    steps.unshift(link.step);
  }
  return { reached, steps };
}

/**
 * The shortest walk from `from` to any free tile beside `target`, and the way
 * to face from there; null when no tile beside it can be reached. Stood beside
 * it already, the walk is no steps.
 */
export function planTapWalk(
  from: GridPosition,
  target: GridPosition,
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
): TapWalk | null {
  const beside = STEP_DIRECTIONS.map((direction) => nextTileFromDirection(target, direction));
  const walk = shortestWalkToAny(from, beside, bounds, isBlocked);
  const facing = walk ? facingTowards(walk.reached, target) : null;
  if (!walk || !facing) {
    return null;
  }
  return { steps: walk.steps, facing, target };
}

/**
 * A tap on the ground: the shortest walk onto the tile tapped, round walls, if
 * it is open; if it is solid - a wall, a tree, the water - up to beside it,
 * facing it, as a tap on a thing walks; and null when it is off the map or no
 * way there is open, so nothing moves and the tap is refused.
 */
export function planGroundWalk(
  from: GridPosition,
  target: GridPosition,
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
): TapWalk | null {
  if (!isWithinBounds(target, bounds)) {
    return null;
  }
  if (isBlocked(target)) {
    return planTapWalk(from, target, bounds, isBlocked);
  }
  const walk = shortestWalkToAny(from, [target], bounds, isBlocked);
  return walk ? { steps: walk.steps, facing: null, target } : null;
}

/** Where a walk's steps end, from `from`. */
export function walkEnd(from: GridPosition, steps: readonly Direction[]): GridPosition {
  return steps.reduce((at, step) => nextTileFromDirection(at, step), from);
}
