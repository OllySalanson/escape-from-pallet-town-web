import type { MapLift } from './world/lifts';
import type { MapSailing } from './world/sailing';
import {
  linkTable,
  type Direction,
  type GridLinks,
  type GridPosition,
} from './movement/gridMovement';
import {
  PALLET_TALL_GRASS,
  VIRIDIAN_FOREST_TALL_GRASS,
  VIRIDIAN_TERRACE_WILDLIFE,
  type WildEncounterTable,
} from './pokemon/encounters';
import { applyGates, gatesForMap, gateStateKey, type MapGate } from './world/gates';
import { interiorsForMap, lidAt, type MapInterior } from './world/interiors';
import type { WorldLoot } from './world/loot';
import type { MapSketch } from './world/mapGrid';
import { sketchFloodplainRelay } from './world/maps/floodplainRelay';
import { sketchPalletTown } from './world/maps/palletTown';
import { sketchRoute1 } from './world/maps/route1';
import { sketchViridianCity } from './world/maps/viridianCity';
import { sketchViridianForest } from './world/maps/viridianForest';
import { INSIDE_MARGIN, insideLinks, insidesForMap } from './world/buildingInsides';
import { composeAreas, searchedLinks, type ComposedMap, type PlacedArea } from './world/mapAreas';
import type { PlayerMapId } from './world/mapFile';
import { entitiesForMap, standsIn, type WorldEntity } from './world/npcs';
import { builtInFileMap, playerMap, playerMaps } from './world/playerMaps';
import { PLAYER_MAP_TILESET } from './world/tileset/playerMapTileset';
import { poisForMap, type WorldPoi } from './world/pois';
import { buildMapLayers, type MapLayers } from './world/tiles';
import type { TilesetCatalogue } from './world/tileset/catalogue';
import type { Material } from './world/tileset/materials';
import { CLASSIC_TILESET } from './world/tileset/classicTileset';
import { FLOOD_TOWN_TILESET } from './world/tileset/floodTownTileset';
import { KANTO_TILESET } from './world/tileset/kantoTileset';

export { CLASSIC_TILE } from './world/tileset/classicTileset';
export type { MapLayers, TileLayer } from './world/tiles';

export type { MapGate } from './world/gates';
export type { MapInterior } from './world/interiors';

export const TILE_SIZE = 16;

/**
 * How a warp is set off: by finishing a step onto it, by the interact key, or
 * by pressing `toward` while standing on it - into a door, or off a room's mat,
 * which is how every way through on a player's map is gone through.
 */
export type WarpActivation = 'step' | 'interact' | 'push';

export interface MapWarp {
  readonly source: GridPosition;
  readonly destinationMapId: WorldMapId;
  readonly destination: GridPosition;
  readonly facing: Direction;
  readonly activation: WarpActivation;
  /** The way a `push` warp is pressed. */
  readonly toward?: Direction;
  /**
   * What is drawn to go through, in tiles - a door, a staircase, a mat - which
   * no caption may be seated over: writing over the stairs it names hides them.
   */
  readonly art?: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  /** One more tile of a wide door or a mat: it goes through too, and is not named again. */
  readonly secondary?: boolean;
}

export interface WorldMapDefinition {
  readonly id: WorldMapId;
  readonly width: number;
  readonly height: number;
  /**
   * What is drawn, in four bands: the ground, the growth and structure standing
   * on it, planted landmarks, and the part of a landmark a figure walks behind.
   */
  readonly layers: MapLayers;
  /** The sheet this map is drawn from, so two maps may use two sheets. */
  readonly tileset: TilesetCatalogue;
  readonly collision: readonly boolean[][];
  /**
   * What the ground is, tile by tile, in the map's own words - `grass`, `ford`,
   * `cliff`. The layers above are tile numbers by the time they get here, and a
   * tile number means nothing without the sheet it came from; this is the
   * vocabulary a map is authored in, kept so anything that wants to say what a
   * place looks like rather than draw it can ask. The drop-in screen's
   * bird's-eye picture is derived from this and the collision beside it, which
   * is what keeps that picture in step with a redrawn map with nothing stored.
   */
  readonly terrain: readonly Material[][];
  /**
   * Per tile, not per rectangle: tall grass is authored tile by tile now, so a
   * reed shelf or a forest trail can be one tile wide and still cost the player
   * encounters for every step of it.
   */
  readonly tallGrass: readonly boolean[][];
  readonly encounters?: WildEncounterTable;
  readonly warps: readonly MapWarp[];
  readonly entities: readonly WorldEntity[];
  /**
   * The pool a raid's loot is drawn from, not what lies on the ground: for each
   * raid `generateLoot()` in `runGeneration.ts` takes half to all of it and
   * re-seats every piece on a free tile, so a `position` here is only where it
   * falls back to when a map has no free tile left.
   */
  readonly loot: readonly WorldLoot[];
  /** Fixed landmarks are authored separately from randomised run loot. */
  readonly pois: readonly WorldPoi[];
  /**
   * Every boss-held door on the map, open or shut. The layers and collision
   * above are already in the state this definition was built for - see
   * `getWorldMap` - so this is for drawing and naming the doors, not for
   * deciding what is solid.
   */
  readonly gates: readonly MapGate[];
  /**
   * Every roofed place on the map. The collision above already has their
   * passages cut into it - they are drawn in the sketch like any other ground -
   * so this is for the lid, the dark and the name, not for deciding what is
   * solid. See `interiors.ts`.
   */
  readonly interiors: readonly MapInterior[];
  /**
   * The places a map is made of - the outdoors, then the inside of every
   * building that has one - and where each lies on this grid (`mapAreas.ts`;
   * a shipped map's rooms are `buildingInsides.ts`). Absent on a map that is
   * one place. The grid is then wider than the outdoors, so a picture of the
   * map is sized by `pictureSize`, never by `width`.
   */
  readonly areas?: readonly PlacedArea[];
  /** The ways through between those places, as every search reads them (`GridBounds.links`). */
  readonly links?: GridLinks;
  /**
   * Its boats (`world/sailing.ts`): ways across the water only a player takes,
   * so never in `links`, which the hunter walks too. Whatever asks where a
   * player can get to reads them through `playerLinks`.
   */
  readonly sailings?: readonly MapSailing[];
  /**
   * Its lifts (`world/lifts.ts`): ways between floors only a player rides,
   * so, like the boats, never in `links`.
   */
  readonly lifts?: readonly MapLift[];
  /** Its Center counters with nobody behind them, a tile each along the front (`world/emptyCounters.ts`). */
  readonly emptyCounters?: readonly GridPosition[];
}

/** The maps the game shipped with, authored in its own source. */
export type BuiltInMapId =
  | 'pallet-town'
  | 'route-1'
  | 'viridian-forest'
  | 'floodplain-relay'
  | 'viridian-city'
  | 'greystone-vale';

