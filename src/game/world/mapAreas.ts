import {
  DIRECTION_DELTAS,
  type Direction,
  type GridLink,
  type GridPosition,
} from '../movement/gridMovement';
import type { Rect } from './interiors';
import { layOutAreas, type PlacedArea } from './areaLayout';
import type { WorldMapId } from '../worldMap';
import { emptyCounterTiles } from './emptyCounters';
import { liftsOf, type MapLift } from './lifts';
import { applyGates, isGateOpen, type MapGate } from './gates';
import { sailingOf, type MapSailing } from './sailing';
import {
  buildingDoorAt,
  isSailing,
  doorwayTiles,
  fileDoorGates,
  MAP_FILE_FURNITURE,
  sketchMapFile,
  type MapFile,
  type MapFileArea,
  type MapFileAreaStyle,
  type MapFileLink,
  type MapFileLinkEnd,
} from './mapFile';
import { MapSketch, type PlantedProp } from './mapGrid';
import { buildMapLayers, landmarksStandOn, landmarkTiles, layLandmarks, type MapLayers, type TileLayer } from './tiles';
import type { TileSource, TilesetCatalogue } from './tileset/catalogue';
import {
  caveWays,
  INSIDE_TILESETS,
  insideBackDoor,
  insideLift,
  insideStairs,
  insideMat,
  insideSideMat,
  insideStairwell,
  towerStairs,
  tunnelStairs,
  type InsidePropName,
} from './tileset/insideTileset';
import { PLAYER_MAP_TILESET } from './tileset/playerMapTileset';
import { takePrebuiltComposition } from './prebuiltCompositions';
import { MATERIAL_CHARS, type Material } from './tileset/materials';

export { layOutAreas, type PlacedArea } from './areaLayout';
/**
 * A player's map with its areas in it, laid out as the one grid it is played on.
 *
 * A map file draws its outdoor map and each inside as a little map of its own
 * (`MapFileArea`), but a raid is played on one map: the hunter's pursuit, the
 * walks the checks measure, the loot, the survey and every caption read one
 * collision grid, and a second map would be a place the hunter could not follow
 * into - the safe box `interiors.ts` refuses. So the areas are laid side by side
 * in one grid, the outdoors at the origin and each area packed to its east with
 * a tile of solid dark between, and the ways through are links in that grid
 * (`GridBounds.links`): pressing into a door on one side puts you on the mat on
 * the other. Nothing that walks the grid needs to know an area is there.
 *
 * A file with no areas is laid out as exactly the grid it always was - the
 * same size, the same layers - which `mapFile.test.ts` holds. A shipped map
 * whose buildings have insides is laid out the same way (`composeAreas`,
 * `buildingInsides.ts`).
 */


/**
 * Whether a hunter cannot see the player: the player is in a place that hides
 * them and the hunter is not in it with them - a room you are both standing in
 * is not a hiding place.
 */
export function hiddenInArea(
  areas: readonly PlacedArea[] | undefined,
  player: GridPosition,
  hunter: GridPosition | undefined,
): boolean {
  if (!areas) {
    return false;
  }
  const place = placedAreaAt(areas, player);
  if (!place?.hides) {
    return false;
  }
  return !hunter || placedAreaAt(areas, hunter) !== place;
}

/** One way through, as the scene plays it: where you stand, the way you press, and where you come out. */
export interface ComposedDoorway extends GridLink {
  /** The tile pressed into: a door, or the dark past a mat's edge of the room. */
  readonly doorway: GridPosition;
  /** The way you face coming out of the other end: away from its doorway. */
  readonly arrivalFacing: Direction;
  readonly look: MapFileLinkEnd['look'];
  /** What is drawn there to go through, in the composed grid's tiles. */
  readonly art: Rect;
  /**
   * Whether this is the way through's own tile, the one its other end comes
   * out on. A wide door is gone through from every cell of it, as FireRed's
   * is, and the others lead to the same place; only this one is named on the
   * map.
   */
  readonly primary: boolean;
  /**
   * Whether the other end comes back to this tile. A wide door's extra cells
   * lead in but come back out to the way through's own tile, and the
   * searches walk only links that go both ways - a downhill walk over a field
   * of distances depends on it - so a tile that leads out one way only is a way
   * out for a player and nothing more (`searchedLinks`).
   */
  readonly twoWay: boolean;
}

/** The links every search walks: the ones that go both ways. */
export function searchedLinks(doorways: readonly ComposedDoorway[]): readonly ComposedDoorway[] {
  return doorways.filter((doorway) => doorway.twoWay);
}

export interface ComposedMap {
  readonly width: number;
  readonly height: number;
  readonly layers: MapLayers;
  readonly terrain: readonly Material[][];
  /** The outdoors first, then the file's areas in the order it lists them. */
  readonly areas: readonly PlacedArea[];
  /** Every tile of every link's two ends, each going through to the other end. */
  readonly doorways: readonly ComposedDoorway[];
  /** Every sheet any area is drawn from, so the scene loads them all. */
  readonly tileset: TilesetCatalogue;
  /** Its boats, sailed rather than gone through (`sailing.ts`); none on most maps. */
  readonly sailings?: readonly MapSailing[];
  /** Its lifts, ridden rather than gone through (`lifts.ts`); none on most maps. */
  readonly lifts?: readonly MapLift[];
  /** Its Center counters with nobody behind them, a tile each along the front (`emptyCounters.ts`). */
  readonly emptyCounters?: readonly GridPosition[];
}

