import { guardedTiles } from '../world/guards';
import { trainerSightTiles, trainerStandsOn } from '../world/trainerSight';
import type { WildEncounterTable } from '../pokemon/encounters';
import { Pokemon } from '../pokemon';
import { Move } from '../pokemon/Move';
import {
  BUILT_IN_MAP_IDS,
  getWorldMap,
  isLazyMap,
  isMapOffered,
  isTallGrassInMap,
  type BuiltInMapId,
  type WorldMapDefinition,
  type WorldMapId,
} from '../worldMap';
import type { ItemId } from '../items/items';
import { playerLinks } from '../world/sailing';
import { isPlayerMapId, type PlayerMapId } from '../world/mapFile';
import { fileMap, isPublishedMap, playerMap, playerMaps } from '../world/playerMaps';
import type { GridPosition } from '../movement/gridMovement';
import { nightDoors, openedDoors } from '../world/gates';
import { cloudOver, cloudOverLanding, VALE_CLOUD_MAP_ID } from '../world/valeCloud';
import { stepDistances } from '../world/mapStructure';
import { districtEncounterTables } from '../world/localEncounters';
import { forANewcomer } from '../world/firstRaidWildlife';
import { districtAt, districtsForMap, type DistrictArea } from '../world/districts';
import { extractionPointsOn, type ExtractionPoint } from '../world/extractionPoints';
import { withWorkedExitsOpen } from '../world/workedLandmarks';
import { isLandingOpen } from '../world/valeQuarters';
import { isStakeTrail, type WorldLoot } from '../world/loot';
import { hasRaidStake, layStakePastTheThing, layStakeTrail, stakeGround, stakeRoute, type StakeGround } from '../world/raidStake';
import { FIRST_RAID_CHASE_MS, firstCatchFigures } from '../world/firstCatch';
import { holderEncounter, holderFacing } from '../world/heldThings';
import { compassCosts, compassWalkOver } from '../world/compassRoute';
import { isFishingWater } from '../world/fishing';
import { PLANET_FISHING_ERRAND, fishingSeat, type PlanetFishing } from '../world/planetFishing';
import { PLANET_BOUNCE_ERRAND, bounceSeat, type PlanetBounce } from '../world/planetBounce';
import { PLANET_HOLE_ERRAND, holeSeat, type PlanetHole } from '../world/planetHole';
import { HERMIT_HUT_ERRAND, hutSeat, type HermitHut } from '../world/hermitHut';
import { PLANET_HAT_ERRAND, hatSeat, type PlanetHat } from '../world/planetHat';
import { PLANET_SCARECROWS_ERRAND, scarecrowSeat, type PlanetScarecrows } from '../world/planetScarecrows';
import { planetStandoffFor, standoffEncounter, standoffSeat, type StandoffGround } from '../world/planetStandoff';
import { tugSeat } from '../world/planetTug';
import { hasShimmer, homewardSeats, layShimmer, rarestOf, shimmerFor, shimmerSeats, type Shimmer, type ShimmerRarity } from '../world/shimmer';
import { nearestOpenExit } from '../world/nearestExit';
import { withTheRideLate } from '../world/lateRides';
import { hasOmens, layOmen, type Omen } from '../world/omens';
import {
  createRunTrainerEncounters,
  trainersForContract,
  withoutBeatenBosses,
  type RunTrainerEncounter,
} from '../world/trainers';
import {
  FIRST_CONTRACT_ID,
  isChainFinished,
  isFirstJob,
  MAPS_OPENED_BY_THE_FINISHED_CHAIN,
  type RaidContract,
} from '../objectives/contracts';
import { applyHunterThreat, hunterThreatFor, type HunterThreat } from '../world/hunterThreat';
import { FIRST_HUNTER_RIVAL, type HunterRivalId } from '../world/hunters';
import { districtTableFor, forTheHour } from '../world/nightRaids';
import {
  nextReward,
  openSecrets,
  secretById,
  sleepingSecrets,
  SPENT_NOOK_BERRIES,
  type RaidConditions,
  type SecretReward,
  type SecretsKnown,
} from '../world/secrets';
import { LOST_HAUL_BAG_ID } from './lostHaul';
import { createSeededRng } from './rng';
import { authoredTimeIn, clockShortfallMs } from './raidClock';

export { FIRST_CONTRACT } from '../objectives/contracts';

// Every raid map is its own level, entered at its own insertion - no map is
// reachable by walking off the edge of another, so no two insertions can be the
// same level under two names. Floodplain Relay is listed first because it is the
// starting area every save deploys into; the other three unlock together when
// the first contract is extracted.
//
// A map may carry more than one entry. The first listed for a map is its front
// door; any other is a drop-in point, which nothing unlocks except standing on
// it - see `availableInsertionIds`. Drop-in points are how a vast map is played
// in pieces: reach one, extract, and the next raid starts from there.
export const RUN_INSERTIONS = {
  'floodplain-relay': {
    id: 'floodplain-relay',
    label: 'Floodplain Relay',
    mapId: 'floodplain-relay',
    position: { x: 13, y: 9 },
    description: 'The Landing: the relay office, the quay and the ferry jetty. A watched road south, the reeds round it, and a river town past that.',
    whileHeld: {
      bossIds: ['floodplain-toll-keeper', 'floodplain-sluice-keeper', 'floodplain-orchard-warden'],
      line: 'Somebody is holding its doors.',
    },
  },
  'floodplain-market-isle': {
    id: 'floodplain-market-isle',
    label: 'Market Isle',
    mapId: 'floodplain-relay',
    position: { x: 27, y: 39 },
    description: 'The square in the middle of the river. Home is the plank bridge; the towered one beside it is the way east.',
    whileHeld: { bossIds: ['floodplain-toll-keeper'], line: 'It is held.' },
  },
  'floodplain-mill-weir': {
    id: 'floodplain-mill-weir',
    label: 'Mill Weir',
    mapId: 'floodplain-relay',
    position: { x: 37, y: 25 },
    description: 'The east bank, behind the toll bridge. The mill on its pond, the orchard south of it, and the gatehouse standing in the race.',
  },
  'floodplain-beacon-keep': {
    id: 'floodplain-beacon-keep',
    label: 'Beacon Keep',
    mapId: 'floodplain-relay',
    position: { x: 50, y: 12 },
    description: 'Inside the moat, under the tower you could see from the Landing. The old causeway home is a short walk from here.',
  },
  'floodplain-vault': {
    id: 'floodplain-vault',
    label: 'The Vault',
    mapId: 'floodplain-relay',
    position: { x: 36, y: 51 },
    description: 'Behind the orchard fence. The gravel yard, the open trapdoor, and a causeway straight across to the South Gate road.',
  },
  'floodplain-quarry': {
    id: 'floodplain-quarry',
    label: 'The Quarry',
    mapId: 'floodplain-relay',
    position: { x: 80, y: 10 },
    description: 'The top bench of the workings the keep was cut from, east of the court. The old quarry road runs out from here, and the kilns are along the tramway.',
    whileHeld: { bossIds: ['floodplain-quarry-foreman'], line: 'The incline down to the floor is shut.' },
  },
  'floodplain-cider-yard': {
    id: 'floodplain-cider-yard',
    label: 'The Cider Yard',
    mapId: 'floodplain-relay',
    position: { x: 64, y: 50 },
    description: 'Behind the orchard: hedged closes, the press house on its paving, and the cart road east to the only two crossings of the cut there are.',
  },
  'floodplain-saltings': {
    id: 'floodplain-saltings',
    label: 'The Saltings',
    mapId: 'floodplain-relay',
    position: { x: 13, y: 68 },
    description: 'Grazing marsh south of Old Town, cut into bands by creeks that fill on the tide. The drove runs the length of it to the wharf, and each creek is crossed in one place only.',
  },
  'floodplain-staithe': {
    id: 'floodplain-staithe',
    label: 'The Staithe',
    mapId: 'floodplain-relay',
    position: { x: 24, y: 105 },
    description: 'The wharf at the river mouth: a stone quay, a crane nobody has swung since the flood, and two rows of cottages.',
    whileHeld: { bossIds: ['floodplain-sea-wall-keeper'], line: 'The hard in the quay wall is barred from the sands side.' },
  },
  'floodplain-light': {
    id: 'floodplain-light',
    label: 'The Light',
    mapId: 'floodplain-relay',
    position: { x: 115, y: 104 },
    description: "The point, at the far end of the wall road, with the keeper's yard behind you. The pier runs out into the tide from here and there is nothing past it but water.",
  },
  'town-square': {
    id: 'town-square',
    label: 'Pallet Town',
    mapId: 'pallet-town',
    position: { x: 7, y: 9 },
    description: 'The market square under the two houses. East for the north field and the mill, south for the green and the allotments - and the leat between you and every way out but one.',
  },
  'pallet-far-bank': {
    id: 'pallet-far-bank',
    label: 'The Far Bank',
    mapId: 'pallet-town',
    position: { x: 27, y: 22 },
    description: 'The towpath behind the millpond, past the miller’s gate. The Mill Stair is cut in the rock beside you, and the foot of the path comes out on the sluice apron.',
  },
  'pallet-quarry': {
    id: 'pallet-quarry',
    label: 'The Quarry',
    mapId: 'pallet-town',
    position: { x: 56, y: 18 },
    description: 'The quarry floor in the east hills, its pit flooded and its adit open. Its own track out to the north-east, and the whole valley between you and the town.',
  },
  'pallet-strand': {
    id: 'pallet-strand',
    label: 'The Hard',
    mapId: 'pallet-town',
    position: { x: 32, y: 72 },
    description: 'The stone slip at the foot of the valley. The ferry comes in on the tide; west is the strand and the salt marsh, east is the headland and whoever is keeping its gate.',
  },
  'route-1': {
    id: 'route-1',
    label: 'Route 1',
    mapId: 'route-1',
    position: { x: 16, y: 3 },
    description: 'The head of the braid. Two roads run the length of it and every crossing between them is grass.',
  },
  'route-1-overlook': {
    id: 'route-1-overlook',
    label: 'Overlook Landing',
    mapId: 'route-1',
    position: { x: 27, y: 4 },
    description: 'On the bank above Oak\'s field station. Its own stile out, and two ways back to the braid: the warden\'s gate, and the steps down into the station yard.',
  },
  'route-1-orchard': {
    id: 'route-1-orchard',
    label: 'The Orchard',
    mapId: 'route-1',
    position: { x: 42, y: 16 },
    description: 'Inside the walled garden east of the field station. Its own arch out at the north, the packing shed below you, and a gate in every wall - the lane south is the short way to the steading and the only one that is not grass.',
  },
  'route-1-steading': {
    id: 'route-1-steading',
    label: 'The Steading',
    mapId: 'route-1',
    position: { x: 51, y: 35 },
    description: 'The farmyard between the barn and the house, halfway down the map. A gate out the back of the yard, the drove north into the paddocks, and the steading\u2019s own track down to the stepping stones.',
  },
  'route-1-common': {
    id: 'route-1-common',
    label: 'The Common',
    mapId: 'route-1',
    position: { x: 17, y: 52 },
    description: 'A bare spot in the gorse, with a road down either side of you and neither of them within reach that is not grass. South Gate is open from the first second; the brook is behind you.',
  },
  'viridian-forest': {
    id: 'viridian-forest',
    label: 'Viridian Forest',
    mapId: 'viridian-forest',
    position: { x: 7, y: 4 },
    description: 'North Landing. Eleven clearings, seventeen trails, and no fast lane anywhere on the map.',
  },
  'viridian-ridge': {
    id: 'viridian-ridge',
    label: 'The Ridge',
    mapId: 'viridian-forest',
    position: { x: 26, y: 2 },
    description: 'On top of the wood, past the lookout. Bare rock, its own way off at the east end, and the stair the fire tower lights a dozen steps down the rake.',
  },
  'viridian-burn': {
    id: 'viridian-burn',
    label: 'The Burn',
    mapId: 'viridian-forest',
    position: { x: 35, y: 12 },
    description: 'The fire scar east of the tower. Open ground you can see across, the tarn beyond it, and the ridge overhead with no way up to it.',
  },
  'viridian-sawpit': {
    id: 'viridian-sawpit',
    label: 'The Sawpit',
    mapId: 'viridian-forest',
    position: { x: 26, y: 43 },
    description: 'The gate of the old timber yard, in the south. Stone Row runs east from here and the hollow way runs south to the road out.',
  },
  'viridian-kilns': {
    id: 'viridian-kilns',
    label: 'Charcoal Burn',
    mapId: 'viridian-forest',
    position: { x: 50, y: 33 },
    description: "The collier's gate in the far east. The only kept ground in this forest, with the ride south out of it and the tarn above.",
  },
  // Viridian City's front door is the Pokemon Center, in the middle of the
  // town: every road out is in reach from it, and none of them is short.
  'viridian-city': {
    id: 'viridian-city',
    label: 'Viridian City',
    mapId: 'viridian-city',
    position: { x: 44, y: 42 },
    description: "The Pokémon Center's steps, in the middle of town. Paved streets, the Gym shut up behind its ledge, and three roads out: Route 1 down the terraces, Route 2 north to the Forest, the League road west.",
  },
  'viridian-city-forest-gate': {
    id: 'viridian-city-forest-gate',
    label: 'Forest Gate',
    mapId: 'viridian-city',
    position: { x: 36, y: 7 },
    description: "The steps of the gatehouse on Route 2, the Forest at your back. Grass beds all the way down to town, and a Bug Catcher on the road through them.",
  },
  'viridian-city-league-road': {
    id: 'viridian-city-league-road',
    label: 'League Road',
    mapId: 'viridian-city',
    position: { x: 7, y: 26 },
    description: "A gap in the trees on Route 22, the lane up to the Pokémon League's front gate, with a pond field between here and the town.",
    whileHeld: { bossIds: ['viridian-league-gatekeeper'], line: 'There is a keeper at the fence.' },
  },
  'viridian-city-south-road': {
    id: 'viridian-city-south-road',
    label: 'South Road',
    mapId: 'viridian-city',
    position: { x: 38, y: 73 },
    description: "The foot of Route 1's terraces, where the road comes up from Pallet Town. The way home is behind you; the way up is the long road round every ledge.",
  },
  // Greystone Vale's landings, each a drop-in of its map file.
  // The landing is the map file's first drop-in, where its district is, and
  // `greystoneVale.test.ts` holds the two together.
  'greystone-vale': {
    id: 'greystone-vale',
    label: 'Greystone Vale',
    place: 'Mill Square',
    mapId: 'greystone-vale',
    position: { x: 96, y: 161 },
    description: 'Mill Square in Millbrook, where every road in the vale starts: down from the moor, east to The Crossing, south to the marsh, and out by the Westward Road.',
  },
  'greystone-vale-moor-top': {
    id: 'greystone-vale-moor-top',
    label: 'Moor Top',
    mapId: 'greystone-vale',
    position: { x: 86, y: 101 },
    description: 'The top of the drove road on High Moor, with the Grey Stones ahead and Millbrook below.',
  },
  'greystone-vale-the-quarry': {
    id: 'greystone-vale-the-quarry',
    label: 'The Quarry',
    mapId: 'greystone-vale',
    position: { x: 180, y: 84 },
    description: 'The quarry bench high in Greystone Peaks, beside the cliff the Greystone Caves open in.',
  },
  'greystone-vale-stepping-stones': {
    id: 'greystone-vale-stepping-stones',
    label: 'The Heron Hide',
    mapId: 'greystone-vale',
    position: { x: 169, y: 184 },
    description: 'By the heron hide at the foot of The Crossing.',
  },
  'greystone-vale-the-strand': {
    id: 'greystone-vale-the-strand',
    label: 'The Strand',
    mapId: 'greystone-vale',
    position: { x: 169, y: 237 },
    description: 'Gull Strand, where the road comes down to the sea and the stone jetty runs out.',
  },
  'greystone-vale-farmhouse': {
    id: 'greystone-vale-farmhouse',
    label: 'Farmhouse',
    mapId: 'greystone-vale',
    position: { x: 216, y: 204 },
    description: 'The farmyard at the top of Orchard Terraces. The pickers are up the trees next door, and the sea is at the bottom of the hill.',
  },
  'greystone-vale-the-dam': {
    id: 'greystone-vale-the-dam',
    label: 'The Dam',
    mapId: 'greystone-vale',
    position: { x: 286, y: 92 },
    description: 'The forecourt of the power station, under the dam, with the switchyard gone to grass beyond it.',
  },
  'greystone-vale-rest-house': {
    id: 'greystone-vale-rest-house',
    label: 'Rest House',
    mapId: 'greystone-vale',
    position: { x: 286, y: 160 },
    description: "The rest house in the middle of the Safari Marsh, the warden's reserve behind the Safari Zone gate.",
  },
  'greystone-vale-salvage-camp': {
    id: 'greystone-vale-salvage-camp',
    label: 'Salvage Camp',
    mapId: 'greystone-vale',
    position: { x: 299, y: 229 },
    description: 'The salvage camp on the beach under the east cape, with the wreck out on the reef.',
  },
  'greystone-vale-old-quay': {
    id: 'greystone-vale-old-quay',
    label: 'Old Quay',
    mapId: 'greystone-vale',
    position: { x: 165, y: 270 },
    description: 'The quay of the drowned port in the Sunken Quarter, where the jetty from the strand comes in.',
    whileHeld: { bossIds: ['vale-quay-keeper'], line: 'Boatswain Cragg has sandbagged the old high street down into the drowned town.' },
  },
  'greystone-vale-cove-steps': {
    id: 'greystone-vale-cove-steps',
    label: 'Cove Steps',
    mapId: 'greystone-vale',
    position: { x: 96, y: 276 },
    description: "The cliff top over Smugglers' Cove, where the way goes down to the beach and the smugglers' jetty.",
  },
} as const satisfies Record<string, BuiltInInsertion>;

