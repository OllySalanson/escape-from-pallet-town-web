import type { GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import { districtAt } from './districts';
import { MAP_FILE_HABITATS, type MapFileHabitat } from './mapFile';

/**
 * What a place looks like, for Oak to say of ground the player has not walked
 * yet (`objectives/oakWireless.ts`): "In the woods to the south." A name on
 * the map means nothing to somebody who has never stood there, and the place's
 * own habitat already says what it is.
 *
 * Each is said with its own first word, because the woods are gone into and
 * a mountain is gone up.
 */
export const PLACE_LOOKS: Readonly<Record<MapFileHabitat, string>> = {
  town: 'in the village',
  meadow: 'on the moor',
  field: 'in the hills',
  woodland: 'in the woods',
  wetland: 'by the river',
  shore: 'by the sea',
  coast: 'on the coast',
  cave: 'in the caves',
  'power-plant': 'at the power station',
  safari: 'in the reserve',
  'poison-marsh': 'in the swamp',
  summit: 'up the mountain',
  haunted: 'in the churchyard',
  garden: 'in the old garden',
  ice: 'on the ice',
  volcano: 'on the volcano',
  hideout: 'in the hideout',
};

const HABITATS = Object.keys(MAP_FILE_HABITATS) as MapFileHabitat[];

/**
 * The place a tile is in: its name as the plate says it, and what it looks
 * like when its wildlife is one of the habitats a map file names. Undefined
 * off every named place.
 */
export function placeAt(mapId: WorldMapId, tile: GridPosition): { readonly name: string; readonly look?: string } | undefined {
  const district = districtAt(mapId, tile);
  if (!district) {
    return undefined;
  }
  const habitat = district.encounters ? HABITATS.find((key) => MAP_FILE_HABITATS[key] === district.encounters) : undefined;
  return { name: district.name, ...(habitat ? { look: PLACE_LOOKS[habitat] } : {}) };
}
