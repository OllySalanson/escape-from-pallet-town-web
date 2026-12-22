import type { HeldItemId } from '../items';
import { isFirstJob } from '../objectives/contracts';
import { Pokemon } from '../pokemon';
import { Move } from '../pokemon/Move';
import { MOVE_CATALOGUE } from '../pokemon/moveCatalogue';
import { BUTTERFREE, JIGGLYPUFF, PIDGEY, PIKACHU, SQUIRTLE, getSpeciesById } from '../pokemon/species';
import type { TrainerBattle } from '../pokemon/battle/battleEngine';
import type { Direction, GridPosition } from '../movement/gridMovement';
import type { CastCharacterDesignId } from './characterDesigns';
import type { TrainerWatch } from './trainerSight';
import type { WorldMapId } from '../worldMap';
import { builtInSpot } from './builtInSpots';
import { KOGA_BOSS_ID, MISTY_BOSS_ID } from './valeQuarters';

/**
 * The few of the 151 a trainer names that are not one of the seventeen
 * `species.ts` exports by name. Reached by id rather than exported there,
 * because 151 constants would be a list nobody reads.
 */
const KRABBY = getSpeciesById('krabby')!;
const PSYDUCK = getSpeciesById('psyduck')!;
const MEOWTH = getSpeciesById('meowth')!;
const SPEAROW = getSpeciesById('spearow')!;
const RATTATA = getSpeciesById('rattata')!;
const DIGLETT = getSpeciesById('diglett')!;
const SHELLDER = getSpeciesById('shellder')!;

export interface RunTrainerEncounter extends TrainerWatch {
  readonly mapId: WorldMapId;
  readonly position: GridPosition;
  readonly facing: Direction;
  /** Authored checkpoints retain their readable position across seeded runs. */
  readonly fixedPosition?: boolean;
  /**
   * How far ahead this trainer challenges on sight. Omitted is the old
   * behaviour - the player has to walk up and speak to them - which is still
   * what the three ordinary trainers outside the Floodplain route do. See
   * `trainerSight.ts` for why a watch and a body are not the same thing.
   */
  readonly sightRange?: number;
  /**
   * The character design this trainer is drawn from. Omitted is the shared
   * sheet under the amber trainer tint - see `characterPresentation.ts`.
   */
  readonly design?: CastCharacterDesignId;
  /** Somebody who stands and looks and comes at the player with them, and is beaten with them (`planetStandoff.ts`). */
  readonly alongside?: { readonly position: GridPosition; readonly design: CastCharacterDesignId; readonly facing?: Direction };
  /**
   * Set on a boss: the trainer holding a gate shut. Beating one is recorded for
   * good in `raidProgress.defeatedBosses` under this id, every `MapGate` naming
   * it opens in that same raid, and the boss is not there on any later one - so
   * unlike every other trainer, a boss may stand in the lane it guards. The id
   * is what the save keeps, so it must never be reused for a different door.
   */
  readonly bossId?: string;
  /**
   * The boss this one stands only once beaten: a gym leader later in the order
   * (`world/valeQuarters.ts`) is not in his gym at all until the save holds the
   * badge before his, the mirror of `withoutDefeatedBosses` taking a beaten
   * one away. His hall stays open and his gym trainers stand in it, a free
   * look at what he fights with. Koga stands only for a holder of Misty's
   * CASCADE BADGE.
   */
  readonly challengedAfter?: string;
  /**
   * The gear this boss is carrying, handed to the player's pack the first time
   * they beat them.
   *
   * Only a boss hands gear over for certain. A boss is the one fight in the
   * game that is already once per save - a beaten one is dropped by
   * `withoutDefeatedBosses` and what is left is the open gate - so a certain
   * piece stays finite without a second list to keep it so. Everything else
   * that hands the player items repeats, so gear anywhere else is a long shot:
   * a prize laid on its own odds (`filePrizes.ts`), or the treasure roll of a
   * beaten trainer's bag (`trainerBags.ts`), never a basic of one.
   *
   * It drops into the raid's own pack, not into the vault: the piece has to be
   * carried out past whatever is left of the clock and the hunter, and a wipe on
   * the way home loses it for good. That is the point of it - and it is why the
   * gate opens on the win rather than on the extraction, so a raid lost carrying
   * the gear still bought the door.
   */
  readonly carries?: HeldItemId;
  /**
   * The party this trainer fields instead on a raid carrying the first contract
   * - the softer price a fresh save pays while it is still learning the game.
   * Only a toll may carry one: a boss's party is the door, and a door that
   * opened cheaper for a newcomer would stay open for good. See
   * `trainersForContract`.
   */
  readonly firstContractParty?: readonly Pokemon[];
  readonly introLines: readonly string[];
  readonly trainer: TrainerBattle;
}

/** The trainers who hold gates, in authored order. */
export const bossEncounters = (
  trainers: readonly RunTrainerEncounter[],
): readonly (RunTrainerEncounter & { readonly bossId: string })[] =>
  trainers.filter(
    (trainer): trainer is RunTrainerEncounter & { readonly bossId: string } =>
      trainer.bossId !== undefined,
  );

/**
 * The keepers a raid has beaten, whose badges it won: every boss among its
 * trainers whose fight it won, less any it deployed already past. The result
 * screen names their badges; the gates read the same fact off `WorldScene`.
 */
export function bossesBeatenOnRaid(
  trainers: readonly RunTrainerEncounter[],
  defeatedTrainerIds: ReadonlySet<string>,
  beatenBefore: readonly string[],
): readonly string[] {
  return bossEncounters(trainers)
    .filter((boss) => defeatedTrainerIds.has(boss.trainer.id) && !beatenBefore.includes(boss.bossId))
    .map((boss) => boss.bossId);
}

/**
 * A raid's trainers as this save meets them: without the bosses already
 * beaten, and without a boss who will not fight it yet. A boss is beaten once,
 * for good: what is left where they stood is the open gate, which the map
 * captions as open. And a leader later in the gyms' order is not there until
 * the leader before him is beaten (`challengedAfter`), so his doors stay shut
 * however a save gets to his hall.
 */
export const withoutDefeatedBosses = (
  trainers: readonly RunTrainerEncounter[],
  defeatedBosses: readonly string[],
): readonly RunTrainerEncounter[] =>
  withoutBeatenBosses(trainers, defeatedBosses).filter((trainer) => isChallenging(trainer, defeatedBosses));

/**
 * A raid's trainers without the bosses already beaten, and nothing else: what
 * a raid is generated with. A leader who will not fight it yet stays in it,
 * standing out of sight (`isChallenging`), because the badge he waits for can
 * be won in the same raid - Misty beaten, Koga is at the head of his hall when
 * the player walks in - and a raid's trainers are fixed when it deploys. His
 * tile is held for him from the start, so nothing is laid where he will stand.
 */
export const withoutBeatenBosses = (
  trainers: readonly RunTrainerEncounter[],
  defeatedBosses: readonly string[],
): readonly RunTrainerEncounter[] =>
  trainers.filter((trainer) => trainer.bossId === undefined || !defeatedBosses.includes(trainer.bossId));

/**
 * Whether this trainer fights a save that has beaten these bosses: every
 * trainer does, except a leader whose `challengedAfter` is not among them yet.
 * Asked with the bosses beaten so far *this raid* included, so a badge won
 * mid-raid brings the next leader in at once.
 */
export const isChallenging = (trainer: RunTrainerEncounter, defeatedBosses: readonly string[]): boolean =>
  trainer.challengedAfter === undefined || defeatedBosses.includes(trainer.challengedAfter);

/**
 * A raid's trainers as the contract it carries meets them: on a save's first
 * raid, which carries no job, and on a newcomer's first job (`isFirstJob` - the
 * chain's first contract, or the standing board's round nought, which is every
 * new Greystone Vale save's second raid on), every trainer with a
 * `firstContractParty` fields it. That job is the only one a fresh save can
 * carry and every raid on it is fought at the levels a new starter has, so it
 * is "the first raid" however many tries it takes - the teaching Pidgey
 * repeats on the same rule (`teachingEncounter.ts`).
 * Nothing else about the trainer changes: where they stand, what they watch and
 * what they say are the map's, and the price on the road is still on screen.
 */
export const trainersForContract = (
  trainers: readonly RunTrainerEncounter[],
  contractId: string | undefined,
  /** The save's very first raid (`hub/firstRaid.ts`), which carries no job at all. */
  firstRaid = false,
): readonly RunTrainerEncounter[] =>
  trainers.map(({ firstContractParty, ...encounter }) =>
    (firstRaid || isFirstJob(contractId)) && firstContractParty !== undefined
      ? { ...encounter, trainer: { ...encounter.trainer, party: firstContractParty } }
      : encounter,
  );

/**
 * What the bosses just beaten were carrying, and the line that says so.
 *
 * Read from the trainers the raid actually generated, so a boss whose gear is
 * retired stops paying out without anything else changing, and returned as a
 * list rather than added anywhere: the gear belongs in the raid's own pack, and
 * only `WorldScene` holds that.
 */
export function bossGearDropped(
  trainers: readonly RunTrainerEncounter[],
  bossIds: readonly string[],
): readonly { readonly bossId: string; readonly name: string; readonly itemId: HeldItemId }[] {
  return bossEncounters(trainers)
    .filter((boss) => bossIds.includes(boss.bossId) && boss.carries !== undefined)
    .map((boss) => ({
      bossId: boss.bossId,
      name: boss.trainer.name,
      itemId: boss.carries as HeldItemId,
    }));
}

/**
 * A quarry Machop, which knows the one move its trade teaches: Rock Smash, HM06,
 * which a Machop can be taught in FireRed. It was given it when the import could
 * play only the Leer of its first moves and every turn spent on it was free
 * (playtest finding B6); it has had its own Low Kick beside it since 22 Dec 2026.
 */
const quarryMachop = (level: number): Pokemon => {
  const machop = new Pokemon(getSpeciesById('machop')!, level);
  machop.restoreMoveset([...machop.moves.map((move) => move.base.name), 'Rock Smash'], []);
  return machop;
};

const createTrainer = (
  id: string,
  name: string,
  party: readonly Pokemon[],
  defeatText: string,
  /** Two puts a pair on the field at once - see `TrainerBattle.unitCount`. */
  unitCount = 1,
): TrainerBattle => ({ id, name, party, defeatText, unitCount });