interface BuiltInInsertion {
  readonly id: string;
  readonly label: string;
  readonly mapId: BuiltInMapId;
  readonly position: GridPosition;
  readonly description: string;
  readonly whileHeld?: RunInsertion['whileHeld'];
  readonly place?: string;
}

/** A shipped landing's id. */
export type BuiltInInsertionId = keyof typeof RUN_INSERTIONS;

/**
 * Any landing: a shipped one, or one on a file map, whose id is that map's id
 * and the place's name (`world/mapFile.ts`) and so always starts `player-`.
 */
export type RunInsertionId = BuiltInInsertionId | PlayerMapId;

export interface RunInsertion {
  readonly id: RunInsertionId;
  /**
   * What lists of maps call it. A map's front door carries the map's own name
   * (playtest 47: a list of landings must name Pallet Town), so a front door
   * may also give `place`.
   */
  readonly label: string;
  /**
   * Where on the map it actually drops you, for a front door named after its
   * map. Standing at the pit's rim, where every landing of one map is side by
   * side, "JUMP IN AT GREYSTONE VALE" beside "JUMP IN AT OLD QUAY" read as
   * dropping in somewhere in the vale (veteran playtest, 20 Nov 2026); the rim
   * and the telescope say this instead (`landingPlace`).
   */
  readonly place?: string;
  readonly mapId: WorldMapId;
  readonly position: GridPosition;
  /** What is always true of the place, whatever this save has beaten. */
  readonly description: string;
  /**
   * What is true of it only while a keeper still stands: a door they hold. A
   * beaten boss is gone for good and their doors open, so a blurb that said
   * "it is held" for ever told a player who had won it that it was not.
   * `insertionDescription` adds the line while any of these bosses stands.
   */
  readonly whileHeld?: { readonly bossIds: readonly string[]; readonly line: string };
}

/** What the landing is called among the other landings of its own map: its place, where it names one. */
export function landingPlace(insertion: RunInsertion): string {
  return insertion.place ?? insertion.label;
}

/** The place's description as this save would find it. */
export function insertionDescription(
  insertion: RunInsertion,
  defeatedBosses: readonly string[],
): string {
  const held = insertion.whileHeld;
  return held && held.bossIds.some((bossId) => !defeatedBosses.includes(bossId))
    ? `${insertion.description} ${held.line}`
    : insertion.description;
}

/**
 * Every landing a raid can start from, in order: the shipped ones as they are
 * authored above, then each file map's in the order the file lists them.
 */
export function runInsertions(): readonly RunInsertion[] {
  return [
    ...(Object.values(RUN_INSERTIONS) as RunInsertion[]),
    ...playerMaps().flatMap((map) => map.insertions),
  ];
}

/** The landing with this id, if the game has one. */
export function runInsertion(id: string): RunInsertion | undefined {
  if (Object.hasOwn(RUN_INSERTIONS, id)) {
    return RUN_INSERTIONS[id as BuiltInInsertionId];
  }
  const slash = id.indexOf('/');
  if (!isPlayerMapId(id) || slash < 0) {
    return undefined;
  }
  return playerMap(id.slice(0, slash))?.insertions.find((insertion) => insertion.id === id);
}

export function isRunInsertionId(id: string): id is RunInsertionId {
  return runInsertion(id) !== undefined;
}

/** The landing with this id; an id that is not one is a bug in the caller. */
export function requireInsertion(id: RunInsertionId): RunInsertion {
  const insertion = runInsertion(id);
  if (!insertion) {
    throw new Error(`no landing '${id}'`);
  }
  return insertion;
}

/** Every landing on one map, front door first. */
export function insertionsOn(mapId: WorldMapId): readonly RunInsertion[] {
  return runInsertions().filter((insertion) => insertion.mapId === mapId);
}

/**
 * A map's front door: the first insertion authored for it, which is the one a
 * contract unlocks and the one the contract board names. Every other insertion
 * on the map is a drop-in point.
 */
export function frontDoorFor(mapId: WorldMapId): RunInsertion | undefined {
  return insertionsOn(mapId)[0];
}

export function isDropInPoint(insertion: RunInsertion): boolean {
  return frontDoorFor(insertion.mapId)?.id !== insertion.id;
}

/** The insertion standing on this tile, if there is one. */
export function insertionAt(mapId: WorldMapId, position: GridPosition): RunInsertion | undefined {
  return insertionsOn(mapId).find(
    (insertion) =>
      insertion.position.x === position.x &&
      insertion.position.y === position.y,
  );
}

/**
 * Every insertion the lobby may offer, in authored order: the ones contracts
 * have unlocked plus the ones the player has walked to. It is derived from the
 * two lists in `raidProgress` rather than stored, so reaching a drop-in point
 * and being offered it can never disagree.
 */
export function availableInsertionIds(progress: {
  readonly unlockedInsertions: readonly string[];
  readonly reachedInsertions: readonly string[];
  readonly completedContracts?: readonly string[];
  /**
   * The keepers this save has beaten. A landing inside a gym's quarter
   * (`world/valeQuarters.ts`) is not offered until that gym's leader is one of
   * them, however it was reached; it stays reached, and comes back with the badge.
   */
  readonly defeatedBosses?: readonly string[];
  /** The doors opened another way, which is how the explorer run opens every gym's. */
  readonly openedGates?: readonly string[];
  /**
   * The missions this save has brought home (`cloudEarned`): a landing still
   * under the portal's cloud (`world/valeCloud.ts`) is not offered, however it
   * was reached, and comes back by itself as the cloud lifts off it.
   */
  readonly cloudEarned?: number;
}): readonly RunInsertionId[] {
  // A map no contract opens is offered once the chain is finished. The chain
  // reads as finished from the first raid while its maps are retired
  // (`availableContracts`), which is what opens Greystone Vale to a new save.
  const chainFinished = isChainFinished(progress.completedContracts ?? []);
  // A map the owner approved opens with the shipped maps the first contract
  // opens: once the Floodplain's field kit is home - or there is no Floodplain
  // to carry it out of - every player map's front door is on the board. Its
  // drop-in points are reached on foot, as any map's are.
  const playerMapsOpen = chainFinished || progress.completedContracts?.includes(FIRST_CONTRACT_ID) === true;
  const frontDoor = (insertion: RunInsertion): boolean => frontDoorFor(insertion.mapId)?.id === insertion.id;
  const opened = openedDoors({ defeatedBosses: progress.defeatedBosses ?? [], openedGates: progress.openedGates });
  const clouded = cloudOver(progress.cloudEarned ?? 0);
  return runInsertions()
    .filter((insertion) => isMapOffered(insertion.mapId))
    .filter((insertion) => isLandingOpen(insertion.id, opened))
    .filter((insertion) => !clouded.includes(cloudOverLanding(insertion.id) ?? ''))
    .filter(
      (insertion) =>
        progress.unlockedInsertions.includes(insertion.id) ||
        progress.reachedInsertions.includes(insertion.id) ||
        (playerMapsOpen && isPublishedMap(insertion.mapId) && frontDoor(insertion)) ||
        (chainFinished &&
          MAPS_OPENED_BY_THE_FINISHED_CHAIN.includes(insertion.mapId) &&
          frontDoor(insertion)),
    )
    .map((insertion) => insertion.id);
}

export const RUN_GENERATION_BOUNDS = {
  encounterLevelVariance: 1,
  encounterRateMinimum: 0.05,
  encounterRateMaximum: 0.14,
  extractionUnlockMinimumMs: 0,
  extractionUnlockMaximumMs: 75_000,
  extractionUnlockVarianceMs: 10_000,
  hunterSpawnDelayMinimumMs: 55_000,
  hunterSpawnDelayMaximumMs: 75_000,
  hunterAggressionMinimum: 1,
  hunterAggressionMaximum: 1,
  hunterTeamTierMinimum: 0,
  hunterTeamTierMaximum: 0,
} as const;

