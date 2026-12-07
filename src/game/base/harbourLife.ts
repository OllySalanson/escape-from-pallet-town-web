import type { Direction, GridPosition } from '../movement/gridMovement';
import type { CastCharacterDesignId } from '../world/characterDesigns';
import type { NpcIdle } from '../world/npcIdle';
import type { WindowLight } from './homeClock';
import { HARBOUR_POKEMON_ART } from './generated/harbourPokemonArt';
import { BEFORE_ANY_RAID } from './gymGuide';
import { anglerLines } from './harbourFishing';
import { spyglassLines } from './spyglass';
import { seagallopLines } from './seagallopLog';
import { TRADER_ID, TRADER_NAME, traderLines } from '../hub/trades';

/**
 * Who lives in THE HARBOUR: the people who work it and the Pokemon about it.
 *
 * The keepers are indoors behind their counters (`rooms.ts`), so until this
 * the only figures outside were the player, their partner and the Day-Care
 * man - a harbour with nobody in it reads as a mock-up however good the
 * buildings are. Everybody here has a job that explains where they stand: the
 * sailor at the Seagallop's jetty, the Gym Guide at the Raid Arena's door as
 * every Gym in Kanto has one, the captain on the long pier, the dock worker
 * and his Machop on the wharf, the fishmonger at his stall under the warehouses,
 * the gardener at THE GREAT LIBRARY's beds, the angler on the cove's jetty, the
 * policeman and his Growlithe on the yard, and the Safari Warden visiting from
 * the Safari Zone, above the cove. Two of them have a favour to ask (`hub/errands.ts`), said in the
 * dialogue box like anything else they say. And the Pokemon are the ones a
 * FireRed port has - a Slowpoke staring at the sea, Pidgey after crumbs on the green, a
 * Meowth by the fish stall, Krabby and Psyduck on the beach, and Lapras, Tentacool
 * and Magikarp out in the water.
 *
 * Every one of them keeps a beat (`world/npcIdle.ts`): a few tiles they drift
 * between and the ways they look. A figure on land blocks its tile, and
 * `harbourLife.test.ts` holds the map with **every** beat tile solid at once -
 * stricter than any moment the game can be in - to the rules the yard already
 * keeps: every door and every walkable tile still reached, and no walk to a
 * keeper one step longer. A swimmer drifts over water, which is solid anyway,
 * so it can never be in anybody's way.
 *
 * Nobody here is a trainer or a shop: the harbour has no clock and no fights,
 * and a townsperson's job is to make it a place and to say something true
 * about it - or to want something fetched from out there.
 */

export type HarbourSpecies = keyof typeof HARBOUR_POKEMON_ART;

/** THE FIELD-MOVE COURSE's keeper, who runs the course when spoken to (`BaseScene`). */
export const COURSE_KEEPER_ID = 'course-keeper';

interface HarbourFigureBase {
  readonly id: string;
  readonly position: GridPosition;
  readonly facing: Direction;
  readonly idle: NpcIdle;
  /**
   * The harbour keeps the player's hours (`homeClock.ts`): a figure that is
   * only out by day goes home after dark, and one with a `night` stands
   * somewhere else then, keeping another beat and saying something else.
   */
  readonly byDayOnly?: true;
  readonly night?: {
    readonly position: GridPosition;
    readonly facing: Direction;
    readonly idle: NpcIdle;
    readonly lines: readonly string[];
  };
}

export interface HarbourPerson extends HarbourFigureBase {
  readonly kind: 'person';
  readonly design: CastCharacterDesignId;
  /** What the hint line calls them while they are faced: their job. */
  readonly name: string;
  /** What they say when spoken to, a box at a time. */
  readonly lines: readonly string[];
}

export interface HarbourPokemon extends HarbourFigureBase {
  readonly kind: 'pokemon';
  readonly species: HarbourSpecies;
  /** The name it is called by, as FireRed prints one. */
  readonly name: string;
  /** What spoken to says, after its cry. */
  readonly lines: readonly string[];
  /** Out in the water: drawn sunk to the waterline and drifting over sea. */
  readonly swims?: true;
}

export type HarbourFigure = HarbourPerson | HarbourPokemon;

const at = (x: number, y: number): GridPosition => ({ x, y });

/** Where THE TRADER stands (`hub/trades.ts`): what he says after his list is seated by him. */
export const TRADER_POSITION: GridPosition = at(14, 33);

