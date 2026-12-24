import type { HonourId } from '../look/gymHonours';
import type { GridPosition } from '../movement/gridMovement';
import { getWorkshopUpgrade, recoveryPriceShare, wardTreatmentsPerRaid, WORKSHOP_UPGRADES } from '../hub/workshop';
import { formatRecoveryClock, pokemonNeedingRecovery, recoveryPrices } from '../hub/recovery';
import type { RestoredGame } from '../save/SaveManager';
import type { Rect } from '../ui/labelPlacement';
import { MapSketch } from '../world/mapGrid';
import { buildMapLayers, type MapLayers, type TileLayer } from '../world/tiles';
import type { PropDefinition } from '../world/tileset/catalogue';
import { floorPiece, pieceProp, pieceSheet, pieceTile, roomCatalogue, solidPiece } from './baseSheet';
import { AREA_PIECES, type AreaPieceName } from '../world/generated/areaPieces';
import { AREA_SHEET_SOURCE } from '../world/tileset/areaSheet';
import { INSIDE_PROPS } from '../world/tileset/insideTileset';
import { BOUTIQUE_NAME } from '../look/wearables';
import { GAME_CORNER_SHEET_PIECES } from './gameCornerSheet';
import { DOJO_SHEET_PIECES } from './dojoSheet';
import { LECTERN_COLOURS, LIBRARY_SHEET_PIECES, lecternPiece, type LecternColour } from './librarySheet';
import { GREAT_LIBRARY_NAME, LIBRARY_BOOKS } from '../library/books';
import { SECRETS_BOOK_LOCKED_LINES, secretsBookOpens } from '../library/secretsBookLock';
import {
  chartBoardNote,
  CHART_ROOM_NAME,
  MARLOW,
  NO_TREASURE_HUNT,
  OPEN_BOOKCASE_NOTE,
} from '../treasure/treasureMap';
import {
  DOJO_COUNTER_AT,
  DOJO_COUNTER_TILES,
  DOJO_FIGHTER_SPOTS,
  DOJO_RECEPTIONIST,
  DOJO_RECEPTIONIST_NAME,
  DOJO_ROOM,
  dojoRegularsToday,
} from '../arena/dojoCounter';
import { beltFoe, classBoardLines, dojoClass, fighterLines, regularFoe } from '../arena/classes';
import { classOf } from '../arena/dojoRecord';
import { cupBoardLines, cupOfTheWeek } from '../arena/cups';
import type { CastCharacterDesignId } from '../world/characterDesigns';
import type { DressedLook } from '../look/look';
import type { PackItemId } from '../items/items';
import type { Direction } from '../movement/gridMovement';
import { PROMENADE_SHEET_SOURCE, promenadeProp } from './promenadeSheet';
import { rescueBoard } from './rescueShown';
import { berryCabinetLines, berryCabinetNote, jumpCabinetLines, jumpCabinetNote } from '../minigames/gameCornerTalk';
import { ARCADE_CABINETS, arcadeRegularLine, arcadeRegularsAt, CABINET_HEIGHT, cabinetTiles, HIGH_SCORES_BOARD, type ArcadeCabinet } from '../minigames/arcade';
import { highScoresLines } from '../minigames/highScores';
import { getStarterSpecies, STARTER_SPECIES, type StarterSpeciesId } from '../stash';
import {
  BALL_LEFT_LINE,
  BALL_LEFT_NOTE,
  ballsLeftFor,
  ballTile,
  ballTiles,
  labBallTile,
  labBallTiles,
  OAK_AT_THE_RAIL,
  OAK_OVER_YOU_GO,
  OAK_SEE_JOY,
  OAK_WAITS_FOR_HIS_LAB,
  oakSays,
  typeWords,
} from './starterTable';
import {
  ARENA_FRIEND_BOARD,
  ARENA_HALL_HEIGHT,
  ARENA_HALL_WIDTH,
  ARENA_KEEPER_TILE,
  ARENA_MAT,
  ARENA_STATIONS,
  ARENA_TELESCOPES,
  arenaCollision,
  type ArenaStationId,
} from './arenaHall';
import { ARENA_HALL_SOURCE } from './arenaHallSheet';
import { ARENA_HALL_GROUND, ARENA_HALL_NO_RESCUE, ARENA_HALL_OVER } from './generated/arenaHallTiles';
import { ARENA_KEEPER_DESIGN, ARENA_KEEPER_NAME } from '../hub/firstWords';
import { HOME_SHEET_PIECES } from './homeSheet';
import type { HomePieceName } from './generated/homePieces';
import type { TileSource } from '../world/tileset/catalogue';
import type { BasePieceName } from './generated/basePieces';
import type { BaseKeeper, BaseScreen } from './doors';
import { bayArea } from './chalk';
import { billIsOpen, GOOD_LIFT, goodIcon, goodName, goodsOnShelves, SHELF_RUNS, SHELF_TILES } from './billGoods';
import type { BillGood } from '../hub/billTalk';
import { FOSSIL_MACHINE, fossilAwake } from '../hub/fossils';
import { raidsDeployed, traderCounterFor } from '../save/SaveManager';
import { cabinetOddities, type Oddity } from '../hub/traderCabinet';
import { ERRANDS, errandRecord, errandThing, oakRemindsOf } from '../hub/errands';
import { BAG_ON_THE_COUNTER, BAG_SEAT } from './joysCounter';
import { keeperAtTheShore, missionAskedFor } from './bankMissions';
import { OAK_WANTS_A_PIDGEY } from './pidgeyFindsJoy';
import { isPidgeyRaid } from '../hub/pidgeyMission';
import { TILE_SIZE } from '../worldMap';
import {
  CABINET_UNITS,
  cabinetLayout,
  cratesNote,
  unitNote,
  unitTiles,
  type CabinetLayout,
} from './cabinet';
import { wallMapNote } from './wallMap';
import { boardNote } from './labBoard';
import { cloudBanksLifted, hasLifted } from './harbourCloud';
import { chartTableFacts, chartTableLines, chartTableNote } from '../treasure/chartTable';
import { getItemById } from '../items';
import { badgeCaseLines, badgeCaseNote } from './badgeCase';
import { pennantLines, pennantsNote } from './pennants';
import {
  bedLines,
  calendarDay,
  calendarLines,
  nextRival,
  partnerRug,
  pokedexNote,
  tellyLines,
} from './homeLines';
import { hunterRival } from '../world/hunters';
import { houseSeason, isDawn, windowLight, windowLines, type WindowLight } from './homeClock';
import {
  arrangeHouse,
  blockedBy,
  homeLayoutOf,
  isHomeRoom,
  ownedFurniture,
  pieceTiles,
  solidTiles as furnitureSolids,
  type FloorPlan,
  type HomeRoomId,
  type PlacedPiece,
} from '../home/arrangement';

/**
 * The rooms behind the base's doors.
 *
 * The walkable base (`baseMap.ts`) made the lobby a place; this makes each of
 * its buildings one. Walking onto a doorway takes the player inside, where the
 * keeper stands behind their counter and the room shows what the player has
 * built - which is the captain's rule for the whole base, and the reason the
 * rooms exist at all: **every upgrade puts a thing in a room**, so the base is
 * something you look at rather than a ledger.
 *
 * Each room is drawn in the FireRed/LeafGreen room it is dressed as, cut by
 * `scripts/cut-frlg-base.mjs`: Oak's Lab is Oak's Lab, the Pokémon Center is
 * the Pokémon Center, Bill's cottage is Bill's house - cell separators and all
 * - and Brock's workshop is the Rocket Warehouse, which is the one FireRed
 * room built for making and keeping things. A room only ever draws on its own
 * floor what was cut from that floor, with one exception each way, lifted off
 * the floor it was drawn on by the cut (`key`): Oak's machine, which Brock
 * copies, and the shelves in Bill's cabinet.
 *
 * **The keeper is one key from the door.** A player re-kits many times an
 * hour, so standing on the door mat and pressing the interact key starts the
 * keeper talking exactly as speaking to them across the room does - nothing has
 * to be crossed to hear the price of a heal or the next thing Brock would build. The mat is also the way out:
 * pushing down off it leaves, which is how every FireRed room is left, and the
 * room's hint line says both while the player is standing on it.
 *
 * Nothing here is stored. What stands in a room is derived from the save the
 * way the yard's fixtures are (`fixtures.ts`), so a room and the ladder it
 * shows can never disagree.
 */

export type RoomId =
  | 'oaks-lab'
  | 'pokemon-centre'
  | 'brocks-workshop'
  | 'bills-cottage'
  | 'bolthole'
  | 'bolthole-upstairs'
  | 'boutique'
  | 'game-corner'
  | 'prize-window'
  | 'battle-arena'
  | 'great-library'
  | 'chart-room'
  | 'raid-arena';

export type RoomPropName =
  | BoutiquePropName
  | LibraryPropName
  | GameCornerPropName
  | DojoPropName
  | 'labComputers'
  | 'labMachine'
  | 'labTable'
  | 'labShelvesWest'
  | 'labShelvesEast'
  | 'labPlant'
  | 'labPlantEast'
  | 'labMat'
  | 'pcBack'
  | 'pcSideWest'
  | 'pcSideEast'
  | 'pcEmblem'
  | 'pcLounge'
  | 'pcMat'
  | 'pcHealingMachine'
  | 'wardBed'
  | 'billPillar'
  | 'billSeparators'
  | 'billPc'
  | 'billDesk'
  | 'billPlant'
  | 'billShelves'
  | 'billBox'
  | 'billMat'
  | 'whSideWest'
  | 'whSideEast'
  | 'whShade'
  | 'whShadow'
  | 'whGenerator'
  | 'whPhone'
  | 'whVent'
  | 'whCrate'
  | 'whTerminals'
  | 'whMonitorDesk'
  | 'whTable'
  | 'whBox'
  | 'whBoxStack'
  | 'whStool'
  | 'whMat'
  | 'healingMachineModel'
  | HomePropName;

/** What THE BOLTHOLE is furnished with: FireRed's own player's house (`homeSheet.ts`). */
export type HomePropName =
  | 'homeKitchen'
  | 'homeCupboard'
  | 'homeTv'
  | 'homeWindow'
  | 'homeStairsUp'
  | 'homeStairMatUp'
  | 'homeMat'
  | 'homeShade'
  | 'homePcDesk'
  | 'homeDrawers'
  | 'homeBookcase'
  | 'homeStairsDown'
  | 'homeStairMatDown'
  | 'homePoster'
  | 'homeBed'
  | 'homeTvTop'
  | 'homeRugTv'
  | 'homeRugTvRed'
  | 'homeRugTvBlue'
  | 'homeWindowEvening'
  | 'homeWindowNight'
  | 'homePumpkin'
  | 'homeFestiveTree';

/** Brock's workshop, walls included. */
const WORKSHOP_SIZE = { width: 15, height: 12 } as const;

/**
 * One of the workshop's two side walls, top to bottom: the corner, the run
 * beside the back wall, and the run beside the floor as far as the room goes.
 * The warehouse is walled on both sides, which is half of what makes it read
 * as a room rather than a floor that stops.
 */
function sideWall(name: 'warehouse.sideWest' | 'warehouse.sideEast'): PropDefinition {
  const { height } = WORKSHOP_SIZE;
  return {
    label: 'wall',
    width: 1,
    height,
    cells: Array.from({ length: height }, (_cell, y) => ({
      tile: pieceTile(name, 0, Math.min(y, 2)),
      solid: true,
    })),
  };
}

/**
 * THE BOLTHOLE as it is built, every piece FireRed's own and stood where
 * FireRed stands it in the player's house (`scripts/cut-frlg-home.mjs` names
 * the metatiles). The collision is FireRed's too, read off the same map: the
 * front row of a piece that stands against the wall - the counter's foot, the
 * cupboard's, the television stand's - is floor you may stand on, which is how
 * a FireRed room is walked. Two are judged instead of copied, because FireRed
 * draws a top layer over the player there and this game has none: the bed is
 * solid from its headboard down (or the player stands in its pillow), and the
 * television's top is solid so nobody stands in it. What the player can move -
 * the pot plants, the table - is not here but in `home/furniture.ts`.
 */
function HOME_PROPS(): Record<HomePropName, PropDefinition> {
  const home = HOME_SHEET_PIECES;
  const rugTv = (name: HomePieceName) => home.prop(name, 'rug', ['..#..', '..#..', '.....', '.....']);
  return {
    homeKitchen: home.prop('home.kitchen', 'kitchen', ['##', '..']),
    homeCupboard: home.prop('home.cupboard', 'cupboard', ['##', '##', '..']),
    homeTv: home.prop('home.tv', 'television', ['#', '#', '.']),
    homeWindow: home.solid('home.window', 'window'),
    homeStairsUp: home.prop('home.stairsUp', 'stairs', ['##', '##', '..']),
    homeStairMatUp: home.floor('home.stairMatUp', 'stair mat'),
    homeMat: home.floor('home.mat', 'door mat'),
    homeShade: home.floor('home.floorShade', 'floor'),
    homePcDesk: home.prop('home.pcDesk', 'PC', ['##', '##', '..']),
    homeDrawers: home.prop('home.drawers', 'drawers', ['#', '.']),
    homeBookcase: home.prop('home.bookcase', 'bookcase', ['##', '##', '..']),
    homeStairsDown: home.solid('home.stairsDown', 'stairs'),
    homeStairMatDown: home.floor('home.stairMatDown', 'stair mat'),
    homePoster: home.solid('home.poster', 'calendar'),
    homeBed: home.prop('home.bed', 'bed', ['.#.', '.#.', '.#.']),
    homeTvTop: home.solid('home.tvTop', 'television'),
    homeRugTv: rugTv('home.rugTv'),
    homeRugTvRed: rugTv('home.rugTvRed'),
    homeRugTvBlue: rugTv('home.rugTvBlue'),
    homeWindowEvening: home.solid('home.windowEvening', 'window'),
    homeWindowNight: home.solid('home.windowNight', 'window'),
    homePumpkin: home.solid('home.pumpkin', 'pumpkin'),
    homeFestiveTree: home.solid('home.festiveTree', 'tree'),
  };
}

/**
 * THE HARBOUR BOUTIQUE is FireRed's own Poké Mart room, dressed as a clothes
 * shop: the wall shelves and racks are where the clothes hang, the glass case
 * holds the dear things, and the clerk keeps the counter on the left. Its
 * pieces are the Mart's, cut from pret's disassembly onto the areas sheet
 * (`scripts/cut-frlg-areas.mjs`), the same art a player's Poké Mart is.
 */
type BoutiquePropName =
  | 'martCounter'
  | 'martCase'
  | 'martRack'
  | 'martRacks'
  | 'martWallShelves'
  | 'martPlant'
  | 'martPoster'
  | 'martWallWest'
  | 'martWallEast'
  | 'martCornerWest'
  | 'martCornerEast'
  | 'martMat';

const BOUTIQUE_PROPS: Readonly<Record<BoutiquePropName, PropDefinition>> = {
  martCounter: INSIDE_PROPS.martCounter,
  martCase: INSIDE_PROPS.martCase,
  martRack: INSIDE_PROPS.martRack,
  martRacks: INSIDE_PROPS.martRacks,
  martWallShelves: INSIDE_PROPS.martWallShelves,
  martPlant: INSIDE_PROPS.martPlant,
  martPoster: INSIDE_PROPS.martPoster,
  martWallWest: INSIDE_PROPS.martWallWest,
  martWallEast: INSIDE_PROPS.martWallEast,
  martCornerWest: INSIDE_PROPS.martCornerWest,
  martCornerEast: INSIDE_PROPS.martCornerEast,
  martMat: INSIDE_PROPS.martMat,
};

