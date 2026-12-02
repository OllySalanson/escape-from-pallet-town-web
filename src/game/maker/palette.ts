import {
  MAP_FILE_HABITATS,
  type MapFileAreaKind,
  type MapFileAreaStyle,
  type MapFileBuildingKind,
  type MapFileFacing,
  type MapFileFurnitureKind,
  type MapFileHabitat,
  type MapFileLook,
  type MapFileOutdoorBuildingKind,
  MAP_FILE_BUILDING_DOORS,
} from '../world/mapFile';
import { CAVE_STYLES, TOWER_STYLES, TUNNEL_STYLES } from '../world/tileset/insideTileset';
import { MATERIAL_CHARS } from '../world/tileset/materials';

/**
 * What the map maker paints with, in the words a maker reads.
 *
 * The palette is the FireRed look: every brush is a material or a stamp the
 * Kanto sheet draws, so a map can only be painted in the art the game's own
 * Viridian City is painted in (the captain's D1 - "FireRed look for every map"
 * is what the palette offers, not a rule a map has to pass). The things a
 * maker plants are every object the game already draws (the captain, on the
 * palette board, 2026-10-10: "as much stuff in the map maker as possible"),
 * which since then includes the Floodplain's CC0 objects.
 */

export interface GroundBrush {
  readonly id: string;
  readonly label: string;
  /** Said on the help line while the brush is pointed at. */
  readonly help: string;
  /**
   * The letter written on a tile, given the letter already there. A plain
   * material ignores it; flowers and bushes are drawn on whatever ground they
   * are painted over, because the file has a letter for each.
   */
  readonly letterFor: (under: string) => string;
  /** The letter its swatch is drawn from. */
  readonly swatch: string;
}

const plain = (id: string, label: string, letter: string, help: string): GroundBrush => ({
  id,
  label,
  help,
  letterFor: () => letter,
  swatch: letter,
});

/** The stamps flowers and a bush are written as, by the ground they stand on. */
const FLOWERS_ON: Readonly<Record<string, string>> = { [MATERIAL_CHARS.turf]: 'r' };
const BUSH_ON: Readonly<Record<string, string>> = {
  [MATERIAL_CHARS.turf]: 'u',
  [MATERIAL_CHARS.paving]: 'k',
};

/** The letters a ledge is written as: its west end, its run and its east end. */
export const LEDGE_LETTERS = ['<', '=', '>'] as const;

/** What a stamp stands on, so painting over one puts its ground back first. */
const STAMP_GROUND: Readonly<Record<string, string>> = {
  f: MATERIAL_CHARS.grass,
  r: MATERIAL_CHARS.turf,
  o: MATERIAL_CHARS.grass,
  u: MATERIAL_CHARS.turf,
  k: MATERIAL_CHARS.paving,
  '<': MATERIAL_CHARS.grass,
  '=': MATERIAL_CHARS.grass,
  '>': MATERIAL_CHARS.grass,
};

/** The ground under a letter, reading a stamp as what it stands on. */
export function groundUnder(letter: string): string {
  return STAMP_GROUND[letter] ?? letter;
}

