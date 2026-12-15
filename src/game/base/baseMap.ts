import type { GridPosition } from '../movement/gridMovement';
import { MapSketch, type PlantedProp } from '../world/mapGrid';
import { buildMapLayers, type MapLayers } from '../world/tiles';
import type { Material } from '../world/tileset/materials';
import { BASE_TILESET, type BasePropName } from './baseTileset';
import { BASE_DOORS } from './doors';
import { everyPlaceFilled, standingFixtures, type BaseFixture, type FixturePlaces } from './fixtures';
import { HARBOUR_LANDMARKS } from './landmarks';
import { START_X as DERBY_START_X } from '../minigames/derbyLevels';

/**
 * THE HARBOUR - the one map in the game nobody is hunting you on.
 *
 * (Every building on it can be walked into: see `rooms.ts`.)
 *
 * The lobby used to be a list of four cards. This is the same places as a
 * town you walk around: the Raid Arena for the raid, Oak's Lab for the board
 * of work and the wall map, the Pokémon Center for the team, Brock's Workshop
 * for the base, and the quay where Bill takes what you dragged home.
 *
 * It was a tight yard with every door seven steps from the spawn, and the
 * captain asked for room (2026-10-23: "more open space, all the pathways need
 * to be a bit wider"), so it was redrawn wider: two tiles of lawn between
 * every pair of buildings and a yard five rows deep. Then THE RAID ARENA, the
 * one door every raid goes through, left its forecourt by the jetty for the
 * middle of the harbour (30 Nov 2026): a colosseum at the top of FOSSIL
 * AVENUE, its tunnel on the line of HARBOUR SQUARE's fountain, the long pier
 * and the S.S. Anne, with Oak's Lab and Brock's Workshop where it stood. The
 * harbour grew 24 rows north for it. What is held short is the walk taken
 * every raid (`baseMap.test.ts`): the Arena from where a visit opens, on its
 * avenue, and Bill from the boat. What you build stands in the clearing
 * behind Oak's and Brock's, the mast beside the house and the lockers and the
 * lamp house on the quay.
 *
 * It is not a `WorldMapId`. A raid map carries a hunter, a clock, wildlife,
 * loot, districts, gates and a density budget, and every one of those is a rule
 * the base would have to be excused from; keeping it out of that union is what
 * lets `mapStructure.testkit.ts` go on meaning what it means. What it does share
 * is the drawing: the same `MapSketch`, the same catalogue, the same
 * `buildMapLayers`, so the base is the same art in the same hand.
 *
 * Why not Pallet Town: Pallet Town is a map you deploy *into*, and a base of
 * that name would have the player dropping into Pallet Town from Pallet Town.
 */

export const BASE_MAP_WIDTH = 130;
export const BASE_MAP_HEIGHT = 58;

/** What the screens call this place, on the way out of every one of them. */
export const BASE_PLACE_NAME = 'The Harbour';

/**
 * Where the player stands when they walk in off the title screen: on FOSSIL
 * AVENUE's runner between the fire bowls at its head, facing THE RAID ARENA's
 * tunnel five steps up, with the colosseum, its two AERODACTYL and the
 * statues half way down all in the window. The Arena is the middle of the
 * harbour and the one door every raid goes through, so it is the first thing
 * a visit looks at.
 */
export const BASE_SPAWN: GridPosition = { x: 28, y: 21 };

/**
 * The head of the jetty the Seagallop ties up to, facing up the quay: the
 * harbour's other end from the Arena, beside Bill, and the second place the
 * yard's walks are measured from. A raid used to come home here; every raid
 * comes home to the Arena's rim now (`homeAfterRaid`).
 */
export const BASE_LANDING: GridPosition = { x: 12, y: 43 };

/** Something on a post that says something when faced: a board, a house's sign. */
export interface BaseSign {
  readonly x: number;
  readonly y: number;
  readonly lines: readonly string[];
  /**
   * A sign that is a way to knock on somebody else's door: read while the
   * shared harbour is up (`harbour/`), it asks whose, and the player picks
   * from every house in the harbour (`ui/KnockOverlay.ts`). Its `lines` are
   * what it says when there is no harbour to knock in.
   */
  readonly knocks?: true;
}

/**
 * The harbour's own board, on the quay where the boat ties up, because that is
 * where a player who has just come home is standing.
 */
export const NOTICE_BOARD: BaseSign = {
  x: 18,
  y: 41,
  lines: [
    `${BASE_PLACE_NAME.toUpperCase()} - what the raids are run out of.`,
    'Every raid starts at the RAID ARENA, at the top of FOSSIL AVENUE: jump in from the rim, and ride home to it. OAK keeps the board of work. JOY patches the team up. BROCK builds onto the base, and BILL takes what you drag home.',
    'THE BOLTHOLE, at the end of the row, is yours. Past it, the DAY-CARE MAN raises one Pokémon while you raid.',
    'Past THE GREEN, THE PROMENADE: the GAME CORNER on PIER SQUARE pays TICKETS for POKéMON JUMP and BERRY PICKING, the FIELD-MOVE COURSE out on THE POINT pays them for a quick time, and the PRIZE WINDOW takes them.',
  ],
};

/**
 * The sign at THE BOLTHOLE's front, against the west side of the house, and
 * the way to knock on another player's door: everybody's house is behind this
 * one door, so this one sign is outside every door in the harbour. It is read
 * from KEEPERS' ROW below it, and stands off it: on the row it narrowed the
 * street everybody walks to one tile. (East of the house is the garden, which
 * needs every tile it has for six Pokémon.)
 */
export const HOME_SIGN: BaseSign = {
  x: 35,
  y: 35,
  lines: ['THE BOLTHOLE', 'Home. Nobody hunts you here.'],
  knocks: true,
};

/**
 * The sign on THE GREEN, the lawn past the Day-Care that the harbour grew by
 * when it became the one everybody who plays walks (`harbour/`): somewhere to
 * stand about that is nobody's door.
 */
