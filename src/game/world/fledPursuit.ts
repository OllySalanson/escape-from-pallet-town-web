import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';

/**
 * A standing Pokemon the player ran from stays, follows them a little way and
 * goes home (the captain, 16 Dec 2026, after running from the Sleeper on B3F:
 * "it should stay at least, if not, chase you as well ... slowly and then it
 * should give up and go back to its spot").
 *
 * It is a townsperson's beat with somewhere to go (`npcIdle.ts`): the figure
 * walks one tile at a time, holds both ends of a stride, and is drawn and
 * bumped into as any figure keeping a beat is, so a press of OK at it meets it
 * again as the first time did. Three rules keep it from ever being a trap:
 *
 * - **Slow.** A tile costs it `PURSUIT_TILE_MS`, four of the player's steps,
 *   so walking away always gains ground.
 * - **On a lead.** It never stands more than `PURSUIT_LEASH` steps from home,
 *   and never on a tile the scene says is not its to take (an exit, a door).
 * - **Briefly.** After `PURSUIT_GIVE_UP_MS`, or the moment the player is out
 *   of its reach, it turns for home, and home is where it stops.
 *
 * Nothing here knows about Phaser: it is handed a frame's milliseconds, the
 * player's tile and a question about tiles, and answers where it stands.
 */

/** What one walked tile costs a pursuer, stride and pause together: four player steps. */
export const PURSUIT_TILE_MS = STEP_DURATION_MS * 4;
/** The stride itself, drawn as a figure's walk; the rest of the tile is a pause. */
export const PURSUIT_STRIDE_MS = Math.round(PURSUIT_TILE_MS * 0.6);
/** The most steps from home it ever stands, counted across and down. */
export const PURSUIT_LEASH = 5;
/** How long it follows before it gives up, in game time. */
export const PURSUIT_GIVE_UP_MS = 6000;

export interface Pursuit {
  /** The tile the map put it on, where it goes back to. */
  readonly home: GridPosition;
  readonly phase: 'chase' | 'return';
  /** Game time spent following so far. */
  readonly chasedMs: number;
}

const sameTile = (left: GridPosition, right: GridPosition): boolean => left.x === right.x && left.y === right.y;
const steps = (left: GridPosition, right: GridPosition): number => Math.abs(left.x - right.x) + Math.abs(left.y - right.y);
const WAYS = Object.keys(DIRECTION_DELTAS) as Direction[];

/**
 * Walked steps from `goal` to every tile within the lead of `home` it can be
 * reached on, the goal counted whether or not it is free (it is the player's).
 */
function walkedFrom(goal: GridPosition, home: GridPosition, isTileFree: (tile: GridPosition) => boolean): Map<string, number> {
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  const distances = new Map<string, number>([[key(goal), 0]]);
  const queue: GridPosition[] = [goal];
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    const walked = distances.get(key(here))!;
    for (const way of WAYS) {
      const next = { x: here.x + DIRECTION_DELTAS[way].x, y: here.y + DIRECTION_DELTAS[way].y };
      if (distances.has(key(next)) || steps(next, home) > PURSUIT_LEASH || !isTileFree(next)) {
        continue;
      }
      distances.set(key(next), walked + 1);
      queue.push(next);
    }
  }
  return distances;
}

export interface PursuitStep {
  /** The tile to step onto, or none to stand. */
  readonly to?: GridPosition;
  readonly facing: Direction;
  readonly pursuit: Pursuit;
  /** True once it is home and has given up: it is an ordinary standing figure again. */
  readonly done: boolean;
}

/**
 * The pursuer's next move from where it stands, asked once a tile.
 *
 * Following, it steps along the walk to the player that brings it nearest;
 * beside them it only turns to face them. It gives up when the time is spent
 * or the player stands where no walk within its lead reaches, and then walks
 * the same way home; a home it cannot reach this beat (somebody standing on
 * the way) it waits for.
 */
export function pursuitStep(
  pursuit: Pursuit,
  position: GridPosition,
  facing: Direction,
  player: GridPosition,
  elapsedMs: number,
  isFree: (tile: GridPosition) => boolean,
): PursuitStep {
  // Its own tile is held by itself, and is a walk's start rather than a wall.
  const isTileFree = (tile: GridPosition): boolean => sameTile(tile, position) || isFree(tile);
  const chasedMs = pursuit.chasedMs + elapsedMs;
  const byPlayer = pursuit.phase === 'chase' ? walkedFrom(player, pursuit.home, isTileFree) : undefined;
  const here = byPlayer?.get(`${position.x},${position.y}`);
  const following = pursuit.phase === 'chase' && chasedMs < PURSUIT_GIVE_UP_MS && here !== undefined;
  if (following) {
    const next = { ...pursuit, chasedMs };
    if (here <= 1) {
      return { facing: faceTowards(position, player) ?? facing, pursuit: next, done: false };
    }
    return stepAlong(byPlayer!, position, facing, next, isTileFree);
  }
  const homeward: Pursuit = { ...pursuit, phase: 'return', chasedMs };
  if (sameTile(position, pursuit.home)) {
    return { facing, pursuit: homeward, done: true };
  }
  const byHome = walkedFrom(pursuit.home, pursuit.home, isTileFree);
  return stepAlong(byHome, position, facing, homeward, isTileFree);
}

function stepAlong(
  field: Map<string, number>,
  position: GridPosition,
  facing: Direction,
  pursuit: Pursuit,
  isTileFree: (tile: GridPosition) => boolean,
): PursuitStep {
  const here = field.get(`${position.x},${position.y}`) ?? Number.POSITIVE_INFINITY;
  let best: { to: GridPosition; facing: Direction; walked: number } | undefined;
  for (const way of WAYS) {
    const to = { x: position.x + DIRECTION_DELTAS[way].x, y: position.y + DIRECTION_DELTAS[way].y };
    const walked = field.get(`${to.x},${to.y}`);
    // Never onto a tile somebody holds: the player's, while following, is the
    // goal it stops short of, and going home it waits for one standing there.
    if (walked === undefined || walked >= here || !isTileFree(to)) {
      continue;
    }
    if (!best || walked < best.walked) {
      best = { to, facing: way, walked };
    }
  }
  return best ? { to: best.to, facing: best.facing, pursuit, done: false } : { facing, pursuit, done: false };
}

function faceTowards(from: GridPosition, to: GridPosition): Direction | undefined {
  const across = to.x - from.x;
  const down = to.y - from.y;
  if (across === 0 && down === 0) {
    return undefined;
  }
  if (Math.abs(across) >= Math.abs(down)) {
    return across > 0 ? 'right' : 'left';
  }
  return down > 0 ? 'down' : 'up';
}
