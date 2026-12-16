import type { GridPosition } from '../movement/gridMovement';

/**
 * What the pit in THE RAID ARENA remembers of the raids that went down into it:
 * a mark where each of the last dozen ended (a cross where it was lost, a flag
 * where it got out) and the walk of the very last. It is what makes the map at the
 * bottom of the pit a player's own: "that is where I lost Charizard".
 *
 * It is read by nothing but the hall, and asks nothing of the raid but where it
 * walked. `raidProgress.raidMemory` is optional with an empty default, so no save
 * version bump; a mark's line is written when the raid ends and never worked out
 * again, because the Pokemon it names may be long gone. Phaser-free.
 */

export type RaidMarkKind = 'fell' | 'out';

export interface RaidMark {
  readonly mapId: string;
  readonly x: number;
  readonly y: number;
  readonly kind: RaidMarkKind;
  /** What the rim says about it, in capitals. */
  readonly line: string;
}

export interface RaidMemory {
  /** Oldest first. */
  readonly marks: readonly RaidMark[];
  /**
   * The last raid's walk, as x then y over and over, and when each point was
   * walked on the raid's clock (`times`, one a point; absent for a walk kept
   * before the replay, which the pit then only draws).
   */
  readonly trail?: { readonly mapId: string; readonly points: readonly number[]; readonly times?: readonly number[] };
  /**
   * The last raid's hunter after the player: the walk of whichever was nearest
   * them while one was after them, kept as the trail is, for the pit's replay
   * to run a step behind (`replayAt`); which rival it was last (`by`),
   * whether the stands gasped when one spotted the player on air (`gasped`),
   * and whether the player beat it after its last step (`beaten`).
   */
  readonly chase?: {
    readonly points: readonly number[];
    readonly times: readonly number[];
    readonly by?: string;
    readonly gasped?: boolean;
    readonly beaten?: boolean;
  };
}

/** The hunter after the player on a raid, as the raid hands it to the pit (`remembering`). */
export interface RaidChase {
  readonly walk: RaidWalk | undefined;
  /** The rival last after the player (`world/hunters.ts`). */
  readonly by?: string;
  readonly gasped?: boolean;
  /** Whether the player beat it after its last step: then it was not behind them all the way. */
  readonly beaten?: boolean;
}

/** How many raids' ends are kept, and how the walk is sampled: one tile in so many, so far. */
export const MARKS_KEPT = 12;
const TRAIL_EVERY = 3;
const TRAIL_MOST = 260;
const LINE_LONGEST = 40;

/** A raid's walk so far: kept on the raid's session, because the world is rebuilt after every fight. */
export interface RaidWalk {
  readonly points: number[];
  /** When each point was walked, on the raid's clock: one a point. Absent on a walk begun before the replay. */
  times?: number[];
  last: GridPosition | null;
  /** When the last step was taken, on the raid's clock. */
  lastAtMs?: number;
  steps: number;
}

export const newWalk = (): RaidWalk => ({ points: [], times: [], last: null, steps: 0 });

/**
 * A step on the outdoors of the map, written down, and when on the raid's
 * clock. An inside is not on the picture, so it is never handed one.
 */
export function noteWalked(walk: RaidWalk, tile: GridPosition, atMs = 0): void {
  walk.last = { x: tile.x, y: tile.y };
  walk.lastAtMs = atMs;
  const times = (walk.times ??= []);
  if (walk.steps % TRAIL_EVERY === 0) {
    if (walk.points.length >= TRAIL_MOST * 2) {
      // Thinned rather than cut off: the end of a raid is the part worth keeping.
      const kept = walk.points.filter((_value, index) => Math.floor(index / 2) % 2 === 0);
      walk.points.length = 0;
      walk.points.push(...kept);
      const keptTimes = times.filter((_value, index) => index % 2 === 0);
      times.length = 0;
      times.push(...keptTimes);
    }
    walk.points.push(tile.x, tile.y);
    // Kept only while it is one a point: a walk from before the replay never has any.
    if (times.length === walk.points.length / 2 - 1) {
      times.push(Math.max(0, Math.round(atMs)));
    }
  }
  walk.steps += 1;
}