export const GREEN_SIGN: BaseSign = {
  x: 53,
  y: 35,
  lines: ['THE GREEN', 'Everybody in Pallet Town comes home to this harbour. Stand about - somebody always turns up.'],
};

/**
 * FOSSIL AVENUE, the walk up to THE RAID ARENA's tunnel: its red runner (the
 * first and last row it runs on, the foot fringed) and the fire bowls either
 * side of it at its head, under the statues half way down and at its foot. Its statues - an AERODACTYL either side of
 * the tunnel, OMASTAR and KABUTOPS half way down - are drawn as one with the
 * colosseum, THE RAID ARENA's own building, which stands with the doors
 * (`doors.ts`).
 */
export const ARENA_RUNNER = { x: 27, from: 17, to: 35 } as const;

export const FIRE_BOWLS: readonly GridPosition[] = [
  { x: 25, y: 21 },
  { x: 31, y: 21 },
  { x: 25, y: 28 },
  { x: 31, y: 28 },
  { x: 25, y: 35 },
  { x: 31, y: 35 },
];

/** On the wharf at the head of the long pier, west of its bollards. */
export const PIER_SIGN: BaseSign = {
  x: 24,
  y: 44,
  lines: ['THE LONG PIER', 'The S.S. ANNE lies at the end of it. Nobody aboard has said when she sails.'],
};

/**
 * At the top of THE COVE's beach, past the boutique, above where the fishing
 * jetty goes out - and two tiles clear of the derby's west line (x 55), where
 * eight riders line up on the sand.
 */
export const COVE_SIGN: BaseSign = {
  x: 57,
  y: 41,
  lines: ['THE COVE', 'Sand, rocks and a jetty to fish off. The ANGLER on the end of it lends his rod.'],
};

/** Where the breakwater leaves the cove's beach. */
export const BREAKWATER_SIGN: BaseSign = {
  x: 58,
  y: 44,
  lines: [
    'THE BREAKWATER',
    'It keeps the sea out of the harbour. The light at its head is BROCK\u2019s to build.',
  ],
};

/**
 * At the west end of THE PROMENADE, where the stone walk starts: against THE
 * BATTLE ARENA's corner, at the foot of the hedge between it and the DERBY's
 * board, and read from the walk. On the lawn over THE COVE it stood on the
 * line the derby's riders come up from the sand by.
 */
export const PROMENADE_SIGN: BaseSign = {
  x: 64,
  y: 35,
  lines: [
    'THE PROMENADE',
    // One box: the four-box directory of five places is left to each place's own sign (the harbour critic tour).
    'Races here, games on PIER SQUARE, digging on the beach, fishing off the pier, a course on THE POINT.',
  ],
};

/**
 * At PIER SQUARE's west corner, read from the walk: the square's middle is
 * the arcade door's line down to the pier, and nothing stands on it.
 */
export const GAME_CORNER_SIGN: BaseSign = {
  x: 80,
  y: 35,
  lines: [
    'THE GAME CORNER',
    'POKéMON JUMP and BERRY PICKING inside - bring your best jumpers, and a DODUO or DODRIO. TICKETS are kept at home and spent at the PRIZE WINDOW next door.',
  ],
};

/** On THE GARDENS' lawn beside the gravel path up to the bandstand. */
export const GARDENS_SIGN: BaseSign = {
  x: 103,
  y: 35,
  // No band plays, on any day (the harbour critic tour, 26 Nov 2026).
  lines: ['THE GARDENS', 'Sit a while. Mind the beds.'],
};

/**
 * THE POINT's coin telescope. It stood as a sign that answered "nothing on it"
 * (the harbour critic tour, 26 Nov 2026); faced now, it is looked through, out
 * over the sea and what lives in it (`seaTelescope.ts`, `BaseScene.lookOutToSea`),
 * so its lines are never said. It stays a sign so the yard keeps the walk behind
 * it clear as it does for every other. Its post is drawn by
 * `map.plant(..., 'coinTelescope')`, on the lookout's paving between the benches
 * with the rail running unbroken in front of it, and it is looked through from
 * the walk behind it.
 */
export const COIN_TELESCOPE: BaseSign = {
  x: 120,
  y: 39,
  lines: ['THE COIN TELESCOPE'],
};

/** At the pleasure pier's gate, on PIER SQUARE's foot against its rail, beside the way on. */
export const PLEASURE_PIER_SIGN: BaseSign = {
  x: 81,
  y: 39,
  // Kanto has no gull to mind; the FISHING DERBY is off its end.
  lines: ['THE PLEASURE PIER', 'Out over the sea. The big ones bite off the end.'],
};

/**
 * The bench over THE COVE, by its top-left: three tiles wide and two deep, its
 * back to the path and a row of lawn between it and the sand. West of it two
 * columns of lawn are left clear from the path down to the sand, beside the
 * boutique's wall: the way to THE COVE and its jetty.
 */
export const BENCH = { x: 56, y: 38 } as const;

/**
 * The rowing boats tied up along the quay, each against a wall: two in the
 * corner between the raid jetty and the wharf, and four along the quay under
 * the fish stall and the boutique. They ride the swell as the ships do
 * (`floatingBoats.ts`, each on a swell of its own), which the one pulled up on
 * the sand past the pleasure pier does not.
 */
export const MOORED_ROWING_BOATS: readonly PlantedProp<BasePropName>[] = [
  { name: 'rowBoatBlue', x: 16, y: 44 },
  { name: 'rowBoatRed', x: 20, y: 45 },
  { name: 'rowBoatRed', x: 38, y: 45 },
  { name: 'rowBoatBlue', x: 43, y: 45 },
  { name: 'rowBoatGreen', x: 47, y: 45 },
  { name: 'rowBoatBlue', x: 52, y: 45 },
];

/** Where THE BATTLE ARENA stands (`doors.ts` says it, beside its door). */
export { BATTLE_ARENA_LOT } from './doors';

/** The fish stall's lean-to, against the warehouses' wall between their two doors (`plantQuay`). */
const FISH_STALL: GridPosition = { x: 38, y: 42 };