/**
 * Any raid map: one the game shipped with, or one loaded from a map file
 * (`world/mapFile.ts`), whose id always starts `player-` so the two can never
 * collide. A table authored for the shipped maps is keyed by `BuiltInMapId`;
 * anything that answers for a map a raid can be on takes a `WorldMapId` and
 * asks `worldMapName`, `getWorldMap` and the rest rather than indexing a table.
 */
export type WorldMapId = BuiltInMapId | PlayerMapId;

/** One place for the player-facing name of an area, so signage cannot drift. */
export const WORLD_MAP_NAMES: Readonly<Record<BuiltInMapId, string>> = {
  'pallet-town': 'Pallet Town',
  'route-1': 'Route 1',
  'viridian-forest': 'Viridian Forest',
  'floodplain-relay': 'Floodplain Relay',
  'viridian-city': 'Viridian City',
  'greystone-vale': 'Greystone Vale',
};

/**
 * Shipped maps too big to build until something asks for them.
 *
 * Greystone Vale is 384 tiles square, and a raid there holds about 86 MB more
 * heap than a raid anywhere else (`docs/screens/greystone-vale/README.md`,
 * 'Growing to 384'). So it is built the first time it is asked for, never at
 * boot, and - like a player's map - it is in a raid's content only when the
 * raid is on it (`runGeneration.ts`): a raid on any other map neither builds
 * it nor spends a roll on it, which `fileMapLoot.test.ts`'s fingerprint holds.
 */
export const LAZY_MAPS: ReadonlySet<BuiltInMapId> = new Set<BuiltInMapId>(['greystone-vale']);

export function isLazyMap(id: string): boolean {
  return (LAZY_MAPS as ReadonlySet<string>).has(id);
}

/**
 * Which shipped maps a save may go to is `world/mapRoster.ts`: the maps
 * retired for now (every one but Greystone Vale) and any still in progress.
 * Greystone Vale carries everything a finished map does - its keeper and his
 * two doors, its key exit and locked crate, a loot pool with packs and prizes,
 * an exit a landmark opens, wildlife place by place.
 */
export { isMapInProgress, isMapOffered, isMapRetired, MAPS_IN_PROGRESS, RETIRED_MAPS } from './world/mapRoster';

/** A shipped map drawn as a file: everything about it is its file's, built when first asked for. */
function contentFromFile(id: BuiltInMapId): MapContent {
  const file = () => {
    const built = builtInFileMap(id);
    if (!built) {
      throw new Error(`no map file for '${id}'`);
    }
    return built;
  };
  return {
    sketch: () => file().sketch(),
    compose: (opened) => file().compose(opened),
    tileset: PLAYER_MAP_TILESET,
    get encounters() {
      return file().encounters;
    },
    get loot() {
      return file().loot;
    },
  };
}

interface MapContent {
  /** A fresh sketch per build: a gate state is drawn onto it, so it is never shared. */
  readonly sketch: () => MapSketch;
  /**
   * A player's map, laid out as the one grid it is played on with every area
   * in it and the named doors open. It replaces the sketch.
   */
  readonly compose?: (opened: readonly string[]) => ComposedMap;
  /** The sheet this map is drawn from. Omitted is the plain classic catalogue. */
  readonly tileset?: TilesetCatalogue;
  readonly encounters?: WildEncounterTable;
  readonly loot: readonly WorldLoot[];
}

/**
 * Every raid map is an arena entered at its own insertion. The warp machinery
 * stays because the engine supports it, but no authored map uses it: a raid map
 * is somewhere you drop into and extract from, not a corridor into the next
 * screen, and `WorldScene.warp()` costs a third of a second of black screen
 * that a five-minute raid should never spend ten times.
 */
function createMap(
  id: WorldMapId,
  content: MapContent,
  defeatedBosses: readonly string[] = [],
): WorldMapDefinition {
  const gates = gatesForMap(id);
  const composed = content.compose?.(defeatedBosses);
  if (composed) {
    return createComposedMap(id, content, composed, gates, defeatedBosses);
  }
  const tileset = content.tileset ?? CLASSIC_TILESET;
  const sketch = applyGates(content.sketch(), gates, defeatedBosses);
  const interiors = interiorsForMap(id);
  const layers = buildMapLayers(
    sketch,
    tileset,
    interiors.map((interior) => ({
      area: interior.roof,
      at: (x: number, y: number) => lidAt(interior, x, y),
    })),
  );
  const insides = insidesForMap(id);
  if (insides.length > 0) {
    // A shipped map whose buildings have insides is laid out with its rooms
    // beside it, as a player's map is (`buildingInsides.ts`).
    const composedWithRooms = composeAreas({
      name: WORLD_MAP_NAMES[id as BuiltInMapId] ?? id,
      sketch,
      layers,
      tileset,
      areas: insides.map((inside) => inside.area),
      links: insides.flatMap(insideLinks),
      landingsOf: (end) => [{ x: end.x, y: end.y }],
      margin: INSIDE_MARGIN,
    });
    return { ...createComposedMap(id, content, composedWithRooms, gates, defeatedBosses), interiors };
  }
  return {
    id,
    width: sketch.width,
    height: sketch.height,
    layers,
    tileset,
    collision: layers.collision,
    // Read off the finished sketch rather than kept as it is drawn: a gate
    // writes its own tiles onto the sketch, so the material here is the one
    // the player will actually be standing on in this gate state.
    terrain: Array.from({ length: sketch.height }, (_, y) =>
      Array.from({ length: sketch.width }, (_, x) => sketch.surfaceAt(x, y)),
    ),
    tallGrass: layers.tallGrass,
    ...(content.encounters ? { encounters: content.encounters } : {}),
    warps: [],
    entities: entitiesForMap(id).filter((entity) => standsIn(entity, defeatedBosses)),
    pois: poisForMap(id),
    gates,
    interiors,
    loot: content.loot,
  };
}

/** A player's map, from the one grid its areas are laid out on. */
function createComposedMap(
  id: WorldMapId,
  content: MapContent,
  composed: ComposedMap,
  gates: readonly MapGate[],
  defeatedBosses: readonly string[],
): WorldMapDefinition {
  const { width, height, layers } = composed;
  const hasAreas = composed.areas.length > 1 || composed.doorways.length > 0;
  return {
    id,
    width,
    height,
    layers,
    tileset: composed.tileset,
    collision: layers.collision,
    terrain: composed.terrain.map((row) => [...row]),
    tallGrass: layers.tallGrass,
    ...(content.encounters ? { encounters: content.encounters } : {}),
    warps: composed.doorways.map((doorway) => ({
      source: doorway.from,
      destinationMapId: id,
      destination: doorway.to,
      facing: doorway.arrivalFacing,
      activation: 'push',
      toward: doorway.toward,
      art: doorway.art,
      ...(doorway.primary ? {} : { secondary: true }),
    })),
    entities: entitiesForMap(id).filter((entity) => standsIn(entity, defeatedBosses)),
    pois: poisForMap(id),
    gates,
    interiors: [],
    loot: content.loot,
    ...(hasAreas
      ? { areas: composed.areas, links: linkTable(searchedLinks(composed.doorways), width) }
      : {}),
    ...(composed.sailings ? { sailings: composed.sailings } : {}),
    ...(composed.lifts ? { lifts: composed.lifts } : {}),
    ...(composed.emptyCounters ? { emptyCounters: composed.emptyCounters } : {}),
  };
}

