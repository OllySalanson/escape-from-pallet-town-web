import type { Rect } from '../ui/labelPlacement';
import { HOP_MS, JUMP_MS, TURN_BACK_MS } from './arenaDive';
import type { WindowLight } from './homeClock';
import type { FollowerSpeciesId } from './partner';

/**
 * The moment before a jump, over the player's shoulder (Olly's pick of three,
 * 22 Dec 2026: "I really like the over your shoulder way"). Stood in the open
 * gate of THE RAID ARENA's rail, the hall's view goes in behind them and comes
 * up over their shoulder: the whole vale runs away to the sky under a sill of
 * the hall's own floor, the team stands along it with them, and a gold beam
 * stands on the place they would land.
 *
 * It took the place of the jump card, so everything somebody jumping needs is a
 * thing in the picture: where is a beam and its name, who comes is who is stood
 * there, who comes home whatever happens has a little house over them, and what
 * for is Oak's ribbon pinned to its place. This is where all of it stands, as
 * numbers of the screen's size and the time; `overTheShoulderView.ts` draws it.
 * Phaser-free.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

// -- the time it takes -----------------------------------------------------------

/** The hall's own view going in behind the player before it is over their shoulder: the first few times, and every time after. */
export const GOES_IN_MS = 520;
export const GOES_IN_AGAIN_MS = 300;
/** How many raids see it at its longest. */
const SLOW_RAIDS = 3;
/** How long it takes for a player who has jumped this many times. */
export const goesInMs = (raids: number): number => (raids < SLOW_RAIDS ? GOES_IN_MS : GOES_IN_AGAIN_MS);
/** The vale coming up under them once it is. */
const RISES_MS = 700;
/** How much of that rise is done before the places are marked in it. */
export const MARKED_FROM_MS = 380;
/** The view swinging round to another way in. */
export const SWINGS_MS = 420;
/** Each of the team hopping up beside them, and how long after the one before. */
const HOPS_UP_MS = 380;
const HOPS_UP_LAG_MS = 70;
/** Each of the team going over after the one before. */
const LEAP_LAG_MS = 55;
/** Back out to the hall, when nobody jumps. */
export const GOES_OUT_MS = 220;
/** How long they are stood still in the gate before it begins: walked through on the way to the rail beside it, nothing does. */
export const STANDS_MS = 140;

/** JUMP is there to press this long after the view comes over their shoulder, and is not drawn before it. */
export const LISTENS_AFTER_MS = 160;
/**
 * And it takes no press this soon after another: a thumb mashing through what
 * came before presses every 100 to 200ms, and never goes. A rest, then one
 * press, does.
 */
export const MASHED_WITHIN_MS = 300;

/** Whether a press jumps, with JUMP there to press for `readyMs` (`OverTheShoulderView.readyMs`) and `sinceMs` gone since the press before it. */
export function pressJumps(readyMs: number, sinceMs: number): boolean {
  return readyMs >= LISTENS_AFTER_MS && sinceMs >= MASHED_WITHIN_MS;
}

const unit = (value: number): number => Math.max(0, Math.min(1, value));
const slowsIn = (t: number): number => 1 - (1 - t) ** 3;
const eased = (t: number): number => t * t * (3 - 2 * t);

/** How far the view has come up over the vale, 0 to 1, so long after it came over their shoulder. */
export const risenAt = (sinceMs: number): number => slowsIn(unit(sinceMs / RISES_MS));