/**
 * THE GAME CORNER's two rooms, in Celadon's own (`gameCornerSheet.ts`): the
 * coin counter in its green L, the prize room's counter and glass cases, and
 * the POKéMON JUMP and BERRY PICKING cabinets drawn for it
 * (`promenadeSheet.ts`) that stand in rows where its slot machines were. Behind a counter is solid but the one
 * tile its clerk stands on, as Joy's is.
 */
type GameCornerPropName =
  | 'cornerCounter'
  | 'cornerPlant'
  | 'cornerMat'
  | 'prizeCounter'
  | 'prizeCase'
  | 'prizeMat'
  | 'jumpCabinet'
  | 'berryCabinet';

const GAME_CORNER_PROPS: Readonly<Record<GameCornerPropName, PropDefinition>> = {
  cornerCounter: GAME_CORNER_SHEET_PIECES.prop('corner.counter', 'counter', ['#########', '#########', '####.####', '#########']),
  cornerPlant: GAME_CORNER_SHEET_PIECES.solid('corner.plant', 'plant'),
  cornerMat: GAME_CORNER_SHEET_PIECES.floor('corner.mat', 'door mat'),
  prizeCounter: GAME_CORNER_SHEET_PIECES.prop('prize.counter', 'counter', ['#########', '#########', '####.####', '#########']),
  prizeCase: GAME_CORNER_SHEET_PIECES.solid('prize.case', 'prize case'),
  prizeMat: GAME_CORNER_SHEET_PIECES.floor('prize.mat', 'door mat'),
  jumpCabinet: promenadeProp('jumpCabinet', 'POKéMON JUMP cabinet'),
  berryCabinet: promenadeProp('berryCabinet', 'BERRY PICKING cabinet'),
};

/**
 * THE BATTLE ARENA is Saffron's Fighting Dojo as FireRed draws it
 * (`dojoSheet.ts`): the hall is one piece, because nothing in it moves, with
 * FireRed's own collision - the back wall, the two pillars either side of the
 * master's floor, closed behind the counter but for the receptionist's own
 * tile - and the statues by the door made solid to their heads, since
 * FireRed draws their tops over a player standing behind them and a room here
 * has no layer over the player. The reception counter across the master's floor
 * is the Poké Mart's, which stands on any floor.
 */
type DojoPropName = 'dojoRoom' | 'dojoMat' | 'dojoCounter';

const DOJO_PROPS: Readonly<Record<DojoPropName, PropDefinition>> = {
  dojoRoom: DOJO_SHEET_PIECES.prop('dojo.room', 'dojo', [
    '###########',
    '###########',
    '...#####...',
    '...##.##...',
    '...#...#...',
    '...#...#...',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '..#.....#..',
    '..#.....#..',
    '...........',
  ]),
  dojoMat: DOJO_SHEET_PIECES.floor('dojo.mat', 'door mat'),
  // Solid both rows: behind it is the master's floor, which only the receptionist stands on.
  dojoCounter: { ...INSIDE_PROPS.martCounter, cells: INSIDE_PROPS.martCounter.cells.map((cell) => ({ ...cell, solid: true })) },
};

/**
 * THE GREAT LIBRARY's furniture, all drawn for it (`librarySheet.ts`): the
 * bookcases along the back wall, the stacks and the librarian's desk, a globe
 * and a fern, the red runner up the middle and a lectern in each book's colour.
 */
type LibraryPropName =
  | 'libCase'
  | 'libStack'
  | 'libWindowDay'
  | 'libWindowDusk'
  | 'libWindowNight'
  | 'libGlobe'
  | 'libFern'
  | 'libDesk'
  | 'libRunner'
  | 'libMat'
  | 'libGolden'
  | 'libGoldenLocked'
  | 'libSecretOpen'
  | 'libChest'
  | `libLectern${Capitalize<LecternColour>}`;

function lecternPropName(colour: LecternColour): LibraryPropName {
  return `libLectern${colour[0].toUpperCase()}${colour.slice(1)}` as LibraryPropName;
}

const LIBRARY_PROPS = {
  libCase: LIBRARY_SHEET_PIECES.solid('wallCase', 'bookcase'),
  libStack: LIBRARY_SHEET_PIECES.solid('stack', 'bookstack'),
  libWindowDay: LIBRARY_SHEET_PIECES.solid('backWindowDay', 'window'),
  libWindowDusk: LIBRARY_SHEET_PIECES.solid('backWindowDusk', 'window'),
  libWindowNight: LIBRARY_SHEET_PIECES.solid('backWindowNight', 'window'),
  libGlobe: LIBRARY_SHEET_PIECES.solid('globe', 'globe'),
  libFern: LIBRARY_SHEET_PIECES.solid('fern', 'fern'),
  libDesk: LIBRARY_SHEET_PIECES.solid('desk', 'desk'),
  libRunner: LIBRARY_SHEET_PIECES.floor('runner', 'runner'),
  libMat: LIBRARY_SHEET_PIECES.floor('mat', 'door mat'),
  libGolden: LIBRARY_SHEET_PIECES.solid('goldenPlinth', 'golden plinth'),
  libGoldenLocked: LIBRARY_SHEET_PIECES.solid('goldenPlinthLocked', 'golden plinth'),
  // The end bookcase swung open: the arch at its foot is walked into, and is
  // the stair to THE CHART ROOM (`LIBRARY_CHART_STAIR`).
  libSecretOpen: LIBRARY_SHEET_PIECES.prop('secretCaseOpen', 'open bookcase', ['##', '.#']),
  libChest: LIBRARY_SHEET_PIECES.solid('seaChestOpen', 'sea chest'),
  ...Object.fromEntries(
    LECTERN_COLOURS.map((colour) => [lecternPropName(colour), LIBRARY_SHEET_PIECES.solid(lecternPiece(colour), 'lectern')]),
  ),
} as Readonly<Record<LibraryPropName, PropDefinition>>;

const ROOM_PROPS: Readonly<Record<RoomPropName, PropDefinition>> = {
  ...LIBRARY_PROPS,
  ...BOUTIQUE_PROPS,
  ...GAME_CORNER_PROPS,
  ...DOJO_PROPS,
  labComputers: solidPiece('lab.computers', 'computers'),
  labMachine: pieceProp('lab.machine', 'machine', ['###', '###', '.##']),
  labTable: solidPiece('lab.table', 'table'),
  labShelvesWest: solidPiece('lab.shelvesWest', 'bookshelves'),
  labShelvesEast: solidPiece('lab.shelvesEast', 'bookshelves'),
  labPlant: solidPiece('lab.plant', 'plant'),
  labPlantEast: solidPiece('lab.plantEast', 'plant'),
  labMat: floorPiece('lab.mat', 'door mat'),
  // The whole back of the Center in one piece - the wall, Joy's counter, her
  // machine and everything on the wall - because none of it moves. What is
  // behind the counter is solid except the one tile Joy stands on.
  pcBack: pieceProp('pc.back', 'counter', [
    '###############',
    '###############',
    '#######.#######',
    '#...#######...#',
    '#.............#',
  ]),
  pcSideWest: solidPiece('pc.sideWest', 'wall'),
  pcSideEast: solidPiece('pc.sideEast', 'wall'),
  pcEmblem: floorPiece('pc.emblem', 'floor'),
  pcLounge: solidPiece('pc.lounge', 'seats'),
  pcMat: floorPiece('pc.mat', 'door mat'),
  pcHealingMachine: solidPiece('pc.healingMachine', 'healing machine'),
  wardBed: solidPiece('house.bed', 'bed'),
  billPillar: solidPiece('bill.pillar', 'pillar'),
  billSeparators: solidPiece('bill.separators', 'cell separators'),
  billPc: solidPiece('bill.pc', 'PC'),
  billDesk: solidPiece('bill.desk', 'desk'),
  billPlant: solidPiece('bill.plant', 'plant'),
  billShelves: solidPiece('lab.shelvesEmpty', 'shelves'),
  billBox: solidPiece('bill.box', 'crate'),
  billMat: floorPiece('bill.mat', 'door mat'),
  whSideWest: sideWall('warehouse.sideWest'),
  whSideEast: sideWall('warehouse.sideEast'),
  whShade: floorPiece('warehouse.floorShade', 'floor'),
  whShadow: floorPiece('warehouse.floorShadow', 'floor'),
  // Its last row is the half shade it throws on the plate in front of it.
  whGenerator: pieceProp('warehouse.generator', 'generator', ['###', '###', '###', '...']),
  whPhone: solidPiece('warehouse.phone', 'telephone'),
  whVent: solidPiece('warehouse.vent', 'vent'),
  whCrate: solidPiece('warehouse.crate', 'crate'),
  whTerminals: solidPiece('warehouse.terminals', 'radio set'),
  whMonitorDesk: solidPiece('warehouse.monitorDesk', 'monitors'),
  // The legs and the shadow under the bench are drawn in its third row.
  whTable: solidPiece('warehouse.table', 'workbench'),
  whBox: solidPiece('warehouse.box', 'box'),
  whBoxStack: pieceProp('warehouse.boxStack', 'boxes', ['#', '#', '.']),
  whStool: solidPiece('warehouse.stool', 'stool'),
  whMat: floorPiece('warehouse.mat', 'door mat'),
  healingMachineModel: solidPiece('lab.machineLifted', 'healing machine'),
  ...HOME_PROPS(),
};

const LAB = roomCatalogue(
  {
    floor: 'lab.floor',
    floorShade: 'lab.floorShade',
    wallUpper: 'lab.wallUpper',
    wallLower: 'lab.wallLower',
  },
  ROOM_PROPS,
);
const CENTER = roomCatalogue(
  { floor: 'pc.floor', floorShade: 'pc.floor', wallUpper: 'pc.floor', wallLower: 'pc.floor' },
  ROOM_PROPS,
);
const COTTAGE = roomCatalogue(
  {
    floor: 'bill.floor',
    floorShade: 'bill.floorShade',
    wallUpper: 'bill.wallUpper',
    wallLower: 'bill.wallLower',
  },
  ROOM_PROPS,
);
const WAREHOUSE = roomCatalogue(
  {
    floor: 'warehouse.floor',
    floorShade: 'warehouse.floorShade',
    wallUpper: 'warehouse.wallUpper',
    wallLower: 'warehouse.wallLower',
  },
  ROOM_PROPS,
);
const BOUTIQUE = roomCatalogue(
  { floor: 'mart.floor', floorShade: 'mart.floorShade', wallUpper: 'mart.wallUpper', wallLower: 'mart.wallLower' },
  ROOM_PROPS,
  pieceSheet<AreaPieceName>(AREA_SHEET_SOURCE, AREA_PIECES),
);
const GAME_CORNER_CATALOGUE = roomCatalogue(
  {
    floor: 'corner.floor',
    floorShade: 'corner.floorShade',
    wallUpper: 'corner.wallUpper',
    wallLower: 'corner.wallLower',
  },
  ROOM_PROPS,
  GAME_CORNER_SHEET_PIECES,
);
const GAME_CORNER = { ...GAME_CORNER_CATALOGUE, sources: [...GAME_CORNER_CATALOGUE.sources, PROMENADE_SHEET_SOURCE.source] };
const DOJO_CATALOGUE = roomCatalogue(
  { floor: 'dojo.floor', floorShade: 'dojo.floor', wallUpper: 'dojo.floor', wallLower: 'dojo.floor' },
  ROOM_PROPS,
  DOJO_SHEET_PIECES,
);
const DOJO = { ...DOJO_CATALOGUE, sources: [...DOJO_CATALOGUE.sources, AREA_SHEET_SOURCE.source] };
const LIBRARY = roomCatalogue(
  { floor: 'floor', floorShade: 'floorShade', wallUpper: 'wallUpper', wallLower: 'wallLower' },
  ROOM_PROPS,
  LIBRARY_SHEET_PIECES,
);
const HOUSE = roomCatalogue(
  {
    floor: 'home.floor',
    floorShade: 'home.floorShade',
    wallUpper: 'home.wallUpper',
    wallLower: 'home.wallLower',
  },
  ROOM_PROPS,
  HOME_SHEET_PIECES,
);

export interface RoomProp {
  readonly name: RoomPropName;
  readonly x: number;
  readonly y: number;
}

/**
 * Something in a room that answers when it is walked up to: a thing the player
 * built, or the Center's line of Poké Balls. It is captioned while the player
 * stands beside it and says its line when faced, the way a yard fixture does.
 */
export interface RoomThing {
  /** What the caption over it says. */
  readonly name: string;
  /** The line under the name: what it is, not what it cost. */
  readonly note: string;
  /** The tiles the caption is seated against and speaks from. */
  readonly tiles: readonly GridPosition[];
  /** Tiles beside it that answer for it when faced, though nothing of it is drawn there. */
  readonly alsoFaced?: readonly GridPosition[];
  /** The rung of Brock's ladder it shows, if it shows one. */
  readonly upgradeId?: string;
  /**
   * The rung this bay is chalked out for, while it is still chalk: faced and
   * asked, Brock quotes it (`hub/workshopTalk.ts`).
   */
  readonly chalked?: string;
  /** What this is on Bill's shelves: faced and asked, he names the deal (`hub/billTalk.ts`). */
  readonly good?: BillGood;
  /** Which of the three Poké Balls on the rail this is, while a new game chooses (`starterTable.ts`). */
  readonly starter?: StarterSpeciesId;
  /**
   * Which unit of Bill's cabinet it is, if it is one: facing it and asking is
   * how the shelves are looked along, one thing at a time (`cabinet.ts`).
   */
  readonly cabinetUnit?: number;
  /** Whether it is the crates the cabinet overflows into. */
  readonly crated?: boolean;
  /**
   * A screen it opens when faced and spoken to, in place of saying its line:
   * the wall map is read on a screen, drawn as big as the window allows, the
   * console upstairs is sat down at (`scenes/ConsoleScene.ts`), the
   * Center's PC opens the boxes, and Brock's tally and Bill's PC open the whole
   * ladder and the whole list, for reading them side by side and counting.
   * THE RAID ARENA's `friend` board asks about raiding with a friend instead.
   */
  readonly opens?:
    | 'wall-map'
    | 'games'
    | 'wardrobe'
    | 'ladder'
    | 'list'
    | 'telescope'
    | 'pokemon-jump'
    | 'berry-picking'
    | 'book'
    | 'pokedex'
    | 'chest'
    | 'friend'
    | ArenaStationId;
  /** The book lying open on it, in THE GREAT LIBRARY: faced and asked, it is read full screen (`library/books.ts`). */
  readonly book?: string;
  /**
   * It is read in the dialogue box, a notice a line, with what its notices are
   * worked out when it is read: Oak's cork board (`base/labBoard.ts`). Oak
   * waiting at THE RAID ARENA's rail reads it out after his `lines`.
   */
  readonly reads?: 'board';
  /**
   * What it says when faced and spoken to, in place of its name and note: a
   * thing in the player's own house has more to say than what it is.
   */
  readonly lines?: readonly string[];
  /**
   * Something it does when faced and spoken to, beyond saying its lines: the
   * bed is slept in (the screen goes dark first), and December's tree has its
   * lights on (`feel/treeLights.ts`).
   */
  readonly does?: 'sleep' | 'fossil' | 'chart-keeper' | 'chart-wall' | 'tree';
  /**
   * Answers when spoken to but carries no caption: a piece of the player's own
   * furniture (`home/furniture.ts`). A room full of dolls each naming itself
   * as it was walked past would be a room of captions.
   */
  readonly quiet?: boolean;
}

/**
 * A picture of the save painted onto a stretch of wall that the room keeps
 * bare for it, as the wall map is in Oak's Lab: the badge case in the front
 * room of the player's house, and the pennants upstairs.
 */
