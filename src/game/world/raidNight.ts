import type { TileRect } from './chunkStream';
import { isOutdoorBuilding, plantedProp, type MapFileBuilding, type MapFileOutdoorBuildingKind } from './mapFile';

/**
 * A raid after dark, by the hour it was deployed at (`raidLight` in
 * `scenes/raidHud.ts`, the same hour the clock chip says): THE HARBOUR's own
 * wash over the vale (`base/harbourLight.ts`'s `washFor`), so a raid at night
 * looks like the night the chip says it is (the first session's look, 9 Dec
 * 2026: every raid after nine was drawn in daylight under NIGHT 4:59). The
 * owner's rule for the harbour's night holds here too - names and figures
 * stay clear - and the raid's marks with them (`RAID_NIGHT_DEPTH`).
 *
 * From dusk the windows light, read off the art as the harbour's are
 * (`base/litWindows.ts`) - but only a building's: the vale's fountains, lily
 * pads and the Lapras doll are drawn in the same pale blue as glass, and a
 * fountain's basin is the size of a window. A building is lit if somebody
 * lives or works in it; a ruin and a wreck stay dark.
 *
 * Pure: `raidNightView.ts` draws it.
 */
export const LIT_AT_NIGHT: ReadonlySet<MapFileOutdoorBuildingKind> = new Set<MapFileOutdoorBuildingKind>([
  'house',
  'house-door',
  'house-flowers',
  'cottage',
  'cottage-door',
  'blue-cottage',
  'green-cottage',
  'timber-house',
  'grey-house',
  'blue-house',
  'orange-house',
  'flower-house',
  'purple-house',
  'green-house',
  'warden-house',
  'hut',
  'shed',
  'roundhouse',
  'tower',
  'stone-gatehouse',
  'flats',
  'small-flats',
  'apartments',
  'terrace',
  'diner',
  'brick-shops',
  'shop',
  'fan-club',
  'pokemon-center',
  'pokemon-center-door',
  'poke-mart',
  'poke-mart-door',
  'department-store',
  'museum',
  'silph-co',
  'game-corner',
  'research-lab',
  'dojo',
  'bike-shop',
  'pokemon-tower',
  'gym',
  'pewter-gym',
  'cerulean-gym',
  'vermilion-gym',
  'celadon-gym',
  'fuchsia-gym',
  'saffron-gym',
  'cinnabar-gym',
  'forest-gate',
  'route-gate',
  'league-gate',
  'safari-gate',
  'city-gate',
  'saffron-gate',
  'saffron-side-gate',
  'underground-path',
  'ss-anne',
  'ferry',
]);

/**
 * Where the lit buildings of a map stand, in tiles of the grid it is played
 * on: a file's outdoor buildings are placed in its outdoors, which stands at
 * `origin` in that grid (`layOutMapFile`).
 */
export function litBuildings(buildings: readonly MapFileBuilding[], origin: { readonly x: number; readonly y: number }): TileRect[] {
  return buildings.flatMap((building) => {
    if (!isOutdoorBuilding(building.kind) || !LIT_AT_NIGHT.has(building.kind)) {
      return [];
    }
    const prop = plantedProp(building.kind);
    return [{ x: origin.x + building.x, y: origin.y + building.y, width: prop.width, height: prop.height }];
  });
}
