import {
  type Direction,
  type GridBounds,
  type GridPosition,
  isWithinBounds,
  nextTileFromDirection,
  STEP_DIRECTIONS,
} from '../movement/gridMovement';

/**
 * A walk a tap asked for in a raid: up to the tile beside the thing tapped,
 * then facing it, as THE RAID ARENA's hall already walks up to what it is
 * tapped on (`BaseScene.walkThen`). A player who learned to tap in the hall
 * was ignored in the raid (the missions tester's phone pass, 6 Dec 2026).
 *
 * The steps are taken by the world's own walking, one tile at a time, so
 * everything a step costs or sets off still happens; any key, a box to read,
 * a fight or the hunter calls the rest off (`WorldScene.callOffTappedWalk`).
 */
export interface TapWalk {
  /** The steps still to take, first first. */
  readonly steps: Direction[];
  /** The way to face once there: towards the thing tapped. */
  readonly facing: Direction;
  /** The thing tapped. */
  readonly target: GridPosition;
}

/** The facing that looks from `from` at the tile next to it, `to`. */
const facingTowards = (from: GridPosition, to: GridPosition): Direction | null =>
  STEP_DIRECTIONS.find((direction) => {
    const next = nextTileFromDirection(from, direction);
    return next.x === to.x && next.y === to.y;
  }) ?? null;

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
  const key = (tile: GridPosition): number => tile.y * bounds.width + tile.x;
  const beside = new Set(
    STEP_DIRECTIONS.map((direction) => nextTileFromDirection(target, direction))
      .filter((tile) => isWithinBounds(tile, bounds))
      .map(key),
  );
  const came = new Map<number, { readonly from: GridPosition; readonly step: Direction } | null>([[key(from), null]]);
  const queue: GridPosition[] = [from];
  let reached: GridPosition | null = beside.has(key(from)) ? from : null;
  for (let head = 0; head < queue.length && !reached; head += 1) {
    const at = queue[head];
    for (const step of STEP_DIRECTIONS) {
      const next = nextTileFromDirection(at, step);
      if (!isWithinBounds(next, bounds) || came.has(key(next)) || isBlocked(next)) {
        continue;
      }
      came.set(key(next), { from: at, step });
      if (beside.has(key(next))) {
        reached = next;
        break;
      }
      queue.push(next);
    }
  }
  const facing = reached ? facingTowards(reached, target) : null;
  if (!reached || !facing) {
    return null;
  }
  const steps: Direction[] = [];
  for (let link = came.get(key(reached)); link; link = came.get(key(link.from))) {
    steps.unshift(link.step);
  }
  return { steps, facing, target };
}
