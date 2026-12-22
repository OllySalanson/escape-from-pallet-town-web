import type { GridPosition } from '../movement/gridMovement';
import type { WirelessTone } from '../ui/oakWirelessArt';
import { stepCostAt, type StepCosts } from './mapStructure';

/**
 * The raid's compass: one small dial in the corner under the clock, and the
 * only thing on the raid screen that says which way to go.
 *
 * It replaced three things (the captain, 28 Nov 2026): the gold arrow beside
 * the player that led to the raid's prize, the green one that came back for the
 * way out in a raid's last thirty seconds, and the job chip in the top-left
 * that named the job and its heading. A compass says no words, and points
 * where the raid is going all raid long:
 *
 * - at the job's next place, while a job is carried and has a stop left;
 * - on a raid with no job, at whatever the gold arrow used to lead to - the
 *   stake, by the money on the way, or the next gym;
 * - at the nearest open way out once the job is done, the stake is taken or
 *   cannot go in, a hunter is after the player, or a minute is left.
 *
 * Which of the two it is doing is told by its whole look, not by its needle:
 * gold rim and needle to the job, green to the way out, and the needle spins
 * once round the dial at the moment it changes (`compassNeedlePoint`), so the
 * switch is seen with the eye on the road. What it is after is drawn beside
 * it (`CompassPicture`).
 *
 * **The player chooses what it hunts for** (the captain's pick of 3 Dec 2026):
 * tune Oak's wireless to a thing and put the set away, and the compass follows
 * that thing until it is got, gone, or something else is asked for
 * (`compassThing` in `objectives/oakWireless.ts`) - red to a hunter, who is
 * where not to go. Tuned to YOU, it goes back to the raid's own errand.
 *
 * Where it points is worked out by `WorldScene.raidWay`, the same decision the
 * arrow made, so Oak's wireless and the compass can never send a player two ways.
 * Everything here is Phaser-free and drawn by `ui/RaidHud.ts`.
 */

/** How many ways the needle can point: sixteen, the most a dial this small can draw as different pictures. */
export const COMPASS_POINTS = 16;

/**
 * Gold: to the job, the stake, the gym or anything else asked for. Green: to
 * a way out. Red: to a hunter the player asked Oak about - where not to go.
 */
export type CompassMode = 'job' | 'out' | 'hunter';

/**
 * What the compass is after, drawn beside the dial: an icon (`ui/icons.ts`),
 * somebody's face cut from their figure, or the pin of somebody not yet met.
 */
export type CompassPicture =
  | { readonly icon: string }
  | { readonly face: { readonly key: string; readonly frame: number; readonly headY: number } }
  | { readonly pin: WirelessTone };

/**
 * How long before 0:00 the compass turns to the way out, on every raid. Equal
 * to the clock's yellow (`RAID_CLOCK_CAUTION_MS`), so the clock thumps and the
 * needle swings on one frame: it was half a minute, with a box of Oak's at the
 * minute to say what the two of them now show (the captain, 22 Dec 2026).
 */
export const COMPASS_TURNS_OUT_MS = 60_000;

/**
 * And how long before it the compass goes back to nothing else, whatever the
 * player tunes Oak's wireless to: between the two, a thing asked for after the
 * minute has struck is still followed. Equal to the clock's red (`RAID_CLOCK_URGENT_MS`).
 */
export const COMPASS_HELD_OUT_MS = 30_000;

/**
 * Whether the compass has turned for the way out whatever else the raid is for:
 * in its last minute, and through the enrage, when little but getting out can
 * be done in the time left.
 */
export function compassLeaving(raid: { readonly remainingMs: number; readonly enraged: boolean }): boolean {
  return raid.enraged || raid.remainingMs <= COMPASS_TURNS_OUT_MS;
}

/** Whether it is past being asked for anything else (`COMPASS_HELD_OUT_MS`). */
export function compassHeldOut(raid: { readonly remainingMs: number; readonly enraged: boolean }): boolean {
  return raid.enraged || raid.remainingMs <= COMPASS_HELD_OUT_MS;
}

/**
 * The point of the dial nearest the way from one tile to another, 0 for north
 * and counting clockwise; null when they are the same tile. On the map, north
 * is up the screen.
 */
export function compassPoint(from: GridPosition, to: GridPosition): number | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) {
    return null;
  }
  const turn = Math.atan2(dx, -dy) / (Math.PI * 2);
  return ((Math.round(turn * COMPASS_POINTS) % COMPASS_POINTS) + COMPASS_POINTS) % COMPASS_POINTS;
}

