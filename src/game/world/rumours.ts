import { secretById, secretSpent, type SecretsKnown } from './secrets';

/**
 * Rumours: half-clues about the vale's secrets (`secrets.ts`), heard in THE
 * HARBOUR.
 *
 * A secret's clue stands beside its nook; a rumour is what sends a player out
 * to find the clue in the first place. Each gives **two of three facts** -
 * where, when, and what to bring - and never the tile, so the third is found on
 * the ground or in another rumour. Each is heard from somebody who would know
 * it: the board pins one up, the angler talks about the water, the S.S. Anne's
 * captain sees it through his glass, the Seagallop's sailor has run people out
 * there, Bill cannot keep quiet about anything old, and THE GAME CORNER's prize
 * clerk knows what the flute they sell is for. THE RUMOUR MILL at THE
 * GAME CORNER's prize window sells them for tickets (`millRumour`): its own
 * slips give the two facts the harbour's rumour about the same secret leaves
 * out, so the two together say all three. A rumour is said only
 * while its secret still holds something, and once heard it is kept
 * (`raidProgress.rumoursHeard`) for the cork board and the telescope to show.
 *
 * Every rumour is true: `secrets.test.ts` holds each one's place to the place
 * its secret is in, and each fact it names to the secret's condition.
 */

export type RumourSource = 'board' | 'angler' | 'spyglass' | 'sailor' | 'bill' | 'mill' | 'clerk';

/** The facts a rumour gives: two of these three. */
export type RumourFact = 'where' | 'when' | 'bring';

export interface Rumour {
  readonly id: string;
  readonly secret: string;
  readonly source: RumourSource;
  readonly gives: readonly [RumourFact, RumourFact];
  /** The district or area the rumour names, as it names it (upper case on screen). */
  readonly names: string;
  /**
   * The vale's district a heard rumour is chalked over on THE RAID ARENA's
   * telescope (`../base/rumourRings.ts`): the plan's whole district its place
   * lies in, or for a cave floor the district whose mouth opens onto it - never
   * the place itself, so the ring says no more than the rumour did.
   */
  readonly ringsOver: string;
  readonly line: string;
}