export type RoomPoster =
  | {
      readonly kind:
        | 'badge-case'
        | 'pennants'
        | 'cork-board'
        | 'ladder-tally'
        | 'goods-shelf'
        | 'class-board'
        | 'cup-board'
        | 'high-scores'
        | 'chart-wall'
        | 'chart-table';
      readonly area: Rect;
    }
  | {
      /** The lamps on a GAME CORNER cabinet, lit for the tiers its game has paid today (`minigames/arcade.ts`). */
      readonly kind: 'cabinet-lamps';
      readonly area: Rect;
      readonly game: ArcadeCabinet['game'];
    }
  | {
      /** A bay Brock has chalked out (`chalk.ts`), and the rung it is for. */
      readonly kind: 'chalk-bay';
      readonly area: Rect;
      readonly upgradeId: string;
    };

/**
 * A little sprite set on the room rather than into it - the Poké Balls on
 * Joy's counter. A tile laid over a counter tile would replace the counter,
 * so these are drawn above the room's tiles by the scene instead.
 */
export interface RoomSprite {
  readonly piece: BasePieceName;
  readonly x: number;
  readonly y: number;
}

export interface BaseRoom {
  readonly id: RoomId;
  /** The keeper's screen, or null in the player's own house, which is nobody's counter. */
  readonly screen: BaseScreen | null;
  /** The name over the door, and so the name of the room. */
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /**
   * The door mat's middle tile: where the player is put down coming in, facing
   * into the room, and the one tile a push south from leaves by. Null upstairs,
   * where the way out is the stairs.
   */
  readonly mat: GridPosition | null;
  /** Who stands behind the counter, or null in a room that is the player's own. */
  readonly keeper: BaseKeeper | null;
  /**
   * Counter tiles the keeper serves across. Facing one is speaking to them,
   * exactly as it is in the games this is dressed as.
   */
  readonly counter: readonly GridPosition[];
  /** The ways to the other floors of the same building. */
  readonly stairs: readonly RoomStair[];
}

/**
 * The orange mat at the foot of a FireRed staircase: stepping onto it is
 * climbing the stairs, and the player arrives on the matching mat on the floor
 * it leads to, facing away from the stairs - the way the games this is dressed
 * as do it. Arriving on one does not climb it straight back: a stair, like a
 * door, is taken by a step onto it.
 */
export interface RoomStair {
  readonly tile: GridPosition;
  readonly to: RoomId;
  /**
   * An arch rather than a staircase: stood on it, a push this way - into the
   * wall it is cut in - goes through, as a push south off a door mat leaves a
   * room, and the hint line says so with `says` (`[UP] OUT`). Without it a
   * player who came in through THE CHART ROOM's arch was told nothing about
   * the way back (playtest 51, finding 10).
   */
  readonly push?: { readonly key: 'up' | 'down' | 'left' | 'right'; readonly says: string };
  /**
   * The staircase drawn beside the mat, solid: walked into, it is climbed as
   * the mat is, and a finger on it walks to the mat - as FireRed's houses go
   * up the stairs they draw. Up at their foot "did nothing, no word why", and
   * a tap on their top did nothing either, for two of five first-hour players
   * in THE BOLTHOLE (the usability re-test, 15 Dec 2026).
   */
  readonly flight?: readonly GridPosition[];
}

/**
 * An item's own 16px icon set on a room's furniture, in room pixels: a
 * finished errand's thing, standing where its giver keeps it
 * (`ERRAND_DISPLAY`). Drawn by the scene above the tiles, as a `RoomSprite` is.
 */
export interface RoomIcon {
  readonly itemId: string;
  /** Which icon, where it is not the item's own: a berth on Bill's shelves is no item. */
  readonly icon?: string;
  readonly x: number;
  readonly y: number;
  /** The row of the furniture it stands on, when it stands up over the row behind it. */
  readonly standsOnRow?: number;
}

/**
 * Where each errand's thing stands once it is handed over (`../hub/errands.ts`):
 * the parcel on Oak's table, Joy's bag on her counter, Brock's
 * crate on his bench and Bill's amber on his desk. A favour done is a thing in
 * the room rather than a line in a list, for the reason Brock's rungs are.
 * `x`/`y` are room pixels, `tiles` the furniture its caption speaks from.
 */
export const ERRAND_DISPLAY: Readonly<
  Record<string, { readonly room: RoomId; readonly x: number; readonly y: number; readonly tiles: readonly GridPosition[]; readonly note: string }>
> = {
  'oaks-parcel': {
    room: 'oaks-lab',
    x: 9 * 16,
    y: 4 * 16 + 4,
    tiles: [{ x: 8, y: 4 }, { x: 9, y: 4 }, { x: 10, y: 4 }],
    note: 'Opened. The custom Poké Ball came in it',
  },
  // Set down on her counter at her right hand as she takes it (`joysCounter.ts`).
  'medicine-bag': {
    room: 'pokemon-centre',
    x: BAG_ON_THE_COUNTER.x,
    y: BAG_ON_THE_COUNTER.y,
    tiles: [{ x: BAG_SEAT, y: 3 }],
    note: 'Back where Joy can reach it',
  },
  'brocks-crate': {
    room: 'brocks-workshop',
    x: 7 * 16 + 8,
    y: 6 * 16 + 6,
    tiles: [{ x: 7, y: 6 }, { x: 8, y: 6 }],
    note: 'His tools, home from the quarry',
  },
  'old-amber': {
    room: 'bills-cottage',
    x: 7 * 16 + 4,
    y: 4 * 16 + 2,
    tiles: [{ x: 6, y: 4 }, { x: 7, y: 4 }],
    note: 'Something very old is inside it',
  },
  // The harbour's missions kept by a counter (`bankMissions.ts`): the coin case
  // at the end of THE GAME CORNER's counter, past where the attendant serves,
  // and the belt back on its hook on the red pillar beside the Battle Arena's.
  'coin-case': {
    room: 'game-corner',
    x: 8 * 16 + 8,
    y: 3 * 16 - 4,
    tiles: [{ x: 8, y: 3 }, { x: 9, y: 3 }],
    note: 'Back behind the counter, ever so full',
  },
  'champion-belt': {
    room: 'battle-arena',
    x: 7 * 16,
    y: 5 * 16 - 2,
    tiles: [{ x: 7, y: 5 }],
    note: 'Back on its hook, where it belongs',
  },
  // THE BOUTIQUE's pattern book, open at the counter's end where the
  // shopkeeper can reach it.
  'pattern-book': {
    room: 'boutique',
    x: 2 * 16,
    y: 4 * 16 - 4,
    tiles: [{ x: 2, y: 4 }],
    note: 'Open at a new pattern',
  },
};

/** The finished errands' things on show in this room, and what each says when faced. */
function errandsOnShow(room: BaseRoom, game: RestoredGame): { icons: RoomIcon[]; things: RoomThing[] } {
  const icons: RoomIcon[] = [];
  const things: RoomThing[] = [];
  for (const errand of ERRANDS) {
    const display = ERRAND_DISPLAY[errand.id];
    if (display?.room !== room.id || errandRecord(game.raidProgress.errands, errand.id)?.status !== 'completed') {
      continue;
    }
    icons.push({ itemId: errand.itemId, x: display.x, y: display.y });
    things.push({ name: errandThing(errand).toUpperCase(), note: display.note, tiles: display.tiles });
  }
  return { icons, things };
}

/** What Bill's cabinet holds this visit, and where each thing in it stands. */
export interface BuiltCabinet {
  readonly oddities: readonly Oddity[];
  readonly layout: CabinetLayout;
}

export interface BuiltRoom {
  readonly room: BaseRoom;
  /** The sheets the room is drawn from. */
  readonly sources: readonly TileSource[];
  readonly layers: MapLayers;
  readonly collision: readonly boolean[][];
  readonly things: readonly RoomThing[];
  readonly sprites: readonly RoomSprite[];
  /** Finished errands' things, on show (`ERRAND_DISPLAY`). */
  readonly icons: readonly RoomIcon[];
  /** Only in Bill's cottage. */
  readonly cabinet?: BuiltCabinet;
  /** Where the wall map hangs, in the one room it hangs in. */
  readonly wallMap: Rect | null;
  /** The other pictures of the save painted on this room's walls. */
  readonly posters: readonly RoomPoster[];
  /** In the player's own house: the floor furniture goes on, and what stands on it. */
  readonly home?: BuiltHome;
  /** In THE RAID ARENA's hall: there is a pit under this room's floor (`arenaView.ts`). */
  readonly pit?: boolean;
  /** Whoever else stands in the room in their own clothes: THE BATTLE ARENA's fighters. */
  readonly people?: readonly RoomPerson[];
}

/**
 * Somebody standing in a room who is not its keeper: a player-like figure in
 * their own look (`look/lookTexture.ts`), or one of the game's own people in
 * the design their kind is drawn in (`world/characterDesigns.ts`).
 */
export type RoomPerson = {
  readonly id: string;
  readonly tile: GridPosition;
  readonly facing: Direction;
} & ({ readonly look: DressedLook; readonly pack?: PackItemId; readonly honours?: readonly HonourId[] } | { readonly design: CastCharacterDesignId });

/**
 * THE BOLTHOLE's furniture as it stands this visit (`home/arrangement.ts`):
 * what the room offers, what is standing in it, and what is standing in the
 * whole house, which is what the layout is written back from.
 */
export interface BuiltHome {
  readonly plan: FloorPlan;
  readonly placed: readonly PlacedPiece[];
  readonly house: readonly PlacedPiece[];
}

// --- THE GREAT LIBRARY ----------------------------------------------------------

/** THE GREAT LIBRARY's room, walls included, and its door mat at the foot of the runner. */
export const LIBRARY_ROOM = { width: 15, height: 12, mat: { x: 7, y: 11 } } as const;

/**
 * Where the wooden lecterns stand, a book on each in `LIBRARY_BOOKS` order:
 * two rows either side of the runner, nearest it first. Each is two tiles tall
 * with floor above and below it, so a book is read from in front or behind.
 * `books.test.ts` fails a book with nowhere to lie.
 */
export const LIBRARY_LECTERNS: readonly GridPosition[] = [
  ...[5, 9, 3, 11, 1, 13].map((x) => ({ x, y: 6 })),
  ...[5, 9, 3, 11].map((x) => ({ x, y: 9 })),
];

/**
 * The golden plinth: on the runner itself, before the librarian's desk, where
 * everybody walking in sees it - the one book in the room that is a prize.
 */
export const GOLDEN_PLINTH: GridPosition = { x: 7, y: 6 };

/** Where the librarian stands, behind her desk under the back window. */
export const LIBRARIAN_TILE: GridPosition = { x: 7, y: 2 };
const LIBRARY_DESK: GridPosition = { x: 6, y: 3 };
/** Either side of the librarian, behind her desk: hers, not a way round it (the harbour re-critic). */
const BEHIND_THE_DESK: readonly GridPosition[] = [
  { x: LIBRARY_DESK.x, y: LIBRARY_DESK.y - 1 },
  { x: LIBRARY_DESK.x + 2, y: LIBRARY_DESK.y - 1 },
];
/** The bookcases along the back wall, two tiles wide, by their left-hand column; the end one (`END_BOOKCASE`) is MARLOW's. */
const LIBRARY_BACK_CASES: readonly number[] = [0, 2, 5, 8, 11];
/** The globe and the fern either side of the desk, each a tile wide and two tall, by their top tile. */
const LIBRARY_GLOBE: GridPosition = { x: 4, y: 3 };
const LIBRARY_FERN: GridPosition = { x: 10, y: 3 };

/**
 * What the librarian says when spoken to across her desk: a welcome, and the
 * golden book - what it is, and what earns it (`library/secretsBookLock.ts`), so the plinth never sends a player to
 * somebody with nothing to say about it.
 */
export function librarianLines(secretsOpen: boolean): readonly string[] {
  const golden = LIBRARY_BOOKS.find((book) => book.plinth === 'golden');
  return [
    // A player past MISTY is no newcomer: welcomed back (the re-critic).
    secretsOpen ? `Welcome back to the ${GREAT_LIBRARY_NAME}.` : `Welcome to the ${GREAT_LIBRARY_NAME}!`,
    ...(golden
      ? [
          secretsOpen
            ? `You've beaten MISTY! ${golden.title} is unchained. Every nook you find goes in it.`
            : `The golden one is ${golden.title}. I unchain it for whoever beats MISTY.`,
        ]
      : []),
  ];
}

/**
 * THE GREAT LIBRARY: bookcases the length of the back wall with windows
 * between, a stack either side, the librarian's desk in the middle with a
 * globe and a fern beside it, the runner from the door to the desk, and the
 * books lying open on their lecterns: the first on the runner before the
 * desk, the rest in rows either side of it.
 */
function drawLibrary(room: BaseRoom, game: RestoredGame, now: Date): Drawn {
  const sketch = shell(room);
  const hunt = game.raidProgress.treasureHunt ?? NO_TREASURE_HUNT;
  const light = windowLight(now);
  for (const x of LIBRARY_BACK_CASES) sketch.plant(x, 0, 'libCase');
  // The end bookcase, which MARLOW swings open onto THE CHART ROOM for good
  // once he has seen the bottled chart (`../treasure/treasureMap.ts`).
  sketch.plant(END_BOOKCASE.x, END_BOOKCASE.y, hunt.roomOpen ? 'libSecretOpen' : 'libCase');
  for (const x of LIBRARY_WINDOWS) sketch.plant(x, 0, LIBRARY_WINDOW_PIECES[light]);
  for (const y of [3, 9]) {
    sketch.plant(0, y, 'libStack');
    sketch.plant(12, y, 'libStack');
  }
  sketch.plant(LIBRARY_GLOBE.x, LIBRARY_GLOBE.y, 'libGlobe');
  sketch.plant(LIBRARY_FERN.x, LIBRARY_FERN.y, 'libFern');
  sketch.plant(LIBRARY_DESK.x, LIBRARY_DESK.y, 'libDesk');
  // The runner leads from the door to the golden plinth.
  for (let y = GOLDEN_PLINTH.y + 2; y < LIBRARY_ROOM.mat.y; y += 1) {
    sketch.plant(LIBRARY_ROOM.mat.x, y, 'libRunner');
  }
  sketch.plant(LIBRARY_ROOM.mat.x, LIBRARY_ROOM.mat.y, 'libMat');
  const onLecterns = LIBRARY_BOOKS.filter((book) => book.plinth !== 'golden');
  const things: RoomThing[] = onLecterns.map((book, index) => {
    const at = LIBRARY_LECTERNS[index];
    sketch.plant(at.x, at.y, lecternPropName(book.colour));
    return {
      name: book.title,
      note: book.blurb,
      tiles: [at, { x: at.x, y: at.y + 1 }],
      opens: 'book' as const,
      book: book.id,
    };
  });
  const golden = LIBRARY_BOOKS.find((book) => book.plinth === 'golden');
  const open = secretsBookOpens(game.raidProgress);
  if (golden) {
    sketch.plant(GOLDEN_PLINTH.x, GOLDEN_PLINTH.y, open ? 'libGolden' : 'libGoldenLocked');
    const tiles = [GOLDEN_PLINTH, { x: GOLDEN_PLINTH.x, y: GOLDEN_PLINTH.y + 1 }];
    things.push(
      open
        ? { name: golden.title, note: golden.blurb, tiles, opens: 'book', book: golden.id }
        : { name: golden.title, note: 'Locked', tiles, lines: SECRETS_BOOK_LOCKED_LINES },
    );
  }
  const deskFront = [0, 1, 2].map((dx) => ({ x: LIBRARY_DESK.x + dx, y: LIBRARY_DESK.y + 1 }));
  things.push(
    {
      name: 'THE LIBRARIAN',
      note: 'Knows where every book is',
      tiles: [LIBRARIAN_TILE],
      alsoFaced: deskFront,
      lines: librarianLines(open),
    },
    {
      name: 'THE STACKS',
      note: 'Old books on old things',
      tiles: [4, 10].flatMap((y) => [0, 1, 2, 12, 13, 14].map((x) => ({ x, y }))),
      lines: ['Shelf after shelf of old books.'],
    },
    // Quiet, as the window is: the furniture is the picture, and a caption
    // over each would be a room of labels. Each still answers when faced,
    // where it used to say nothing (the harbour critic tour, 26 Nov 2026).
    {
      name: 'THE BOOKCASES',
      note: 'Atlases and tide tables',
      tiles: LIBRARY_BACK_CASES.flatMap((x) => [x, x + 1].map((column) => ({ x: column, y: 1 }))),
      lines: ['Old atlases and tide tables, too precious to take down.'],
      quiet: true,
    },
    {
      name: 'THE GLOBE',
      note: 'An old globe of KANTO',
      tiles: [LIBRARY_GLOBE, { x: LIBRARY_GLOBE.x, y: LIBRARY_GLOBE.y + 1 }],
      lines: ['An old globe of KANTO. Somebody has pencilled GREYSTONE VALE onto it by hand.'],
      quiet: true,
    },
    {
      name: 'THE FERN',
      note: 'In a brass pot',
      tiles: [LIBRARY_FERN, { x: LIBRARY_FERN.x, y: LIBRARY_FERN.y + 1 }],
      lines: ['A fern in a brass pot, watered on the hour.'],
      quiet: true,
    },
    {
      // Quiet: the sky is the picture, and a caption over a window is a label on the weather.
      name: 'THE WINDOW',
      note: libraryWindowLine(now),
      tiles: LIBRARY_WINDOWS.map((x) => ({ x, y: 1 })),
      lines: [libraryWindowLine(now)],
      quiet: true,
    },
  );
  const people: RoomPerson[] = [{ id: 'librarian', design: 'old-woman', tile: LIBRARIAN_TILE, facing: 'down' }];
  if (hunt.roomOpen) {
    things.push({
      name: 'THE END BOOKCASE',
      note: OPEN_BOOKCASE_NOTE,
      tiles: [{ x: END_BOOKCASE.x + 1, y: END_BOOKCASE.y + 1 }],
      lines: [`The end bookcase stands open on its hinge. ${CHART_ROOM_NAME} is through the gap on its left.`],
    });
    return { sketch, catalogue: LIBRARY, things, sprites: [], people, solid: [LIBRARIAN_TILE, ...BEHIND_THE_DESK] };
  }
  // Until then MARLOW stands by it, keeping it shut - and it is not quite like
  // the others, for anybody who looks (it said nothing; the re-critic).
  things.push({
    name: 'THE END BOOKCASE',
    note: 'Not quite flush with the wall',
    tiles: [{ x: END_BOOKCASE.x, y: END_BOOKCASE.y + 1 }],
    lines: ["This end case doesn't sit quite flush with the wall."],
    quiet: true,
  });
  people.push({ id: MARLOW.id, design: MARLOW.design, tile: MARLOW_LIBRARY_TILE, facing: 'left' });
  things.push({ name: MARLOW.name, note: MARLOW.note, tiles: [MARLOW_LIBRARY_TILE], does: 'chart-keeper' });
  return { sketch, catalogue: LIBRARY, things, sprites: [], people, solid: [LIBRARIAN_TILE, ...BEHIND_THE_DESK, MARLOW_LIBRARY_TILE] };
}

