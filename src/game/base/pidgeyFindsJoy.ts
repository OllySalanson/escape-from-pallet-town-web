import type { Direction, GridPosition } from '../movement/gridMovement';
import { saidBy } from './oakEscort';
import { SEND_OUT_OPEN_MS } from './partnerSendOut';

/**
 * Why OAK wanted a PIDGEY (`hub/pidgeyMission.ts`), and nobody says it.
 *
 * The town is under TEAM PLANET's cloud and everybody in it is lost. Home from
 * MISSION 1 the PIDGEY comes out of its ball in THE RAID ARENA, looks at whoever
 * caught it, and is off: down the runner and out of the door into the cloud. For a
 * second there is nothing. Then it is back, and somebody is running behind it. She
 * is JOY. It found her.
 *
 * So JOY is met before her MEDICINE BAG is ever heard of, and what she does first is
 * give: her very last POTION, on a team that has just been in its first fight. Then
 * she has nothing left, and says who took it. (Olly, 22 Dec 2026: "right at the
 * beginning when you start, you know nothing about Joy or a medicine bag".)
 *
 * The PIDGEY is the player's all along. It goes back in its ball, and it is on the
 * team for the next raid.
 *
 * Phaser-free: `pidgeyFindsJoyView.ts` draws it.
 */

/** Oak, as BLUE goes in ahead of the player, and again whenever there is still no PIDGEY. */
export const OAK_WANTS_A_PIDGEY = saidBy('OAK', "They've got a SPACESHIP. We need a PIDGEY!");

/** It stands and looks at whoever caught it, before it goes. */
export const LOOKS_UP_MS = 900;
/** And hops at them once, from when, for how long and how high in pixels. */
const HOPS = { atMs: 330, forMs: 260, high: 5 } as const;
/** Up off the floor. */
const TAKES_OFF_MS = 260;
/** Each tile of the way out, once it is going: quick, and slow enough to be seen to go. */
const FLIES_TILE_MS = 80;
/** The door has shut behind it, and there is nothing at all. */
export const QUIET_MS = 1_100;
/** JOY runs. */
export const JOY_STEP_MS = 120;
/** It is down before she is there. */
const LANDS_BEFORE_MS = 240;
/** How high it flies, in pixels. */
const FLIES_AT = 14;
const WING_MS = 90;
/** How far down the hall the view goes after it, in tiles, before it lets it go. */
const FOLLOWED_TILES = 1.5;

export interface PidgeyNow {
  /** The tile it is over, part-way between two of them as it flies. */
  readonly x: number;
  readonly y: number;
  /** How far off the floor, in pixels: its shadow stays on it. */
  readonly lift: number;
  readonly facing: Direction;
  readonly pose: 0 | 1;
  /** False while it is out in the cloud. */
  readonly seen: boolean;
}