/** A place the town map board names, and the tiles that must all be out of the harbour's cloud before it does. */
interface BoardPlace {
  readonly name: string;
  readonly at: readonly GridPosition[];
}

/** One way off HARBOUR SQUARE as the board reads it: the places along it, said as one sentence. */
interface BoardWay {
  readonly places: readonly BoardPlace[];
  readonly say: (names: string, many: boolean) => string;
}

const doorstepOf = (id: string): GridPosition => {
  const door = BASE_DOORS.find((each) => each.id === id);
  if (!door) throw new Error(`No door ${id} for the town map board.`);
  return door.returnTo;
};
const landmarkAt = (id: string): GridPosition => {
  const landmark = HARBOUR_LANDMARKS.find((each) => each.id === id);
  if (!landmark) throw new Error(`No landmark ${id} for the town map board.`);
  return landmark.at;
};
const place = (name: string, ...at: GridPosition[]): BoardPlace => ({ name, at });

/**
 * The board's ways, in the order it reads them. THE RAID ARENA stands out of
 * every cloud, so the first is always said.
 */
const BOARD_WAYS: readonly BoardWay[] = [
  { places: [place('THE RAID ARENA')], say: (names) => `${names} is north, up FOSSIL AVENUE.` },
  {
    places: [place('JOY', doorstepOf('pokemon-centre')), place('THE BOLTHOLE', doorstepOf('bolthole'))],
    say: (names, many) => `${names} ${many ? 'are' : 'is'} along KEEPERS\u2019 ROW.`,
  },
  {
    places: [
      place('OAK', doorstepOf('oaks-lab')),
      place('BROCK', doorstepOf('brocks-workshop')),
      place('BILL', doorstepOf('bills-cottage')),
      place('the SEAGALLOP', landmarkAt('seagallop')),
    ],
    say: (names, many) => `${names} ${many ? 'are' : 'is'} west, on THE QUAY.`,
  },
  {
    places: [place('THE LONG PIER out to the S.S. ANNE', PIER_SIGN, landmarkAt('ss-anne'))],
    say: (names) => `South through the lamps: ${names}.`,
  },
  {
    places: [
      place('the fish stall', FISH_STALL),
      place('the warehouses', landmarkAt('warehouses')),
      place('THE HARBOUR BOUTIQUE', doorstepOf('boutique')),
      place('THE COVE', COVE_SIGN),
    ],
    say: (names) => `East along THE DOCKS: ${names}.`,
  },
  {
    places: [place('THE GREEN', GREEN_SIGN), place('THE GREAT LIBRARY', doorstepOf('great-library'))],
    say: (names, many) => `${names} ${many ? 'are' : 'is'} past THE BOLTHOLE.`,
  },
  {
    places: [
      place('the BATTLE ARENA', doorstepOf('battle-arena')),
      place('PIER SQUARE with the GAME CORNER and the PLEASURE PIER', doorstepOf('game-corner'), PLEASURE_PIER_SIGN),
      place('THE GARDENS', GARDENS_SIGN),
      place('the FIELD-MOVE COURSE out on THE POINT', landmarkAt('field-course')),
    ],
    say: (names) => `Past THE GREEN, THE PROMENADE runs round the bay: ${names}.`,
  },
];