/** When a new save's first raid is chased (`world/firstCatch.ts`). */
export { FIRST_RAID_CHASE_MS };

export interface HunterTuning {
  readonly spawnDelayMs: number;
  readonly aggressionStepsPerPlayerStep: number;
  readonly teamTierOffset: number;
  /** Who is hunting this raid (`world/hunters.ts`): a face and lines, never a fight. */
  readonly rivalId: HunterRivalId;
  /**
   * GIOVANNI, the one hard hunter, when he keeps a patch on this raid (from a
   * save's sixth raid, `hardHunterForRaid`); absent on every raid before, and
   * in a raid with a friend, whose one hunter is drawn from the five.
   */
  readonly hardRivalId?: HunterRivalId;
  /**
   * BLUE's own starter, the one that beats the player's partner, which he took
   * off THE RAID ARENA's rail (`base/starterTable.ts` `rivalStarterFor`): his
   * best team, fought once the clock has run out, leads with it. Absent for a
   * save with no partner chosen.
   */
  readonly rivalStarter?: string;
  /** This hunter has never caught the save, and may bring something of their own to it (`HunterRival.firstMeeting`). */
  readonly firstMeeting?: true;
}

export interface RunPlan {
  readonly seed: number;
  /** The intentional, valid location used for every newly deployed raid. */
  readonly insertion: RunInsertion;
  readonly contract?: RaidContract;
  /**
   * The bosses already beaten when this raid deployed. `WorldScene` adds the
   * ones beaten during the raid to decide which gates stand open, so the door
   * opens in the raid that won it even where nothing can be written to storage.
   */
  readonly defeatedBosses: readonly string[];
  /**
   * The contracts already banked when this raid deployed. A contract banks on
   * the way out, so unlike a boss it can never be finished mid-raid: this is
   * the whole of what the world keeps worked for this raid, and `WorldScene`
   * reads it rather than storage so a browser that cannot save still walks out
   * through the culvert the ledger opened.
   */
  readonly completedContracts: readonly string[];
  /**
   * The field-move doors this save had already opened when the raid deployed.
   * `WorldScene` adds the ones opened during it, exactly as it does for bosses,
   * so a door opens in the raid that cut it even where nothing can be saved.
   */
  readonly openedGates: readonly string[];
  /**
   * The legends this save had caught when the raid deployed, by kind
   * (`world/legends.ts`): none of them stands this raid. Read off the plan for
   * the reason `completedContracts` is.
   */
  readonly caughtLegends: readonly string[];
  readonly encounters: Readonly<Partial<Record<WorldMapId, WildEncounterTable>>>;
  /**
   * The wildlife of each named place, keyed by district id, varied per raid the
   * way `encounters` is. A tile rolls on its district's table when it has one
   * and on its map's otherwise (`encounterTableAt`).
   */
  readonly districtEncounters: Readonly<Record<string, WildEncounterTable>>;
  /**
   * Whether the raid deployed at night by the player's own clock
   * (`world/nightRaids.ts`). Both tables above are already the night's, so
   * nothing that rolls on them asks; it is here for what the raid says.
   */
  readonly night: boolean;
  /**
   * The portal's cloud still over the vale as the raid deployed
   * (`world/valeCloud.ts`), as the keys its doors are shut by: handed in with
   * the doors the save has opened wherever the raid builds its map, as the
   * night's key is. Absent where nothing is held.
   */
  readonly clouded?: readonly string[];
  readonly loot: Readonly<Record<WorldMapId, readonly WorldLoot[]>>;
  /**
   * The pieces of this raid's loot a raid room shares (`withRoomLoot`): picked
   * up only once the database says this player was first. Absent on a raid
   * alone.
   */
  readonly roomLootIds?: readonly string[];
  readonly trainers: readonly RunTrainerEncounter[];
  /**
   * The trainers, by id, standing on ground a walk straight out could call in
   * on (`world/raidStake.ts`, `StakeGround.walkOut`). Walking straight out pays
   * almost nothing, so a bag one of them drops holds its signature piece and
   * no find (`world/trainerBags.ts`, the `roadside` standing). Absent where the
   * raid has no stake.
   */
  readonly roadsideTrainers?: readonly string[];
  readonly extractionPoints: readonly ExtractionPoint[];
  readonly hunter: HunterTuning;
  /**
   * MISSION 1 (`hub/pidgeyMission.ts`): the raid is out for a PIDGEY, its ride
   * home waits for one, and nobody hunts in the valley, not even past 0:00.
   */
  readonly pidgeyMission?: true;
  /**
   * The raid with the first fright in it: out for JOY's bag and nobody has it yet
   * (`isTheFrightRaid`), or the first of a save with no missions. One hunter comes
   * for the player rather than out on to its patch, once. Absent on every other raid.
   */
  readonly stagedChase?: boolean;
  /**
   * The square's PIDGEY fights: on MISSION 1, and on a raid of a save that still
   * owes the catch (`world/firstCatch.ts` `owesTheFirstCatch`).
   */
  readonly catchLesson?: boolean;
  /** The hole TEAM PLANET dug for the player and fell in, on the raids out for BILL's amber (`world/planetHole.ts`). */
  readonly planetHole?: PlanetHole;
  /** Where TEAM PLANET have gone fishing with the ANGLER's own lures, on the raids out for that tackle box (`world/planetFishing.ts`). */
  readonly planetFishing?: PlanetFishing;
  /** Where TEAM PLANET are being scarecrows, on the raids out for GARDENER IVY's watering can (`world/planetScarecrows.ts`). */
  readonly planetScarecrows?: PlanetScarecrows;
  /** The picnic TEAM PLANET's MEOWTH is at, in the hat this raid is out for (`world/planetHat.ts`). */
  readonly planetHat?: PlanetHat;
  /** HERMIT BRACKEN's hut, stood on the book it is, on the raids out for MAUD's LIBRARY BOOK (`world/hermitHut.ts`). */
  readonly hermitHut?: HermitHut;
  /** Where TEAM PLANET have their net pegged out to bounce on, on the raids out for the Game Corner's coin case (`world/planetBounce.ts`). */
  readonly planetBounce?: PlanetBounce;
  /**
   * The mission this raid is out for, when it laid its thing
   * (`RunOutfitting.guidedMission`): the compass goes to it - after the first
   * catch, on a new save's first raid - until it is got. Absent on every other
   * raid.
   */
  readonly guidedMission?: {
    readonly errandId: string;
    readonly itemId: ItemId;
    /**
     * The landmark whose search holds it, when it is kept rather than laid
     * (`Errand.keptIn`), by its id - or the lost haul's bag (`LOST_HAUL_BAG_ID`),
     * when the last raid went down with it.
     */
    readonly cache?: string;
    /**
     * One of the ladder's first two missions: every ride home waits at anchor
     * until the thing is in the pack or the clock is down to a minute
     * (`WorldScene.missionRideHeld`). Absent on a mission followed in free play.
     */
    readonly held?: true;
  };
  /**
   * What landmarks' searches hold this raid on top of what they pay, by the
   * landmark's id: an errand's thing kept in one (`Errand.keptIn`), and its
   * keepsakes. Absent when no errand in hand is kept anywhere.
   */
  readonly cacheFinds?: Readonly<Record<string, readonly { readonly itemId: ItemId; readonly quantity: number }[]>>;
  /**
   * How much shorter than `RAID_DURATION_MS` this raid deployed
   * (`clockShortfallMs`): every authored time comes that much sooner. The
   * timed exits in `extractionPoints` already have it taken off; a boat's tide
   * is read with it by `WorldScene`. Absent is a full clock.
   */
  readonly clockShortfallMs?: number;
  /**
   * The facts this raid deployed under (`world/secrets.ts`): the hour, the
   * day, the lead, the pack. Absent where nobody gathered them - a tool, a
   * test, a maker's try - and then no secret is open.
   */
  readonly conditions?: RaidConditions;
  /**
   * The secrets whose condition holds this raid, each with what its nook
   * holds next; `reward` is absent once everything in it has been found.
   * A spot's find is already laid in `loot`; a standing Pokemon, a giver and
   * a line are the scene's to meet (`WorldScene`).
   */
  readonly secrets: readonly OpenSecret[];
  /**
   * The secrets shut this raid whose figure stands anyway (`Secret.shutLines`):
   * the sleeper in the pines, across his glade every raid until he is had.
   * Absent, nothing sleeps.
   */
  readonly sleeping?: readonly string[];
  /** The Pokemon beaten by the road last raid, by entity id, which are not there on this one (`world/stayingAway.ts`). */
  readonly stayingAway?: readonly string[];
  /**
   * This raid's patch of shimmering grass (`world/shimmer.ts`): one tile of
   * tall grass, a little off the walk to the stake, holding its place's rarest
   * Pokemon. Absent on a map with no stake, where no grass stands in reach,
   * and on a new save's first raid.
   */
  readonly shimmer?: Shimmer;
  /**
   * This raid's omen (`world/omens.ts`): a legendary bird not yet caught,
   * whose shadow crosses the sky some way in, flying for its roost. Absent
   * two raids in three, on a new save's first raid, and once all three birds
   * are in the Pokedex.
   */
  readonly omen?: Omen;
}

/** A secret open this raid, and what its nook holds next. */
export interface OpenSecret {
  readonly id: string;
  readonly reward?: SecretReward;
}

/**
 * What a raid needs to know to open the vale's secrets: what it deployed
 * under, and what this save has found.
 */
export interface RunSecrets {
  readonly conditions: RaidConditions;
  readonly known: SecretsKnown;
}

/**
 * What the base the raid deployed from adds to it. Only Brock's beacon
 * so far: an exit at the landing itself, sealed until `unlockAtMs`.
 */
export interface RunOutfitting {
  readonly beaconUnlockAtMs?: number;
  /**
   * The clock this raid deploys with, less whatever recovery is booked against
   * it. Absent is the full `RAID_DURATION_MS`. Every authored time on the map
   * comes as much sooner as the clock is short (`authoredTimeIn`).
   */
  readonly raidClockMs?: number;
  /** This raid is out for a PIDGEY and nothing else (`RunPlan.pidgeyMission`). */
  readonly pidgeyMission?: boolean;
  /** This is the raid staged with the first fright (`RunPlan.stagedChase`). */
  readonly firstRaid?: boolean;
  /** This is one of the short raids after it (`isEarlyRaid`), whose stake is what its was: a Potion for the next raid's pack (`OPENING_STAKE`). */
  readonly secondRaid?: boolean;
  /** The save still owes the catch (`world/firstCatch.ts` `owesTheFirstCatch`): the square's PIDGEY fights. */
  readonly catchLesson?: boolean;
  /**
   * The mission this raid is out for (`base/bankMissions.ts` `missionToFollow`),
   * by the id of its errand: the compass goes to its thing (`RunPlan.guidedMission`).
   * A held one is one of the ladder's first two: its thing is laid a short walk
   * from the landing, and the ride home waits for it. A thing `inTheLostHaul`
   * is not laid at all: it waits in the bag the last raid lost, where the
   * player fell (`run/lostHaul.ts`), and the mission is out for that bag.
   */
  readonly guidedMission?: { readonly errandId: string; readonly held: boolean; readonly inTheLostHaul?: ItemId };
  /**
   * How many missions the save has brought home (`cloudEarned`), which is how
   * much of the portal's cloud has lifted off Greystone Vale (`world/valeCloud.ts`):
   * the raid is played with the rest still over it (`RunPlan.clouded`). Absent
   * is a raid nothing holds, as a test or a tool deploys.
   */
  readonly missionsHome?: number;
  /**
   * The level of the strongest Pokemon going down. The shimmering grass holds
   * something rarer and a level stronger than anything else in its place, and
   * a team weaker than it is not shown it (`shimmerFor`).
   */
  readonly strongestLevel?: number;
  /** The Pokemon beaten by the road last raid (`world/stayingAway.ts`). Absent is nobody. */
  readonly stayingAway?: readonly string[];
}

export const BEACON_EXIT_LABEL = 'BEACON';

export interface RunGenerationContent {
  readonly maps: Readonly<Record<WorldMapId, WorldMapDefinition>>;
  readonly extractionPoints: readonly ExtractionPoint[];
  readonly trainers: readonly RunTrainerEncounter[];
}

/**
 * The authored world as it stands for this player: every map in the gate state
 * their beaten bosses and opened field-move doors have earned. Everything below
 * reads collision - where loot may land, which exit is guaranteed - so it has
 * to be this raid's collision and not a fresh save's.
 *
 * That is every shipped map built at boot, plus the raid's own map when it is a
 * file map or a vast shipped map built only when asked for (`LAZY_MAPS`) - and
 * never any other. The rolls below are one seeded stream across
 * every map in here, so a raid on a shipped map plays exactly the raid it
 * always did however many maps players have added to the game.
 */