/** The solid dark between areas, as the ground under it is reported. */
const VOID: Material = 'wall';

const OPPOSITE: Readonly<Record<Direction, Direction>> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

/** The way you face coming out through a doorway you went in by pressing `toward`. */
export function arrivalFacing(toward: Direction): Direction {
  return OPPOSITE[toward];
}

/** The tile a link's end is pressed into. */
export function doorwayOf(end: Pick<MapFileLinkEnd, 'x' | 'y' | 'toward'>): GridPosition {
  const delta = DIRECTION_DELTAS[end.toward];
  return { x: end.x + delta.x, y: end.y + delta.y };
}

/**
 * Every tile a way through is gone through from, in order across it, in its
 * own area's tiles: a door as wide as the building draws it - FireRed draws
 * some two cells wide, and both take you in - and one tile for anything else.
 * A mat is three tiles of art and one way out: FireRed puts the arrow that
 * takes you out of a room on its middle tile only (the warps beside it are on
 * plain floor, and a warp only fires on a floor that says it is one).
 */
export function landingsOf(file: MapFile, end: MapFileLinkEnd): readonly GridPosition[] {
  if (end.look === 'door' && end.area === undefined) {
    const door = buildingDoorAt(file, end);
    if (door) {
      return doorwayTiles(door.doorway);
    }
  }
  return [{ x: end.x, y: end.y }];
}

/** The area a file names, or undefined for the outdoors or a name it does not have. */
export function areaNamed(file: MapFile, id: string | undefined): MapFileArea | undefined {
  return id === undefined ? undefined : file.areas?.find((area) => area.id === id);
}

/** The sheet an area is drawn from. */
export function areaTileset(area: MapFileArea): TilesetCatalogue<InsidePropName> {
  return INSIDE_TILESETS[area.style];
}

/**
 * An inside as a sketch: its floor and walls, its furniture, and the art of
 * every way through it. A mat is three tiles wide with the way out under its
 * middle, slid along the wall where the room is too narrow for it to be
 * centred. In a cave, the way out is daylight cut into the south wall it is
 * pressed into, a ladder up stands with its foot on the tile it is climbed
 * from, and a ladder down is a hole in the floor beside it.
 */
export function sketchArea(
  area: MapFileArea,
  links: readonly MapFileLink[] = [],
): MapSketch<InsidePropName> {
  const sketch = new MapSketch<InsidePropName>({
    width: area.width,
    height: area.height,
    fill: MATERIAL_CHARS.paving,
  });
  sketch.draw(0, 0, area.ground);
  for (const piece of area.buildings) {
    const name = MAP_FILE_FURNITURE[piece.kind as keyof typeof MAP_FILE_FURNITURE];
    if (name !== undefined) {
      sketch.plant(piece.x, piece.y, name);
    }
  }
  const mat = insideMat(area.style);
  // A cave's ways through are drawn in its own rock; anywhere else, Mt. Moon's.
  const ways = caveWays(area.style) ?? { exit: 'caveExit', ladder: 'caveLadder', hole: 'caveHole' };
  for (const link of links) {
    for (const end of link.ends) {
      if (end.area !== area.id) {
        continue;
      }
      const doorway = doorwayOf(end);
      const inArea = (x: number, y: number): boolean =>
        x >= 0 && y >= 0 && x < area.width && y < area.height;
      if (end.look === 'mat' && (end.toward === 'left' || end.toward === 'right')) {
        // A mat let into a side wall hangs over the dark beyond it, a column
        // outside the floor it is stood on, as FireRed draws a gatehouse's.
        const side = insideSideMat(area.style, end.toward);
        const x = end.toward === 'left' ? end.x - 1 : end.x;
        if (side && inArea(x, end.y - 1) && inArea(x + 1, end.y + 1)) {
          sketch.plant(x, end.y - 1, side);
        }
      } else if (end.look === 'mat' && mat) {
        const x = Math.max(0, Math.min(area.width - 3, end.x - 1));
        sketch.plant(x, end.y, mat);
      } else if (end.look === 'back-door') {
        // A doorway in the back wall, framed by the wall either side of it.
        const door = insideBackDoor(area.style);
        if (door && inArea(doorway.x - 1, doorway.y - 1) && inArea(doorway.x + 1, doorway.y)) {
          sketch.plant(doorway.x - 1, doorway.y - 1, door);
        }
      } else if (end.look === 'stairwell') {
        // The stairwell down into the Underground Path, stood beside on the
        // floor east of it: its own column of floor is the tile stood on.
        const stairwell = insideStairwell(area.style);
        const at = stairwellAt(end);
        if (stairwell && inArea(at.x, at.y) && inArea(at.x + 2, at.y + 2)) {
          sketch.plant(at.x, at.y, stairwell);
        }
      } else if (end.look === 'tunnel-stairs' && (end.toward === 'left' || end.toward === 'right')) {
        // The stairs up out of a tunnel: eastward from its north end, their
        // top in the north wall, and westward from its south end.
        const stairs = tunnelStairs(area.style, end.toward);
        const at = tunnelStairsAt(end);
        const size = TUNNEL_STAIRS_SIZE[end.toward];
        if (stairs && inArea(at.x, at.y) && inArea(at.x + size.width - 1, at.y + size.height - 1)) {
          sketch.plant(at.x, at.y, stairs);
        }
      } else if (end.look === 'cave-exit') {
        if (inArea(doorway.x - 1, doorway.y) && inArea(doorway.x + 1, doorway.y)) {
          sketch.plant(doorway.x - 1, doorway.y, ways.exit);
        }
      } else if (end.look === 'ladder-up') {
        if (inArea(end.x, end.y - 1)) {
          sketch.plant(end.x, end.y - 1, ways.ladder);
        }
      } else if (end.look === 'ladder-down') {
        if (inArea(doorway.x, doorway.y)) {
          sketch.plant(doorway.x, doorway.y, ways.hole);
        }
      } else if ((end.look === 'stairs-up' || end.look === 'stairs-down') && area.kind === 'tower') {
        // A tower's stairs stand where a house's do and reach a column further,
        // over the tile stood on at their foot: up on the east, down on the west.
        const up = end.look === 'stairs-up';
        const stairs = towerStairs(area.style, up ? 'up' : 'down');
        const at = stairsAt(end);
        const x = up ? at.x - 1 : at.x;
        if (stairs && inArea(x, at.y) && inArea(x + STAIRS_SIZE.width, at.y + STAIRS_SIZE.height - 1)) {
          sketch.plant(x, at.y, stairs);
        }
      } else if (end.look === 'stairs-up' || end.look === 'stairs-down') {
        const at = stairsAt(end, area.style);
        const stairs = insideStairs(area.style, end.look);
        if (at.x >= 0 && at.y >= 0 && at.x + at.width <= area.width && at.y + at.height <= area.height) {
          sketch.plant(at.x, at.y, stairs.prop);
          // The little rug the way up is stood on, as FireRed lays one beside
          // every staircase in a house; the hideout's are stepped on at their
          // head, which is part of their own art.
          if (stairs.prop === 'stairsUp' || stairs.prop === 'stairsDown') {
            sketch.plant(end.x, end.y, 'smallRug');
          }
        }
      }
    }
  }
  // A lift's door, let into the back wall above the tile it is pressed into from.
  const lift = insideLift(area.style);
  if (area.lift && lift && area.lift.x >= 1 && area.lift.y >= 2 && area.lift.x + 1 < area.width) {
    sketch.plant(area.lift.x - 1, area.lift.y - 2, lift);
  }
  return sketch;
}