export const fellLine = (name: string): string => `${name.toUpperCase()} FELL HERE`.slice(0, LINE_LONGEST);
export const clockLine = (): string => 'THE CLOCK RAN OUT HERE';
export const outLine = (exit: string): string => `OUT BY ${exit.toUpperCase()}`.slice(0, LINE_LONGEST);

/** How little of the clock counts as cutting it close: as much as has gone red on the raid's own chip. */
export const CLOSE_CALL_CLOCK_MS = 30_000;

/**
 * What a raid out said of how close it was, if it was: the clock nearly gone, or
 * a hunter on its tail, whichever it was. In capitals, as a mark's line is.
 */
export function closeCallLine(
  clockLeft: { readonly ms: number; readonly reads: string; readonly pastTheEnd?: boolean },
  onTail: string | null,
): string | null {
  // Out in the moments after 0:00, the clock has nothing left to read: what is
  // left is the hunters' grace, and "OUT WITH 0:15 LEFT" over a result saying
  // "5:00 used of 5:00" read as the game contradicting itself (the overnight
  // retest's dawdler, 23 Nov 2026). So it is named as the raid's own chip
  // named it, ENRAGED: "OUT AFTER THE CLOCK RAN OUT" read, to the captain
  // home from a last stand he had won (16 Dec 2026), as out by no exit at all.
  if (clockLeft.pastTheEnd) {
    return 'OUT WITH THE HUNTERS ENRAGED';
  }
  if (clockLeft.ms <= CLOSE_CALL_CLOCK_MS) {
    return `OUT WITH ${clockLeft.reads} LEFT`;
  }
  return onTail === null ? null : `OUT WITH ${onTail.toUpperCase()} ON YOUR TAIL`.slice(0, LINE_LONGEST);
}

/** A walk's points and times to its very last step, if it kept a time for every point. */
function walkedTo(walk: RaidWalk): { readonly points: readonly number[]; readonly times?: readonly number[] } {
  const points = walk.last ? [...walk.points, walk.last.x, walk.last.y] : [...walk.points];
  const timed = walk.times !== undefined && walk.times.length === walk.points.length / 2;
  return timed ? { points, times: [...walk.times!, ...(walk.last ? [Math.max(0, Math.round(walk.lastAtMs ?? 0))] : [])] } : { points };
}

/** What a raid that has just ended leaves behind it. A raid that never set foot outdoors leaves nothing. */
export function remembering(
  memory: RaidMemory | undefined,
  mapId: string,
  walk: RaidWalk | undefined,
  ending: { readonly kind: RaidMarkKind; readonly line: string },
  chased?: RaidChase,
): RaidMemory | undefined {
  if (!walk?.last) {
    return memory;
  }
  const mark: RaidMark = { mapId, x: walk.last.x, y: walk.last.y, ...ending };
  const trail = walkedTo(walk);
  const chase = chased?.walk?.last ? walkedTo(chased.walk) : undefined;
  return {
    marks: [...(memory?.marks ?? []), mark].slice(-MARKS_KEPT),
    trail: { mapId, ...trail },
    // The hunter's walk only beside a walk it can be replayed against.
    ...(trail.times && chase?.times && chase.points.length >= 2
      ? {
          chase: {
            points: chase.points,
            times: chase.times,
            ...(chased?.by ? { by: chased.by } : {}),
            ...(chased?.gasped === true ? { gasped: true } : {}),
            ...(chased?.beaten === true ? { beaten: true } : {}),
          },
        }
      : {}),
  };
}

const whole = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