/** How far ahead along the walk the needle looks: far enough to point round a corner, near enough to hold a bend. */
export const COMPASS_LOOK_AHEAD_STEPS = 6;

/**
 * The tile `steps` ahead along the walk to whatever a distance field was made
 * for (`stepDistances`, -1 where it cannot be walked to), or the last tile the
 * walk reaches downhill before then. A needle aimed straight at a job behind a
 * cliff points into the cliff; aimed a few steps along the walk it points
 * round it, and still points at the thing itself once that is near.
 *
 * Downhill keeps to the way it last went while that is still downhill, so a
 * walk across open ground goes in straight lines rather than a staircase.
 */
export function aheadAlongWalk(
  field: readonly Int32Array[],
  from: GridPosition,
  steps = COMPASS_LOOK_AHEAD_STEPS,
  /** What the field was grown over (`routeDistances`): a step goes onto the neighbour its own cost below. */
  costs?: StepCosts,
): GridPosition {
  const at = (tile: GridPosition): number => field[tile.y]?.[tile.x] ?? -1;
  let here = from;
  let heading: GridPosition | null = null;
  for (let step = 0; step < steps; step += 1) {
    const distance = at(here);
    if (distance <= 0) {
      break;
    }
    const ways: readonly GridPosition[] = heading
      ? [heading, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }]
      : [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
    const way = ways.find((option) => {
      const x = here.x + option.x;
      const y = here.y + option.y;
      return at({ x, y }) === distance - stepCostAt(costs, x, y);
    });
    if (!way) {
      // The walk goes on through a door or over a ledge here: this is as far as the field says.
      break;
    }
    here = { x: here.x + way.x, y: here.y + way.y };
    heading = way;
  }
  return here;
}

/** How long the needle's spin lasts when the compass changes what it points at. */
export const COMPASS_SWITCH_MS = 480;

/**
 * Which point the needle is drawn at, `sinceSwitchMs` after the compass last
 * changed from the job to the way out or back: one whole turn round the dial
 * in `COMPASS_SWITCH_MS`, a point at a time, landing on where it points. With
 * reduced motion, or long after, it is simply where it points.
 */
export function compassNeedlePoint(point: number, sinceSwitchMs: number | null, still = false): number {
  if (still || sinceSwitchMs === null || sinceSwitchMs < 0 || sinceSwitchMs >= COMPASS_SWITCH_MS) {
    return point;
  }
  const turned = Math.floor((sinceSwitchMs / COMPASS_SWITCH_MS) * COMPASS_POINTS);
  return (point + 1 + turned) % COMPASS_POINTS;
}

/** How long the needle rests on each point it swings through when the way it points moves. */
export const NEEDLE_SWING_MS = 45;

/**
 * The point the needle is drawn at `sinceMs` after where it points moved from
 * `from` to `to`. It swings there the short way round, a point every
 * `NEEDLE_SWING_MS`, and on a swing of more than one point it runs one past and
 * comes back, as a real needle does. Jumping straight across the dial, a turn
 * at a corner was a needle that was suddenly somewhere else, read only by
 * somebody who happened to be looking; swung, the eye is drawn to it and sees
 * which way it went. With reduced motion it is simply where it points.
 */
export function needleSwing(from: number, to: number, sinceMs: number, still = false): number {
  const turn = ((((to - from) % COMPASS_POINTS) + COMPASS_POINTS * 1.5) % COMPASS_POINTS) - COMPASS_POINTS / 2;
  if (still || turn === 0 || sinceMs < 0) {
    return to;
  }
  const way = Math.sign(turn);
  const points = Math.abs(turn);
  // Every point on the way, then a moment past it for a swing of two or more.
  const stops = [...Array.from({ length: points }, (_, index) => from + way * (index + 1)), ...(points > 1 ? [to + way, to + way] : [])];
  const at = Math.floor(sinceMs / NEEDLE_SWING_MS);
  const point = at < stops.length ? stops[at] : to;
  return ((point % COMPASS_POINTS) + COMPASS_POINTS) % COMPASS_POINTS;
}

/**
 * The needle as it swings: told where to point each frame, it says which point
 * to draw (`needleSwing`), starting each new swing from wherever it is drawn
 * now, so a second turn half-way through the first carries on from the middle
 * rather than going back to begin again.
 */
export class CompassNeedle {
  private from: number | null = null;
  private to: number | null = null;
  private movedAtMs = 0;
  private shown: number | null = null;