function authoredContent(
  raidMapId: WorldMapId,
  opened: readonly string[],
  completedContracts: readonly string[],
): RunGenerationContent {
  // A vast shipped map is in here only when the raid is on it, as a file map
  // is: adding one moves no roll of a raid on any other map, and builds nothing.
  const finished = BUILT_IN_MAP_IDS.filter((id) => !isLazyMap(id));
  const mapIds: WorldMapId[] = [...finished, ...(finished.includes(raidMapId as BuiltInMapId) ? [] : [raidMapId])];
  return {
    maps: Object.fromEntries(mapIds.map((id) => [id, getWorldMap(id, opened)])) as Record<
      WorldMapId,
      WorldMapDefinition
    >,
    // A landmark this save has finished with holds its exit open from the first
    // second, so the generator's timing variance never meets it.
    extractionPoints: withWorkedExitsOpen(
      mapIds.flatMap((id) => extractionPointsOn(id)),
      completedContracts,
    ),
    // The raid's own file map brings its trainers, after every shipped one,
    // and a vast map's own authored keeper only to a raid on it.
    trainers: [
      ...createRunTrainerEncounters().filter((trainer) => mapIds.includes(trainer.mapId)),
      ...(finished.includes(raidMapId as BuiltInMapId) ? [] : (fileMap(raidMapId)?.trainers() ?? [])),
    ],
  };
}

/**
 * Produces all variable raid content from one seed. The supplied content seam
 * makes the generator deterministic and independently testable.
 */
