import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import type { CastCharacterDesignId } from './characterDesigns';
import { stepDistances } from './mapStructure';

/**
 * TEAM PLANET met in the vale, on the way to a thing they took: over it when it
 * comes on the screen, and off the moment they see the player, shouting as
 * they go. Nobody stops, nothing is fought and no key is pressed.
 *
 * Until 22 Dec 2026 the first missions' things lay in the grass with nobody
 * near them, and a player who had finished four of them, asked who the baddies
 * were, said BLUE for "robbing me of the nurse's bag", and that OAK had lost
 * his own parcel. The captain: the story and the flow of a new player's first
 * hour come before anything else, and the villains are TEAM PLANET. Seeing one
 * drop JOY's bag and leg it says who took it, that it is the player's now, and
 * that they are scared of the player.
 */
export interface PlanetSighting {
  /** The mission's thing they are over (`hub/errands.ts`). */
  readonly errandId: string;
  /** Who is there, the first of them beside the thing. */
  readonly who: readonly CastCharacterDesignId[];
  /** Whether the first of them has it over their head, to be dropped on the tile it lies on: otherwise they stand by it. */
  readonly holds: boolean;
  /** What the first of them says, in a bubble. */
  readonly says: string;
  /**
   * Said to each other from the moment they are on the screen, and so
   * overheard: what they are up to. Otherwise shouted as they go.
   */
  readonly overheard?: true;
  /**
   * What the first of them says each time they run by on the way there, the
   * thing over their head (`runPast`): a line a time, and no more times than
   * there are lines.
   */
  readonly passes?: readonly string[];
}

/** What they shout as they go, from the first time anybody sees them to the last. */
export const LEAVING_ORBIT = 'LEAVING ORBIT!';

export const PLANET_SIGHTINGS: readonly PlanetSighting[] = [
  { errandId: 'medicine-bag', who: ['planet-grunt'], holds: true, says: LEAVING_ORBIT },
  // What they want, the once it is said out loud: everything.
  { errandId: 'bolthole-key', who: ['planet-grunt', 'planet-grunt-woman'], holds: false, says: 'This town first. Next, the PLANET!', overheard: true },
  // Somebody sent them. The boss is heard of here, a mission before anybody sees one.
  // And a chase, not a walk: they run by with it first, so there is somebody to go after. "Oh. Is that it?
  // That was just a walk" (a newcomer's second look, 22 Dec 2026), of ten seconds up the moor with nobody on it.
  {
    errandId: 'oaks-parcel',
    who: ['planet-grunt', 'planet-grunt-woman'],
    holds: true,
    says: 'Wait till THE BOSS hears!',
    passes: ['That kid again! RUN!', 'Still behind us?!'],
  },
  // Fought for from here (`planetStandoff.ts`), and only met like this where the raid has no room to stand them in the way.
  { errandId: 'brocks-crate', who: ['planet-grunt-woman', 'planet-grunt'], holds: true, says: LEAVING_ORBIT },
  { errandId: 'pattern-book', who: ['planet-grunt-woman', 'planet-grunt'], holds: true, says: LEAVING_ORBIT },
  { errandId: 'feed-sack', who: ['planet-grunt-woman', 'planet-grunt'], holds: true, says: LEAVING_ORBIT },
  { errandId: 'ships-bell', who: ['planet-grunt-woman', 'planet-grunt'], holds: true, says: LEAVING_ORBIT },
  // Down a hole of theirs, being scarecrows, or on a trampoline (`planetHole.ts`, `planetScarecrows.ts`, `planetBounce.ts`), and
  // only met like this where the thing lies in a lane too narrow for it: two goes in four at BILL's amber had nobody there at all
  // (a playtest, 22 Dec 2026).
  { errandId: 'old-amber', who: ['planet-grunt-woman', 'planet-grunt'], holds: true, says: LEAVING_ORBIT },
  { errandId: 'watering-can', who: ['planet-grunt-woman', 'planet-grunt'], holds: true, says: LEAVING_ORBIT },
  { errandId: 'coin-case', who: ['planet-grunt-woman', 'planet-grunt'], holds: true, says: LEAVING_ORBIT },
];