/**
 * What the Safari Warden says when he has no favour to talk about: nothing
 * anybody can make out until his GOLD TEETH are back in, and then what
 * FireRed's warden is so glad to be able to say.
 */
export function wardenLines(hasHisTeeth: boolean): readonly string[] {
  return hasHisTeeth
    ? ['Ah, now I can talk! SAFARI MARSH is the place for a raid, I tell you.', 'Tall reeds, rare Pokémon, and not a dry boot to be had.']
    : ['Hoh hoh! Hee hafahi ho hee haffy!', '(Not a word of it can be made out.)'];
}

/** The READER at the foot of THE GREAT LIBRARY's step, whose book is mission 9 (`hub/errands.ts`). */
export const READER_ID = 'library-reader';

/**
 * What the READER says when she has no favour to talk about: forty years of
 * waiting on one book, until it is back - and then not. Handed it, she still
 * said she was waiting on it (the later-missions hunt, 7 Dec 2026).
 */
export function readerLines(bookBack: boolean): readonly string[] {
  return bookBack
    ? ['Forty years overdue, and back on its shelf at last. I read it again last night.', 'THE GREAT LIBRARY lends to anybody. Bringing it back is another matter.']
    : ['Forty years I have been waiting on one book.', 'THE GREAT LIBRARY lends to anybody. Bringing it back is another matter.'];
}

/** The porter on the quay, whose words a first raid's way out passes. */
export const PORTER_ID = 'quay-porter';

const PORTER_LINES: readonly string[] = [
  'These crates came in on the SEAGALLOP and they won\'t carry themselves.',
  'BILL had the pick of them before the sun was up. He always does.',
];

/**
 * What the porter says. While the bottle lies on THE BEACH (`treasure/
 * treasureMap.ts`), once a raid has been gone on, he says so first: the side
 * quest with the best writing in the harbour was told of only by MARLOW,
 * inside THE GREAT LIBRARY, and nothing on the way to a raid pointed at the
 * beach (the critic's problem 21, 25 Nov 2026). He stands on that way, and
 * where on the sand is said exactly, because the beach has a pier through it (`HARBOUR_PLACES`).
 */
export function porterLines(bottleOnTheBeach: boolean, raidsGoneOn: number): readonly string[] {
  return porterHasNews(bottleOnTheBeach, raidsGoneOn)
    ? [
        'Tide brought a bottle in on THE BEACH. East of THE PLEASURE PIER, by the rocks.',
        'Corked and sealed with wax, and nobody\'s picked it up. Not my crate, not my business.',
        PORTER_LINES[0],
      ]
    : PORTER_LINES;
}

/**
 * Whether the porter has the bottle to tell of, which is also when he wears
 * the harbour's "!" (`BaseScene.markHarbourGivers`): a man who had only ever
 * talked about crates gave nobody a reason to speak to him again.
 */
export function porterHasNews(bottleOnTheBeach: boolean, raidsGoneOn: number): boolean {
  return bottleOnTheBeach && raidsGoneOn > 0;
}