export const GROUND_BRUSHES: readonly GroundBrush[] = [
  plain('grass', 'Grass', MATERIAL_CHARS.grass, 'Short grass. Walked on, and nothing lives in it.'),
  plain(
    'tall-grass',
    'Tall grass',
    MATERIAL_CHARS['tall-grass'],
    'Wild Pokémon live in it: every step on it can start a fight.',
  ),
  plain('turf', 'Lawn', MATERIAL_CHARS.turf, 'Mown lawn, as in a garden or a town.'),
  plain('sand', 'Sand road', MATERIAL_CHARS.sand, 'A sandy road. Looks best two tiles wide.'),
  plain('boards', 'Boards', MATERIAL_CHARS.boards, 'Plank decking: a boardwalk or a jetty. Walked on, over water as well as land.'),
  plain('paving', 'Paving', MATERIAL_CHARS.paving, 'Town paving. Looks best two tiles wide.'),
  plain('earth', 'Earth path', MATERIAL_CHARS.earth, 'A trodden earth lane. Looks best two tiles wide.'),
  plain('stone', 'Stone floor', MATERIAL_CHARS.stone, 'Grey brick: a yard somebody keeps.'),
  plain('gravel', 'Gravel', MATERIAL_CHARS.gravel, 'Dark grit: a yard nobody sweeps.'),
  plain('beach', 'Beach', MATERIAL_CHARS.beach, 'Sand that meets the water with a shoreline.'),
  plain('water', 'Water', MATERIAL_CHARS.water, 'Deep water. Nobody walks on it.'),
  plain('ford', 'Shallow water', MATERIAL_CHARS.ford, 'Water shallow enough to wade: a crossing.'),
  plain(
    'trees',
    'Trees',
    MATERIAL_CHARS.tree,
    'A wood. Trees stand two tiles wide; a lone tile of it is a bush.',
  ),
  plain('rock', 'Rock', MATERIAL_CHARS.cliff, 'A rock mound. Solid.'),
  plain('fence', 'Fence', MATERIAL_CHARS.fence, 'A post-and-rail fence. Solid.'),
  plain('hedge', 'Hedge', MATERIAL_CHARS.hedge, 'A clipped hedge. Solid.'),
  plain('wall', 'Wall', MATERIAL_CHARS.wall, 'A built wall. Solid.'),
  {
    id: 'flowers',
    label: 'Flowers',
    help: 'A flower bed, walked through. On lawn or grass.',
    letterFor: (under) => FLOWERS_ON[groundUnder(under)] ?? 'f',
    swatch: 'f',
  },
  {
    id: 'bush',
    label: 'Bush',
    help: 'One round bush. Solid.',
    letterFor: (under) => BUSH_ON[groundUnder(under)] ?? 'o',
    swatch: 'o',
  },
  {
    id: 'ledge',
    label: 'Ledge',
    help: 'A rocky ledge. Hop down it, never up - the hunter cannot follow. Draw it in a row and its ends join up.',
    letterFor: () => '=',
    swatch: '=',
  },
];

/**
 * What the inside of a building is painted with: its floor and its wall. A
 * room's look - the floor's pattern, the wall's colour - is its style, chosen
 * for the whole room, the way a FireRed room is one tileset.
 */
export const INSIDE_BRUSHES: readonly GroundBrush[] = [
  plain('floor', 'Floor', MATERIAL_CHARS.paving, 'The floor of the room. Walked on.'),
  plain(
    'wall',
    'Wall',
    MATERIAL_CHARS.wall,
    'A wall. Solid. Two rows of it make the back wall of a room.',
  ),
  plain(
    'dark',
    'Dark',
    MATERIAL_CHARS.cliff,
    'The dark where the room is not. Solid. FireRed cuts a room to its shape with it - a gatehouse is dark down each side, with a mat let into each.',
  ),
];

/**
 * What a cave is painted with: Mt. Moon's floor, its rock and its sand. Every
 * step of a cave's floor is wild ground, as FireRed's are.
 */
export const CAVE_BRUSHES: readonly GroundBrush[] = [
  plain(
    'floor',
    'Cave floor',
    MATERIAL_CHARS.paving,
    'The floor of the cave. Wild Pokémon live here: every step can start a fight.',
  ),
  plain(
    'wall',
    'Rock',
    MATERIAL_CHARS.wall,
    'The rock of the cave. Solid. Two rows along the top make its back wall, and a way out is cut into rock along its foot.',
  ),
  plain('sand', 'Sand', MATERIAL_CHARS.sand, 'Sand on the cave floor. Wild Pokémon live on it too.'),
];

/**
 * A cave of ice is painted with a cave's brushes and the ice: Icefall Cave's
 * sheet, which carries a step on until something stops it.
 */
export const ICE_CAVE_BRUSHES: readonly GroundBrush[] = [
  ...CAVE_BRUSHES,
  plain(
    'ice',
    'Ice',
    MATERIAL_CHARS.ice,
    'A sheet of ice. A step onto it slides on until something stops it - a boulder, the rock, the floor beyond.',
  ),
];

/**
 * A room dressed as the Rocket Hideout is painted with a room's brushes and
 * what the hideout adds: the teal partitions of its maze, and its spinner
 * floor - the four arrows, and the plate a spin stops on.
 */
export const HIDEOUT_BRUSHES: readonly GroundBrush[] = [
  ...INSIDE_BRUSHES,
  plain('partition', 'Partition', MATERIAL_CHARS.fence, 'A partition of the maze. Solid. Runs join up as you paint them.'),
  plain(
    'spin-up',
    'Arrow north',
    MATERIAL_CHARS['spin-up'],
    'A spinner arrow. A step onto it spins the player north, on over the floor, until a stop plate or something in the way stops them.',
  ),
  plain('spin-down', 'Arrow south', MATERIAL_CHARS['spin-down'], 'A spinner arrow, spinning the player south.'),
  plain('spin-left', 'Arrow west', MATERIAL_CHARS['spin-left'], 'A spinner arrow, spinning the player west.'),
  plain('spin-right', 'Arrow east', MATERIAL_CHARS['spin-right'], 'A spinner arrow, spinning the player east.'),
  plain('spin-stop', 'Stop plate', MATERIAL_CHARS['spin-stop'], 'Where a spin stops. Walked on like the floor.'),
];