/** The columns of the back wall its three tall windows stand in, between the bookcases. */
export const LIBRARY_WINDOWS: readonly number[] = [4, 7, 10];

/**
 * The library's windows follow the player's own clock, by the hours THE
 * BOLTHOLE's window and the harbour's light keep (`homeClock.ts`): blue sky by
 * day, the sun going down at dusk, stars at night.
 */
export const LIBRARY_WINDOW_PIECES: Readonly<Record<WindowLight, LibraryPropName>> = {
  day: 'libWindowDay',
  dusk: 'libWindowDusk',
  night: 'libWindowNight',
};

/** What a library window says when it is faced, by the hour. */
export const LIBRARY_WINDOW_LINES: Readonly<Record<WindowLight, string>> = {
  day: 'Blue sky over the tree tops.',
  dusk: 'The sun is going down behind the trees.',
  night: 'Stars over the tree tops.',
};

/** What a library window says now: the dusk picture's words at dawn are the sun coming up (`isDawn`). */
export function libraryWindowLine(now: Date): string {
  return isDawn(now) ? 'The sun is coming up behind the trees.' : LIBRARY_WINDOW_LINES[windowLight(now)];
}

/** The end bookcase of the library's back wall, which swings open onto THE CHART ROOM. */
export const END_BOOKCASE: GridPosition = { x: 13, y: 0 };
/** The arch at the open bookcase's foot: stepped into, it is the way through to THE CHART ROOM. */
export const LIBRARY_CHART_STAIR: GridPosition = { x: END_BOOKCASE.x, y: END_BOOKCASE.y + 1 };
/** Where MARLOW stands in the library, beside the end bookcase, until he has opened it. */
export const MARLOW_LIBRARY_TILE: GridPosition = { x: 14, y: 2 };

// --- THE CHART ROOM -------------------------------------------------------------

/** THE CHART ROOM, behind the library's end bookcase. */
export const CHART_ROOM = { width: 13, height: 9 } as const;
/** The arch back into the library: the same open bookcase, from its other side. */
export const CHART_ROOM_STAIR: GridPosition = { x: 0, y: 1 };
/**
 * The board the chart is pinned on, painted from the save
 * (`../treasure/chartWall.ts`): its foot stands on the floor. Nine tiles by
 * five, so the chart inside its frame is the cove at two pixels to a tile
 * (`CHART_GROUND`), big enough to know the place by.
 */
export const CHART_WALL: Rect = { x: 2, y: 0, width: 9, height: 5 };
/** Where MARLOW stands in his room once he has opened it, at the board's right hand. */
export const MARLOW_ROOM_TILE: GridPosition = { x: 11, y: 3 };
/** Where the opened chest stands, on the floor before the board. */
export const SEA_CHEST_AT: GridPosition = { x: 5, y: 6 };

/**
 * THE CHART ROOM: the library's panelling and boards, the open bookcase it was
 * come into by, the board the treasure map is pinned on taking most of the
 * back wall, MARLOW at its right hand, a globe and a fern - and, once the
 * hunt is done, the smugglers' chest standing open before the board.
 */
function drawChartRoom(room: BaseRoom, game: RestoredGame): Drawn {
  const sketch = shell(room);
  const hunt = game.raidProgress.treasureHunt ?? NO_TREASURE_HUNT;
  sketch.plant(0, 0, 'libSecretOpen');
  sketch.plant(CHART_WALL.x + CHART_WALL.width, 0, 'libCase');
  sketch.plant(CHART_ROOM.width - 1, 5, 'libGlobe');
  sketch.plant(0, 5, 'libFern');
  const wallFoot = Array.from({ length: CHART_WALL.width }, (_, dx) => ({ x: CHART_WALL.x + dx, y: CHART_WALL.y + CHART_WALL.height - 1 }));
  const boardFloor = Array.from({ length: CHART_WALL.width * (CHART_WALL.height - 2) }, (_, index) => ({
    x: CHART_WALL.x + (index % CHART_WALL.width),
    y: CHART_WALL.y + 2 + Math.floor(index / CHART_WALL.width),
  }));
  const things: RoomThing[] = [
    {
      name: 'THE CHART',
      note: chartBoardNote(hunt),
      tiles: wallFoot,
      does: 'chart-wall',
      // The board is the picture: a caption seated over it hid the very
      // chart it named, so it says how it stands only when faced.
      quiet: true,
    },
    // Quiet in here: seated over his head, his caption lay across the board's
    // right-hand pieces and the X itself. He has introduced himself by now.
    { name: MARLOW.name, note: MARLOW.note, tiles: [MARLOW_ROOM_TILE], does: 'chart-keeper', quiet: true },
  ];
  const solid = [...boardFloor, MARLOW_ROOM_TILE];
  if (hunt.chestOpened) {
    sketch.plant(SEA_CHEST_AT.x, SEA_CHEST_AT.y, 'libChest');
    things.push({
      name: 'THE SEA CHEST',
      note: 'Empty, and on show',
      tiles: [
        { x: SEA_CHEST_AT.x, y: SEA_CHEST_AT.y + 1 },
        { x: SEA_CHEST_AT.x + 1, y: SEA_CHEST_AT.y + 1 },
      ],
      lines: ['The smugglers\' chest. Empty, but for straw and two coins nobody wanted.'],
    });
  }
  const people: RoomPerson[] = [{ id: MARLOW.id, design: MARLOW.design, tile: MARLOW_ROOM_TILE, facing: 'left' }];
  return {
    sketch,
    catalogue: LIBRARY,
    things,
    sprites: [],
    people,
    solid,
    posters: [{ kind: 'chart-wall', area: CHART_WALL }],
  };
}

// --- the wall map -----------------------------------------------------------

/**
 * The stretch of Oak's back wall the wall map hangs on.
 *
 * Five tiles of plain wall between the computers and the bookshelves, both
 * wall rows deep, with nothing planted over it (`rooms.test.ts` holds that).
 * The map is not a tile of the sheet - it is a picture of the save
 * (`base/wallMap.ts`) - so the room says where it hangs (`BuiltRoom.wallMap`)
 * and the scene paints it there, over plain wall.
 */
export const OAK_WALL_MAP: Rect = { x: 4, y: 0, width: 5, height: 2 };

/**
 * Every tile of the board: what a player faces to read it - its lower row is
 * the wall a player standing in front of it is looking at - and what its
 * caption is seated against, which is the whole board so the caption never
 * covers the map it is naming.
 */
export const WALL_MAP_TILES: readonly GridPosition[] = Array.from(
  { length: OAK_WALL_MAP.width * OAK_WALL_MAP.height },
  (_tile, index) => ({
    x: OAK_WALL_MAP.x + (index % OAK_WALL_MAP.width),
    y: OAK_WALL_MAP.y + Math.floor(index / OAK_WALL_MAP.width),
  }),
);

/**
 * Oak's cork board, on the wall east of the map: four tiles where FireRed has
 * his bookcases, with the floor in front of it open so it can be walked up to.
 * What is pinned to it is a picture of the save (`base/labBoard.ts`), hung as
 * the wall map is.
 */
export const OAK_BOARD: Rect = { x: 9, y: 0, width: 4, height: 2 };

/** Every tile of the cork board: what is faced to read it, and what its caption is seated against. */
export const BOARD_TILES: readonly GridPosition[] = Array.from(
  { length: OAK_BOARD.width * OAK_BOARD.height },
  (_tile, index) => ({
    x: OAK_BOARD.x + (index % OAK_BOARD.width),
    y: OAK_BOARD.y + Math.floor(index / OAK_BOARD.width),
  }),
);

/**
 * Oak's CHART TABLE (`treasure/chartTable.ts`): FireRed's lab table again,
 * across the aisle from the one the starters were chosen at, with the treasure
 * map's pieces laid on its top - a picture of the save painted over the felt.
 */
export const OAK_CHART_TABLE: Rect = { x: 3, y: 4, width: 3, height: 2 };

/** Every tile of the chart table: what is faced to look at it, and what its caption is seated against. */
export const CHART_TABLE_TILES: readonly GridPosition[] = Array.from(
  { length: OAK_CHART_TABLE.width * OAK_CHART_TABLE.height },
  (_tile, index) => ({
    x: OAK_CHART_TABLE.x + (index % OAK_CHART_TABLE.width),
    y: OAK_CHART_TABLE.y + Math.floor(index / OAK_CHART_TABLE.width),
  }),
);

/** What BILL'S PC says now that everything is kept in THE CHEST at home. */
export const BILLS_PC_LINES: readonly string[] = [
  'BILL is on the screen. "I sent it all home! It\'s in THE CHEST, in THE BOLTHOLE."',
];

/** What MY PC upstairs says now that THE CHEST downstairs keeps everything. */
export const MY_PC_LINES: readonly string[] = ['Everything\'s in THE CHEST now, at the foot of the stairs.'];

/** The PC beside Joy's counter: its foot is the wall a player at (11, 3) faces. */
export const CENTER_PC: GridPosition = { x: 11, y: 2 };

/**
 * Brock's tally of the ladder (`chalk.ts`), chalked on the back wall between the
 * grille and the beacon's corner, with the floor in front of it open.
 */
export const LADDER_TALLY: Rect = { x: 8, y: 0, width: 3, height: 2 };

/** The PC at the foot of the east separator: its foot is the wall a player at (12, 3) faces. */
export const BILL_PC: GridPosition = { x: 12, y: 2 };

// --- what Brock has built, in his workshop ---------------------------------

interface RungDisplay {
  readonly upgradeId: string;
  readonly name: string;
  readonly note: string;
  readonly props: readonly RoomProp[];
  /** Floor it shades, laid with it: walked on, and no part of the thing itself. */
  readonly shade?: readonly RoomProp[];
}

/**
 * Every rung of Brock's ladder, standing in his workshop once it is built.
 *
 * The workshop is where the whole ladder can be seen at once - a bay a rung,
 * empty floor until it is paid for - so a player walking in reads how much of
 * the base they have built off the room rather than off a count. The things
 * themselves are the ones FireRed's warehouse has, picked for what each rung
 * does, and stood where that warehouse stands them: the aerial is a radio set
 * against the back wall, the harbour light the generator in the far corner,
 * the ward the bank of monitors against the wall between them, each locker a
 * crate on its pallet down the west side and each healing machine a copy of
 * Oak's down the east. What a thing stands in front of throws its shade on the
 * plate below it (`shade`), and the shade goes when the thing does.
 */
/**
 * A build's name in the room, as Brock says it and its card shows it: one name
 * a build. It was four (THE RADIO SET, Radio mast, RADIO MAST, "It hears the
 * hunter"; the harbour critic tour, 26 Nov 2026).
 */
function rungName(upgradeId: string): string {
  return (getWorkshopUpgrade(upgradeId)?.name ?? upgradeId).toUpperCase();
}

/** A healing machine's caption: what a revive costs with it standing, in raid time. */
function reviveNote(upgradeId: string): string {
  const share = getWorkshopUpgrade(upgradeId)?.recoveryPriceShare ?? 1;
  return `Revive for ${formatRecoveryClock(recoveryPrices(share).reviveMs)} of a raid`;
}

/** The ward's caption: how many it brings round, said as what it is for. */
function wardNote(): string {
  const beds = getWorkshopUpgrade('quarantine-ward')?.wardTreatments ?? 0;
  return `${beds} fainted brought round free`;
}

/** What the wall tally in Brock's workshop is called: the plans of everything he builds. */
export const BROCKS_PLANS = 'BROCK’S PLANS';

export const WORKSHOP_DISPLAY: readonly RungDisplay[] = [
  {
    upgradeId: 'radio-mast',
    name: rungName('radio-mast'),
    note: 'Hear the hunter coming',
    props: [{ name: 'whTerminals', x: 1, y: 0 }],
  },
  {
    upgradeId: 'beacon',
    name: rungName('beacon'),
    note: 'A way out where you land',
    props: [{ name: 'whGenerator', x: 11, y: 0 }],
  },
  {
    upgradeId: 'secure-locker-1',
    name: rungName('secure-locker-1'),
    note: 'Room for one that has evolved',
    props: [{ name: 'whCrate', x: 2, y: 4 }],
    shade: [
      { name: 'whShadow', x: 2, y: 6 },
      { name: 'whShadow', x: 3, y: 6 },
    ],
  },
  {
    upgradeId: 'secure-locker-2',
    name: rungName('secure-locker-2'),
    note: 'Room for a second Pokémon',
    props: [{ name: 'whCrate', x: 2, y: 7 }],
    shade: [
      { name: 'whShadow', x: 2, y: 9 },
      { name: 'whShadow', x: 3, y: 9 },
    ],
  },
  {
    upgradeId: 'recovery-bay-1',
    name: rungName('recovery-bay-1'),
    note: reviveNote('recovery-bay-1'),
    props: [{ name: 'healingMachineModel', x: 11, y: 4 }],
  },
  {
    upgradeId: 'recovery-bay-2',
    name: rungName('recovery-bay-2'),
    note: reviveNote('recovery-bay-2'),
    props: [{ name: 'healingMachineModel', x: 11, y: 7 }],
  },
  {
    upgradeId: 'quarantine-ward',
    name: rungName('quarantine-ward'),
    note: wardNote(),
    props: [{ name: 'whMonitorDesk', x: 5, y: 2 }],
  },
];