export const planetSightingFor = (errandId: string | undefined): PlanetSighting | undefined =>
  PLANET_SIGHTINGS.find((sighting) => sighting.errandId === errandId);

/**
 * They look up when the player is this near, in tiles as the crow flies: near
 * enough that a laptop's screen has had them on it for a second or two, and
 * far enough that they are away before anybody could walk up to them.
 */
export const SEEN_WITHIN = 6;
/** And only this far inside the screen's edge, in tiles: an upright phone shows six and a half either side. */
export const SEEN_INSIDE = 1;

/** From seeing the player: the mark goes up and the thing drops, then their words, then they are off. */
export const SHOUT_AT_MS = 420;
export const RUN_AT_MS = 800;
/** How long their words stay up at least, from going up: the longest of them, read out loud. */
export const WORDS_FOR_MS = 2100;
/** They run half as fast again as anybody walks. */
export const RUN_STEP_MS = 100;
/** Far enough to be off any screen by the end of it. */
export const RUN_STEPS = 18;

/** How high over their tile the thing is held, in pixels, and how long it takes to land. */
export const HELD_HEIGHT = 23;
const DROP_MS = 260;
const BOUNCE_MS = 160;
const BOUNCE_HEIGHT = 5;

/** How high the thing is `ms` after they see the player: dropped, one bounce, and still. */
export function dropHeight(ms: number): number {
  if (ms < DROP_MS) {
    return Math.round(HELD_HEIGHT * (1 - (Math.max(0, ms) / DROP_MS) ** 2));
  }
  const share = (ms - DROP_MS) / BOUNCE_MS;
  return share < 1 ? Math.round(BOUNCE_HEIGHT * 4 * share * (1 - share)) : 0;
}
/** How far across it is by then, from over their head to the tile it lies on: 0 to 1. */
export const dropShare = (ms: number): number => Math.min(1, Math.max(0, ms) / DROP_MS);
/** When it first hits the ground, for the sound of it. */
export const DROP_LANDS_MS = DROP_MS;

/** The tiles on the screen. */
type TilesSeen = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

const wellOnScreen = (tile: GridPosition, view: TilesSeen): boolean =>
  tile.x >= view.left + SEEN_INSIDE && tile.x + 1 <= view.right - SEEN_INSIDE && tile.y >= view.top + SEEN_INSIDE && tile.y + 1 <= view.bottom - SEEN_INSIDE;
const apart = (a: GridPosition, b: GridPosition): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Whether they see the player from where they stand. */
export const seesThePlayer = (stand: GridPosition, player: GridPosition, view: TilesSeen): boolean => wellOnScreen(stand, view) && apart(stand, player) <= SEEN_WITHIN;

/** They know one of the hunters from further off than they know the player. */
export const HUNTER_SEEN_WITHIN = 10;

/**
 * Whether they see a hunter from where they stand: only with the two of them well
 * on the player's screen, so the player sees who it is they run from. A new player
 * caught by LORELEI four times asked "Is that one with them?" (22 Dec 2026), and
 * this is the answer: not with them, and worse than them.
 */
export const seesAHunter = (stand: GridPosition, hunter: GridPosition, view: TilesSeen): boolean =>
  wellOnScreen(stand, view) && wellOnScreen(hunter, view) && apart(stand, hunter) <= HUNTER_SEEN_WITHIN;

const WAYS: readonly Direction[] = ['right', 'left', 'up', 'down'];
const keyOf = (tile: GridPosition): string => `${tile.x},${tile.y}`;
const stepTo = (from: GridPosition, way: Direction): GridPosition => ({ x: from.x + DIRECTION_DELTAS[way].x, y: from.y + DIRECTION_DELTAS[way].y });

/**
 * Where whoever holds the thing stands, and whoever is with them: beside the
 * tile it lies on and never on it, so it is dropped next to them, their face is
 * seen as they shout, and what they dropped is seen before they have gone.
 * `standsOn` is ground a figure can be seen on, and `inGrass` the ground they
 * take only when there is no clear tile left: a parcel on HIGH MOOR lies in a
 * strip of tall grass one raid in eight, and nobody was there to have taken it.
 */
