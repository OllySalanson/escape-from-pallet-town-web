import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { ARENA_CENTRE, ARENA_TILE, CAMERA_LEAN_CLEAR, CAMERA_LEAN_CLEAR_SOUTH, cameraLean, isArenaFence } from './arenaHall';
import { isGateTile } from './railGate';

/**
 * THE RAID ARENA's camera, and the peek over its rail.
 *
 * The captain, 28 Nov 2026, of the lean that went right out over the pit
 * whenever the player's tile touched the fence: "when you're walking along the
 * edge, it ... snaps out, snaps in, snaps out, out, in, out, in, and it makes
 * shuddery effects". The fence is a curve of whole tiles, and a yes or no asked
 * of every tile turned the view round on every other step of a curve. So the
 * camera asks no tile anything. **Walking, it leans in towards the pit's middle
 * by a share of how far the player stands from it** (`cameraLean`), read off
 * their pixel and not their tile, and follows that on a spring behind a lead that
 * never goes faster than a head turns, so it starts and stops as a head does
 * rather than at full speed.
 *
 * **The show is the player's own: the peek.** At the rail, a key held towards
 * the pit - which does nothing else there, the fence being in the way - leans
 * the player over it, and for as long as it is held the view glides out and
 * down over the pit until the player is just inside the screen's edge
 * (`peekLean`), while the rings of steps slide apart (`deepened`), deeper the
 * further in the peek is, as a shaft does when somebody leans out over it. Let
 * go and it glides back. Because nothing but the held key starts it, it is never
 * the camera wandering off on its own, and walking never sets it off.
 *
 * Nothing here knows Phaser: `BaseScene` asks `hallFrame` once a frame and draws
 * what it says, and `hallCamera.test.ts` drives the same function frame by frame.
 */

type Point = { readonly x: number; readonly y: number };
type View = { readonly width: number; readonly height: number };

/**
 * How long a key is held towards the pit, from standing at the fence, before the
 * figure leans over and the pit's air is heard. The view sets off at once, so it
 * answers the key; a tap only turns the player, and moves it by nothing a pixel shows.
 */
export const PEEK_AFTER_MS = 150;
/** How much further each ring of steps slides, all the way into a peek, as a share of its own slide: three times as deep. */
export const PEEK_DEEPENS = 2;
/** How far the figure leans over the fence while it looks, in whole pixels. */
export const PEEK_FIGURE_LEAN = 2;

/** How quickly the follow's spring closes the gap, a millisecond: most of the way in a third of a second. */
const FOLLOW_RATE = 9 / 1000;
/** The fastest the camera is ever led anywhere, in pixels a millisecond: four a frame, a person turning to look. */
const FOLLOW_TOP_SPEED = 0.24;
/** The fastest a peek leads the view out over the pit, and back: three and a half pixels a frame. */
const PEEK_TOP_SPEED = 0.21;

/** One axis of something on a spring: where it is, and how fast it is going, in pixels a millisecond. */
interface Axis {
  readonly at: number;
  readonly speed: number;
}

/** One axis as it is drawn: a whole pixel, and how many it moved last frame. */
interface Whole {
  readonly drawn: number;
  readonly step: number;
}

/**
 * Where the hall's camera has got to, in where its middle stands from the
 * player's middle. Each thing it does is a lead and a spring behind it: the lead
 * goes straight for where the view should be, never faster than a person turns
 * to look, and the spring follows the lead, so the view sets off gently, goes no
 * faster than the lead, and comes to rest without a jolt or going past. `aim`
 * and `follow` are where it leans or looks; `peekLead` and `peek` how far out
 * over the pit the player is leaning, from 0 to 1, of `reach` beyond that.
 */
export interface HallView {
  readonly aim: Point;
  readonly follow: { readonly x: Axis; readonly y: Axis };
  readonly peekLead: number;
  readonly peek: Axis;
  readonly reach: Point;
  readonly drawn: { readonly x: Whole; readonly y: Whole };
}

/** A view at rest, standing `lean` from the player. */
export function hallViewAt(lean: Point): HallView {
  const still = (at: number): Axis => ({ at, speed: 0 });
  return {
    aim: { x: lean.x, y: lean.y },
    follow: { x: still(lean.x), y: still(lean.y) },
    peekLead: 0,
    peek: still(0),
    reach: { x: 0, y: 0 },
    drawn: { x: { drawn: Math.round(lean.x), step: 0 }, y: { drawn: Math.round(lean.y), step: 0 } },
  };
}