export function generateRunPlan(
  seed: number,
  suppliedContent?: RunGenerationContent,
  insertionId: RunInsertionId = 'floodplain-relay',
  // No default: a raid carries the contract its caller chose. A default of "the
  // first contract" reads as harmless and is not - `undefined` passed for "no
  // contract" would silently take the default and attach one anyway.
  contract?: RaidContract,
  // What the deployed party costs in hunter. It is folded in here rather than by
  // the caller so `plan.hunter` stays the one tuning the raid reads; the default
  // is an empty party, which is the first tier and the seeded delay untouched.
  hunterThreat: HunterThreat = hunterThreatFor([]),
  // The bosses this save has already beaten: which gates stand open, and who
  // is no longer on the map. Empty is a fresh save, with every door shut.
  defeatedBosses: readonly string[] = [],
  // What the base this raid deployed from adds to it: Brock's beacon.
  outfitting: RunOutfitting = {},
  // The contracts this save has banked: which landmarks the world keeps worked,
  // and which of their exits therefore stand open. Empty is a fresh save.
  completedContracts: readonly string[] = [],
  // The field-move doors this save has already opened, by gate id. The other
  // half of the door state: everything below reads the collision this raid is
  // actually played on, and a cut wood is as open as a beaten boss's gate.
  openedGates: readonly string[] = [],
  // Whether the raid is played at night, by the player's own clock
  // (`isNightRaid`). Only which species each slot holds changes - every table
  // keeps its slots - so a seed spends the same randomness either way.
  night = false,
  // The legends this save has caught (`caughtLegends`), none of which stands
  // again. Nothing is rolled for them, so a seed plays the same raid either way.
  caughtLegends: readonly string[] = [],
  // The things the people at base are waiting on (`hub/errands.ts`), as the
  // loot rows `errandLoot` makes of them: each laid in its own place on its own
  // map, on a stream of its own, so an errand in hand moves no other roll.
  errands: readonly WorldLoot[] = [],
  // What this raid deployed under and what the save has found, for the vale's
  // secrets (`world/secrets.ts`). Absent opens none, and spends nothing.
  secrets?: RunSecrets,
): RunPlan {
  const rng = createSeededRng(seed);
  const insertion = requireInsertion(insertionId);
  // A night raid is played with every night track open (`gates.ts`).
  // And with the portal's cloud still over what no mission home has lifted.
  const clouded =
    outfitting.missionsHome === undefined || insertion.mapId !== VALE_CLOUD_MAP_ID ? [] : cloudOver(outfitting.missionsHome);
  const openedDoorKeys = [...openedDoors({ defeatedBosses, openedGates }), ...nightDoors(night), ...clouded];
  const authored =
    suppliedContent ?? authoredContent(insertion.mapId, openedDoorKeys, completedContracts);
  // A beaten boss is gone for good, so they are dropped before anything is
  // reserved for them: the tile they stood on is ordinary ground again. A
  // leader who waits on a badge stays, and stands only once it is won
  // (`isChallenging`), which can be in this very raid.
  const content: RunGenerationContent = {
    ...authored,
    trainers: withoutBeatenBosses(authored.trainers, defeatedBosses),
  };
  const encounters = Object.fromEntries(
    Object.values(content.maps)
      .filter((map): map is WorldMapDefinition & { encounters: WildEncounterTable } =>
        map.encounters !== undefined,
      )
      .map((map) => [map.id, forTheHour(varyEncounterTable(map.encounters, rng), night)]),
  ) as Partial<Record<WorldMapId, WildEncounterTable>>;

  // Districts are varied on a stream of their own, so giving a place its own
  // wildlife does not move a single loot, trainer or hunter roll of any seed.
  const districtRng = createSeededRng((seed ^ DISTRICT_ENCOUNTER_STREAM) >>> 0);
  // A newcomer's first raid and first job meet the near ground's wildlife a
  // level below a fresh starter (`world/firstRaidWildlife.ts`); varied first,
  // so the stream spends the same draws either way.
  // So does the one after it, which is MISSION 1's PIDGEY and then JOY's bag.
  const opening = outfitting.firstRaid === true || outfitting.pidgeyMission === true;
  const newcomer = opening || isFirstJob(contract?.id);
  const districtEncounters = Object.fromEntries(
    Object.entries(districtEncounterTables(insertion.mapId, night)).map(([id, table]) => {
      const varied = varyEncounterTable(table, districtRng);
      return [id, newcomer ? forANewcomer(varied) : varied];
    }),
  );

  // A contract the insertion cannot walk to is worse than no contract, so the
  // generator refuses to attach one to a raid that starts on another map.
  const carriedContract = contract?.mapId === insertion.mapId ? contract : undefined;
  // What this raid can walk to on its own map. A shut gate cuts a map into
  // regions, so "on this map" no longer means "reachable": the exit that is
  // promised open and the loot that is rolled both have to be on this side of
  // every door the player has not opened.
  const insertionMap = content.maps[insertion.mapId];
  // Through the doors of a player's map too (`GridBounds.links`): what is
  // inside a house is on this side of every door anyone can walk through.
  const walkable = stepDistances(insertionMap.collision, insertion.position, undefined, playerLinks(insertionMap));
  const isReachable: Reachability = {
    mapId: insertion.mapId,
    steps: walkable,
    reaches: (mapId, position) =>
      mapId !== insertion.mapId || (walkable[position.y]?.[position.x] ?? -1) >= 0,
  };
  const shortfallMs =
    outfitting.raidClockMs === undefined ? 0 : clockShortfallMs(outfitting.raidClockMs);
  const extractionPoints = [
    ...withTheRideLate(
      generateExtractionPoints(content.extractionPoints, rng, insertion, content.maps, isReachable, shortfallMs),
      outfitting.guidedMission?.errandId,
      carriedContract?.requiredExitLabel,
    ),
    ...beaconExit(insertion, content.extractionPoints, outfitting),
  ];
  const reservedTiles = new Map<WorldMapId, Set<string>>();
  reserve(reservedTiles, insertion.mapId, insertion.position);
  // A secret's nook is its own tile, whether or not it is open this raid:
  // nothing else is ever seated on the spot a clue points at.
  for (const map of Object.values(content.maps)) {
    for (const nook of map.loot.filter((piece) => piece.secret !== undefined)) {
      reserve(reservedTiles, map.id, nook.position);
    }
  }
  // Every stop of the carried contract is reserved, so seeded loot and roaming
  // trainers can never be rolled onto a tile the objective already owns.
  for (const marker of carriedContract?.markers ?? []) {
    reserve(reservedTiles, carriedContract!.mapId, marker.position);
  }
  for (const point of extractionPoints) {
    reserve(reservedTiles, point.mapId, point.position);
  }
  for (const map of Object.values(content.maps)) {
    reserveGuardedGround(reservedTiles, map);
  }
  // Every drop-in point, not only the one this raid starts on: reaching one is
  // an event of its own, and a cache rolled onto it would speak over it.
  for (const dropIn of runInsertions()) {
    reserve(reservedTiles, dropIn.mapId, dropIn.position);
  }
  for (const map of Object.values(content.maps)) {
    for (const poi of map.pois) {
      reserve(reservedTiles, poi.mapId, poi.position);
    }
  }
  // The first raid and the first job meet their tolls at a newcomer's price;
  // nothing about that is rolled, so it moves no seed.
  const trainers = trainersForContract(
    generateTrainers(content.trainers, content.maps, reservedTiles, rng, isReachable),
    carriedContract?.id,
    opening,
    // Nobody at all stands between a player and their PIDGEY.
  ).filter(() => outfitting.pidgeyMission !== true);
  // What this raid is for (`world/raidStake.ts`). The ground it thins moves no
  // roll: the same pieces are laid, on the same stream, somewhere else.
  const openExits = extractionPoints
    .filter(
      (point) =>
        point.mapId === insertion.mapId &&
        (point.requirement?.kind === 'always' || (point.requirement === undefined && point.unlockAtMs === 0)),
    )
    .map((point) => point.position);
  const watches = trainers.filter((trainer) => trainer.mapId === insertion.mapId);
  const stakes = hasRaidStake(insertion.mapId)
    ? stakeGround(insertionMap, insertion.position, openExits, watches, standingGround(insertionMap))
    : undefined;
  const loot = generateLoot(content.maps, reservedTiles, rng, isReachable, stakes && { mapId: insertion.mapId, ground: stakes });
  // Out for a PIDGEY there is nothing else to be greedy for: one thing at a time.
  if (stakes && !outfitting.pidgeyMission) {
    const reserved = reservedTiles.get(insertion.mapId) ?? new Set<string>();
    loot[insertion.mapId] = [
      ...(loot[insertion.mapId] ?? []),
      ...layStakeTrail(
        insertion.mapId,
        insertionMap.width,
        stakes,
        reserved,
        createSeededRng((seed ^ STAKE_STREAM) >>> 0),
        outfitting.firstRaid === true || outfitting.secondRaid === true,
      ),
    ];
  }

  const open = secrets ? openOnMap(insertion.mapId, secrets) : [];
  const sleeping = secrets ? sleepingSecrets(secrets.conditions, secrets.known).filter((id) => secretsDrawnOn(insertion.mapId).has(id)) : [];
  layOpenSecrets(loot, insertionMap, open, createSeededRng((seed ^ SECRET_STREAM) >>> 0), isReachable);

  // One patch of tall grass glitters, a little off the walk to the stake, and
  // holds its place's rarest Pokemon (`world/shimmer.ts`). Last, on a stream
  // of its own and on a tile nothing else has, so it moves no other roll.
  const stake = (loot[insertion.mapId] ?? []).find((piece) => piece.id === `${insertion.mapId}/stake`);
  const shimmers = stakes !== undefined && hasShimmer(insertion.mapId) && !opening;
  const takenOnTheMap = (): Set<string> =>
    new Set([
      ...(reservedTiles.get(insertion.mapId) ?? []),
      ...(loot[insertion.mapId] ?? []).map((piece) => `${piece.position.x},${piece.position.y}`),
    ]);
  // Everybody standing on the map, where they stand and where they walk,
  // and this raid's trainers: the patch keeps clear of them all.
  const figuresOnTheMap = [
    ...insertionMap.entities.flatMap((entity) => [entity.position, ...(entity.idle?.roam ?? [])]),
    ...trainers.filter((trainer) => trainer.mapId === insertion.mapId).map((trainer) => trainer.position),
  ];
  // The place's own table as it is authored, which names its guest,
  // and what its grass holds at this raid's hour.
  const rarityAt = (tile: GridPosition): ShimmerRarity | undefined => {
    const district = districtAt(insertion.mapId, tile);
    const habitat = district?.encounters ?? insertionMap.encounters;
    const rolled = district?.encounters
      ? districtTableFor(district, night)
      : insertionMap.encounters && forTheHour(insertionMap.encounters, night);
    return rarestOf(rolled, habitat);
  };
  const laidShimmer = shimmers
    ? layShimmer(
        shimmerSeats(insertionMap, stakes.steps, takenOnTheMap(), stake ? stakeRoute(stakes, stake.position) : [], figuresOnTheMap),
        rarityAt,
        createSeededRng((seed ^ SHIMMER_STREAM) >>> 0),
      )
    : undefined;

  // The errand things, last of everything laid on the ground: the stake's
  // trail and the shimmer each choose among the tiles nothing has taken, so an
  // errand seated before them that took one of those tiles shortened the list
  // and the same roll chose the next one along. Brock's crate did it to the
  // stake once HIGH MOOR was redrawn - the stake stood a tile over - and a save
  // with an errand in hand stopped rolling the raid one without does. Every
  // piece down and the patch are reserved first, so the errand shares a tile
  // with none of them.
  for (const [mapId, pieces] of Object.entries(loot) as [WorldMapId, readonly WorldLoot[]][]) {
    for (const piece of pieces) {
      reserve(reservedTiles, mapId, piece.position);
    }
  }
  // Its tile is kept whether or not this team is shown it, so the errands
  // land where they would for a stronger one.
  if (laidShimmer) {
    reserve(reservedTiles, insertion.mapId, laidShimmer.position);
  }
  const guidedLoot = outfitting.guidedMission === undefined ? undefined : `errand-${outfitting.guidedMission.errandId}`;
  // A mission's thing is laid only where this landing walks to it without
  // stepping into a guard's reach: BROCK'S CRATE could lie beside THE POWDER
  // STORE, in a pocket shut by a trainer standing in its mouth and the level 11
  // ONIX's reach, and a fresh team that fought its way in lost the pack every
  // time - one mission 4 raid in twenty to forty (the mid-game look, 10 Dec 2026;
  // `world/missionWalk.ts`).
  const pastNoGuard =
    guidedLoot === undefined
      ? undefined
      : unguardedReach(insertionMap, insertion.position, trainers.filter((trainer) => trainer.mapId === insertion.mapId).map((trainer) => trainer.position));
  const kept = keepErrands(errands, content.maps, isReachable, createSeededRng((seed ^ KEEPSAKE_STREAM) >>> 0));
  const laidGuided = layErrands(
    loot,
    errands.filter((errand) => errand.keptIn === undefined),
    content.maps,
    reservedTiles,
    createSeededRng((seed ^ ERRAND_STREAM) >>> 0),
    isReachable,
    guidedLoot,
    // Only a held mission's thing is seated near: one followed in free play lies anywhere in its place, as any favour's does.
    outfitting.guidedMission?.held === true,
    pastNoGuard,
  );
  // A held mission's raid whose ground laid no stake - a new save's first,
  // MILLBROOK alone under the cloud, which has no seat for one or whose few
  // seats the raid's other pieces took - lays it a few steps past the thing
  // instead, the way its hunter will come (`layStakePastTheThing`). Asked of
  // the stake laid rather than of the ground, because a ground whose seats
  // were all taken laid nothing, and passed this by as if it had.
  const stakeLaid = (loot[insertion.mapId] ?? []).some((piece) => piece.id === `${insertion.mapId}/stake`);
  if (!stakeLaid && hasRaidStake(insertion.mapId) && outfitting.guidedMission?.held === true && laidGuided && (loot[insertion.mapId] ?? []).includes(laidGuided)) {
    // A raid that teaches the catch sends the player to the square's PIDGEY
    // first, and from there to the thing: past it is past that walk too.
    const teachesTheCatch = outfitting.catchLesson === true;
    const pastTheThing = layStakePastTheThing(
      insertionMap,
      insertion.position,
      teachesTheCatch ? firstCatchFigures(insertionMap.entities, insertion.position).map((figure) => figure.position) : [],
      laidGuided.position,
      openExits,
      watches,
      standingGround(insertionMap),
      reservedTiles.get(insertion.mapId) ?? new Set<string>(),
      createSeededRng((seed ^ STAKE_STREAM) >>> 0),
      outfitting.firstRaid === true || outfitting.secondRaid === true,
    );
    if (pastTheThing) {
      loot[insertion.mapId] = [...(loot[insertion.mapId] ?? []), pastTheThing];
    }
  }
  // On a mission the patch glitters by the way home from its thing instead, where
  // there is grass beside it: everything else of the raid is down, so nothing moves.
  const homeward = (): Shimmer | undefined => {
    const thing = (loot[insertion.mapId] ?? []).find((piece) => piece === laidGuided)?.position;
    if (!shimmers || !thing) {
      return undefined;
    }
    const [costs, links] = [compassCosts(insertionMap), playerLinks(insertionMap)];
    const walk = (from: GridPosition, to: GridPosition) => compassWalkOver(insertionMap.collision, insertionMap.width, from, to, costs, links);
    const exit = nearestOpenExit(
      extractionPoints.filter((point) => openExits.includes(point.position)),
      thing,
      insertionMap.collision,
      () => true,
      insertionMap.links,
    );
    const [there, home] = [walk(insertion.position, thing), exit && walk(thing, exit.position)];
    return there && home
      ? layShimmer(homewardSeats(insertionMap, stakes.steps, takenOnTheMap(), { there, home }, figuresOnTheMap), rarityAt, createSeededRng((seed ^ HOMEWARD_STREAM) >>> 0))
      : undefined;
  };
  const shimmer = shimmerFor(homeward(), outfitting.strongestLevel) ?? shimmerFor(laidShimmer, outfitting.strongestLevel);

  // Whoever holds a thing laid this raid stands on it (`world/heldThings.ts`),
  // looking the way a raid out for it comes. Nothing is rolled for him, so he
  // moves no other roll, and he stands in no other trainer's lists: the stake
  // and the walk straight out were laid before he was.
  const holders = (Object.entries(loot) as [WorldMapId, readonly WorldLoot[]][]).flatMap(([mapId, pieces]) =>
    pieces.flatMap((piece) =>
      piece.heldBy
        ? [holderEncounter(piece.id, piece.heldBy, mapId, piece.position, holderFacing(piece.position, mapId === isReachable.mapId ? isReachable.steps : undefined))]
        : [],
    ),
  );
  // And TEAM PLANET stand in the way of what they took, if this is a mission they are fought
  // on and the ground round it has room (`world/planetStandoff.ts`). Nothing is rolled for
  // them either, and nothing is moved: they take tiles nothing has.
  const outOnTheMap = laidGuided && (loot[insertion.mapId] ?? []).includes(laidGuided) ? outfitting.guidedMission?.errandId : undefined;
  const standoff = planetStandoffFor(outOnTheMap);
  const theirGround = (): [GridPosition[], StandoffGround] => [
    compassWalkOver(insertionMap.collision, insertionMap.width, insertion.position, laidGuided!.position, compassCosts(insertionMap, shimmer?.position), playerLinks(insertionMap)) ?? [],
    standoffGround(insertionMap, isReachable.steps, trainers, loot[insertion.mapId] ?? []),
  ];
  const stepsTo = ({ x, y }: GridPosition): number => isReachable.steps[y]?.[x] ?? -1;
  const standoffAt = standoff && (standoff.tug ? tugSeat(...theirGround()) : standoffSeat(...theirGround(), standoff.disguise !== undefined || standoff.net === true));
  // Or down a hole of their own beside it (`world/planetHole.ts`), on the same ground.
  const holeAt = outOnTheMap === PLANET_HOLE_ERRAND ? holeSeat(...theirGround()) : undefined;
  // Or on a trampoline of their own beside it (`world/planetBounce.ts`).
  const bounceAt = outOnTheMap === PLANET_BOUNCE_ERRAND ? bounceSeat(...theirGround()) : undefined;
  // Or gone fishing at the nearest water worth the name, with it open behind them (`world/planetFishing.ts`).
  const fishingAt = outOnTheMap === PLANET_FISHING_ERRAND ? fishingSeat(laidGuided!.position, theirGround()[1], (tile) => isFishingWater(insertionMap, tile), stepsTo) : undefined;
  // Or stood beside it with their arms out (`world/planetScarecrows.ts`).
  const crowsAt = outOnTheMap === PLANET_SCARECROWS_ERRAND ? scarecrowSeat(...theirGround()) : undefined;
  // Or none of them but MEOWTH, under the thing itself, at the picnic nearest to where it was laid (`world/planetHat.ts`).
  const hatAt = outOnTheMap === PLANET_HAT_ERRAND ? hatSeat(laidGuided!.position, theirGround()[1], stepsTo) : undefined;
  // Or nobody of theirs at all, and it is what is holding a house up (`world/hermitHut.ts`).
  const hutAt = outOnTheMap === HERMIT_HUT_ERRAND ? hutSeat(insertionMap, laidGuided!.position, theirGround()[1]) : undefined;
  const hadFrom = (hatAt ?? hutAt ?? fishingAt)?.start;
  if (hadFrom) {
    loot[insertion.mapId] = (loot[insertion.mapId] ?? []).map((piece) => (piece === laidGuided ? { ...piece, position: hadFrom } : piece));
  }
  if (standoff && standoffAt) {
    holders.push(standoffEncounter(standoff, insertion.mapId, standoffAt));
  }
  const keptGuided = kept.find((each) => each.errand.id === guidedLoot);
  // A thing the last raid lost is in its bag where the player fell, searched as a cache is.
  const waitingGuided = outfitting.guidedMission?.inTheLostHaul;
  const guided = laidGuided
    ? { itemId: laidGuided.itemId }
    : keptGuided
      ? { itemId: keptGuided.errand.itemId, cache: keptGuided.poiId }
      : waitingGuided
        ? { itemId: waitingGuided, cache: LOST_HAUL_BAG_ID }
        : undefined;
  const cacheFinds = Object.fromEntries(kept.map((each) => [each.poiId, each.pieces]));

  // One raid in three a legend's shadow crosses the sky (`world/omens.ts`):
  // rolled on a stream of its own, so it moves no other roll.
  const omen =
    hasOmens(insertion.mapId) && !opening
      ? layOmen(caughtLegends, createSeededRng((seed ^ OMEN_STREAM) >>> 0))
      : undefined;

  return {
    seed: seed >>> 0,
    insertion,
    ...(secrets ? { conditions: secrets.conditions } : {}),
    secrets: open,
    ...(sleeping.length > 0 ? { sleeping } : {}),
    ...(outfitting.stayingAway?.length ? { stayingAway: [...outfitting.stayingAway] } : {}),
    ...(shimmer ? { shimmer } : {}),
    ...(omen ? { omen } : {}),
    ...(holeAt ? { planetHole: { mapId: insertion.mapId, ...holeAt } } : {}),
    ...(bounceAt ? { planetBounce: { mapId: insertion.mapId, ...bounceAt } } : {}),
    ...(fishingAt ? { planetFishing: { mapId: insertion.mapId, ...fishingAt } } : {}),
    ...(crowsAt ? { planetScarecrows: { mapId: insertion.mapId, ...crowsAt } } : {}),
    ...(hatAt ? { planetHat: { mapId: insertion.mapId, ...hatAt } } : {}),
    ...(hutAt ? { hermitHut: { mapId: insertion.mapId, ...hutAt } } : {}),
    ...(carriedContract ? { contract: carriedContract } : {}),
    defeatedBosses: [...defeatedBosses],
    completedContracts: [...completedContracts],
    openedGates: [...openedGates],
    caughtLegends: [...caughtLegends],
    encounters,
    districtEncounters,
    night,
    loot,
    trainers: holders.length > 0 ? [...trainers, ...holders] : trainers,
    ...(stakes
      ? {
          roadsideTrainers: trainers
            .filter((trainer) => trainer.mapId === insertion.mapId && stakes.walkOut[trainer.position.y * insertionMap.width + trainer.position.x] === 1)
            .map((trainer) => trainer.trainer.id),
        }
      : {}),
    extractionPoints,
    ...(shortfallMs > 0 ? { clockShortfallMs: shortfallMs } : {}),
    ...(outfitting.pidgeyMission ? { pidgeyMission: true as const } : {}),
    ...(outfitting.firstRaid ? { stagedChase: true } : {}),
    ...(outfitting.catchLesson || outfitting.pidgeyMission ? { catchLesson: true } : {}),
    ...(guided ? { guidedMission: { errandId: outfitting.guidedMission!.errandId, ...guided, ...(outfitting.guidedMission!.held ? { held: true as const } : {}) } } : {}),
    ...(kept.length > 0 ? { cacheFinds } : {}),
    ...(clouded.length > 0 ? { clouded } : {}),
    hunter: applyHunterThreat(
      {
        // Rolled whatever it is replaced with, so a seed spends the same either way.
        spawnDelayMs: firstRaidDelay(
          rng.int(RUN_GENERATION_BOUNDS.hunterSpawnDelayMinimumMs, RUN_GENERATION_BOUNDS.hunterSpawnDelayMaximumMs),
          outfitting.firstRaid === true,
        ),
        aggressionStepsPerPlayerStep: rng.int(
          RUN_GENERATION_BOUNDS.hunterAggressionMinimum,
          RUN_GENERATION_BOUNDS.hunterAggressionMaximum,
        ),
        teamTierOffset: rng.int(
          RUN_GENERATION_BOUNDS.hunterTeamTierMinimum,
          RUN_GENERATION_BOUNDS.hunterTeamTierMaximum,
        ),
        // Replaced by the threat's own rival below; spends no randomness, so a
        // seed plays the same raid whoever is hunting it.
        rivalId: FIRST_HUNTER_RIVAL,
      },
      hunterThreat,
    ),
  };
}

