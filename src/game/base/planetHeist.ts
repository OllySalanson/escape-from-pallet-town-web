import type { CharacterDesignId } from '../world/characterDesigns';
import { PIT_MAP_CENTRE } from './arenaHall';
import { BANK_MISSIONS } from './bankMissions';
import { CLOUD_BANK_COUNT } from './harbourCloud';
import { OPENING_MS, openingShare } from './hallOpening';
import { ballTile, RAIL_BALLS } from './starterTable';

/**
 * TEAM PLANET getting away with the town: what a new game sees at THE RAID
 * ARENA's rail before anybody says a word.
 *
 * The captain, 22 Dec 2026, on getting "the story and the flow of the game down
 * at the beginning for a new player" first: ten fresh players in two tests, and a
 * tester who had finished four missions, could not say who the baddies were,
 * what they took or why anybody jumps into a hole. So the answer is a picture in
 * the middle of the first screen: their ship, black and ringed as a planet is,
 * goes down the pit with the town's things riding its ring, and the two who
 * robbed it hop the rail after it with their sacks. Then Oak says who they are.
 *
 * It plays over the hall's first look (`hallOpening.ts`) and never holds a key:
 * Oak speaks when he always did, and the pair are over the rail while he does.
 * The ship stays, far down, for as long as they have anything: it is where the
 * player is going, and every mission's thing home is one the fewer on its ring
 * (`stillTaken`).
 *
 * Phaser-free, so all of it can be asked of a number; `planetHeistView.ts` draws it.
 */