/** The same view, stopped where it is: held while somebody speaks, so it sets off again from rest. */
export function heldHallView(view: HallView): HallView {
  const stopped = (axis: Axis): Axis => ({ at: axis.at, speed: 0 });
  return {
    ...view,
    aim: { x: view.follow.x.at, y: view.follow.y.at },
    follow: { x: stopped(view.follow.x), y: stopped(view.follow.y) },
    peekLead: view.peek.at,
    peek: stopped(view.peek),
    drawn: { x: { ...view.drawn.x, step: 0 }, y: { ...view.drawn.y, step: 0 } },
  };
}

/**
 * A critically damped spring, worked out exactly for however long the frame was,
 * so a test mode's tenth of a second moves it as far as six sixtieths do.
 */
function spring(axis: Axis, goal: number, deltaMs: number, rate: number): Axis {
  const from = axis.at - goal;
  const lead = axis.speed + rate * from;
  const fade = Math.exp(-rate * deltaMs);
  return { at: goal + (from + lead * deltaMs) * fade, speed: (axis.speed - rate * lead * deltaMs) * fade };
}

/** Straight towards a goal at no more than `most`, and there. */
function towards(from: number, to: number, most: number): number {
  return from + Math.max(-most, Math.min(most, to - from));
}

/**
 * The next whole pixel along: the nearest one, unless that would change how far
 * the view moves by more than a pixel from the last frame. Rounded on its own,
 * a glide at a pixel or two a frame now and then lands a whole pixel short and
 * then one long - a stop and a jump of two, which is a kick the eye sees - so it
 * is allowed to sit up to a pixel off the true glide instead, and only ever that.
 */
function wholeStep(axis: Whole, to: number, cut: boolean): Whole {
  const nearest = Math.round(to);
  if (cut) {
    return { drawn: nearest, step: 0 };
  }
  const wanted = nearest - axis.drawn;
  const step = Math.max(axis.step - 1, Math.min(axis.step + 1, wanted));
  return Math.abs(axis.drawn + step - to) <= 1 ? { drawn: axis.drawn + step, step } : { drawn: nearest, step: wanted };
}

/**
 * The most the view can stand from the player one way or the other with their
 * tile and the hint under them still clear of the screen's edge: the room
 * `cameraLean` leans in, and the peek uses all of.
 */
export function withinReach(lean: Point, view: View): Point {
  const across = Math.max(0, view.width / 2 - CAMERA_LEAN_CLEAR);
  // Leaning up stands the player low on the screen, with the hint under them.
  const down = Math.max(0, view.height / 2 - (lean.y < 0 ? CAMERA_LEAN_CLEAR_SOUTH : CAMERA_LEAN_CLEAR));
  return { x: Math.max(-across, Math.min(across, lean.x)), y: Math.max(-down, Math.min(down, lean.y)) };
}

/**
 * How far the camera stands from somebody leaning over the fence: as near the
 * pit's middle as it can go with them still on the screen, just inside its edge
 * (the captain, 26 Nov 2026: "the edge of the screen is at the player and as
 * much of the view as possible is over the portal"). Each way is leaned on its
 * own, so on a curve of the fence they stand in a corner of the screen and the
 * rest is pit; and it never goes past the middle, so a window bigger than the
 * pit stands there. It changes with the player's pixel, never with a tile.
 */
export function peekLean(player: Point, view: View): Point {
  return withinReach({ x: ARENA_CENTRE.x - player.x, y: ARENA_CENTRE.y - player.y }, view);
}

/**
 * The key that leans the player over the fence from this tile, or null: the way
 * of the four most nearly towards the pit's middle, and only with the fence that
 * way, or stood in the open gate with the pit under the next step. That way is shut, so it never takes a step anybody wanted; on a curve the
 * other key into the fence still walks round it (`arenaWalk.ts`), and walking on
 * from the last step always does.
 */