const MAP_CONTENT: Readonly<Record<BuiltInMapId, MapContent>> = {
  'pallet-town': {
    sketch: sketchPalletTown,
    tileset: FLOOD_TOWN_TILESET,
    encounters: PALLET_TALL_GRASS,
    loot: [
      { id: 'pallet-town-poke-ball', position: { x: 2, y: 18 }, itemId: 'poke-ball', quantity: 1 },
      { id: 'pallet-town-potion', position: { x: 23, y: 21 }, itemId: 'potion', quantity: 1 },
      { id: 'pallet-town-antidote', position: { x: 8, y: 37 }, itemId: 'antidote', quantity: 1 },
      { id: 'pallet-town-parts-crate', position: { x: 4, y: 26 }, itemId: 'parts-crate', quantity: 1 },
      { id: 'pallet-town-linen-roll', position: { x: 18, y: 33 }, itemId: 'linen-roll', quantity: 1 },
      // Pokedollars. Two bundles a map on the small three and three on the vast one,
      // in unequal amounts so a find is a find rather than a tick - and never
      // more than a raid's worth of it, because Bill's prices are set
      // against what a raid actually brings home (`world/hub/trader.ts`).
      { id: 'pallet-town-money-yard', position: { x: 11, y: 24 }, itemId: 'money', quantity: 25 },
      { id: 'pallet-town-money-shed', position: { x: 26, y: 30 }, itemId: 'money', quantity: 40 },
      // The valley above the town and the valley below it. Loot is a pool
      // rather than a layout - `generateLoot` re-seats every piece each raid -
      // so these positions are where a piece sits when nothing moves it, and
      // the point of them is that the new ground pays as well as the old.
      { id: 'pallet-town-wood-poke-ball', position: { x: 47, y: 7 }, itemId: 'poke-ball', quantity: 1 },
      { id: 'pallet-town-hanger-potion', position: { x: 40, y: 21 }, itemId: 'potion', quantity: 1 },
      { id: 'pallet-town-quarry-parts', position: { x: 57, y: 27 }, itemId: 'parts-crate', quantity: 1 },
      { id: 'pallet-town-kiln-lamp-oil', position: { x: 51, y: 37 }, itemId: 'lamp-oil', quantity: 1 },
      { id: 'pallet-town-drove-antidote', position: { x: 37, y: 37 }, itemId: 'antidote', quantity: 1 },
      { id: 'pallet-town-meadow-poke-ball', position: { x: 19, y: 45 }, itemId: 'poke-ball', quantity: 2 },
      { id: 'pallet-town-rickyard-potion', position: { x: 30, y: 52 }, itemId: 'potion', quantity: 1 },
      { id: 'pallet-town-withy-great-ball', position: { x: 10, y: 49 }, itemId: 'great-ball', quantity: 1 },
      { id: 'pallet-town-saltings-mooring-rope', position: { x: 21, y: 68 }, itemId: 'mooring-rope', quantity: 1 },
      { id: 'pallet-town-strand-super-potion', position: { x: 13, y: 72 }, itemId: 'super-potion', quantity: 1 },
      { id: 'pallet-town-hard-cable-coil', position: { x: 37, y: 72 }, itemId: 'cable-coil', quantity: 1 },
      { id: 'pallet-town-fields-potion', position: { x: 46, y: 62 }, itemId: 'potion', quantity: 1 },
      { id: 'pallet-town-money-quarry', position: { x: 60, y: 16 }, itemId: 'money', quantity: 55 },
      // TM28 Dig, in the town whose sheds have dug rows and produce beside
      // them. A machine is rolled on its own like the stone below rather than
      // drawn from the pool, for the same reason: at pool odds a permanent
      // change to a Pokemon would be a formality, and the point of it is the
      // raid you remember finding one on.
      { id: 'pallet-town-tm-dig', position: { x: 6, y: 19 }, itemId: 'tm28-dig', quantity: 1, chance: 0.25, district: 'pallet-allotments' },
      // A Lockpick in the ordinary pool, and the Weir Key rolled on its own like
      // the machines: the key to the gate at the foot of the water meadows,
      // kept at the millpond the weir holds back - the other end of the water
      // from the gate it opens (`extractionPoints.ts`).
      { id: 'pallet-town-lockpick', position: { x: 19, y: 13 }, itemId: 'lockpick', quantity: 1 },
      { id: 'pallet-town-weir-key', position: { x: 19, y: 14 }, itemId: 'weir-key', quantity: 1, chance: 0.2, district: 'pallet-millpond' },
      // A pack, rolled on its own like the machines above rather than drawn
      // from the pool: a pack is gear you own, choose and lose, so finding one
      // has to be the raid you remember rather than a tick on a list. It is
      // four squares of whatever you are already wearing to carry out.
      // The gentlest map holds the workaday pack: this is where a player who
      // went down in their last one comes to stop being in a Satchel.
      { id: 'pallet-town-raid-pack', position: { x: 20, y: 30 }, itemId: 'raid-pack', quantity: 1, chance: 0.3, district: 'pallet-stockyard' },
      // The Water Stone, out on the headland behind Salter Cobb's two doors -
      // which is the longest walk on this map and the one place on it a fresh
      // save cannot reach at all. What it answers to lives below it: Shellder
      // and Krabby on the shore, Poliwag in the flood above.
      {
        id: 'pallet-town-water-stone',
        position: { x: 52, y: 69 },
        itemId: 'water-stone',
        quantity: 1,
        chance: 0.18,
        district: 'pallet-beacon',
      },
      // Furniture for the house (`home/furniture.ts`): the commoner pieces in
      // the ordinary pool, re-seated anywhere like any supply, and one
      // super-rare piece a map rolled on its own like any prize, in the place
      // it belongs to. It costs squares to carry and is lost with the pack, and
      // once it is home it stands in THE BOLTHOLE.
      { id: 'pallet-town-pretty-flowers', position: { x: 12, y: 24 }, itemId: 'pretty-flowers', quantity: 1 },
      { id: 'pallet-town-comfort-chair', position: { x: 10, y: 9 }, itemId: 'comfort-chair', quantity: 1 },
      { id: 'pallet-town-surf-mat', position: { x: 14, y: 73 }, itemId: 'surf-mat', quantity: 1 },
      { id: 'pallet-town-glitter-mat', position: { x: 53, y: 68 }, itemId: 'glitter-mat', quantity: 1, chance: 0.06, district: 'pallet-ness' },
    ],
  },
  'route-1': {
    sketch: sketchRoute1,
    tileset: FLOOD_TOWN_TILESET,
    encounters: PALLET_TALL_GRASS,
    loot: [
      { id: 'route-1-poke-ball', position: { x: 3, y: 14 }, itemId: 'poke-ball', quantity: 2 },
      { id: 'route-1-potion', position: { x: 29, y: 12 }, itemId: 'potion', quantity: 1 },
      { id: 'route-1-great-ball', position: { x: 12, y: 15 }, itemId: 'great-ball', quantity: 1 },
      { id: 'route-1-cable-coil', position: { x: 8, y: 9 }, itemId: 'cable-coil', quantity: 1 },
      { id: 'route-1-radio-valve', position: { x: 22, y: 18 }, itemId: 'radio-valve', quantity: 1 },
      { id: 'route-1-money-verge', position: { x: 17, y: 7 }, itemId: 'money', quantity: 30 },
      { id: 'route-1-money-station', position: { x: 23, y: 18 }, itemId: 'money', quantity: 45 },
      // The south half. A pool is re-seated every raid (`generateLoot`), so
      // these positions are a fallback rather than a layout - what they set is
      // how much there is to find and in roughly which country, and the route
      // is four and a half times the map it was.
      { id: 'route-1-orchard-potion', position: { x: 44, y: 16 }, itemId: 'potion', quantity: 1 },
      { id: 'route-1-paddock-poke-ball', position: { x: 53, y: 23 }, itemId: 'poke-ball', quantity: 1 },
      { id: 'route-1-paddock-antidote', position: { x: 59, y: 22 }, itemId: 'antidote', quantity: 1 },
      { id: 'route-1-steading-parts-crate', position: { x: 47, y: 39 }, itemId: 'parts-crate', quantity: 1 },
      { id: 'route-1-steading-mooring-rope', position: { x: 60, y: 36 }, itemId: 'mooring-rope', quantity: 1 },
      { id: 'route-1-pound-poke-ball', position: { x: 20, y: 37 }, itemId: 'poke-ball', quantity: 1 },
      { id: 'route-1-common-super-potion', position: { x: 23, y: 55 }, itemId: 'super-potion', quantity: 1 },
      { id: 'route-1-common-great-ball', position: { x: 15, y: 61 }, itemId: 'great-ball', quantity: 1 },
      { id: 'route-1-meadow-potion', position: { x: 6, y: 61 }, itemId: 'potion', quantity: 1 },
      { id: 'route-1-meadow-linen-roll', position: { x: 3, y: 59 }, itemId: 'linen-roll', quantity: 1 },
      { id: 'route-1-burn-lamp-oil', position: { x: 48, y: 55 }, itemId: 'lamp-oil', quantity: 1 },
      { id: 'route-1-burn-cable-coil', position: { x: 59, y: 60 }, itemId: 'cable-coil', quantity: 1 },
      { id: 'route-1-shrine-potion', position: { x: 37, y: 54 }, itemId: 'potion', quantity: 1 },
      { id: 'route-1-dell-antidote', position: { x: 52, y: 4 }, itemId: 'antidote', quantity: 1 },
      { id: 'route-1-drove-poke-ball', position: { x: 49, y: 30 }, itemId: 'poke-ball', quantity: 1 },
      { id: 'route-1-burn-radio-valve', position: { x: 50, y: 54 }, itemId: 'radio-valve', quantity: 1 },
      { id: 'route-1-money-steading', position: { x: 52, y: 40 }, itemId: 'money', quantity: 35 },
      { id: 'route-1-money-burn', position: { x: 48, y: 61 }, itemId: 'money', quantity: 55 },
      // TM40 Aerial Ace, on the road the Pidgey flock is over. It is also the
      // only machine the bug catcher's Butterfree can read.
      { id: 'route-1-tm-aerial-ace', position: { x: 18, y: 5 }, itemId: 'tm40-aerial-ace', quantity: 1, chance: 0.25, district: 'route-1-head' },
      // The Paddock Key hangs in the steading that works the paddocks, a long
      // walk round from the gate it opens at their east end.
      { id: 'route-1-lockpick', position: { x: 52, y: 39 }, itemId: 'lockpick', quantity: 1 },
      { id: 'route-1-paddock-key', position: { x: 52, y: 38 }, itemId: 'paddock-key', quantity: 1, chance: 0.2, district: 'route-1-steading' },
      // The road out: a spare of the workaday pack at the field station, and
      // the first pack bigger than the one the game starts you in out in the
      // steading's yard, which is the far east of the route.
      { id: 'route-1-raid-pack', position: { x: 26, y: 10 }, itemId: 'raid-pack', quantity: 1, chance: 0.25, district: 'route-1-field-station' },
      { id: 'route-1-ranger-pack', position: { x: 60, y: 36 }, itemId: 'ranger-pack', quantity: 1, chance: 0.2, district: 'route-1-steading' },
      // The Fire Stone in the charcoal burn, which is the far south-east corner
      // of the route and the hottest ground on it. The Vulpix are on the west
      // verge, a raid's whole width away, which is the point: the stone and the
      // Pokemon it answers to are two errands rather than one.
      {
        id: 'route-1-fire-stone',
        position: { x: 47, y: 53 },
        itemId: 'fire-stone',
        quantity: 1,
        chance: 0.18,
        district: 'route-1-charcoal-burn',
      },
      // Furniture for the house (`home/furniture.ts`): the commoner pieces in
      // the ordinary pool, re-seated anywhere like any supply, and one
      // super-rare piece a map rolled on its own like any prize, in the place
      // it belongs to. It costs squares to carry and is lost with the pack, and
      // once it is home it stands in THE BOLTHOLE.
      { id: 'route-1-pika-cushion', position: { x: 52, y: 37 }, itemId: 'pika-cushion', quantity: 1 },
      { id: 'route-1-pokemon-chair', position: { x: 18, y: 28 }, itemId: 'pokemon-chair', quantity: 1 },
      { id: 'route-1-big-plant', position: { x: 41, y: 17 }, itemId: 'big-plant', quantity: 1 },
      { id: 'route-1-silver-shield', position: { x: 34, y: 5 }, itemId: 'silver-shield', quantity: 1, chance: 0.06, district: 'route-1-overlook' },
    ],
  },
  'viridian-forest': {
    sketch: sketchViridianForest,
    tileset: FLOOD_TOWN_TILESET,
    encounters: VIRIDIAN_FOREST_TALL_GRASS,
    loot: [
      { id: 'forest-poke-ball', position: { x: 4, y: 18 }, itemId: 'poke-ball', quantity: 2 },
      { id: 'forest-super-potion', position: { x: 13, y: 22 }, itemId: 'super-potion', quantity: 1 },
      { id: 'forest-great-ball', position: { x: 27, y: 21 }, itemId: 'great-ball', quantity: 1 },
      { id: 'forest-antidote', position: { x: 21, y: 30 }, itemId: 'antidote', quantity: 1 },
      { id: 'forest-lamp-oil', position: { x: 9, y: 12 }, itemId: 'lamp-oil', quantity: 1 },
      { id: 'forest-mooring-rope', position: { x: 24, y: 27 }, itemId: 'mooring-rope', quantity: 1 },
      { id: 'forest-money-stand', position: { x: 13, y: 24 }, itemId: 'money', quantity: 35 },
      { id: 'forest-money-ridge', position: { x: 26, y: 13 }, itemId: 'money', quantity: 50 },
      // The Thunder Stone, in DEEP STAND, which is the tree block a player
      // calls deep and where the Pikachu are - so the stone and the Pokemon it
      // answers to are found in the same wood. One raid in five, rolled on its
      // own rather than out of the pool above, because a stone at pool odds
      // would be a formality and the walk to it is meant to be a decision.
      //
      // There are five stones now and each map holds one of its own; the whole
      // rule is in `items/items.ts` beside them and `world/loot.ts` above the
      // `chance` a prize is rolled on.
      {
        id: 'forest-thunder-stone',
        position: { x: 12, y: 21 },
        itemId: 'thunder-stone',
        quantity: 1,
        chance: 0.2,
        district: 'forest-deep-stand',
      },
      // The Moon Stone at the stone row, which is the one place in this wood
      // that is already about stones; the Clefairy are on Beech Flat one
      // district east and the Jigglypuff on the south road below it.
      {
        id: 'forest-moon-stone',
        position: { x: 28, y: 44 },
        itemId: 'moon-stone',
        quantity: 1,
        chance: 0.18,
        district: 'forest-stone-row',
      },
      // TM09 Bullet Seed: the Grass move, in the wood, and the narrowest disc
      // in the game - Grass lines, Paras and Mew read it and nobody else. The forest is the
      // map worth walking for a rarity, and it is now the map with two.
      { id: 'forest-tm-bullet-seed', position: { x: 15, y: 28 }, itemId: 'tm09-bullet-seed', quantity: 1, chance: 0.25, district: 'forest-coppice' },
      // The Forester's Key is left at the sawpit where the forester's men work;
      // his gate is at Brook Foot, the far side of the wood's west.
      { id: 'forest-lockpick', position: { x: 21, y: 40 }, itemId: 'lockpick', quantity: 1 },
      { id: 'forest-forester-key', position: { x: 21, y: 43 }, itemId: 'forester-key', quantity: 1, chance: 0.2, district: 'forest-sawpit' },
      // The east and the south. A pool, not a layout - `generateLoot` re-seats
      // every piece each raid - so these are one per place rather than a trail
      // of crumbs, which is what keeps a map four times the size worth walking.
      { id: 'forest-burn-potion', position: { x: 42, y: 12 }, itemId: 'potion', quantity: 1 },
      { id: 'forest-burn-radio-valve', position: { x: 36, y: 16 }, itemId: 'radio-valve', quantity: 1 },
      { id: 'forest-tarn-poke-ball', position: { x: 51, y: 18 }, itemId: 'poke-ball', quantity: 2 },
      { id: 'forest-glade-antidote', position: { x: 41, y: 23 }, itemId: 'antidote', quantity: 1 },
      { id: 'forest-blowdown-super-potion', position: { x: 39, y: 37 }, itemId: 'super-potion', quantity: 1 },
      { id: 'forest-kiln-parts-crate', position: { x: 57, y: 36 }, itemId: 'parts-crate', quantity: 1 },
      { id: 'forest-kiln-money', position: { x: 53, y: 30 }, itemId: 'money', quantity: 40 },
      { id: 'forest-sawpit-cable-coil', position: { x: 22, y: 40 }, itemId: 'cable-coil', quantity: 1 },
      { id: 'forest-brook-foot-poke-ball', position: { x: 6, y: 41 }, itemId: 'poke-ball', quantity: 1 },
      { id: 'forest-stone-row-potion', position: { x: 32, y: 47 }, itemId: 'potion', quantity: 1 },
      { id: 'forest-hollow-way-great-ball', position: { x: 24, y: 55 }, itemId: 'great-ball', quantity: 1 },
      { id: 'forest-quarry-linen-roll', position: { x: 40, y: 57 }, itemId: 'linen-roll', quantity: 1 },
      { id: 'forest-mere-antidote', position: { x: 9, y: 54 }, itemId: 'antidote', quantity: 1 },
      { id: 'forest-warren-potion', position: { x: 6, y: 62 }, itemId: 'potion', quantity: 1 },
      { id: 'forest-rookery-super-potion', position: { x: 55, y: 62 }, itemId: 'super-potion', quantity: 1 },
      { id: 'forest-beech-poke-ball', position: { x: 39, y: 68 }, itemId: 'poke-ball', quantity: 1 },
      { id: 'forest-drive-money', position: { x: 58, y: 46 }, itemId: 'money', quantity: 45 },
      // Two of the four maps are vast, and both of them hold the big packs -
      // the walk is the price. The charcoal burn is somebody's working camp and
      // the quarry is the far south-east of the wood.
      { id: 'forest-kiln-ranger-pack', position: { x: 56, y: 32 }, itemId: 'ranger-pack', quantity: 1, chance: 0.22, district: 'forest-charcoal-burn' },
      { id: 'forest-quarry-hauler-frame', position: { x: 43, y: 58 }, itemId: 'hauler-frame', quantity: 1, chance: 0.12, district: 'forest-quarry' },
      // Furniture for the house (`home/furniture.ts`): the commoner pieces in
      // the ordinary pool, re-seated anywhere like any supply, and one
      // super-rare piece a map rolled on its own like any prize, in the place
      // it belongs to. It costs squares to carry and is lost with the pack, and
      // once it is home it stands in THE BOLTHOLE.
      { id: 'forest-tropical-plant', position: { x: 26, y: 11 }, itemId: 'tropical-plant', quantity: 1 },
      { id: 'forest-fire-blast-mat', position: { x: 56, y: 35 }, itemId: 'fire-blast-mat', quantity: 1 },
      { id: 'forest-thunder-mat', position: { x: 12, y: 23 }, itemId: 'thunder-mat', quantity: 1 },
      { id: 'forest-gorgeous-plant', position: { x: 37, y: 68 }, itemId: 'gorgeous-plant', quantity: 1, chance: 0.06, district: 'forest-beech-flat' },
    ],
  },
  // The first map drawn on the FireRed sheet, which is the only one with
  // transition art in it. The other three have since been redrawn on it in the
  // same hand; a catalogue is still chosen per map, which is what let that
  // happen one map at a time.
  'floodplain-relay': {
    sketch: sketchFloodplainRelay,
    tileset: FLOOD_TOWN_TILESET,
    encounters: PALLET_TALL_GRASS,
    // A pool, not a layout: `generateLoot` draws half to all of it and re-seats
    // every piece, so these are only where each falls back to. One for every
    // district, so a raid that only ever sees a slice of the map still finds one.
    loot: [
      { id: 'floodplain-potion', position: { x: 20, y: 10 }, itemId: 'potion', quantity: 1 },
      { id: 'floodplain-antidote', position: { x: 5, y: 21 }, itemId: 'antidote', quantity: 1 },
      { id: 'floodplain-poke-ball', position: { x: 16, y: 39 }, itemId: 'poke-ball', quantity: 2 },
      { id: 'floodplain-mill-potion', position: { x: 49, y: 27 }, itemId: 'potion', quantity: 1 },
      { id: 'floodplain-keep-super-potion', position: { x: 52, y: 7 }, itemId: 'super-potion', quantity: 1 },
      { id: 'floodplain-vault-great-ball', position: { x: 44, y: 53 }, itemId: 'great-ball', quantity: 1 },
      { id: 'floodplain-radio-valve', position: { x: 10, y: 14 }, itemId: 'radio-valve', quantity: 1 },
      { id: 'floodplain-mooring-rope', position: { x: 23, y: 36 }, itemId: 'mooring-rope', quantity: 1 },
      { id: 'floodplain-parts-crate', position: { x: 30, y: 39 }, itemId: 'parts-crate', quantity: 1 },
      { id: 'floodplain-mill-lamp-oil', position: { x: 46, y: 22 }, itemId: 'lamp-oil', quantity: 1 },
      { id: 'floodplain-keep-cable-coil', position: { x: 54, y: 9 }, itemId: 'cable-coil', quantity: 1 },
      { id: 'floodplain-linen-roll', position: { x: 6, y: 30 }, itemId: 'linen-roll', quantity: 1 },
      { id: 'floodplain-money-town', position: { x: 14, y: 25 }, itemId: 'money', quantity: 30 },
      { id: 'floodplain-money-mill', position: { x: 46, y: 30 }, itemId: 'money', quantity: 45 },
      { id: 'floodplain-money-keep', position: { x: 51, y: 12 }, itemId: 'money', quantity: 60 },
      // Two on the vast map, because it is played a district at a time and one
      // rolled find across sixty-four tiles square is a find nobody meets.
      // TM13 Ice Beam out of the drowned reach, TM23 Iron Tail out of the mill.
      // The ground the map grew into. A piece for every new district, because
      // the pool is what stops a raid that only ever sees one slice of a vast
      // map coming home with nothing: `generateLoot` draws half to all of it
      // and re-seats every piece, so these are only where each falls back to.
      { id: 'floodplain-quarry-potion', position: { x: 74, y: 10 }, itemId: 'potion', quantity: 1 },
      { id: 'floodplain-quarry-parts-crate', position: { x: 84, y: 19 }, itemId: 'parts-crate', quantity: 1 },
      { id: 'floodplain-kilns-lamp-oil', position: { x: 108, y: 14 }, itemId: 'lamp-oil', quantity: 1 },
      { id: 'floodplain-kilns-antidote', position: { x: 114, y: 23 }, itemId: 'antidote', quantity: 1 },
      { id: 'floodplain-beck-potion', position: { x: 63, y: 32 }, itemId: 'potion', quantity: 1 },
      { id: 'floodplain-cider-super-potion', position: { x: 70, y: 45 }, itemId: 'super-potion', quantity: 1 },
      { id: 'floodplain-cider-linen-roll', position: { x: 86, y: 42 }, itemId: 'linen-roll', quantity: 1 },
      { id: 'floodplain-levels-cable-coil', position: { x: 110, y: 72 }, itemId: 'cable-coil', quantity: 1 },
      { id: 'floodplain-levels-poke-ball', position: { x: 101, y: 88 }, itemId: 'poke-ball', quantity: 2 },
      { id: 'floodplain-saltings-potion', position: { x: 21, y: 77 }, itemId: 'potion', quantity: 1 },
      { id: 'floodplain-saltings-mooring-rope', position: { x: 5, y: 86 }, itemId: 'mooring-rope', quantity: 1 },
      { id: 'floodplain-staithe-great-ball', position: { x: 26, y: 106 }, itemId: 'great-ball', quantity: 1 },
      { id: 'floodplain-staithe-radio-valve', position: { x: 12, y: 104 }, itemId: 'radio-valve', quantity: 1 },
      { id: 'floodplain-hundred-antidote', position: { x: 44, y: 78 }, itemId: 'antidote', quantity: 1 },
      { id: 'floodplain-withy-super-potion', position: { x: 73, y: 71 }, itemId: 'super-potion', quantity: 1 },
      { id: 'floodplain-wall-potion', position: { x: 50, y: 100 }, itemId: 'potion', quantity: 1 },
      { id: 'floodplain-light-great-ball', position: { x: 122, y: 99 }, itemId: 'great-ball', quantity: 1 },
      // Two more bundles of Pokedollars, and no more: the whole map has to stay
      // short of one berth (`hub/trader.test.ts` recomputes that from here).
      { id: 'floodplain-money-quarry', position: { x: 90, y: 18 }, itemId: 'money', quantity: 20 },
      { id: 'floodplain-money-staithe', position: { x: 34, y: 102 }, itemId: 'money', quantity: 35 },
      { id: 'floodplain-tm-ice-beam', position: { x: 25, y: 18 }, itemId: 'tm13-ice-beam', quantity: 1, chance: 0.25, district: 'floodplain-reedbeds' },
      // The Market Key is lost in Old Town, over the water from the isle whose
      // stairs it opens.
      { id: 'floodplain-lockpick', position: { x: 15, y: 48 }, itemId: 'lockpick', quantity: 1 },
      { id: 'floodplain-market-key', position: { x: 16, y: 47 }, itemId: 'market-key', quantity: 1, chance: 0.2, district: 'floodplain-old-town' },
      { id: 'floodplain-tm-iron-tail', position: { x: 47, y: 23 }, itemId: 'tm23-iron-tail', quantity: 1, chance: 0.25, district: 'floodplain-mill-weir' },
      // The Leaf Stone in the withy beds, the deepest south-east of the vast
      // map and behind the Cut door into them. The Bellsprout of the fen are
      // what read it.
      {
        id: 'floodplain-leaf-stone',
        position: { x: 66, y: 64 },
        itemId: 'leaf-stone',
        quantity: 1,
        chance: 0.18,
        district: 'floodplain-withy-beds',
      },
      // The starting map is also a vast one, so it holds the whole range: the
      // quay's stores in Old Town, the wharf at the bottom of the lanes, and
      // the keep nobody reaches on a first raid.
      { id: 'floodplain-quay-raid-pack', position: { x: 5, y: 30 }, itemId: 'raid-pack', quantity: 1, chance: 0.25, district: 'floodplain-old-town' },
      { id: 'floodplain-staithe-ranger-pack', position: { x: 34, y: 102 }, itemId: 'ranger-pack', quantity: 1, chance: 0.22, district: 'floodplain-staithe' },
      { id: 'floodplain-keep-hauler-frame', position: { x: 52, y: 10 }, itemId: 'hauler-frame', quantity: 1, chance: 0.12, district: 'floodplain-beacon-keep' },
      // A Bicycle, at the longest odds on any map, on THE LEVELS: the one ruled,
      // dead-straight country in the game, the far east of the biggest map, and
      // the place a raid would most want to be riding out of
      // (`world/bicycle.ts`).
      { id: 'floodplain-levels-bicycle', position: { x: 112, y: 64 }, itemId: 'bicycle', quantity: 1, chance: 0.05, district: 'floodplain-levels' },
      // Furniture for the house (`home/furniture.ts`): the commoner pieces in
      // the ordinary pool, re-seated anywhere like any supply, and one
      // super-rare piece a map rolled on its own like any prize, in the place
      // it belongs to. It costs squares to carry and is lost with the pack, and
      // once it is home it stands in THE BOLTHOLE.
      { id: 'floodplain-water-cushion', position: { x: 23, y: 102 }, itemId: 'water-cushion', quantity: 1 },
      { id: 'floodplain-heavy-desk', position: { x: 14, y: 48 }, itemId: 'heavy-desk', quantity: 1 },
      { id: 'floodplain-powder-snow-mat', position: { x: 29, y: 37 }, itemId: 'powder-snow-mat', quantity: 1 },
      { id: 'floodplain-fire-cushion', position: { x: 111, y: 18 }, itemId: 'fire-cushion', quantity: 1 },
      { id: 'floodplain-glass-ornament', position: { x: 114, y: 108 }, itemId: 'glass-ornament', quantity: 1, chance: 0.06, district: 'floodplain-light' },
    ],
  },
  // The crossroads. The first map drawn on Kanto's own art rather than on the
  // Floodplain's sheet, which is why it names its own catalogue.
  'viridian-city': {
    sketch: sketchViridianCity,
    tileset: KANTO_TILESET,
    encounters: VIRIDIAN_TERRACE_WILDLIFE,
    loot: [
      // The supplies, one or two to a place: the roads pay in grass as well as
      // in what lies in it, and the town pays the most for the least risk.
      { id: 'viridian-forest-road-potion', position: { x: 25, y: 17 }, itemId: 'potion', quantity: 1 },
      { id: 'viridian-garden-potion', position: { x: 47, y: 46 }, itemId: 'potion', quantity: 1 },
      { id: 'viridian-terrace-potion', position: { x: 45, y: 60 }, itemId: 'potion', quantity: 1 },
      { id: 'viridian-border-potion', position: { x: 16, y: 47 }, itemId: 'potion', quantity: 1 },
      { id: 'viridian-pond-super-potion', position: { x: 27, y: 44 }, itemId: 'super-potion', quantity: 1 },
      { id: 'viridian-clearing-super-potion', position: { x: 65, y: 44 }, itemId: 'super-potion', quantity: 1 },
      { id: 'viridian-pond-field-antidote', position: { x: 11, y: 28 }, itemId: 'antidote', quantity: 1 },
      { id: 'viridian-academy-antidote', position: { x: 30, y: 28 }, itemId: 'antidote', quantity: 1 },
      { id: 'viridian-high-path-poke-ball', position: { x: 28, y: 9 }, itemId: 'poke-ball', quantity: 2 },
      { id: 'viridian-border-poke-ball', position: { x: 17, y: 44 }, itemId: 'poke-ball', quantity: 1 },
      { id: 'viridian-mart-lot-poke-ball', position: { x: 56, y: 36 }, itemId: 'poke-ball', quantity: 1 },
      { id: 'viridian-gym-lawn-great-ball', position: { x: 43, y: 26 }, itemId: 'great-ball', quantity: 1 },
      { id: 'viridian-terrace-great-ball', position: { x: 34, y: 70 }, itemId: 'great-ball', quantity: 1 },
      // Brock's materials, each where somebody would have left it.
      { id: 'viridian-terrace-radio-valve', position: { x: 35, y: 67 }, itemId: 'radio-valve', quantity: 1 },
      { id: 'viridian-hill-parts-crate', position: { x: 58, y: 11 }, itemId: 'parts-crate', quantity: 1 },
      { id: 'viridian-terrace-cable-coil', position: { x: 60, y: 70 }, itemId: 'cable-coil', quantity: 1 },
      { id: 'viridian-border-lamp-oil', position: { x: 9, y: 50 }, itemId: 'lamp-oil', quantity: 1 },
      // Pokedollars: three bundles, unequal, and short of one berth between them
      // (`hub/trader.test.ts`).
      { id: 'viridian-money-garden', position: { x: 31, y: 49 }, itemId: 'money', quantity: 30 },
      { id: 'viridian-money-terrace', position: { x: 58, y: 60 }, itemId: 'money', quantity: 45 },
      { id: 'viridian-money-forecourt', position: { x: 14, y: 12 }, itemId: 'money', quantity: 60 },
      // Two prizes, one at each end of the map. The Ranger pack in the League
      // forecourt, behind the one keeper here, where only a raid that paid for
      // the fence goes; and a Raid pack in the ranger's garden in the far
      // south-west, where only a raid that went the long way round goes.
      { id: 'viridian-forecourt-ranger-pack', position: { x: 13, y: 10 }, itemId: 'ranger-pack', quantity: 1, chance: 0.2, district: 'viridian-front-gate' },
      // The Garden Key is out in the east wood, where the gardener cuts his
      // stakes, and his gate is on Garden Row across the town.
      { id: 'viridian-lockpick', position: { x: 41, y: 64 }, itemId: 'lockpick', quantity: 1 },
      { id: 'viridian-garden-key', position: { x: 66, y: 46 }, itemId: 'garden-key', quantity: 1, chance: 0.2, district: 'viridian-east-wood' },
      { id: 'viridian-ranger-raid-pack', position: { x: 10, y: 72 }, itemId: 'raid-pack', quantity: 1, chance: 0.25, district: 'viridian-ranger-hut' },
      // The Nidoran in the border fields are what reads it: a Nidorino given
      // one is a Nidoking, and the farmer says the stone turns up there.
      { id: 'viridian-border-moon-stone', position: { x: 9, y: 47 }, itemId: 'moon-stone', quantity: 1, chance: 0.25, district: 'viridian-border-fields' },
      // A Bicycle left against a terrace wall at the top of the road home to
      // Pallet, at the longest odds on the map: a town is where somebody owns
      // one (`world/bicycle.ts`).
      { id: 'viridian-terrace-bicycle', position: { x: 39, y: 66 }, itemId: 'bicycle', quantity: 1, chance: 0.05, district: 'viridian-south-terraces' },
      // Furniture for the house (`home/furniture.ts`): the commoner pieces in
      // the ordinary pool, re-seated anywhere like any supply, and one
      // super-rare piece a map rolled on its own like any prize, in the place
      // it belongs to. It costs squares to carry and is lost with the pack, and
      // once it is home it stands in THE BOLTHOLE.
      { id: 'viridian-ball-cushion', position: { x: 49, y: 42 }, itemId: 'ball-cushion', quantity: 1 },
      { id: 'viridian-pokemon-desk', position: { x: 29, y: 27 }, itemId: 'pokemon-desk', quantity: 1 },
      { id: 'viridian-cute-tv', position: { x: 39, y: 36 }, itemId: 'cute-tv', quantity: 1 },
      { id: 'viridian-gold-shield', position: { x: 50, y: 23 }, itemId: 'gold-shield', quantity: 1, chance: 0.06, district: 'viridian-gym' },
    ],
  },
  // Drawn as a file by the game's own tools, a district at a time
  // (`tools/mapcraft/worlds/greystoneVale`).
  'greystone-vale': contentFromFile('greystone-vale'),
};