/** "A", "A and B", "A, B and C", as the board lists. */
const listed = (names: readonly string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/**
 * What the town map board says, naming only the places the cloud is off
 * (`isOpen` answers for a tile): what the player can walk to today. It read
 * twenty places in four boxes while all but three lay under the cloud, and
 * three of five first-hour players kept one fact of it or none (the usability
 * re-test, 15 Dec 2026). The harbour grows on it as the cloud goes.
 */
export function squareMapLines(isOpen: (tile: GridPosition) => boolean): readonly string[] {
  const sentences = BOARD_WAYS.flatMap((way) => {
    const names = way.places.filter((each) => each.at.every(isOpen)).map((each) => each.name);
    return names.length > 0 ? [way.say(listed(names), names.length > 1)] : [];
  });
  return ['HARBOUR SQUARE - a map of THE HARBOUR.', sentences.join(' ')];
}

/** FireRed's town map board, at the corner of HARBOUR SQUARE: where everything is. Its `lines` are the whole town's; read, it names what is out of the cloud (`squareMapLines`). */
export const SQUARE_MAP: BaseSign = {
  x: 22,
  y: 38,
  lines: squareMapLines(() => true),
};

export const BASE_SIGNS: readonly BaseSign[] = [
  PROMENADE_SIGN,
  GAME_CORNER_SIGN,
  PLEASURE_PIER_SIGN,
  GARDENS_SIGN,
  COIN_TELESCOPE,
  BREAKWATER_SIGN,
  NOTICE_BOARD,
  HOME_SIGN,
  GREEN_SIGN,
  PIER_SIGN,
  COVE_SIGN,
  SQUARE_MAP,
];

/**
 * Every flower in the harbour, bed by bed: FireRed's red flowers, planted where
 * somebody would plant them and nowhere a walker's line runs. They stood on
 * KEEPERS' ROW's gravel once - eight of them, across both rows of the path -
 * and the lawn grew more wherever a hash fell, half under a roof or a board
 * (the owner, 14 Nov 2026: "there's flowers on the path and stuff").
 * `harbourLooks.test.ts` holds every one to lawn, clear of every way and of
 * everything that stands over it.
 */
export const FLOWER_BEDS: readonly { readonly name: string; readonly tiles: readonly (readonly [number, number])[] }[] = [
  // Under THE BOLTHOLE's window boxes, beside its step.
  { name: 'THE BOLTHOLE’s front garden', tiles: [[38, 35], [39, 35], [40, 35]] },
  // Down the Day-Care's east fence, a border along the west way up to the library.
  { name: 'THE GREEN’s border', tiles: [[53, 31], [53, 32]] },
  // Either side of THE GREAT LIBRARY's step, at the head of THE GREEN.
  { name: 'THE GREAT LIBRARY’s beds', tiles: [[55, 30], [56, 30], [58, 30], [59, 30]] },
  // Either side of THE GARDENS' bandstand.
  { name: 'THE GARDENS’ beds', tiles: [[101, 30], [102, 30], [101, 31], [107, 30], [108, 30], [108, 31]] },
  // Under the two AERODACTYL's plinths at the head of FOSSIL AVENUE, and at
  // the feet of OMASTAR's and KABUTOPS's half way down it.
  { name: 'the west AERODACTYL’s bed', tiles: [[16, 21], [17, 21], [18, 21]] },
  { name: 'the east AERODACTYL’s bed', tiles: [[38, 21], [39, 21], [40, 21]] },
  { name: 'OMASTAR’s bed', tiles: [[19, 28], [20, 28], [21, 28], [22, 28], [23, 28]] },
  { name: 'KABUTOPS’s bed', tiles: [[34, 28], [35, 28], [36, 28], [37, 28]] },
];

export interface BaseMapDefinition {
  readonly width: number;
  readonly height: number;
  readonly layers: MapLayers;
  readonly collision: readonly boolean[][];
  readonly terrain: readonly Material[][];
  /**
   * Everything planted on it, by name and top-left, the wood's trees among
   * them: what `harbourLooks.test.ts` asks about what stands against what.
   */
  readonly planted: readonly PlantedProp<BasePropName>[];
}

/**
 * The picture. One drawn block, so what is reviewed is the map rather than the
 * instructions that would build it.
 *
 * Five bands read from the top: the wood the harbour is cut out of, the grass
 * the keepers' buildings stand on, the trodden path in front of them
 * (KEEPERS' ROW, two tiles wide), the quay front - Bill's cottage, HARBOUR
 * SQUARE and its fountain, the warehouses and THE HARBOUR BOUTIQUE on one
 * building line, their backs to the row and their doors to the water - and
 * the stone quay under them, three tiles deep from the jetty to THE COVE.
 * And the water, which is a harbour rather than a sea's edge because of what
 * is on it (`landmarks.ts`, `plantQuay`): the ferry at the jetty, the wharf
 * the long pier leaves from with the S.S. Anne at the end of it, and rowing
 * boats tied up along the quay wall. The owner asked for this building line
 * (14 Nov 2026: "better building placement ... it looks a little bit
 * sparse"): the warehouses stood two rows lower with a dead lawn behind them
 * and the boutique was set into the trees at the top of THE GREEN, so the
 * quay had no front and the row had one side. The three tiles of quay under the
 * pier's awning are ground the awning is walked under, because a canopy cell
 * leaves the ground to decide whether it is walked. Earth for the yard and stone for the quay because
 * the two have to tell each other apart at a glance - paving on this sheet is a
 * flat pale slab with nothing in it, and a yard drawn in it read as a blank
 * grey rectangle across the middle of the base. `t` is a tree, and every one of
 * them stands inside the wood so that no crown hangs over ground anybody can
 * stand on. The first row of them stands three rows down rather than two: the
 * top of a crown is drawn in the row above its tree (`PropDefinition.brim`),
 * and a tree any higher has the edge of the map slice it flat.
 *
 * Past THE BOLTHOLE's garden the lawn carries on east to the DAY-CARE: `F` is
 * its fence, a ring round the patch of grass the Pokemon left there walks
 * about in (`dayCarePen.ts`).
 */
function sketchBase(fixtures: readonly BaseFixture[]): MapSketch<BasePropName> {
  const map = new MapSketch<BasePropName>({
    width: BASE_MAP_WIDTH,
    height: BASE_MAP_HEIGHT,
    fill: '.',
    stamps: {
      t: {
        prop: 'tree',
        anchor: [1, 2],
        ground: '.',
        bare: 'T',
        blocks: [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0]],
      },
    },
  });

  map.draw(0, 0, [
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTtTTTtTTTtTTTtTTTtTTTT...........TTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTT',
    'TTTTTTTTTTTTTTTTTTTT.................TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTTT.....................TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTtTTtTTtTTtTTtTT.......................TtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtT',
    'TTTTTTTTTTTTTTTTT.......................TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTTT.......................TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTtTTTtTTTtTTTtTT.......................TTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTT',
    'TTTTTTTTTTTTTTTTT.......................TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTT...........................TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTtTTtTTtTTtTTTT.........................TTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtT',
    'TTTTTTTTTTTTTTTT.........................TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTTTT.........................TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTtTTTtTTTtTTTtT.........................TtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTT',
    'TTTTTTTTTTTTTTTTT.......................TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTT.....MMMMMMMMMMMMMMMMMMM.....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTtTTtTTtTTtTT.....MMMMMMMMMMMMMMMMMMM.....TtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtTTtT',
    'TTTTTTTTTTTTTT.....MMMMMMMMMMMMMMMMMMM.....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTT.....MMMMMMMMMMMMMMMMMMM.....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTtTTTtTTTtTTT............MMMMM............TTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTTtTTT',
    'TTTTTTTTTTTTTT............MMMMM............TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTT............MMMMM............TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTT............MMMMM............TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTT............MMMMM............TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTTTTTTTTTTTTT............MMMMM............TTTTTTTTTTTT.....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'TTt.......................MMMMM............TtTTtTTtTTTT.....TTTtTTtTTTTTtTTtTTTTT................TtTTtTTTTTtTTtTTTTTtTTtTTTTTtTTtT',
    'TTT.......................MMMMM............TTTTTTTTTTTT.....TTTTT............TTTT............TTT.TTTT........TTTTTT.........TTTTTT',
    'TTT.......................MMMMM............TTTTTTTTTTTT.....TTTTT............TTTT................TTTT...........T.......FFFFFFTTTT',
    'TtT.......................MMMMM............TTTTTTtTTTT.......TTTT............TtTT.............t..TT...........t.T.......F####FTTTT',
    'TTT.......................MMMMM................FFFFFF........................TTTT................TT.............T.......F####FTTTT',
    'TTT.......................MMMMM................F....F........................TTTT.......MMMM.....TT.............TTT..vvvF####FTTTT',
    'TtT.......................MMMMM................F....F..............MMMMMMM...TTTMMMMMMMMMMMMMMMM.TT.....vv...........vv.F####FTtTT',
    'TTT.......................MMMMM................F....F.............MMMMMMMMM..TTTMMMMMMMMMMMMMMMM........vv.......t...vv.F##WWFTTTT',
    'TTT.......................MMMMM................FFFFFF.............MMMMMMMMM..TTTMMMMMMMMMMMMMMMM........vv...........vv.FFFFFFTTTT',
    'TtTMMMMMMMMMMM,,,,,,,,,,,,MMMMM,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM...TTT',
    'TTTMMMMMMMMMMM,,,,,,,,,,,,MMMMM,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM.t.TTT',
    'TTTMMMMMMMMMMM,,,,,,,,MMMMMMMMMMMMMMMMMMMMMMMM,,MMMMM........MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM...TTT',
    'TtTMMMMMMMMMMM,,,,,,,,MMMMMMMMMMMMMMMMMMMMMMMM,,MMMMM........MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMCCCCPPPPPPPCCCTTT',
    'TTTMMMMMMMMMMM,,,,,,,,MMMMMMMMMMMMMMMMMMMMMMMM,,MMMMM........~~~~~~~~~~~~~~~~~~~~MMMMMMMMMMMMMM~~~~~~~~~~~~~~~~~~CCCWPPPPPPPWCCTTT',
    'WWWMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMddddddd~~~~~~~~~~~~~~~~~~~~~~~___~~~~~~~~~~~~~~~~~~~~~~~~~~CCWWWWWWWWWWWCWWW',
    'WWWMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~___~~~~~~~~~~~~~~~~~~~~~~~~~~WWWWWWWWWWWWWWWWW',
    'WWWMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~___~~~~~~~~~~~~~~~~~~~~~~~~WWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~___~~~~~~~~~~~~~~~~~~~~~~WWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWMMMMMMMMMMMMMMWWWWWWWWWWWWWWWWWWWWWWWMM~~~~~~~~~~~~~~~~~~~~~~~___~~~~~~~~~~~~~WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWMMMMMMMMMMMMMMWWWWWWWWWWWWWWWWWWWWWWWMM~~~~~~~~~~~~~~~~~~~~~~~___~~~WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWMMMWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWW~~~~~~~~~~~~~~~~WW________WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWW~~~~~~WWWWW________WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWWWWWWWWWWWWW___WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWWWWWWWWWWWWW___WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWWWWWWWWW___________WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWWWWWWWWW___________WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMWWWWWWWWWWWWWWWWWWW___________WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMMMMMMMMMMMMMMMMMMMMWWWWWWWWWWWWWWWWWWW___________WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWMMMMMMMMMMMMMMMMMMMMMWWWWWWWWWWWWWWWWWWW___________WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
  ]);

  // The buildings, each with its own doorway cut into it by the base's
  // catalogue: THE RAID ARENA at the top of FOSSIL AVENUE, the keepers on one
  // building line along KEEPERS' ROW and its west end, and Bill's cottage on
  // the quay beside the jetty.
  for (const door of BASE_DOORS) {
    map.plant(door.building.x, door.building.y, door.building.prop);
  }

  // The quay, which is always here: the jetty the boat is tied to, Bill's
  // crates, a post to moor against and the harbour's own board.
  // Two jetties abreast: one is two planks wide, which from above reads as two
  // planks rather than as something a boat ties up to.
  map.plant(11, 43, 'jetty');
  map.plant(13, 43, 'jetty');

  // The waterfront (`landmarks.ts`): the ferry a raid goes out on, tied up
  // beside the jetty; the warehouses on the quay front; Vermilion's long
  // pier running out to the S.S. Anne. The pier stands on HARBOUR SQUARE's
  // own line: its walkway is the three tiles under the fountain and between
  // the square's two lamps, so the ship is at the end of the view from the row.
  map.plant(25, 44, 'shipPier');
  // The wharf the pier leaves from: posts along its edge to tie up to either
  // side of the pier's foot, and one at its west corner. They stood a row
  // further in and one tile nearer the pier, where the corner post and the
  // square's planter shut the quay to a pair between them.
  for (const x of [24, 32, 33]) {
    map.plant(x, 45, 'mooringPost');
  }
  map.plant(22, 44, 'mooringPost');
  // Cargo, each pile against one wall and off every way: two barrels against
  // the warehouses' west gable, where HARBOUR SQUARE's paving runs up to it;
  // a stack of crates on the wharf's east corner, behind the mooring posts,
  // where the dock worker and his Machop stack it; and THE TRADER's stock
  // beside him, against the Center's wall (`plantQuay`). The stacks stood at
  // the warehouses' east end on a corner of lawn, which is the lane down to
  // the docks now.
  map.plant(35, 38, 'barrel');
  map.plant(35, 40, 'barrel');
  map.plant(34, 45, 'crateStack');
  plantQuay(map);
  // THE COVE, past the boutique: a strip of beach under the bench's lawn,
  // with a jetty to fish off and rocks out in the water.
  map.plant(54, 45, 'jetty');
  map.plant(COVE_SIGN.x, COVE_SIGN.y, 'homeSign');
  map.plant(BREAKWATER_SIGN.x, BREAKWATER_SIGN.y, 'homeSign');
  map.plant(PIER_SIGN.x, PIER_SIGN.y, 'homeSign');
  map.plant(52, 51, 'wetRock');
  map.plant(49, 48, 'wetRock');
  for (const landmark of HARBOUR_LANDMARKS) {
    for (const prop of landmark.props) {
      map.plant(prop.x, prop.y, prop.name);
    }
  }
  map.plant(NOTICE_BOARD.x, NOTICE_BOARD.y, 'noticeBoard');

  // Crates on the corner of the quay, off the boats and waiting for the
  // warehouses (`harbourLife.ts` has the porter minding them). Where THE RAID
  // ARENA's statues stood, a lamp either side of the line of the lane between
  // Oak's Lab and Brock's Workshop, off the way from each door to the jetty;
  // the yard's other corner is a barrel and a cottage.
  map.plant(3, 40, 'crateStack');
  map.plant(6, 39, 'promenadeLamp');
  map.plant(9, 39, 'promenadeLamp');
  // What Bill keeps by his own wall is one barrel, a tile clear of the
  // lamp and off the quay's row below it, which is the pair's way from the
  // jetty up to Brock's: enough to say at a glance that this is where things
  // are traded, and small enough to leave the yard's corner open.
  map.plant(12, 39, 'barrel');

  // FOSSIL AVENUE, from THE RAID ARENA's tunnel down to HARBOUR SQUARE, on
  // the line of the square's fountain, the long pier and the S.S. Anne: the
  // red runner the whole way and a fire bowl either side of its head and its
  // foot. Its statues are the Arena's own building, planted with the doors.
  for (let y = ARENA_RUNNER.from; y < ARENA_RUNNER.to; y += 1) map.plant(ARENA_RUNNER.x, y, 'arenaRunner');
  map.plant(ARENA_RUNNER.x, ARENA_RUNNER.to, 'arenaRunnerFoot');
  for (const bowl of FIRE_BOWLS) map.plant(bowl.x, bowl.y, 'fireBowl');

  // THE BOLTHOLE's sign beside the path to its step, and the harbour's flower
  // beds, each where it belongs (`FLOWER_BEDS`).
  map.plant(HOME_SIGN.x, HOME_SIGN.y, 'homeSign');
  for (const bed of FLOWER_BEDS) {
    for (const [x, y] of bed.tiles) {
      map.plant(x, y, 'gardenFlowers');
    }
  }

  // HARBOUR SQUARE, in the middle of the quay front: a paved square round a
  // fountain, with the keepers' path along the top of it, the warehouses'
  // gable closing its east side and the quay along the bottom, so it is
  // crossed on the way to everything (`plantQuay` lights its way out).
  map.plant(27, 38, 'stoneFountain');
  map.plant(SQUARE_MAP.x, SQUARE_MAP.y, 'townMap');

  // THE GREEN, past the Day-Care: THE GREAT LIBRARY at its head with a
  // fountain on its door's own line, two rows of lawn between them, a way up
  // either side of the fountain and its sign at the foot. The library shared
  // the top of the lawn with the boutique and stood behind the DERBY's board;
  // the wood is closed behind the board now. KEEPERS' ROW's gravel runs on
  // under THE GREEN to THE PROMENADE's stone, the straight way east, and
  // nothing stands on it. The bench is on the lawn south of the row, over
  // THE COVE's sand, with the jetty and the bay in front of it.
  map.plant(56, 32, 'roundFountain');
  map.plant(BENCH.x, BENCH.y, 'bench');
  map.plant(GREEN_SIGN.x, GREEN_SIGN.y, 'homeSign');

  plantPromenade(map);

  // And what the player has built. Planted last, so a fixture is the last word
  // on its own tiles exactly as a landmark is on a raid map.
  for (const fixture of fixtures) {
    for (const prop of fixture.props) {
      map.plant(prop.x, prop.y, prop.name);
    }
  }

  return map;
}