/** Where it stands out of its ball and comes down again, how far down the hall it is out of sight, and how long JOY runs for. */
export interface PidgeyFlight {
  readonly from: GridPosition;
  /** The way to whoever caught it: side on, so it is a bird and not the back of one. */
  readonly looks: Direction;
  readonly outOfSightY: number;
  readonly joyRunsMs: number;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** When it is out of sight, from its ball being thrown. */
export const goneAtMs = ({ from, outOfSightY }: PidgeyFlight): number =>
  SEND_OUT_OPEN_MS + LOOKS_UP_MS + TAKES_OFF_MS + Math.max(0, outOfSightY - from.y) * FLIES_TILE_MS;

/** When JOY comes into the hall behind it. */
export const joyComesAtMs = (flight: PidgeyFlight): number => goneAtMs(flight) + QUIET_MS;

/** When it is on the floor again: a moment before she is there. */
export const landsAtMs = (flight: PidgeyFlight): number => joyComesAtMs(flight) + Math.max(1, flight.joyRunsMs - LANDS_BEFORE_MS);

/** Where it is, `ms` after its ball is thrown, or null while it is still in it. */
export function pidgeyAt(flight: PidgeyFlight, ms: number): PidgeyNow | null {
  const { from, looks, outOfSightY } = flight;
  const out = ms - SEND_OUT_OPEN_MS;
  if (out < 0) {
    return null;
  }
  const wing: 0 | 1 = Math.floor(ms / WING_MS) % 2 === 0 ? 0 : 1;
  const flying = out - LOOKS_UP_MS;
  if (flying < 0) {
    const hop = Math.round(HOPS.high * Math.sin(Math.PI * clamp01((out - HOPS.atMs) / HOPS.forMs)));
    return { ...from, lift: hop, facing: looks, pose: hop > 0 ? 1 : 0, seen: true };
  }
  if (ms < goneAtMs(flight)) {
    const up = clamp01(flying / TAKES_OFF_MS);
    return { x: from.x, y: from.y + Math.max(0, flying - TAKES_OFF_MS) / FLIES_TILE_MS, lift: Math.round(FLIES_AT * up), facing: 'down', pose: wing, seen: true };
  }
  const back = ms - joyComesAtMs(flight);
  if (back < 0) {
    return { x: from.x, y: outOfSightY, lift: FLIES_AT, facing: 'up', pose: wing, seen: false };
  }
  const share = clamp01(back / (landsAtMs(flight) - joyComesAtMs(flight)));
  if (share >= 1) {
    return { ...from, lift: 0, facing: looks, pose: 0, seen: true };
  }
  return {
    x: from.x,
    y: outOfSightY + (from.y - outOfSightY) * share,
    lift: Math.round(FLIES_AT * Math.min(1, (1 - share) * 4)),
    facing: 'up',
    pose: wing,
    seen: true,
  };
}

/** It jumps out of its skin, `ms` after what made it: up in a flap, and down where it was. */
const STARTLED = { forMs: 420, high: 9 } as const;

export function startledAt(standing: PidgeyNow, ms: number): PidgeyNow {
  const share = ms / STARTLED.forMs;
  return share <= 0 || share >= 1
    ? standing
    : { ...standing, lift: Math.round(STARTLED.high * Math.sin(Math.PI * share)), pose: Math.floor(ms / WING_MS) % 2 === 0 ? 1 : 0 };
}

/**
 * What the view is in close on (`closeUp.ts`), in tiles: the PIDGEY and whoever
 * caught it, a little of the way after it as it goes, and back up with it to where
 * JOY will stand.
 */
export function watchedAt(flight: PidgeyFlight, player: GridPosition, ms: number): { readonly x: number; readonly y: number } {
  const gone = (pidgeyAt(flight, ms)?.y ?? flight.from.y) - flight.from.y;
  return { x: player.x, y: (player.y + flight.from.y) / 2 + Math.min(FOLLOWED_TILES, Math.max(0, gone)) };
}

/** The first tile down the hall that is out of that view, which shows `tiles` of it from top to bottom. */
export const outOfTheCloseUp = (from: GridPosition, tiles: number): number => Math.ceil(from.y + FOLLOWED_TILES + tiles / 2) + 1;

/** What JOY says, a box at a time, and which of them her POTION goes with, which what was taken, and which where they went. */
export interface JoysWords {
  readonly lines: readonly string[];
  readonly potionAt: number | null;
  readonly takenAt: number;
  readonly wentAt: number;
}

/**
 * JOY, run in from the cloud: who she is, her last POTION if anybody needs it, and
 * what was taken, in the words she says at her own door. A save from before
 * MISSION 1 was a PIDGEY has none to have found her, and she says who she is.
 */
export function joysWords(facts: { readonly foundByPidgey: boolean; readonly hurt: boolean; readonly asks: readonly string[] }): JoysWords {
  const hello = facts.foundByPidgey ? "Your PIDGEY found me! I'm JOY!" : "There you are! I'm JOY!";
  const potion = facts.hurt ? ["You're hurt! Here, my very last POTION!"] : [];
  const lines = [hello, ...potion, ...facts.asks];
  return {
    lines: lines.map((line) => saidBy('JOY', line)),
    potionAt: facts.hurt ? 1 : null,
    takenAt: lines.length - facts.asks.length,
    wentAt: lines.length - 1,
  };
}
