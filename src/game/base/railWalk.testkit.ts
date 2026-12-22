// A walk round THE RAID ARENA's fence, frame by frame, and what the view does on
// it - the unit-test half of `tools/playtest/railCamera.mjs`, with the same
// limits, so a camera can be held to them without a browser.
//
// The captain, 28 Nov 2026, of the rail lean built in #990: "when you're walking
// along the edge, it ... snaps out, snaps in, snaps out, out, in, out, in, and it
// makes shuddery effects". The fence is a curve of whole tiles, so a walk hugging
// it goes in a staircase, and every other tile on a curve has the fence only
// diagonally beside it: a view that asks "is this tile against the fence?" turns
// round on every one of them.
import { STEP_DURATION_MS } from '../movement/stepClock';
import { ARENA_CENTRE, ARENA_TILE, arenaCollision, isArenaFence } from './arenaHall';
import { isGateTile } from './railGate';

type Point = { readonly x: number; readonly y: number };

/** The fastest the view may move against the player in a 60fps frame, in game pixels. */
export const SWING_PER_FRAME = 4.5;
/** How many times the view's lean may turn round, towards the pit and away, along one walk that never turns back. */
export const REVERSALS = 1;
/** How far back the lean must go before it counts as turned round: less is a whole pixel's rounding, not a swing. */
export const TURN_PIXELS = 3;
/** The biggest change in the view's own speed against the player from one frame to the next: a snap starting or stopping. */
export const KICK = 1.5;

const SIDES = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
] as const;

/** Floor with the fence one step away: a step towards the pit would be into it. */
function besideTheFence(tile: Point, solid: readonly (readonly boolean[])[]): boolean {
  return solid[tile.y]?.[tile.x] === false && SIDES.some(([dx, dy]) => isArenaFence({ x: tile.x + dx, y: tile.y + dy }));
}

/** The shortest walk over the floor from one tile to another. */
function walkBetween(from: Point, to: Point, solid: readonly (readonly boolean[])[]): Point[] {
  const key = (tile: Point) => `${tile.x},${tile.y}`;
  const came = new Map<string, Point | null>([[key(from), null]]);
  const queue: Point[] = [from];
  while (queue.length > 0) {
    const tile = queue.shift()!;
    if (tile.x === to.x && tile.y === to.y) {
      const path: Point[] = [];
      for (let at: Point | null | undefined = tile; at; at = came.get(key(at))) {
        path.unshift(at);
      }
      return path;
    }
    for (const [dx, dy] of SIDES) {
      const next = { x: tile.x + dx, y: tile.y + dy };
      if (solid[next.y]?.[next.x] === false && !came.has(key(next))) {
        came.set(key(next), tile);
        queue.push(next);
      }
    }
  }
  return [];
}

/**
 * The tiles of a walk once round the fence, hugging it, starting under the pit's
 * middle on the south side and going east first: every tile beside the fence in
 * turn by its angle round the middle, joined by the floor between, so on a curve
 * it steps in a staircase and passes the corner tiles a player passes.
 */
export function ringWalk(turns = 1): Point[] {
  const solid = arenaCollision();
  const rail: { tile: Point; angle: number }[] = [];
  solid.forEach((row, y) =>
    row.forEach((_blocked, x) => {
      // The gate is walked past, not into and out of.
      if (besideTheFence({ x, y }, solid) && !isGateTile({ x, y })) {
        rail.push({ tile: { x, y }, angle: Math.atan2((y + 0.5) * ARENA_TILE - ARENA_CENTRE.y, (x + 0.5) * ARENA_TILE - ARENA_CENTRE.x) });
      }
    }),
  );
  // Anticlockwise on the screen from straight below the middle: east, then north, west and home.
  const fromSouth = (angle: number) => (Math.PI / 2 - angle + Math.PI * 4) % (Math.PI * 2);
  rail.sort((a, b) => fromSouth(a.angle) - fromSouth(b.angle));
  const wanted = rail.slice(0, Math.max(2, Math.round(rail.length * turns)));
  const path: Point[] = [wanted[0].tile];
  for (const { tile } of wanted.slice(1)) {
    const leg = walkBetween(path[path.length - 1], tile, solid);
    // A telescope's step or a pillar breaks the fence's own ring: the walk goes round it as near as the floor lets it.
    if (leg.length > 1 && leg.length <= 6) {
      path.push(...leg.slice(1));
    }
  }
  return path;
}

/** Where the player is on one frame of a walk: the middle of their figure's tile in hall pixels, and the tile they are on or stepping to. */
export interface WalkFrame {
  readonly middle: Point;
  readonly tile: Point;
  /** The tile the step began from, or the one stood on. */
  readonly from: Point;
  /** True while a step is under way. */
  readonly stepping: boolean;
}

