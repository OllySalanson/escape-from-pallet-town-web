import type { Direction, GridPosition } from '../movement/gridMovement';
import type { CastCharacterDesignId } from '../world/characterDesigns';
import { TILE_SIZE } from '../worldMap';
import type { CloudBankId } from './harbourCloud';
import type { FollowerSpeciesId } from './partner';

/**
 * THE DAY-CARE in the yard: a fenced pen on the lawn past THE BOLTHOLE, the
 * Day-Care Man at its fence, and whoever he is raising walking about inside
 * it (`hub/dayCare.ts` is what he does).
 *
 * It is a person and a pen rather than a door, because the thing worth seeing
 * is the Pokémon: the base's rule is that what you have going on stands
 * somewhere you can look at it (`fixtures.ts`), and a Pokémon behind a door is
 * a Pokémon nobody sees between raids. It is drawn as the Day-Care yards of the
 * games this is dressed as are - grass inside a fence, with the man outside it
 * - and he is FireRed's own: the Route 5 Day-Care Man is drawn as a gentleman
 * (`OBJ_EVENT_GFX_GENTLEMAN`, pret/pokefirered `data/maps/Route5_PokemonDayCare/map.json`).
 *
 * Like THE BOLTHOLE it is not on the way to re-kitting, so it is not one of
 * the seven-step doors: it is a stroll up the lawn, held by `baseMap.test.ts`.
 */

export interface DayCareKeeper {
  readonly id: string;
  /** What the caption calls him. */
  readonly name: string;
  readonly design: CastCharacterDesignId;
  readonly position: GridPosition;
  readonly facing: Direction;
}

export const DAY_CARE_KEEPER: DayCareKeeper = {
  id: 'day-care-man',
  name: 'DAY-CARE MAN',
  design: 'gentleman',
  // At the west fence of his pen, looking down the lawn towards the house the
  // player comes from.
  position: { x: 45, y: 35 },
  facing: 'left',
};

/**
 * The grass inside the fence: where the Pokémon he is raising may stand. Three
 * rows deep: at four its fence stood across the straight way east from KEEPERS'
 * ROW to THE PROMENADE, and a player walking it met the fence. It backs onto
 * the wood, a row above where it was, so KEEPERS' ROW's gravel runs straight
 * on under its fence to THE PROMENADE without stepping down a row round it.
 * Four across: its west fence stands a tile further from THE BOLTHOLE than it
 * did, so the garden between them keeps a tile clear of the fence posts and
 * of the house's roof (`homeGarden.ts`'s `GARDEN`).
 */
export const DAY_CARE_PEN = { x: 48, y: 32, width: 4, height: 3 } as const;

/** Every tile inside the fence, row by row. */
export function penTiles(): readonly GridPosition[] {
  return Array.from({ length: DAY_CARE_PEN.width * DAY_CARE_PEN.height }, (_tile, index) => ({
    x: DAY_CARE_PEN.x + (index % DAY_CARE_PEN.width),
    y: DAY_CARE_PEN.y + Math.floor(index / DAY_CARE_PEN.width),
  }));
}

/** Where the Pokémon left with him stands when the yard is first drawn: the middle of the pen. */
export const PEN_HOME: GridPosition = { x: DAY_CARE_PEN.x + 2, y: DAY_CARE_PEN.y + 1 };

/**
 * The FEED SACK that brings the pen home, stood open against the back of it from then on
 * (24 Dec 2026). He says his little ones will eat tonight, and the film of it was of a pen
 * with nobody in it: now it goes over the fence as the light comes down, and they are at it
 * (`film/sackHome.ts`), and still at it when the harbour is back.
 */
export const DAY_CARE_BANK: CloudBankId = 'day-care';
/** The tiles it is on, where nobody walks. */
export const FEED_SACK_TILES: readonly GridPosition[] = [
  { x: DAY_CARE_PEN.x + 1, y: DAY_CARE_PEN.y },
  { x: DAY_CARE_PEN.x + 2, y: DAY_CARE_PEN.y },
];
/** The foot of it, in pixels of the harbour. */
export const FEED_SACK_FOOT = { x: (DAY_CARE_PEN.x + 2) * TILE_SIZE, y: (DAY_CARE_PEN.y + 1) * TILE_SIZE } as const;
/** Its cell of `planet-tug.png`, and where its foot is on that. */
export const FEED_SACK_FRAME = 2;
export const FEED_SACK_STANDS = { x: 15, y: 25 } as const;

