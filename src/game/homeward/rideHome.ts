import { placesBeside } from '../base/overTheShoulder';
import type { ExitVehicle } from '../world/exitVehicles';

/**
 * The ride home (Olly, 22 Dec 2026: "The over shoulder wear is really good
 * because it makes the game really pop and feel really cool"): the other half of
 * the jump. A raid got out of leaves the map as the jump goes down to it. The
 * view comes down off the map to behind the player and the team as they ride
 * out between the last trees of the valley, the sea opens in front of them, and
 * across it is home - the player's own harbour, standing as they have built and
 * woken it - with one more light coming on in it for each thing they bring.
 *
 * Nothing is asked and nothing is said. The raid is over and written down before
 * it begins, so it costs no clock; any key or press ends it; and it is short
 * after the first few (`rideHomeMs`). This is where everything in it is, as
 * numbers of the time and the screen's size; `homewardTown.ts` stands the town
 * up, `homewardPaint.ts` paints it and `scenes/RideHomeScene.ts` plays it.
 * Phaser-free.
 */

/** How long it is the first few times, and every time after. */
export const RIDE_HOME_MS = 2_500;
export const RIDE_HOME_AGAIN_MS = 1_300;
/** How many homecomings see it at its longest. */
const LONG_HOMECOMINGS = 3;
/** On the map before it: the ride starts to go, under the flash, and the view leaves with it. */
export const ABOARD_MS = 260;

/** How long it is for a player who has come home this many times before. */
export const rideHomeMs = (homecomings: number): number => (homecomings < LONG_HOMECOMINGS ? RIDE_HOME_MS : RIDE_HOME_AGAIN_MS);

const unit = (value: number): number => Math.max(0, Math.min(1, value));
const eased = (t: number): number => t * t * (3 - 2 * t);

/** How far off home is as the view comes down behind them, and as it ends, in pixels of the harbour. */
const AWAY_AT_FIRST = 2_600;
const AWAY_AT_LAST = 400;
/** How fast the way goes by under them, in the same pixels a millisecond. */
const SPEED = 0.52;
/** How much of it is the view coming down off the map. */
const COMES_DOWN_SHARE = 0.17;
/** How far the last of the valley's trees are ahead of them as it begins. */
const VALLEY_ENDS = 470;

/** How high over the way the view rides, by what they ride: a bird is the only one that leaves the sea. */
const RIDES_AT: Readonly<Record<ExitVehicle, number>> = { bike: 30, minecart: 34, boat: 30, bird: 62 };
/** Where the sky ends once the view is behind them, down the screen. */
export const HOME_HORIZON = 0.47;
/** The view as it leaves the map: over them, looking down. */
const OVERHEAD = { high: 122, horizon: -0.34 } as const;

export interface RideHomeFrame {
  /** How far the view has come down behind them, 0 on the map to 1 at their backs. */
  readonly down: number;
  /** How far ahead home is, and how high the view is over the way to it. */
  readonly away: number;
  readonly high: number;
  /** The row of the screen the sea runs away to, which is over its top while the view looks down. */
  readonly horizon: number;
  /** How much of the way has gone by under them. */
  readonly gone: number;
  /** How far ahead the valley ends: behind them once it is under nothing. */
  readonly valley: number;
}

/** Where the view and home are, so long into a ride home of `lengthMs`. */
export function rideHomeAt(ms: number, lengthMs: number, ride: ExitVehicle, height: number): RideHomeFrame {
  const t = unit(ms / lengthMs);
  const down = eased(unit(t / COMES_DOWN_SHARE));
  // They come out of the valley as fast as they ever go, and slow as home fills the screen.
  const near = 1 - (1 - t) ** 1.8;
  const gone = SPEED * RIDE_HOME_MS * (t - 0.25 * t ** 3);
  return {
    down,
    away: AWAY_AT_FIRST * (AWAY_AT_LAST / AWAY_AT_FIRST) ** near,
    high: OVERHEAD.high + (RIDES_AT[ride] - OVERHEAD.high) * down,
    horizon: Math.round(height * (OVERHEAD.horizon + (HOME_HORIZON - OVERHEAD.horizon) * down)),
    gone,
    valley: VALLEY_ENDS - gone,
  };
}