/**
 * The Center's side of the same ladder: what Brock fitted there. Joy's own
 * machine is always behind her; the two he builds stand on the back wall in
 * place of the cabinet and the map, and the ward is a bed set apart by the
 * west wall where the stairs used to go up.
 */
export const CENTER_DISPLAY: readonly RungDisplay[] = [
  {
    upgradeId: 'recovery-bay-1',
    name: rungName('recovery-bay-1'),
    note: reviveNote('recovery-bay-1'),
    props: [{ name: 'pcHealingMachine', x: 2, y: 0 }],
  },
  {
    upgradeId: 'recovery-bay-2',
    name: rungName('recovery-bay-2'),
    note: reviveNote('recovery-bay-2'),
    props: [{ name: 'pcHealingMachine', x: 12, y: 0 }],
  },
  {
    upgradeId: 'quarantine-ward',
    name: rungName('quarantine-ward'),
    note: wardNote(),
    props: [{ name: 'wardBed', x: 2, y: 5 }],
  },
];

// --- the four rooms ---------------------------------------------------------

export const BASE_ROOMS: readonly BaseRoom[] = [
  {
    id: 'oaks-lab',
    screen: 'lab',
    name: 'OAK’S LAB',
    width: 13,
    height: 12,
    mat: { x: 6, y: 11 },
    keeper: {
      id: 'oak',
      name: 'PROFESSOR OAK',
      design: 'prof-oak',
      position: { x: 6, y: 7 },
      facing: 'down',
    },
    counter: [],
    stairs: [],
  },
  {
    id: 'pokemon-centre',
    screen: 'stash',
    name: 'POKÉMON CENTER',
    width: 15,
    height: 9,
    mat: { x: 7, y: 8 },
    keeper: {
      id: 'nurse-joy',
      name: 'NURSE JOY',
      design: 'nurse-joy',
      position: { x: 7, y: 2 },
      facing: 'down',
    },
    counter: [5, 6, 7, 8, 9].map((x) => ({ x, y: 3 })),
    stairs: [],
  },
  {
    id: 'brocks-workshop',
    screen: 'workshop',
    name: 'BROCK’S WORKSHOP',
    width: WORKSHOP_SIZE.width,
    height: WORKSHOP_SIZE.height,
    mat: { x: 7, y: 11 },
    // Behind his bench, served across it the way Joy is across her counter.
    keeper: {
      id: 'brock',
      name: 'BROCK',
      design: 'brock',
      position: { x: 8, y: 5 },
      facing: 'down',
    },
    counter: [
      { x: 7, y: 8 },
      { x: 8, y: 8 },
    ],
    stairs: [],
  },
  {
    id: 'bills-cottage',
    screen: 'trader',
    name: 'BILL’S COTTAGE',
    width: 15,
    height: 15,
    mat: { x: 7, y: 14 },
    keeper: {
      id: 'bill',
      name: 'BILL',
      design: 'bill',
      position: { x: 7, y: 6 },
      facing: 'down',
    },
    counter: [],
    stairs: [],
  },
  // THE HARBOUR BOUTIQUE (`look/wearables.ts`): a plain shopkeeper behind the
  // counter on the left, and the shelves and racks of clothes beyond.
  {
    id: 'boutique',
    screen: 'boutique',
    name: BOUTIQUE_NAME,
    width: 11,
    height: 8,
    mat: { x: 5, y: 7 },
    keeper: {
      id: 'shopkeeper',
      name: 'SHOPKEEPER',
      design: 'clerk',
      position: { x: 3, y: 3 },
      facing: 'down',
    },
    counter: [2, 3, 4].map((x) => ({ x, y: 4 })),
    stairs: [],
  },
  // THE GAME CORNER (`../minigames/`): the hall is the arcade, with its
  // attendant inside the coin counter's L, the HIGH SCORES board beside it and
  // two rows of cabinets either side of the aisle (`arcade.ts`); the prize window
  // is its own little room next door, with a clerk behind the counter.
  {
    id: 'game-corner',
    screen: 'game-corner',
    name: 'GAME CORNER',
    width: 15,
    height: 12,
    mat: { x: 7, y: 11 },
    keeper: {
      id: 'attendant',
      name: 'ATTENDANT',
      design: 'beauty',
      position: { x: 5, y: 2 },
      facing: 'down',
    },
    counter: [3, 4, 5, 6, 7].map((x) => ({ x, y: 3 })),
    stairs: [],
  },
  {
    id: 'prize-window',
    screen: 'prizes',
    name: 'PRIZE WINDOW',
    width: 9,
    height: 10,
    mat: { x: 4, y: 9 },
    keeper: {
      id: 'prize-clerk',
      name: 'PRIZE CLERK',
      design: 'clerk',
      position: { x: 4, y: 2 },
      facing: 'down',
    },
    counter: [2, 3, 4, 5, 6].map((x) => ({ x, y: 3 })),
    stairs: [],
  },
  // THE BATTLE ARENA (`../arena/`): Saffron's Fighting Dojo on the promenade.
  // Its receptionist stands on the master's floor behind the counter, straight
  // up the tatami from the door, and the day's regulars stand in the two lines
  // down its sides, where FireRed's Black Belts stand.
  {
    id: 'battle-arena',
    screen: 'battle-arena',
    name: 'BATTLE ARENA',
    width: DOJO_ROOM.width,
    height: DOJO_ROOM.height,
    mat: DOJO_ROOM.mat,
    keeper: {
      id: 'dojo-reception',
      name: DOJO_RECEPTIONIST_NAME,
      design: 'black-belt',
      position: DOJO_RECEPTIONIST.position,
      facing: DOJO_RECEPTIONIST.facing,
    },
    counter: DOJO_COUNTER_TILES.filter((tile) => tile.y === DOJO_COUNTER_AT.y + 1),
    stairs: [],
  },
  // THE GREAT LIBRARY (`../library/`): nobody's counter. Its books lie open on
  // lecterns along the runner, and the librarian at her desk under the back
  // window says how to read them.
  {
    id: 'great-library',
    screen: null,
    name: GREAT_LIBRARY_NAME,
    width: LIBRARY_ROOM.width,
    height: LIBRARY_ROOM.height,
    mat: LIBRARY_ROOM.mat,
    keeper: null,
    counter: [],
    // The arch behind the end bookcase. Until MARLOW opens it a bookcase stands
    // on the tile, so nobody can step onto it.
    stairs: [{ tile: LIBRARY_CHART_STAIR, to: 'chart-room', push: { key: 'up', says: CHART_ROOM_NAME } }],
  },
  // THE CHART ROOM (`../treasure/treasureMap.ts`): behind the library's end
  // bookcase, MARLOW's, with the treasure map's board along its back wall.
  {
    id: 'chart-room',
    screen: null,
    name: CHART_ROOM_NAME,
    width: CHART_ROOM.width,
    height: CHART_ROOM.height,
    mat: null,
    keeper: null,
    counter: [],
    stairs: [{ tile: CHART_ROOM_STAIR, to: 'great-library', push: { key: 'up', says: 'OUT' } }],
  },
  // THE RAID ARENA's great hall (`arenaHall.ts`): the marshal stands by the way
  // in, and everything a raid wants is on the floor around her.
  {
    id: 'raid-arena',
    screen: 'arena',
    name: 'RAID ARENA',
    width: ARENA_HALL_WIDTH,
    height: ARENA_HALL_HEIGHT,
    mat: ARENA_MAT,
    keeper: {
      id: 'marshal',
      name: ARENA_KEEPER_NAME,
      design: ARENA_KEEPER_DESIGN,
      position: ARENA_KEEPER_TILE,
      facing: 'right',
    },
    counter: [],
    stairs: [],
  },
  // THE BOLTHOLE: the player's own house, downstairs and up. Nobody keeps it
  // but the player, so it has no counter and opens no screen; what it is for
  // is what stands in it.
  {
    id: 'bolthole',
    screen: null,
    name: 'THE BOLTHOLE',
    width: 15,
    height: 9,
    mat: { x: 7, y: 8 },
    keeper: null,
    counter: [],
    // The stairs up (`homeStairsUp`, planted at 13,1) are solid along their top two rows.
    stairs: [{ tile: { x: 12, y: 2 }, to: 'bolthole-upstairs', flight: wallTiles({ x: 13, y: 1, width: 2, height: 2 }) }],
  },
  {
    id: 'bolthole-upstairs',
    screen: null,
    name: 'UPSTAIRS',
    width: 14,
    height: 9,
    mat: null,
    keeper: null,
    counter: [],
    // The stairs down (`homeStairsDown`, planted at 11,1) are solid all three rows.
    stairs: [{ tile: { x: 13, y: 2 }, to: 'bolthole', flight: wallTiles({ x: 11, y: 1, width: 2, height: 3 }) }],
  },
];

export function roomNamed(id: string): BaseRoom | undefined {
  return BASE_ROOMS.find((room) => room.id === id);
}

/** Where a stair leads to: the matching stair on the floor it climbs to. */
export function stairArrival(from: RoomId, to: BaseRoom): GridPosition | undefined {
  return to.stairs.find((stair) => stair.to === from)?.tile;
}

/** The stair a tile is the foot of, in a room. */
export function stairAt(room: BaseRoom, tile: GridPosition): RoomStair | undefined {
  return room.stairs.find((stair) => stair.tile.x === tile.x && stair.tile.y === tile.y);
}

/** The stair whose drawn staircase a tile is part of, in a room (`RoomStair.flight`). */
export function flightAt(room: BaseRoom, tile: GridPosition): RoomStair | undefined {
  return room.stairs.find((stair) => stair.flight?.some((each) => each.x === tile.x && each.y === tile.y));
}

/** Every tile a planted prop covers. */
export function propTiles(props: readonly RoomProp[]): GridPosition[] {
  return props.flatMap((prop) => {
    const art = ROOM_PROPS[prop.name];
    return Array.from({ length: art.width * art.height }, (_cell, index) => ({
      x: prop.x + (index % art.width),
      y: prop.y + Math.floor(index / art.width),
    }));
  });
}

/** The tiles of a planted prop nobody can stand on: the thing itself, not the shade it throws. */
function solidTiles(props: readonly RoomProp[]): GridPosition[] {
  return props.flatMap((prop) => {
    const art = ROOM_PROPS[prop.name];
    return propTiles([prop]).filter((_tile, index) => art.cells[index].solid);
  });
}

/** How many Poké Balls Joy's counter holds: two to a cell, the sign's cell left clear. */
const COUNTER_SEATS = [5, 6, 8, 9];
export const COUNTER_BALLS = COUNTER_SEATS.length * 2;

/**
 * One Poké Ball on Joy's counter for every Pokémon the Center is waiting to
 * treat, as many as the counter holds. That is what handing your team over at
 * a Pokémon Center looks like, and it turns the Center's one number - who is
 * hurt - into a thing on the counter the player walks up to.
 */
export function restingBalls(waiting: number, seats: readonly number[] = COUNTER_SEATS): readonly RoomSprite[] {
  const shown = Math.min(Math.max(0, waiting), seats.length * 2);
  const sprites: RoomSprite[] = [];
  for (let seat = 0; seat < seats.length && seat * 2 < shown; seat += 1) {
    sprites.push({
      piece: shown - seat * 2 >= 2 ? 'ball.two' : 'ball.one',
      x: seats[seat],
      y: 3,
    });
  }
  return sprites;
}

/** The counter's cells a waiting ball may stand on: all of them, but the one her bag stands on once it is home. */
export function restingSeats(game: Pick<RestoredGame, 'raidProgress'>): readonly number[] {
  const bagHome = errandRecord(game.raidProgress.errands, 'medicine-bag')?.status === 'completed';
  return bagHome ? COUNTER_SEATS.filter((x) => x !== BAG_SEAT) : COUNTER_SEATS;
}

function built(game: RestoredGame): readonly string[] {
  return game.raidProgress.workshopUpgrades;
}

function standing(displays: readonly RungDisplay[], game: RestoredGame): readonly RungDisplay[] {
  // In ladder order, so a room is drawn the same way whatever order the save
  // happens to list its rungs in.
  return WORKSHOP_UPGRADES.flatMap((upgrade) =>
    built(game).includes(upgrade.id)
      ? displays.filter((display) => display.upgradeId === upgrade.id)
      : [],
  );
}

function thingsFor(displays: readonly RungDisplay[]): RoomThing[] {
  return displays.map((display) => ({
    name: display.name,
    note: display.note,
    tiles: solidTiles(display.props),
    upgradeId: display.upgradeId,
  }));
}

interface Drawn {
  readonly sketch: MapSketch<RoomPropName>;
  readonly catalogue: typeof LAB;
  readonly things: RoomThing[];
  readonly sprites: RoomSprite[];
  readonly cabinet?: BuiltCabinet;
  readonly wallMap?: Rect;
  readonly posters?: readonly RoomPoster[];
  /** What the room stands on its furniture. */
  readonly icons?: readonly RoomIcon[];
  /** Who else stands in it (`RoomPerson`). */
  readonly people?: readonly RoomPerson[];
  /** Tiles nobody can walk on that are painted rather than planted: chalk, and Bill's shelves. */
  readonly solid?: readonly GridPosition[];
  /**
   * Something the house puts out for the time of year, which stands only if
   * the player's furniture has left room for it: the house gives way to what
   * the player arranged, never the other way round.
   */
  readonly seasonal?: { readonly prop: HomePropName; readonly at: GridPosition; readonly thing: RoomThing };
}

/**
 * Oak's Lab, as FireRed draws it with two rows of floor taken out: his
 * computers and his bookcases along the back wall, the machine he keeps his
 * Poké Balls in, the table the starters were chosen at, and two rows of
 * shelving either side of the aisle he stands in.
 */
function drawLab(room: BaseRoom, game: RestoredGame): Drawn {
  const sketch = labRoom(room);
  const wallMap: RoomThing = {
    name: 'THE WALL MAP',
    note: wallMapNote(game),
    tiles: WALL_MAP_TILES,
    opens: 'wall-map',
  };
  const board: RoomThing = {
    name: 'THE BOARD',
    note: boardNote(game),
    tiles: BOARD_TILES,
    reads: 'board',
  };
  // The machine he keeps his Poké Balls in is the fossil machine too, borrowed
  // from Cinnabar: a fossil found in the vale is woken on it over a raid
  // (`hub/fossils.ts`).
  const fossilMachine: RoomThing = {
    name: FOSSIL_MACHINE,
    note: fossilMachineNote(game),
    tiles: FOSSIL_MACHINE_TILES,
    does: 'fossil',
  };
  // The treasure map's half in the lab: what MARLOW has pinned, traced; what is
  // home and not yet pinned, lying on it; and what a rumour has placed, pencilled.
  const facts = chartTableFacts(game);
  const chartTable: RoomThing = {
    name: 'THE CHART TABLE',
    note: chartTableNote(facts),
    tiles: CHART_TABLE_TILES,
    lines: chartTableLines(facts, (itemId) => getItemById(itemId)?.displayName ?? itemId),
  };
  // The ball nobody took at the rail is on his table, brought home - BLUE has
  // the one that beats the partner. Derived from who the partner is, so a swap
  // puts the old one back.
  const left = ballsLeftFor(game.starterSpeciesId);
  const balls = left.map((starter): RoomThing => ({
    name: 'A POKÉ BALL',
    note: BALL_LEFT_NOTE,
    tiles: labBallTiles(starter),
    lines: [BALL_LEFT_LINE],
  }));
  // His computers along the back wall are where FireRed's Oak rates a Pokédex:
  // faced, they open the whole of it (`scenes/PokedexScene.ts`).
  const pokedex: RoomThing = {
    name: "OAK'S PC",
    note: pokedexNote(game),
    tiles: OAK_PC_TILES,
    opens: 'pokedex',
  };
  return {
    sketch,
    catalogue: LAB,
    things: [wallMap, board, pokedex, fossilMachine, chartTable, ...balls],
    sprites: left.map((starter) => ({ piece: 'ball.one', ...labBallTile(starter) })),
    wallMap: OAK_WALL_MAP,
    posters: [
      { kind: 'cork-board', area: OAK_BOARD },
      { kind: 'chart-table', area: OAK_CHART_TABLE },
    ],
  };
}

