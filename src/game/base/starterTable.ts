import type { GridPosition } from '../movement/gridMovement';
import type { PokemonBase } from '../pokemon';
import { STARTER_SPECIES, getStarterSpecies, type StarterSpeciesId } from '../stash';
import { fireRedCaps } from '../ui/fireRedCaps';
import { STARTER_NOTES } from '../ui/starterPicker';

/**
 * The three Poké Balls Oak brings to THE RAID ARENA's rail, which is where a new
 * game chooses its partner (the captain's pick of 30 Nov 2026, the first-hour
 * plan's NEW GAME): Oak at the rail with three balls on its ledge, the portal
 * below and people in the stands. It is FireRed's own choice
 * (`PalletTown_ProfessorOaksLab`) - walk up to a ball, press, see what is in
 * it, and say yes - at the edge of the pit, because the town it used to be
 * made in is the town a raid wins back.
 * It used to be a screen of three cards, and the captain's word for the menu
 * screens was disengaging. Three rules came across from that screen, each paid
 * for by a playtest (47, and the new-game test of 31 Oct):
 * - **Looking commits nothing.** Facing a ball, or resting the pointer on one,
 *   only shows what is in it, so a mouse crossing the rail on its way somewhere
 *   changes nothing.
 * - **The press that asked is not the answer.** The question takes no click for a
 *   moment, because the second half of a double-click must not pick the partner. It
 *   opens on YES, as FireRed's does: on NOT NOW, somebody pressing on through it
 *   went round and round the same question.
 * - **Nothing is written until YES.** Until then the hall stands on a game that
 *   is not in storage (`save/newGame.ts`), so walking away from the question, or
 *   closing the tab, leaves nothing behind.
 */

/** The room a new game chooses its partner in: THE RAID ARENA's great hall. */
export const CHOOSING_ROOM = 'raid-arena' as const;

/**
 * The three tiles of the rail the balls rest on, left to right in the order
 * Kanto numbers them and FireRed lays them: on the fence's straight where the
 * runner meets it, the middle one at the runner's end, so walking straight up
 * the runner faces a ball, as walking up to FireRed's table does. Each is
 * faced from the floor below it.
 */
export const RAIL_BALLS = { x: 34, y: 52, width: 3 } as const;

/** Oak at the rail, on its row just east of the balls, turned to them. */
export const OAK_AT_THE_RAIL: GridPosition = { x: 37, y: 53 };

/** Where a new game stands: on the runner a few steps below the rail, facing it. */
export const FIRST_STANDING: GridPosition = { x: 35, y: 56 };

/** Left to right along the rail. */
const BALL_COLUMNS: Readonly<Record<StarterSpeciesId, number>> = {
  bulbasaur: RAIL_BALLS.x,
  charmander: RAIL_BALLS.x + 1,
  squirtle: RAIL_BALLS.x + 2,
};

/** The tile a ball is drawn on, on the rail's ledge. */
export function ballTile(starter: StarterSpeciesId): GridPosition {
  return { x: BALL_COLUMNS[starter], y: RAIL_BALLS.y };
}

/** The tiles a ball answers from: its own tile of the rail, faced from the floor in front of it. */
export function ballTiles(starter: StarterSpeciesId): readonly GridPosition[] {
  return [ballTile(starter)];
}

/** Which ball, if any, this tile of the rail answers for. */
export function ballAt(tile: GridPosition): StarterSpeciesId | null {
  const under = STARTER_SPECIES.find(({ id }) => ballTiles(id).some((each) => each.x === tile.x && each.y === tile.y));
  return under?.id ?? null;
}

/**
 * The ball somebody at the rail is looking at: the one they face, or else the one
 * they stand right in front of, whichever way they are turned. Stepping along the
 * rail to SQUIRTLE leaves a player looking along it, at Oak: no picture came up,
 * the hint still said to walk up to a ball, and SPACE had Oak say the same, for
 * twelve seconds (a player who does not play games, 22 Dec 2026).
 */
export function ballLookedAt(standing: GridPosition, faced: GridPosition): StarterSpeciesId | null {
  return ballAt(faced) ?? ballAt({ x: standing.x, y: standing.y - 1 });
}

/**
 * Where Oak's lab table stands (`drawLab`): three tiles wide and two deep. The
 * balls nobody took stand on it once Oak is home, as FireRed's do.
 */