/** The brushes for the place being drawn: outdoors, the inside of a building, or a cave. */
/**
 * What a tunnel is painted with: the Underground Path's floor and its walls,
 * both laid as FireRed's are wherever they are painted.
 */
export const TUNNEL_BRUSHES: readonly GroundBrush[] = [
  plain('floor', 'Floor', MATERIAL_CHARS.paving, 'The floor of the tunnel. Walked on.'),
  plain('wall', 'Wall', MATERIAL_CHARS.wall, 'The wall of the tunnel. Solid.'),
];

/**
 * What a tower floor is painted with: the Pokemon Tower's floor, its wall and
 * the dark round it, each laid as FireRed's are wherever they are painted.
 */
export const TOWER_BRUSHES: readonly GroundBrush[] = [
  plain('floor', 'Floor', MATERIAL_CHARS.paving, 'The floor of the tower. Walked on.'),
  plain('wall', 'Wall', MATERIAL_CHARS.wall, 'The wall of the tower. Solid.'),
  plain('dark', 'Dark', MATERIAL_CHARS.cliff, 'The dark round the tower floor. Solid.'),
];

export function brushesFor(
  place: MapFileAreaKind | undefined,
  style?: MapFileAreaStyle,
): readonly GroundBrush[] {
  return place === 'cave'
    ? style === 'ice'
      ? ICE_CAVE_BRUSHES
      : CAVE_BRUSHES
    : place === 'tunnel'
      ? TUNNEL_BRUSHES
      : place === 'tower'
        ? TOWER_BRUSHES
      : place === 'inside'
        ? style === 'hideout'
          ? HIDEOUT_BRUSHES
          : INSIDE_BRUSHES
        : GROUND_BRUSHES;
}

export function groundBrush(id: string, place?: MapFileAreaKind, style?: MapFileAreaStyle): GroundBrush | undefined {
  return brushesFor(place, style).find((brush) => brush.id === id);
}

/**
 * A ledge drawn as a row of runs gets its two ends: the first piece of every
 * row of ledge is its west end and the last its east end, so a maker paints a
 * ledge as one stroke rather than choosing three pieces.
 */
export function joinLedges(row: string): string {
  const isLedge = (letter: string | undefined): boolean =>
    letter !== undefined && (LEDGE_LETTERS as readonly string[]).includes(letter);
  const letters = [...row];
  for (let x = 0; x < letters.length; x += 1) {
    if (!isLedge(letters[x])) {
      continue;
    }
    const west = !isLedge(letters[x - 1]);
    const east = !isLedge(letters[x + 1]);
    letters[x] = west && !east ? '<' : east && !west ? '>' : '=';
  }
  return letters.join('');
}

/** The headings the things a maker can plant are listed under, in order. */
export const PLANT_GROUPS = ['Buildings', 'Landmarks', 'Nature', 'Town', 'Things', 'Signs'] as const;
export type PlantGroup = (typeof PLANT_GROUPS)[number];

export interface BuildingChoice {
  readonly kind: MapFileBuildingKind;
  readonly label: string;
  readonly group: PlantGroup;
  /** What its picture in the list stands on: most things on grass, a jetty on water. */
  readonly on?: 'water';
}