/** One of the Day-Care Man's own Pokémon, and its side of the sack: where it stands when the yard is first drawn, and comes back to. */
export interface PenResident {
  readonly species: FollowerSpeciesId;
  readonly home: GridPosition;
  readonly facing: 'left' | 'right';
}

/**
 * The Day-Care Man's own little ones, in the pen from the day it wakes, one to a
 * side of the FEED SACK. Mission 10 brings that home with "The little ones will eat
 * tonight." and "One of them dug this up. It's yours!", and the pen used to wake
 * empty, his words about nobody. A DIGLETT, the one that dug up the QUICK
 * CLAW, and an ODDISH: small and common, and unlike the PIDGEY a player
 * most often leaves beside them (a SPEAROW was another brown bird, and at
 * night the two could not be told apart). They share the pen with any
 * Pokémon the player leaves him, which stands at `PEN_HOME`, clear of both.
 */
export const PEN_RESIDENTS: readonly PenResident[] = [
  { species: 'diglett', home: { x: DAY_CARE_PEN.x + 3, y: DAY_CARE_PEN.y }, facing: 'left' },
  { species: 'oddish', home: { x: DAY_CARE_PEN.x, y: DAY_CARE_PEN.y }, facing: 'right' },
];

const sameTile = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;

/**
 * Where it wanders next: one step to a neighbouring tile of the pen, chosen by
 * `roll` (0 to 1), or nowhere when the roll says it stays put. It never leaves
 * the fence, and it walks only a tile at a time, the way a figure in the yard
 * does. It keeps off the columns against the side fences: its figure is twice
 * a tile wide, and stood there it was drawn over the fence posts. His own two
 * (`little`) are no wider than a tile, and go anywhere in it. Nobody steps on
 * the sack, or where another of the pen's Pokémon stands, in `taken`.
 */
export function nextPenTile(from: GridPosition, roll: number, taken: readonly GridPosition[] = [], little = false): GridPosition {
  const off = little ? 0 : 1;
  const steps: readonly GridPosition[] = [
    { x: from.x, y: from.y - 1 },
    { x: from.x, y: from.y + 1 },
    { x: from.x - 1, y: from.y },
    { x: from.x + 1, y: from.y },
  ].filter(
    (tile) =>
      tile.x >= DAY_CARE_PEN.x + off &&
      tile.y >= DAY_CARE_PEN.y &&
      tile.x < DAY_CARE_PEN.x + DAY_CARE_PEN.width - off &&
      tile.y < DAY_CARE_PEN.y + DAY_CARE_PEN.height &&
      ![...FEED_SACK_TILES, ...taken].some((other) => sameTile(other, tile)),
  );
  // Some of the time it stays where it is, so it potters rather than paces.
  const index = Math.floor(Math.max(0, Math.min(0.999999, roll)) * (steps.length + 2));
  return steps[index] ?? from;
}

/** A step of one of his own on its way back to its side of the sack: down off the other's, along, and up. It waits for whoever is in its way. */
export function backToTheSack(from: GridPosition, home: GridPosition, taken: readonly GridPosition[]): GridPosition {
  const along = from.x !== home.x;
  const to = along && from.y !== home.y ? { x: from.x + Math.sign(home.x - from.x), y: from.y } : { x: from.x, y: from.y + (along ? 1 : Math.sign(home.y - from.y)) };
  return taken.some((other) => sameTile(other, to)) ? from : to;
}

/** Its head goes down into the feed and up again: this far towards it, and this far down, `ms` into eating. */
export function munching(ms: number): { readonly towards: number; readonly down: number } {
  const bite = Math.floor(ms / 80) % 6;
  return { towards: [0, 1, 2, 2, 1, 0][bite], down: [0, 0, 1, 1, 0, 0][bite] };
}