/** The shipped maps, in the order they are authored above. */
export const BUILT_IN_MAP_IDS = Object.keys(MAP_CONTENT) as BuiltInMapId[];

export function isBuiltInMapId(id: string): id is BuiltInMapId {
  return Object.hasOwn(MAP_CONTENT, id);
}

/**
 * Every shipped map with every gate shut - the world a fresh save deploys into,
 * and the one anything that has no save to ask (tests, the structure rules)
 * reads. A file map is not in here: ask `worldMapIds()` and `getWorldMap()`.
 */
export const WORLD_MAPS: Readonly<Record<BuiltInMapId, WorldMapDefinition>> = (() => {
  const maps = {} as Record<BuiltInMapId, WorldMapDefinition>;
  for (const id of BUILT_IN_MAP_IDS) {
    // Every map is built when something first asks for it, so the many modules
    // that never touch it do not pay for it - nor does the boot: the five maps
    // put away (`world/mapRoster.ts`) were built as the game's script was run,
    // half a second before the title on a laptop, for maps no save is offered
    // (6 Dec 2026). Built lazily is not `LAZY_MAPS`, which is about a raid's rolls.
    let built: WorldMapDefinition | undefined;
    Object.defineProperty(maps, id, {
      enumerable: true,
      get: () => (built ??= createMap(id, MAP_CONTENT[id])),
    });
  }
  return maps;
})();