export const HARBOUR_PEOPLE: readonly HarbourPerson[] = [
  {
    id: 'seagallop-sailor',
    kind: 'person',
    name: 'SAILOR',
    design: 'sailor',
    position: at(10, 43),
    facing: 'down',
    idle: { roam: [at(9, 43)], glances: ['left', 'right'], beatMs: 5300 },
    // Spoken to, he reads out the Seagallop's log (`seagallopLog.ts`).
    lines: seagallopLines(undefined),
  },
  {
    id: 'gym-guide',
    kind: 'person',
    name: 'GYM GUIDE',
    design: 'gym-guide',
    // On THE RAID ARENA's forecourt at the west AERODACTYL's feet, off the
    // runner up to the tunnel.
    position: at(23, 18),
    facing: 'right',
    idle: { roam: [at(23, 19)], glances: ['down', 'up'], beatMs: 4700 },
    // Spoken to, he has a word on the raid just had, read off the raid
    // (`gymGuide.ts`), and turns to watch the player go by until he has had it.
    // This is his word before there has been one.
    lines: [BEFORE_ANY_RAID],
  },
  {
    id: 'ss-anne-captain',
    kind: 'person',
    name: 'CAPTAIN',
    design: 'captain',
    position: at(27, 50),
    facing: 'right',
    idle: { roam: [at(27, 49)], glances: ['up', 'left'], beatMs: 6100 },
    // Spoken to, he lends his spyglass (`spyglass.ts`).
    lines: spyglassLines('day', 0),
  },
  {
    // FireRed's in-game trades and a trade and back (`hub/trades.ts`): spoken
    // to, he says what he is after and opens his list. On the lawn between
    // BROCK'S WORKSHOP and his stock against the Pokémon Center's wall, and he
    // steps up beside his crates rather than across into the workshop's lane:
    // with that step under the workshop's cloud he was not out at all until
    // BROCK's piece woke, three missions after his stock stood clear with Joy's
    // (the later-missions hunt, 7 Dec 2026).
    id: TRADER_ID,
    kind: 'person',
    name: TRADER_NAME,
    design: 'poke-maniac',
    position: TRADER_POSITION,
    facing: 'down',
    idle: { roam: [at(14, 32)], glances: ['left', 'down'], beatMs: 5900 },
    lines: traderLines([]),
  },
  {
    id: 'dock-worker',
    kind: 'person',
    name: 'DOCK WORKER',
    design: 'worker',
    // On the wharf at the long pier's foot, beside the crates he is stacking:
    // the quay under the warehouses is the fish stall's now, and the way along it.
    position: at(34, 44),
    facing: 'down',
    idle: { roam: [at(35, 44)], glances: ['left', 'right'], beatMs: 3900 },
    lines: [
      'Mind your feet! Crates off the boats go in the warehouses.',
      'What\'s in them? Ask BILL. Half of it\'s his, and he won\'t say what the other half is.',
    ],
  },
  {
    // The fish stall under its awning against the warehouses: he stands at
    // its east end, by the scales, and is spoken to from the quay in front.
    id: 'fishmonger',
    kind: 'person',
    name: 'FISHMONGER',
    design: 'clerk',
    position: at(41, 42),
    facing: 'down',
    idle: { glances: ['left', 'down'], beatMs: 5600 },
    lines: [
      'Fresh off the boats this morning! MAGIKARP, mostly. It\'s always mostly MAGIKARP.',
      'Want to catch your own? The ANGLER on THE COVE\'s jetty lends his rod.',
    ],
  },
  {
    id: 'cove-angler',
    kind: 'person',
    name: 'ANGLER',
    design: 'fisherman',
    position: at(55, 46),
    facing: 'down',
    idle: { glances: ['left', 'right'], beatMs: 7300 },
    // Spoken to, he lends his rod and keeps the tally (`harbourFishing.ts`).
    lines: anglerLines(false, []),
  },
  {
    id: 'beach-girl',
    kind: 'person',
    name: 'LITTLE GIRL',
    design: 'little-girl',
    // On the sand by her sandcastle, beside THE DIG on the widest of the
    // bay: THE COVE she paddled in is half the beach it was.
    position: at(73, 44),
    facing: 'down',
    byDayOnly: true,
    idle: { glances: ['left', 'right'], beatMs: 2900 },
    lines: ['The KRABBY pinched me! I\'m not crying. It\'s the sea in my eyes.'],
  },
  {
    id: 'fossil-scientist',
    kind: 'person',
    name: 'SCIENTIST',
    design: 'scientist',
    // On FOSSIL AVENUE's west lawn, studying OMASTAR from beside its plinth:
    // the statues are of the Pokémon that died out, and every plinth has the
    // fossil it came from cut into it.
    position: at(16, 25),
    facing: 'right',
    byDayOnly: true,
    idle: { glances: ['right', 'up'], beatMs: 6600 },
    lines: [
      'OMASTAR, KABUTOPS, AERODACTYL. All three died out, long before anybody kept a POKéDEX.',
      'Each plinth has its fossil cut into it. A HELIX, a DOME, a lump of OLD AMBER.',
    ],
  },
  {
    id: 'green-old-man',
    kind: 'person',
    name: 'OLD MAN',
    design: 'old-man',
    // On the lawn beside the bench over THE COVE, looking out at the bay: he
    // watches the boats come in.
    position: at(55, 39),
    facing: 'down',
    byDayOnly: true,
    idle: { glances: ['right', 'down'], beatMs: 8200 },
    lines: [
      'Sixty years I\'ve watched the boats come in here.',
      'Nobody goes by boat now. They jump. In my day we had the sense to be scared.',
    ],
  },
  {
    // Tending the bed east of THE GREAT LIBRARY's step: the west way up to it stays two wide.
    id: 'green-gardener',
    kind: 'person',
    name: 'GARDENER',
    design: 'straw-hat',
    position: at(60, 30),
    facing: 'left',
    // Out after dark too: she is THE GREEN's want (`bankMissions.ts`), and a
    // giver is out at every hour, so her can is always taken off you.
    idle: { glances: ['down', 'left'], beatMs: 6400 },
    lines: [
      'A flower wants a bed. Leave it to itself and it comes up in the middle of the path.',
      'Mind my beds on the way in to THE GREAT LIBRARY.',
    ],
  },
  {
    id: PORTER_ID,
    kind: 'person',
    name: 'PORTER',
    design: 'man',
    position: at(5, 40),
    facing: 'left',
    idle: { roam: [at(5, 41)], glances: ['down', 'up'], beatMs: 6900 },
    // Spoken to, he says what washed up on THE BEACH while it lies there (`porterLines`).
    lines: PORTER_LINES,
  },
  {
    // FireRed's Safari Zone Warden, off the boat and pacing the dry sand at
    // the top of THE COVE (which is where the favours list says he is found)
    // with nothing in his mouth but gums: he asks the player to find
    // his GOLD TEETH (`hub/errands.ts`), and until then nothing he says can be
    // understood - FireRed's own joke.
    id: 'safari-warden',
    kind: 'person',
    name: 'WARDEN',
    design: 'hiker',
    position: at(58, 41),
    facing: 'down',
    idle: { roam: [at(59, 41)], glances: ['left', 'down'], beatMs: 3500 },
    lines: wardenLines(false),
  },
  {
    // At the foot of THE GREAT LIBRARY's step with a book under her arm: she is the
    // library's want (`bankMissions.ts`), out at every hour as a giver is.
    id: READER_ID,
    kind: 'person',
    name: 'READER',
    design: 'old-woman',
    position: at(57, 31),
    facing: 'down',
    idle: { glances: ['right', 'down'], beatMs: 7600 },
    lines: readerLines(false),
  },
  {
    id: 'harbour-policeman',
    kind: 'person',
    name: 'POLICEMAN',
    design: 'policeman',
    position: at(21, 39),
    facing: 'down',
    idle: { roam: [at(22, 39), at(22, 40)], glances: ['left', 'right'], beatMs: 4300 },
    night: {
      position: at(21, 39),
      facing: 'down',
      idle: { roam: [at(22, 39), at(22, 40)], glances: ['left', 'right'], beatMs: 5100 },
      lines: [
        'Quiet night. Just me, GROWLITHE and the harbour light.',
        'If you hear singing out by the breakwater, don\'t worry. That\'s only LAPRAS.',
      ],
    },
    lines: [
      'Officer on the beat. Nobody hunts anybody in THE HARBOUR - not on my watch.',
      'Out there, mind, you\'re on your own.',
    ],
  },
  // THE PROMENADE's people: the woman with the ice-cream cart on the beach,
  // and a boy outside THE GAME CORNER counting what his tickets will buy.
  {
    id: 'ice-cream-seller',
    kind: 'person',
    name: 'ICE CREAM SELLER',
    design: 'woman',
    // Beside her cart at the pier's gate, where the crowd off the pier is.
    position: at(91, 39),
    facing: 'left',
    byDayOnly: true,
    idle: { glances: ['down', 'left'], beatMs: 6700 },
    lines: [
      'Ice cream! Lava Cookie swirl, Moomoo vanilla! ...Sold out, sorry, love.',
      'The lad with the cart before me went out on a raid and never came back for it.',
    ],
  },
  {
    id: 'arcade-boy',
    kind: 'person',
    name: 'YOUNGSTER',
    design: 'youngster',
    // Beside THE PRIZE WINDOW, counting what his tickets will buy: off the
    // walk and off the arcade door's line down to the pier.
    position: at(92, 32),
    facing: 'down',
    byDayOnly: true,
    idle: { glances: ['up', 'right'], beatMs: 4300 },
    lines: [
      'My RATTATA jumps that vine like it\'s nothing! Small and quick, that\'s the trick.',
      'I\'m saving my TICKETS for the CUTE TV. Ages to go yet.',
    ],
  },
  // A fisherman with his line over the pleasure pier's middle stop, seen
  // from the walk: what tells a newcomer there is fishing at the end of it.
  {
    id: 'pier-fisherman',
    kind: 'person',
    name: 'FISHERMAN',
    design: 'fisherman',
    position: at(89, 48),
    facing: 'right',
    byDayOnly: true,
    idle: { glances: ['right', 'down'], beatMs: 7900 },
    lines: [
      'Tiddlers, this close in. The big ones are off the end of the pier.',
      // A tally, not the biggest fish (`fishingDerby.ts`, `catchScore`).
      'The FISHING DERBY board\'s out there. Two minutes: every bite counts, and a new kind counts extra.',
    ],
  },
  // THE FIELD-MOVE COURSE's keeper, at its gate with his box of HMs: he lends
  // them for the run, so it is who could learn a move that counts there.
  {
    id: COURSE_KEEPER_ID,
    kind: 'person',
    name: 'COURSE KEEPER',
    design: 'hiker',
    // Beside the path up to his gate, at the foot of its fence.
    position: at(119, 33),
    facing: 'up',
    idle: { glances: ['down', 'left', 'up'], beatMs: 5300 },
    lines: ['Fancy a go round the FIELD-MOVE COURSE? I lend the HMs - bring POKéMON that could learn them.'],
  },
];