/** What the view stands over as it swings from one way in to another. */
export function swungTo(from: Point, to: Point, elapsedMs: number): Point {
  const share = slowsIn(unit(elapsedMs / SWINGS_MS));
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

/** How far below their place somebody still is, hopping up on to the sill, and whether they are there. */
export function hopsUpFrom(sinceMs: number, order: number): { readonly below: number; readonly done: boolean } {
  const share = unit((sinceMs - order * HOPS_UP_LAG_MS) / HOPS_UP_MS);
  return { below: Math.round((1 - eased(share)) * 80 - Math.sin(share * Math.PI) * 18) + 0, done: share >= 1 };
}

/** Somebody's hop off the sill, so long into a jump: how much of it is done and how high they are. The player is 0. */
export function leapsOut(jumpMs: number, order: number): { readonly share: number; readonly rise: number } {
  const share = unit((jumpMs - TURN_BACK_MS - order * LEAP_LAG_MS) / HOP_MS);
  return { share, rise: Math.round(Math.sin((share * Math.PI) / 2) * 62) };
}

/** How far down a jump has gone, 0 to 1: from as they leave the sill until the cloud has the screen. */
export function fallenAt(jumpMs: number): number {
  const from = TURN_BACK_MS + HOP_MS / 2;
  return eased(unit((jumpMs - from) / (JUMP_MS - 380 - from)));
}

// -- what can be changed ---------------------------------------------------------

/**
 * What there is to change before a jump, and the order UP goes through it: the
 * way in, what the raid is for, and the sky. Left and Right change whichever has
 * the gold arrows, which is the way in until UP is pressed; one with nothing else
 * to be is passed by.
 */
export type EdgeRow = 'place' | 'goal' | 'sky';

export function edgeRows(goals: number, skies: number): readonly EdgeRow[] {
  const rows: readonly (readonly [EdgeRow, boolean])[] = [['place', true], ['goal', goals > 1], ['sky', skies > 1]];
  return rows.filter(([, changes]) => changes).map(([row]) => row);
}

// -- what it shows ---------------------------------------------------------------

export interface EdgeMember {
  readonly species: FollowerSpeciesId;
  readonly shiny: boolean;
  /** Beside the player, or on their cap. */
  readonly rides: boolean;
  /** Whether it comes home whatever happens: it has a little house over it. */
  readonly safe: boolean;
  /** How much of its HP it has, 0 to 1, for one that is hurt; undefined for one that is not. */
  readonly hurt?: number;
}

export interface EdgePlace {
  readonly id: string;
  readonly name: string;
  /** Where it is on the pit's floor picture, or null when it is a way in to another map. */
  readonly at: Point | null;
}

/** A friend in the raid room, and where on the floor picture the way in they are going by is. */
export interface EdgeFriend {
  readonly name: string;
  readonly at: Point;
}

export interface EdgeGoal {
  /** Oak's mission, on his red ribbon; a job, or the next gym, on a plain plate; or neither. */
  readonly kind: 'mission' | 'job' | 'gym' | 'none';
  readonly name: string;
  readonly at: Point | null;
}

/** Everything the view shows (`edgeShown.ts` reads it off the save and what has been picked). */
export interface EdgeShown {
  /** The map under them. */
  readonly mapId: string;
  readonly members: readonly EdgeMember[];
  /** The ways in, west to east, and which is chosen. */
  readonly places: readonly EdgePlace[];
  readonly chosen: string;
  readonly goal: EdgeGoal;
  /** How many things the raid could be for. */
  readonly goals: number;
  readonly sky: WindowLight;
  /** How many skies it could go under. */
  readonly skies: number;
  /** The raid's clock, or null for a raid that is not told of one. */
  readonly clock: { readonly words: string; readonly short: boolean } | null;
  /** What the pack cannot do, in a word or two. */
  readonly warning: string | null;
  /** The room being raided with friends, if there is one. */
  readonly room: string | null;
  /** Who is in it, by the way in each is going by (`raidRoom/friendAims.ts`). */
  readonly friends: readonly EdgeFriend[];
  /** Where the last raid's lost things lie, if it is on this map. */
  readonly lostAt: Point | null;
  /** Whether TEAM PLANET's ship is out there: until somebody first jumps after it (`planetHeist.ts`). */
  readonly ship: boolean;
  /** Whether there is a way back to press: never on a first jump, whose one thing to press is JUMP. */
  readonly canGoBack: boolean;
}

// -- the vale, running away ------------------------------------------------------

/** The middle of the pit's floor, a square picture with the map in the middle of it (`arenaPit.ts`, `ArenaView.floorPixelOf`). */
export const FLOOR_MIDDLE: Point = { x: 512, y: 512 };
/** How far round the view turns for a way in this far off the middle, in radians: the vale's own edge is 192. */
const TURNS = 0.35;
const TURNS_BY = 192;
/** How high over the vale the view stands, in tiles: stepping out, and once it is up. */
const LOW = 14;
const HIGH = 62;
/** How wide the view is, as the distance to the screen in screen-widths. */
const FOCAL_SHARE = 0.62;
/** How far down the screen the sky ends, and how far down the way in stands. */
const HORIZON_SHARE = 0.17;
const LANDING_SHARE = 0.37;
/** Nothing nearer than this is drawn: it is behind them. */
const NEAREST = 5;

export interface ShoulderCamera {
  /** Where it is over the floor picture, and which way it faces: 0 is straight up it, north. */
  readonly x: number;
  readonly y: number;
  readonly yaw: number;
  readonly height: number;
  readonly focal: number;
  /** The screen row the ground runs away to. */
  readonly horizon: number;
  readonly width: number;
}

/**
 * The view over `under`, a point of the floor picture, which stands in the
 * middle of the screen a little above its half. `risen` is `risenAt`; `fallen`
 * is how far down a jump has gone, 0 to 1, as the ground comes up to fill it.
 */
export function shoulderCamera(under: Point, risen: number, fallen: number, screen: { readonly width: number; readonly height: number }): ShoulderCamera {
  const { width, height } = screen;
  const yaw = ((under.x - FLOOR_MIDDLE.x) / TURNS_BY) * TURNS;
  const up = (LOW + (HIGH - LOW) * risen) * (1 - fallen * 0.86);
  const focal = width * FOCAL_SHARE;
  const horizon = Math.round(height * (HORIZON_SHARE + 0.14 * (1 - risen)) - fallen * height * 0.6);
  const row = height * LANDING_SHARE;
  const back = (up * focal) / (row - Math.min(horizon, row - 8));
  return { x: under.x - Math.sin(yaw) * back, y: under.y + Math.cos(yaw) * back, yaw, height: up, focal, horizon, width };
}

/** Where a point of the floor picture is on the screen and how far off, or null when it is behind the view. */
export function onTheScreen(camera: ShoulderCamera, at: Point): { readonly x: number; readonly y: number; readonly away: number } | null {
  const dx = at.x - camera.x;
  const dy = at.y - camera.y;
  const away = dx * Math.sin(camera.yaw) - dy * Math.cos(camera.yaw);
  if (away < NEAREST) {
    return null;
  }
  const side = dx * Math.cos(camera.yaw) + dy * Math.sin(camera.yaw);
  return { x: camera.width / 2 + (side * camera.focal) / away, y: camera.horizon + (camera.height * camera.focal) / away, away };
}

/** How far to the side of the way in's light the ship hangs, clear of the words the jump is read out under. */
const SHIP_ASIDE = 72;

/**
 * Where TEAM PLANET's ship is, off in the sky past the way in, and how much of
 * it is seen: it comes up with the view, and as they jump it goes down into the
 * cloud ahead of them.
 */
export function shipAhead(risen: number, fallen: number, screen: { readonly width: number; readonly height: number }): Point & { readonly seen: number } {
  const { width, height } = screen;
  const aside = Math.min(SHIP_ASIDE, width / 2 - 32);
  // On the haze where the vale ends, at whatever height the view has that.
  const hangs = height * (HORIZON_SHARE + 0.14 * (1 - risen)) + 11;
  return {
    x: Math.round(width / 2 + aside * (1 - fallen * 0.7)),
    y: Math.round(hangs + fallen * height * 0.3),
    // In whole steps, as the vale itself goes: a thing going into cloud.
    seen: Math.ceil(unit(1.6 - fallen * 2.2) * 4) / 4,
  };
}

/** Which side of the view a point lies on, for one that is not on the screen: -1 left, 1 right. */
export function sideOf(camera: ShoulderCamera, at: Point): -1 | 1 {
  return (at.x - camera.x) * Math.cos(camera.yaw) + (at.y - camera.y) * Math.sin(camera.yaw) < 0 ? -1 : 1;
}

/** The hour's sky over it: its ink at the horizon, and how much of the day's light the ground has. */
export const SKIES = {
  day: { ink: [148, 196, 240], light: 1 },
  dusk: { ink: [232, 160, 120], light: 0.92 },
  night: { ink: [40, 48, 104], light: 0.62 },
} as const;

/**
 * Paints the sky and the ground into `into`, `width` by `height`: every pixel
 * under the horizon is the floor pixel it looks at, going into the haze in
 * steps, as a GBA's own floor of this kind is one picture drawn a row at a time.
 */
export function paintTheVale(
  into: Uint8ClampedArray,
  size: { readonly width: number; readonly height: number },
  floor: { readonly data: Uint8ClampedArray; readonly width: number; readonly height: number },
  camera: ShoulderCamera,
  sky: keyof typeof SKIES,
): void {
  const { width, height } = size;
  const { ink, light } = SKIES[sky];
  const cos = Math.cos(camera.yaw);
  const sin = Math.sin(camera.yaw);
  const farR = ink[0] * 1.12;
  const farG = ink[1] * 1.1;
  const farB = Math.min(255, ink[2] * 1.06);
  const lastX = floor.width - 1;
  const lastY = floor.height - 1;
  let at = 0;
  for (let y = 0; y < height; y += 1) {
    const below = y - camera.horizon;
    if (below <= 0) {
      const step = Math.floor(unit(-below / Math.max(1, camera.horizon)) * 6 + (y % 2) * 0.3) / 6;
      for (let x = 0; x < width; x += 1, at += 4) {
        into[at] = ink[0] * (1.12 - step * 0.45);
        into[at + 1] = ink[1] * (1.1 - step * 0.38);
        into[at + 2] = Math.min(255, ink[2] * (1.06 - step * 0.2));
        into[at + 3] = 255;
      }
      continue;
    }
    const away = (camera.height * camera.focal) / below;
    const haze = Math.floor(unit((away - 130) / 420) * 8 + (y % 2) * 0.4) / 8;
    const clear = light * (1 - haze);
    const across = away / camera.focal;
    let floorX = camera.x + away * sin - (width / 2) * across * cos;
    let floorY = camera.y - away * cos - (width / 2) * across * sin;
    for (let x = 0; x < width; x += 1, at += 4) {
      const px = floorX < 0 ? 0 : floorX > lastX ? lastX : floorX | 0;
      const py = floorY < 0 ? 0 : floorY > lastY ? lastY : floorY | 0;
      const from = (py * floor.width + px) * 4;
      into[at] = floor.data[from] * clear + farR * haze;
      into[at + 1] = floor.data[from + 1] * clear + farG * haze;
      into[at + 2] = floor.data[from + 2] * clear + farB * haze;
      into[at + 3] = 255;
      floorX += across * cos;
      floorY += across * sin;
    }
  }
}

// -- who is stood there ----------------------------------------------------------

/** How many times over everybody on the sill is drawn: whole pixels, near enough to touch. */
export const NEAR_SCALE = 3;
/** The strip of the hall's floor along the foot of the screen, in pixels. */
export const SILL_HEIGHT = 21;

/**
 * Where each of `count` stands beside the player, off the middle of the screen,
 * in the order they come: the partner on the left, then out from the middle a
 * side at a time. Six fit, closer together than four.
 */
export function placesBeside(count: number): readonly number[] {
  const out = count > 4 ? [46, 88, 128] : [52, 96];
  return Array.from({ length: count }, (_, order) => (order % 2 === 0 ? -1 : 1) * out[Math.min(out.length - 1, Math.floor(order / 2))]);
}

// -- Oak's ribbon ----------------------------------------------------------------

export interface PinnedRibbon {
  readonly x: number;
  readonly y: number;
  /** Where its pin goes to, or which way to turn for a place that is off the screen. */
  readonly pin: Point | null;
  readonly turn: -1 | 1 | null;
}

/** Room for the ribbon's tails either side of it. */
const TAILS = 6;
/** How far off its place the ribbon hangs. */
const HANGS = 7;

/**
 * Where Oak's ribbon hangs for a place: over it, else under it, else beside it,
 * else slid along to the side of what is in the way, the first that is clear of what must be read or seen (`clear`: the plate with
 * the way in's name, and whoever rides on the cap) - and, where one is, clear
 * of the lights of the ways in as well (`lights`, the chosen one's last). A
 * place off the screen has it at that edge with an arrow to turn by.
 */
export function hangRibbon(
  place: Point | null,
  side: -1 | 1,
  size: { readonly width: number; readonly height: number },
  screen: { readonly width: number; readonly height: number },
  clear: readonly Rect[],
  lowest: number,
  lights: readonly Rect[] = [],
): PinnedRibbon {
  const { width, height } = size;
  const within = (x: number): number => Math.round(Math.max(TAILS + 4, Math.min(screen.width - width - TAILS - 4, x)));
  const misses = (x: number, y: number) => (rect: Rect): boolean =>
    x - TAILS >= rect.x + rect.width || x + width + TAILS <= rect.x || y >= rect.y + rect.height || y + height <= rect.y;
  const free = (x: number, y: number): boolean => y >= 2 && y + height <= lowest && clear.every(misses(x, y));
  const seen = place !== null && place.x > 6 && place.x < screen.width - 6 && place.y < lowest;
  if (seen) {
    const { x, y } = place;
    const seats: readonly Point[] = [
      { x: within(x - width / 2), y: Math.round(y - HANGS - height) },
      { x: within(x - width / 2), y: Math.round(y + HANGS) },
      { x: within(x + HANGS + TAILS), y: Math.round(y - height / 2) },
      { x: within(x - HANGS - TAILS - width), y: Math.round(y - height / 2) },
      { x: within(x + HANGS + TAILS), y: Math.round(y + HANGS) },
      { x: within(x - HANGS - TAILS - width), y: Math.round(y + HANGS) },
      ...[Math.round(y - HANGS - height), Math.round(y + HANGS)].flatMap((row) =>
        clear.flatMap((rect) => [
          { x: within(rect.x - TAILS - width), y: row },
          { x: within(rect.x + rect.width + TAILS), y: row },
        ]),
      ),
      ...clear.map((rect) => ({ x: within(x - width / 2), y: rect.y - height - 2 })),
    ];
    const roomy = seats.filter((each) => free(each.x, each.y));
    const seat =
      roomy.find((each) => lights.every(misses(each.x, each.y))) ?? roomy.find((each) => lights.slice(-1).every(misses(each.x, each.y))) ?? roomy[0] ?? seats[0];
    return { ...seat, y: Math.max(2, seat.y), pin: { x: Math.round(x), y: Math.round(y) }, turn: null };
  }
  const x = side < 0 ? within(0) + 8 : within(screen.width) - 8;
  let y = Math.round(screen.height * LANDING_SHARE) + 4;
  while (!free(x, y) && y > 2) {
    y -= 2;
  }
  return { x, y, pin: null, turn: side };
}