/**
 * The tiles of Oak's computers along the back wall (`labComputers`, planted at
 * 0,1, four wide and two deep): what is faced to open the Pokédex, and what its
 * caption is seated against. The machine stands in front of the west three, so
 * the one way up to them is the aisle tile at (3, 3).
 */
export const OAK_PC_TILES: readonly GridPosition[] = Array.from({ length: 8 }, (_tile, index) => ({
  x: index % 4,
  y: 1 + Math.floor(index / 4),
}));

/** The tiles of the machine at the lab's west wall (`labMachine`, planted at 0,3). */
export const FOSSIL_MACHINE_TILES: readonly GridPosition[] = [
  { x: 0, y: 3 },
  { x: 1, y: 3 },
  { x: 2, y: 3 },
  { x: 0, y: 4 },
  { x: 1, y: 4 },
  { x: 2, y: 4 },
  { x: 1, y: 5 },
  { x: 2, y: 5 },
];

/** The machine's caption: what is on it, or what it is for. */
function fossilMachineNote(game: RestoredGame): string {
  const fossil = game.raidProgress.fossil;
  if (!fossil) {
    return 'Wakes a fossil over one raid';
  }
  return fossilAwake(fossil, game.raidProgress, game.raidInFlight) ? "Something's moving inside!" : 'Humming: back after a raid';
}

function labRoom(room: BaseRoom): MapSketch<RoomPropName> {
  const sketch = shell(room);
  sketch.plant(0, 1, 'labComputers');
  sketch.plant(0, 3, 'labMachine');
  sketch.plant(8, 4, 'labTable');
  sketch.plant(OAK_CHART_TABLE.x, OAK_CHART_TABLE.y, 'labTable');
  sketch.plant(0, 8, 'labShelvesWest');
  sketch.plant(8, 8, 'labShelvesEast');
  sketch.plant(0, 10, 'labPlant');
  sketch.plant(12, 10, 'labPlantEast');
  sketch.plant(5, 11, 'labMat');
  return sketch;
}


/**
 * The Pokémon Center's ground floor. The staircase to the Cable Club is gone
 * - there is no upstairs - and the corner it stood in is where the ward goes
 * when Brock builds it.
 */
function drawCenter(room: BaseRoom, game: RestoredGame): Drawn {
  const sketch = shell(room);
  sketch.plant(0, 0, 'pcBack');
  sketch.plant(0, 5, 'pcSideWest');
  sketch.plant(14, 5, 'pcSideEast');
  sketch.plant(6, 5, 'pcEmblem');
  sketch.plant(11, 5, 'pcLounge');
  sketch.plant(6, 8, 'pcMat');
  const displays = standing(CENTER_DISPLAY, game);
  for (const display of displays) {
    for (const prop of display.props) sketch.plant(prop.x, prop.y, prop.name);
  }
  const waiting = pokemonNeedingRecovery(game.stash).length;
  // The Center's signs say what is true today, not what each build gives on
  // its own: machine I read "Revive for 0:15" with machine II making it 0:05,
  // and the ward "3 fainted brought round free" with its beds used (the
  // harbour re-critic, 26 Nov 2026).
  const built = game.raidProgress.workshopUpgrades;
  const bedsLeft = Math.max(0, wardTreatmentsPerRaid(built) - game.wardTreatmentsUsed);
  const today = (thing: RoomThing): RoomThing => {
    if (thing.upgradeId === 'recovery-bay-1' && built.includes('recovery-bay-2')) {
      return { ...thing, note: `Joined by machine II: revive for ${formatRecoveryClock(recoveryPrices(recoveryPriceShare(built)).reviveMs)}` };
    }
    if (thing.upgradeId === 'quarantine-ward') {
      return { ...thing, note: bedsLeft === 0 ? 'Beds full till your next raid' : `${bedsLeft} ${bedsLeft === 1 ? 'bed' : 'beds'} free: revives on the house` };
    }
    return thing;
  };
  const things: RoomThing[] = [
    // BILL'S PC kept the player's things until THE CHEST (the captain, 26 Nov
    // 2026: "your vault should be your storage chest in your house"). A
    // player who walks up to it from habit is told where everything went.
    { name: "BILL'S PC", note: 'Sent home to THE CHEST', tiles: [CENTER_PC], lines: BILLS_PC_LINES },
    ...thingsFor(displays).map(today),
  ];
  const sprites = [...restingBalls(waiting, restingSeats(game))];
  if (waiting > 0) {
    things.push({
      name: waiting === 1 ? 'ONE POKÉ BALL' : `${waiting} POKÉ BALLS`,
      note: waiting === 1 ? 'Waiting to be treated' : 'Waiting on Joy to treat them',
      tiles: COUNTER_SEATS.map((x) => ({ x, y: 3 })),
    });
  }
  return { sketch, catalogue: CENTER, things, sprites };
}

/**
 * Brock's workshop, which is a room of FireRed's Rocket Warehouse: walled both
 * sides, lit from the top left, with the telephone and the grille on its back
 * wall and Brock behind his steel bench in the middle of it. Everything the
 * ladder builds has a bay here, and a bay nobody has paid for is chalked out on
 * the floor, solid as the thing that will stand there (`chalk.ts`): the room
 * walks the same however much of it is built, and it is how a rung is asked about.
 */
function drawWorkshop(room: BaseRoom, game: RestoredGame): Drawn {
  const sketch = shell(room);
  sketch.plant(0, 0, 'whSideWest');
  sketch.plant(room.width - 1, 0, 'whSideEast');
  // The west wall's shade, down the floor beside it.
  for (let y = 3; y < room.height; y += 1) sketch.plant(1, y, 'whShade');
  sketch.plant(4, 0, 'whPhone');
  sketch.plant(5, 0, 'whVent');
  sketch.plant(6, 0, 'whVent');
  sketch.plant(3, 2, 'whBox');
  // His bench and his stool, as the warehouse stands them.
  sketch.plant(7, 6, 'whTable');
  sketch.plant(9, 7, 'whStool');
  // Stores: what he has not got round to yet.
  sketch.plant(13, 9, 'whBoxStack');
  sketch.plant(6, room.height - 1, 'whMat');
  const displays = standing(WORKSHOP_DISPLAY, game);
  for (const display of displays) {
    for (const prop of [...display.props, ...(display.shade ?? [])]) {
      sketch.plant(prop.x, prop.y, prop.name);
    }
  }
  const chalk = WORKSHOP_DISPLAY.filter((display) => !built(game).includes(display.upgradeId)).map((display) => ({
    display,
    tiles: solidTiles(display.props),
  }));
  const tally: RoomThing = {
    // "THE LADDER" was the code's word for the list, painted on the wall,
    // and no ladder was drawn (the harbour critic tour, 26 Nov 2026).
    name: BROCKS_PLANS,
    note: `${displays.length} of ${WORKSHOP_DISPLAY.length} built`,
    tiles: wallTiles(LADDER_TALLY),
    opens: 'ladder',
  };
  return {
    sketch,
    catalogue: WAREHOUSE,
    things: [
      ...thingsFor(displays),
      ...chalk.map(({ display, tiles }) => ({
        name: display.name,
        note: display.note,
        tiles,
        chalked: display.upgradeId,
      })),
      tally,
    ],
    sprites: [],
    solid: chalk.flatMap(({ tiles }) => tiles),
    posters: [
      ...chalk.map(({ display, tiles }) => ({
        kind: 'chalk-bay' as const,
        area: bayArea(tiles),
        upgradeId: display.upgradeId,
      })),
      { kind: 'ladder-tally', area: LADDER_TALLY },
    ],
  };
}

/**
 * Bill's house from FireRed, which is to say his two cell separators and the
 * tube between them - and his cabinet of oddities, which is everything the
 * player has ever bartered to him (`cabinet.ts`). Two units of empty shelving
 * stand either side of his desk from the start; the rows below them are left
 * bare for the second pair, which is carried in when the first is full. By the
 * door, either side of the aisle, is his small counter (`billGoods.ts`): the
 * few things he will deal this player, a thing a tile, faced and asked.
 */
function drawCottage(room: BaseRoom, game: RestoredGame): Drawn {
  const sketch = shell(room);
  sketch.plant(0, 0, 'billPillar');
  sketch.plant(14, 0, 'billPillar');
  sketch.plant(1, 1, 'billPc');
  sketch.plant(2, 1, 'billSeparators');
  sketch.plant(12, 1, 'billPc');
  sketch.plant(6, 4, 'billDesk');
  const oddities = cabinetOddities(game.raidProgress);
  const layout = cabinetLayout(oddities, TILE_SIZE);
  const things: RoomThing[] = [];
  for (let unit = 0; unit < layout.units; unit += 1) {
    const at = CABINET_UNITS[unit];
    sketch.plant(at.x, at.y, 'billShelves');
    things.push({
      name: 'BILL’S CABINET',
      note: unitNote(layout, unit),
      tiles: unitTiles(unit),
      cabinetUnit: unit,
    });
  }
  for (const crate of layout.crates) sketch.plant(crate.tile.x, crate.tile.y, 'billBox');
  if (layout.crates.length > 0) {
    things.push({
      name: 'BILL’S CRATES',
      note: cratesNote(layout),
      tiles: layout.crates.map((crate) => crate.tile),
      crated: true,
    });
  }
  sketch.plant(1, 13, 'billPlant');
  sketch.plant(13, 13, 'billPlant');
  sketch.plant(6, 14, 'billMat');
  // Not BILL'S PC: that is the Center's storage, and a player sent to it walked
  // in here to a shop; and it shows no counts (the harbour critic tour).
  const counter = traderCounterFor(game);
  if (billIsOpen(counter)) {
    things.push({ name: "BILL'S LIST", note: 'Everything he deals, and the price', tiles: [BILL_PC], opens: 'list' });
  }
  const icons: RoomIcon[] = [];
  for (const { good, tile } of goodsOnShelves(counter)) {
    things.push({ name: goodName(good).toUpperCase(), note: '', tiles: [tile], good, quiet: true });
    icons.push({
      itemId: good.kind === 'stock' ? good.itemId : '',
      icon: goodIcon(good),
      x: tile.x * TILE_SIZE,
      y: tile.y * TILE_SIZE - GOOD_LIFT,
      standsOnRow: tile.y,
    });
  }
  return {
    sketch,
    catalogue: COTTAGE,
    things,
    sprites: [],
    cabinet: { oddities, layout },
    icons,
    solid: SHELF_TILES,
    posters: SHELF_RUNS.map((area) => ({ kind: 'goods-shelf' as const, area })),
  };
}

// --- THE HARBOUR BOUTIQUE --------------------------------------------------------

/**
 * The Poké Mart's room, piece for piece where FireRed stands a Mart's (the
 * map maker's Poké Mart template, `maker/areas.ts`), with the till and the
 * fridges gone for a second run of wall shelves and the glass case moved to
 * the window: a shop that sells clothes rather than Potions.
 */
function drawBoutique(room: BaseRoom): Drawn {
  const sketch = shell(room);
  sketch.plant(0, 0, 'martWallWest');
  sketch.plant(10, 0, 'martWallEast');
  sketch.plant(1, 1, 'martPlant');
  sketch.plant(2, 0, 'martPoster');
  sketch.plant(4, 0, 'martWallShelves');
  sketch.plant(7, 0, 'martWallShelves');
  sketch.plant(2, 3, 'martCounter');
  sketch.plant(0, 5, 'martCase');
  sketch.plant(7, 3, 'martRacks');
  sketch.plant(10, 3, 'martRack');
  sketch.plant(0, 7, 'martCornerWest');
  sketch.plant(10, 7, 'martCornerEast');
  sketch.plant(4, 7, 'martMat');
  const things: RoomThing[] = [
    {
      name: 'THE RAILS',
      note: 'Every piece in the shop',
      tiles: [
        { x: 7, y: 3 },
        { x: 8, y: 3 },
        { x: 10, y: 3 },
      ],
      lines: ['Caps, coats and dresses on every rail - the shopkeeper sells them.'],
    },
    {
      name: 'THE GLASS CASE',
      note: 'The dear things',
      tiles: [
        { x: 0, y: 6 },
        { x: 1, y: 6 },
      ],
      lines: ['A top hat and a captain’s cap under glass. FOUND ON RAIDS, says the card.'],
    },
  ];
  return { sketch, catalogue: BOUTIQUE, things, sprites: [] };
}

// --- THE GAME CORNER ----------------------------------------------------------

/**
 * Celadon's Game Corner, made a seaside arcade (`../minigames/arcade.ts`): the
 * coin counter in its green L along the back wall with the attendant inside
 * it, the HIGH SCORES board beside it, and where FireRed's slot machines stood
 * two rows of cabinets either side of the aisle from the door - three POKéMON
 * JUMP in green to the west, three BERRY PICKING in tan to the east - each with
 * the lamps for what its game has paid today, and the regulars at them.
 */
function drawGameCorner(room: BaseRoom, game: RestoredGame, now: Date): Drawn {
  const sketch = shell(room);
  sketch.plant(1, 0, 'cornerCounter');
  sketch.plant(0, 2, 'cornerPlant');
  for (const cabinet of ARCADE_CABINETS) {
    sketch.plant(cabinet.at.x, cabinet.at.y, cabinet.game === 'pokemon-jump' ? 'jumpCabinet' : 'berryCabinet');
  }
  sketch.plant(6, 11, 'cornerMat');
  const regulars = arcadeRegularsAt(now.getTime());
  const cabinetThing = (cabinet: ArcadeCabinet): RoomThing =>
    cabinet.game === 'pokemon-jump'
      ? { name: 'POKéMON JUMP', note: jumpCabinetNote(game.raidProgress, now), tiles: cabinetTiles(cabinet), opens: 'pokemon-jump', lines: jumpCabinetLines() }
      : { name: 'BERRY PICKING', note: berryCabinetNote(game.raidProgress, now), tiles: cabinetTiles(cabinet), opens: 'berry-picking', lines: berryCabinetLines() };
  const board = HIGH_SCORES_BOARD;
  const things: RoomThing[] = [
    ...ARCADE_CABINETS.map(cabinetThing),
    {
      name: 'HIGH SCORES',
      note: 'Today’s best on the promenade',
      // The whole board, so its name is seated clear of what is written on it.
      tiles: Array.from({ length: board.width * board.height }, (_tile, index) => ({ x: board.x + (index % board.width), y: board.y + Math.floor(index / board.width) })),
      lines: highScoresLines(game.raidProgress, now),
    },
    ...regulars.map((regular) => ({
      name: regular.bot.name,
      note: regular.playing ? `Playing ${regular.game === 'pokemon-jump' ? 'POKéMON JUMP' : 'BERRY PICKING'}` : 'Waiting for a go',
      tiles: [regular.tile],
      lines: [arcadeRegularLine(regular, game.raidProgress, now)],
    })),
  ];
  const people: RoomPerson[] = regulars.map((regular) => ({
    id: regular.bot.id,
    look: regular.bot.look,
    ...(regular.bot.pack ? { pack: regular.bot.pack } : {}),
    ...(regular.bot.honours ? { honours: regular.bot.honours } : {}),
    tile: regular.tile,
    facing: regular.facing,
  }));
  const posters: RoomPoster[] = [
    { kind: 'high-scores', area: board },
    ...ARCADE_CABINETS.map((cabinet) => ({
      kind: 'cabinet-lamps' as const,
      area: { x: cabinet.at.x, y: cabinet.at.y, width: 2, height: CABINET_HEIGHT },
      game: cabinet.game,
    })),
  ];
  return {
    sketch,
    catalogue: GAME_CORNER,
    things,
    sprites: [],
    posters,
    people,
    // The board stands on the floor along its foot row, and nobody walks through the people at the cabinets.
    solid: [
      ...Array.from({ length: board.width }, (_tile, x) => ({ x: board.x + x, y: board.y + board.height - 1 })),
      ...people.map((person) => person.tile),
    ],
  };
}