/**
 * What makes the quay a working one, and the harbour full (the owner, 14 Nov
 * 2026: "it looks a little bit sparse"): the things a harbour has standing
 * about on it, each against an edge - a wall, the water, a kerb - and none of
 * them on a way (`harbourWalkable.test.ts` walks every way two abreast,
 * `harbourLooks.test.ts` holds how full it is). The quay's own things are
 * drawn for it (`scripts/draw-promenade.mjs`, "The quay").
 */
function plantQuay(map: MapSketch<BasePropName>): void {
  // HARBOUR SQUARE's south side: a planter and a lamp either side of the way
  // out onto the quay, three tiles wide under the fountain, with the long
  // pier straight ahead. A pair walks the quay below them; either side of
  // the planters the square is open to it.
  map.plant(24, 41, 'troughBlue');
  map.plant(26, 41, 'promenadeLamp');
  map.plant(30, 41, 'promenadeLamp');
  map.plant(31, 41, 'troughBlue');
  // The fish stall, a lean-to against the warehouses' wall between their two
  // doors, with the catch on ice and a net hung out to dry beside the second
  // door (`harbourLife.ts` has the fishmonger and the Meowth). Each takes one
  // row of the quay (`promenadeLeanTo`), so the two rows along the water are
  // the way from the jetty to THE COVE.
  map.plant(FISH_STALL.x, FISH_STALL.y, 'fishStall');
  map.plant(43, 42, 'fishCrate');
  map.plant(44, 42, 'netRack');
  // The boutique's front: a planter under its window and a lamp at the end
  // of it. The tile west of its step is left open: with a lamp there the
  // step had one way off it, and a regular knocking at the door was shut in
  // by the next one to walk up (`harbourRegulars.test.ts`).
  map.plant(50, 42, 'troughRed');
  map.plant(52, 42, 'promenadeLamp');
  // Rowing boats, each tied up against a wall (`MOORED_ROWING_BOATS`), and
  // one pulled up on the sand past the pleasure pier.
  for (const boat of MOORED_ROWING_BOATS) {
    map.plant(boat.x, boat.y, boat.name);
  }
  map.plant(61, 41, 'rowBoatBlue');
  map.plant(62, 43, 'ropeCoil');
  // Gear at the water's edge: lobster pots on the corner of the quay, an
  // anchor on the wharf's, and a coil of rope where the Seagallop ties up.
  map.plant(21, 43, 'lobsterPots');
  map.plant(22, 46, 'anchor');
  map.plant(8, 43, 'ropeCoil');
  // THE TRADER's stock, against the Center's west wall beside where he
  // stands: the crates and the sack from the warehouses' end and a barrel.
  // The lawn's two columns beside BROCK'S WORKSHOP are left clear to reach him.
  map.plant(15, 31, 'crateStack');
  map.plant(16, 33, 'sack');
  map.plant(16, 34, 'barrel');
}