/** Everything a maker can plant, under its heading, in the order a town is usually built. */
export const BUILDING_CHOICES: readonly BuildingChoice[] = (
  [
    ['house', 'House', 'Buildings'],
    ['house-door', 'House, open door', 'Buildings'],
    ['house-flowers', 'House with flowers', 'Buildings'],
    ['cottage', 'Cottage', 'Buildings'],
    ['cottage-door', 'Cottage, open door', 'Buildings'],
    ['blue-cottage', 'Blue-roof cottage', 'Buildings'],
    ['pokemon-center', 'Pokémon Center', 'Buildings'],
    ['pokemon-center-door', 'Pokémon Center, open door', 'Buildings'],
    ['poke-mart', 'Poké Mart', 'Buildings'],
    ['poke-mart-door', 'Poké Mart, open door', 'Buildings'],
    ['gym', 'Gym', 'Buildings'],
    ['shop', 'Shop', 'Buildings'],
    ['shed', 'Shed', 'Buildings'],
    ['timber-house', 'Timber house', 'Buildings'],
    ['hut', 'Hut', 'Buildings'],
    ['tower', 'Stone tower', 'Buildings'],
    ['roundhouse', 'Roundhouse', 'Buildings'],
    ['route-gate', 'Gatehouse', 'Buildings'],
    ['forest-gate', 'Forest gatehouse', 'Buildings'],
    ['league-gate', 'League gate', 'Buildings'],
    ['stone-gatehouse', 'Stone gatehouse', 'Buildings'],
    ['shrine', 'Shrine', 'Buildings'],
    ['museum', 'Pewter Museum', 'Landmarks'],
    ['department-store', 'Department store', 'Landmarks'],
    ['silph-co', 'Silph Co. tower', 'Landmarks'],
    ['game-corner', 'Game Corner', 'Landmarks'],
    ['pokemon-tower', 'Pokémon Tower', 'Landmarks'],
    ['power-plant', 'Power Plant', 'Landmarks'],
    ['pokemon-mansion', 'Pokémon Mansion', 'Landmarks'],
    ['research-lab', 'Research lab', 'Landmarks'],
    ['dojo', 'Fighting Dojo', 'Landmarks'],
    ['bike-shop', 'Bike shop', 'Landmarks'],
    ['safari-gate', 'Safari Zone gate', 'Landmarks'],
    ['city-gate', 'City gatehouse', 'Landmarks'],
    ['saffron-gate', 'Saffron gatehouse', 'Landmarks'],
    ['saffron-side-gate', 'Saffron gatehouse, east-west', 'Landmarks'],
    ['underground-path', 'Underground Path', 'Buildings'],
    ['pewter-gym', 'Pewter Gym', 'Landmarks'],
    ['cerulean-gym', 'Cerulean Gym', 'Landmarks'],
    ['vermilion-gym', 'Vermilion Gym', 'Landmarks'],
    ['celadon-gym', 'Celadon Gym', 'Landmarks'],
    ['fuchsia-gym', 'Fuchsia Gym', 'Landmarks'],
    ['saffron-gym', 'Saffron Gym', 'Landmarks'],
    ['cinnabar-gym', 'Cinnabar Gym', 'Landmarks'],
    ['pier', 'Pier', 'Landmarks'],
    ['round-fountain', 'Round fountain', 'Town'],
    ['flats', 'Block of flats', 'Buildings'],
    ['small-flats', 'Small flats', 'Buildings'],
    ['apartments', 'Apartments', 'Buildings'],
    ['terrace', 'Terraced house', 'Buildings'],
    ['diner', 'Diner', 'Buildings'],
    ['brick-shops', 'Brick shops', 'Buildings'],
    ['grey-house', 'Grey-roof house', 'Buildings'],
    ['blue-house', 'Blue-roof house', 'Buildings'],
    ['orange-house', 'Orange-roof house', 'Buildings'],
    ['flower-house', 'Window-box house', 'Buildings'],
    ['fan-club', 'Green-roof club', 'Buildings'],
    ['purple-house', 'Purple-roof house', 'Buildings'],
    ['green-house', 'Green-roof house', 'Buildings'],
    ['green-cottage', 'Green-roof cottage', 'Buildings'],
    ['warden-house', 'Thatched house', 'Buildings'],
    ['wooden-sign', 'Wooden sign', 'Signs'],
    ['route-sign', 'Metal sign', 'Signs'],
    ['gym-statue', 'Gym statue', 'Town'],
    ['town-map', 'Town map board', 'Signs'],
    ['lapras-doll', 'Lapras doll', 'Things'],
    ['strange-stone', 'Strange stone', 'Nature'],
    ['ss-anne', 'S.S. Anne', 'Landmarks', 'water'],
    ['wrecked-liner', 'Wrecked liner', 'Landmarks', 'water'],
    ['ferry', 'Seagallop ferry', 'Landmarks', 'water'],
    ['tree', 'Tree', 'Nature'],
    ['tree-2', 'Tree, wider', 'Nature'],
    ['pine', 'Pine', 'Nature'],
    ['tall-bush', 'Tall bush', 'Nature'],
    ['small-tree', 'Small tree', 'Nature'],
    ['rock', 'Rock', 'Nature'],
    ['round-boulder', 'Round rock', 'Nature'],
    ['rock-stair', 'Rock with steps', 'Nature'],
    ['cliff-steps', 'Stone steps', 'Nature'],
    ['cave-mouth', 'Cave mouth', 'Nature'],
    ['wet-rock', 'Rock in water', 'Nature', 'water'],
    ['snowy-boulder', 'Snowy boulder', 'Nature'],
    ['snowy-boulder-low', 'Snowy boulder, low', 'Nature'],
    ['snowy-boulder-tall', 'Snowy boulder, tall', 'Nature'],
    ['ice-rocks', 'Ice rocks', 'Nature'],
    ['ice-spire', 'Ice spire', 'Nature'],
    ['stump', 'Stump', 'Nature'],
    ['big-stump', 'Big stump', 'Nature'],
    ['dead-stump', 'Dead stump', 'Nature'],
    ['log', 'Log', 'Nature'],
    ['lilies', 'Lily pad', 'Nature', 'water'],
    ['lilies-wide', 'Lily pads', 'Nature', 'water'],
    ['water-lily', 'Water lily', 'Nature', 'water'],
    ['fountain', 'Fountain', 'Town'],
    ['stone-fountain', 'Stone fountain', 'Town'],
    ['plaza-steps', 'Grand steps', 'Town'],
    ['statue', 'Statue', 'Town'],
    ['gravestone', 'Gravestone', 'Town'],
    ['gravestone-worn', 'Old gravestone', 'Town'],
    ['grave', 'Grave', 'Town'],
    ['gold-grave', 'Grave, gold', 'Town'],
    ['grave-statue', 'Tower statue', 'Town'],
    ['stone-arch', 'Stone arch', 'Town'],
    ['gate-arch', 'Gate arch', 'Town'],
    ['bridge', 'Bridge', 'Town', 'water'],
    ['bridge-across', 'Bridge, across', 'Town', 'water'],
    ['stone-bridge', 'Stone bridge', 'Town', 'water'],
    ['jetty', 'Jetty', 'Town', 'water'],
    ['market-stall', 'Market stall', 'Town'],
    ['striped-stall', 'Striped stall', 'Town'],
    ['produce-stall', 'Produce stall', 'Town'],
    ['stall-counter', 'Stall counter', 'Town'],
    ['awning', 'Awning', 'Town'],
    ['banner', 'Banner', 'Town'],
    ['banners', 'Banners', 'Town'],
    ['flag', 'Flag', 'Town'],
    ['pot', 'Pot', 'Things'],
    ['planter', 'Planter', 'Things'],
    ['pot-plant', 'Pot plant', 'Things'],
    ['crate', 'Crate', 'Things'],
    ['crates', 'Crates', 'Things'],
    ['crate-pair', 'Two crates', 'Things'],
    ['crate-stack', 'Stacked crates', 'Things'],
    ['crate-tower', 'Crate tower', 'Things'],
    ['barrel', 'Barrel', 'Things'],
    ['barrels', 'Barrels', 'Things'],
    ['sack', 'Sack', 'Things'],
    ['produce', 'Produce', 'Things'],
    ['produce-crate', 'Crate of produce', 'Things'],
    ['bench', 'Bench', 'Things'],
    ['mooring-post', 'Mooring post', 'Things'],
    ['fence-post', 'Fence post', 'Things'],
    ['rail-post', 'Rail post', 'Things'],
    ['seedlings', 'Seedling bed', 'Things'],
    ['yellow-crop', 'Yellow crop', 'Things'],
    ['red-crop', 'Red crop', 'Things'],
    ['sign', 'Town sign', 'Signs'],
    ['sign-tips', 'Trainer tips sign', 'Signs'],
    ['signpost', 'Route signpost', 'Signs'],
    ['notice-board', 'Notice board', 'Signs'],
    ['gym-sign', 'Gym sign', 'Signs'],
    ['signboard', 'Signboard', 'Signs'],
  ] as const satisfies readonly (
    | readonly [MapFileBuildingKind, string, PlantGroup]
    | readonly [MapFileBuildingKind, string, PlantGroup, 'water']
  )[]
).map(([kind, label, group, on]) => ({ kind, label, group, ...(on ? { on } : {}) }));