/**
 * THE BATTLE ARENA as it stands today: FireRed's dojo, the counter across the
 * master's floor, and the day's regulars in the two lines (`dojoRegularsToday`),
 * each one's plate saying the team they bring.
 */
function drawBattleArena(room: BaseRoom, game: RestoredGame, now: Date): Drawn {
  const sketch = new MapSketch<RoomPropName>({ width: room.width, height: room.height, fill: 'P' });
  sketch.plant(0, 0, 'dojoRoom');
  sketch.plant(DOJO_COUNTER_AT.x, DOJO_COUNTER_AT.y, 'dojoCounter');
  sketch.plant(DOJO_ROOM.mat.x - 1, DOJO_ROOM.mat.y, 'dojoMat');
  const today = dojoRegularsToday(now);
  const record = game.raidProgress.dojo;
  const cls = dojoClass(classOf(record));
  const head = beltFoe(cls.head);
  const people: RoomPerson[] = [
    ...today.map((regular, index) => ({
      id: regular.bot.id,
      look: regular.bot.look,
      ...(regular.bot.pack ? { pack: regular.bot.pack } : {}),
      ...(regular.bot.honours ? { honours: regular.bot.honours } : {}),
      tile: DOJO_FIGHTER_SPOTS[index].tile,
      facing: DOJO_FIGHTER_SPOTS[index].facing,
    })),
    // The Black Belt at the head of the player's class, under the class board.
    { id: head.id, design: 'black-belt', tile: DOJO_BELT_SPOT.tile, facing: DOJO_BELT_SPOT.facing },
  ];
  const things: RoomThing[] = [
    ...today.map((regular, index) => ({
      name: regular.bot.name,
      note: 'In the dojo today',
      tiles: [DOJO_FIGHTER_SPOTS[index].tile],
      lines: fighterLines(regularFoe(regular, cls.id), record),
    })),
    {
      name: head.name,
      note: `Head of ${cls.name} class`,
      tiles: [DOJO_BELT_SPOT.tile],
      lines: fighterLines(head, record),
    },
    {
      name: 'THE CLASS BOARD',
      note: `${cls.name} class`,
      tiles: DOJO_CLASS_BOARD_FACED,
      lines: classBoardLines(record),
    },
    {
      name: 'THE CUP BOARD',
      note: cupOfTheWeek(now).name,
      tiles: DOJO_CUP_BOARD_FACED,
      lines: cupBoardLines(record?.cup, now),
    },
    {
      name: 'THE STATUES',
      note: 'The dojo’s own',
      tiles: [
        { x: 2, y: 11 },
        { x: 2, y: 12 },
        { x: 8, y: 11 },
        { x: 8, y: 12 },
      ],
      lines: ['Two stone fighters. Everybody fights at the same level here, and nobody is hurt.'],
    },
  ];
  return {
    sketch,
    catalogue: DOJO,
    things,
    sprites: [],
    people,
    solid: people.map((person) => person.tile),
    posters: [
      { kind: 'class-board', area: DOJO_CLASS_BOARD },
      { kind: 'cup-board', area: DOJO_CUP_BOARD },
    ],
  };
}

/**
 * THE BATTLE ARENA's class board (`arena/classBoard.ts`): the stretch of the
 * dojo's back wall west of the master's floor, round window and all, which the
 * board hangs over, and the wall it is read from.
 */
export const DOJO_CLASS_BOARD: Rect = { x: 0, y: 0, width: 3, height: 2 };
export const DOJO_CLASS_BOARD_FACED: readonly GridPosition[] = [0, 1, 2].map((x) => ({ x, y: 1 }));

/** THE BATTLE ARENA's cup board (`arena/cups.ts`, `arena/cupBoard.ts`): the same stretch of back wall east of the master's floor, read from below it. */
export const DOJO_CUP_BOARD: Rect = { x: 8, y: 0, width: 3, height: 2 };
export const DOJO_CUP_BOARD_FACED: readonly GridPosition[] = [8, 9, 10].map((x) => ({ x, y: 1 }));

/** Where the Black Belt at the head of the player's class stands: under the class board, at the head of the west line. */
export const DOJO_BELT_SPOT: { readonly tile: GridPosition; readonly facing: Direction } = { tile: { x: 2, y: 2 }, facing: 'down' };

/** Celadon's prize room as it stands: the counter across the back, a glass case either side. */
function drawPrizeWindow(room: BaseRoom): Drawn {
  const sketch = shell(room);
  sketch.plant(0, 0, 'prizeCounter');
  sketch.plant(0, 5, 'prizeCase');
  sketch.plant(7, 5, 'prizeCase');
  sketch.plant(3, 9, 'prizeMat');
  const things: RoomThing[] = [
    {
      name: 'THE CASES',
      note: 'What tickets buy',
      tiles: [0, 1, 7, 8].flatMap((x) => [5, 6, 7].map((y) => ({ x, y }))),
      // The shelf sells discs, a flute and Pokémon for raids too (the harbour critic tour).
      lines: ['Berries, cushions, plants and mats. The gold MAGIKARP is behind the counter.'],
    },
  ];
  return { sketch, catalogue: GAME_CORNER, things, sprites: [] };
}

// --- THE BOLTHOLE -----------------------------------------------------------

/**
 * The stretch of the front room's back wall the badge case hangs on: the four
 * tiles between the window and the stair mat, both wall rows deep, with nothing
 * planted over them (`rooms.test.ts` holds that). The case is a picture of the
 * save (`badgeCase.ts`), painted there by the scene as the wall map is.
 */
export const BADGE_CASE_WALL: Rect = { x: 8, y: 0, width: 4, height: 2 };

/** And the stretch of the bedroom wall the pennants are strung along. */
export const PENNANT_WALL: Rect = { x: 5, y: 0, width: 5, height: 2 };

/** Every tile of a stretch of wall: what is faced to read it, and what its caption is seated against. */
export function wallTiles(area: Rect): readonly GridPosition[] {
  return Array.from({ length: area.width * area.height }, (_tile, index) => ({
    x: area.x + (index % area.width),
    y: area.y + Math.floor(index / area.width),
  }));
}

/**
 * Downstairs, which is the player's house in Pallet Town as FireRed draws it:
 * the sink and the hob, the glass-fronted cupboard, the family television, the
 * window, the table on its green rug, and the stairs up with the orange mat at
 * their foot - and between the window and the stairs, THE BADGE CASE, which is
 * the first thing a player coming in through the door looks up at.
 */
function drawHome(room: BaseRoom, game: RestoredGame, now: Date): Drawn {
  const sketch = shell(room);
  westShade(sketch, room);
  sketch.plant(0, 1, 'homeKitchen');
  sketch.plant(2, 0, 'homeCupboard');
  sketch.plant(5, 0, 'homeTv');
  sketch.plant(HOME_WINDOW.x, HOME_WINDOW.y, WINDOW_PIECES[windowLight(now)]);
  sketch.plant(12, 2, 'homeStairMatUp');
  sketch.plant(13, 1, 'homeStairsUp');
  // The table on its rug and the two pot plants stood here once and are the
  // player's to move now (`home/arrangement.ts`, DEFAULT_HOME_LAYOUT).
  sketch.plant(6, 8, 'homeMat');
  const season = houseSeason(now);
  const seasonal: Drawn['seasonal'] =
    season === 'october'
      ? {
          prop: 'homePumpkin',
          at: PUMPKIN_SPOT,
          thing: {
            name: 'A PUMPKIN',
            note: 'It is October',
            tiles: [PUMPKIN_SPOT],
            lines: [
              'A pumpkin with a face. It is October, and somebody here thinks that is funny.',
            ],
          },
        }
      : season === 'december'
        ? {
            prop: 'homeFestiveTree',
            at: FESTIVE_TREE_SPOT,
            thing: {
              name: 'THE TREE',
              note: 'It is December',
              tiles: [FESTIVE_TREE_SPOT, { x: FESTIVE_TREE_SPOT.x, y: FESTIVE_TREE_SPOT.y + 1 }],
              lines: [
                'A little tree for December. There is a POKé BALL where the star should be.',
              ],
              does: 'tree',
            },
          }
        : undefined;
  const things: RoomThing[] = [
    {
      name: 'THE WINDOW',
      note: 'Out over the harbour',
      tiles: [
        { x: HOME_WINDOW.x, y: 1 },
        { x: HOME_WINDOW.x + 1, y: 1 },
      ],
      lines: windowLines(now),
    },
    {
      name: 'THE BADGE CASE',
      note: badgeCaseNote(game),
      tiles: wallTiles(BADGE_CASE_WALL),
      lines: badgeCaseLines(game),
    },
    {
      name: 'THE TELLY',
      note: `${hunterRival(nextRival(game)).name} is on`,
      tiles: [{ x: 5, y: 1 }],
      lines: tellyLines(game),
    },
    {
      name: 'THE KITCHEN',
      note: 'The kettle is always on',
      tiles: [
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ],
      lines: ['The kettle is always on. Somebody has left a sandwich in the fridge again.'],
    },
    {
      name: 'THE CUPBOARD',
      note: 'The good plates',
      tiles: [
        { x: 2, y: 1 },
        { x: 3, y: 1 },
      ],
      lines: ['The good plates. Nobody has ever eaten off them.'],
    },
  ];
  return {
    sketch,
    catalogue: HOUSE,
    things,
    sprites: [],
    posters: [{ kind: 'badge-case', area: BADGE_CASE_WALL }],
    ...(seasonal ? { seasonal } : {}),
  };
}

/** The front-room window, which follows the player's clock (`homeClock.ts`). */
const HOME_WINDOW: GridPosition = { x: 6, y: 0 };
const WINDOW_PIECES: Readonly<Record<WindowLight, HomePropName>> = {
  day: 'homeWindow',
  dusk: 'homeWindowEvening',
  night: 'homeWindowNight',
};

/** Where October's pumpkin sits: on the floor beside the door mat, to greet whoever comes in. */
export const PUMPKIN_SPOT: GridPosition = { x: 5, y: 8 };

/** The player's own bed upstairs: the top left of its three by three. */
export const HOME_BED_AT: GridPosition = { x: 0, y: 4 };

/** Where December's tree stands, two tiles tall: in the east corner, beside the pot plant. */
export const FESTIVE_TREE_SPOT: GridPosition = { x: 13, y: 6 };

/** Which of the upstairs rug's three colours this save's partner is. */
const RUG_PIECES: Readonly<Record<ReturnType<typeof partnerRug>, HomePropName>> = {
  green: 'homeRugTv',
  red: 'homeRugTvRed',
  blue: 'homeRugTvBlue',
};

/**
 * Upstairs is the player's room from the same house: the PC on its desk, the
 * chest of drawers and the bookcase of toys along the wall, the clipboard by
 * the stairs, the bed, and the telly on the rug with the console in front of
 * it - the room every one of these games begins in. The rug is the colour of
 * the player's partner, and along the wall hang the pennants of
 * every place the player has come home from.
 */
function drawUpstairs(room: BaseRoom, game: RestoredGame): Drawn {
  const sketch = shell(room);
  westShade(sketch, room);
  sketch.plant(0, 0, 'homePcDesk');
  sketch.plant(2, 1, 'homeDrawers');
  sketch.plant(3, 0, 'homeBookcase');
  sketch.plant(10, 0, 'homePoster');
  sketch.plant(11, 1, 'homeStairsDown');
  sketch.plant(13, 2, 'homeStairMatDown');
  sketch.plant(HOME_BED_AT.x, HOME_BED_AT.y, 'homeBed');
  sketch.plant(7, 3, 'homeTvTop');
  sketch.plant(5, 4, RUG_PIECES[partnerRug(game)]);
  const things: RoomThing[] = [
    {
      name: 'PENNANTS',
      note: pennantsNote(game),
      tiles: wallTiles(PENNANT_WALL),
      lines: pennantLines(game),
    },
    {
      name: 'YOUR BED',
      // Not its first line again: the caption and the line were copies (the critic tour).
      note: 'Lie down a while',
      tiles: [
        { x: 1, y: 5 },
        { x: 1, y: 6 },
      ],
      lines: bedLines(game),
      does: 'sleep',
    },
    // MY PC kept the player's things until THE CHEST downstairs did.
    {
      name: 'MY PC',
      note: 'Everything is in THE CHEST',
      tiles: [{ x: 0, y: 1 }],
      lines: MY_PC_LINES,
    },
    {
      name: 'YOUR WARDROBE',
      note: 'What you wear',
      tiles: [{ x: 2, y: 1 }],
      opens: 'wardrobe',
    },
    {
      name: 'THE CONSOLE',
      note: 'One more go',
      tiles: [
        { x: 7, y: 4 },
        { x: 7, y: 5 },
      ],
      opens: 'games',
    },
    {
      name: 'THE BOOKCASE',
      note: 'Toys on top, comics below',
      tiles: [
        { x: 3, y: 1 },
        { x: 4, y: 1 },
      ],
      // Nobody gives you a book; the books are at the library (the harbour re-critic).
      lines: ['Toys on top, and a few comics. The proper books are at THE GREAT LIBRARY.'],
    },
    {
      name: 'THE CALENDAR',
      note: `Day ${calendarDay(game)}`,
      tiles: [{ x: 10, y: 1 }],
      lines: calendarLines(game),
    },
  ];
  return {
    sketch,
    catalogue: HOUSE,
    things,
    sprites: [],
    posters: [{ kind: 'pennants', area: PENNANT_WALL }],
  };
}

/**
 * The shade the house's west wall throws down the floor beside it, as FireRed
 * draws both of the player's rooms - planted first, so the furniture against
 * that wall stands over it.
 */
function westShade(sketch: MapSketch<RoomPropName>, room: BaseRoom): void {
  for (let y = 3; y < room.height; y += 1) sketch.plant(0, y, 'homeShade');
}

/** Two rows of back wall and floor to the room's edge. */
function shell(room: BaseRoom): MapSketch<RoomPropName> {
  const sketch = new MapSketch<RoomPropName>({ width: room.width, height: room.height, fill: 'P' });
  sketch.draw(0, 0, ['B'.repeat(room.width), 'B'.repeat(room.width)]);
  return sketch;
}

const DRAWERS: Readonly<Record<Exclude<RoomId, 'raid-arena'>, (room: BaseRoom, game: RestoredGame, now: Date) => Drawn>> = {
  'oaks-lab': drawLab,
  'pokemon-centre': drawCenter,
  'brocks-workshop': drawWorkshop,
  'bills-cottage': drawCottage,
  boutique: drawBoutique,
  'game-corner': drawGameCorner,
  'prize-window': drawPrizeWindow,
  'battle-arena': drawBattleArena,
  'great-library': drawLibrary,
  'chart-room': drawChartRoom,
  bolthole: drawHome,
  'bolthole-upstairs': drawUpstairs,
};