// -- who is riding ----------------------------------------------------------------

/** Where one of the team is, going home: so far off the middle, this big, and how far down between the horizon and the foot of the screen they stand. */
export interface HomePlace {
  readonly x: number;
  readonly scale: 1 | 2 | 3;
  readonly down: number;
}

/**
 * Where each of `count` goes, in the order they come: the partner at the player's
 * left and the next at their right, near enough to touch, and the rest out in
 * front of them, running ahead. Nobody stands in front of the town. In a mine
 * cart nobody can run ahead, so they stand along it; and birds fly in a V.
 */
export function placesHome(count: number, ride: ExitVehicle): readonly HomePlace[] {
  if (ride === 'minecart') {
    return placesBeside(count).map((x) => ({ x, scale: 3, down: 1 }));
  }
  const flying = ride === 'bird';
  const rows: readonly HomePlace[] = flying
    ? [{ x: 92, scale: 2, down: 0.7 }, { x: 52, scale: 1, down: 0.26 }, { x: 128, scale: 1, down: 0.42 }]
    : [{ x: 50, scale: 3, down: 1 }, { x: 94, scale: 2, down: 2 / 3 }, { x: 42, scale: 1, down: 1 / 3 }];
  return Array.from({ length: count }, (_, order) => {
    const row = rows[Math.min(rows.length - 1, Math.floor(order / 2))];
    return { ...row, x: order % 2 === 0 ? -row.x : row.x };
  });
}

/** How high somebody of the team is off the ground, in their own pixels: they run, and jump for a light as it comes on, a different one each time. */
export function hopsHome(ms: number, order: number, count: number, lights: readonly number[]): number {
  const run = Math.floor(ms / 110) % 2 === order % 2 ? 1 : 0;
  const light = lights.findIndex((at, each) => each % Math.max(1, count) === order && ms >= at && ms < at + HOP_MS);
  if (light < 0) {
    return run;
  }
  const t = (ms - lights[light]) / HOP_MS;
  return Math.max(run, Math.round(4 * t * (1 - t) * HOP_HIGH));
}

const HOP_MS = 300;
const HOP_HIGH = 8;

// -- the lights ---------------------------------------------------------------------

/** How long a thing takes to fly from the pack to the window it lights. */
export const FLIES_MS = 340;

/** Where a thing is on its way from the pack to its window, and how big, or null while it is in neither: thrown up, and in over the water. */
export function thingFlies(
  ms: number,
  lands: number,
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
): { readonly x: number; readonly y: number; readonly scale: number } | null {
  const t = (ms - (lands - FLIES_MS)) / FLIES_MS;
  if (t < 0 || t >= 1) {
    return null;
  }
  const across = t * (2 - t);
  return {
    x: Math.round(mix(from.x, to.x, across)),
    y: Math.round(mix(from.y, to.y, across) - 4 * t * (1 - t) * 34),
    scale: mix(1.5, 0.35, across),
  };
}

const mix = (a: number, b: number, share: number): number => a + (b - a) * share;

/** When the first and the last of the lights come on. */
const FIRST_LIGHT = 0.44;
const LAST_LIGHT = 0.86;
/** As many as come on one at a time: more things than that share the last. */
export const MOST_LIGHTS = 6;

/** How many lights a haul of this many things brings on. */
export const lightsFor = (things: number): number => Math.min(MOST_LIGHTS, Math.max(0, things));

/** When each of `count` lights comes on, in a ride of `lengthMs`. */
export function lightsComeOn(count: number, lengthMs: number): readonly number[] {
  return Array.from({ length: count }, (_, order) =>
    Math.round(lengthMs * (count === 1 ? LAST_LIGHT - 0.12 : FIRST_LIGHT + ((LAST_LIGHT - FIRST_LIGHT) * order) / (count - 1))),
  );
}