/** Every map a raid can be on: the shipped five, then every file map. */
export function worldMapIds(): readonly WorldMapId[] {
  return [...BUILT_IN_MAP_IDS, ...playerMaps().map((map) => map.id)];
}

export function isWorldMapId(value: unknown): value is WorldMapId {
  return typeof value === 'string' && (isBuiltInMapId(value) || playerMap(value) !== undefined);
}

/** A map's name as the player reads it. */
export function worldMapName(id: WorldMapId): string {
  return isBuiltInMapId(id) ? WORLD_MAP_NAMES[id] : (playerMap(id)?.name ?? 'Unknown map');
}

/** Who drew a file map, for its credit line; a shipped map has none. */
export function worldMapMaker(id: WorldMapId): string | undefined {
  return isBuiltInMapId(id) ? undefined : playerMap(id)?.maker;
}

const builtMaps = new Map<string, WorldMapDefinition>();
/**
 * A file map's builds, kept against the loaded map itself rather than its id,
 * so a draft re-registered after an edit is built again rather than served
 * from before the edit.
 */
const builtPlayerMaps = new WeakMap<object, Map<string, WorldMapDefinition>>();

/**
 * A map as it stands for a player who has beaten these bosses.
 *
 * A shut gate is collision and an open one is not, and everything that walks
 * the map - the player, the hunter's search, the structure tests - reads that
 * collision, so a gate state is a different map rather than a flag checked at
 * the door. Maps are rebuilt from their sketch per state and remembered by
 * which doors are open, so however long the boss list grows a map is built once
 * per arrangement of its own doors.
 */
