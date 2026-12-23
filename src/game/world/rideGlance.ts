import { RIDE_ARRIVAL_MS } from './exitVehicles';

/**
 * Oak's "The bike's coming to WESTWARD ROAD!", shown as it is said. Five
 * fresh players of 15 Dec 2026 got JOY's MEDICINE BAG, read the line and did
 * not know the bike was the way home - "What bike? Do I still take the bag to
 * JOY?", "Where is WESTWARD ROAD?" - and every one of them got home only by
 * following the needle, and two found the raid had ended under them. The bike
 * named was nowhere on the screen: it comes in the first time its way out is
 * seen (`ExitVehicleSprite`), and WESTWARD ROAD is a long walk from the bag.
 *
 * So while Oak's box is up, the view glides from the player to the way out he
 * named, the ride comes in there out of the cloud with its bell, the view
 * holds on it a moment and glides back, and only then can the box be moved
 * on. No new words: his line is the same, and what it names is on the screen
 * while it is read. It is the cloud glance's move (the harbour's, 12 Dec
 * 2026) taken to the raid, and it runs itself, so the raid's clock stands
 * still for it (`WorldScene.advanceRunClock`).
 *
 * Phaser-free: `WorldScene` asks `rideGlanceFrame` once a frame and centres
 * its camera on the answer.
 */

type Point = { readonly x: number; readonly y: number };
type Rect = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

/** The quickest glide out or back, for a way out just off the screen. */
export const RIDE_GLANCE_LEAST_TRAVEL_MS = 500;
/** The slowest, for one across the vale: never a whip, never a crawl. */
export const RIDE_GLANCE_MOST_TRAVEL_MS = 1_000;
/** Held on the way out: the ride's coming in, and a moment to see it standing there. */
export const RIDE_GLANCE_HOLD_MS = RIDE_ARRIVAL_MS + 700;

/** How long the view takes to glide `distance` pixels, each way. */
export function rideGlanceTravelMs(distance: number): number {
  return Math.round(Math.min(RIDE_GLANCE_MOST_TRAVEL_MS, Math.max(RIDE_GLANCE_LEAST_TRAVEL_MS, 350 + distance / 2)));
}

/** The whole of it, out, held and back. */
export function rideGlanceMs(travelMs: number): number {
  return travelMs + RIDE_GLANCE_HOLD_MS + travelMs;
}

/**
 * Whether the line is shown: a ride on its way, in the same place of the map
 * as the player (a building's own room has no way out of the vale in it), to
 * somebody no ride has taken home yet, who has not asked for less motion, when the view would move a
 * good way to stand over it - more than a quarter of the screen. Not only one
 * off the screen: at a laptop's window the bike on WESTWARD ROAD stood at the
 * screen's edge, small and half in the cloud, and Bev walked onto it without
 * seeing it was the way home (usability retest, 15 Dec 2026).
 *
 * Once they have ridden home they know what a bike is for, and the green arrow
 * shows the way to it: three seconds with nothing to press, every raid, for
 * somebody who had seen it (the judge of the first ten minutes, 22 Dec 2026).
 */
export function glancesAtTheRide(ride: {
  readonly coming: boolean;
  /** How far the view would move to stand over the ride (`rideGlanceTarget`), in world pixels. */
  readonly distance: number;
  /** The view, in world pixels. */
  readonly view: { readonly width: number; readonly height: number };
  readonly samePlace: boolean;
  /** Whether a ride has taken them home before. */
  readonly riddenBefore: boolean;
  readonly still: boolean;
}): boolean {
  return !ride.riddenBefore && ride.coming && ride.distance > Math.min(ride.view.width, ride.view.height) / 4 && ride.samePlace && !ride.still;
}

/**
 * Where the view rests to look at a ride: its middle, kept inside the
 * camera's bounds so the glide ends where the camera can stand - at the map's
 * own edge, where WESTWARD ROAD is, the camera stops short of the middle.
 */
export function rideGlanceTarget(ride: Rect, view: { readonly width: number; readonly height: number }, bounds: Rect): Point {
  const along = (middle: number, start: number, length: number, seen: number): number =>
    length <= seen ? Math.round(start + length / 2) : Math.round(Math.min(start + length - seen / 2, Math.max(start + seen / 2, middle)));
  return {
    x: along(ride.x + ride.width / 2, bounds.x, bounds.width, view.width),
    y: along(ride.y + ride.height / 2, bounds.y, bounds.height, view.height),
  };
}

/** Eased off and eased in, 0 to 1. */
function eased(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5 ? 4 * clamped * clamped * clamped : 1 - (-2 * clamped + 2) ** 3 / 2;
}

export type RideGlancePhase = 'out' | 'held' | 'back';

export interface RideGlanceFrame {
  /** The middle of the camera's view this frame, in whole map pixels. */
  readonly view: Point;
  /** Going, held on the ride (which comes in as this starts), or coming back. */
  readonly phase: RideGlancePhase;
  /** Whether the view is back where it left from, and the box may be moved on. */
  readonly done: boolean;
}

/**
 * The glance `ms` in, from the view `from` to `to` and back. It comes back to
 * exactly the view it left, so the frame after it is the frame before.
 */
export function rideGlanceFrame(ms: number, from: Point, to: Point, travelMs: number): RideGlanceFrame {
  const phase: RideGlancePhase = ms < travelMs ? 'out' : ms < travelMs + RIDE_GLANCE_HOLD_MS ? 'held' : 'back';
  const share = phase === 'out' ? eased(ms / travelMs) : phase === 'held' ? 1 : 1 - eased((ms - travelMs - RIDE_GLANCE_HOLD_MS) / travelMs);
  return {
    view: { x: Math.round(from.x + (to.x - from.x) * share), y: Math.round(from.y + (to.y - from.y) * share) },
    phase,
    done: ms >= rideGlanceMs(travelMs),
  };
}