/**
 * A walk along tiles with the key held, one tile every `STEP_DURATION_MS`, as
 * 60fps frames (or `frameMs`): the player's middle slides between tile middles,
 * and the tile is the one being stepped to, as `BaseScene` asks
 * `targetTile ?? currentTile`. `standMs` of standing still follows the last step.
 */
export function walkFrames(path: readonly Point[], { frameMs = 1000 / 60, standMs = 1000 } = {}): WalkFrame[] {
  const middleOf = (tile: Point) => ({ x: (tile.x + 0.5) * ARENA_TILE, y: (tile.y + 0.5) * ARENA_TILE });
  const frames: WalkFrame[] = [];
  const walkMs = (path.length - 1) * STEP_DURATION_MS;
  for (let at = 0; at * frameMs <= walkMs + standMs; at += 1) {
    const ms = at * frameMs;
    if (ms >= walkMs) {
      const last = path[path.length - 1];
      frames.push({ middle: middleOf(last), tile: last, from: last, stepping: false });
      continue;
    }
    const step = Math.floor(ms / STEP_DURATION_MS);
    const share = (ms - step * STEP_DURATION_MS) / STEP_DURATION_MS;
    const from = middleOf(path[step]);
    const to = middleOf(path[step + 1]);
    frames.push({
      middle: { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share },
      tile: path[step + 1],
      from: path[step],
      stepping: true,
    });
  }
  return frames;
}

/** What a walk's frames say about the view, by the same rules as `railCamera.mjs`. */
export interface ViewSmoothness {
  /** The most the view moved against the player in one frame, in game pixels. */
  readonly fastest: number;
  /** How many times the view's motion against the player turned round, towards the pit and away. */
  readonly reversals: number;
  /** Frames on which the view's speed against the player changed by more than `KICK`. */
  readonly kicks: number;
  readonly worstKick: number;
  /** Whether the player's tile ever left the screen. */
  readonly lost: boolean;
  /** Whether it passes every rule. */
  readonly smooth: boolean;
}

/**
 * Measures a walk's view: `lean` is, per frame, where the camera's middle stands
 * from the player's middle (the view's offset). Towards and away from the pit is
 * the offset along the line from the player to the pit's middle; it turns
 * round when, having gone one way, it comes `TURN_PIXELS` back the other. The player is lost when their tile, with its middle
 * at the offset's opposite from the screen's middle, crosses an edge of `view`.
 */
export function viewSmoothness(frames: readonly WalkFrame[], lean: readonly Point[], view: { readonly width: number; readonly height: number }): ViewSmoothness {
  let fastest = 0;
  let reversals = 0;
  // The last turning point of how far out the view stands, and which way it has been going since (0: not yet either way).
  let extreme: number | null = null;
  let heading = 0;
  let kicks = 0;
  let worstKick = 0;
  let lost = false;
  for (let at = 0; at < frames.length; at += 1) {
    const sx = view.width / 2 - lean[at].x;
    const sy = view.height / 2 - lean[at].y;
    if (sx - ARENA_TILE / 2 < 0 || sx + ARENA_TILE / 2 > view.width || sy - ARENA_TILE / 2 < 0 || sy + ARENA_TILE / 2 > view.height) {
      lost = true;
    }
    if (at === 0) {
      continue;
    }
    const swing = { x: lean[at].x - lean[at - 1].x, y: lean[at].y - lean[at - 1].y };
    fastest = Math.max(fastest, Math.hypot(swing.x, swing.y));
    // How far out over the pit the view stands: the offset along the line from the player to the pit's middle.
    const player = frames[at].middle;
    const toPit = { x: ARENA_CENTRE.x - player.x, y: ARENA_CENTRE.y - player.y };
    const length = Math.hypot(toPit.x, toPit.y) || 1;
    const out = (lean[at].x * toPit.x + lean[at].y * toPit.y) / length;
    if (extreme === null) {
      extreme = out;
    } else if (heading === 0 ? Math.abs(out - extreme) >= TURN_PIXELS : (out - extreme) * heading > 0) {
      heading = heading === 0 ? Math.sign(out - extreme) : heading;
      extreme = out;
    } else if (heading !== 0 && (extreme - out) * heading >= TURN_PIXELS) {
      reversals += 1;
      heading = -heading;
      extreme = out;
    }
    if (at >= 2) {
      const before = { x: lean[at - 1].x - lean[at - 2].x, y: lean[at - 1].y - lean[at - 2].y };
      const kick = Math.hypot(swing.x - before.x, swing.y - before.y);
      worstKick = Math.max(worstKick, kick);
      if (kick > KICK) {
        kicks += 1;
      }
    }
  }
  return {
    fastest,
    reversals,
    kicks,
    worstKick,
    lost,
    smooth: fastest <= SWING_PER_FRAME && reversals <= REVERSALS && kicks === 0 && !lost,
  };
}