export const LAB_TABLE = { x: 8, y: 4, width: 3, height: 2 } as const;

/** The tile a ball left with Oak stands on, on his lab's table. */
export function labBallTile(starter: StarterSpeciesId): GridPosition {
  return { x: LAB_TABLE.x + (BALL_COLUMNS[starter] - RAIL_BALLS.x), y: LAB_TABLE.y };
}

/** The tiles a ball on his table answers from: both rows of the table under it, so it is faced from in front. */
export function labBallTiles(starter: StarterSpeciesId): readonly GridPosition[] {
  const { x, y } = labBallTile(starter);
  return [
    { x, y },
    { x, y: y + 1 },
  ];
}

/**
 * The starter that beats the partner, which BLUE takes off the rail as
 * FireRed's rival takes his from Oak's table: the first-hour plan's NEW GAME,
 * "Sam picks CHARMANDER. BLUE grabs the one that beats it ('SQUIRTLE beats
 * that. Smell ya later!') and jumps first." His best team leads with it
 * (`world/hunter.ts` `createHunterTrainer`).
 */
export function rivalStarterFor(partner: StarterSpeciesId): StarterSpeciesId {
  const beats: Readonly<Record<StarterSpeciesId, StarterSpeciesId>> = { bulbasaur: 'charmander', charmander: 'squirtle', squirtle: 'bulbasaur' };
  return beats[partner];
}

/**
 * What BLUE says as he takes it, and is gone: after TEAM PLANET, and ahead of
 * the player. "Smell ya later!" said neither, and then he robbed them on the
 * first raid, so a newcomer took him for one of the gang ("Is Blue one of them?
 * He called me a loser and wants my things.", a non-gamer's playtest, 22 Dec
 * 2026). He still says it when he is beaten (`world/hunters.ts`).
 */
export function rivalTakesItLine(rival: StarterSpeciesId): string {
  return `BLUE: "${getStarterSpecies(rival).name.toUpperCase()} beats that. I'll get them first!"`;
}

/** What Oak has left once the partner has been taken, and BLUE has taken the one that beats it. */
export function ballsLeftFor(partner: StarterSpeciesId | null): readonly StarterSpeciesId[] {
  return STARTER_SPECIES.map(({ id }) => id).filter((id) => partner === null || (id !== partner && id !== rivalStarterFor(partner)));
}

/**
 * A species' types as a caption says them, in FireRed's capitals as the battle
 * says them: "Fire" over "Lv 5: Scratch, Growl" on the starter's card sat a
 * screen before "CHARMANDER used SCRATCH!" (the AI-stank hunt, 8 Dec 2026).
 */
export function typeWords(species: PokemonBase): string {
  return fireRedCaps(species.secondaryType ? `${species.primaryType} · ${species.secondaryType}` : species.primaryType);
}

/**
 * What the preview says of a ball, beside its picture: the three lines the card
 * used to. The moves are one line where `fits` says it fits the card, and
 * otherwise go under "Lv 5:" whole: wrapped where it ran out, SQUIRTLE's card
 * broke TAIL WHIP in two, "Tail" ending one line and "Whip" alone on the next
 * (missions first-hour playtest, 6 Dec 2026, a keen gamer at 1280x720).
 */
export function ballPreviewLines(species: PokemonBase, fits: (line: string) => boolean = () => true): readonly string[] {
  const moves = species.learnset
    .filter(({ level }) => level <= 5)
    .map(({ move }) => fireRedCaps(move.name))
    .join(', ');
  const together = `Lv 5: ${moves}`;
  return [typeWords(species), STARTER_NOTES[species.id], ...(fits(together) ? [together] : ['Lv 5:', moves])];
}

/**
 * Oak's voice at the rail is named, as FireRed names his "OAK: Hey! Wait!" from
 * across Pallet Town: he stands steps away, and BLUE beside him speaks named,
 * so a newcomer on a phone could not tell whose an unnamed line was (the
 * fresh-phone hunt, 2 Dec 2026, finding 20).
 */
export const oakSays = (line: string): string => `OAK: "${line}"`;

/**
 * Oak, as the player comes in: who did it, what they took, and what to do about
 * it, with TEAM PLANET's ship going down the pit behind his box and the pair of
 * them hopping the rail (`planetHeist.ts`). "There you are! Pick a partner." let
 * ten fresh players in two tests jump with no idea who the baddies were or what
 * had been lost (the captain, 22 Dec 2026: the story first).
 */