export const standsRound = (
  count: number,
  thing: GridPosition,
  standsOn: (tile: GridPosition) => boolean,
  inGrass: (tile: GridPosition) => boolean,
): GridPosition[] =>
  WAYS.map((way) => stepTo(thing, way))
    .filter(standsOn)
    .sort((a, b) => Number(inGrass(a)) - Number(inGrass(b)))
    .slice(0, count);

/**
 * How many steps from the thing a pair standing out from it may be: near enough
 * to be at it, and far enough out that their words are read before whatever
 * guards it comes, which waits for nobody (`guards.ts`).
 */
const OUT_FROM_IT = { least: 3, most: 6 } as const;

/**
 * Where a pair who are not holding it stand: side by side a few steps out from
 * it, on the way the landing comes to it, so they are met before its guard is.
 * One of them, or nobody, where there is no room.
 */
export function standsOutFrom(
  thing: GridPosition,
  collision: readonly (readonly boolean[])[],
  landing: GridPosition,
  openAt: (tile: GridPosition) => boolean,
): GridPosition[] {
  const steps = new Map<string, number>([[keyOf(thing), 0]]);
  const near: GridPosition[] = [];
  const queue: GridPosition[] = [thing];
  for (let at = 0; at < queue.length; at += 1) {
    const walked = steps.get(keyOf(queue[at]))!;
    if (walked >= OUT_FROM_IT.least && openAt(queue[at])) {
      near.push(queue[at]);
    }
    for (const way of walked < OUT_FROM_IT.most ? WAYS : []) {
      const next = stepTo(queue[at], way);
      if (collision[next.y]?.[next.x] === false && !steps.has(keyOf(next))) {
        steps.set(keyOf(next), walked + 1);
        queue.push(next);
      }
    }
  }
  const walk = stepDistances(collision, landing);
  const fromLanding = (tile: GridPosition): number => (walk[tile.y][tile.x] < 0 ? Number.POSITIVE_INFINITY : walk[tile.y][tile.x]);
  const room = new Set(near.map(keyOf));
  const nearest = [...near].sort((a, b) => fromLanding(a) - fromLanding(b));
  for (const first of nearest) {
    const beside = (['right', 'left'] as const).map((way) => stepTo(first, way)).find((tile) => room.has(keyOf(tile)));
    if (beside) {
      return [first, beside];
    }
  }
  return nearest.slice(0, 1);
}

/** A run shorter than this, in steps, ends in full view of whoever they are running from. */
const SHORT_RUN = 10;

/**
 * The way one of them runs: the open ground furthest from the player, at most
 * `RUN_STEPS` away, that they can be at before the player could. From a corner
 * whose only way out is where the player came in, that was a step or two and a
 * fade in plain sight, on one first mission in nine: then they leg it right
 * past the player instead, being half as fast again. Just where they stand,
 * with nowhere to go.
 */
export function wayOff(collision: readonly (readonly boolean[])[], from: GridPosition, player: GridPosition, blocked: (tile: GridPosition) => boolean): GridPosition[] {
  const theirs = stepDistances(collision, player);
  const first = furthestRun(collision, from, player, (tile, walked) => {
    const theirWalk = theirs[tile.y]?.[tile.x] ?? -1;
    return blocked(tile) || (theirWalk >= 0 && theirWalk <= walked);
  });
  if (first.length > SHORT_RUN) {
    return first;
  }
  const past = furthestRun(collision, from, player, (tile) => blocked(tile) || keyOf(tile) === keyOf(player));
  return past.length > first.length ? past : first;
}