/**
 * THE PROMENADE, past THE GREEN: a seaside front round a bay, walked from the
 * town end to the wild end in four places, each about a screen wide and each
 * with one thing you would name it by (the owner, 25 Nov 2026: "more spread
 * out and beautiful, and more like a human would make it. Make it make
 * sense"; `docs/screens/promenade-bay/`).
 *
 * - **The sport end**, nearest the town: the DERBY's gantry over the race's
 *   chequered start line, and THE BATTLE ARENA set back on a forecourt where
 *   a crowd would wait, with its colours either side of the door.
 * - **PIER SQUARE**, the heart: THE GAME CORNER and its prize window across
 *   the head of the square, the pleasure pier leaving from its foot on the
 *   arcade door's own line, so the view out of the arcade runs down the pier
 *   to the FISHING DERBY's board, and the ice cream where the crowd is.
 * - **THE GARDENS**, the quiet middle: a bandstand on a lawn up a gravel path,
 *   benches round it, and the beach huts on the sand against the walk's rail.
 * - **THE POINT**, the wild end: the walk climbs off the stone onto a grassy
 *   point with THE FIELD-MOVE COURSE's gate and its ground fenced off beside
 *   it, a lookout bench over the sea, and the rocks below, where the tide
 *   leaves what it brings in.
 *
 * The beach is a bay: widest under the sport end, narrowing past the pier to
 * the cove of rocks under the point. The walk is stone three wide the whole
 * way, railed along its sea edge with the sand below, and a pair walks its
 * two landward rows with nothing on them.
 */