/** Back out of a save, keeping only what is one. */
export function readRaidMemory(value: unknown): RaidMemory | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const { marks, trail } = value as { marks?: unknown; trail?: unknown };
  const read: RaidMark[] = (Array.isArray(marks) ? marks : []).flatMap((mark: Partial<RaidMark> | null) =>
    mark &&
    typeof mark.mapId === 'string' &&
    whole(mark.x) &&
    whole(mark.y) &&
    (mark.kind === 'fell' || mark.kind === 'out') &&
    typeof mark.line === 'string'
      ? [{ mapId: mark.mapId, x: mark.x, y: mark.y, kind: mark.kind, line: mark.line.slice(0, LINE_LONGEST) }]
      : [],
  );
  const walked = trail as { mapId?: unknown; points?: unknown; times?: unknown } | null | undefined;
  const points = Array.isArray(walked?.points) ? walked.points.filter(whole).slice(0, TRAIL_MOST * 2 + 2) : [];
  const even = points.slice(0, points.length - (points.length % 2));
  const times = timesFor(walked?.times, even.length / 2);
  const chased = (value as { chase?: unknown }).chase as
    | { points?: unknown; times?: unknown; by?: unknown; gasped?: unknown; beaten?: unknown }
    | null
    | undefined;
  const chasePoints = Array.isArray(chased?.points) ? chased.points.filter(whole).slice(0, TRAIL_MOST * 2 + 2) : [];
  const chaseEven = chasePoints.slice(0, chasePoints.length - (chasePoints.length % 2));
  const chaseTimes = timesFor(chased?.times, chaseEven.length / 2);
  return {
    marks: read.slice(-MARKS_KEPT),
    ...(typeof walked?.mapId === 'string' && even.length >= 2 ? { trail: { mapId: walked.mapId, points: even, ...(times ? { times } : {}) } } : {}),
    ...(times && chaseTimes && chaseEven.length >= 2
      ? {
          chase: {
            points: chaseEven,
            times: chaseTimes,
            ...(typeof chased?.by === 'string' && /^[a-z-]{1,24}$/.test(chased.by) ? { by: chased.by } : {}),
            ...(chased?.gasped === true ? { gasped: true } : {}),
            ...(chased?.beaten === true ? { beaten: true } : {}),
          },
        }
      : {}),
  };
}

/** A walk's times as a save holds them: whole, never going backwards, one for every point - or none. */
function timesFor(value: unknown, count: number): readonly number[] | undefined {
  if (!Array.isArray(value) || value.length !== count || count === 0 || !value.every(whole)) {
    return undefined;
  }
  return value.every((time, index) => index === 0 || time >= value[index - 1]) ? value : undefined;
}

/** The marks on one map, each with how old it is: 0 is the raid just gone. */
export function marksOn(memory: RaidMemory | undefined, mapId: string): readonly (RaidMark & { readonly age: number })[] {
  const marks = memory?.marks ?? [];
  return marks.flatMap((mark, index) => (mark.mapId === mapId ? [{ ...mark, age: marks.length - 1 - index }] : []));
}

/**
 * Which of the marks in view the rim names: the haul's, then the raid just
 * played back, then whichever is nearest. Named by nearness alone, an older
 * raid's CHARMANDER FELL HERE was what a clean run came home to (the veteran
 * hunt, 2 Dec 2026).
 */
export function markToName<T extends { readonly mark: { readonly age: number }; readonly away: number }>(
  seen: readonly T[],
  haul?: unknown,
): T | undefined {
  const rank = (one: T): number => (one.mark === haul ? 0 : one.mark.age === 0 ? 1 : 2);
  let best: T | undefined;
  for (const one of seen) {
    if (!best || rank(one) < rank(best) || (rank(one) === rank(best) && one.away < best.away)) {
      best = one;
    }
  }
  return best;
}

/** The dots of the last raid's walk on a map, every other one, so it reads as a dotted line. */
export function trailDots(memory: RaidMemory | undefined, mapId: string): readonly GridPosition[] {
  const trail = memory?.trail;
  if (trail?.mapId !== mapId) {
    return [];
  }
  const dots: GridPosition[] = [];
  for (let at = 0; at + 1 < trail.points.length; at += 2) {
    dots.push({ x: trail.points[at], y: trail.points[at + 1] });
  }
  return dots;
}

/** How long the pit takes to play a raid back, whatever the raid's own clock was. */
export const REPLAY_MS = 4_500;
/** The longest a raid's replay stays on a stretch when nobody walked, in the raid's own time. */
const REPLAY_QUIET_MOST = 1_200;

/**
 * The raid's clock as the replay keeps it: every stretch between two walked
 * points, of either walker, longer than `REPLAY_QUIET_MOST` cut down to it, and
 * a time inside one cut down by the same share.
 */