/**
 * The headings whose pieces are planted along a drag, as ground is painted:
 * a wood, a rockery, a row of crates, a market of stalls or a fence line is
 * the same piece many times over, and one click a piece was the slowest way to
 * draw any of them. Buildings, landmarks and signs are each one of a kind.
 */
const PLANTED_ALONG: readonly PlantGroup[] = ['Nature', 'Town', 'Things'];

/**
 * Whether dragging with `kind` plants it along the stroke rather than once.
 * Anything with a door is left to a click: a row of cave mouths, each of which
 * GO INSIDE would give its own cave, is never what a drag meant.
 */
export function plantsAlong(kind: MapFileBuildingKind): boolean {
  const choice = BUILDING_CHOICES.find((candidate) => candidate.kind === kind);
  return (
    choice !== undefined &&
    PLANTED_ALONG.includes(choice.group) &&
    !(MAP_FILE_BUILDING_DOORS[kind as MapFileOutdoorBuildingKind]?.length)
  );
}

export interface FurnitureChoice {
  readonly kind: MapFileFurnitureKind;
  readonly label: string;
  /**
   * The room style it belongs in. Every piece but the bed was cut from one of
   * the base's own FireRed rooms with that room's floor in it, so a lab's
   * shelves stood on a house's boards show a strip of the lab under them; a
   * room offers its own pieces and the ones cut clean.
   */
  readonly style?: MapFileAreaStyle;
}