/**
 * What stands along the walk's seaward edge (row 14), by x: never across
 * the DERBY's way up from the sand (x 69), the pier's gate under its arch
 * (84-87) or the end of the walk at THE POINT. On the walk's landward row
 * they stood across a pair's way up to every door north of it.
 */
const KERB: readonly (readonly [number, BasePropName])[] = [
  // The walk's one row of lamps, about every six tiles, with benches between.
  [63, 'promenadeLamp'],
  [65, 'seaBench'],
  [71, 'promenadeLamp'],
  [73, 'seaBench'],
  [77, 'promenadeLamp'],
  [81, 'troughRed'],
  [88, 'troughYellow'],
  [93, 'seaBench'],
  [95, 'promenadeLamp'],
  [99, 'seaBench'],
  [103, 'promenadeLamp'],
  [107, 'seaBench'],
  [109, 'promenadeLamp'],
  [115, 'promenadeLamp'],
];

function plantPromenade(map: MapSketch<BasePropName>): void {
  // --- The sport end ----------------------------------------------------
  // The race's start, painted across the walk under the gantry.
  for (const y of [36, 37, 38]) map.plant(DERBY_START_X, y, 'startLine');
  map.plant(PROMENADE_SIGN.x, PROMENADE_SIGN.y, 'homeSign');
  // THE BATTLE ARENA's colours either side of its door, and benches across
  // its forecourt facing it, where the crowd for the next bout waits.
  map.plant(66, 32, 'pennantRed');
  map.plant(73, 32, 'pennantBlue');
  map.plant(65, 34, 'troughRed');
  map.plant(74, 34, 'troughYellow');

  // Along the walk's seaward edge: a lamp now and then, benches turned to
  // the sea and planters, on its bottom row - a pair walks the two above,
  // straight on from KEEPERS' ROW's gravel, and the way up to every door
  // and down to the beach is left open.
  for (const [x, prop] of KERB) map.plant(x, 38, prop);

  // --- PIER SQUARE -----------------------------------------------------
  map.plant(GAME_CORNER_SIGN.x, GAME_CORNER_SIGN.y, 'homeSign');
  // Lamps either side of the arcade door's line, the way down to the pier.
  map.plant(83, 34, 'promenadeLamp');
  map.plant(87, 34, 'promenadeLamp');
  map.plant(93, 33, 'seaBench');
  map.plant(93, 35, 'troughBlue');
  // The pier's gate at the square's foot, under its arch on the arcade
  // door's own line (the arch's posts carry their own lamps), its sign, the
  // ice-cream cart, and the rail round the square's edge over the sand,
  // unbroken but for the gate.
  map.plant(PLEASURE_PIER_SIGN.x, PLEASURE_PIER_SIGN.y, 'homeSign');
  map.plant(83, 40, 'pierArch');
  map.plant(89, 39, 'iceCart');
  for (const x of [81, 82, 88, 91, 92, 93, 94]) map.plant(x, 40, 'railing');

  // --- The walk's sea edge -----------------------------------------------
  // A railing along the walk's seaward edge, the sand up against it below,
  // broken only where steps go down to the beach: by THE DIG, between the
  // huts and at the cove under THE POINT, each opening onto something. It
  // was a boardwalk once, a second walk beside the first that nothing stood on.
  const steps = new Set([68, 69, 105, 106, 111, 112]);
  for (const x of [...Array.from({ length: 20 }, (_, i) => 61 + i), ...Array.from({ length: 18 }, (_, i) => 95 + i)]) {
    if (!steps.has(x)) map.plant(x, 39, 'railing');
  }
  // The huts on the sand against the rail, in a terrace of four and a pair,
  // steps down to the sand between them, painted as their owners chose
  // rather than in the rainbow's order.
  const HUTS: readonly (readonly [number, BasePropName])[] = [
    [97, 'hutBlue'],
    [99, 'hutRed'],
    [101, 'hutTeal'],
    [103, 'hutYellow'],
    [107, 'hutGreen'],
    [109, 'hutPink'],
  ];
  for (const [x, hut] of HUTS) map.plant(x, 40, hut);

  // --- The beach --------------------------------------------------------
  // A family's corner by the breakwater, THE DIG on the widest sand with a
  // castle beside it, and a parasol or two past the pier.
  map.plant(64, 42, 'parasolRed');
  map.plant(64, 44, 'deckchairRed');
  map.plant(65, 44, 'deckchairBlue');
  map.plant(73, 42, 'parasolBlue');
  map.plant(75, 43, 'deckchairBlue');
  map.plant(72, 44, 'sandcastle');
  map.plant(67, 44, 'sandcastle');
  map.plant(88, 42, 'deckchairBlue');
  map.plant(88, 44, 'parasolBlue');
  map.plant(72, 48, 'sandcastle');
  map.plant(74, 48, 'rowBoatGreen');
  map.plant(64, 47, 'wetRock');
  map.plant(81, 44, 'deckchairYellow');
  map.plant(82, 42, 'deckchairRed');
  map.plant(83, 42, 'deckchairYellow');
  map.plant(90, 42, 'parasolYellow');
  map.plant(92, 43, 'deckchairYellow');
  map.plant(93, 44, 'rowBoatRed');
  // A family's camp under the huts: a parasol and their chairs.
  map.plant(99, 43, 'parasolRed');
  map.plant(101, 43, 'deckchairRed');
  map.plant(102, 43, 'deckchairBlue');
  // Rocks at the water's edge, off the line any race swims.
  map.plant(61, 48, 'wetRock');
  map.plant(67, 48, 'wetRock');
  map.plant(77, 48, 'wetRock');
  map.plant(80, 47, 'wetRock');
  map.plant(97, 46, 'wetRock');
  map.plant(110, 44, 'wetRock');
  map.plant(113, 42, 'wetRock');

  // --- The pleasure pier ------------------------------------------------
  // Half way out, a stop: a bench on its east side, turned to the sea, and a
  // fisherman at its end (`harbourLife.ts`), and its west side left open,
  // where the beach steps up onto it; at its head the FISHING
  // DERBY's board on the pier's own line, pennants, a lifebuoy and a lamp.
  map.plant(87, 48, 'seaBench');
  map.plant(82, 47, 'lifebuoy');
  map.plant(80, 51, 'pennantRed');
  map.plant(90, 51, 'pennantBlue');
  map.plant(80, 53, 'promenadeLamp');
  map.plant(90, 53, 'promenadeLamp');
  map.plant(83, 54, 'lifebuoy');
  // Gear for the FISHING DERBY: a crate of the catch by its board, and pots.
  map.plant(82, 53, 'fishCrate');
  map.plant(88, 54, 'lobsterPots');
  for (let x = 80; x <= 90; x += 1) map.plant(x, 55, 'railing');

  // --- THE GARDENS ------------------------------------------------------
  map.plant(103, 29, 'bandstand');
  map.plant(100, 33, 'bench');
  map.plant(107, 33, 'bench');
  map.plant(GARDENS_SIGN.x, GARDENS_SIGN.y, 'homeSign');
  map.plant(97, 34, 'troughPink');
  map.plant(110, 35, 'troughRed');

  // --- THE POINT --------------------------------------------------------
  // The course's ground behind its fence, seen from its gate: scrub to CUT
  // and rocks to SMASH. It is run on its own screen
  // (`scenes/FieldCourseScene.ts`), so nobody walks in; it is all scrub
  // under the rocks, and no patch of it is ground nobody can reach.
  map.plant(122, 30, 'rock');
  map.plant(124, 32, 'rock');
  map.plant(121, 33, 'rock');
  // The lookout where the walk ends: a railing round the paving over the
  // rocks, a bench either side of a telescope, and the bay in front of them.
  for (let x = 117; x <= 123; x += 1) map.plant(x, 40, 'railing');
  map.plant(115, 35, 'troughYellow');
  map.plant(118, 39, 'seaBench');
  map.plant(COIN_TELESCOPE.x, COIN_TELESCOPE.y, 'coinTelescope');
  map.plant(122, 39, 'seaBench');
}