/**
 * Where the Underground Path's stairwell stands, from the end of the way
 * through that goes down it: three tiles wide and three deep, the end on the
 * middle of its east column, which is floor - FireRed's own stairwell is
 * pressed into westward from there.
 */
export function stairwellAt(end: Pick<MapFileLinkEnd, 'x' | 'y'>): { x: number; y: number } {
  return { x: end.x - 2, y: end.y - 1 };
}

/** How much of a tunnel each of its staircases takes: up eastward four deep, up westward three. */
export const TUNNEL_STAIRS_SIZE = {
  right: { width: 2, height: 4 },
  left: { width: 2, height: 3 },
} as const;

/**
 * Where a tunnel's stairs stand, from the end of the way through that goes up
 * them: east of it with their top two rows above it for the stairs up
 * eastward, west of it and a row above for the stairs up westward, as the
 * Underground Path's own are.
 */
export function tunnelStairsAt(end: Pick<MapFileLinkEnd, 'x' | 'y' | 'toward'>): { x: number; y: number } {
  return end.toward === 'right' ? { x: end.x + 1, y: end.y - 2 } : { x: end.x - 2, y: end.y - 1 };
}

/** How much of a room a staircase takes: two tiles wide and three deep, its top row against the back wall. */
export const STAIRS_SIZE = { width: 2, height: 3 } as const;

/**
 * Where a staircase stands, from the end of the way through that is gone up
 * or down it, and how big it is - a room's own staircase, or the house's
 * (`insideStairs`). FireRed puts the way onto a house's staircase on a little
 * rug beside its middle row - west of a staircase up, east of one down - and
 * in its own player's house the two rugs are the same tile of the two floors,
 * so going up and coming down never moves you across the room. You stand on
 * the rug and press towards the stairs. The Rocket Hideout's are stepped onto
 * at their head and pressed across.
 */
export function stairsAt(
  end: Pick<MapFileLinkEnd, 'x' | 'y' | 'look'>,
  style: MapFileAreaStyle = 'house',
): { x: number; y: number; width: number; height: number } {
  const stairs = insideStairs(style, end.look === 'stairs-down' ? 'stairs-down' : 'stairs-up');
  return { x: end.x + stairs.dx, y: end.y + stairs.dy, width: stairs.width, height: stairs.height };
}

/** The way you press to go onto a staircase from where it is stood on. */
export function stairsToward(look: 'stairs-up' | 'stairs-down', style: MapFileAreaStyle = 'house'): 'left' | 'right' {
  return insideStairs(style, look).toward;
}

/** Where each area lies in the composed grid, and how big that grid is. */
export function layOutMapFile(file: MapFile): {
  readonly width: number;
  readonly height: number;
  readonly areas: readonly PlacedArea[];
} {
  return layOutAreas({ name: file.name, width: file.width, height: file.height }, file.areas ?? []);
}


