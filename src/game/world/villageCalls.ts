import type { GridPosition } from '../movement/gridMovement';

/**
 * Somebody calling out as a raid goes past.
 *
 * The harbour is full of people because other players' phrases go by over their
 * heads (`harbour/harbourPhrases.ts`). A raid map has no other players, so a
 * village says its own: a person may have a few short `calls`, and now and then
 * the nearest of them with something to say says it, in the same bubble, without
 * asking anything of the player. It stops the street being a row of statues
 * until spoken to, and it is how a village lets slip where things are.
 *
 * One at a time, never the same person twice running while somebody else is in
 * earshot, and nothing while anything is on screen to read. And nothing twice:
 * most have one thing to say, and said every eight seconds it made parrots of a
 * whole street - "Mind your backs!" nine times in ninety seconds (two new
 * players, 22 Dec 2026). What has been said this raid, by anybody, is not said
 * again until its speaker has nothing left to say and has long been quiet
 * (`ALL_SAID_REST_MS`), so a street says its piece and settles. Like a beat it runs
 * off the frame and `Math.random`, so it costs the raid no clock and a seed
 * plays the same raid whatever the street happens to be saying.
 */

/** How far off a person can be heard, in tiles: about half a screen. */
export const CALL_REACH_TILES = 9;
/**
 * How near a ride home a person stands to say nothing while the compass is
 * taking the player to it, in tiles. What they call is for somebody passing:
 * "Nothing here. Keep walking." over the end of the way home told a newcomer
 * they had come to the wrong place (the non-gamer playtest, 22 Dec 2026), and
 * at LOW WATER STAIR it is "Not yet. Not yet." beside a boat that has come in.
 */
export const QUIET_BY_THE_RIDE_TILES = 5;
/** How long a call stays up. */
export const CALL_SHOWN_MS = 2600;
/** The least time between two calls; the most is twice it. */
export const CALL_EVERY_MS = 2800;
/** How long somebody who has said all they have to say keeps quiet before they start again. */
export const ALL_SAID_REST_MS = 120_000;
/** The longest a call may be, which is what keeps a bubble inside a screen. */
export const MAX_CALL_LENGTH = 30;

export interface Caller {
  readonly id: string;
  /** Tiles from the player, as the crow flies. */
  readonly distance: number;
  readonly calls: readonly string[];
}

export interface CallState {
  readonly saying: { readonly id: string; readonly words: string; readonly leftMs: number } | null;
  readonly untilNextMs: number;
  readonly lastId: string | null;
  /** What the street has said this raid, by the words, and when each was last said on the raid's own clock. */
  readonly said?: Readonly<Record<string, number>>;
}

export const NO_CALL: CallState = { saying: null, untilNextMs: CALL_EVERY_MS / 2, lastId: null };

export interface AdvanceCallOptions {
  readonly deltaMs: number;
  /** The raid's clock, which what was said is remembered by. */
  readonly nowMs: number;
  /** True while anything is on screen to read: a bubble under a dialogue box is noise. */
  readonly frozen: boolean;
  readonly callers: readonly Caller[];
  readonly random: () => number;
  /**
   * Which landing of the save's this is. Somebody with a few things to say
   * says them in turn, starting one further on every raid: THE HERON HIDE's
   * landing came up ten times in fourteen missions, and "Your dinner is cold!"
   * was the first thing heard at nine of them (a veteran, 22 Dec 2026).
   */
  readonly landing?: number;
}

/** Whether a person keeps quiet, stood by the ride home the compass is taking the player to - if it is taking them to one. */
export function quietByTheRide(person: GridPosition, wayHome: GridPosition | undefined): boolean {
  return wayHome !== undefined && Math.hypot(person.x - wayHome.x, person.y - wayHome.y) <= QUIET_BY_THE_RIDE_TILES;
}

/**
 * What somebody would say now: the first of their calls nobody has said this
 * raid, in turn from this landing's; or, all of them said and a long quiet
 * since, the one said longest ago. Undefined is somebody with nothing to add.
 */
function nextWords(calls: readonly string[], landing: number, said: Readonly<Record<string, number>>, nowMs: number): string | undefined {
  const inTurn = calls.map((_, index) => calls[(landing + index) % calls.length]);
  const fresh = inTurn.find((words) => said[words] === undefined);
  if (fresh !== undefined || inTurn.length === 0) {
    return fresh;
  }
  const [oldest] = [...inTurn].sort((one, other) => said[one] - said[other]);
  const latest = Math.max(...inTurn.map((words) => said[words]));
  return nowMs - latest >= ALL_SAID_REST_MS ? oldest : undefined;
}

export function advanceCalls(state: CallState, options: AdvanceCallOptions): CallState {
  const { deltaMs, nowMs, frozen, callers, random, landing = 0 } = options;
  if (frozen) {
    return { ...state, saying: null };
  }
  if (state.saying) {
    const leftMs = state.saying.leftMs - deltaMs;
    // Somebody who has gone out of earshot has stopped talking to you.
    const stillThere = callers.some((caller) => caller.id === state.saying?.id && caller.distance <= CALL_REACH_TILES);
    return leftMs > 0 && stillThere
      ? { ...state, saying: { ...state.saying, leftMs } }
      : { ...state, saying: null, untilNextMs: CALL_EVERY_MS + random() * CALL_EVERY_MS };
  }
  const untilNextMs = state.untilNextMs - deltaMs;
  if (untilNextMs > 0) {
    return { ...state, untilNextMs };
  }
  const said = state.said ?? {};
  const inEarshot = callers.flatMap((caller) => {
    const words = caller.distance <= CALL_REACH_TILES ? nextWords(caller.calls, landing, said, nowMs) : undefined;
    return words === undefined ? [] : [{ id: caller.id, distance: caller.distance, words }];
  });
  const others = inEarshot.filter((caller) => caller.id !== state.lastId);
  const speaker = [...(others.length > 0 ? others : inEarshot)].sort((a, b) => a.distance - b.distance)[0];
  if (!speaker) {
    // Nobody about, or nobody with anything to add: listen again shortly rather than saving one up for the next street.
    return { ...state, untilNextMs: CALL_EVERY_MS / 2 };
  }
  return {
    saying: { id: speaker.id, words: speaker.words, leftMs: CALL_SHOWN_MS },
    untilNextMs: 0,
    lastId: speaker.id,
    said: { ...said, [speaker.words]: nowMs },
  };
}

/**
 * The call being said, put away with no room on the screen for it. One that was
 * never up at all has not been said, and its speaker says it when there is room.
 */
export function unsaid(state: CallState): CallState {
  const { saying, said = {} } = state;
  const neverUp = saying?.leftMs === CALL_SHOWN_MS ? saying.words : undefined;
  return {
    ...state,
    saying: null,
    untilNextMs: CALL_EVERY_MS / 2,
    said: Object.fromEntries(Object.entries(said).filter(([words]) => words !== neverUp)),
  };
}