export const RUMOURS: readonly Rumour[] = [
  {
    id: 'board-long-shadow',
    secret: 'the-long-shadow',
    source: 'board',
    gives: ['where', 'when'],
    names: 'THE GREY STONES',
    ringsOver: 'HIGH MOOR',
    line: "RUMOUR: At dusk, one of THE GREY STONES on HIGH MOOR throws its shadow on something.",
  },
  {
    id: 'angler-red-one',
    secret: 'the-red-one',
    source: 'angler',
    gives: ['where', 'bring'],
    names: 'THE TARN',
    ringsOver: 'GREYSTONE PEAKS',
    line: "There's a red one in THE TARN in GREYSTONE PEAKS. It took my rod. Bring your own.",
  },
  {
    id: 'sailor-tappers-sunday',
    secret: 'the-tappers-sunday',
    source: 'sailor',
    gives: ['where', 'when'],
    names: 'THE TAPPERS’ CAMP',
    ringsOver: 'PINE HOLLOW',
    line: "No work on a Sunday at THE TAPPERS' CAMP in PINE HOLLOW. They leave something for callers.",
  },
  {
    id: 'spyglass-lost-fold',
    secret: 'the-lost-fold',
    source: 'spyglass',
    gives: ['where', 'when'],
    names: 'THE LOST FOLD',
    ringsOver: 'HIGH MOOR',
    line: 'A light on HIGH MOOR where no house stands: over THE LOST FOLD. It is only there after dark.',
  },
  {
    id: 'bill-old-shells',
    secret: 'the-old-shells',
    source: 'bill',
    gives: ['where', 'bring'],
    names: 'Greystone Caves B1F',
    ringsOver: 'TANGLEWOOD',
    line: "BILL: Old shells in the sand on B1F of the GREYSTONE CAVES! Lead with a GROUND type, or pack a PICKAXE.",
  },
  {
    id: 'board-cracked-crag',
    secret: 'the-cracked-crag',
    source: 'board',
    gives: ['where', 'when'],
    names: 'THE GOAT TRACK',
    ringsOver: 'GREYSTONE PEAKS',
    line: 'RUMOUR: A boulder on THE GOAT TRACK in GREYSTONE PEAKS glows red along its crack at dusk.',
  },
  {
    id: 'sailor-x-marks-the-spot',
    secret: 'x-marks-the-spot',
    source: 'sailor',
    gives: ['where', 'bring'],
    names: "SMUGGLERS' COVE",
    ringsOver: "SMUGGLERS' COVE",
    line: "There's a chest under the sand in SMUGGLERS' COVE. You'd want the whole CHART, all four bits.",
  },
  {
    id: 'board-navvies-wager',
    secret: 'the-navvies-wager',
    source: 'board',
    gives: ['where', 'bring'],
    names: 'THE NAVVIES’ CAMP',
    ringsOver: 'GREYSTONE PEAKS',
    line: "RUMOUR: The foreman at THE NAVVIES' CAMP will bet anything against a Pokémon that leads with its fists.",
  },
  {
    id: 'clerk-sleeper',
    secret: 'the-sleeper-in-the-pines',
    source: 'clerk',
    gives: ['where', 'bring'],
    names: 'THE BEE WOOD',
    ringsOver: 'PINE HOLLOW',
    // After her welcome, not before it, and with no name tag no other line of hers wears (the harbour critic tour).
    line: "See that POKé FLUTE on the shelf? Something huge sleeps in THE BEE WOOD in PINE HOLLOW.",
  },
  {
    id: 'sailor-drowned-bell',
    secret: 'the-drowned-bell',
    source: 'sailor',
    gives: ['where', 'when'],
    names: 'THE DROWNED TOWN',
    ringsOver: 'THE SUNKEN QUARTER',
    line: "The church bell in THE DROWNED TOWN answers a pull at LOW WATER. A minute in, and gone by two.",
  },
  // The third wave: the Pokemon the vale has nowhere else (`secrets.ts`).
  {
    id: 'board-lost-picnic',
    secret: 'the-lost-picnic',
    source: 'board',
    gives: ['where', 'when'],
    names: 'THE LOST PICNIC',
    ringsOver: 'TANGLEWOOD',
    line: "RUMOUR: Stop at THE LOST PICNIC in TANGLEWOOD after dark, and you fall asleep on your feet.",
  },
  {
    id: 'sailor-sticky-tongue',
    secret: 'the-sticky-tongue',
    source: 'sailor',
    gives: ['where', 'bring'],
    names: 'THE CIDER PRESS',
    ringsOver: 'ORCHARD TERRACES',
    line: "Something licks the barrels clean at THE CIDER PRESS in ORCHARD TERRACES. Pack a BERRY for it.",
  },
  {
    id: 'spyglass-silent-picket',
    secret: 'the-silent-picket',
    source: 'spyglass',
    gives: ['where', 'bring'],
    names: 'THE POWER STATION',
    ringsOver: 'THE POWER STATION',
    line: "One picket outside THE POWER STATION never moves. They say he stirs for a PSYCHIC type at your heel.",
  },
  {
    id: 'bill-shadow-in-the-crypt',
    secret: 'the-shadow-in-the-crypt',
    source: 'bill',
    gives: ['where', 'bring'],
    names: 'The Crypt',
    ringsOver: 'THE MOOR CHAPEL',
    line: "BILL: A shadow in THE CRYPT under THE MOOR CHAPEL belongs to nobody! It only follows a GHOST type.",
  },
  // The fourth wave.
  {
    id: 'board-pink-one',
    secret: 'the-pink-one',
    source: 'board',
    gives: ['where', 'bring'],
    names: 'THE BUTTERFLY RIDE',
    ringsOver: 'TANGLEWOOD',
    line: "RUMOUR: A pink one comes down THE BUTTERFLY RIDE in TANGLEWOOD to see its own kind. Lead with a BUG.",
  },
  {
    id: 'spyglass-eleventh-stone',
    secret: 'the-eleventh-stone',
    source: 'spyglass',
    gives: ['where', 'bring'],
    names: 'THE LITTLE STONES',
    ringsOver: 'HIGH MOOR',
    line: "THE LITTLE STONES on HIGH MOOR: I never count the same twice. One stirs if you go up ALONE.",
  },
  {
    id: 'angler-heron-that-is-not',
    secret: 'the-heron-that-is-not',
    source: 'angler',
    gives: ['where', 'bring'],
    names: 'THE WIDE WATER',
    ringsOver: 'THE CROSSING',
    line: "That heron on THE WIDE WATER at THE CROSSING never moves. Stand as STILL as it does, and watch.",
  },
  {
    id: 'bill-light-that-answers',
    secret: 'the-light-that-answers',
    source: 'bill',
    gives: ['where', 'bring'],
    names: 'THE OLD LIGHT',
    ringsOver: 'GULL STRAND',
    line: "Something under THE OLD LIGHT on GULL STRAND still signals! Lead with something SHINY.",
  },
  {
    id: 'sailor-kite-thief',
    secret: 'the-kite-thief',
    source: 'sailor',
    gives: ['where', 'bring'],
    names: 'WRACKERS’ SAND',
    ringsOver: 'GULL STRAND',
    line: "Something on WRACKERS' SAND at GULL STRAND steals kites. It goes for anything FLYING.",
  },
  {
    id: 'board-lapras-doll',
    secret: 'the-lapras-doll',
    source: 'board',
    gives: ['where', 'bring'],
    names: 'THE DUCK HIDE',
    ringsOver: 'REEDMERE',
    line: "RUMOUR: The doll at THE DUCK HIDE in REEDMERE looks up at DRY boots. Stay out of the tall grass.",
  },
  // THE RUMOUR MILL's own slips: when and what to bring, where the harbour's
  // rumour about the same secret gives where and one of them. Two rumours from
  // two sources complete each other (the harbour arenas plan, section 4.3).
  {
    id: 'mill-red-one',
    secret: 'the-red-one',
    source: 'mill',
    gives: ['when', 'bring'],
    names: 'THE TARN',
    ringsOver: 'GREYSTONE PEAKS',
    line: "SLIP: Bring a ROD after DARK. Something red bites where the water is cold and black.",
  },
  {
    id: 'mill-cracked-crag',
    secret: 'the-cracked-crag',
    source: 'mill',
    gives: ['when', 'bring'],
    names: 'THE GOAT TRACK',
    ringsOver: 'GREYSTONE PEAKS',
    line: "SLIP: At DUSK a red crack glows up in the peaks. Bring a POKéMON that knows ROCK SMASH.",
  },
  {
    id: 'mill-drowned-bell',
    secret: 'the-drowned-bell',
    source: 'mill',
    gives: ['when', 'bring'],
    names: 'THE DROWNED TOWN',
    ringsOver: 'THE SUNKEN QUARTER',
    line: "SLIP: Pull the bell rope in the sea at LOW WATER, a minute in. First win MISTY's CASCADE BADGE.",
  },
];

