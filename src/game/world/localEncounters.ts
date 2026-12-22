import type { WildEncounterTable } from '../pokemon/encounters';
import type { GridPosition } from '../movement/gridMovement';
import type { WorldMapDefinition, WorldMapId } from '../worldMap';
import { MAP_DISTRICTS, districtAt } from './districts';
import { interiorFloorRolls } from './interiors';
import { districtTableFor } from './nightRaids';
import { placedAreaAt, type PlacedArea } from './mapAreas';
import { floorHabitat } from './mapFile';
import { fileMap } from './playerMaps';

/**
 * Where wildlife is decided: the district a tile is in, and failing that the
 * map's own fallback. The tables themselves are authored on the districts
 * (`districts.ts`), so adding a place adds its wildlife beside its name.
 */

/**
 * Every district's authored table, keyed by district id: every shipped
 * district's, and the districts of the one file map a raid is on, if it is on
 * one. Never another file map's - a raid varies these in order on one stream,
 * so a shipped raid rolls as it always did however many maps are added.
 */
export function districtEncounterTables(
  raidMapId?: WorldMapId,
  // A night raid's tables (`nightRaids.ts`): the same districts in the same
  // order, each holding what its grass holds after dark.
  night = false,
): Readonly<Record<string, WildEncounterTable>> {
  const own = raidMapId === undefined ? [] : (fileMap(raidMapId)?.districts ?? []);
  return Object.fromEntries(
    [...MAP_DISTRICTS, ...own]
      .filter((district) => district.encounters !== undefined)
      .map((district) => [district.id, districtTableFor(district, night) as WildEncounterTable]),
  );
}

/**
 * The table a step onto `tile` rolls on. `tables` is a raid's own varied copy
 * of the districts' tables (`RunPlan.districtEncounters`); without one the
 * authored tables are used as written.
 */
export function encounterTableAt(
  mapId: WorldMapId,
  tile: GridPosition,
  fallback: WildEncounterTable | undefined,
  tables: Readonly<Record<string, WildEncounterTable>> = districtEncounterTables(mapId),
): WildEncounterTable | undefined {
  const district = districtAt(mapId, tile);
  return (district ? tables[district.id] : undefined) ?? fallback;
}

/**
 * Whether a step onto `tile` rolls for wildlife at all: tall grass, or the
 * floor of a place that rolls on every step - which is what a cave is, and the
 * only reason its wildlife is ever met (`interiors.ts`, and a player's cave,
 * `MapFileArea`), and what a named place out of doors may be too (a district's
 * `floorRolls`: Ember Isle's crater). There is no tall grass underground. A
 * floor of the Pokemon Tower rolls on every step where a place on it names what
 * lives there, as FireRed's upper floors do, and is quiet where none does, as
 * its lower ones are. The raid asks it of every
 * step, and the drop-in screen asks it of the ground a place is graded on.
 */
export function stepRolls(
  map: Pick<WorldMapDefinition, 'id' | 'tallGrass' | 'areas'>,
  tile: GridPosition,
): boolean {
  return (
    map.tallGrass[tile.y]?.[tile.x] === true ||
    interiorFloorRolls(map.id, tile) ||
    (map.areas !== undefined && rollsUnderfoot(placedAreaAt(map.areas, tile))) ||
    districtAt(map.id, tile)?.floorRolls === true ||
    (map.areas !== undefined &&
      placedAreaAt(map.areas, tile)?.kind === 'tower' &&
      districtAt(map.id, tile)?.encounters !== undefined)
  );
}

/** Whether a place's floor rolls on every step: a cave, or a room FireRed fills (`floorHabitat`). */
function rollsUnderfoot(area: PlacedArea | undefined): boolean {
  return area !== undefined && area.kind !== 'outdoors' && floorHabitat(area.kind, area.style) !== undefined;
}

/**
 * Where a step may meet wildlife above `level`: every tile that rolls
 * (`stepRolls`) on a table - its district's, by day or by night
 * (`nightRaids.ts`), or the map's own - with a slot that tops out higher. One
 * byte a tile in reading order (`y * width + x`), 1 where it does. The
 * standing board asks it of a save's first jobs, so their roads keep to grass a
 * fresh team can walk (`NEAR_JOB_TOP_WILD_LEVEL`).
 */
export function wildAbove(
  map: Pick<WorldMapDefinition, 'id' | 'tallGrass' | 'areas' | 'collision' | 'encounters'>,
  level: number,
): Uint8Array {
  const height = map.collision.length;
  const width = map.collision[0]?.length ?? 0;
  const byDay = districtEncounterTables(map.id, false);
  const byNight = districtEncounterTables(map.id, true);
  // Each table's top level once, rather than a list made of it for every tile.
  const topOf = new Map<WildEncounterTable | undefined, number>();
  const tops = (table: WildEncounterTable | undefined): number => {
    let top = topOf.get(table);
    if (top === undefined) {
      top = Math.max(0, ...(table?.entries ?? []).map((entry) => entry.maxLevel));
      topOf.set(table, top);
    }
    return top;
  };
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const tile = { x, y };
      if (!stepRolls(map, tile)) {
        continue;
      }
      const top = Math.max(
        tops(encounterTableAt(map.id, tile, map.encounters, byDay)),
        tops(encounterTableAt(map.id, tile, map.encounters, byNight)),
      );
      if (top > level) {
        mask[y * width + x] = 1;
      }
    }
  }
  return mask;
}