/**
 * The ground a raid room shares (`raidRoom/`): the room map's loot, laid from
 * the room's own seed - which the database hands out - so every player in the
 * room lays the same pieces on the same tiles, and the database decides who
 * picks each one up (`take_raid_loot`).
 *
 * Every player's save has opened different doors, so the ground is laid as a
 * fresh save would see it - every gate shut, walked from the map's front door
 * - which is ground every member can reach whatever they have opened. It is
 * laid on a stream of its own, so nothing else in anybody's raid moves for it.
 */
export function generateRoomLoot(mapId: WorldMapId, roomSeed: number): readonly WorldLoot[] {
  const map = getWorldMap(mapId, []);
  const front = frontDoorFor(mapId);
  if (!front) {
    return [];
  }
  const walkable = stepDistances(map.collision, front.position, undefined, playerLinks(map));
  const isReachable: Reachability = {
    mapId,
    steps: walkable,
    reaches: (where, position) => where !== mapId || (walkable[position.y]?.[position.x] ?? -1) >= 0,
  };
  const reservedTiles = new Map<WorldMapId, Set<string>>();
  for (const dropIn of insertionsOn(mapId)) {
    reserve(reservedTiles, mapId, dropIn.position);
  }
  // A secret's nook is its own tile in a room's raid too (`generateRunPlan`):
  // what is laid there is the player's own (`withRoomLoot`).
  for (const nook of map.loot.filter((piece) => piece.secret !== undefined)) {
    reserve(reservedTiles, mapId, nook.position);
  }
  for (const point of extractionPointsOn(mapId)) {
    reserve(reservedTiles, mapId, point.position);
  }
  for (const poi of map.pois) {
    reserve(reservedTiles, mapId, poi.position);
  }
  reserveGuardedGround(reservedTiles, map);
  const rng = createSeededRng((roomSeed ^ ROOM_LOOT_STREAM) >>> 0);
  return generateLoot({ [mapId]: map } as Record<WorldMapId, WorldMapDefinition>, reservedTiles, rng, isReachable)[mapId] ?? [];
}

/**
 * Whether a piece this raid laid is its own whoever it raids with, rather than
 * ground a room shares. The stake (`raidStake.ts`) is worked out from this
 * raid's own landing and exits, and what a secret's nook holds from this save's
 * conditions and chart (`secrets.ts`), so a room never takes either - a friend
 * raid that dropped them had no reason to stay and no sea chest at the end of
 * the treasure hunt. `isErrand` is the caller's, which knows what the people at
 * this player's base are waiting on.
 */
export function isRaidsOwnLoot(loot: WorldLoot, isErrand: (loot: WorldLoot) => boolean): boolean {
  return isStakeTrail(loot) || loot.secret !== undefined || isErrand(loot);
}

/**
 * A raid's plan with its own map's loot replaced by the room's (`generateRoomLoot`).
 * What is this raid's own stays its own (`isRaidsOwnLoot`: the stake, a
 * secret's reward, and an errand's thing, which somebody at this player's base
 * is waiting on), and a room piece is left off any tile this raid has already
 * given to something else (a trainer, a way out, a contract stop, its own
 * pieces), so it never lands under somebody standing on it.
 */
export function withRoomLoot(
  plan: RunPlan,
  roomLoot: readonly WorldLoot[],
  isErrand: (loot: WorldLoot) => boolean,
): RunPlan {
  const mapId = plan.insertion.mapId;
  const taken = new Set<string>([
    ...plan.trainers.filter((trainer) => trainer.mapId === mapId).flatMap(trainerStandsOn).map(tileKey),
    ...plan.extractionPoints.filter((point) => point.mapId === mapId).map((point) => tileKey(point.position)),
    ...(plan.contract?.mapId === mapId ? plan.contract.markers.map((marker) => tileKey(marker.position)) : []),
    // The shimmering grass is this player's own patch, and nothing lies in it.
    ...(plan.shimmer ? [tileKey(plan.shimmer.position)] : []),
  ]);
  const own = (plan.loot[mapId] ?? []).filter((loot) => isRaidsOwnLoot(loot, isErrand));
  for (const loot of own) {
    taken.add(tileKey(loot.position));
  }
  // One piece to an id: a piece the raid keeps as its own is never laid twice.
  const ownIds = new Set(own.map((loot) => loot.id));
  const shared = roomLoot.filter((loot) => !ownIds.has(loot.id) && !taken.has(tileKey(loot.position)));
  return {
    ...plan,
    loot: { ...plan.loot, [mapId]: [...shared, ...own] },
    roomLootIds: shared.map((loot) => loot.id),
  };
}

/** The stream a room's shared loot is laid on, apart from every stream a raid's own plan uses. */
const ROOM_LOOT_STREAM = 0xc2b2ae35;

const DISTRICT_ENCOUNTER_STREAM = 0x9e3779b9;
const ERRAND_STREAM = 0x85ebca6b;
/** The keepsakes beside an errand kept in a landmark (`keepErrands`). */
const KEEPSAKE_STREAM = 0x7feb352d;
const STAKE_STREAM = 0x27d4eb2f;
/** The secrets' own stream (`world/secrets.ts`): only what a spent nook holds is rolled on it. */
const SECRET_STREAM = 0x165667b1;
/** The shimmering grass's own (`world/shimmer.ts`). */
const SHIMMER_STREAM = 0x3c6ef372;
/** The patch a mission's raid lays by the way home from its thing. */
const HOMEWARD_STREAM = 0x5be0cd19;
/** The omens' own (`world/omens.ts`). */
const OMEN_STREAM = 0x5bd1e995;

/** The secrets with a nook or a clue drawn on a map. */
function secretsDrawnOn(mapId: WorldMapId): ReadonlySet<string | undefined> {
  return new Set([
    ...(fileMap(mapId)?.file.itemSpots ?? []).map((spot) => spot.secret),
    ...(fileMap(mapId)?.file.pokemon ?? []).map((standing) => standing.secret),
    ...(fileMap(mapId)?.file.people ?? []).map((person) => person.secret),
    ...(fileMap(mapId)?.file.signs ?? []).map((sign) => sign.secret),
  ]);
}

/** The secrets open on a raid's map: condition held, nook drawn on this map. */
function openOnMap(mapId: WorldMapId, { conditions, known }: RunSecrets): readonly OpenSecret[] {
  const drawn = secretsDrawnOn(mapId);
  return openSecrets(conditions)
    .filter((id) => drawn.has(id))
    .map((id) => {
      const reward = nextReward(secretById(id)!, known);
      return reward ? { id, reward } : { id };
    });
}

/**
 * Lays what an open secret's spot holds, on the spot itself: its next item,
 * or - once everything in it has been found - a berry off the secrets' own
 * stream, so a nook goes on answering its clue. A spot this raid cannot walk
 * to holds nothing today, as a prize behind a shut door does not.
 */
function layOpenSecrets(
  loot: Record<WorldMapId, readonly WorldLoot[]>,
  map: WorldMapDefinition,
  open: readonly OpenSecret[],
  rng: ReturnType<typeof createSeededRng>,
  isReachable: Reachability,
): void {
  const laid: WorldLoot[] = [];
  for (const secret of open) {
    for (const nook of map.loot.filter((piece) => piece.secret === secret.id)) {
      if (!isReachable.reaches(map.id, nook.position)) {
        continue;
      }
      if (secret.reward?.kind === 'item') {
        laid.push({ ...nook, itemId: secret.reward.itemId, quantity: 1 });
      } else if (secret.reward === undefined) {
        laid.push({ ...nook, itemId: SPENT_NOOK_BERRIES[rng.int(0, SPENT_NOOK_BERRIES.length - 1)], quantity: 1 });
      }
    }
  }
  if (laid.length > 0) {
    loot[map.id] = [...(loot[map.id] ?? []), ...laid];
  }
}

const firstRaidDelay = (rolledMs: number, firstRaid: boolean): number => (firstRaid ? FIRST_RAID_CHASE_MS : rolledMs);

function varyEncounterTable(
  table: WildEncounterTable,
  rng: ReturnType<typeof createSeededRng>,
): WildEncounterTable {
  return {
    stepEncounterRate: clamp(
      table.stepEncounterRate + (rng.int(-2, 2) / 100),
      RUN_GENERATION_BOUNDS.encounterRateMinimum,
      RUN_GENERATION_BOUNDS.encounterRateMaximum,
    ),
    entries: table.entries.map((entry) => {
      const levelShift = rng.int(
        -RUN_GENERATION_BOUNDS.encounterLevelVariance,
        RUN_GENERATION_BOUNDS.encounterLevelVariance,
      );
      return {
        ...entry,
        minLevel: Math.max(1, entry.minLevel + levelShift),
        maxLevel: Math.max(1, entry.maxLevel + levelShift),
        weight: Math.max(1, entry.weight + rng.int(-1, 1)),
      };
    }),
  };
}

/**
 * Every authored exit a run can actually walk to is offered. Randomising which
 * exits exist used to leave whole runs with a single gate, which removes the
 * extraction choice the game is built around; run variance now lives in *when*
 * an unconditioned exit opens, never in whether it is there at all. Authored
 * conditions - the Floodplain's ferry signal and radio - are map design and are
 * passed through untouched.
 */
function generateExtractionPoints(
  points: readonly ExtractionPoint[],
  rng: ReturnType<typeof createSeededRng>,
  insertion: RunInsertion,
  maps: Readonly<Record<WorldMapId, WorldMapDefinition>>,
  isReachable: Reachability,
  // How short the raid's clock is: an authored timed exit opens that much
  // sooner, so it is as far before the end as it was drawn to be.
  shortfallMs: number,
): ExtractionPoint[] {
  const reachableMaps = mapsReachableFrom(insertion.mapId, maps);
  const available = points.filter((point) => reachableMaps.has(point.mapId));
  // One exit is open from the first second, so leaving early is always possible
  // - and it has to be one this raid can walk to, or a drop-in behind a shut
  // gate is promised a door on the far side of it.
  const walkable = available.filter(
    (point) => point.mapId === insertion.mapId && isReachable.reaches(point.mapId, point.position),
  );
  // Where the map already authors one - an exit that is always open, in reach -
  // the promise is kept and nothing is forced. It used to force the first exit
  // with no authored requirement regardless, and on every map but the
  // Floodplain that is the *timed* one: the Mill Stair, the Route Outpost and
  // the Forest Clearing read EXTRACT OPEN at 0:00 on every seed, under signs
  // that say they open later.
  const alreadyOpen = walkable.some((point) => point.requirement?.kind === 'always');
  const guaranteed = alreadyOpen
    ? undefined
    : (walkable.find((point) => point.requirement === undefined) ??
      walkable[0] ??
      available.find((point) => point.mapId === insertion.mapId) ??
      available[0]);
  // Exits this raid can walk to now are listed first. Whoever names the
  // first exit on the map, and naming one on the far side of a shut gate would
  // send the player to a door they cannot reach. Order is otherwise authored.
  const walkableNow = new Set(walkable);
  const ordered = [
    ...available.filter((point) => walkableNow.has(point)),
    ...available.filter((point) => !walkableNow.has(point)),
  ];
  return ordered.map((point) => {
    if (point.requirement?.kind === 'elapsed') {
      const unlockAtMs = authoredTimeIn(point.requirement.unlockAtMs, shortfallMs);
      return unlockAtMs === point.requirement.unlockAtMs
        ? point
        : { ...point, unlockAtMs, requirement: { kind: 'elapsed' as const, unlockAtMs } };
    }
    if (point.requirement) {
      return point;
    }
    if (point === guaranteed) {
      return { ...point, unlockAtMs: 0 };
    }
    return {
      ...point,
      unlockAtMs: clamp(
        point.unlockAtMs +
          rng.int(
            -RUN_GENERATION_BOUNDS.extractionUnlockVarianceMs,
            RUN_GENERATION_BOUNDS.extractionUnlockVarianceMs,
          ),
        RUN_GENERATION_BOUNDS.extractionUnlockMinimumMs,
        RUN_GENERATION_BOUNDS.extractionUnlockMaximumMs,
      ),
    };
  });
}

/**
 * Brock's beacon: the landing itself becomes a way out, late.
 *
 * It stands on the insertion tile rather than on a tile authored for it, which
 * is what lets one upgrade serve every map without touching any of them - the
 * landing is reachable by construction, `mapStructure.testkit.ts` already keeps
 * every trainer watch off it, and it is reserved against loot and trainers a
 * few lines above. It changes a route rather than shortening one: the way home
 * can be the way you came, but only for a raid that stayed in long enough.
 *
 * It carries an authored `elapsed` requirement so the generator's timing
 * variance passes it through untouched, and consumes no randomness, so a
 * seed plays the same raid with or without it. A map that already authors an
 * exit on its landing gets nothing, rather than two exits on one tile.
 */