function blank(width: number, height: number): TileLayer {
  return {
    tiles: Array.from({ length: height }, () => Array<number>(width).fill(-1)),
    tints: Array.from({ length: height }, () => Array<number>(width).fill(-1)),
    flips: Array.from({ length: height }, () => Array<boolean>(width).fill(false)),
  };
}

const LAYER_NAMES = [
  'ground',
  'overlay',
  'detail',
  'canopy',
  'brim',
  'roofGround',
  'roof',
] as const satisfies readonly (keyof MapLayers)[];

/** One area's own layers, copied into the composed grid at its place. */
function paste(
  into: MapLayers,
  terrain: Material[][],
  from: MapLayers,
  sketch: MapSketch<string>,
  at: Rect,
): void {
  // A grid at a time and a row at a time, each row looked up once: tile by
  // tile, looking every grid's row up again for each, was the biggest part of
  // composing the vale on a phone (the phone hunt, 9 Dec 2026).
  const grids: [unknown[][], readonly unknown[][]][] = [
    ...LAYER_NAMES.flatMap((name) =>
      (['tiles', 'tints', 'flips'] as const).map((part): [unknown[][], readonly unknown[][]] => [into[name][part], from[name][part]]),
    ),
    [into.brimDepth, from.brimDepth],
    [into.collision, from.collision],
    [into.tallGrass, from.tallGrass],
    [into.crowned, from.crowned],
  ];
  for (const [to, source] of grids) {
    for (let y = 0; y < at.height; y += 1) {
      const toRow = to[at.y + y];
      const sourceRow = source[y];
      for (let x = 0; x < at.width; x += 1) {
        toRow[at.x + x] = sourceRow[x];
      }
    }
  }
  for (let y = 0; y < at.height; y += 1) {
    const row = terrain[at.y + y];
    for (let x = 0; x < at.width; x += 1) {
      row[at.x + x] = sketch.surfaceAt(x, y);
    }
  }
}

/** Every sheet the catalogues draw from, each once, under the outdoors' own catalogue. */
function joinedTileset(catalogues: readonly TilesetCatalogue[]): TilesetCatalogue {
  const sources = new Map<string, TileSource>();
  for (const catalogue of catalogues) {
    for (const source of catalogue.sources) {
      sources.set(source.textureKey, source);
    }
  }
  return { ...catalogues[0], sources: [...sources.values()] };
}

/**
 * A door that only lays landmarks - a keeper's sandbags, the portal's, a Cut
 * tree - on ground it leaves as it is, and ground that is no wood: open or
 * shut, the map under it is the same map, and the landmarks are laid over it
 * last, as `buildMapLayers` lays every landmark. Under a landmark the wood is
 * drawn as cleared, which is part of the ground, so a door on wood is not one.
 */
function laysLandmarksOnly(door: MapGate): boolean {
  return (
    door.closed.material === door.open.material &&
    PLAYER_MAP_TILESET.materials[door.open.material]?.lattice === undefined &&
    [door.closed, door.open].every((state) => landmarksStandOn(state.props ?? [], PLAYER_MAP_TILESET, door.tiles))
  );
}

/** Every value each layer holds on one tile. */
export interface TileUnder {
  readonly x: number;
  readonly y: number;
  readonly drawn: Readonly<Record<(typeof LAYER_NAMES)[number], readonly [tile: number, tint: number, flip: boolean]>>;
  readonly brimDepth: number;
  readonly collision: boolean;
  readonly tallGrass: boolean;
  readonly crowned: boolean;
}

function tileUnder(layers: MapLayers, { x, y }: GridPosition): TileUnder {
  const drawn = Object.fromEntries(
    LAYER_NAMES.map((name) => [name, [layers[name].tiles[y][x], layers[name].tints[y][x], layers[name].flips[y][x]] as const]),
  ) as TileUnder['drawn'];
  return {
    x,
    y,
    drawn,
    brimDepth: layers.brimDepth[y][x],
    collision: layers.collision[y][x],
    tallGrass: layers.tallGrass[y][x],
    crowned: layers.crowned[y][x],
  };
}

function putBack(layers: MapLayers, under: TileUnder): void {
  const { x, y } = under;
  for (const name of LAYER_NAMES) {
    [layers[name].tiles[y][x], layers[name].tints[y][x], layers[name].flips[y][x]] = under.drawn[name];
  }
  layers.brimDepth[y][x] = under.brimDepth;
  layers.collision[y][x] = under.collision;
  layers.tallGrass[y][x] = under.tallGrass;
  layers.crowned[y][x] = under.crowned;
}

/** Layers whose rows in `rows` are copies, and every other row the same row as before. */
function rowsCopied(layers: MapLayers, rows: ReadonlySet<number>): MapLayers {
  const copy = <T>(grid: T[][]): T[][] => grid.map((row, y) => (rows.has(y) ? [...row] : row));
  const layer = (from: TileLayer): TileLayer => ({ tiles: copy(from.tiles), tints: copy(from.tints), flips: copy(from.flips) });
  return {
    ...layers,
    ...Object.fromEntries(LAYER_NAMES.map((name) => [name, layer(layers[name])])),
    brimDepth: copy(layers.brimDepth),
    collision: copy(layers.collision),
    tallGrass: copy(layers.tallGrass),
    crowned: copy(layers.crowned),
  };
}

