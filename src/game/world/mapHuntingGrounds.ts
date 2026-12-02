import { extractionPointsOn } from './extractionPoints';
import { districtsForMap } from './districts';
import { huntingGrounds, rivalsForGrounds, type HunterGround } from './hunterPack';
import type { HunterRivalId } from './hunters';
import type { GridPosition } from '../movement/gridMovement';
import { trainersOn } from './mapTrainers';
import { idleBeatTiles } from './npcIdle';
import { entitiesForMap } from './npcs';
import { insertionsOn } from '../run/runGeneration';
import type { WorldMapDefinition } from '../worldMap';

/**
 * Where a map's hunters patrol. The ground alone says where a loop could go, and
 * says it of a village as of an empty lawn: drawn before anybody stood on it, High
 * Moor's loop had a corner under a Nidoran and another in the Lost Fold, behind a
 * boulder, and its hunter never went north of the ledges.
 */
export function huntingGroundsOn(map: WorldMapDefinition): readonly HunterGround[] {
  return huntingGrounds({
    width: map.width,
    height: map.height,
    collision: map.collision,
    links: map.links,
    outdoors: map.areas?.find((area) => area.kind === 'outdoors')?.rect ?? {
      x: 0,
      y: 0,
      width: map.width,
      height: map.height,
    },
    districts: districtsForMap(map.id),
    keepClear: [
      ...insertionsOn(map.id).map((insertion) => insertion.position),
      ...extractionPointsOn(map.id).map((point) => point.position),
    ],
    standing: [
      ...entitiesForMap(map.id).flatMap((entity) => idleBeatTiles(entity)),
      ...trainersOn(map.id).map((trainer) => trainer.position),
    ],
  });
}

const groundsKnown = new WeakMap<WorldMapDefinition, readonly HunterGround[]>();

/**
 * Every ordinary face of the pack a raid alone meets on `map`, landing at
 * `landing`: the raid's own rival first (it keeps the landing's patch), then
 * the others in the order their patches come (`rivalsForGrounds`). The final
 * check draws them all, because the rim said one name and "+1 PER DISTRICT",
 * and a new friend met another hunter at another level and could not have
 * known (fresh-player playtest, 2 Dec 2026). GIOVANNI is left out: the card
 * draws him on his own line.
 */
export function packFacesOn(
  map: WorldMapDefinition,
  raidRival: HunterRivalId,
  landing: GridPosition,
): readonly HunterRivalId[] {
  let grounds = groundsKnown.get(map);
  if (!grounds) {
    grounds = huntingGroundsOn(map);
    groundsKnown.set(map, grounds);
  }
  return [...new Set([raidRival, ...rivalsForGrounds(grounds, raidRival, landing)])];
}