  /** The point to draw at `nowMs`, pointing at `point`; null with no needle. */
  public aim(point: number | null, nowMs: number, still = false): number | null {
    if (point === null || this.to === null || this.shown === null) {
      this.hold(point);
      return point;
    }
    if (point !== this.to) {
      this.from = this.shown;
      this.to = point;
      this.movedAtMs = nowMs;
    }
    this.shown = needleSwing(this.from ?? point, point, nowMs - this.movedAtMs, still);
    return this.shown;
  }

  /** Stands the needle at `point` with no swing: drawn by the switch's spin, or with nothing to point at. */
  public hold(point: number | null): void {
    this.from = point;
    this.to = point;
    this.shown = point;
  }
}

/** What the compass shows this frame (`ui/RaidHud.ts` draws it). */
export interface CompassView {
  readonly mode: CompassMode;
  /** The point the needle is drawn at; null for a needle-less dial, stood on the very tile. */
  readonly point: number | null;
  /** True for the first moments after a switch: the rim is drawn lit (`COMPASS_FLASH_MS`). */
  readonly flash?: boolean;
  /** What it is after, beside the dial, so the needle is never to nobody knows what. */
  readonly picture?: CompassPicture;
}

/** How long the rim is drawn lit after a switch. */
export const COMPASS_FLASH_MS = 160;

/** The dial's size in game pixels: a square this many across, the clock's height or a little under. */
export const COMPASS_SIZE = 17;

/** What each of the dial's pixels is, by what it is part of (`compassPixels`). */
export type CompassInk = 'line' | 'rim' | 'face' | 'tick' | 'head' | 'tail' | 'pin';

/**
 * The dial as pixels - its line, rim, face, four ticks and the needle at
 * `point` - each pixel named by what it is, so the picture is held by a test
 * rather than by eye and coloured by whoever draws it.
 */
export function compassPixels(point: number | null): readonly CompassPixel[] {
  const key = point ?? -1;
  const known = DRAWN.get(key);
  if (known) {
    return known;
  }
  const drawn = drawCompass(point);
  DRAWN.set(key, drawn);
  return drawn;
}

/** One pixel of the dial. */
export interface CompassPixel {
  readonly x: number;
  readonly y: number;
  readonly ink: CompassInk;
}

/** The seventeen pictures (sixteen points and none), drawn once each: the HUD asks every frame. */
const DRAWN = new Map<number, readonly CompassPixel[]>();

function drawCompass(point: number | null): readonly CompassPixel[] {
  const middle = (COMPASS_SIZE - 1) / 2;
  const cells = new Map<string, { x: number; y: number; ink: CompassInk }>();
  const put = (x: number, y: number, ink: CompassInk): void => {
    cells.set(`${x},${y}`, { x, y, ink });
  };
  for (let y = 0; y < COMPASS_SIZE; y += 1) {
    for (let x = 0; x < COMPASS_SIZE; x += 1) {
      const reach = Math.hypot(x - middle, y - middle);
      if (reach <= middle + 0.5) {
        put(x, y, reach > middle - 0.5 ? 'line' : reach > middle - 1.6 ? 'rim' : 'face');
      }
    }
  }
  // North, east, south and west, just inside the rim.
  const tick = Math.round(middle - 2);
  put(middle, middle - tick, 'tick');
  put(middle + tick, middle, 'tick');
  put(middle, middle + tick, 'tick');
  put(middle - tick, middle, 'tick');
  if (point !== null) {
    const angle = (point / COMPASS_POINTS) * Math.PI * 2;
    const ahead = { x: Math.sin(angle), y: -Math.cos(angle) };
    const across = { x: -ahead.y, y: ahead.x };
    // The tail first, so the head is drawn over it where they meet.
    for (let along = 1; along <= 3; along += 1) {
      put(Math.round(middle - ahead.x * along), Math.round(middle - ahead.y * along), 'tail');
    }
    // A head three pixels wide at the middle, narrowing to one at its tip.
    const length = middle - 2.5;
    for (let along = 0; along <= length; along += 0.5) {
      const half = along < length * 0.45 ? 1 : 0;
      for (let side = -half; side <= half; side += 1) {
        put(Math.round(middle + ahead.x * along + across.x * side * 0.9), Math.round(middle + ahead.y * along + across.y * side * 0.9), 'head');
      }
    }
  }
  put(middle, middle, 'pin');
  return [...cells.values()];
}