function beaconExit(
  insertion: RunInsertion,
  points: readonly ExtractionPoint[],
  outfitting: RunOutfitting,
): ExtractionPoint[] {
  const unlockAtMs = outfitting.beaconUnlockAtMs;
  if (
    unlockAtMs === undefined ||
    !Number.isFinite(unlockAtMs) ||
    points.some(
      (point) =>
        point.mapId === insertion.mapId &&
        point.position.x === insertion.position.x &&
        point.position.y === insertion.position.y,
    )
  ) {
    return [];
  }
  const opensAtMs = Math.max(0, Math.floor(unlockAtMs));
  return [
    {
      mapId: insertion.mapId,
      position: { ...insertion.position },
      label: BEACON_EXIT_LABEL,
      unlockAtMs: opensAtMs,
      requirement: { kind: 'elapsed', unlockAtMs: opensAtMs },
    },
  ];
}

/** The set of maps a raid can walk to from its insertion, following warps. */
function mapsReachableFrom(
  originMapId: WorldMapId,
  maps: Readonly<Record<WorldMapId, WorldMapDefinition>>,
): ReadonlySet<WorldMapId> {
  const reachable = new Set<WorldMapId>([originMapId]);
  const pending: WorldMapId[] = [originMapId];
  while (pending.length > 0) {
    for (const warp of maps[pending.pop()!]?.warps ?? []) {
      if (!reachable.has(warp.destinationMapId)) {
        reachable.add(warp.destinationMapId);
        pending.push(warp.destinationMapId);
      }
    }
  }
  return reachable;
}

/**
 * A trainer's Pokemon fresh for this raid - full health, full PP, nothing it
 * learned last time - knowing the moves its trainer authored for it. Rebuilt
 * from species and level alone it walked its learnset again, which dropped
 * every moveset a trainer was given on purpose: Misty's Staryu forgot the Rain
 * Dance her gym is built on, and the quarry Machop its Rock Smash.
 */
function freshTrainerPokemon(pokemon: Pokemon): Pokemon {
  const fresh = new Pokemon(pokemon.base, pokemon.level);
  fresh.moves = pokemon.moves.map((move) => new Move(move.base));
  return fresh;
}

function generateTrainers(
  trainers: readonly RunTrainerEncounter[],
  maps: Readonly<Record<WorldMapId, WorldMapDefinition>>,
  reservedTiles: Map<WorldMapId, Set<string>>,
  rng: ReturnType<typeof createSeededRng>,
  isReachable: Reachability,
): RunTrainerEncounter[] {
  return trainers.map((trainer) => {
    if (trainer.fixedPosition) {
      reserve(reservedTiles, trainer.mapId, trainer.position);
      return {
        ...trainer,
        trainer: {
          ...trainer.trainer,
          party: trainer.trainer.party.map(freshTrainerPokemon),
        },
      };
    }
    const candidates = validTiles(maps[trainer.mapId], reservedTiles.get(trainer.mapId), isReachable);
    const position = candidates.length > 0 ? seatOn(rng.pick(candidates)) : trainer.position;
    reserve(reservedTiles, trainer.mapId, position);
    return {
      ...trainer,
      position,
      trainer: {
        ...trainer.trainer,
        party: trainer.trainer.party.map(freshTrainerPokemon),
      },
    };
  });
}

function generateLoot(
  maps: Readonly<Record<WorldMapId, WorldMapDefinition>>,
  reservedTiles: Map<WorldMapId, Set<string>>,
  rng: ReturnType<typeof createSeededRng>,
  isReachable: Reachability,
  // The raid's own ground a walk straight out could call in on: nothing ordinary
  // is seated there. A piece that names a district still lies in its district.
  stakes?: { readonly mapId: WorldMapId; readonly ground: StakeGround },
): Record<WorldMapId, readonly WorldLoot[]> {
  const generatedByMap = {} as Record<WorldMapId, readonly WorldLoot[]>;
  for (const map of Object.values(maps)) {
    // A piece with its own `chance` is rolled on its own and is not part of the
    // pool the floor below is measured against. Both halves are drawn from the
    // same seeded stream in the same order every time, so a seed still plays
    // the same raid.
    // The pool is what this raid can reach: a piece that lies in a place behind
    // a door this save has not opened - Ember Isle's hoard, reached only from
    // inside the Coast Misty holds - cannot be laid, so it is no part of the
    // floor below either, or half the pool would quietly be less than half.
    // A secret's nook is no part of the pool: it is laid by `layOpenSecrets`.
    // Nor is a piece whose own spot this raid cannot walk to. The pool is drawn
    // at the density the map was drawn with, and re-seating every piece on the
    // ground that is open would pile the whole map's loot onto whatever is: a
    // new save's raid under the portal's cloud (`world/valeCloud.ts`) laid all
    // of Greystone Vale's 173 pieces on Millbrook alone, eighty-odd within a
    // few screens of the landing, where its own ground was drawn with seven.
    // A district is asked about once a raid, however many pieces name it: a
    // district out of reach is scanned to its last tile.
    const districtOpen = new Map<string, boolean>();
    const layable = (item: WorldLoot): boolean => {
      if (isPlayerMapId(map.id) || item.district === undefined) {
        return isReachable.reaches(map.id, item.position);
      }
      if (!districtOpen.has(item.district)) {
        districtOpen.set(item.district, districtReached(map.id, item.district, isReachable));
      }
      return districtOpen.get(item.district)!;
    };
    const pool = map.loot.filter(
      (item) => item.secret === undefined && item.chance === undefined && layable(item),
    );
    const rare = map.loot
      .filter(
        (item) => item.secret === undefined && item.chance !== undefined && rng.int(1, 1_000) <= Math.round(item.chance * 1_000),
      )
      .filter(layable);
    // At least half a map's loot is present, so exploring is reliably worth the risk.
    const count = rng.int(Math.ceil(pool.length / 2), pool.length);
    if (isPlayerMapId(map.id)) {
      // A maker's spot is the place, so a prize on one - the Card Key - lies
      // on its own spot when its odds come up, and nowhere else.
      generatedByMap[map.id] = [
        ...layItemSpots(map.id, pool, count, rng, isReachable),
        ...rare.filter((spot) => isReachable.reaches(map.id, spot.position)),
      ];
      continue;
    }
    const items = [...rng.shuffle(pool).slice(0, count), ...rare];
    const candidates = rng.shuffle(validTiles(map, reservedTiles.get(map.id), isReachable));
    // One shuffle of the map's free ground per raid, read two ways. An ordinary
    // piece takes the next tile off it; a piece that names a district takes the
    // first tile on it that is inside that district. Filtering the same list is
    // what keeps this cheap - asking `validTiles` again per prize is a whole
    // scan of a 128x128 map, and this loop runs five hundred times per landing
    // in `runGeneration.test.ts`.
    const taken = new Set<string>();
    let next = 0;
    const walkOut = stakes?.mapId === map.id ? stakes.ground.walkOut : undefined;
    const generated: WorldLoot[] = [];
    for (const item of items) {
      // A piece that names a district is seated in that district and nowhere
      // else: the tile moves every raid, the place does not. A district this
      // raid cannot walk to - behind a gate it has not opened - simply does not
      // hold its prize, which is the honest answer and the one the map already
      // makes: the Water Stone is on the headland, and if you cannot get onto
      // the headland there is no Water Stone today.
      let position: GridPosition | undefined;
      if (item.district !== undefined) {
        const areas = districtsForMap(map.id).find(
          (candidate) => candidate.id === item.district,
        )?.areas;
        const district = item.district;
        const seat = areas
          ? (candidates.find((tile) => !taken.has(tile.key) && namedFor(map.id, tile, district)) ??
            candidates.find((tile) => inAreas(tile, areas) && !taken.has(tile.key)))
          : undefined;
        if (seat === undefined) {
          continue;
        }
        position = seatOn(seat);
      } else {
        while (
          next < candidates.length &&
          (taken.has(candidates[next].key) || walkOut?.[candidates[next].index] === 1)
        ) {
          next += 1;
        }
        const seat = candidates[next];
        position = seat ? seatOn(seat) : item.position;
        next += 1;
      }
      taken.add(tileKey(position));
      reserve(reservedTiles, map.id, position);
      generated.push({ ...item, position });
    }
    generatedByMap[map.id] = generated;
  }
  return generatedByMap;
}

/**
 * Lays the errand things (`hub/errands.ts`) after everything else, on tiles
 * nothing this raid has taken, each in its own district - the place the giver
 * named - on a stream of its own, so a save with an errand in hand rolls every
 * other piece of the raid exactly as one without.
 *
 * An errand whose place this raid cannot walk to, behind a door not yet open,
 * is simply not laid, as a prize is not: Oak's wireless has no key for it rather than
 * pointing at ground nobody can reach.
 */
function layErrands(
  loot: Record<WorldMapId, readonly WorldLoot[]>,
  errands: readonly WorldLoot[],
  maps: Readonly<Record<WorldMapId, WorldMapDefinition>>,
  reservedTiles: Map<WorldMapId, Set<string>>,
  rng: ReturnType<typeof createSeededRng>,
  isReachable: Reachability,
  /** The loot id of the mission's thing the raid is out for, handed back as laid. */
  guidedId?: string,
  /** Whether it is seated a short walk from the landing (`guidedSeats`), as a held mission's is. */
  seatNear = false,
  /**
   * How far the landing walks to each tile without stepping into a guard's
   * reach (`unguardedReach`): the mission's thing lies only where this reaches,
   * wherever its place has such a tile.
   */
  pastNoGuard?: readonly Int32Array[],
): WorldLoot | undefined {
  let guided: WorldLoot | undefined;
  for (const errand of errands) {
    const map = Object.values(maps).find((candidate) =>
      districtsForMap(candidate.id).some((district) => district.id === errand.district),
    );
    const areas = map
      ? districtsForMap(map.id).find((district) => district.id === errand.district)?.areas
      : undefined;
    const district = errand.district;
    if (!map || !areas || district === undefined) {
      continue;
    }
    const inAnyArea = validTiles(map, reservedTiles.get(map.id), isReachable).filter((tile) => inAreas(tile, areas));
    const named = inAnyArea.filter((tile) => namedFor(map.id, tile, district));
    const inPlace = named.length > 0 ? named : inAnyArea;
    const isMission = errand.id === guidedId && map.id === isReachable.mapId;
    const unguarded = isMission && pastNoGuard ? inPlace.filter((tile) => (pastNoGuard[tile.y]?.[tile.x] ?? -1) >= 0) : inPlace;
    const free = unguarded.length > 0 ? unguarded : inPlace;
    // Somebody holds it (`world/heldThings.ts`): he stands only where every
    // tile round him is open ground, and out of the tall grass where his place
    // has ground like that - stood in it, RUFUS was half a figure, his legs
    // under the grass (the missions phone test, 10 Dec 2026). With nowhere
    // open in its place this raid, it lies loose, as it always did.
    const open = errand.heldBy ? free.filter((tile) => openAllRound(map, tile)) : [];
    const clear = open.filter((tile) => !isTallGrassInMap(map, tile));
    const standing = clear.length > 0 ? clear : open;
    const held = standing.length > 0;
    const ground = held ? standing : free;
    const seats = seatNear && isMission ? guidedSeats(map, ground, isReachable.steps) : ground;
    if (seats.length === 0) {
      continue;
    }
    const position = seatOn(seats[rng.int(0, seats.length - 1)]);
    reserve(reservedTiles, map.id, position);
    const { heldBy, ...loose } = errand;
    const laid = heldBy && held ? { ...errand, position } : { ...loose, position };
    loot[map.id] = [...(loot[map.id] ?? []), laid];
    if (errand.id === guidedId) {
      guided = laid;
    }
  }
  return guided;
}

/**
 * The errands kept in a landmark rather than laid (`Errand.keptIn`): each goes
 * into the search of the landmark of that name on its map, if this raid can
 * walk to it, beside one of its keepsakes - and one raid in two a second, a
 * different one. Rolled on a stream of their own, so keeping one moves no
 * other roll. A landmark nobody can reach this raid keeps nothing, as an
 * errand whose place is behind a shut door is not laid.
 */