export function peekWay(tile: GridPosition): Direction | null {
  const toMiddle = { x: ARENA_CENTRE.x - (tile.x + 0.5) * ARENA_TILE, y: ARENA_CENTRE.y - (tile.y + 0.5) * ARENA_TILE };
  // Straight up or down when it is just as far either way: the hall is seen from the south, and up is the way in from the door.
  const way: Direction =
    Math.abs(toMiddle.x) > Math.abs(toMiddle.y) ? (toMiddle.x < 0 ? 'left' : 'right') : toMiddle.y < 0 ? 'up' : 'down';
  const ahead = { x: tile.x + DIRECTION_DELTAS[way].x, y: tile.y + DIRECTION_DELTAS[way].y };
  return isArenaFence(ahead) || isGateTile(tile) ? way : null;
}

/** How far a layer of the pit slides, `depth` of the way into a peek: the deeper it is, the more. */
export function deepened(amount: number, depth: number): number {
  return amount * (1 + PEEK_DEEPENS * Math.max(0, Math.min(1, depth)));
}

/** What the scene knows this frame, for the camera. */
export interface HallAsk {
  /** The middle of the player's figure, in hall pixels. */
  readonly player: Point;
  /** What can be seen of the screen: all of it, less whatever a panel covers. */
  readonly seen: View;
  /** Added to where the view would stand, to keep it in what a panel leaves (half the panel). */
  readonly shift: Point;
  /** Somewhere else to look instead of leaning in - the crowd, the rival, a way in - in hall pixels. */
  readonly lookedAt: Point | null;
  /** Whether the player is leaning over the fence this frame. */
  readonly peeking: boolean;
  readonly deltaMs: number;
  /** A cut, not a glide: arriving, or reduced motion. */
  readonly cut: boolean;
}

/** The hall's camera one frame on. */
export function hallFrame(view: HallView, ask: HallAsk): HallView {
  const { player, seen, shift, deltaMs, cut } = ask;
  const walking = cameraLean(player, seen);
  const goal = ask.lookedAt
    ? { x: ask.lookedAt.x - player.x + shift.x, y: ask.lookedAt.y - player.y + shift.y }
    : { x: walking.x + shift.x, y: walking.y + shift.y };
  // Leaning over, the way out is worked out afresh; let go, it is the one it was,
  // so walking off before the view is back never swings it about.
  const out = ask.peeking ? peekLean(player, seen) : null;
  const reach = out ? { x: out.x - walking.x, y: out.y - walking.y } : view.reach;
  const leaning = ask.peeking ? 1 : 0;
  if (cut) {
    const settled = hallViewAt(goal);
    const at = { x: goal.x + leaning * reach.x, y: goal.y + leaning * reach.y };
    return {
      ...settled,
      peekLead: leaning,
      peek: { at: leaning, speed: 0 },
      reach,
      drawn: { x: wholeStep(settled.drawn.x, at.x, true), y: wholeStep(settled.drawn.y, at.y, true) },
    };
  }
  const gap = { x: goal.x - view.aim.x, y: goal.y - view.aim.y };
  const lead = Math.min(1, (FOLLOW_TOP_SPEED * deltaMs) / Math.max(1e-9, Math.hypot(gap.x, gap.y)));
  const aim = { x: view.aim.x + gap.x * lead, y: view.aim.y + gap.y * lead };
  const follow = { x: spring(view.follow.x, aim.x, deltaMs, FOLLOW_RATE), y: spring(view.follow.y, aim.y, deltaMs, FOLLOW_RATE) };
  // A long way out leads at the same speed as a short one, so it takes longer rather than going faster.
  const peekLead = towards(view.peekLead, leaning, (PEEK_TOP_SPEED * deltaMs) / Math.max(1, Math.hypot(reach.x, reach.y)));
  const peek = spring(view.peek, peekLead, deltaMs, FOLLOW_RATE);
  const at = { x: follow.x.at + peek.at * reach.x, y: follow.y.at + peek.at * reach.y };
  return { aim, follow, peekLead, peek, reach, drawn: { x: wholeStep(view.drawn.x, at.x, false), y: wholeStep(view.drawn.y, at.y, false) } };
}

/** Where the camera's middle stands from the player's middle, in the whole pixels it is drawn at. */
export function drawnLean(view: HallView): Point {
  return { x: view.drawn.x.drawn, y: view.drawn.y.drawn };
}

/** How far in the peek is, from 0 (not leaning) to 1 (as far out as it goes). */
export function peekDepth(view: HallView): number {
  return Math.max(0, Math.min(1, view.peek.at));
}