export function oakOpeningLines(waiting: string | null = null): readonly string[] {
  // Come from a friend's link, the first thing anybody says is who is waiting (`raidRoom/friendLink.ts`).
  return [...(waiting === null ? [] : [oakSays(`${waiting}'s waiting for you!`)]), oakSays('TEAM PLANET robbed us! Pick a partner!')];
}

/**
 * Oak, spoken to before anything has been chosen. "Walk up to a Poké Ball and
 * press." read out the hint line under it, and named no key to press (the
 * AI-stank hunt, 7 Dec 2026).
 */
export const OAK_GO_ON = oakSays("Go on, choose one! They're in the POKé BALLS on the rail.");
/** FireRed's own line, for anybody who heads for the door first. */
export const OAK_DONT_GO = oakSays("Hey! Don't go away yet! Your partner is on the rail.");
/**
 * And come down to fetch whoever heads for it with a partner, a first thing still to
 * bring home: he says what it is (`whatComesFirst`), and that the doors are not shut
 * for ever. With nothing asked for yet it is only which way: "the gate" is the shut
 * door they are standing at, and nobody has said the vale (a tester, 22 Dec 2026).
 */
export const oakNotYet = (first: string | null, waiting: string | null = null): string =>
  oakSays(first === null ? "Not that way! The pit's over here!" : `${waiting === null ? 'Not yet' : `${waiting} can wait`}! ${first} first!`);
/** Oak at the rail once the partner is handed over, spoken to again. */
export const OAK_OVER_YOU_GO = oakSays("Go on, through the gate! The vale won't wait for you.");
/**
 * Oak at the rail when everybody the player has is fainted and Joy's is open:
 * the one thing to do next, before any errand. After a wipe he went on about
 * the tackle box and only the rim's small print said who could help (fresh-player
 * playtest, 2 Dec 2026).
 */
export const OAK_SEE_JOY = oakSays("They're all fainted! NURSE JOY will fix them - out the door, across the yard.");
/** Oak at the rail, bringing round a team that came home with nobody standing while Joy's is under the cloud (`SaveManager.reviveWhileTheCenterIsShut`). */
// Named, as the rest of what he says at the rail is: said bare after a loss,
// it read as nobody's (the first-missions hunt, 6 Dec 2026).
export const OAK_BROUGHT_THEM_ROUND = oakSays('They gave it everything! Here, let me see to them... There - right as rain.');
/** Oak at the rail once a raid has gone down, while his lab is still under the harbour's cloud (`harbourCloud.ts`). */
export const OAK_WAITS_FOR_HIS_LAB = oakSays("My lab's still under the cloud! I'll wait here till it turns up. Here's my board:");
/** Anything else in the hall, before the one thing that matters. */
export const OAK_THAT_CAN_WAIT = oakSays('That can wait. Choose your partner first!');

/**
 * The question, after FireRed's "BULBASAUR is your choice": it has to fit the
 * box's one line, or it lies over its own answers, and the preview beside it says
 * the rest.
 */
export function starterQuestion(species: PokemonBase): string {
  return `Is ${species.name.toUpperCase()} your choice?`;
}

/** Said as the ball is handed over, with the fanfare. */
export function receivedLine(playerName: string | null, species: PokemonBase): string {
  return `${playerName ?? 'You'} received ${species.name.toUpperCase()} from PROFESSOR OAK!`;
}

/** What a ball still with Oak says, once a partner has been taken. */
export const BALL_LEFT_NOTE = "One of Oak's last Pokémon";
export const BALL_LEFT_LINE = "That's one of PROFESSOR OAK's last Pokémon. It stays with him.";

/**
 * The foot of the screen, while there is a partner to choose: the first line a
 * new game shows, and the only one, so it names the walking keys as well as
 * SPACE. It stands in for a newcomer's [ARROWS] WALK, and said only "WALK UP TO
 * A POKÉ BALL AND PRESS [SPACE]", so nothing on the first screen said how to
 * walk (the non-gamer pass, 6 Dec 2026).
 */
export const CHOOSING_HINT = '[ARROWS] walk up to a POKÉ BALL, then press [SPACE]';