/** Every piece of furniture, by the room it comes from. */
export const FURNITURE_CHOICES: readonly FurnitureChoice[] = (
  [
    // FireRed's own house, cut clear of its floor: any room may have these.
    ['single-bed', 'Bed', undefined],
    ['computer-desk', 'Desk with a PC', undefined],
    ['bookshelf', 'Bookshelf', undefined],
    ['tall-drawers', 'Chest of drawers', undefined],
    ['television', 'Television', undefined],
    ['cupboard', 'Cupboard', undefined],
    ['kitchen-sink', 'Kitchen sink', undefined],
    ['dining-table', 'Table and chairs', undefined],
    ['potted-plant', 'Potted plant', undefined],
    ['small-rug', 'Small rug', undefined],
    ['window', 'Window', undefined],
    ['notice', 'Notice', undefined],
    ['bed', 'Bed, metal frame', undefined],
    // A gatehouse's, also from the top layer: any room may have these too.
    ['gate-window', 'Window, small', undefined],
    ['gate-plant', 'Potted palm', undefined],
    ['gate-table', 'Glass table', undefined],
    ['gate-chair', 'Chair', undefined],
    ['gate-chair-east', 'Chair, turned', undefined],
    ['gate-counter', 'Counter, north to south', undefined],
    ['gate-long-counter', 'Counter, west to east', undefined],
    ['path-counter', 'Guard post', undefined],
    ['path-counter-east', 'Guard post, turned', undefined],
    ['rug', 'Rug', 'house'],
    ['mart-counter', 'Shop counter', 'mart'],
    ['mart-till', 'Counter with till', 'mart'],
    ['mart-case', 'Glass case', 'mart'],
    ['mart-rack', 'Shelves', 'mart'],
    ['mart-racks', 'Shelves, double', 'mart'],
    ['mart-fridges', 'Fridges', 'mart'],
    ['mart-wall-shelves', 'Wall shelves', 'mart'],
    ['mart-plant', 'Plant', 'mart'],
    ['mart-poster', 'Poster', 'mart'],
    ['mart-wall-west', 'West wall', 'mart'],
    ['mart-wall-east', 'East wall', 'mart'],
    ['mart-corner-west', 'Front corner, west', 'mart'],
    ['mart-corner-east', 'Front corner, east', 'mart'],
    ['pc', 'PC', 'cottage'],
    ['desk', 'Desk', 'cottage'],
    ['drawers', 'Drawers', 'cottage'],
    ['books', 'Stack of books', 'cottage'],
    ['wooden-box', 'Wooden box', 'cottage'],
    ['house-plant', 'Plant', 'cottage'],
    ['pillar', 'Pillar', 'cottage'],
    ['cell-separators', 'Cell separators', 'cottage'],
    ['table', 'Table', 'lab'],
    ['computers', 'Computers', 'lab'],
    ['bookcase', 'Bookcase', 'lab'],
    ['shelves-books', 'Long shelves', 'lab'],
    ['shelves-jars', 'Long shelves, end post', 'lab'],
    ['shelves-empty', 'Empty shelves', 'lab'],
    ['machine', 'Poké Ball machine', 'lab'],
    ['plant', 'Plant', 'lab'],
    ['plant-pot', 'Plant, turned', 'lab'],
    ['center-counter', 'Counter and back wall', 'center'],
    ['center-wall-west', 'West wall', 'center'],
    ['center-wall-east', 'East wall', 'center'],
    ['center-emblem', 'Floor emblem', 'center'],
    ['seats', 'Waiting seats', 'center'],
    ['healing-machine', 'Healing machine', 'center'],
    ['tall-plant', 'Plant', 'center'],
    ['workbench', 'Workbench', 'warehouse'],
    ['stool', 'Stool', 'warehouse'],
    ['sofa', 'Sofa', 'warehouse'],
    ['bunk', 'Bunk', 'warehouse'],
    ['generator', 'Generator', 'warehouse'],
    ['monitors', 'Monitors', 'warehouse'],
    ['radio-set', 'Radio set', 'warehouse'],
    ['telephone', 'Telephone', 'warehouse'],
    ['vent', 'Vent', 'warehouse'],
    ['big-crate', 'Big crate', 'warehouse'],
    ['box', 'Box', 'warehouse'],
    ['boxes', 'Boxes', 'warehouse'],
    ['tall-box', 'Tall box', 'warehouse'],
    ['boulder', 'Boulder', 'cave'],
    ['rocks', 'Rocks', 'cave'],
    ['crater', 'Crater', 'cave'],
    ['dripping-water', 'Dripping water', 'cave'],
    ['ice-boulder', 'Snowy boulder', 'ice'],
    ['ice-boulder-low', 'Snowy boulder, low', 'ice'],
    ['ice-boulder-tall', 'Snowy boulder, tall', 'ice'],
    ['ice-rock', 'Ice rock', 'ice'],
    ['ice-crystal', 'Ice crystal', 'ice'],
    ['ice-crystal-low', 'Ice crystal, low', 'ice'],
    ['ember-boulder', 'Boulder', 'ember'],
    ['ember-boulder-low', 'Boulder, low', 'ember'],
    ['ember-rock', 'Rock', 'ember'],
    ['ember-rocks', 'Rocks', 'ember'],
    ['hot-spring', 'Hot spring', 'ember'],
    ['gate-runner', 'Runner', 'gatehouse'],
    ['gate-short-runner', 'Runner, short', 'gatehouse'],
    ['gate-rug', 'Rug, wide', 'gatehouse'],
    ['tower-grave', 'Grave', 'tower'],
    ['tower-gold-grave', 'Grave, gold', 'tower'],
    ['tower-statue', 'Statue', 'tower'],
    ['hideout-generator', 'Generator', 'hideout'],
    ['hideout-vent', 'Vent', 'hideout'],
    ['hideout-phone', 'Telephone', 'hideout'],
    ['hideout-desk', 'Desk with a terminal', 'hideout'],
    ['hideout-desk-plain', 'Desk', 'hideout'],
    ['hideout-stool', 'Stool', 'hideout'],
    ['hideout-stool-east', 'Stool, turned', 'hideout'],
    ['hideout-plant', 'Plant', 'hideout'],
    ['hideout-plan-table', 'Table of plans', 'hideout'],
    ['hideout-cabinet', 'Cabinet', 'hideout'],
    ['hideout-sofa', 'Sofa', 'hideout'],
    ['hideout-console', 'Console', 'hideout'],
    ['hideout-crate', 'Crate', 'hideout'],
    ['hideout-stairs-out', 'Stairs out', 'hideout'],
    ['power-generator', 'Generator', 'power-plant'],
    ['power-generator-east', 'Generator, lit from the east', 'power-plant'],
    ['power-girder-west', 'Girders, west', 'power-plant'],
    ['power-girder-east', 'Girders, east', 'power-plant'],
    ['power-barrel', 'Barrel', 'power-plant'],
    ['power-rubble', 'Rubble', 'power-plant'],
    ['power-rubble-low', 'Rubble, low', 'power-plant'],
    ['power-console', 'Console', 'power-plant'],
    ['power-console-dials', 'Console with dials', 'power-plant'],
    ['power-computer', 'Computer', 'power-plant'],
    ['power-grating', 'Grating', 'power-plant'],
    ['pool-porthole', 'Porthole', 'cerulean-gym'],
    ['pool-badge', 'Badge', 'cerulean-gym'],
    ['pool-dais', 'Leader’s dais', 'cerulean-gym'],
    ['pool-statue', 'Statue', 'cerulean-gym'],
    ['pool-statue-east', 'Statue, east', 'cerulean-gym'],
    ['pool-ladder', 'Pool ladder', 'cerulean-gym'],
    ['pool-ladder-south', 'Pool ladder, south', 'cerulean-gym'],
    ['maze-pillar', 'Pillar', 'fuchsia-gym'],
    ['maze-window', 'Window', 'fuchsia-gym'],
    ['maze-badge', 'Badge', 'fuchsia-gym'],
    ['maze-dais', 'Leader’s dais', 'fuchsia-gym'],
    ['maze-statue', 'Statue', 'fuchsia-gym'],
    ['ship-porthole', 'Porthole', 'ship'],
    ['ship-drum', 'Drum', 'ship'],
    ['ship-bin', 'Bin', 'ship'],
  ] as const satisfies readonly (readonly [
    MapFileFurnitureKind,
    string,
    MapFileAreaStyle | undefined,
  ])[]
).map(([kind, label, style]) => (style ? { kind, label, style } : { kind, label }));