export function getWorldMap(
  id: WorldMapId,
  defeatedBosses: readonly string[] = [],
): WorldMapDefinition {
  const state = gateStateKey(gatesForMap(id), defeatedBosses);
  if (!isBuiltInMapId(id)) {
    const loaded = playerMap(id);
    if (!loaded) {
      throw new Error(`no map '${id}'`);
    }
    const builds = builtPlayerMaps.get(loaded) ?? new Map<string, WorldMapDefinition>();
    builtPlayerMaps.set(loaded, builds);
    let built = builds.get(state);
    if (!built) {
      built = createMap(id, loaded, defeatedBosses);
      builds.set(state, built);
    }
    return built;
  }
  if (state === '') {
    return WORLD_MAPS[id];
  }
  const key = `${id}|${state}`;
  let built = builtMaps.get(key);
  if (!built) {
    built = createMap(id, MAP_CONTENT[id], defeatedBosses);
    // A vast map keeps only its newest arrangement of doors: one build of the
    // vale is about 86 MB of heap, and a session that wins a gym would
    // otherwise hold the map from before the win as well as after it. A
    // caller that holds on to an older build still has it; asking again for
    // an older state builds it again.
    if (isLazyMap(id)) {
      for (const other of [...builtMaps.keys()]) {
        if (other.startsWith(`${id}|`)) {
          builtMaps.delete(other);
        }
      }
    }
    builtMaps.set(key, built);
  }
  return built;
}

export function getWarpAt(
  map: WorldMapDefinition,
  position: GridPosition,
  activation: WarpActivation,
  toward?: Direction,
): MapWarp | undefined {
  return map.warps.find(
    (warp) =>
      warp.activation === activation &&
      warp.source.x === position.x &&
      warp.source.y === position.y &&
      (activation !== 'push' || warp.toward === toward),
  );
}

export function isTallGrassInMap(map: WorldMapDefinition, position: GridPosition): boolean {
  return map.tallGrass[position.y]?.[position.x] === true;
}