function quietCut(raidTimes: readonly number[]): (time: number) => number {
  const stamps = [...new Set(raidTimes)].sort((a, b) => a - b);
  const kept = [0];
  for (let index = 1; index < stamps.length; index += 1) {
    kept.push(kept[index - 1] + Math.min(stamps[index] - stamps[index - 1], REPLAY_QUIET_MOST));
  }
  return (time) => {
    if (stamps.length === 0 || time <= stamps[0]) {
      return time - (stamps[0] ?? 0);
    }
    const after = stamps.findIndex((stamp) => stamp >= time);
    if (after === -1) {
      return kept[kept.length - 1] + (time - stamps[stamps.length - 1]);
    }
    const span = stamps[after] - stamps[after - 1];
    return kept[after - 1] + ((time - stamps[after - 1]) / span) * (kept[after] - kept[after - 1]);
  };
}

/** A walked point on the replay, in tiles: the last of a walk may be between two, where its walker is now. */
export interface ReplayPoint {
  readonly x: number;
  readonly y: number;
}

/** Two points of a walk further apart than this, in tiles, are a jump - a door, or another hunter - and the replay does not glide across it. */
const REPLAY_GLIDE_MOST = TRAIL_EVERY * 3;

/**
 * The last raid on this map as the pit plays it back (the first-hour plan's
 * "the pit replays the raid from above: Sam's route in yellow, and a red one a
 * step behind it all the way"), `elapsedMs` into the replay: every point walked
 * by then on the raid's own clock, scaled to `REPLAY_MS`, the player's and the
 * hunter's after them, each with where its walker is now. Null where the last
 * raid kept no times to play it by, or was on another map.
 */
export function replayAt(
  memory: RaidMemory | undefined,
  mapId: string,
  elapsedMs: number,
): { readonly route: readonly ReplayPoint[]; readonly chase: readonly ReplayPoint[]; readonly done: boolean } | null {
  const trail = memory?.trail;
  if (trail?.mapId !== mapId || !trail.times || trail.times.length === 0) {
    return null;
  }
  // The raid's clock with its quiet stretches cut short: time nobody walked
  // in - stood at a cache, waiting for the hunter, indoors - would leave the
  // replay standing still, and the chase at its end a blink.
  const quiet = quietCut([...trail.times, ...(memory?.chase?.times ?? [])]);
  const end = Math.max(1, quiet(Math.max(trail.times[trail.times.length - 1], ...(memory?.chase?.times ?? []))));
  const upTo = (Math.min(REPLAY_MS, Math.max(0, elapsedMs)) / REPLAY_MS) * end;
  const walked = (points: readonly number[], raidTimes: readonly number[]): ReplayPoint[] => {
    const times = raidTimes.map(quiet);
    const shown: ReplayPoint[] = [];
    let index = 0;
    for (; index < times.length && times[index] <= upTo; index += 1) {
      shown.push({ x: points[index * 2], y: points[index * 2 + 1] });
    }
    // Its walker between the last point and the next, so the replay glides
    // rather than hopping three tiles at a time - except over a jump.
    const last = shown[shown.length - 1];
    if (last && index < times.length) {
      const next = { x: points[index * 2], y: points[index * 2 + 1] };
      const span = times[index] - times[index - 1];
      const share = span > 0 ? (upTo - times[index - 1]) / span : 0;
      if (share > 0 && Math.abs(next.x - last.x) + Math.abs(next.y - last.y) <= REPLAY_GLIDE_MOST) {
        shown.push({ x: last.x + (next.x - last.x) * share, y: last.y + (next.y - last.y) * share });
      }
    }
    return shown;
  };
  return {
    route: walked(trail.points, trail.times),
    chase: memory?.chase ? walked(memory.chase.points, memory.chase.times) : [],
    done: elapsedMs >= REPLAY_MS,
  };
}

/**
 * A walk the replay draws, cut where it jumps (a door, another hunter), so
 * the dots never run straight across what was not walked.
 */
export function replayRuns(points: readonly ReplayPoint[]): ReplayPoint[][] {
  const runs: ReplayPoint[][] = [];
  points.forEach((point, index) => {
    const before = points[index - 1];
    if (!before || Math.abs(point.x - before.x) + Math.abs(point.y - before.y) > REPLAY_GLIDE_MOST) {
      runs.push([]);
    }
    runs[runs.length - 1].push(point);
  });
  return runs;
}