/**
 * What every toll is held to: a trainer who holds no gate stands up again every
 * raid and is paid in supplies, so **every starter has to be able to pay it**.
 * Measured over the real engine (`tools/trainers/tolls.mts`, held by
 * `tolls.test.ts`): each starter alone, at the level the toll is met at, with
 * the three Potions a raid carries, in the weather of the toll's own tile, wins
 * at least `floor` of the time, and no starter is more than `spread` behind
 * another. A toll is cheaper for whoever has the matchup - that is what a
 * matchup is - but it may never be a starter lottery.
 *
 * The tolls on the three small maps and in Viridian City are met at level 8,
 * once the first contract is banked; the forest's are deeper and met at 10.
 * Raider Maya is the one toll on the first road and is met at level 5, so she
 * is held to her own numbers in `floodplainCheckpoint.test.ts` instead.
 *
 * The band was set when every species took FireRed's own learnset (the
 * captain, 2026-10-11), which left a Bulbasaur with nothing typed before Vine
 * Whip at 10 and a Squirtle with nothing but a 20-power Bubble before Water Gun
 * at 13, against a Charmander with Ember from 7.
 *
 * It was 60% and 35 points until foes stopped wasting turns (22 Dec 2026,
 * `docs/screens/no-wasted-turns/`): four of the retired maps' tolls used to throw
 * a powder at somebody already poisoned, and a Squirtle now wins about 60% of
 * those rather than 90%. Taking the difference out of their levels is the
 * balance stage's.
 */
export const TOLL_BAND = {
  floor: 0.55,
  spread: 0.45,
  potions: 3,
  levelOn: (mapId: WorldMapId): number => (mapId === 'viridian-forest' ? 10 : 8),
  /**
   * The tolls held to numbers of their own rather than to the band: Maya on the
   * first road, a gym's own trainers, who show its leader's combo at a lower
   * level, and the trainers of the quarter behind it, who fight the way its
   * leader does at the level a team that beat her is at - all held to the
   * gym's reference teams (`quarterPuzzle.test.ts`). They stand off the walk to
   * the leader and off the quarter's roads, so nobody has to pay them.
   */
  heldElsewhere: [
    'floodplain-checkpoint-maya',
    'vale-gym-misty-diana',
    'vale-gym-misty-luis',
    'vale-coast-fisherman-hal',
    'vale-coast-swimmer-nell',
    'vale-gym-koga-nate',
    'vale-gym-koga-phil',
    'vale-coast-diver-coral',
    'vale-coast-rates-man-odd',
    'vale-coast-cove-grunt',
    'vale-coast-carter-mags',
    'vale-coast-wrecker-tobin',
    'vale-marsh-poacher-vince',
    'vale-marsh-ranger-moss',
    'vale-marsh-salvager-ned',
    'vale-marsh-wrecker-bess',
  ] as readonly string[],
} as const;

/** A move of the catalogue by the name a party says it in. */
const moveNamed = (name: string): Move => {
  const base = Object.values(MOVE_CATALOGUE).find((move) => move.name === name);
  if (!base) {
    throw new Error(`no move called '${name}'`);
  }
  return new Move(base);
};

/**
 * A gym Pokemon, knowing the moves its leader taught it rather than the four
 * its level leaves it. A gym is a designed fight - setter and payoff - and the
 * setter's move is often a FireRed machine its leader would have used on it:
 * Rain Dance is TM18, which FireRed lets every Water type here learn
 * (`tools/moves/frlg-machines.json`), but which the game does not ship as a
 * disc, so `restoreMoveset` would refuse it. Every move named is FireRed's own.
 */
const gymPokemon = (speciesId: string, level: number, moves: readonly string[]): Pokemon => {
  const pokemon = new Pokemon(getSpeciesById(speciesId)!, level);
  pokemon.moves = moves.map(moveNamed);
  return pokemon;
};

/**
 * Misty's gym hall in the vale's file (`gullStrand.ts`), and where she and her
 * trainers stand in it. The hall is FireRed's Cerulean Gym, a pool crossed by
 * walkways (`maker/areas.ts`), and they stand where FireRed stands its own:
 * Misty on her dais across the water, the picnicker at the end of the
 * walkway past it, and the swimmer - on the boards here, with nothing to swim
 * in - on the loop round the west of the pool, off the walk up the middle.
 */
export const MISTY_GYM_HALL = 'strand-cerulean-gym';
export const MISTY_GYM_SPOTS = {
  misty: { x: 8, y: 6 },
  diana: { x: 4, y: 7 },
  luis: { x: 6, y: 13 },
} as const;

/** A spot in Misty's hall, as a tile of the vale's played grid. */
const inMistysHall = (spot: { readonly x: number; readonly y: number }) =>
  builtInSpot('greystone-vale', { area: MISTY_GYM_HALL, ...spot });

/**
 * Koga's gym hall in the vale's file (`tanglewood.ts`), and where he and his
 * trainers stand in it. The hall is Fuchsia Gym, its maze two walls the walk
 * to him turns round (`maker/areas.ts`): Koga on his dais at the back, the
 * juggler in the far corner of the middle aisle and the tamer at the west end
 * of the hall by the door, each off the walk.
 */
export const KOGA_GYM_HALL = 'tanglewood-fuchsia-gym';
export const KOGA_GYM_SPOTS = {
  koga: { x: 7, y: 4 },
  nate: { x: 14, y: 8 },
  phil: { x: 1, y: 11 },
} as const;

/** A spot in Koga's hall, as a tile of the vale's played grid. */
const inKogasHall = (spot: { readonly x: number; readonly y: number }) =>
  builtInSpot('greystone-vale', { area: KOGA_GYM_HALL, ...spot });

/**
 * A trainer standing in a gym's quarter, off its roads (`coastQuarter.test.ts`,
 * `marshQuarter.test.ts`): two on two, playing a combo the way the quarter's
 * gym does (`ai: 'gym'`), and spoken to rather than watching, so a team that
 * would rather not pay walks round. Measured against the quarter's own
 * reference teams, never the toll band (`quarterPuzzle.test.ts`). The coast
 * hunt of 11 Nov 2026 found seven of them, and the Safari Marsh two more,
 * still fielding first-raid toll teams of levels 5 to 8 behind gyms of 15 and
 * 20, every one going down to a single hit.
 */
const quarterTrainer = (
  id: string,
  name: string,
  position: GridPosition,
  facing: Direction,
  design: CastCharacterDesignId,
  introLines: readonly string[],
  party: readonly Pokemon[],
  defeatText: string,
): RunTrainerEncounter => ({
  mapId: 'greystone-vale',
  position,
  facing,
  fixedPosition: true,
  design,
  introLines,
  trainer: { ...createTrainer(id, name, party, defeatText, 2), ai: 'gym' },
});

/**
 * These encounters are created for each WorldScene so defeated trainers and
 * battle-only Pokemon state never leak between raids.
 */