/** The last grid a file was composed into, and what its doors that only lay landmarks stand over. */
interface LastComposed {
  readonly mapId: WorldMapId | undefined;
  readonly doors: readonly MapGate[];
  readonly opened: readonly string[];
  readonly composed: ComposedMap;
  /** Every tile a door that only lays landmarks may write to, as it was before any was laid. */
  readonly under: readonly TileUnder[];
}

/**
 * Each file's last grid, and only the last: a lazy map keeps one build
 * (`getWorldMap`), and this is that build's grid, not a second copy of it.
 */
const lastComposed = new WeakMap<MapFile, LastComposed>();

/**
 * A grid composed elsewhere - by `valeWorker.ts`, while the title is up - and
 * what lies under each door that only lays landmarks: everything of a
 * `LastComposed` that is costly to make. Its tileset and its doors are the
 * page's own (`seeded`, `composedTileset`), so nothing in a map built on it
 * is a copy of what every other build of that map shares.
 */
export interface CompositionSeed {
  readonly composed: Omit<ComposedMap, 'tileset'>;
  readonly under: readonly TileUnder[];
}

/** The file composed for `opened` as `composeMapFile` composes it from nothing, to be handed over. */
export function compositionSeed(file: MapFile, opened: readonly string[], mapId: WorldMapId): CompositionSeed {
  return seedOf(composedWhole(file, opened, mapId, true));
}

/**
 * `compositionSeed`, with the grid also kept as the file's last, as
 * `composeMapFile` keeps one: the worker deals the board on it next, and
 * composing the vale again for that was a second second of its time.
 */
export function compositionSeedKept(file: MapFile, opened: readonly string[], mapId: WorldMapId): CompositionSeed {
  const whole = composedWhole(file, opened, mapId, true);
  lastComposed.set(file, whole);
  return seedOf(whole);
}

function seedOf({ composed, under }: LastComposed): CompositionSeed {
  // Everything but the tileset, which is the page's own; in the same order of keys.
  const plain = Object.fromEntries(Object.entries(composed).filter(([key]) => key !== 'tileset')) as Omit<ComposedMap, 'tileset'>;
  return { composed: plain, under };
}

/**
 * Whether a grid composed for one set of doors serves another: every door
 * either only lays landmarks, which are laid again over the grid, or stands
 * the same in both.
 */
export function composesAlike(file: MapFile, mapId: WorldMapId, one: readonly string[], other: readonly string[]): boolean {
  return layDoorsOver(fileDoorGates(file, mapId), one, other);
}

function layDoorsOver(doors: readonly MapGate[], composedWith: readonly string[], opened: readonly string[]): boolean {
  return doors.every((door) => laysLandmarksOnly(door) || isGateOpen(door, composedWith) === isGateOpen(door, opened));
}

/**
 * The file as the one grid it is played on, with the doors named in `opened`
 * open (`gateKey`) and every other Cut tree and Surf water shut. Assumes
 * `readMapFile` accepted it: an end in an area the file does not have is a bug
 * in the caller.
 *
 * Where the last grid this file was composed into differs from the one asked
 * for only by doors that lay landmarks (`laysLandmarksOnly`), it is that grid
 * with those doors laid again: what was under them put back, and each door's
 * landmarks for this state laid over. A grid composed whole took Greystone
 * Vale three and a half seconds on a phone at a quarter of a laptop's speed,
 * and the hall, the board and the raid each ask for it with different doors -
 * the raid's with the portal's sandbags across every place still under the
 * cloud (the phone hunt, 9 Dec 2026). Rows no door writes to are the last
 * grid's own: a built map is never written to after it is built.
 */
export function composeMapFile(
  file: MapFile,
  opened: readonly string[] = [],
  // The map's id, when it is not a player's `player-` one: its doors' gate ids carry it.
  mapId?: WorldMapId,
): ComposedMap {
  const own = lastComposed.get(file);
  const last =
    own !== undefined && own.mapId === mapId && layDoorsOver(own.doors, own.opened, opened) ? own : seeded(file, opened, mapId);
  if (last !== undefined) {
    const composed = doorsLaidAgain(last, opened);
    lastComposed.set(file, { ...last, opened, composed });
    return composed;
  }
  const whole = composedWhole(file, opened, mapId, true);
  lastComposed.set(file, whole);
  return whole.composed;
}

/**
 * A grid this file was composed into before the page asked (`prebuiltCompositions.ts`),
 * with this page's own doors and tileset, if one serves these doors.
 */
function seeded(file: MapFile, opened: readonly string[], mapId: WorldMapId | undefined): LastComposed | undefined {
  if (mapId === undefined) {
    return undefined;
  }
  // Its doors are read only if there is a grid to ask them of.
  let doors: readonly MapGate[] | undefined;
  const doorsOf = (): readonly MapGate[] => (doors ??= fileDoorGates(file, mapId));
  const taken = takePrebuiltComposition(mapId, (composedWith) => layDoorsOver(doorsOf(), composedWith, opened));
  return taken && {
    mapId,
    doors: doorsOf(),
    opened: taken.opened,
    composed: { ...taken.seed.composed, tileset: composedTileset(file) },
    under: taken.seed.under,
  };
}