type Point = { readonly x: number; readonly y: number };
interface Cut {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

// --- the art (`scripts/draw-team-planet.mjs`) ----------------------------------

export const PLANET_SHIP_TEXTURE = 'planetShip';
export const PLANET_SHIP_PATH = 'assets/planet-ship.png';
/** The ship on its sheet, near to and far off, each as the ring's far half, the hull and the ring's near half. */
export const PLANET_SHIP = {
  near: { back: { x: 0, y: 0, width: 92, height: 38 }, hull: { x: 92, y: 0, width: 48, height: 48 }, front: { x: 140, y: 0, width: 92, height: 38 } },
  far: { back: { x: 232, y: 0, width: 40, height: 18 }, hull: { x: 272, y: 0, width: 20, height: 20 }, front: { x: 292, y: 0, width: 40, height: 18 } },
} as const satisfies Record<'near' | 'far', Record<'back' | 'hull' | 'front', Cut>>;

export const PLANET_THINGS_TEXTURE = 'planetThings';
export const PLANET_THINGS_PATH = 'assets/team-planet.png';
/** The sack they carry the town off in, and where its things stand in a row, each as small as it is on the far ship's ring. */
export const PLANET_SACK: Cut = { x: 0, y: 20, width: 14, height: 12 };
const TAKEN_FROM = { x: 118, y: 0, size: 8 } as const;

// --- what they took ------------------------------------------------------------

/** Where one of them is on the sheet, far off. */
const smallAt = (index: number): Cut => ({ x: TAKEN_FROM.x + index * TAKEN_FROM.size, y: TAKEN_FROM.y, width: TAKEN_FROM.size, height: TAKEN_FROM.size });

/**
 * The town's things on the ship's ring, in the order they stand round it, each
 * by its icon near to and by its own small picture far off, and by how many
 * missions are home once it is (`home`): the first four are what the first
 * missions bring home, the bell the S.S. Anne's, and the ball everything else
 * but one, so it goes as the last but one mission does.
 */
export const THINGS_TAKEN: readonly { readonly icon: string; readonly small: Cut; readonly home: number }[] = [
  'medicine-bag',
  'bolthole-key',
  'oaks-parcel',
  'brocks-crate',
  'poke-ball',
  'ships-bell',
].map((icon, index) => ({
  icon,
  small: smallAt(index),
  home: BANK_MISSIONS.findIndex(({ errand }) => errand.itemId === icon) + 1 || CLOUD_BANK_COUNT - 1,
}));

/**
 * And the little girl's PIKACHU, whom the robbery's film takes last and up
 * close (`film/robbery.ts`): between the crate and the ball, where the film has
 * him ride, and the last off the ring. A newcomer of 61 who watched it asked
 * whether they were getting him back, and he was nowhere on the ship in the pit
 * (a non-gamer's playtest, 22 Dec 2026).
 */
export const PIKACHU_TAKEN = { species: 'pikachu', place: 7 / 12, small: smallAt(THINGS_TAKEN.length), home: CLOUD_BANK_COUNT } as const;

/** Everything on the ring, and how far round it each rides, 0 to 1. */
export const RIDING: readonly { readonly name: string; readonly place: number; readonly small: Cut; readonly home: number }[] = [
  ...THINGS_TAKEN.map(({ icon, small, home }, index) => ({ name: icon, place: index / THINGS_TAKEN.length, small, home })),
  { name: PIKACHU_TAKEN.species, ...PIKACHU_TAKEN },
];

/** Whether a thing is on the ring yet with this many missions home: what was brought back leaves a gap where it rode. */
export const stillTaken = (thing: { readonly home: number }, missionsHome: number): boolean => missionsHome < thing.home;

/** Whether their ship is down the pit at all: until the last of what they took is home. */
export const shipIsDown = (missionsHome: number): boolean => missionsHome < CLOUD_BANK_COUNT;

/** Once round, unhurried. */
const RING_TURN_MS = 9000;
/**
 * How far round it is as it is first seen: PIKACHU out in front on the right,
 * with nothing over him, and JOY's bag, which is what the first raid is for, at
 * the left-hand end. It is also all of it anybody sees who asks for less
 * movement.
 */
export const RING_STARTS_MS = 4700;

/** Where a thing this far round the ring is, off the ship's middle, and whether it is on the near side of the hull. */
export function thingOnRing(place: number, ms: number, size: 'near' | 'far'): Point & { readonly front: boolean } {
  const turn = ((ms / RING_TURN_MS + place) % 1) * Math.PI * 2;
  const { width, height } = PLANET_SHIP[size].back;
  // The ring's own tip: up to the right, as their hats are.
  const x = Math.cos(turn) * width * 0.5;
  return { x: Math.round(x), y: Math.round(Math.sin(turn) * height * 0.29 - x * 0.2), front: Math.sin(turn) >= 0 };
}

// --- the ship ------------------------------------------------------------------

/** Where it comes to rest, far down: over the vale below the rail's middle, in sight of the whole hall's window. */
export const SHIP_RESTS_AT: Point = { x: PIT_MAP_CENTRE.x, y: RAIL_BALLS.y * 16 - 68 };

export interface ShipPose extends Point {
  readonly size: 'near' | 'far';
  /** How big the near ship is drawn as it goes away: whole again as the far one. */
  readonly scale: number;
}

/**
 * The ship `ms` into the first look; `null` for one that is already down. It
 * goes as the view does (`openingShare`), so it is on the screen all the way.
 */
export function shipAt(ms: number | null): ShipPose {
  const share = ms === null ? 1 : openingShare(ms);
  if (share >= 1) {
    return { ...SHIP_RESTS_AT, size: 'far', scale: 1 };
  }
  // Away fast and then settling, as a thing going down a hole is seen from its lip.
  const gone = 1 - (1 - share) ** 2;
  const farScale = PLANET_SHIP.far.hull.width / PLANET_SHIP.near.hull.width;
  return {
    x: Math.round(PIT_MAP_CENTRE.x + (SHIP_RESTS_AT.x - PIT_MAP_CENTRE.x) * share),
    y: Math.round(PIT_MAP_CENTRE.y + (SHIP_RESTS_AT.y - PIT_MAP_CENTRE.y) * share),
    size: 'near',
    scale: 1 - (1 - farScale) * gone,
  };
}

/** A pixel up and down, slowly, once it is down: it hangs there. */
export const shipBob = (ms: number): number => (Math.floor(ms / 700) % 2 === 0 ? 0 : -1);

// --- the pair ------------------------------------------------------------------

export interface Robber {
  readonly design: CharacterDesignId;
  /** The tile of the rail they stand on, either side of the balls, clear of Oak and the telescopes. */
  readonly tile: Point;
  /** When they turn and go. */
  readonly goesAtMs: number;
}

export const ROBBERS: readonly Robber[] = [
  { design: 'planet-grunt', tile: { x: ballTile('bulbasaur').x - 2, y: RAIL_BALLS.y }, goesAtMs: OPENING_MS + 800 },
  { design: 'planet-grunt-woman', tile: { x: ballTile('squirtle').x + 3, y: RAIL_BALLS.y }, goesAtMs: OPENING_MS + 1100 },
];

/** Up off the rail, and over it: BLUE's own vault (`BaseScene.rivalTakesHisBall`). */
const VAULT_UP_MS = 260;
const VAULT_OVER_MS = 320;
const VAULT_HEIGHT = 20;
const VAULT_REACH = 34;

export interface RobberPose {
  readonly facing: 'down' | 'up';
  /** Which picture of the walk: a laugh is the idle one, hopped. */
  readonly step: boolean;
  /** Pixels off where they stand: up the screen is into the pit. */
  readonly rise: number;
  readonly alpha: number;
}

/** One of them `ms` in: laughing at the player, then round and over the rail; `null` once they are gone. */
export function robberAt(robber: Robber, ms: number): RobberPose | null {
  const since = ms - robber.goesAtMs;
  if (since < 0) {
    // A pixel up and down in quick time: the shoulders of somebody laughing.
    return { facing: 'down', step: false, rise: Math.floor(ms / 110) % 2, alpha: 1 };
  }
  if (since < VAULT_UP_MS) {
    const share = since / VAULT_UP_MS;
    return { facing: 'up', step: true, rise: Math.round(VAULT_HEIGHT * (1 - (1 - share) ** 2)), alpha: 1 };
  }
  if (since < VAULT_UP_MS + VAULT_OVER_MS) {
    const share = (since - VAULT_UP_MS) / VAULT_OVER_MS;
    return { facing: 'up', step: true, rise: Math.round(VAULT_HEIGHT + (VAULT_REACH - VAULT_HEIGHT) * share ** 2), alpha: 1 - share };
  }
  return null;
}

/** When the last of them has gone. */
export const HEIST_MS = Math.max(...ROBBERS.map(({ goesAtMs }) => goesAtMs)) + VAULT_UP_MS + VAULT_OVER_MS;