export const createRunTrainerEncounters = (): readonly RunTrainerEncounter[] => [
  {
    // The price of the fast road. The shore road narrows to one tile between
    // thicket, and Maya looks straight up it - but from the tile *below* its
    // mouth, off the road, which runs east and west across in front of her. In
    // the narrows she would be a locked door; here the road is open and quick,
    // and what it costs is walking the four tiles she can see. The reeds leave
    // the road a row above the narrows and come back to it round underneath
    // her, never crossing her line, so they are a real way round. The tile at
    // 22,21 is one step outside her watch: the player reads her, and the price,
    // from a junction they can still turn round at.
    mapId: 'floodplain-relay',
    position: { x: 22, y: 26 },
    facing: 'up',
    fixedPosition: true,
    sightRange: 4,
    design: 'beauty',
    introLines: [
      'MAYA HAS THE ROAD IN SIGHT.',
      'The reeds go around. The road goes through me.',
    ],
    trainer: createTrainer(
      'floodplain-checkpoint-maya',
      'RAIDER MAYA',
      // The toll on the first road a new player walks, and the only authored
      // fight a fresh level-5 starter can be standing in front of ten steps
      // into its first raid. It is priced to be **paid**, not to be a door:
      // Maya holds no gate, carries no `bossId` and stands up again on every
      // later raid, so "come back stronger" buys nothing here that is not
      // bought again next time. What the road is worth is measured - from the
      // lost kit it is two steps and nine tall-grass steps shorter than the
      // reeds to the South Gate, and forty steps shorter to anything east - so
      // the price has to be a raid's supplies, not a raid.
      //
      // Two level-7s were a wall, not a toll. A level-5 starter has 16-17 HP
      // against their 38 and won 0% of the time with the whole pack open, 0% at
      // level 6, and at level 10 with nothing packed it was still 10% for the
      // Fire starter and 24% for the Grass one against 100% for the Water one -
      // which is a starter lottery on the first road of the game.
      //
      // Two of the reeds' own Pidgey, at the levels the reeds hold them,
      // measured over the real engine at the level a player actually arrives
      // at, in the rain this place has (`trainerMeasure.ts`, 400 trials,
      // Potions drunk out of the pack exactly as `battleItems.ts` charges them
      // - a turn each). Both know Tackle and nothing else - FireRed's Pidgey
      // learns Sand-Attack at 5 and both stand under it - so there is no type
      // in this fight at all and no starter can have been tuned to. At level 5,
      // at the Unity formulas this game used until 22 Nov 2026, on full HP with
      // the loadout's three Potions a starter won 72/84/90%
      // (Bulbasaur/Charmander/Squirtle); walking in at 60% health 40/66/69%;
      // with an empty pack 4/16/4%. By level 6 it was 92/94/92% and by level 7
      // one Potion was the whole price. So the fight is decided by the
      // condition you arrive in and the supplies you are willing to spend on
      // it - both of them things a player chooses - and not by the 6.25%
      // critical roll that decided it when one hit was a third of the bar.
      //
      // She fielded a Pikachu behind the Pidgey until every species took
      // FireRed's own learnset (the captain, 2026-10-11): a FireRed Pikachu
      // knows Thunder Shock from level 1, and a level-5 Squirtle with the pack
      // beat her 2% of the time against a Bulbasaur's 89% - a starter lottery
      // on the first road of the game.
      //
      // It is fought in rain, because THE REEDBEDS is one of the three rain
      // districts (`districts.ts`): rain is inert while nobody has a typed
      // move, and from level 7 it halves the Fire starter's Ember.
      // `floodplainCheckpoint.test.ts` reads the weather off her own tile
      // rather than naming it.
      //
      // The lead is the teaching fight's own species: the opening battle is
      // one Pidgey, and the checkpoint is that Pidgey with another behind it.
      //
      // And a Sandshrew off the sand of the shore road, since this game took
      // FireRed's own stat and damage formulas (22 Nov 2026). In whole numbers
      // a fresh Charmander's Scratch is a point harder than a Tackle into a
      // Pidgey's Defence of 8 - 5 against 4 - so the two Pidgey alone were free
      // for the Fire starter (100% healthy, 94% hurt, 84% bare) and a price for
      // the other two, and no party of Pidgey was a price for all three. A
      // Sandshrew's Defence of 11 rounds Scratch and Tackle to the same hit,
      // so the third Pokemon is the one that has to be paid for by everybody.
      // At level 5 with the pack a starter now wins 97/85/85%
      // (Charmander/Squirtle/Bulbasaur), at 60% health 82/52/52%, bare 0%; at
      // level 6 with the pack 100/97/97%. In this rain the Fire starter's
      // Ember is halved, so at level 7 it wants two Potions (99%) where the
      // other two want one, and by level 8 one is the whole price for anyone.
      [new Pokemon(PIDGEY, 4), new Pokemon(PIDGEY, 4), new Pokemon(getSpeciesById('sandshrew')!, 4)],
      'The checkpoint is open. Move before the hunter closes in.',
    ),
    // The first contract meets her a little softer, which is the captain's
    // answer (2026-10-12) to a new player wiping at her on their first raids:
    // the same three, her lead a level down, at the teaching Pidgey's own
    // level. A fresh level-5 starter arriving healthy with the pack wins
    // 99/92/92% (Charmander/Squirtle/Bulbasaur, against 97/85/85% above), at
    // 60% health 90/66/66%, bare 0-1% - still a price, paid in supplies. What
    // the whole first raid costs, the reeds included, is
    // `tools/encounters/firstRaid.mts`. Every later raid meets the party above,
    // and by then the player is level 6 or more.
    firstContractParty: [new Pokemon(PIDGEY, 3), new Pokemon(PIDGEY, 4), new Pokemon(getSpeciesById('sandshrew')!, 4)],
  },
  // The Floodplain's three doors, and who holds each. One fight opens two: the
  // door in front of the player, and a second somewhere they have already been,
  // so beating a boss is also finding out how the map was joined up all along.
  {
    // Holds the towered bridge off Market Isle, which is the only way east.
    // Beating him also lowers the chain on the orchard ford, so the way back
    // from the east bank is a wade to the square rather than the walk round.
    mapId: 'floodplain-relay',
    position: { x: 33, y: 33 },
    facing: 'down',
    fixedPosition: true,
    sightRange: 1,
    bossId: 'floodplain-toll-keeper',
    // The first door, so the first piece: a Quick Claw is the gentlest of the
    // four to read - you either went first or you did not - and it changes a
    // fight without changing how much of it you survive.
    carries: 'quick-claw',
    design: 'sailor',
    introLines: [
      'TOLLMAN BRIGGS HOLDS THE BRIDGE.',
      'Everything east of this river pays me first. So do you.',
    ],
    trainer: createTrainer(
      'floodplain-toll-keeper-briggs',
      'TOLLMAN BRIGGS',
      [new Pokemon(PIDGEY, 8), new Pokemon(SQUIRTLE, 9)],
      'Bridge is yours, and the ford with it. Mind the mill - the race is not mine to open.',
    ),
  },
  {
    // Holds the gatehouse that stands in the mill race, which is the keep's
    // moat. He has the sluice shut, so the river is up: beating him drops it,
    // and the old causeway between the keep and the Landing comes out of the
    // water. The tower the player has looked at since their first step turns
    // out to be next door.
    mapId: 'floodplain-relay',
    position: { x: 47, y: 22 },
    facing: 'down',
    fixedPosition: true,
    sightRange: 1,
    bossId: 'floodplain-sluice-keeper',
    // The hardest of the three doors, and the piece that most changes a long
    // raid: Leftovers is HP the Pokemon Center would otherwise charge raid time
    // for.
    carries: 'leftovers',
    design: 'hiker',
    introLines: [
      'SLUICE KEEPER DANE HOLDS THE GATEHOUSE.',
      'I keep the water high and the keep dry. Nobody walks in.',
    ],
    trainer: createTrainer(
      'floodplain-sluice-keeper-dane',
      'SLUICE KEEPER DANE',
      // Re-measured once every species fought with FireRed's own learnset and
      // Tackle with FireRed's own numbers (the captain, 2026-10-11): the party
      // was an 83% rung, a rung easier than Gatekeeper Ross before him -
      // FireRed's Tackle is 35 and misses one time in twenty, and every one of
      // his three throws it. His Squirtle two levels up puts it at 71%
      // (`trainerLadder.test.ts`), with a lone Charmander 14 on 43%.
      [new Pokemon(SQUIRTLE, 12), new Pokemon(JIGGLYPUFF, 10), new Pokemon(PIKACHU, 12)],
      'Gate is open. I am letting the sluice go too - watch the river by the Landing.',
    ),
  },
  {
    // Holds the gap in the orchard's back fence, with the vault behind it.
    // Beating her also unbars the causeway from the vault to the South Gate
    // road, so what is carried out of the vault has a short way home.
    //
    // **The one double battle in the game, and this is why it is here.**
    // A double battle is two decisions a turn instead of one, and in a raid
    // measured in the player's patience that has to be bought. Every other
    // authored fight is the wrong place for it: Maya and the three route
    // trainers are *tolls*, paid on a route you can walk round, and a toll that
    // takes twice the thinking is a toll nobody pays twice; Briggs is the first
    // door in the game and is met by whoever walks east first. Holt is the last
    // door in walking order on the vast map - she is behind Briggs, so no fresh
    // save can meet her - she is the top of the measured ladder already, and
    // what is behind her fence is the vault, which is the largest permanent
    // thing this map hands out. A fight worth two decisions a turn is a fight
    // you only have once, with the biggest door behind it.
    //
    // Three things were measured rather than argued
    // (`tools/trainers/report.mts`, 300 seeded fights):
    //
    //  - **It costs nothing to a player who brought one Pokemon.** A double
    //    battle needs two able Pokemon a side and the engine refuses the second
    //    slot when the player has nobody for it, so a lone Charmander, Squirtle
    //    or Bulbasaur fights exactly the fight it fought before - 24%, 12%, 0%,
    //    unmoved to the point.
    //  - **It is harder for the player who brought a team**, which is who
    //    actually reaches it: a Charmander 12 with a Pidgey 10 goes from 73% to
    //    48%, which puts the last door level with Dane instead of a third
    //    easier than him. A party of three barely notices (78% to 77%), because
    //    depth is the answer to two at once, and that is the lesson the door is
    //    there to teach.
    //  - **It is shorter, not longer.** The party is the same three Pokemon and
    //    both of yours swing every turn, so the same fight takes 3.8 turns
    //    instead of 8.8 and puts 25 lines of log on screen instead of 33. What
    //    doubles is the decisions, not the reading - which is the only version
    //    of this mechanic a five-minute raid can afford.
    mapId: 'floodplain-relay',
    position: { x: 53, y: 44 },
    facing: 'up',
    fixedPosition: true,
    sightRange: 1,
    bossId: 'floodplain-orchard-warden',
    // The warden keeps what is buried past her rows, and what she keeps is the
    // one piece that answers a raid ending: a Focus Band is a Pokemon that does
    // not come home in the ledger.
    carries: 'focus-band',
    design: 'straw-hat',
    introLines: [
      'WARDEN HOLT HOLDS THE ORCHARD FENCE.',
      'The rows are mine and so is what is buried past them.',
      'And I do not work these rows on my own. Both of mine, at once.',
    ],
    trainer: createTrainer(
      'floodplain-orchard-warden-holt',
      'WARDEN HOLT',
      [new Pokemon(BUTTERFREE, 11), new Pokemon(PIDGEY, 11), new Pokemon(JIGGLYPUFF, 12)],
      'Go on through. The causeway out the far side is unbarred - it lands you on the gate road.',
      2,
    ),
  },
  {
    // Holds the head of the quarry incline, which is the only way down off the
    // top bench: the floor, the pit and the level through the hill are all
    // behind him, and so is the short way home, because the level comes out on
    // Hollow Beck a few steps from the mill.
    mapId: 'floodplain-relay',
    position: { x: 65, y: 10 },
    facing: 'down',
    fixedPosition: true,
    sightRange: 1,
    bossId: 'floodplain-quarry-foreman',
    design: 'heavy-man',
    introLines: [
      'FOREMAN RUDD IS AT THE INCLINE HEAD.',
      'Nothing goes down that face without me on the brake. Nothing.',
    ],
    trainer: createTrainer(
      'floodplain-quarry-foreman-rudd',
      'FOREMAN RUDD',
      // Rock and Ground, which is the one thing this map's ladder has never
      // had: every other door is Normal, Flying, Water and Electric. Measured
      // over the real engine with `tools/trainers/report.mts` against the four
      // reference parties and held on the ladder in `trainerLadder.test.ts` -
      // this door is met after the sluice keeper, so it may not be a rung
      // easier.
      //
      // Re-measured on 2026-10-06 against FireRed's rules (see Vance): with its
      // Machop at 11 a lone Charmander 14 won 75%, on the edge of the band, and
      // at 12 it is 71%, a 79% rung. At FireRed's stat and damage formulas (22
      // Nov 2026) it measured a 76% rung against the sluice keeper's 63%, a
      // rung easier than the door before it, so the Geodude is 12 as well: a
      // 69% rung, a lone Charmander 14 on 45%.
      [new Pokemon(getSpeciesById('geodude')!, 12), quarryMachop(12), new Pokemon(getSpeciesById('sandshrew')!, 12)],
      'Take it down, then. The level through the hill is open too - it comes out on the beck.',
    ),
  },
  {
    // The last door on the map in walking order, and the one that joins its two
    // halves: the crest of the sea wall is the only dry road along the bottom
    // and the only way down onto the sands, and the sands are how the wharf and
    // the breach turn out to be the same place at low water.
    mapId: 'floodplain-relay',
    position: { x: 99, y: 109 },
    facing: 'left',
    fixedPosition: true,
    sightRange: 1,
    bossId: 'floodplain-sea-wall-keeper',
    design: 'bald-man',
    introLines: [
      'BANKSMAN NYE HAS THE WALL STILE.',
      'The wall is mine to walk and the gap is mine to watch. You are neither.',
    ],
    trainer: createTrainer(
      'floodplain-sea-wall-keeper-nye',
      'BANKSMAN NYE',
      [new Pokemon(getSpeciesById('krabby')!, 12), new Pokemon(getSpeciesById('psyduck')!, 12), new Pokemon(getSpeciesById('poliwhirl')!, 13)],
      'Go on over, then. The hard in the wharf wall is unbarred - you can walk the sands back at low water.',
    ),
  },
  {
    // A toll on the drove, the way Maya is a toll on the shore road: the fen
    // either side of it is a way round that costs encounters instead. Quill
    // stands below the mouth of the narrows between two pollards, off the road,
    // so the price is read from a junction the player can still turn at.
    mapId: 'floodplain-relay',
    position: { x: 101, y: 61 },
    facing: 'up',
    fixedPosition: true,
    sightRange: 4,
    design: 'youngster',
    introLines: [
      'LENGTHSMAN QUILL HAS THE DROVE IN SIGHT.',
      'Banks, drains and the road between them. All three of them are mine.',
    ],
    firstContractParty: [new Pokemon(getSpeciesById('psyduck')!, 4)],
    trainer: createTrainer(
      'floodplain-levels-lengthsman-quill',
      'LENGTHSMAN QUILL',
      // A toll, so held to the toll band (see `TOLL_BAND` below): Bellsprout
      // 7 and Venonat 8 cost a level-8 starter with the pack 96/100/37%
      // (Bulbasaur/Charmander/Squirtle) once every species fought with
      // FireRed's own learnset - a Bellsprout's Vine Whip is twice over on a
      // Squirtle that has nothing but Tackle and Bubble until 13. The fen's own
      // Psyduck in its place, behind the Venonat, is 86/95/80%. The Psyduck is a
      // level down since foes stopped wasting turns (22 Dec 2026): a starter with
      // only its first move wins 96/98/98 of a hundred, from 53/89/81.
      [new Pokemon(getSpeciesById('venonat')!, 7), new Pokemon(PSYDUCK, 7)],
      'Road is yours. Mind the drains - they are deeper than they look.',
    ),
  },
  {
    // The bridge is the direct line from the allotments to the South Gate, and
    // Lee stands in the gap in the fence at its foot: the fast crossing has a
    // toll, the fords either side of it do not, and the three land you in
    // different thirds of the south.
    mapId: 'pallet-town',
    position: { x: 13, y: 31 },
    facing: 'up',
    fixedPosition: true,
    introLines: ['HEY, RUNNER!', 'This is the quick way over. Quick costs.', 'Let me see your team!'],
    // Lee is the first authored trainer a new player meets. A Bulbasaur here
    // made the fight a starter lottery at level 7 - 9% for Bulbasaur against
    // 95% for Charmander - because Grass is resisted by the whole early roster.
    // A Squirtle gives every starter a real matchup to read.
    // A newcomer's first job meets every map-file team softened, so a lone
    // fresh starter wins about three fights in four bare, without a Potion
    // drunk: the first trainer by Mill Square wiped five new friends' first
    // raids out of five (AI playtest 2, 22 Nov 2026), Lee's Pidgey 5 and
    // Squirtle 6 beating a lone level 5 starter 99 fights in 100. Measured
    // in `firstJobTrainers.test.ts`.
    //
    // Since foes stopped wasting turns (22 Dec 2026) the Pidgey is a level
    // down: a level-8 starter with only its first move beat the two in
    // 88/88/92 of a hundred before that, 74/86/83 after, and 100/99/100 now.
    firstContractParty: [new Pokemon(getSpeciesById('pidgey')!, 3), new Pokemon(getSpeciesById('squirtle')!, 3)],
    trainer: createTrainer(
      'grass-scout-lee',
      'SCOUT LEE',
      [new Pokemon(PIDGEY, 4), new Pokemon(SQUIRTLE, 6)],
      'Nice footwork. The route is yours... for now.',
    ),
  },
  {
    // Pallet's one boss. The far bank of the millpond is the mill's own ground
    // and Vance keeps it: he stands on the pond lane with the towpath gate at
    // his shoulder, watching the single tile in front of it, so the lane east
    // is free and stepping up to the hurdle is the decision to fight. Beating
    // him opens the foot of the towpath as well, and the town turns out to be a
    // ring - square to South Gate without crossing the leat at all.
    //
    // A miller in flour-white, and the only figure in the game drawn from that
    // sheet: the survey caught two trainers being read as each other because
    // they shared a sheet and a job title, so a new boss gets a design and a
    // trade nobody else has.
    mapId: 'pallet-town',
    position: { x: 28, y: 12 },
    facing: 'left',
    fixedPosition: true,
    sightRange: 1,
    bossId: 'pallet-mill-keeper',
    design: 'heavy-man',
    introLines: [
      'MILLER VANCE HOLDS THE TOWPATH.',
      'Everything this side of the water turns my wheel. Walk on.',
    ],
    trainer: createTrainer(
      'pallet-mill-keeper-vance',
      'MILLER VANCE',
      // Measured over the real engine against Wren's, because Pallet and Route
      // 1 unlock together and their bosses are the same rung: seven party
      // builds from a fresh starter to three at twelve, best damaging move
      // every turn, no items. Vance wins 51% of them to Wren's 50%. The first
      // try - Squirtle 10, Pidgey 11, Butterfree 12 - was harder than the
      // Floodplain's last boss on the gentlest map in the game, which is what
      // measuring rather than guessing caught. The mill's own, and the one
      // party in the game with no Pidgey and no Pikachu in it.
      //
      // Re-measured on 2026-10-06, once the battle rules were FireRed's: the
      // first numbers here were taken while a trainer's replacement still
      // attacked in the turn its predecessor fell, a free hit on every
      // knockout, so every party with a second Pokemon measured harder than
      // it was. Without it this party was an 89% rung and a lone Charmander 14
      // won 77%, over the band; the Squirtle a level up (9 to 10) puts it at
      // 81% with the Charmander on 61% (`trainerLadder.test.ts`).
      //
      // Re-measured once every species fought with FireRed's own learnset (the
      // captain, 2026-10-11): FireRed's Butterfree knows Confusion from the
      // moment it evolves, which took a Bulbasaur 14 to nil against this mill
      // and the door to a 53% rung - a starter lottery, and harder than Salter
      // Cobb behind it. The mill's own rats instead: a Rattata 11 makes it a
      // 73% rung, with the starters at 14 on 53/72/93% (Charmander/Squirtle/
      // Bulbasaur) and the team on 74%.
      [new Pokemon(JIGGLYPUFF, 9), new Pokemon(SQUIRTLE, 10), new Pokemon(RATTATA, 11)],
      'Towpath is yours, head and foot. Mind the stair - it is a long drop and a short way home.',
    ),
  },
  {
    // The quarry is the far end of the valley from the square, so the fight in
    // it is an opportunity rather than a toll: Finn stands on the floor beside
    // the pool, off the track, and has to be spoken to.
    mapId: 'pallet-town',
    position: { x: 58, y: 19 },
    facing: 'left',
    fixedPosition: true,
    design: 'heavy-man',
    introLines: ['You came up the RIDE for this?', 'There is nothing in that level worth a bruise.', 'Prove me wrong.'],
    firstContractParty: [new Pokemon(getSpeciesById('diglett')!, 4)],
    trainer: createTrainer(
      'pallet-quarry-breaker-finn',
      'BREAKER FINN',
      // Held to the toll band (`TOLL_BAND`): a Rattata of 8 knows FireRed's
      // Quick Attack, and against Bulbasaur's and Squirtle's FireRed kits it
      // was 27/78/27% (Bulbasaur/Charmander/Squirtle, level 8, the pack). At
      // 6, under its Quick Attack, it is 72/97/75%. A Geodude of 6 in its place
      // (22 Nov 2026), because this is the team every hiker and breaker on the
      // vale fields and a FireRed Hiker is Rock and Ground: 99/99/100% at the
      // same seed, with the pack, where the Rattata was 89/99/91%.
      //
      // The Geodude stands at 4 since foes stopped wasting turns (22 Dec 2026):
      // it no longer curls up when it can curl no tighter. A level-8 starter
      // that knows only its first move, which is how a newcomer fights HIKER
      // PELL, beat the 6 in 51/71/81 of a hundred before that and 7/23/23
      // after; it beats the 4 in 80/72/85. Foes get smarter, never harder.
      //
      // And the Geodude comes out first (22 Dec 2026). Sand thrown in your eyes
      // stays there, so with the Diglett first every blow at the Geodude behind
      // it was thrown half blind. The same two the other way about: 98/99/98 of
      // a hundred for that newcomer at level 8 and 89/95/95 at 7, where it was
      // 15/37/49, and up to ten turns shorter.
      [new Pokemon(getSpeciesById('geodude')!, 4), new Pokemon(DIGLETT, 7)],
      'Level is yours. Mind the pit - it is deeper than it looks.',
    ),
  },
  {
    // On the green lane through the old fields, where the drove comes down.
    // The lane is two tiles wide, so he is a fight rather than a door.
    mapId: 'pallet-town',
    position: { x: 44, y: 56 },
    facing: 'left',
    fixedPosition: true,
    design: 'lass',
    introLines: ['These closes are mine to walk.', 'You want the sea road? It goes past me.'],
    trainer: createTrainer(
      'pallet-drover-ash',
      'DROVER ASH',
      // FireRed's Jigglypuff learns nothing that hurts before Pound at 9, so
      // a Jigglypuff 8 is a Pokemon that can only sing - `trainers.test.ts`
      // refuses one. At 9 it leads, because as the anchor it outlasts a
      // Squirtle that is fighting with Tackle (14% for that Squirtle), and the
      // Meowth behind it at 5 keeps the toll in the band (`TOLL_BAND`):
      // 88/96/61% (Bulbasaur/Charmander/Squirtle, level 8, the pack).
      [new Pokemon(JIGGLYPUFF, 9), new Pokemon(MEOWTH, 5)],
      'Go on down. The salter will not be so soft.',
    ),
  },
  {
    // On the hard, above the tide line. The ferry is the exit behind him and
    // he is beside the route to it rather than on it.
    mapId: 'pallet-town',
    position: { x: 39, y: 72 },
    facing: 'left',
    fixedPosition: true,
    introLines: ['Waiting on the boat as well?', 'It comes when it comes. Time for one, then.'],
    firstContractParty: [new Pokemon(getSpeciesById('shellder')!, 4)],
    trainer: createTrainer(
      'pallet-netter-pike',
      'NETTER PIKE',
      // Held to the toll band (`TOLL_BAND`): his Spearow's Peck is twice over
      // on a Bulbasaur, and with FireRed's kits a level-8 starter with the
      // pack won 16/59/22% (Bulbasaur/Charmander/Squirtle). A Shellder out of
      // the nets instead - at 7, under the Icicle Spear FireRed teaches it at
      // 8 - is 100/89/99%: the Krabby is the price, and it is Charmander's.
      [new Pokemon(SHELLDER, 7), new Pokemon(KRABBY, 8)],
      'Tide is out and so am I. Deck is yours till the boat comes.',
    ),
  },
  {
    // Pallet's second boss, and the far end of the map from the first. Cobb
    // keeps the neck onto the headland, standing on it with the gate at her
    // back; beating her opens the steps down its west face onto the hard, so
    // the south turns out to be a ring exactly as the town does.
    //
    // Her party is the water she works in, and it was chosen over the real
    // engine rather than guessed (`tools/trainers/report.mts`, 160 fights a
    // cell). The first try - a Psyduck and a Krabby a level higher - measured
    // 3% for a levelled Charmander and 98% for a Bulbasaur, which is a lottery
    // rather than a door. What it settled on is a Normal lead so a Fire starter
    // has something to hit, and two Waters behind it: 19% / 63% / 99% for the
    // three lone starters and 86% for the small team, which is a boss you bring
    // a second Pokemon to. A Grass lead walks it, and that is a type matchup
    // against three Water-and-Normal rather than a boss changing rung.
    mapId: 'pallet-town',
    position: { x: 55, y: 66 },
    facing: 'down',
    fixedPosition: true,
    bossId: 'pallet-salt-keeper',
    design: 'lass',
    introLines: [
      'SALTER COBB KEEPS THE NESS.',
      'Pans, wall and light. Nobody walks out there on my say-so.',
    ],
    trainer: createTrainer(
      'pallet-salt-keeper-cobb',
      'SALTER COBB',
      [new Pokemon(MEOWTH, 10), new Pokemon(PSYDUCK, 11), new Pokemon(KRABBY, 11)],
      'Ness is yours, gate and steps. The light is still lit - mind what is under it.',
    ),
  },
  {
    // The third way across the braid is a gap one tile wide below the middle
    // field's south door, and June stands in it: she holds the crossing and the
    // door together, and the roads still go round her. She was a second RAIDER MAYA with the
    // checkpoint's own Pikachu and Pidgey, and a player who beats Maya on the
    // Floodplain and meets her again one map over reads it as a bug. The lead
    // is a Jigglypuff because no other trainer fields one and, at level 7, it
    // fights with the same Tackle and Growl the Pikachu did - a different
    // fight to look at, at the price the route was already measured against.
    mapId: 'route-1',
    position: { x: 16, y: 19 },
    facing: 'down',
    fixedPosition: true,
    design: 'lass',
    introLines: ['NO ONE loots Route 1 for free!', 'My partner is ready!'],
    trainer: createTrainer(
      'route-lass-june',
      'LASS JUNE',
      // FireRed's Jigglypuff learns nothing that hurts before Pound at 9, so
      // a Jigglypuff 7 is a Pokemon that can only sing - `trainers.test.ts`
      // refuses one. At 9, with the Pidgey a level down, the toll is in the
      // band (`TOLL_BAND`): 87/96/64% (Bulbasaur/Charmander/Squirtle, level 8,
      // the pack).
      [new Pokemon(JIGGLYPUFF, 9), new Pokemon(PIDGEY, 6)],
      'You earned your way past me. Keep moving!',
    ),
  },
  {
    // The first boss. Wren stands in the spur off the east road with the
    // Overlook Gate at their back, and watches only the spur tile in front of
    // them: the road itself stays free, and stepping off it towards the gate is
    // the decision to fight. The party is longer and higher than anything else
    // on the route, which is what makes the door worth coming back for.
    mapId: 'route-1',
    position: { x: 25, y: 7 },
    facing: 'left',
    fixedPosition: true,
    sightRange: 1,
    bossId: 'overlook-warden',
    // The only door off the Floodplain, and the only piece with a price on it.
    // A Life Orb is carried by a player who has already decided a shorter fight
    // is worth the HP, which is exactly who walks up to Wren's fence.
    carries: 'life-orb',
    introLines: [
      'WARDEN WREN HOLDS THE OVERLOOK GATE.',
      'Nobody has seen the far side of this fence. Earn it.',
    ],
    trainer: createTrainer(
      'overlook-warden-wren',
      'WARDEN WREN',
      [new Pokemon(PIDGEY, 9), new Pokemon(JIGGLYPUFF, 9), new Pokemon(PIKACHU, 11)],
      'The gate is yours. It stays open - I am done holding it.',
    ),
  },
  {
    // The drove between the steading's two paddocks is the third way south -
    // parallel to both roads and shorter than either from the orchard - and a
    // thorn narrows it to one tile where Nell stands. She is the same kind of
    // price LASS JUNE is at the other end of the map: a locked door with a way
    // round, and the way round is the orchard's own south lane, which is
    // twenty-two steps longer (`route1.test.ts`). Spoken to rather than
    // watched, because the narrows is hers and a watch would charge for a step
    // the player had no way to read before taking it.
    mapId: 'route-1',
    position: { x: 48, y: 26 },
    facing: 'up',
    fixedPosition: true,
    design: 'woman',
    introLines: ['This is a WORKING drove.', 'Nobody walks it for nothing.'],
    firstContractParty: [new Pokemon(getSpeciesById('caterpie')!, 3), new Pokemon(getSpeciesById('meowth')!, 3)],
    trainer: createTrainer(
      'route-orchardist-nell',
      'ORCHARDIST NELL',
      // Held to the toll band (`TOLL_BAND`): an Oddish drains a Squirtle that
      // has nothing but Tackle and a resisted Bubble, and with FireRed's kits
      // a level-8 starter with the pack won 93/97/29% (Bulbasaur/Charmander/
      // Squirtle). The orchard's other pest, a Caterpie off the trees, is
      // 90/98/87%. It is a level down since foes stopped wasting turns (22 Dec
      // 2026): a starter with only its first move wins 86/92/96, from 84/90/94.
      [new Pokemon(getSpeciesById('caterpie')!, 6), new Pokemon(MEOWTH, 8)],
      'Go on then. Mind the gates on your way down.',
    ),
  },
  {
    // The toll on the east road, and the one watch on this map. Gil stands on
    // the ford itself and watches the tile beside him, so the crossing is two
    // tiles wide and he covers both of them - which is a wall only if the map
    // has one road. It has two: the whole west road, the plank bridge and the
    // drove are the way round, and they are the longer way. That is what makes
    // him a toll rather than a door.
    mapId: 'route-1',
    position: { x: 28, y: 44 },
    facing: 'right',
    fixedPosition: true,
    sightRange: 1,
    design: 'bald-man',
    introLines: ['FORD TOLL. Beasts and people both.', 'Or take the bridge, three minutes back the way you came.'],
    firstContractParty: [new Pokemon(getSpeciesById('rattata')!, 3)],
    trainer: createTrainer(
      'route-drover-gil',
      'DROVER GIL',
      // Held to the toll band (`TOLL_BAND`): his Spearow's Peck is twice over
      // on a Bulbasaur and his Rattata of 8 knows Quick Attack, and with
      // FireRed's kits a level-8 starter with the pack won 2/79/2%
      // (Bulbasaur/Charmander/Squirtle) - it was already 18/77/65% before
      // them. Route 1's own Rattata and Pidgey at 6, under Quick Attack and
      // over nothing typed, are 74/100/74%. The Rattata is a level down since
      // foes stopped wasting turns (22 Dec 2026): a starter with only its
      // first move wins 94/94/94, from 82/94/93.
      [new Pokemon(RATTATA, 5), new Pokemon(PIDGEY, 6)],
      'Paid in full. Watch the bank, it gives.',
    ),
  },
  {
    // In the burn, a step off the kiln. The clearing has four ways out of it,
    // so he is passable and being caught here is never forced.
    mapId: 'route-1',
    position: { x: 50, y: 57 },
    facing: 'down',
    fixedPosition: true,
    design: 'old-man',
    introLines: ['You came a long way for a cold kiln.', 'Earn the road out.'],
    firstContractParty: [new Pokemon(getSpeciesById('zubat')!, 4)],
    trainer: createTrainer(
      'route-collier-osk',
      'COLLIER OSK',
      // Held to the toll band (`TOLL_BAND`): a Vulpix's Ember is twice over
      // on a Bulbasaur, and with FireRed's kits a level-8 starter with the
      // pack won 18/98/100% (Bulbasaur/Charmander/Squirtle). The burn keeps
      // its Vulpix - it is why the Fire Stone is here - two levels down, and
      // the Diglett three: 67/100/100%, the one toll that is a type matchup
      // and the reason the band allows a spread of 35. The Diglett is one more
      // down since foes stopped wasting turns (22 Dec 2026): a starter with
      // only its first move wins 83/100/94, from 77/100/92.
      [new Pokemon(getSpeciesById('vulpix')!, 5), new Pokemon(DIGLETT, 4)],
      'Road out is east, in the rock. Draw the kiln first or it stays shut.',
    ),
  },
  {
    // Ivy stands in the middle of a three-trail hub, so she is passable: her
    // clearing has other ways out and being caught here is never forced. She
    // was WARDEN IVY in the shared sheet's orange, which is exactly what Route
    // 1's Warden Wren is - and a stranger who had met Wren spent his tour of
    // the forest looking for the door Ivy was holding. She holds none: the
    // warden of WARDEN'S CUT is whoever felled it and keeps the cache at East
    // Rise. Ivy is a bug catcher, dressed as one and called one.
    mapId: 'viridian-forest',
    position: { x: 18, y: 18 },
    facing: 'down',
    fixedPosition: true,
    design: 'bug-catcher',
    introLines: ['THE FOREST KEEPS WHAT IT TAKES.', 'Turn back or face my bugs!'],
    trainer: createTrainer(
      'forest-warden-ivy',
      'BUG CATCHER IVY',
      //
      // Her bugs are bugs. She fielded a Pidgey 9 and a Butterfree 10, and once
      // both fought with FireRed's own moves - Gust at 9, Confusion on
      // evolving - a level-10 starter with the pack won 0/80/0%
      // (Bulbasaur/Charmander/Squirtle): the two Flying types take a Bulbasaur
      // to nil and the Confusion a Squirtle. A Paras and a Weedle off the
      // forest floor are 96/100/94% (`TOLL_BAND`).
      [new Pokemon(getSpeciesById('paras')!, 10), new Pokemon(getSpeciesById('weedle')!, 11)],
      'The coastal trail is clear. Do not waste your second chance.',
    ),
  },
  {
    // Viridian's one boss. The rock the fire tower is built against runs east
    // along the top of the wood, and Pell keeps the whole of it: he stands on
    // the nub at the tower's foot - the one step of ground in this forest that
    // went nowhere - with the ridge gate beside him, watching only the tile
    // below. The trail east past the tower is free; turning up towards the gate
    // is the decision. Beating him joins the tower to the stair it lights.
    //
    // Not another warden and not another bug catcher: the forest already has
    // Ivy, and Route 1's Wren is a warden. A lookout in a climber's cap, drawn
    // from a sheet nothing else in the game uses.
    mapId: 'viridian-forest',
    position: { x: 18, y: 4 },
    facing: 'down',
    fixedPosition: true,
    sightRange: 1,
    bossId: 'forest-ridge-keeper',
    design: 'cooltrainer',
    introLines: [
      'LOOKOUT PELL HOLDS THE RIDGE.',
      'Nobody walks the top of this wood but me. Prove otherwise.',
    ],
    trainer: createTrainer(
      'forest-ridge-keeper-pell',
      'LOOKOUT PELL',
      // A rung above Vance and Wren and below the Floodplain's sluice keeper,
      // measured the same way: 56% of those seven builds lost, against Wren's
      // 50%. Viridian is the map that prices everything in fights, so its boss
      // is the harder of the two small-map doors. No second Flying type on
      // purpose - Pidgey and Butterfree together take a Bulbasaur to nil, and
      // a fight only one starter can win is the lottery Scout Lee's Squirtle
      // exists to avoid.
      //
      // Re-measured on 2026-10-06, once the battle rules were FireRed's: the
      // first numbers here were taken while a trainer's replacement still
      // attacked in the turn its predecessor fell, a free hit on every
      // knockout, so every party with a second Pokemon measured harder than
      // it was. Without it the party (9, 11, 12) was an 85% rung, a rung easier
      // than Cobb, with a lone Charmander 14 on 91% and the team on 96%. A level
      // on the first two and two on the Jigglypuff puts it at 70%, 71% and 80%.
      [new Pokemon(PIDGEY, 10), new Pokemon(PIKACHU, 12), new Pokemon(JIGGLYPUFF, 14)],
      'Ridge is open, both ends. Light the tower and you are ten steps from the stair, not half a map.',
    ),
  },
  {
    // The toll on the long drive. She stands at the east end of the dog-leg,
    // off the lane with the road running across in front of her, so the watch
    // prices the fast ground rather than shutting it - the way round is the
    // whole west of the map, which is exactly what the drive is worth.
    mapId: 'viridian-forest',
    position: { x: 59, y: 52 },
    facing: 'left',
    fixedPosition: true,
    sightRange: 4,
    design: 'lass',
    introLines: [
      'CARTER DILL WORKS THE DRIVE.',
      'Nobody uses my road for nothing. Battle is the toll.',
    ],
    trainer: createTrainer(
      'forest-drive-carter-dill',
      'CARTER DILL',
      // Held to the toll band (`TOLL_BAND`), at the level a raid meets the
      // forest's tolls: his Spearow's Peck is twice over on a Bulbasaur, and
      // with FireRed's kits a level-10 starter with the pack won 41/92/18%
      // (Bulbasaur/Charmander/Squirtle). The Spearow at 6 is 71/96/91%.
      [new Pokemon(SPEAROW, 6), new Pokemon(MEOWTH, 9)],
      'Road is yours today. Mind the kilns - the collier is not so friendly.',
    ),
  },
  {
    // Spoken to, not watched: she stands in the middle of the blowdown, which
    // is a knot of ways round rather than a lane, so being caught here is never
    // forced. The forest's other passable trainer is Ivy, on the other side of
    // the map and half its levels below.
    mapId: 'viridian-forest',
    position: { x: 40, y: 34 },
    facing: 'down',
    fixedPosition: true,
    design: 'youngster',
    introLines: [
      'FORAGER NELL IS WORKING THE FALLEN TIMBER.',
      'Everything good in this wood is under a log. Mine first.',
    ],
    trainer: createTrainer(
      'forest-blowdown-forager-nell',
      'FORAGER NELL',
      // Held to the toll band (`TOLL_BAND`): with FireRed's kits a level-10
      // starter with the pack won 86/97/59% (Bulbasaur/Charmander/Squirtle);
      // the Venonat a level down is 92/97/80%.
      [new Pokemon(getSpeciesById('paras')!, 9), new Pokemon(getSpeciesById('venonat')!, 9)],
      'Take the logs slowly. The quarryman does not take anything slowly.',
    ),
  },
  {
    // Viridian's second boss, and the deepest door on the map. Mott stands in
    // the lane above the quarry mouth with the gate below him: there is no
    // watch, because a boss who is the door does not need one - you walk up to
    // him or you do not go in.
    //
    // Not another lookout and not another warden: a quarryman in a hiker's
    // hat, and the only trainer in the game who fields rock.
    mapId: 'viridian-forest',
    position: { x: 37, y: 50 },
    facing: 'down',
    fixedPosition: true,
    bossId: 'forest-quarry-keeper',
    design: 'hiker',
    introLines: [
      'QUARRYMAN MOTT HOLDS THE QUARRY GATE.',
      'Nothing comes out of my hole that I did not carry out. Try it.',
    ],
    trainer: createTrainer(
      'forest-quarry-keeper-mott',
      'QUARRYMAN MOTT',
      // Measured over the real engine like every other door
      // (`tools/trainers/report.mts`): 63% over the four reference parties,
      // which puts him between Lookout Pell and the Floodplain's sluice keeper
      // - the deepest door on this map and the harder of its two.
      //
      // Rock and Ground alone is a lottery in the wrong direction: Geodude is
      // four times over to both Water and Grass, and a party of three of them
      // measured 48/100/100 against the three starters. The Zubat is what
      // flattens it - Poison and Flying quarters a Grass move and is neutral to
      // Water - and it is what lives in an adit. Machop is the anchor, and the
      // level it is pitched at is the whole fight: at 13 it learns its way to a
      // 51% door and at 12 it is a 63% one.
      [
        new Pokemon(getSpeciesById('geodude')!, 12),
        new Pokemon(getSpeciesById('zubat')!, 13),
        quarryMachop(12),
      ],
      'Gate is open, and so is the stair down the west face. The adit at the back takes you home.',
    ),
  },

  // -- Viridian City ----------------------------------------------------------
  {
    // The keeper of the League's front gate, standing at the fence at the head
    // of the tree-walled lane. He watches the one tile of the lane in front of
    // him, so the other half of it still takes a player up to the fence to look
    // through - the lock is shown before the key.
    mapId: 'viridian-city',
    position: { x: 8, y: 15 },
    facing: 'down',
    fixedPosition: true,
    sightRange: 1,
    bossId: 'viridian-league-gatekeeper',
    design: 'cooltrainer',
    introLines: [
      'GATEKEEPER ROSS HOLDS THE LEAGUE FENCE.',
      'Only trainers who can win get through this gate. Show me.',
    ],
    trainer: createTrainer(
      'viridian-gatekeeper-ross',
      'GATEKEEPER ROSS',
      // Route 22's Mankey, a Diglett out of the cave on his own map, and a
      // Rattata, measured (`tools/trainers/report.mts`) to a 65% rung with every
      // starter at 14 between 50% and 69%. His first party had a Spearow and a
      // Nidorino, which is Route 22 to the letter and a starter lottery: both
      // resist Vine Whip, and Bulbasaur 14 won 1% against Charmander's 85%.
      //
      // Re-measured on 2026-10-06, once the battle rules were FireRed's: the
      // first numbers here were taken while a trainer's replacement still
      // attacked in the turn its predecessor fell, a free hit on every
      // knockout, so every party with a second Pokemon measured harder than
      // it was. Without it, and under FireRed's status rules, he was a 74% rung,
      // a rung easier than Mott; the Mankey a level up (10 to 11) is 65%.
      [
        new Pokemon(getSpeciesById('mankey')!, 11),
        new Pokemon(getSpeciesById('diglett')!, 11),
        new Pokemon(RATTATA, 11),
      ],
      'The fence is open, and the side gate onto the high path. The League road is yours.',
    ),
  },
  {
    // The toll on Route 2. He stands in the west grass bed and looks across
    // the road where it is two tiles wide, so walking the road north to the
    // Forest gate is walking into him; the grass bed he is standing in is the
    // way round, and it costs what grass costs.
    mapId: 'viridian-city',
    position: { x: 29, y: 15 },
    facing: 'right',
    fixedPosition: true,
    sightRange: 2,
    design: 'bug-catcher',
    introLines: ['Hey! You walked right into my net!', 'Let me show you what lives in the Forest!'],
    trainer: createTrainer(
      'viridian-bug-catcher-rick',
      'BUG CATCHER RICK',
      [new Pokemon(getSpeciesById('weedle')!, 6), new Pokemon(getSpeciesById('caterpie')!, 7)],
      'Aww. The Forest is that way, if you want more of them.',
    ),
  },
  {
    // Route 22's toll, halfway up the lane to the League gate: he looks across
    // the road from the pond field's grass, and the grass beside the pond is
    // the way round him.
    mapId: 'viridian-city',
    position: { x: 10, y: 24 },
    facing: 'left',
    fixedPosition: true,
    sightRange: 2,
    design: 'youngster',
    introLines: ['This road goes to the Pokémon League!', 'You have to beat me before you even see it.'],
    trainer: createTrainer(
      'viridian-camper-liam',
      'CAMPER LIAM',
      // Held to the toll band (`TOLL_BAND`): his Rattata of 7 knows FireRed's
      // Quick Attack, and with FireRed's kits a level-8 starter with the pack
      // won 17/89/18% (Bulbasaur/Charmander/Squirtle). At 5 it is 82/100/91%.
      [new Pokemon(getSpeciesById('mankey')!, 6), new Pokemon(RATTATA, 5)],
      'Okay, okay. The keeper at the top is a lot tougher than me.',
    ),
  },
  {
    // Route 1's toll, on the middle terrace. She looks up across the road from
    // the grass bed under it, so the road up from Pallet passes through her and
    // the bed is the way round. Going down, nobody needs the road: it is three
    // hops.
    mapId: 'viridian-city',
    position: { x: 44, y: 67 },
    facing: 'up',
    fixedPosition: true,
    sightRange: 3,
    design: 'lass',
    introLines: ['Up the terraces or down them, this road is mine!', 'Nobody walks it without a battle!'],
    trainer: createTrainer(
      'viridian-lass-ada',
      'LASS ADA',
      // Held to the toll band (`TOLL_BAND`): with FireRed's kits a level-8
      // starter with the pack won 72/96/51% (Bulbasaur/Charmander/Squirtle);
      // the Rattata a level down is 89/99/82%.
      [new Pokemon(PIDGEY, 7), new Pokemon(RATTATA, 5)],
      'Fine, go on. The Center is right in the middle of town.',
    ),
  },

  // -- Greystone Vale ----------------------------------------------------------
  {
    // The keeper of the Sunken Quarter, the drowned lower town at the end of
    // the jetty from Gull Strand. He stands on the sandbag line beside the
    // sandbags he has piled across the old high street where it leaves the
    // lower street, off the street itself, and the drowned street in from the
    // shingle under the west cliff is sandbagged too (`maps/greystoneVale.json`,
    // its `boss` doors, drawn by
    // `tools/mapcraft/worlds/greystoneVale/sunkenQuarter.ts`). The mansion and
    // the Low Water Stair are behind them. Beaten, both come down, and the
    // cove's shingle is a short way back into the drowned town. No watch: a
    // boss who is the door does not need one.
    mapId: 'greystone-vale',
    position: { x: 160, y: 286 },
    facing: 'up',
    fixedPosition: true,
    bossId: 'vale-quay-keeper',
    design: 'sailor',
    introLines: [
      'BOATSWAIN CRAGG HOLDS THE QUAY.',
      'The tide took the lower town and I took what the tide left. Get past me first.',
    ],
    trainer: {
      ...createTrainer(
        'vale-quay-keeper-cragg',
        'BOATSWAIN CRAGG',
        // The harbour's own: a Shellder off the drowned streets, a Machop who
        // works the quay, and a Magnemite out of the old cranes. He stands
        // behind Misty's doors, so he sits above her (the gyms plan's step
        // 3): a team that beat her meets him next, in the rain THE COAST is
        // always in, and he plays his pair as a gym does (`ai: 'gym'`, two on
        // two). Measured over the real engine (`quarterPuzzle.test.ts`, three
        // Potions, the Coast's reference parties at Misty's lead's level, in
        // the rain): the Psyduck-Pikachu team that beats Misty every time wins
        // 65% here, each starter with its two catches 65-95%, the
        // Fire-and-Rock team three levels up 86% and eight up 100% - harder
        // than Misty over the same parties (83% against her 99%), and a
        // different lock: the Magnemite stands up to the Electric her quarter
        // is answered with, and the Machop to the Water. The Machop was 17
        // while it could only LEER, and came back to 16 when LOW KICK began to
        // hurt (22 Dec 2026).
        [
          new Pokemon(getSpeciesById('magnemite')!, 16),
          new Pokemon(getSpeciesById('shellder')!, 16),
          new Pokemon(getSpeciesById('machop')!, 16),
        ],
        'The barricades are down, the high street and the shingle both. The old town is yours.',
        2,
      ),
      ai: 'gym',
    },
  },

  // -- THE COAST, past Misty's doors: two who fight the way her gym does ----------
  {
    // A fisherman at the west end of the Old Quay, off the walk from the jetty
    // to the high street, where the quay steps back to the cliff: the
    // confuse-and-swim pair, Supersonic from the Tentacool and a Goldeen that
    // swims first in the rain. Spoken to rather than watching, so nobody has to
    // pay him: the Coast's trainers are measured against the Coast's reference
    // teams, not the toll band (`quarterPuzzle.test.ts`).
    mapId: 'greystone-vale',
    position: { x: 139, y: 270 },
    facing: 'right',
    fixedPosition: true,
    design: 'fisherman',
    introLines: ['Nothing bites on this quay but the rain. And me!', 'Get your head spinning, then the fast one goes in!'],
    trainer: {
      ...createTrainer(
        'vale-coast-fisherman-hal',
        'FISHERMAN HAL',
        [new Pokemon(getSpeciesById('tentacool')!, 14), new Pokemon(getSpeciesById('goldeen')!, 14)],
        'Dizzy and drenched and you still won. The swimmers are worse past the cove.',
        2,
      ),
      ai: 'gym',
    },
  },
  {
    // A swimmer at the end of the smugglers' landing stage in the cove, off the
    // road from the Cove Steps to the cleft: the smoke-and-claw pair, a Horsea
    // that lays Smokescreen first in the rain and a Krabby behind its smoke.
    // Spoken to, like the fisherman, and measured the same way. She stands in
    // the stage's lower corner, the Slowpoke asleep beside her: on its upper
    // corner she and the Slowpoke shut this one off between them.
    mapId: 'greystone-vale',
    position: { x: 86, y: 290 },
    facing: 'up',
    fixedPosition: true,
    design: 'swimmer-woman',
    introLines: ['Can you even see me through the smoke?', 'My Krabby can see you!'],
    trainer: {
      ...createTrainer(
        'vale-coast-swimmer-nell',
        'SWIMMER NELL',
        [new Pokemon(getSpeciesById('horsea')!, 14), new Pokemon(getSpeciesById('krabby')!, 14)],
        'The smoke cleared and so did my team. Bring that lot to the drowned town.',
        2,
      ),
      ai: 'gym',
    },
  },

  // -- THE COAST, its streets and its cove: the trainers who stood there with toll teams -------------
  // The drowned town's cellar diver, at the end of the divers' stage off Market
  // Street: a Poliwag's Hypnosis, then a Shellder's spears.
  quarterTrainer(
    'vale-coast-diver-coral',
    'DIVER CORAL',
    { x: 165, y: 306 },
    'left',
    'swimmer-woman',
    ['I dive the mansion cellars. Finders keepers!'],
    [gymPokemon('poliwag', 14, ['Hypnosis', 'Water Gun', 'Bubble']), gymPokemon('shellder', 14, ['Icicle Spear', 'Supersonic', 'Withdraw'])],
    'Keep it, then. The cellars go deeper than the town does.',
  ),
  // The rates man on the high street: a Slowpoke that will not be hurried beside a quick Staryu.
  // Neither carries a Water move: one in the Coast's rain against Fire and Rock
  // is a wall at any level (Misty's lesson), and these are a toll, not a wall.
  quarterTrainer(
    'vale-coast-rates-man-odd',
    'RATES MAN ODD',
    { x: 138, y: 277 },
    'right',
    'clerk',
    ['I have a bill here for every house on this street, and one for you. Settle up!'],
    [gymPokemon('slowpoke', 14, ['Confusion', 'Tackle', 'Growl']), gymPokemon('staryu', 14, ['Swift', 'Rapid Spin', 'Harden'])],
    'Paid in full. I shall have to write that down somewhere.',
  ),
  // The smugglers' grunt on the cargo: a Zubat's Supersonic, then a Krabby while the head spins.
  quarterTrainer(
    'vale-coast-cove-grunt',
    'GRUNT',
    { x: 79, y: 301 },
    'up',
    'rocket-grunt',
    ['Hey! That cargo is spoken for!'],
    [gymPokemon('zubat', 14, ['Supersonic', 'Leech Life', 'Bite']), gymPokemon('krabby', 14, ['Vise Grip', 'Bubble', 'Leer'])],
    "Fine! Take a crate! They're all full of sand anyway!",
  ),
  // The carter with the cart nobody saw: an Ekans that bites, and a Goldeen that swims first in the rain.
  quarterTrainer(
    'vale-coast-carter-mags',
    'CARTER MAGS',
    { x: 120, y: 299 },
    'up',
    'rocket-grunt-woman',
    ["You never saw this cart. You never saw me. You're about to not see my Pokémon!"],
    [gymPokemon('ekans', 14, ['Leer', 'Poison Sting', 'Bite']), gymPokemon('goldeen', 14, ['Horn Attack', 'Supersonic', 'Peck'])],
    'Right. You saw all of it. Now forget all of it.',
  ),
  // The wrecker with the false light: a Voltorb to be the lamp, and a Staryu to follow it in, dry as the rates man's.
  quarterTrainer(
    'vale-coast-wrecker-tobin',
    'WRECKER TOBIN',
    { x: 102, y: 298 },
    'left',
    'rocker',
    ["That light on the headland? That's to help the ships. Help them onto the rocks!"],
    [gymPokemon('voltorb', 14, ['Spark', 'Screech', 'Tackle']), gymPokemon('staryu', 14, ['Swift', 'Rapid Spin', 'Harden'])],
    "You saw through the light. Most ships don't.",
  ),

  // -- Cerulean Gym, Gull Strand: Misty holds THE COAST --------------------------------
  {
    // The leader of Cerulean Gym on Gull Strand, who holds the two ways into
    // THE COAST - the jetty to the Sunken Quarter and the reed trail down to
    // Smugglers' Cove, both sandbagged (`maps/greystoneVale.json`, her `boss`
    // doors; `world/valeQuarters.ts`). She stands at the head of her hall, the
    // mat at its foot; beaten, both doors come down and the CASCADE BADGE goes
    // in the case. No watch: a leader is walked up to.
    mapId: 'greystone-vale',
    position: inMistysHall(MISTY_GYM_SPOTS.misty),
    facing: 'down',
    fixedPosition: true,
    bossId: MISTY_BOSS_ID,
    design: 'misty',
    introLines: [
      'MISTY, CERULEAN GYM LEADER.',
      'My policy is an all-out offensive with Water types! Out here the tide fights for me.',
    ],
    trainer: {
      ...createTrainer(
        'vale-gym-misty',
        'MISTY',
        // Two on two, and her combo played on purpose (`ai: 'gym'`): the
        // Staryu sets the rain on turn one - Rain Dance, FireRed's TM18 - and
        // has no Water move of its own, because the setter's turn is the rain;
        // the Horsea swims at twice its Speed in it, with Smokescreen and a
        // Bubble the rain lifts; the Starmie is her last, Swift to hit and
        // Recover to outlast. Measured over the real engine
        // (`quarterPuzzle.test.ts`, three Potions packed), against parties at
        // her lead's level: the reference team - a Psyduck whose Cloud Nine
        // stills the rain, a Pikachu opening with Thunder Wave, a Bellsprout
        // and a Poliwag - wins 100%; a Fire-and-Rock team (Charmeleon and
        // Sandshrew leading, Geodude behind) three levels up 36%, eight up
        // 100%; each starter with a Pikachu and a Psyduck or Bellsprout 65% or
        // better (Charmander the 65). Played at random, as every other trainer
        // is, the Fire-and-Rock team wins most fights three levels up: the AI
        // is the gym. Two things it took: FireRed's Staryu and Starmie both
        // know Water Gun, and with it the Fire-and-Rock team was a wall at
        // every level measured, a Geodude in the rain taking Water four times
        // over every turn; and a Geodude led into her is a loss at any level
        // measured, which is the lesson the gym teaches. Three levels down
        // since the retest of 22 Nov 2026, where every first-time friend
        // reached her alone at Lv 8 to 11 and none beat her: at 15/14/13 a
        // Bulbasaur 10 alone won 20% and a Squirtle 12 with an Oddish 8%; at
        // 12/11/10, 80% and 81%, and a Charmander 12 with an Oddish and a
        // Pikachu 73% (22%), and the Fire-and-Rock team three up 65%. A lone Charmander or Squirtle still loses to her
        // at any level measured: two Pokémon is what her guide asks for.
        [
          gymPokemon('staryu', 12, ['Rain Dance', 'Tackle', 'Rapid Spin']),
          gymPokemon('horsea', 11, ['Bubble', 'Smokescreen']),
          gymPokemon('starmie', 10, ['Swift', 'Rapid Spin', 'Recover']),
        ],
        // Open, not offered: a landing in the Coast goes on the rim once a raid
        // has reached it (`availableInsertionIds`), so the line says so (the midgame bug hunt of 11 Nov
        // 2026 found the rim unchanged after a badge and nothing saying why).
        "Wow! You're too much! Fine, take the CASCADE BADGE. The jetty and the reed trail are open now. Get to a drop-in point past them and you can start a raid from there.",
        2,
      ),
      ai: 'gym',
    },
  },
  {
    // A gym trainer: the rain-and-swimmer half of Misty's combo, three levels
    // under her lead. She stands off the walk up the middle of the hall to Misty and
    // watches nothing, so a fight with her is asked for, by speaking to her.
    mapId: 'greystone-vale',
    position: inMistysHall(MISTY_GYM_SPOTS.diana),
    facing: 'right',
    fixedPosition: true,
    design: 'picnicker',
    introLines: ['Misty taught me this one. Rain first, then we swim!'],
    trainer: {
      ...createTrainer(
        'vale-gym-misty-diana',
        'PICNICKER DIANA',
        [
          gymPokemon('staryu', 9, ['Rain Dance', 'Tackle', 'Rapid Spin']),
          gymPokemon('goldeen', 9, ['Peck', 'Tail Whip', 'Supersonic']),
        ],
        'Rain and a swimmer. Remember that when you get to Misty!',
        2,
      ),
      ai: 'gym',
    },
  },
  {
    // The other half: sleep, and the hit on the sleeper - Poliwag's Hypnosis
    // beside a Horsea, the Smokescreen that comes with Misty's.
    mapId: 'greystone-vale',
    position: inMistysHall(MISTY_GYM_SPOTS.luis),
    facing: 'left',
    fixedPosition: true,
    design: 'swimmer',
    introLines: ['Splash! Sweet dreams first, then the soaking!'],
    trainer: {
      ...createTrainer(
        'vale-gym-misty-luis',
        'SWIMMER LUIS',
        [
          gymPokemon('poliwag', 9, ['Hypnosis', 'Bubble']),
          gymPokemon('horsea', 9, ['Bubble', 'Smokescreen']),
        ],
        'Asleep or not, you got me. Misty is tougher, mind.',
        2,
      ),
      ai: 'gym',
    },
  },

  // -- Fuchsia Gym, Tanglewood: Koga holds THE MARSH ------------------------------------
  {
    // The leader of Fuchsia Gym, at the east end of Tanglewood by the road into
    // the Safari Marsh, who holds every way into THE MARSH: that road, the
    // road from Orchard Terraces into The Wreck, and for now the road down
    // from the Power Station (`maps/greystoneVale.json`, his `boss` doors;
    // `world/valeQuarters.ts`) - the third goes to Lt. Surge when his gym
    // holds the Station. He stands at the head of his hall only for a trainer
    // holding Misty's CASCADE BADGE (`challengedAfter`); before that his hall is
    // open, and his two trainers in it are a free look at his poison.
    mapId: 'greystone-vale',
    position: inKogasHall(KOGA_GYM_SPOTS.koga),
    facing: 'down',
    fixedPosition: true,
    bossId: KOGA_BOSS_ID,
    challengedAfter: MISTY_BOSS_ID,
    design: 'koga',
    introLines: [
      'KOGA, FUCHSIA GYM LEADER. Fwahahaha!',
      'A mere child dares to challenge me? Despair to the creeping horror of poison!',
    ],
    trainer: {
      ...createTrainer(
        'vale-gym-koga',
        'KOGA',
        // Two on two, his combo played on purpose (`ai: 'gym'`): the Koffing
        // lays Smokescreen and Poison Gas while the Grimer Minimizes beside it,
        // so nothing lands and everything is poisoned, and the Koffing keeps
        // Self-Destruct as a parting shot (FireRed's `AI_CV_SelfKO`: held back
        // while it is healthy). The Venonat is his last, confusing with
        // Supersonic. Levitate lifts the Koffing over every Ground move.
        // Measured over the real engine (`quarterPuzzle.test.ts`, three
        // Potions packed) against parties at his lead's level: a Gastly from
        // the Moor Chapel opening with Hypnosis - Normal moves pass through it
        // and Poison does a quarter - with a Ponyta, a Pidgeotto and a
        // Sandshrew taught Dig, wins 100%; the Grass the Coast was won with,
        // three levels up, 32%, eight up 93%; each starter with a Gastly and a
        // Ponyta or Pidgeotto 86% or better (Bulbasaur the 86). The Grimer is
        // 17 since this game took FireRed's own stat and damage formulas (22
        // Nov 2026): at 19 the Grass three levels up won 14%, a wall rather
        // than a struggle, and at 18 it was 19%. A Ground team
        // is no trap here, though the plan guessed it: Poison does half to
        // Ground and Rock, and only the Koffing floats.
        [
          gymPokemon('koffing', 20, ['Smog', 'Smokescreen', 'Self-Destruct', 'Poison Gas']),
          gymPokemon('grimer', 17, ['Sludge', 'Minimize', 'Poison Gas', 'Pound']),
          gymPokemon('venonat', 18, ['Supersonic', 'Tackle', 'Poison Powder', 'Leech Life']),
        ],
        // Open, not offered, as Misty says of the Coast.
        'Humph! You have proven your worth! Here is the SOUL BADGE. The ways into the Marsh are open to you. Reach a drop-in point in it, and you may start a raid from there.',
        2,
      ),
      ai: 'gym',
    },
  },
  {
    // A gym trainer: the smoke-and-poison half of Koga's combo, three levels
    // under him, off the walk up the middle of the hall and watching nothing,
    // so a fight with him is asked for. He stands whether Koga does or not.
    mapId: 'greystone-vale',
    position: inKogasHall(KOGA_GYM_SPOTS.nate),
    facing: 'left',
    fixedPosition: true,
    design: 'rocker',
    introLines: ["Now you see me, now you're poisoned! Koga taught me that one."],
    trainer: {
      ...createTrainer(
        'vale-gym-koga-nate',
        'JUGGLER NATE',
        [
          gymPokemon('koffing', 17, ['Smokescreen', 'Smog', 'Tackle']),
          gymPokemon('venonat', 17, ['Poison Powder', 'Supersonic', 'Tackle']),
        ],
        'Smoke and poison, and you walked through both. Koga does it better.',
        2,
      ),
      ai: 'gym',
    },
  },
  {
    // The other half: the Grimer that will not be hit, and the Koffing that
    // goes out with a bang - Minimize beside Self-Destruct.
    mapId: 'greystone-vale',
    position: inKogasHall(KOGA_GYM_SPOTS.phil),
    facing: 'right',
    fixedPosition: true,
    design: 'black-belt',
    introLines: ["Hit what you can't see! And mind the bang when it comes."],
    trainer: {
      ...createTrainer(
        'vale-gym-koga-phil',
        'TAMER PHIL',
        [
          gymPokemon('grimer', 17, ['Minimize', 'Sludge', 'Pound']),
          gymPokemon('koffing', 17, ['Self-Destruct', 'Smog', 'Tackle']),
        ],
        "Boom, and still you stand. Something that can't be touched would serve you well in here.",
        2,
      ),
      ai: 'gym',
    },
  },

  // -- THE MARSH, the reserve and the wreck's cape: the trainers who stood there with toll teams ------------
  // The poacher with the Scyther that is not his: a Paras's Stun Spore, then a Nidorino's horn.
  quarterTrainer(
    'vale-marsh-poacher-vince',
    'POACHER VINCE',
    { x: 288, y: 168 },
    'left',
    'rocker',
    ['Never seen that Scyther before in my life. Whose sack is this? Yours, is it? It had better be.'],
    [gymPokemon('paras', 18, ['Stun Spore', 'Leech Life', 'Scratch']), gymPokemon('nidorino', 18, ['Horn Attack', 'Double Kick', 'Poison Sting'])],
    'Not my sack, not my Scyther, not my day.',
  ),
  // The ranger on the ranger's track: a Venonat's Poison Powder, and a Nidorina whose Poison Point bites back.
  quarterTrainer(
    'vale-marsh-ranger-moss',
    'RANGER MOSS',
    { x: 296, y: 161 },
    'left',
    'camper',
    ["The ranger's track is mine to keep. Show me what you caught!"],
    [gymPokemon('venonat', 18, ['Poison Powder', 'Confusion', 'Tackle']), gymPokemon('nidorina', 18, ['Bite', 'Double Kick', 'Poison Sting'])],
    'You caught well. Mind the ones that poison you back.',
  ),
  // The salvager at the camp: a Grimer that Minimizes, and a Machop to work round it.
  quarterTrainer(
    'vale-marsh-salvager-ned',
    'SALVAGER NED',
    { x: 286, y: 238 },
    'left',
    'worker',
    ['This camp has first pick of the wreck!', 'You want a share, you earn it.'],
    [gymPokemon('grimer', 18, ['Minimize', 'Sludge', 'Pound']), gymPokemon('machop', 18, ['Karate Chop', 'Rock Smash', 'Leer'])],
    'Share earned. Mind, the camp still has first pick.',
  ),
  // The wrecker with the lantern on the cliff: a Koffing's Smokescreen, then a Tentacool's sting.
  quarterTrainer(
    'vale-marsh-wrecker-bess',
    'WRECKER BESS',
    { x: 264, y: 218 },
    'right',
    'worker-woman',
    ['A lantern? On a cliff? I have no idea what you mean. Give me that.'],
    [gymPokemon('koffing', 18, ['Smokescreen', 'Smog', 'Tackle']), gymPokemon('tentacool', 18, ['Poison Sting', 'Acid', 'Supersonic'])],
    "Keep the lantern. There's always another cliff.",
  ),
];