/**
 * The furniture a place in this style is furnished from: a room's own pieces
 * and the house's, which stand in any room; a cave, a tunnel or a tower has
 * only its own.
 */
export function furnitureFor(style: MapFileAreaStyle): readonly FurnitureChoice[] {
  const ownOnly = ([...CAVE_STYLES, ...TUNNEL_STYLES, ...TOWER_STYLES] as readonly string[]).includes(style);
  return FURNITURE_CHOICES.filter((choice) =>
    choice.style === undefined ? !ownOnly : choice.style === style,
  );
}

/** What each room style is called in the editor. */
export const STYLE_LABELS: Readonly<Record<MapFileAreaStyle, string>> = {
  house: 'House',
  mart: 'Poké Mart',
  cottage: 'Cottage',
  lab: 'Lab',
  center: 'Pokémon Center',
  warehouse: 'Warehouse',
  hideout: 'Rocket Hideout',
  'power-plant': 'Power Plant',
  'cerulean-gym': 'Cerulean Gym',
  'fuchsia-gym': 'Fuchsia Gym',
  ship: 'Ship',
  gatehouse: 'Gatehouse',
  cave: 'Cave',
  ice: 'Ice cave',
  ember: 'Volcano cave',
  underground: 'Underground Path',
  tower: 'Pokémon Tower',
};

