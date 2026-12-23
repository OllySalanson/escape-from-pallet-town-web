/**
 * A piece of the treasure map going up on THE CHART ROOM's board. It was YES,
 * the room cut to black, and there it was on the wall behind a line saying so.
 *
 * Now it goes up out of the player's own hands, slaps flat on the baize where
 * it fits, and a pin goes in. And with the last of the four up, as MARLOW says
 * it is whole, the red line runs: a spark sets off from the landing, down the
 * steps in the cliff and round the bay the way it is really walked, and when it
 * gets there the X comes up off the paper and stamps itself down. The frame
 * turns to gold from there, and MARLOW jumps for joy.
 *
 * The room is never left, so nothing is told that is seen. A press while a
 * piece is going up has it up at once; the line runs behind his words and holds
 * nobody. With less motion asked for the piece is simply there. Pure:
 * `ui/ChartPinned.ts` draws it, in the board's own pixels. `CHART_PINNED` false
 * is the cut there was.
 */
export const CHART_PINNED: boolean = true;

/** Up off the player's hands and over its place. */
const GOES_UP_MS = 250;
/** Flat on the baize. */
export const SLAPS_MS = 340;
/** The pin is in it. */
export const PIN_MS = 490;
const PIN_COMES_MS = 110;
/** And MARLOW has something to say about it. */
export const PINNED_MS = 690;

const clamp = (value: number): number => Math.min(1, Math.max(0, value));
const between = (from: number, to: number, share: number): number => from + (to - from) * share;

export interface PieceGoingUp {
  /** From the player's hands (0) to its own place on the board (1). */
  readonly along: number;
  /** Over the straight way there, in pixels. */
  readonly over: number;
  readonly scale: number;
  /** Clockwise, in radians. */
  readonly turn: number;
  /** How far off the board it is: where its shadow falls, down and to the right. */
  readonly off: number;
}

/** Small in the hands, bigger than it is as it comes over its place, and down on it. */
export function pieceAt(ms: number): PieceGoingUp {
  if (ms >= SLAPS_MS) {
    return { along: 1, over: 0, scale: 1, turn: 0, off: 0 };
  }
  if (ms < GOES_UP_MS) {
    const share = clamp(ms / GOES_UP_MS);
    const along = 1 - (1 - share) ** 2;
    return { along, over: 12 * Math.sin(Math.PI * share), scale: between(0.2, 1.2, along), turn: between(-0.5, 0.09, along), off: 7 * along };
  }
  const down = ((ms - GOES_UP_MS) / (SLAPS_MS - GOES_UP_MS)) ** 2;
  return { along: 1, over: 0, scale: between(1.2, 1, down), turn: between(0.09, 0, down), off: 7 * (1 - down) };
}

/** How many times its size the pin is, coming at the board from in front of it, or null when it is not on its way. */
export function pinAt(ms: number): number | null {
  const comes = ms - (PIN_MS - PIN_COMES_MS);
  return comes < 0 || ms >= PIN_MS ? null : between(8, 1, (comes / PIN_COMES_MS) ** 1.5);
}

export interface Fleck {
  readonly x: number;
  readonly y: number;
}

/** Which way the baize's fluff goes as the pin goes in. */
const FLECK_WAYS = [[-1, -0.7], [0.9, -1], [1.2, 0.2], [-1.1, 0.4], [0.2, -1.3]] as const;
const FLECKS_MS = 220;

/** The fluff, from the pin. */
export function flecksAt(ms: number): readonly Fleck[] {
  const since = ms - PIN_MS;
  if (since < 0 || since >= FLECKS_MS) {
    return [];
  }
  const share = since / FLECKS_MS;
  const out = 3 + 6 * (1 - (1 - share) ** 2);
  return FLECK_WAYS.map(([x, y]) => ({ x: Math.round(x * out) + 0, y: Math.round(y * out + 5 * share * share) + 0 }));
}

// -- the view -----------------------------------------------------------------

/** The view is two thirds of the way to where it is going in this long. */
const LOOKS_MS = 55;