/**
 * The tileset a file's grid is drawn from, joined as `composeOutdoorsAndAreas`
 * joins it - the outdoors' sheets and each place's - out of the page's own
 * catalogues.
 */
function composedTileset(file: MapFile): TilesetCatalogue {
  const areas = file.areas ?? [];
  const links = (file.links ?? []).filter((link) => !isSailing(link));
  return areas.length === 0 && links.length === 0
    ? PLAYER_MAP_TILESET
    : joinedTileset([PLAYER_MAP_TILESET, ...areas.map(areaTileset)]);
}

/**
 * The file composed whole, every door drawn into its sketch before the
 * layers are built: what `composeMapFile` is held to (`composedDoors.test.ts`).
 */
export function composeMapFileWhole(file: MapFile, opened: readonly string[] = [], mapId?: WorldMapId): ComposedMap {
  return composedWhole(file, opened, mapId, false).composed;
}

/**
 * Composed from nothing. With `landmarksLast`, the doors that only lay
 * landmarks are left out of the sketch and laid over its layers once they are
 * built, which is the same picture, with what is under each kept for the next.
 */
function composedWhole(file: MapFile, opened: readonly string[], mapId: WorldMapId | undefined, landmarksLast: boolean): LastComposed {
  // A field-move door stands outdoors, which is laid out at the origin, so its
  // tiles are the grid's own.
  const doors = mapId === undefined ? fileDoorGates(file) : fileDoorGates(file, mapId);
  const landmarkDoors = landmarksLast ? doors.filter(laysLandmarksOnly) : [];
  const outdoors = applyGates(
    sketchMapFile(file),
    doors.filter((door) => !landmarkDoors.includes(door)),
    opened,
  );
  // Their ground, which is the same open or shut, and their landmarks laid over the layers below.
  for (const door of landmarkDoors) {
    for (const tile of door.tiles) {
      outdoors.raw(tile.x, tile.y, MATERIAL_CHARS[door.open.material]);
    }
  }
  const outdoorLayers = buildMapLayers(outdoors, PLAYER_MAP_TILESET);
  const under = landmarkDoors
    .flatMap((door) => [door.open, door.closed].flatMap((state) => landmarkTiles(state.props ?? [], PLAYER_MAP_TILESET)))
    .map((tile) => tileUnder(outdoorLayers, tile));
  layLandmarks(landmarksFor(landmarkDoors, opened), PLAYER_MAP_TILESET, outdoorLayers);
  return { mapId, doors, opened, composed: composeOutdoorsAndAreas(file, outdoors, outdoorLayers), under };
}

/** Each door's landmarks as it stands for these opened doors, in the order the doors are listed. */
function landmarksFor(doors: readonly MapGate[], opened: readonly string[]): PlantedProp[] {
  return doors.flatMap((door) => (isGateOpen(door, opened) ? door.open : door.closed).props ?? []);
}

/**
 * The last grid with its landmark doors laid again for `opened`: everything
 * under them put back, then each door's landmarks laid, then every doorway
 * made solid again, as composing makes it after the layers are laid.
 */
function doorsLaidAgain(last: LastComposed, opened: readonly string[]): ComposedMap {
  const landmarkDoors = last.doors.filter(laysLandmarksOnly);
  const layers = rowsCopied(last.composed.layers, new Set(last.under.map((tile) => tile.y)));
  for (const tile of last.under) {
    putBack(layers, tile);
  }
  layLandmarks(landmarksFor(landmarkDoors, opened), PLAYER_MAP_TILESET, layers);
  const touched = new Set(last.under.map((tile) => `${tile.x},${tile.y}`));
  for (const { doorway } of last.composed.doorways) {
    if (touched.has(`${doorway.x},${doorway.y}`)) {
      layers.collision[doorway.y][doorway.x] = true;
    }
  }
  return { ...last.composed, layers };
}

/** The outdoors drawn and its layers, and the file's areas beside it, as one grid. */
function composeOutdoorsAndAreas(file: MapFile, outdoors: MapSketch<string>, outdoorLayers: MapLayers): ComposedMap {
  const areas = file.areas ?? [];
  // A boat is a link that is sailed rather than gone through: it is laid out
  // as nothing on the grid and handed over beside it, outdoors being the origin.
  const links = (file.links ?? []).filter((link) => !isSailing(link));
  const boats = (file.links ?? []).filter(isSailing).map((link) => sailingOf(link));
  const sailings = boats.length > 0 ? { sailings: boats } : {};
  if (areas.length === 0 && links.length === 0) {
    return {
      ...sailings,
      width: file.width,
      height: file.height,
      layers: outdoorLayers,
      terrain: Array.from({ length: file.height }, (_, y) =>
        Array.from({ length: file.width }, (_, x) => outdoors.surfaceAt(x, y)),
      ),
      areas: layOutMapFile(file).areas,
      doorways: [],
      tileset: PLAYER_MAP_TILESET,
    };
  }
  const composed = composeAreas({
    name: file.name,
    sketch: outdoors,
    layers: outdoorLayers,
    tileset: PLAYER_MAP_TILESET,
    areas,
    links,
    landingsOf: (end) => landingsOf(file, end),
  });
  // A lift is a way only a player rides, laid out beside the grid as a boat is.
  const lifts = liftsOf(areas, composed.areas);
  const emptyCounters = emptyCounterTiles(areas, composed.areas, file.people ?? []);
  return {
    ...composed,
    ...sailings,
    ...(lifts.length > 0 ? { lifts } : {}),
    ...(emptyCounters.length > 0 ? { emptyCounters } : {}),
  };
}