export const HARBOUR_POKEMON: readonly HarbourPokemon[] = [
  {
    id: 'quay-slowpoke',
    kind: 'pokemon',
    species: 'slowpoke',
    name: 'SLOWPOKE',
    position: at(7, 43),
    facing: 'down',
    idle: { glances: ['right'], beatMs: 11300 },
    lines: ['SLOWPOKE is staring at the sea. It has been for some time.'],
  },
  {
    id: 'quay-pidgey',
    kind: 'pokemon',
    species: 'pidgey',
    name: 'PIDGEY',
    // On the lawn east of the bench, south of the path, and a column short
    // of the lawn's east edge: that column is the way off the boardwalk's
    // west end, and walked west along the boards it was met there
    // (`walkableVillage.mjs --area=harbour`).
    position: at(59, 39),
    facing: 'left',
    byDayOnly: true,
    idle: { roam: [at(59, 40)], glances: ['right', 'down'], beatMs: 1900 },
    lines: ['PIDGEY is pecking at crumbs somebody dropped on the green.'],
  },
  {
    id: 'crate-meowth',
    kind: 'pokemon',
    species: 'meowth',
    name: 'MEOWTH',
    // Beside the fishmonger, with its eye on his stall.
    position: at(42, 42),
    facing: 'left',
    idle: { glances: ['down', 'left'], beatMs: 3700 },
    lines: ['MEOWTH is eyeing the stall. Everything on it smells of fish.'],
  },
  {
    id: 'dock-machop',
    kind: 'pokemon',
    species: 'machop',
    name: 'MACHOP',
    position: at(33, 45),
    facing: 'right',
    idle: { glances: ['up', 'right'], beatMs: 3300 },
    lines: ['MACHOP is carrying a crate on one finger. Showing off.'],
  },
  {
    id: 'police-growlithe',
    kind: 'pokemon',
    species: 'growlithe',
    name: 'GROWLITHE',
    // At the policeman's heel, off the lawn's way down to the quay.
    position: at(21, 40),
    facing: 'down',
    idle: { glances: ['right', 'left'], beatMs: 2700 },
    lines: ['GROWLITHE is on duty. It sniffs your pack, then wags.'],
  },
  {
    // THE COVE's own Krabby. It shared the id of THE PROMENADE's, and the
    // scene keeps its figures by id, so this one was never drawn: the beat
    // was held and the tile was solid, with nobody standing on it.
    id: 'cove-krabby',
    kind: 'pokemon',
    species: 'krabby',
    name: 'KRABBY',
    // At the water's edge east of the jetty, clear of the way out along it
    // and of the two rows of sand the beach is walked by.
    position: at(57, 44),
    facing: 'left',
    idle: { glances: ['right', 'down'], beatMs: 2300 },
    lines: ['KRABBY waves a pincer at you. It means it.'],
  },
  {
    id: 'beach-psyduck',
    kind: 'pokemon',
    species: 'psyduck',
    name: 'PSYDUCK',
    // At the water's edge beside the Krabby, east of the jetty. (On the jetty
    // it shut the plank behind it in with the angler; on the boutique's quay
    // it and the planter shut the quay to a pair.)
    position: at(56, 44),
    facing: 'down',
    idle: { glances: ['left', 'right'], beatMs: 6700 },
    lines: ['PSYDUCK is holding its head. The sea is too loud for it today.'],
  },
  {
    id: 'bay-lapras',
    kind: 'pokemon',
    species: 'lapras',
    name: 'LAPRAS',
    position: at(19, 51),
    facing: 'right',
    idle: { roam: [at(20, 51), at(21, 51), at(20, 52), at(21, 52)], glances: ['left', 'down'], beatMs: 5900 },
    // After dark it comes in along the breakwater and sings to the harbour
    // light - the harbour's one secret that only the night keeps.
    night: {
      position: at(50, 53),
      facing: 'down',
      idle: { roam: [at(51, 53), at(52, 53)], glances: ['left', 'right'], beatMs: 6400 },
      lines: [
        'LAPRAS is singing softly to the harbour light.',
        'Across the water, something out at sea sings back.',
      ],
    },
    lines: ['LAPRAS is swimming in the bay. It looks over at the SEAGALLOP as if it knows the way.'],
    swims: true,
  },
  {
    id: 'cove-magikarp',
    kind: 'pokemon',
    species: 'magikarp',
    name: 'MAGIKARP',
    position: at(55, 49),
    facing: 'left',
    idle: { roam: [at(54, 49), at(56, 49)], glances: ['right'], beatMs: 1700 },
    lines: ['MAGIKARP is splashing. Nothing else happens.'],
    swims: true,
  },
  {
    id: 'bay-tentacool',
    kind: 'pokemon',
    species: 'tentacool',
    name: 'TENTACOOL',
    position: at(14, 53),
    facing: 'down',
    idle: { roam: [at(15, 53), at(15, 54), at(14, 54)], glances: ['left', 'right'], beatMs: 4900 },
    lines: ['TENTACOOL is drifting with the tide.'],
    swims: true,
  },
  {
    id: 'beach-krabby',
    kind: 'pokemon',
    species: 'krabby',
    name: 'KRABBY',
    // Past the blue parasol, off the sand along the water and the foot of
    // the steps.
    position: at(76, 44),
    facing: 'down',
    idle: { roam: [at(77, 44), at(76, 43)], glances: ['left', 'right'], beatMs: 2300 },
    lines: ['KRABBY is digging in the sand. It does not want to be watched.'],
  },
  {
    id: 'pier-psyduck',
    kind: 'pokemon',
    species: 'psyduck',
    name: 'PSYDUCK',
    position: at(82, 52),
    facing: 'down',
    idle: { glances: ['left', 'down'], beatMs: 9100 },
    lines: ['PSYDUCK is looking out to sea from the end of the pier, holding its head.'],
  },
];

