import type { GridPosition } from '../movement/gridMovement';
import { FIRST_SIGHTS } from '../moments/cameraMoments';
import type { WorldMapId } from '../worldMap';
import { placeOfLocal } from './locals';

/**
 * The vale's far places out of doors: the ring round the drawn squares, each
 * hard to reach in a way of its own (`docs/agents/greystone-vale.md`). By name,
 * as every place of the vale is known.
 */
export const FAR_PLACES = FIRST_SIGHTS;

export type FarPlace = (typeof FAR_PLACES)[number];

export const FAR_PLACE_NAMES: Readonly<Record<FarPlace, string>> = {
  stormcrown: 'STORMCROWN',
  'lost-garden': 'THE LOST GARDEN',
  'ember-isle': 'EMBER ISLE',
  frostreef: 'FROSTREEF',
  'moor-chapel': 'THE MOOR CHAPEL',
};

/** The far place a tile is in, whichever of its corners that is, or null. */
export function farPlaceAt(mapId: WorldMapId, tile: GridPosition): FarPlace | null {
  const name = placeOfLocal(mapId, tile)?.name;
  return FAR_PLACES.find((place) => FAR_PLACE_NAMES[place] === name) ?? null;
}