/** The shortest walk to the open ground furthest from the player of all within `RUN_STEPS`, keeping straight on where it may. */
function furthestRun(
  collision: readonly (readonly boolean[])[],
  from: GridPosition,
  player: GridPosition,
  barred: (tile: GridPosition, walked: number) => boolean,
): GridPosition[] {
  const steps = new Map<string, number>([[keyOf(from), 0]]);
  const queue: GridPosition[] = [from];
  let best = from;
  let furthest = Math.hypot(from.x - player.x, from.y - player.y);
  for (let at = 0; at < queue.length; at += 1) {
    const here = queue[at];
    const walked = steps.get(keyOf(here))!;
    const away = Math.hypot(here.x - player.x, here.y - player.y);
    if (away > furthest) {
      best = here;
      furthest = away;
    }
    for (const way of walked < RUN_STEPS ? WAYS : []) {
      const next = stepTo(here, way);
      if (collision[next.y]?.[next.x] === false && !steps.has(keyOf(next)) && !barred(next, walked + 1)) {
        steps.set(keyOf(next), walked + 1);
        queue.push(next);
      }
    }
  }
  // Back from there, going on the way it was going wherever that is as short.
  const path: GridPosition[] = [best];
  let heading: Direction | null = null;
  for (let here = best; keyOf(here) !== keyOf(from); here = path[0]) {
    const walked: number = steps.get(keyOf(here))!;
    const back: Direction = [...(heading ? [heading] : []), ...WAYS].find(
      (way) => steps.get(keyOf(stepTo(here, way))) === walked - 1,
    )!;
    heading = back;
    path.unshift(stepTo(here, back));
  }
  return path;
}

/** They run by once the player has set off, this many steps in. */
const PASS_AFTER_STEPS = 4;
/** Not with the thing nearer than this, in steps: they are met over it next, and cannot be in two places on one screen. */
export const PASS_LEAST_LEFT = 40;
/** And again only this much nearer to it than the last time: once from the front door, twice from the far landing. */
export const PASS_AGAIN_AFTER = 60;

/** What they shout if they are to run by now, `left` being the steps to the thing and `lastLeft` what it was the last time they did. */
export function passDue(sighting: PlanetSighting, walk: { readonly taken: number; readonly left: number; readonly passed: readonly number[] }): string | undefined {
  const last = walk.passed.at(-1);
  const due = last === undefined ? walk.taken >= PASS_AFTER_STEPS : walk.left <= last - PASS_AGAIN_AFTER;
  return due && walk.left >= PASS_LEAST_LEFT ? sighting.passes?.[walk.passed.length] : undefined;
}

/** How many steps behind the first of them the other runs. */
export const RUNS_BEHIND = 2;
/** How near the player the way they take must come, in tiles, and never nearer than the least: a face is seen, and nobody is run through. */
const PASS_NEAR = { least: 2, most: 5 } as const;
/** How many of the first one's steps must be on the screen and out from under the trees: a second and a half of them. */
export const PASS_SEEN_STEPS = 16;
/** Where on the player's own way they come out onto it, in steps ahead, and how far back from there they may start. */
const COMES_OUT = { least: 4, most: 14, from: 18 } as const;
/** How far up the player's way they keep running, and how far short of its end they stop, were the player to keep up. */
const RUNS_ON = { most: 46, short: 8 } as const;

export interface PlanetPass {
  /** Every tile they run, the other one's first and the first one's `RUNS_BEHIND` along it. */
  readonly path: readonly GridPosition[];
  /** Which of those is the player's own way, come out onto. */
  readonly joins: number;
}

/**
 * The way they run by: from off the screen, out onto the player's own way a
 * few steps ahead of them, and on up it faster than anybody walks - so they
 * are chased, and what they leave the screen by is the way to go. `ahead` is
 * the walk to the thing from where the player stands, that tile first, and
 * `view` the tiles on the screen.
 *
 * To a player who keeps walking they start out of sight, come near, are seen
 * for long enough and leave the screen; and one who stops dead is never run
 * through, though on a wide, low screen they can go by over the top of it, and
 * then they have not been (`PlanetPassView.seen`). Undefined where the ground
 * has no such way in, and the next step is asked instead.
 */