/** An outdoors already drawn, and the places beside it and the ways between. */
export interface AreasToCompose {
  /** What the outdoors is called on the plate that rises as you walk back out. */
  readonly name: string;
  readonly sketch: MapSketch<string>;
  /** The outdoors' own layers, in whatever gate state the map is being built for. */
  readonly layers: MapLayers;
  readonly tileset: TilesetCatalogue;
  readonly areas: readonly MapFileArea[];
  readonly links: readonly MapFileLink[];
  /** Every tile an end is gone through from (`landingsOf`). */
  readonly landingsOf: (end: MapFileLinkEnd) => readonly GridPosition[];
  /** Dark left round the far side of the areas (`layOutAreas`). */
  readonly margin?: number;
}

/**
 * An outdoors and the areas beside it as one grid: a player's map, and a
 * shipped map whose buildings have insides (`buildingInsides.ts`) - the same
 * grid, the same doors and the same rule for going through them, because a
 * second way in would be a second set of rules for the hunter to follow.
 */
export function composeAreas(input: AreasToCompose): ComposedMap {
  const { areas, links } = input;
  const layout = layOutAreas(
    { name: input.name, width: input.sketch.width, height: input.sketch.height },
    areas,
    input.margin ?? 0,
  );
  const { width, height } = layout;
  const layers: MapLayers = {
    ground: blank(width, height),
    overlay: blank(width, height),
    detail: blank(width, height),
    canopy: blank(width, height),
    brim: blank(width, height),
    brimDepth: Array.from({ length: height }, () => Array<number>(width).fill(0)),
    roofGround: blank(width, height),
    roof: blank(width, height),
    collision: Array.from({ length: height }, () => Array<boolean>(width).fill(true)),
    tallGrass: Array.from({ length: height }, () => Array<boolean>(width).fill(false)),
    crowned: Array.from({ length: height }, () => Array<boolean>(width).fill(false)),
  };
  const terrain = Array.from({ length: height }, () => Array<Material>(width).fill(VOID));
  paste(layers, terrain, input.layers, input.sketch, layout.areas[0].rect);
  const catalogues: TilesetCatalogue[] = [input.tileset];
  areas.forEach((area, index) => {
    const sketch = sketchArea(area, links);
    const catalogue = areaTileset(area);
    catalogues.push(catalogue);
    paste(layers, terrain, buildMapLayers(sketch, catalogue), sketch, layout.areas[index + 1].rect);
  });

  const origin = new Map(layout.areas.map((placed) => [placed.id, placed.rect]));
  const toGridIn = (area: string | undefined, tile: GridPosition): GridPosition => {
    const rect = origin.get(area);
    if (!rect) {
      throw new Error(`a way through ends in '${String(area)}', which the map does not have`);
    }
    return { x: rect.x + tile.x, y: rect.y + tile.y };
  };
  const toGrid = (end: MapFileLinkEnd): GridPosition => toGridIn(end.area, end);
  const doorways: ComposedDoorway[] = [];
  for (const link of links) {
    const [a, b] = link.ends;
    for (const [from, to] of [
      [a, b],
      [b, a],
    ] as const) {
      const delta = DIRECTION_DELTAS[from.toward];
      const own = toGrid(from);
      const style = from.area === undefined ? undefined : areas.find((area) => area.id === from.area)?.style;
      const art = artOf(from, own, { x: own.x + delta.x, y: own.y + delta.y }, style);
      const near = input.landingsOf(from).map((tile) => toGridIn(from.area, tile));
      const far = input.landingsOf(to).map((tile) => toGridIn(to.area, tile));
      near.forEach((landing, index) => {
        const doorway = { x: landing.x + delta.x, y: landing.y + delta.y };
        // What a doorway is pressed into is solid, whatever was drawn there: an
        // open door in a house front is a pocket you step into until it leads
        // somewhere, and from then on it is the way through and nothing else.
        if (layers.collision[doorway.y]?.[doorway.x] !== undefined) {
          layers.collision[doorway.y][doorway.x] = true;
        }
        const primary = landing.x === own.x && landing.y === own.y;
        // Two ends as wide as each other are gone through tile for tile, both
        // ways; otherwise every tile comes out on the other end's own.
        const matched = near.length === far.length;
        doorways.push({
          from: landing,
          toward: from.toward,
          to: matched ? far[index] : toGrid(to),
          doorway,
          arrivalFacing: arrivalFacing(to.toward),
          look: from.look,
          art,
          primary,
          twoWay: matched || primary,
        });
      });
    }
  }
  // A place with two doors onto the outdoors cannot be shut by one figure
  // on one doorstep, so it is the one kind of place that hides you.
  const doorsOut = (placed: PlacedArea): number =>
    doorways.filter(
      (doorway) =>
        doorway.primary &&
        placedAreaAt([placed], doorway.from) !== undefined &&
        placedAreaAt([layout.areas[0]], doorway.to) !== undefined,
    ).length;
  return {
    width,
    height,
    layers,
    terrain,
    areas: layout.areas.map((placed) =>
      placed.id !== undefined && doorsOut(placed) >= 2 ? { ...placed, hides: true } : placed,
    ),
    doorways,
    tileset: joinedTileset(catalogues),
  };
}

