import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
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
}

export const PLANET_SIGHTINGS: readonly PlanetSighting[] = [
  { errandId: 'medicine-bag', who: ['planet-grunt'], holds: true, says: 'LEAVING ORBIT!' },
  // What they want, the once it is said out loud: everything.
  { errandId: 'bolthole-key', who: ['planet-grunt', 'planet-grunt-woman'], holds: false, says: 'This town first. Next, the PLANET!', overheard: true },
  // Somebody sent them. The boss is heard of here, a mission before anybody sees one.
  { errandId: 'oaks-parcel', who: ['planet-grunt', 'planet-grunt-woman'], holds: true, says: 'Wait till THE BOSS hears!' },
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

/** Whether they see the player from where they stand, `view` being the tiles on the screen. */
export function seesThePlayer(
  stand: GridPosition,
  player: GridPosition,
  view: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number },
): boolean {
  const inside =
    stand.x >= view.left + SEEN_INSIDE && stand.x + 1 <= view.right - SEEN_INSIDE && stand.y >= view.top + SEEN_INSIDE && stand.y + 1 <= view.bottom - SEEN_INSIDE;
  return inside && Math.hypot(stand.x - player.x, stand.y - player.y) <= SEEN_WITHIN;
}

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