const built = new Map<string, BaseMapDefinition>();

/** What a save says about its base: the rungs built and where each stands. */
export interface BaseBuilds {
  readonly workshopUpgrades: readonly string[];
  readonly fixturePlaces?: FixturePlaces;
}

/**
 * The base as it stands for a player who has built these rungs, each in the
 * place they chose for it (`fixtures.ts`).
 *
 * Remembered by which rungs are up and where, the way `getWorldMap` remembers a
 * map by which doors are open: a base is a different map per state rather than
 * a flag checked while drawing, so the collision the player walks is the
 * collision the things they built actually make.
 */
export function getBaseMap(builtUpgradeIds: readonly string[] = [], places: FixturePlaces = {}): BaseMapDefinition {
  const fixtures = standingFixtures(builtUpgradeIds, places);
  const key = fixtures.map((fixture) => `${fixture.upgradeId}@${fixture.at.x},${fixture.at.y}`).sort().join('|');
  return remembered(key, () => sketchBase(fixtures));
}

/** The base a save's own builds make (`getBaseMap`). */
export function getBaseMapFor(builds: BaseBuilds): BaseMapDefinition {
  return getBaseMap(builds.workshopUpgrades, builds.fixturePlaces);
}

/**
 * Every build standing in every one of its places at once (`everyPlaceFilled`):
 * not a base anybody has, but the most of one there could be, which is what
 * the regulars plan their walks on and what the yard's walks are held to.
 */
export function getBaseMapWithEveryPlace(): BaseMapDefinition {
  return remembered('every place', () => sketchBase(everyPlaceFilled()));
}

function remembered(key: string, sketched: () => MapSketch<BasePropName>): BaseMapDefinition {
  const known = built.get(key);
  if (known) {
    return known;
  }
  const sketch = sketched();
  const layers = buildMapLayers(sketch, BASE_TILESET);
  const definition: BaseMapDefinition = {
    width: sketch.width,
    height: sketch.height,
    layers,
    collision: layers.collision,
    terrain: Array.from({ length: sketch.height }, (_row, y) =>
      Array.from({ length: sketch.width }, (_column, x) => sketch.surfaceAt(x, y)),
    ),
    planted: sketch.props(),
  };
  built.set(key, definition);
  return definition;
}
