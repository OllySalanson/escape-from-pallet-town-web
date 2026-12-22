import type { CloudBankId } from './harbourCloud';

/**
 * TEAM PLANET's flags over THE HARBOUR: one on every place still under the
 * portal's cloud, black with their gold P, and down it comes as the thing a
 * mission brought home lifts that place's cloud.
 *
 * The cloud says a place is shut and never said who shut it: ten fresh players
 * in two tests, asked what the cloud was, said weather or fog of war (the
 * captain, 22 Dec 2026: the story first, the villains TEAM PLANET). A flag
 * says it with no words, on every one of them at once, and its fall is what
 * bringing a thing home does to TEAM PLANET. The town's last cloud takes the
 * last flag with it.
 *
 * Phaser-free, as `harbourCloud.ts` is; `planetFlagsView.ts` draws them.
 */

/**
 * Where each flag's pole stands, in tiles, its foot in the cloud on the roof
 * or the ground it was planted in: every bank has one, or this does not compile.
 * Joy's is at the avenue's end of her roof, in sight from the avenue's foot on
 * the smallest upright phone, pole and all, where the first one falls.
 */
export const PLANET_FLAGS: Readonly<Record<CloudBankId, { readonly x: number; readonly y: number }>> = {
  center: { x: 20.9, y: 32.2 },
  bolthole: { x: 37.2, y: 32.4 },
  lab: { x: 5.5, y: 33 },
  workshop: { x: 12.3, y: 32.8 },
  cove: { x: 57, y: 40 },
  bills: { x: 15, y: 40.4 },
  boutique: { x: 50.4, y: 39.4 },
  green: { x: 58, y: 35 },
  library: { x: 57, y: 27.6 },
  'day-care': { x: 50, y: 33.6 },
  'long-pier': { x: 30, y: 48 },
  'battle-arena': { x: 70, y: 30.4 },
  'game-corner': { x: 88, y: 29.6 },
  promenade: { x: 108, y: 35 },
};

/** The flag on `team-planet.png`, in four pictures of a wind, its pole down the left. */
export const FLAG_PICTURE = { x: 14, y: 0, width: 26, height: 32, count: 4, poleX: 1.5 } as const;
const WIND_MS = 170;

/** Which picture of the wind a flag is in, each a beat off the next one along. */
export const flagPicture = (index: number, ms: number): number => (Math.floor(ms / WIND_MS) + index * 3) % FLAG_PICTURE.count;

/** It shakes, goes over, bounces once and is gone into the cloud leaving with it. */
const SHAKE_MS = 260;
const TOPPLE_MS = 460;
const BOUNCE_MS = 180;
const SINK_MS = 320;
/** When it hits: the thud, and the puffs of cloud it knocks up. */
export const FLAG_LANDS_MS = SHAKE_MS + TOPPLE_MS;
export const FLAG_FALL_MS = FLAG_LANDS_MS + BOUNCE_MS + SINK_MS;
/** Turned a step at a time, as a picture this small has to be. */
const TURN_STEP = 15;

export interface FlagPose {
  /** How far over it is, in degrees: a quarter turn is flat. */
  readonly angle: number;
  /** Pixels off its foot: a shake across, a sink down. */
  readonly dx: number;
  readonly dy: number;
  readonly alpha: number;
}

/** A flag `ms` into its fall; null once it has gone. */
export function flagFallingAt(ms: number): FlagPose | null {
  if (ms < SHAKE_MS) {
    return { angle: 0, dx: [0, 1, 0, -1][Math.floor(ms / 45) % 4], dy: 0, alpha: 1 };
  }
  if (ms < FLAG_LANDS_MS) {
    const share = (ms - SHAKE_MS) / TOPPLE_MS;
    return { angle: Math.floor((90 * share ** 2) / TURN_STEP) * TURN_STEP, dx: 0, dy: 0, alpha: 1 };
  }
  if (ms < FLAG_LANDS_MS + BOUNCE_MS) {
    const share = (ms - FLAG_LANDS_MS) / BOUNCE_MS;
    return { angle: share > 0.2 && share < 0.8 ? 90 - TURN_STEP : 90, dx: 0, dy: 0, alpha: 1 };
  }
  if (ms < FLAG_FALL_MS) {
    const share = (ms - FLAG_LANDS_MS - BOUNCE_MS) / SINK_MS;
    return { angle: 90, dx: 0, dy: Math.round(share * 5), alpha: 1 - share };
  }
  return null;
}