export const HABITAT_LABELS: Readonly<Record<MapFileHabitat, string>> = {
  meadow: 'Meadow',
  field: 'Open field',
  wetland: 'Wetland',
  shore: 'Seashore',
  town: 'Town',
  woodland: 'Woodland',
  cave: 'Cave',
  'power-plant': 'Power plant',
  safari: 'Safari Zone',
  summit: 'Mountain summit',
  garden: 'Overgrown garden',
  ice: 'Ice',
  volcano: 'Volcano',
  haunted: 'Haunted',
  hideout: 'Rocket hideout',
  coast: 'Stormy coast',
  'poison-marsh': 'Poison marsh',
};

/** The Pokémon a habitat's tall grass holds, as names, for the settings panel. */
export function habitatSpecies(habitat: MapFileHabitat): readonly string[] {
  return MAP_FILE_HABITATS[habitat].entries.map((entry) => entry.speciesId);
}

/** What each look is called in the editor. */
export const LOOK_LABELS: Readonly<Record<MapFileLook, string>> = {
  boy: 'Boy',
  woman: 'Woman',
  'heavy-man': 'Big man',
  'bald-man': 'Bald man',
  scientist: 'Scientist',
  'old-man': 'Old man',
  'old-woman': 'Old woman',
  'straw-hat': 'Gardener',
  lass: 'Lass',
  youngster: 'Youngster',
  'bug-catcher': 'Bug catcher',
  hiker: 'Hiker',
  cooltrainer: 'Cool trainer',
  beauty: 'Beauty',
  sailor: 'Sailor',
  'black-belt': 'Black belt',
  camper: 'Camper',
  picnicker: 'Picnicker',
  fisherman: 'Fisherman',
  swimmer: 'Swimmer',
  'swimmer-woman': 'Swimmer, woman',
  'tuber-boy': 'Boy with a rubber ring',
  'tuber-girl': 'Girl with a rubber ring',
  'little-boy': 'Little boy',
  'little-girl': 'Little girl',
  rocker: 'Rocker',
  channeler: 'Channeler',
  gentleman: 'Gentleman',
  'rich-boy': 'Rich boy',
  'crush-girl': 'Crush girl',
  'cooltrainer-woman': 'Cool trainer, woman',
  'poke-maniac': 'Poké Maniac',
  'rocket-grunt': 'Rocket grunt',
  'rocket-grunt-woman': 'Rocket grunt, woman',
  policeman: 'Policeman',
  captain: 'Ship captain',
  chef: 'Chef',
  clerk: 'Shop clerk',
  'gym-guide': 'Gym guide',
  worker: 'Worker',
  'worker-woman': 'Worker, woman',
  man: 'Man',
  cameraman: 'Cameraman',
};

export const FACING_LABELS: Readonly<Record<MapFileFacing, string>> = {
  down: 'Down',
  up: 'Up',
  left: 'Left',
  right: 'Right',
};