/**
 * A room as it stands for this save, at this moment. Rebuilt on every visit; a
 * room is small. `now` is read by the rooms that follow the player's clock
 * (`homeClock.ts`): the player's own house, its window and its decorations,
 * and THE GREAT LIBRARY's three tall windows.
 */
export function buildRoom(
  room: BaseRoom,
  game: RestoredGame,
  now: Date = new Date(),
  { choosing = false, oakAtTheRail = choosing || oakWaitsAtTheRail(game) }: { readonly choosing?: boolean; readonly oakAtTheRail?: boolean } = {},
): BuiltRoom {
  if (room.id === 'raid-arena') {
    return buildArenaHall(room, game, { choosing, oakAtTheRail });
  }
  const drawn = DRAWERS[room.id](room, game, now);
  if (isHomeRoom(room.id)) {
    return buildHome(room, room.id, drawn, game, now);
  }
  const layers = buildMapLayers(drawn.sketch, drawn.catalogue);
  const shown = errandsOnShow(room, game);
  const collision = layers.collision.map((row) => [...row]);
  for (const tile of drawn.solid ?? []) {
    collision[tile.y][tile.x] = true;
  }
  return {
    room,
    sources: drawn.catalogue.sources,
    layers,
    collision,
    things: [...drawn.things, ...shown.things],
    sprites: drawn.sprites,
    icons: [...shown.icons, ...(drawn.icons ?? [])],
    ...(drawn.cabinet ? { cabinet: drawn.cabinet } : {}),
    wallMap: drawn.wallMap ?? null,
    posters: drawn.posters ?? [],
    ...(drawn.people ? { people: drawn.people } : {}),
  };
}

/** What the hall's furniture is called, on its caption and in the hint at its foot. */
export const ARENA_TELESCOPE_NAME = 'THE TELESCOPE';
export const ARENA_FRIEND_BOARD_NAME = 'WITH A FRIEND';

export const ARENA_STATION_NAMES: Readonly<Record<ArenaStationId, string>> = {
  bench: 'THE BENCH',
  rack: 'THE ARMOURY RACK',
  locker: 'RESCUE',
};

/**
 * THE RAID ARENA's great hall. A curve cannot be planted out of a room's
 * square pieces, so the whole hall is a sheet painted in one go
 * (`scripts/draw-arena-hall.mts`) and laid here as two ready layers; what it
 * has to agree with is worked out from the same two ovals (`arenaHall.ts`).
 */
function buildArenaHall(
  room: BaseRoom,
  game: RestoredGame,
  { choosing, oakAtTheRail }: { readonly choosing: boolean; readonly oakAtTheRail: boolean },
): BuiltRoom {
  const { width, height } = room;
  const blank = (): TileLayer => ({
    tiles: Array.from({ length: height }, () => Array<number>(width).fill(-1)),
    tints: Array.from({ length: height }, () => Array<number>(width).fill(-1)),
    flips: Array.from({ length: height }, () => Array<boolean>(width).fill(false)),
  });
  const laid = (encoded: string): TileLayer => ({
    ...blank(),
    tiles: encoded.split('\n').map((row) =>
      Array.from({ length: width }, (_cell, x) => {
        const code = row.slice(x * 3, x * 3 + 3);
        return code === '---' ? -1 : ARENA_HALL_SOURCE.at(0, 0) + Number.parseInt(code, 36);
      }),
    ),
  });
  // With nobody but a partner the looking glass is only that (`rescueBoard`):
  // nothing to press, and no name hung over it.
  const noRescue = rescueBoard(game) === 'away';
  const ground = laid(ARENA_HALL_GROUND);
  if (noRescue) {
    ARENA_HALL_NO_RESCUE.forEach(([x, y, tile]) => (ground.tiles[y][x] = ARENA_HALL_SOURCE.at(0, 0) + tile));
  }
  const collision = arenaCollision();
  const none = (): boolean[][] => Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  const shown = errandsOnShow(room, game);
  const rail = oakAtTheRail ? oakAtTheRailOf(game, choosing) : null;
  if (rail) {
    collision[OAK_AT_THE_RAIL.y][OAK_AT_THE_RAIL.x] = true;
    // A ball on the gate's sill is faced, never walked over.
    rail.things.filter((thing) => thing.starter).forEach((thing) => thing.tiles.forEach((tile) => (collision[tile.y][tile.x] = true)));
  }
  return {
    room,
    sources: [ARENA_HALL_SOURCE.source],
    layers: {
      ground,
      overlay: blank(),
      detail: blank(),
      canopy: laid(ARENA_HALL_OVER),
      brim: blank(),
      brimDepth: Array.from({ length: height }, () => Array<number>(width).fill(0)),
      roofGround: blank(),
      roof: blank(),
      collision,
      tallGrass: none(),
      crowned: none(),
    },
    collision,
    things: [
      ...ARENA_STATIONS.filter(({ id }) => id !== 'locker' || !noRescue).map((station) => ({
        name: ARENA_STATION_NAMES[station.id],
        note: '',
        tiles: station.tiles,
        alsoFaced: station.past,
        opens: station.id,
      })),
      ...ARENA_TELESCOPES.map((telescope) => ({
        name: ARENA_TELESCOPE_NAME,
        note: 'The whole of it, all at once',
        tiles: [telescope.tile],
        opens: 'telescope' as const,
      })),
      // Raiding with a friend is here, for whoever walks up to it
      // (`BaseScene.askAtTheFriendBoard`), not glued onto the marshal's words.
      { name: ARENA_FRIEND_BOARD_NAME, note: 'Raid in a room together', tiles: [ARENA_FRIEND_BOARD], opens: 'friend' as const },
      ...(rail?.things ?? []),
      ...shown.things,
    ],
    sprites: rail?.sprites ?? [],
    icons: shown.icons,
    wallMap: null,
    posters: [],
    pit: true,
    ...(rail ? { people: rail.people } : {}),
  };
}

/**
 * Oak at THE RAID ARENA's rail with the balls he brought (`base/starterTable.ts`):
 * all three, each saying what is in it, while a new game chooses; the one
 * nobody took, once the partner is handed over and BLUE has his.
 */
/**
 * Whether Oak is waiting at THE RAID ARENA's rail: his lab is under the
 * harbour's cloud until his lab wakes (`harbourCloud.ts`), so he keeps to the
 * rail with the ball nobody took, and shows his board from there - until his
 * own parcel is the mission in hand, when he waits at his lab's cloud instead
 * (`keeperAtTheShore`), and there is one of him. Home from THE BOLTHOLE with
 * its key turned, he stood at the rail and at his cloud by the Pokémon Center
 * at once (the captain, 12 Dec 2026). He still meets a raid at the rail when
 * he has somewhere to take the player (`BaseScene.oakTakesYouTo`).
 */
export function oakWaitsAtTheRail(game: Pick<RestoredGame, 'raidProgress'>): boolean {
  return !hasLifted('lab', cloudBanksLifted(game.raidProgress)) && !oakWaitsAtHisCloud(game);
}

/** Whether the keeper waiting at the next cloud's edge is Oak himself, with his own parcel (`bankMissions.ts`). */
export function oakWaitsAtHisCloud(game: Pick<RestoredGame, 'raidProgress'>): boolean {
  return keeperAtTheShore(game.raidProgress)?.errand.speaker === 'prof-oak';
}

function oakAtTheRailOf(
  game: RestoredGame,
  choosing: boolean,
): { readonly things: readonly RoomThing[]; readonly sprites: readonly RoomSprite[]; readonly people: readonly RoomPerson[] } {
  // On the gate's sill while there is one to choose, and off it from then on, so
  // the way in is clear: the one nobody took goes home with him, to his table.
  const balls: readonly StarterSpeciesId[] = choosing ? STARTER_SPECIES.map(({ id }) => id) : [];
  // Spoken to once the partner is handed over: while there is one to choose,
  // he only says to choose (`BaseScene.chooseAt`). Before the first raid he
  // sends them over; after it, with his lab still under the cloud, he says so
  // and shows what is on his board, which is the lab's whole errand.
  // While a mission is open, he reminds them of it instead, in one line of his
  // own (the captain, 1 Dec 2026: "my mind wandered and I've forgotten what to
  // do ... just a one-liner if you speak to Oak again").
  const open = missionAskedFor(game.raidProgress);
  // Nobody can jump: Joy first, whatever else is open.
  const kept = game.stash.listPokemon();
  const allFainted = kept.length > 0 && kept.every((stored) => stored.pokemon.isFainted);
  // His board is shown as he is spoken to, so it is the board as it stands then:
  // the first THREE POSTS it pins up comes with his words on his signposts, once
  // (`labBoard.ts`, `oakBeforeHisBoard`).
  // With his lab awake he is only here to show them the first gym
  // (`base/firstGym.ts`), and his board is on his own wall.
  const readsBoard = !isPidgeyRaid(game.raidProgress) && !allFainted && !open && raidsDeployed(game.raidProgress) > 0 && !hasLifted('lab', cloudBanksLifted(game.raidProgress));
  // Out for a PIDGEY there is nothing else he says: nor may he send anybody to JOY, whom nobody has met.
  const wantsAPidgey = isPidgeyRaid(game.raidProgress);
  const lines = wantsAPidgey
    ? [OAK_WANTS_A_PIDGEY]
    : allFainted
    ? [OAK_SEE_JOY]
    : open
      ? [oakSays(oakRemindsOf(open.errand, game.stash.itemCount(open.errand.itemId) > 0))]
      : readsBoard
        ? [OAK_WAITS_FOR_HIS_LAB]
        : [OAK_OVER_YOU_GO];
  const oak: readonly RoomThing[] = choosing
    ? []
    : [{ name: 'PROF. OAK', note: '', tiles: [OAK_AT_THE_RAIL], lines, ...(readsBoard ? { reads: 'board' as const } : {}), quiet: true }];
  return {
    things: [...oak, ...balls.map((starter): RoomThing => {
      const species = getStarterSpecies(starter);
      // Quiet, because what it would say is what the preview says as it is looked at.
      return { name: species.name.toUpperCase(), note: typeWords(species), tiles: ballTiles(starter), starter, quiet: true };
    })],
    sprites: balls.map((starter) => ({ piece: 'ball.one', ...ballTile(starter) })),
    people: [{ id: 'prof-oak', design: 'prof-oak', tile: OAK_AT_THE_RAIL, facing: 'left' }],
  };
}

/**
 * One room of the player's house: the room as the house draws it, then the
 * player's furniture standing in it (`home/arrangement.ts`), then whatever the
 * time of year puts out, if the furniture has left it room.
 */
function buildHome(room: BaseRoom, id: HomeRoomId, drawn: Drawn, game: RestoredGame, now: Date): BuiltRoom {
  const plans = homeFloorPlans(game, now);
  const house = arrangeHouse(plans, homeLayoutOf(game.raidProgress), ownedFurniture(game));
  const placed = house.filter((piece) => piece.room === id);
  const plan = plans[id];
  const things = [...drawn.things];
  const { seasonal } = drawn;
  if (seasonal) {
    const art = ROOM_PROPS[seasonal.prop];
    const tiles = Array.from({ length: art.width * art.height }, (_cell, index) => ({
      x: seasonal.at.x + (index % art.width),
      y: seasonal.at.y + Math.floor(index / art.width),
    }));
    const taken = new Set(placed.flatMap(pieceTiles).map((tile) => `${tile.x},${tile.y}`));
    if (!tiles.some((tile) => taken.has(`${tile.x},${tile.y}`)) && blockedBy(plan, placed, [], tiles) === null) {
      drawn.sketch.plant(seasonal.at.x, seasonal.at.y, seasonal.prop);
      things.unshift(seasonal.thing);
    }
  }
  const layers = buildMapLayers(drawn.sketch, drawn.catalogue);
  const collision = layers.collision.map((row) => [...row]);
  for (const tile of placed.flatMap(furnitureSolids)) {
    collision[tile.y][tile.x] = true;
  }
  // What answers is what is faced, which is something solid: the table rather
  // than its rug, a desk but not a chair you would sit in. The top of a stack
  // answers first - a doll on a desk is the doll.
  const order = { small: 0, standing: 1, floor: 2 } as const;
  const furniture: RoomThing[] = [...placed]
    .sort((a, b) => order[a.definition.layer] - order[b.definition.layer])
    .filter((piece) => furnitureSolids(piece).length > 0)
    .map((piece): RoomThing =>
      // THE CHEST is the player's storage and is named like the house's own
      // things are, not quietly like an ornament: it is the one piece a player
      // has to find.
      piece.definition.opens === 'chest'
        ? { name: piece.definition.name, note: piece.definition.line, tiles: furnitureSolids(piece), opens: 'chest' }
        : {
            name: piece.definition.name,
            note: '',
            tiles: furnitureSolids(piece),
            lines: [piece.definition.line],
            quiet: true,
          },
    );
  const shown = errandsOnShow(room, game);
  return {
    room,
    sources: drawn.catalogue.sources,
    layers,
    collision,
    things: [...things, ...shown.things, ...furniture],
    sprites: drawn.sprites,
    icons: shown.icons,
    wallMap: drawn.wallMap ?? null,
    posters: drawn.posters ?? [],
    home: { plan, placed, house },
  };
}

/** Both floors of the house, as furniture finds them: built bare and read off. */
export function homeFloorPlans(game: RestoredGame, now: Date = new Date()): Readonly<Record<HomeRoomId, FloorPlan>> {
  const plan = (id: HomeRoomId): FloorPlan => {
    const room = roomNamed(id);
    if (!room) {
      throw new Error(`no room ${id}`);
    }
    return floorPlan(room, id, DRAWERS[id](room, game, now));
  };
  return { bolthole: plan('bolthole'), 'bolthole-upstairs': plan('bolthole-upstairs') };
}

/**
 * What a floor of the house offers furniture, read off it as the house draws
 * it: what is solid, which floor has nothing of the house drawn on it, the
 * mats, and the tiles everything that answers can be spoken to from.
 */
function floorPlan(room: BaseRoom, id: HomeRoomId, drawn: Drawn): FloorPlan {
  const layers = buildMapLayers(drawn.sketch, drawn.catalogue);
  const blocked = layers.collision;
  const drawnOn = new Set(
    propTiles(drawn.sketch.props().filter((prop) => prop.name !== 'homeShade')).map((tile) => `${tile.x},${tile.y}`),
  );
  const bare = blocked.map((row, y) => row.map((solid, x) => !solid && !drawnOn.has(`${x},${y}`)));
  const open = (tile: GridPosition): boolean => blocked[tile.y]?.[tile.x] === false;
  return {
    room: id,
    width: room.width,
    height: room.height,
    blocked,
    bare,
    ways: [...(room.mat ? [room.mat] : []), ...room.stairs.map((stair) => stair.tile)],
    mustReach: drawn.things.map((thing) => ({
      name: thing.name,
      from: thing.tiles.flatMap((tile) =>
        open(tile)
          ? [tile]
          : [
              { x: tile.x, y: tile.y + 1 },
              { x: tile.x, y: tile.y - 1 },
              { x: tile.x - 1, y: tile.y },
              { x: tile.x + 1, y: tile.y },
            ].filter(open),
      ),
    })),
  };
}

/** The props a room plants, by name - for the render tool and the tests. */
export function roomPropArt(name: RoomPropName): PropDefinition {
  return ROOM_PROPS[name];
}

/** Whether a tile is one the keeper serves from: facing them, or facing their counter. */
export function servesFrom(room: BaseRoom, facing: GridPosition): boolean {
  if (!room.keeper) {
    return false;
  }
  if (facing.x === room.keeper.position.x && facing.y === room.keeper.position.y) {
    return true;
  }
  return room.counter.some((tile) => tile.x === facing.x && tile.y === facing.y);
}