export const HARBOUR_LIFE: readonly HarbourFigure[] = [...HARBOUR_PEOPLE, ...HARBOUR_POKEMON];

/**
 * Who is out at this hour, and where: by day everybody as authored; after
 * dark the day-only figures home, and the others with a `night` standing,
 * beating and speaking as that says.
 */
export function harbourLifeAt(light: WindowLight): readonly HarbourFigure[] {
  if (light !== 'night') {
    return HARBOUR_LIFE;
  }
  return HARBOUR_LIFE.filter((figure) => !figure.byDayOnly).map((figure) =>
    figure.night
      ? {
          ...figure,
          position: figure.night.position,
          facing: figure.night.facing,
          idle: figure.night.idle,
          lines: figure.night.lines,
        }
      : figure,
  );
}

/** Whether a figure walks the land, where it can be in somebody's way. */
export function onLand(figure: HarbourFigure): boolean {
  return !(figure.kind === 'pokemon' && figure.swims);
}

/** Every tile a figure may ever stand on: where it was placed, then its roam. */
export function harbourBeatTiles(figure: HarbourFigure): readonly GridPosition[] {
  return [figure.position, ...(figure.idle.roam ?? [])];
}

export function harbourPokemonTextureKey(species: HarbourSpecies): string {
  return `harbour-${species}`;
}

export function harbourPokemonAssetPath(species: HarbourSpecies): string {
  return `assets/harbour-pokemon/${species}.png`;
}

export const HARBOUR_SPECIES = Object.keys(HARBOUR_POKEMON_ART) as readonly HarbourSpecies[];