/** How far up the view goes, in the room's own pixels. */
export interface BoardLook {
  /** For the whole of the board to be in it, as a piece goes up: stood before it on a wide window, its top is off the screen. */
  readonly whole: number;
  /** While it is talked about: no further than keeps the words along the foot of the screen off the player. */
  readonly talking: number;
}

export function boardLook({ viewTop, boardTop, feet, boxTop }: { readonly viewTop: number; readonly boardTop: number; readonly feet: number; readonly boxTop: number }): BoardLook {
  const whole = Math.max(0, Math.floor(viewTop - boardTop));
  return { whole, talking: Math.max(0, Math.min(whole, Math.floor(boxTop - feet - 1))) };
}

/** Where the view is, `ms` nearer to where it is going. */
export function looksTowards(look: number, target: number, ms: number): number {
  const next = target + (look - target) * Math.exp(-ms / LOOKS_MS);
  return Math.abs(next - target) < 0.5 ? target : next;
}

// -- the line -----------------------------------------------------------------

/** The spark is at the X. */
export const LINE_RUNS_MS = 1_050;
/** The X is as far up off the paper as it comes. */
const CROSS_UP_MS = LINE_RUNS_MS + 170;
const CROSS_FALLS_MS = CROSS_UP_MS + 130;
/** And down. */
export const CROSS_LANDS_MS = CROSS_FALLS_MS + 90;
const GILDS_MS = 480;
export const LINE_RUN_MS = CROSS_LANDS_MS + GILDS_MS + 120;
/** How much bigger the X is up there: whole pixels of it, always. */
const CROSS_BIG = 4;
/** How far behind the spark the line is still lit, in steps of the walk. */
const TAIL = 14;
const FLASH_MS = 360;
const HOP_MS = 200;
const HOPS = 2;
const HOP_PX = 5;

export interface LineRunning {
  /** How far along the walk the spark is, of `steps`, or null when there is none. */
  readonly spark: number | null;
  /** The X up off the paper: how many times its size, and how far up. */
  readonly cross: { readonly scale: number; readonly up: number } | null;
  /** The whole line lit, as the X lands: 1 to 0. */
  readonly flash: number;
  /** How much of the frame is gold, from the corner by the X round to the one across from it. */
  readonly gilt: number;
  /** MARLOW, off the floor, in pixels. */
  readonly hop: number;
}

export function lineAt(ms: number, steps: number): LineRunning {
  const run = clamp(ms / LINE_RUNS_MS);
  const landed = ms - CROSS_LANDS_MS;
  const cross = (): LineRunning['cross'] => {
    if (ms < LINE_RUNS_MS || landed >= 0) {
      return null;
    }
    const up = ms < CROSS_UP_MS ? Math.sin((Math.PI / 2) * clamp((ms - LINE_RUNS_MS) / (CROSS_UP_MS - LINE_RUNS_MS))) : ms < CROSS_FALLS_MS ? 1 : 1 - ((ms - CROSS_FALLS_MS) / (CROSS_LANDS_MS - CROSS_FALLS_MS)) ** 2;
    return { scale: Math.max(1, Math.round(CROSS_BIG * up)), up: Math.round(6 * up) + 0 };
  };
  return {
    // Off slowly, and faster all the way down.
    spark: ms >= 0 && ms < LINE_RUNS_MS ? (steps - 1) * (0.45 * run + 0.55 * run * run) : null,
    cross: cross(),
    flash: landed < 0 ? 0 : clamp(1 - landed / FLASH_MS),
    gilt: clamp(landed / GILDS_MS),
    hop: landed < 0 || landed >= HOPS * HOP_MS ? 0 : Math.round(HOP_PX * Math.sin((Math.PI * (landed % HOP_MS)) / HOP_MS)) + 0,
  };
}

/** How hot the line is at one step of it: 1 under the spark, cooling behind it, 0 before it has been. */
export function heatAt(step: number, running: LineRunning): number {
  const behind = running.spark === null ? Number.POSITIVE_INFINITY : running.spark - step;
  return Math.max(running.flash, behind < 0 ? 0 : clamp(1 - behind / TAIL));
}