function keepErrands(
  errands: readonly WorldLoot[],
  maps: Readonly<Record<WorldMapId, WorldMapDefinition>>,
  isReachable: Reachability,
  rng: ReturnType<typeof createSeededRng>,
): { readonly errand: WorldLoot; readonly poiId: string; readonly pieces: readonly { readonly itemId: ItemId; readonly quantity: number }[] }[] {
  return errands.flatMap((errand) => {
    const keptIn = errand.keptIn;
    if (!keptIn) {
      return [];
    }
    const label = keptIn.landmark.toUpperCase();
    const poi = Object.values(maps)
      .flatMap((map) => map.pois.map((each) => ({ map, poi: each })))
      .find(({ map, poi: each }) => each.label === label && isReachable.reaches(map.id, each.position))?.poi;
    // Rolled whether or not it is kept, so a seed spends the same either way.
    const keepsakes = rng.shuffle(keptIn.keepsakes).slice(0, rng.chance(SECOND_KEEPSAKE_CHANCE) ? 2 : 1);
    if (!poi) {
      return [];
    }
    return [{ errand, poiId: poi.id, pieces: [{ itemId: errand.itemId, quantity: 1 }, ...keepsakes.map((itemId) => ({ itemId, quantity: 1 }))] }];
  });
}

/** How often an errand kept in a landmark has a second keepsake beside it: one raid in two. */
export const SECOND_KEEPSAKE_CHANCE = 0.5;

/**
 * How far every tile is from `from` by a walk that never steps into a guard's
 * reach (`guardedTiles`), and -1 where every way there passes one: what a
 * player who will not fight a guard can walk to. Everybody standing about -
 * the map's people and Pokémon, and this raid's `trainers` - is a wall to it,
 * as they are to the player, who steps round them.
 */
function unguardedReach(map: WorldMapDefinition, from: GridPosition, trainers: readonly GridPosition[]): readonly Int32Array[] {
  const walls = new Set(guardedTiles(map.entities, (each) => map.collision[each.y]?.[each.x] !== false).map(tileKey));
  for (const standing of [...map.entities.map((entity) => entity.position), ...trainers]) {
    walls.add(tileKey(standing));
  }
  return stepDistances(map.collision, from, walls, playerLinks(map));
}

/**
 * How far from the landing, in walking steps, a guided mission's thing is laid
 * (the guided-missions plan, 4 Dec 2026): a short, honest walk on a first raid,
 * past the square but never out of the village.
 */
export const GUIDED_SEAT_STEPS = { least: 25, most: 45 } as const;

/**
 * Where a guided mission's thing may lie: on open ground rather than in tall
 * grass, `GUIDED_SEAT_STEPS` from the landing. A place with no tile in that
 * band offers the tiles nearest it, so the thing is still laid. Every seat is
 * already off the guards' ground (`reserveGuardedGround`).
 */
function guidedSeats(map: WorldMapDefinition, seats: readonly StandingTile[], steps: readonly Int32Array[]): StandingTile[] {
  const open = seats.filter((tile) => !isTallGrassInMap(map, tile) && steps[tile.y][tile.x] >= 0);
  const off = (tile: StandingTile): number => {
    const walk = steps[tile.y][tile.x];
    return walk < GUIDED_SEAT_STEPS.least ? GUIDED_SEAT_STEPS.least - walk : walk > GUIDED_SEAT_STEPS.most ? walk - GUIDED_SEAT_STEPS.most : 0;
  };
  const nearest = Math.min(...open.map(off));
  return open.filter((tile) => off(tile) === nearest);
}

/**
 * A file map's loot: the maker drew each item spot on a tile, and the tile is
 * the promise - a reward at the end of a dead end or behind a trainer is the
 * whole reason to place one. So the spots are never re-seated. What a raid
 * rolls is which of them are laid (half to all, as a shipped pool) and what is
 * in each, by dealing the pool's contents out across the spots that are laid.
 * `mapFileChecks` already keeps every spot off every other authored tile.
 */
function layItemSpots(
  mapId: WorldMapId,
  spots: readonly WorldLoot[],
  count: number,
  rng: ReturnType<typeof createSeededRng>,
  isReachable: Reachability,
): WorldLoot[] {
  const laid = rng.shuffle(spots).slice(0, count);
  const contents = rng.shuffle(spots);
  return laid
    .map((spot, index) => ({
      ...spot,
      itemId: contents[index].itemId,
      quantity: contents[index].quantity,
    }))
    .filter((spot) => isReachable.reaches(mapId, spot.position));
}

/** What this raid can walk to from where it dropped in. */
interface Reachability {
  /** Whether it can walk to this tile. */
  readonly reaches: (mapId: WorldMapId, position: GridPosition) => boolean;
  /**
   * The one map a shut gate can cut it off from part of, and the walk across
   * it: every other map is reached whole, which is what lets `validTiles` ask
   * a row of an array rather than a question per tile.
   */
  readonly mapId: WorldMapId;
  readonly steps: readonly Int32Array[];
}

/** Whether this raid can walk to any tile of a district. */
function districtReached(mapId: WorldMapId, districtId: string, isReachable: Reachability): boolean {
  const areas = districtsForMap(mapId).find((candidate) => candidate.id === districtId)?.areas ?? [];
  return areas.some((area) => {
    for (let y = area.y; y < area.y + area.height; y += 1) {
      for (let x = area.x; x < area.x + area.width; x += 1) {
        if (isReachable.reaches(mapId, { x, y })) {
          return true;
        }
      }
    }
    return false;
  });
}

/**
 * Whether the plate on this tile names this district. Districts overlap, and
 * the first listed names the tiles they share, so a tile inside THE GREY
 * STONES' rectangle can be under THE LITTLE STONES' plate - where a mission's
 * CHAMPION BELT lay while its keeper said "It's up at THE GREY STONES" (the
 * later-missions hunt, 6 Dec 2026). A piece that names a district lies on
 * ground named for it, and anywhere in its rectangles only where none is.
 */
function namedFor(mapId: WorldMapId, tile: GridPosition, district: string): boolean {
  return districtAt(mapId, tile)?.id === district;
}

/** Whether a tile falls inside any of a district's rectangles. */
function inAreas(tile: GridPosition, areas: readonly DistrictArea[]): boolean {
  return areas.some(
    (area) =>
      tile.x >= area.x &&
      tile.x < area.x + area.width &&
      tile.y >= area.y &&
      tile.y < area.y + area.height,
  );
}

/**
 * The tiles of `standingGround` this raid may still seat something on, shared
 * rather than copied: only the handful actually chosen become positions, through
 * `seatOn`, so a raid does not build an object for every free tile of every map
 * to keep thirty of them.
 */
function validTiles(
  map: WorldMapDefinition,
  reserved: ReadonlySet<string> = new Set(),
  isReachable?: Reachability,
): StandingTile[] {
  const steps = isReachable?.mapId === map.id ? isReachable.steps : undefined;
  // The reserved tiles as a mask, so the scan below reads an array rather than
  // hashing a string per tile of the map.
  const taken = new Uint8Array(map.width * map.height);
  for (const key of reserved) {
    const comma = key.indexOf(',');
    const x = Number(key.slice(0, comma));
    const y = Number(key.slice(comma + 1));
    if (x >= 0 && y >= 0 && x < map.width && y < map.height) {
      taken[y * map.width + x] = 1;
    }
  }
  const tiles: StandingTile[] = [];
  for (const tile of standingGround(map)) {
    if (taken[tile.index] === 1 || (steps !== undefined && steps[tile.y][tile.x] < 0)) {
      continue;
    }
    tiles.push(tile);
  }
  return tiles;
}

/** A chosen tile as a position of its own, never the shared one. */
function seatOn(tile: StandingTile): GridPosition {
  return { x: tile.x, y: tile.y };
}

/**
 * Every tile of a map anything could be seated on before this raid has
 * reserved any of it - walkable, no warp or standing figure on it, and nothing
 * drawn over it - in the row order `validTiles` hands them out in, keyed once.
 * A tile under canopy is ground a figure walks under, never one a thing is
 * found on: a conifer's tip, a roof's back edge and an arch's span are all
 * drawn above whatever stands there, and a Radio Valve seated behind a tip in
 * Viridian City showed as a grey smudge a player would walk past. It depends on nothing
 * but the map, which is built once per gate state and kept, so it is worked out
 * once per map rather than once per piece of loot per raid: this scan of every
 * map was most of what generating a raid cost, and `runGeneration.test.ts`
 * generates twenty-five thousand of them.
 */
const standingGroundByMap = new WeakMap<WorldMapDefinition, readonly StandingTile[]>();

interface StandingTile {
  readonly x: number;
  readonly y: number;
  readonly key: string;
  /** `y * width + x`. */
  readonly index: number;
}

/** `standingGround` as a mask, one byte a tile, for asking about a tile's neighbours. */
const standingMaskByMap = new WeakMap<WorldMapDefinition, Uint8Array>();

function standingMask(map: WorldMapDefinition): Uint8Array {
  const known = standingMaskByMap.get(map);
  if (known) {
    return known;
  }
  const mask = new Uint8Array(map.width * map.height);
  for (const tile of standingGround(map)) {
    mask[tile.index] = 1;
  }
  standingMaskByMap.set(map, mask);
  return mask;
}

/**
 * Whether all eight tiles round this one are standing ground, so a figure
 * stood on it walls nothing off - its four sides join round its corners - and
 * can be come at, and spoken to, from any side (`world/heldThings.ts`).
 */
function openAllRound(map: WorldMapDefinition, tile: GridPosition): boolean {
  const standing = standingMask(map);
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const x = tile.x + dx;
      const y = tile.y + dy;
      if ((dx !== 0 || dy !== 0) && (x < 0 || y < 0 || x >= map.width || y >= map.height || standing[y * map.width + x] !== 1)) {
        return false;
      }
    }
  }
  return true;
}

/**
 * The ground TEAM PLANET could stand in the way on: walked to from the landing, with
 * no trainer, no guard's reach, nobody walking about and nothing lying there.
 */
function standoffGround(
  map: WorldMapDefinition,
  fromLanding: readonly Int32Array[],
  trainers: readonly RunTrainerEncounter[],
  laid: readonly WorldLoot[],
): StandoffGround {
  const standing = standingMask(map);
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  const isWall = (tile: GridPosition): boolean => map.collision[tile.y]?.[tile.x] !== false;
  const taken = new Set([
    ...map.entities.flatMap((entity) => [entity.position, ...(entity.idle?.roam ?? [])]),
    ...guardedTiles(map.entities, isWall),
    ...map.pois.map((poi) => poi.position),
    ...extractionPointsOn(map.id).map((point) => point.position),
    ...trainers.filter((trainer) => trainer.mapId === map.id).flatMap((trainer) => [trainer.position, ...trainerSightTiles(trainer, isWall)]),
    ...laid.map((piece) => piece.position),
  ].map(key));
  // Going round them is never through a guard: on two raids it was, past the quarry's ONIX (22 Dec 2026).
  const others = trainers.filter((trainer) => trainer.mapId === map.id).flatMap(trainerStandsOn);
  const keptOff = new Set([...map.entities.map((entity) => entity.position), ...guardedTiles(map.entities, isWall), ...others].map(key));
  return {
    open: (tile) =>
      tile.x >= 0 && tile.y >= 0 && tile.x < map.width && tile.y < map.height &&
      standing[tile.y * map.width + tile.x] === 1 && (fromLanding[tile.y]?.[tile.x] ?? -1) >= 0 && !taken.has(key(tile)),
    walked: (tile) => !isWall(tile) && !keptOff.has(key(tile)),
    inGrass: (tile) => isTallGrassInMap(map, tile),
  };
}

function standingGround(map: WorldMapDefinition): readonly StandingTile[] {
  const known = standingGroundByMap.get(map);
  if (known) {
    return known;
  }
  const warpTiles = new Set(map.warps.map((warp) => tileKey(warp.source)));
  const entityTiles = new Set(map.entities.map((entity) => tileKey(entity.position)));
  const canopy = map.layers.canopy.tiles;
  const tiles: StandingTile[] = [];
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      const key = `${x},${y}`;
      if (!map.collision[y][x] && canopy[y][x] < 0 && !warpTiles.has(key) && !entityTiles.has(key)) {
        tiles.push({ x, y, key, index: y * map.width + x });
      }
    }
  }
  standingGroundByMap.set(map, tiles);
  return tiles;
}

/**
 * Where a map's guards sit and all they reach (`world/guards.ts`): loot there
 * would be a fight nobody priced. Asked by a raid's own loot and by a room's
 * shared ground alike.
 */
function reserveGuardedGround(tiles: Map<WorldMapId, Set<string>>, map: WorldMapDefinition): void {
  for (const tile of guardedTiles(map.entities, (each) => map.collision[each.y]?.[each.x] !== false)) {
    reserve(tiles, map.id, tile);
  }
}

function reserve(tiles: Map<WorldMapId, Set<string>>, mapId: WorldMapId, position: { x: number; y: number }): void {
  const reserved = tiles.get(mapId) ?? new Set<string>();
  reserved.add(tileKey(position));
  tiles.set(mapId, reserved);
}

function tileKey(position: { x: number; y: number }): string {
  return `${position.x},${position.y}`;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}