/** What a way through draws, in the composed grid: the staircase, the mat, or the door. */
function artOf(
  end: MapFileLinkEnd,
  landing: GridPosition,
  doorway: GridPosition,
  style: MapFileAreaStyle | undefined,
): Rect {
  if (end.look === 'stairs-up' || end.look === 'stairs-down') {
    const at = stairsAt(end, style);
    return { x: landing.x + (at.x - end.x), y: landing.y + (at.y - end.y), width: at.width, height: at.height };
  }
  if (end.look === 'mat' && (end.toward === 'left' || end.toward === 'right')) {
    return { x: end.toward === 'left' ? landing.x - 1 : landing.x, y: landing.y - 1, width: 2, height: 3 };
  }
  if (end.look === 'mat') {
    return { x: landing.x - 1, y: landing.y, width: 3, height: 1 };
  }
  if (end.look === 'back-door') {
    return { x: doorway.x - 1, y: doorway.y - 1, width: 3, height: 2 };
  }
  if (end.look === 'stairwell') {
    const at = stairwellAt(end);
    return { x: landing.x + (at.x - end.x), y: landing.y + (at.y - end.y), width: 3, height: 3 };
  }
  if (end.look === 'tunnel-stairs' && (end.toward === 'left' || end.toward === 'right')) {
    const at = tunnelStairsAt(end);
    return { x: landing.x + (at.x - end.x), y: landing.y + (at.y - end.y), ...TUNNEL_STAIRS_SIZE[end.toward] };
  }
  if (end.look === 'cave-exit') {
    return { x: doorway.x - 1, y: doorway.y, width: 3, height: 1 };
  }
  if (end.look === 'ladder-up') {
    return { x: landing.x, y: landing.y - 1, width: 1, height: 2 };
  }
  return { ...doorway, width: 1, height: 1 };
}

/** The place of a composed map a tile of it is in, or undefined in the dark between. */
export function placedAreaAt(
  areas: readonly PlacedArea[],
  tile: GridPosition,
): PlacedArea | undefined {
  const grid = placeGridOf(areas);
  if (grid === null) {
    return areas.find(
      ({ rect }) =>
        tile.x >= rect.x &&
        tile.y >= rect.y &&
        tile.x < rect.x + rect.width &&
        tile.y < rect.y + rect.height,
    );
  }
  // Every rect is whole tiles, so a tile is in one exactly when the whole tile it is on is.
  const x = Math.floor(tile.x) - grid.left;
  const y = Math.floor(tile.y) - grid.top;
  if (!(x >= 0 && y >= 0 && x < grid.width && y < grid.height)) {
    return undefined;
  }
  const index = grid.cells[y * grid.width + x];
  return index === 0 ? undefined : areas[index - 1];
}

/**
 * Which of a list of places each tile is in, as the place's index plus one: a
 * whole map's survey asks about every tile of it, and a search of the vale's
 * seventy-five places for each of its 210,000 tiles was a large part of the
 * standing board's first deal on a phone (the phone hunt, 9 Dec 2026). Made
 * for a list once it is long enough for a search to cost more than the grid,
 * and only where every rect is whole tiles; the first place listed wins a tile,
 * as `find` does.
 */
interface PlaceGrid {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly cells: Int16Array;
}

const PLACE_GRID_FROM = 8;
const placeGrids = new WeakMap<readonly PlacedArea[], PlaceGrid | null>();

function placeGridOf(areas: readonly PlacedArea[]): PlaceGrid | null {
  if (areas.length < PLACE_GRID_FROM) {
    return null;
  }
  const known = placeGrids.get(areas);
  if (known !== undefined) {
    return known;
  }
  const whole = areas.every(({ rect }) => [rect.x, rect.y, rect.width, rect.height].every(Number.isSafeInteger));
  const grid = whole && areas.length < 32767 ? placeGridFor(areas) : null;
  placeGrids.set(areas, grid);
  return grid;
}

function placeGridFor(areas: readonly PlacedArea[]): PlaceGrid | null {
  const shown = areas.filter(({ rect }) => rect.width > 0 && rect.height > 0);
  if (shown.length === 0) {
    return { left: 0, top: 0, width: 0, height: 0, cells: new Int16Array(0) };
  }
  const left = Math.min(...shown.map(({ rect }) => rect.x));
  const top = Math.min(...shown.map(({ rect }) => rect.y));
  const width = Math.max(...shown.map(({ rect }) => rect.x + rect.width)) - left;
  const height = Math.max(...shown.map(({ rect }) => rect.y + rect.height)) - top;
  // A grid much bigger than the places in it is one that would cost more than it saves.
  if (width * height > 4 * 1024 * 1024) {
    return null;
  }
  const cells = new Int16Array(width * height);
  // Last listed first, so an earlier place laid over a later one wins its tiles.
  for (let index = areas.length - 1; index >= 0; index -= 1) {
    const { rect } = areas[index];
    for (let y = Math.max(rect.y, top); y < rect.y + rect.height; y += 1) {
      cells.fill(index + 1, (y - top) * width + (rect.x - left), (y - top) * width + (rect.x - left) + Math.max(0, rect.width));
    }
  }
  return { left, top, width, height, cells };
}