export function runPast(
  collision: readonly (readonly boolean[])[],
  ahead: readonly GridPosition[],
  view: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number },
  blocked: (tile: GridPosition) => boolean,
  hidden: (tile: GridPosition) => boolean,
): PlanetPass | undefined {
  const player = ahead[0];
  // Where the player is as each of their steps begins, if they keep walking.
  const walking = Array.from({ length: COMES_OUT.from + RUNS_ON.most }, (_, step) => ahead[Math.min(ahead.length - 1, Math.floor((step * RUN_STEP_MS) / STEP_DURATION_MS))]);
  // A figure is two tiles tall, and what the first one holds is a third.
  const onScreen = (tile: GridPosition, at: GridPosition): boolean => {
    const x = tile.x - at.x + player.x;
    const y = tile.y - at.y + player.y;
    return x >= view.left && x <= view.right && y - 1 >= view.top && y <= view.bottom;
  };
  const offScreen = (tile: GridPosition, at: GridPosition): boolean => {
    const x = tile.x - at.x + player.x;
    const y = tile.y - at.y + player.y;
    return x < view.left || x > view.right || y < view.top || y - 2 > view.bottom;
  };
  const stopped = ahead.findIndex((tile, index) => index > 0 && blocked(tile));
  const road = ahead.slice(0, stopped < 0 ? Math.max(0, ahead.length - RUNS_ON.short) : stopped);

  /** How many steps the first of them is on the screen for with the player walking on, or 0 where that is not long enough, or not near, or through them. */
  const seenFor = (path: readonly GridPosition[]): number => {
    let seen = 0;
    let nearest = Number.POSITIVE_INFINITY;
    for (let step = 0; step + RUNS_BEHIND < path.length; step += 1) {
      const at = walking[step];
      const first = path[step + RUNS_BEHIND];
      const near = apart(first, at);
      if (near < PASS_NEAR.least || apart(path[step], at) < PASS_NEAR.least) {
        return 0;
      }
      nearest = Math.min(nearest, near);
      if (onScreen(first, at)) {
        seen += hidden(first) ? 0 : 1;
      } else if (seen >= PASS_SEEN_STEPS && offScreen(first, at)) {
        // Come and gone, and faster than the player: nothing further up the road brings them back.
        return nearest <= PASS_NEAR.most ? seen : 0;
      }
    }
    return 0;
  };

  // The nearest place they can come out at, by the way in that shows most of them: every place weighed was
  // eight frames gone at once, in the middle of a step.
  let best: PlanetPass | undefined;
  let longest = 0;
  for (let joins = COMES_OUT.least; !best && joins <= COMES_OUT.most && joins < road.length; joins += 1) {
    const on = road.slice(joins + 1, joins + RUNS_ON.most);
    // Never back along the tile they came in by: the first of them would turn on the spot and run through the other.
    const turnsBack = on[0] ? keyOf(on[0]) : undefined;
    const toward = new Map<string, GridPosition | null>([[keyOf(road[joins]), null]]);
    let ring: GridPosition[] = [road[joins]];
    for (let back = 1; back <= COMES_OUT.from && ring.length > 0; back += 1) {
      const next: GridPosition[] = [];
      for (const tile of ring) {
        for (const way of WAYS) {
          const from = stepTo(tile, way);
          const key = keyOf(from);
          if (collision[from.y]?.[from.x] !== false || toward.has(key) || (back === 1 && key === turnsBack) || blocked(from)) {
            continue;
          }
          toward.set(key, tile);
          next.push(from);
          if (back <= RUNS_BEHIND || !offScreen(from, player)) {
            continue;
          }
          const path: GridPosition[] = [];
          for (let here: GridPosition | null = from; here; here = toward.get(keyOf(here)) ?? null) {
            path.push(here);
          }
          if (!offScreen(path[RUNS_BEHIND], player)) {
            continue;
          }
          path.push(...on);
          const seen = seenFor(path);
          if (seen > longest && path.every((each) => apart(each, player) >= PASS_NEAR.least)) {
            longest = seen;
            best = { path, joins: back };
          }
        }
      }
      ring = next;
    }
  }
  return best;
}