export function isRumourId(id: string): boolean {
  return RUMOURS.some((rumour) => rumour.id === id);
}

/** Whether a rumour is still worth saying: its secret has something left to find. */
function stillTrue(rumour: Rumour, known: SecretsKnown): boolean {
  const secret = secretById(rumour.secret);
  return secret !== undefined && !secretSpent(secret, known);
}

/**
 * The rumour a source has to tell today, if any: one of its rumours whose
 * secret still holds something, chosen by the day (`day` is a day count by the
 * player's clock), so the board's changes overnight and a source with one
 * rumour says it every time.
 */
export function rumourFrom(source: RumourSource, known: SecretsKnown, day: number): Rumour | undefined {
  const live = RUMOURS.filter((rumour) => rumour.source === source && stillTrue(rumour, known));
  return live.length === 0 ? undefined : live[((day % live.length) + live.length) % live.length];
}

/**
 * What THE RUMOUR MILL has to sell a save: a rumour it has not heard whose
 * secret still holds something - the mill's own slips first, then whatever the
 * harbour would have told it in time. Undefined once there is nothing new.
 */
export function millRumour(known: SecretsKnown, heard: readonly string[]): Rumour | undefined {
  const fresh = RUMOURS.filter((rumour) => stillTrue(rumour, known) && !heard.includes(rumour.id));
  return fresh.find((rumour) => rumour.source === 'mill') ?? fresh[0];
}

/** A day count by the player's own clock: the same number all day, a new one at midnight. */
export function dayNumber(now: Date): number {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / (24 * 60 * 60 * 1000));
}
