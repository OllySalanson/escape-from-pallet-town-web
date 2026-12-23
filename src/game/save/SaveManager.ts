import { taleToldFrom } from '../base/arenaTale';
import { wonBadges } from '../base/badgeCase';
import { afterBout, readBouts, type BoutRecord } from '../base/boutLadder';
import { readDojoRecord, type DojoRecord } from '../arena/dojoRecord';
import { DOJO_PRIZE_LEVEL, settleDojoBout, type DojoSettlement } from '../arena/classes';
import { settleRunBout, type DojoRun, type RunSettlement } from '../arena/arenaRuns';
import { gymOf } from '../world/valeQuarters';
import { readBoutUnderWay, type BoutUnderWay } from '../arena/boutUnderWay';
import {
  buyPrize,
  derbySource,
  digBerriesAllowed,
  NO_GAME_CORNER,
  payGame,
  readGameCorner,
  withBerriesSent,
  prizeById,
  type GameCornerRecord,
  type PrizeSituation,
  type DerbySource,
  type GamePayout,
  type TicketSource,
} from '../minigames/tickets';
import { JUMP_PRIZE_BERRIES } from '../minigames/gameCornerTalk';
import { derbyClearedAfter, derbyScore, readDerbyCleared, type DerbyLevel } from '../minigames/derby';
import { EVERY_HUNTER, type OrdinaryRivalId } from '../world/hunters';
import { COIN_PRICE, giftWaiting, type PitGift, type PitRecord } from '../base/pitCoins';
import { readRaidMemory, remembering, type RaidChase, type RaidMarkKind, type RaidMemory, type RaidWalk } from '../world/raidMemory';
import { STAYING_AWAY_MOST } from '../world/stayingAway';
import { canWear, readLook, type DressedLook, type PlayerLook } from '../look/look';
import { billFor, billLine, checkBill, ownedWearables, unownedIn } from '../look/wardrobe';
import { honoursEarned, honoursWorn, isHonourId, readHonours, type HonourId } from '../look/gymHonours';
import { isWearableId } from '../look/wearables';
import { getWorkshopUpgrade, partsInHisCrate, takePayment, type PaymentCheck } from '../hub/workshop';
import { BASE_FIXTURES, type FixturePlaces } from '../base/fixtures';
import { endingSeen } from '../base/harbourAwake';
import { CLOUD_BANK_COUNT, cloudBanksEarned, cloudBanksLifted, hasLifted } from '../base/harbourCloud';
import { BANK_MISSIONS, missionTitle, withJoysMission, withMissionPiecesEarned, withMissionsGiven } from '../base/bankMissions';
import { PIDGEY_DEX, PIDGEY_MISSION, pidgeyStep } from '../hub/pidgeyMission';
import { readLostHaul, type LostHaul } from '../run/lostHaul';
import {
  applyRecovery,
  healDayOf,
  clampPendingRecoveryMs,
  clampWardTreatmentsUsed,
  pokemonNeedingRecovery,
  type RecoveryOutcome,
} from '../hub/recovery';
import { recoveryTermsFor } from '../hub/centerCounter';
import { isOpeningRaid } from '../hub/firstRaid';
import { nextMission } from '../hub/nextStep';
import { DAY_CARE_LEAST_RAID_MS, dayCareRefusal, raidsCompleted, takeBack, type TakenBackFromDayCare } from '../hub/dayCare';
import {
  DEFAULT_SECURE_PREFERENCE,
  readSecurePreference,
  type SecurePreference,
} from '../hub/secureAutofill';
import { isPackedByDefault, MAX_RUN_PARTY } from '../hub/deploymentFlow';
import {
  CURRENCY_ITEM_ID as TRADER_CURRENCY_ITEM_ID,
  EMPTY_ARRANGEMENT,
  currentItemId,
  formatMoney,
  isFoundOnly,
  isHeldItemId,
  itemAmountFor,
  BASE_SECURE_GRID,
  itemAmountsFor,
  readArrangement,
  type GridArrangement,
} from '../items';
import {
  TRADER_BERTH_PRICE,
  berthSquares,
  checkBarter,
  checkBerth,
  checkPurchase,
  clampTraderBarters,
  clampTraderCount,
  type TraderCounter,
  type TraderProgress,
} from '../hub/trader';
import { cabinetEntryFor, clampCabinet, type CabinetEntry } from '../hub/traderCabinet';
import {
  clampErrandRecords,
  errandForItem,
  errandRecord,
  getErrand,
  withErrandAsked,
  withErrandCompleted,
  withErrandFound,
  withErrandLossesHeard,
  withErrandTold,
  errandRewardFor,
  type Errand,
  type ErrandReward,
  type ErrandRecord,
  type GiftUntold,
} from '../hub/errands';
import {
  contractUnlockedInsertionIds,
  FIRST_CONTRACT_ID,
  getContract,
  secureGrid,
  securePokemonLimit,
  type RaidContract,
} from '../objectives/contracts';
import {
  isStandingBoardOpen,
  isStandingContractId,
  rewardPokemon,
  standingBoardProgressOf,
  standingRoundOf,
  type StandingBoardProgress,
} from '../objectives/standingBoard';
import { CAMERA_MOMENTS, FIRST_SIGHTS, type CameraMoment, type MomentsSeen } from '../moments/cameraMoments';
import {
  Move,
  Pokemon,
  PokemonParty,
  experienceForLevel,
  getSpeciesById,
  knowableMoves,
  type MoveBase,
} from '../pokemon';
import { Bag, type BagContents } from '../items/Bag';
import { typeRefusesStatus, type PrimaryStatus } from '../pokemon/battle/status';
import { evolutionFamily } from '../pokemon/evolution';
import type { PokemonType } from '../pokemon/PokemonType';
import type { GridPosition } from '../movement/gridMovement';
import {
  getStarterSpecies,
  Stash,
  type DayCareStay,
  type RaidCondition,
  type RaidSettlement,
  type RunResult,
  type SecureSlot,
  type StarterSpeciesId,
  type StashBox,
} from '../stash/Stash';
import { getWorldMap, isWorldMapId, type WorldMapId } from '../worldMap';
import type { GrowthRate } from '../pokemon/generated/speciesCatalogue';
import { mergeSurvey, type SurveyRecord } from '../world/survey';
import { mergeTrodden, troddenFromSurvey } from '../world/trodden';
import { activeSaveSlot, PLAYTEST_SAVE_KEY, TRY_IT_SAVE_KEY, type SaveSlot } from '../dev/playtestMode';
import { isFirstWordsId, type FirstWordsId } from '../hub/firstWords';
import { readJobGiven, type JobGiven } from '../hub/jobGiven';
import {
  dueMilestone,
  pokedexMilestone,
  pokedexOwned,
  pokedexSeen,
  pokedexShiny,
  tidyDexIds,
  type PokedexMilestone,
} from '../hub/pokedex';
import { isLearnableKey, type LearnableKeyId } from '../input/keyBindings';
import { awayOnRaid, raidRoot, readRaidInFlight, type AbandonedRaid, type RaidInFlight } from '../run/raidInFlight';
import { secretsHeldBy } from '../world/secrets';
import { isRumourId, millRumour, type Rumour } from '../world/rumours';
import { fossilAwake, isFossil, revivedPokemon, type FossilItemId, type FossilOnMachine } from '../hub/fossils';
import { clampTradesMade, tradeDealFor, tradedPokemon, tradeMadeLines, tradeRefusal, type TradeMade } from '../hub/trades';
import {
  bottleOnTheBeach,
  CHART_PIECES,
  chartWhole,
  CHEST_CONTENTS,
  CHEST_ITEM_ID,
  CHEST_POKEMON,
  NO_TREASURE_HUNT,
  pieceById,
  readTreasureHunt,
  type TreasureHunt,
} from '../treasure/treasureMap';
import { readHomeLayout, type Placement } from '../home/arrangement';
import { betterMedal, courseById, type RaceMedal, type RaceRecord } from '../world/races';
import { readTrail, type RaceTrail } from '../world/raceGhost';
import { saveWritten } from './keepSavesSafe';
import { withoutMarkup } from './storedText';
import { closeRaidLog, raidLogStart, readRaidLog, withRaidLogged, type RaidLogEnding, type RaidLogEntry, type RaidLogStart, type RaidTale } from '../run/raidLog';

export const SAVE_KEY = 'escape-from-pallet-town.save.v1';
/** Beside a slot's save: how far its raid in flight has got (`writeRaidResume`). */
export const RAID_RESUME_SUFFIX = '.raid-resume';
/** Beside that: the raid's plan, written once a raid. */
export const RAID_RESUME_PLAN_SUFFIX = '.plan';
/** Beside a slot's save: the last raid's result, until its card is put away (`run/resultKept.ts`). */
export const RAID_RESULT_SUFFIX = '.raid-result';
/** How a plan record for `raidId` begins, so whether it is written can be asked without reading it. */
export function raidResumePlanPrefix(raidId: string): string {
  return `{"raidId":${JSON.stringify(raidId)},`;
}
const SAVE_VERSION = 7;
const PRIMARY_STATUSES = new Set<PrimaryStatus>([
  'poison',
  'burn',
  'paralysis',
  'sleep',
  'freeze',
]);

export interface SavedPokemon {
  readonly speciesId: string;
  readonly level: number;
  readonly currentHp: number;
  readonly xp: number;
  readonly moves: readonly string[];
  /** Moves waiting on the player's choice of what to forget. Absent in older saves. */
  readonly pendingMoves?: readonly string[];
  readonly primaryStatus: PrimaryStatus | null;
  /** What is left of a sleep's counter (`Pokemon.sleepTurns`). Written only while asleep; absent reads as none. */
  readonly sleepTurns?: number;
  /**
   * The gear this Pokemon is carrying, or null for an empty slot.
   *
   * Absent on every save written before held items existed, which reads as an
   * empty slot - so versions 1 to 5 keep loading exactly as they did. An id the
   * catalogue no longer knows also reads as empty rather than as a name nothing
   * can price (`Pokemon.giveHeldItem`).
   */
  readonly heldItemId?: string | null;
  /**
   * Written only for a shiny (`Pokemon.shiny`), so every other Pokemon saves
   * exactly as it did; absent reads as not shiny, which is every Pokemon in a
   * save written before shinies existed. No version bump.
   */
  readonly shiny?: boolean;
  /** The name the player gave it when it was caught. Absent on older saves and on a Pokemon never named. */
  readonly nickname?: string | null;
  /**
   * The secret it was met as (`Pokemon.fromSecret`). Written only for one, so
   * every other Pokemon saves as it did; absent on a save from before it.
   */
  readonly fromSecret?: string;
}

export interface SavedStashedPokemon {
  readonly id: string;
  readonly pokemon: SavedPokemon;
}

export interface SavedStashBox {
  readonly name: string;
  readonly pokemonIds: readonly string[];
}

export interface SavedStash {
  readonly pokemon: readonly SavedStashedPokemon[];
  readonly items: BagContents;
  /**
   * The stash's boxes, in order. Absent on every save written before boxes
   * existed, which reads as one box holding everything - so versions 1 to 6
   * keep loading and a flat stash becomes box one - and so needs no version
   * bump. Anything a box names that is not in `pokemon` is dropped on load, and
   * anything no box names is put in the first box with room (`Stash`).
   */
  readonly boxes?: readonly SavedStashBox[];
  /**
   * The stash id of the partner, the very Pokemon picked as the starter, or
   * null once it has been lost. Absent on every save written before the
   * partner was recorded, which is read as the strongest Pokemon of the
   * starter's line (`inferPartnerId`) - so no version bump.
   */
  readonly partnerId?: string | null;
  /**
   * The Pokemon left with the Day-Care Man (`hub/dayCare.ts`), under its stash
   * id, and how many raids had ended when it was left. Absent on every save
   * written before the Day-Care opened, which reads as nobody there - so no
   * version bump.
   */
  readonly dayCare?: SavedDayCareStay | null;
}

export interface SavedDayCareStay {
  readonly id: string;
  readonly pokemon: SavedPokemon;
  readonly leftAfterRaids: number;
}

export interface RaidProgress {
  readonly firstContractExtracted: boolean;
  readonly unlockedInsertions: readonly string[];
  /**
   * Every contract banked for good, by id. It is the whole record of contract
   * progression: which contracts the board still offers, how many stacks the
   * secure slot protects and what base restocks are all derived from it, so
   * nothing can disagree with it.
   */
  readonly completedContracts: readonly string[];
  /**
   * Every boss beaten, by `bossId`, for good. Which gates stand open and which
   * bosses are still on the map are both derived from this list - see
   * `getWorldMap()` and `withoutDefeatedBosses()` - so a door can never be
   * recorded open while the boss who holds it is still standing in front of it.
   */
  readonly defeatedBosses: readonly string[];
  /**
   * Every field-move door worked open, by gate id, for good (`world/gates.ts`).
   *
   * It is the other half of `defeatedBosses`: a door is a door, and which
   * gates stand open is derived from the two lists together - see
   * `openedDoors()` below, which is what every caller hands to `getWorldMap`.
   * It is written the moment the move is used rather than at extraction, for
   * the same reason a boss's win is: a gate is the map changing, not loot being
   * carried out, so a raid that cuts the wood and is then lost has still cut
   * it. Absent on every save written before field moves, which reads as a
   * player who has opened none - true of every such save.
   */
  readonly openedGates?: readonly string[];
  /**
   * The trainers who have paid this save their prize money
   * (`world/prizeMoney.ts`), by trainer id. A trainer pays once a save, as
   * FireRed's do, and is written when the raid that won it is banked. Absent on every
   * save written before prize money, which reads as nobody having paid yet.
   */
  readonly trainersPaid?: readonly string[];
  /**
   * How many times each legend has got away from the one throw, by Pokédex
   * number: each makes the next throw likelier (`world/legends.ts`,
   * `legendWear`). Written the moment the throw misses. Absent on a save no
   * legend has escaped.
   */
  readonly legendMisses?: Readonly<Record<string, number>>;
  /**
   * Every insertion the player has stood on in any raid. Reaching a drop-in
   * point is what makes it selectable at base; `availableInsertionIds()` adds
   * these to the insertions contracts have unlocked.
   */
  readonly reachedInsertions: readonly string[];
  /**
   * Every workshop upgrade built at base, by id. Like `completedContracts` it
   * is the whole record: every effect an upgrade has is derived from this list
   * by the system that owns it, so no effect is ever stored beside it. Saves
   * written before Brock simply have none built.
   */
  readonly workshopUpgrades: readonly string[];
  /**
   * Where each build stands in the yard, by rung id, as an index into its
   * fixture's `places` (`base/fixtures.ts`): chosen when it is built and moved
   * for free after. A build not named stands in its first place, which is
   * where every build stood before it could be placed, so an older save needs
   * nothing and no version moves.
   */
  readonly fixturePlaces?: FixturePlaces;
  /**
   * Set once the authored opening fight has explained the battle screen. The
   * fight itself repeats for as long as the first contract is open, because a
   * raid carrying that contract still needs an opening it can win; the three
   * lines that teach the screen are said once per save. Absent on every save
   * written before it existed, which reads as "not yet" and costs such a player
   * one more hearing at worst.
   */
  readonly battleLessonGiven?: boolean;
  /**
   * Whether THE RAID ARENA's trailer has been seen (`../cutscene/arenaIntro`):
   * it plays unasked the first time the Arena's door is walked through and is
   * offered with a SKIP after that. Recorded the moment it starts, as the
   * battle lesson is. Absent on every save written before it, which reads as
   * not yet seen, so an older save sees it once.
   */
  readonly arenaIntroSeen?: boolean;
  /**
   * The films this save has been shown (`film/films.ts`): each plays once, and is
   * written down when it is over, watched or skipped, so one a closed tab cut
   * short is shown again. Absent on a save that has seen none.
   */
  readonly filmsSeen?: readonly string[];
  /**
   * Landings stuck out of THE RAID ARENA's pit (`world/raidArrival.ts`): how many
   * running, and the most there have ever been. Pride, and nothing else reads it
   * for anything. Absent on a save that has never stuck one.
   */
  readonly landings?: LandingRecord;
  /** How many times it has had each of the camera's big moments, up to as many as get the long one (`moments/cameraMoments.ts`). Absent for a save that has had none. */
  readonly momentsSeen?: MomentsSeen;
  /**
   * Races against townsfolk (`world/races.ts`), by course id: how many run and
   * won, the best time and mark, and - written only when a raid banks them -
   * the day the purse last went home and whether the trophy has. Absent on a
   * save that has never raced.
   */
  readonly races?: Readonly<Record<string, RaceRecord>>;
  /** Bouts for show in THE RAID ARENA: who has been beaten in a row (`base/arenaBouts.ts`). */
  readonly bouts?: BoutRecord;
  /** Bouts in THE BATTLE ARENA: won, lost, and which of its regulars have been beaten (`arena/dojoRecord.ts`). */
  readonly dojo?: DojoRecord;
  /**
   * A bout started and not yet come back (`arena/boutUnderWay.ts`): settled as a
   * loss when the base next opens, so a reload cannot erase one. Absent is none.
   */
  readonly boutUnderWay?: BoutUnderWay;
  /**
   * The gym leaders this save has fought in a raid, won or lost (`world/valeQuarters.ts`,
   * `leadersMet`): once met, a leader spars in THE RAID ARENA with their real gym
   * team for nothing. Written as the fight starts (`recordGymMet`). Absent is none.
   */
  readonly gymsMet?: readonly string[];
  /**
   * The hunters who have caught this save in a raid, won or lost
   * (`world/hunters.ts`). Until one has, Oak's wireless calls them A HUNTER and
   * shows no face: he never says a name the player has not seen on the screen
   * (`objectives/oakWireless.ts`). Written as the fight starts
   * (`recordHunterMet`). Absent is none.
   */
  readonly huntersMet?: readonly string[];
  /**
   * Whether BLUE has taken his partner from the rail and said his piece, in a
   * new game's hand-over (`BaseScene.rivalTakesHisBall`): written as his line
   * is read, so a tab closed while he walks up has him walk up again, and a
   * newcomer never meets a stranger in the raid (the veteran of 22 Dec 2026,
   * finding 6). Absent on every save from before that day; only asked of one
   * that has never jumped.
   */
  readonly rivalWentIn?: boolean;
  /**
   * What a keeper gave for the thing last brought to them, until the box that
   * says so is read (`GiftUntold`): it is in the vault from the moment the
   * thing is handed over, so a tab closed on that box had presents arrive
   * without a word (the veteran of 22 Dec 2026, finding 3). Said once on the
   * way back in. Absent is nothing to say.
   */
  readonly giftUntold?: GiftUntold;
  /** The job Oak gave as he read his board to them, and when (`hub/jobGiven.ts`). Absent is none. */
  readonly jobGiven?: JobGiven;
  /**
   * Whether BROCK has shown them his workshop, in through his door after his
   * crate came home (`BaseScene.brockShows`): until he has, he is there to do
   * it when a closed tab is come back to (`base/comingBack.ts`). Absent is not yet, and
   * false is walked out on: he does not come after them again, and the first look at it is still to come.
   */
  readonly workshopShown?: boolean;
  /**
   * Whether what was in BROCK's crate is in the vault: the parts of his first
   * machine, once and never again (`partsInHisCrate`). Written with the parts,
   * so a tab closed while they hop out has lost nothing and is not given them
   * twice. Absent is not yet.
   */
  readonly brocksCrateOpened?: boolean;
  /** Coins over the rail and what has been picked up for them (`base/pitCoins.ts`). Absent on a save that has tossed none. */
  readonly pit?: PitRecord;
  /** What the pit remembers of the raids that went down into it (`world/raidMemory.ts`). */
  readonly raidMemory?: RaidMemory;
  /** The Pokemon beaten by the road on the last raid, by entity id: not there on the next (`world/stayingAway.ts`). Absent is nobody. */
  readonly stayingAway?: readonly string[];
  /** The last thirty raids: who and what went, came home and was lost (`run/raidLog.ts`). Absent is none. */
  readonly raidLog?: readonly RaidLogEntry[];
  /**
   * The raid the Gym Guide at THE RAID ARENA's door has talked to the player
   * about, by its log entry's `at` (`base/gymGuide.ts`): until a newer raid is
   * logged he has nothing new to say, and stops turning to watch the player go
   * by. Absent is none talked about.
   */
  readonly welcomedHomeFrom?: string;
  /**
   * How many lines of Oak's tale of THE RAID ARENA this save has heard, told a
   * line at a time as he walks the player round (`base/arenaTale.ts`), so a
   * walk never says again what an earlier one said. Absent is none.
   */
  readonly arenaTaleTold?: number;
  /**
   * How many missions were home when the player last said LATER to YOUR NAME?
   * (`../names/nameDue`), after which it is only ever asked of somebody who
   * presses the plate over their own door. Absent on a save that has never said
   * it, which is asked once.
   */
  readonly nameLaterAt?: number;
  /**
   * The first words already said (`../hub/firstWords`): Professor Oak and Nurse
   * Joy speak a few lines the first time each of their screens opens, once per
   * save. Recorded at the moment they are shown, as the battle lesson is.
   * Absent on every save written before them, which reads as nothing heard yet.
   */
  readonly firstWordsHeard?: readonly string[];
  /**
   * The keys this save has used at least once (`../input/keyBindings`). The yard
   * and the raid chip name a key until it has been pressed, then stop. Absent
   * on older saves, which reads as none learned - a key named once more to a
   * player who knows it costs a line of HUD, and a key never named cost a
   * newcomer the raid (playtest 43).
   */
  readonly keysLearned?: readonly string[];
  /**
   * Every kind of Pokémon reeled in off THE HARBOUR's edges with the angler's
   * rod, by dex number (`../base/harbourFishing`). Nothing is kept - a fish is
   * let go - so this is only the angler's tally. Absent on older saves, which
   * reads as nothing caught yet.
   */
  readonly harbourCatches?: readonly number[];
  /**
   * What the vale's secrets have given up (`../world/secrets.ts`), by reward:
   * every item or Pokemon of theirs the vault has held. Written by every save
   * from the vault itself (`withVaultRegistered`), as the Pokedex is, so a
   * find lost with the pack was never found. Absent is nothing found.
   */
  readonly secretsFound?: readonly string[];
  /** The rumours heard about them in the harbour (`../world/rumours.ts`). Absent is none. */
  readonly rumoursHeard?: readonly string[];
  /** The fossil on Professor Oak's machine (`../hub/fossils.ts`), if one is. */
  readonly fossil?: FossilOnMachine;
  /** The TRADER's trades made (`../hub/trades.ts`), each once a save, by id. Absent is none. */
  readonly tradesMade?: readonly string[];
  /**
   * THE TREASURE MAP (`../treasure/treasureMap.ts`): whether MARLOW has opened
   * THE CHART ROOM, the pieces on its wall and whether the chest is open.
   * Absent is a hunt not begun.
   */
  readonly treasureHunt?: TreasureHunt;
  /**
   * THE GAME CORNER (`../minigames/tickets`): the tickets in hand, today's
   * ledger for the daily caps, and the best score at each cabinet. Absent on
   * every save that has never played, which reads as no tickets and no
   * scores - so no version bump.
   */
  readonly gameCorner?: GameCornerRecord;
  /**
   * How many of THE PROMENADE DERBY's levels this save has finished on the
   * podium, in order (`../minigames/derbyLevels`): the next one is open. Absent
   * on every save that has never placed, which reads as none - only THE FRONT
   * open - so no version bump.
   */
  readonly derbyCleared?: number;
  /**
   * What the player wears (`../look/look`): a head, a top and trousers, or a
   * head over a whole outfit, by the boutique's own ids. Absent on every save
   * written before THE HARBOUR BOUTIQUE opened, which reads as the classic look
   * the game always drew - so nobody wakes up in somebody else's clothes, and
   * no version bump.
   */
  readonly look?: DressedLook;
  /**
   * Every piece this save has bought or bartered for at the boutique, by id
   * (`../look/wearables`). What it owns is these, the starter pieces everybody
   * has, and any raid find in the vault (`../look/wardrobe`). Absent on older
   * saves, which reads as nothing bought.
   */
  readonly wardrobe?: readonly string[];
  /**
   * The gym honours the player has chosen to take off (`../look/gymHonours`).
   * An honour is worn because its leader is in `defeatedBosses`, never stored as
   * owned; this is only the choice not to show one. Absent, every honour earned
   * is worn - which is what every save written before honours reads as.
   */
  readonly honoursHidden?: readonly string[];
  /**
   * Every kind of Pokémon this save has owned, by dex number (`../hub/pokedex`).
   * It is written, never asked to be kept up: every save adds whatever kinds
   * the vault holds (`serializeGame`), so a kind is registered by being banked,
   * however it arrived, and stays registered after the Pokémon is paid to Brock
   * or lost. Absent on every save written before the Pokédex, which reads as
   * the kinds in its vault - registered by the first write after it loads.
   */
  readonly pokedexOwned?: readonly number[];
  /**
   * Every kind a fight has shown this save, by dex number: a wild one that
   * appeared, or one a trainer sent out (`registerSeen`, asked by `BattleScene`
   * as each takes the field). Written at once, mid-raid, so a wipe never loses
   * it. A kind owned is seen whether or not it is listed here
   * (`../hub/pokedex`'s `pokedexSeen`). Absent on every save written before
   * the Pokédex had a screen, which has met what it has owned.
   */
  readonly pokedexSeen?: readonly number[];
  /**
   * Every kind this save has owned a shiny of, by dex number, registered by
   * the same write as `pokedexOwned` and kept as it is.
   */
  readonly pokedexShiny?: readonly number[];
  /**
   * The Pokédex milestones Professor Oak has rewarded, by the number of kinds
   * each is for. Recorded the moment he hands one over, once per save. Absent
   * on older saves, which have been given nothing yet.
   */
  readonly pokedexRewards?: readonly number[];
  /**
   * The errands the four people at base have asked (`../hub/errands`): one
   * record each, started or done, with how often its thing has been picked up
   * and how many of those losses the giver has been told of. Everything else -
   * who has something to say, which thing lies on a raid - is derived. Absent
   * on older saves, which have been asked nothing yet.
   */
  readonly errands?: readonly ErrandRecord[];
  /**
   * How many standing contracts have been banked. It is the only thing the save
   * keeps about the standing board: which contracts are on offer, how much
   * hunter they add and what they pay are all derived from it - see
   * `../objectives/standingBoard` - so a generated contract is never stored.
   */
  readonly standingContractsBanked: number;
  /**
   * Every gift an NPC has handed over and the raid has carried home, by gift id
   * (`world/gifts.ts`). Whether a giver still has something to give is derived
   * from it, so a save can never disagree. A gift lost with a wiped raid is not
   * here, and is offered again.
   */
  readonly giftsReceived: readonly string[];
  /**
   * Every guard's hoard a raid has taken and then extracted, by `guards.key` -
   * the map and the landmark's name, stable as the map grows (`world/guards.ts`):
   * a stone is had once a save, so that landmark pays only its own after. Taken
   * and lost with a wiped raid, it is not here, and is there to fight for again.
   * Optional with an empty default.
   */
  readonly guardHoardsBanked?: readonly string[];
  /**
   * Pokedollars that have crossed Bill's counter, ever. It is turnover, not a
   * balance: a player's money is what is in the vault and nothing else
   * (`../hub/trader`), and this only records what was spent, because standing
   * with him is derived from it. Absent on every save written before he tied
   * up, which reads as nothing spent; written as `traderScripSpent` before the
   * money was the Pokedollar, which is read as the same number.
   */
  readonly traderMoneySpent?: number;
  /**
   * Barters that may only be taken once, by barter id - the gear he brings up
   * from the hold. Like `workshopUpgrades` it is the whole record: what is
   * still on his table is derived from it. Absent on older saves, which have
   * taken none.
   */
  readonly traderBarters?: readonly string[];
  /**
   * Bill's book: every barter struck, with what went across, what came back
   * and the day (`../hub/traderCabinet`). It is what his cabinet of oddities
   * stands on its shelves, and the one trader record that cannot be derived -
   * a stone can be bartered for any number of times, and history has to keep
   * the price that was paid rather than today's. Absent on every save written
   * before the book was kept, which reads as an empty book; the once-only deals
   * such a save struck are still shown, from `traderBarters`.
   */
  readonly traderCabinet?: readonly CabinetEntry[];
  /**
   * What the secure container was filled with last time it was deployed: a flag
   * for whether it leads with Pokemon, and whatever else was in it.
   *
   * The container fills itself now (`../hub/secureAutofill`), and this is what
   * it fills itself *from* - so a player running raid after raid is not
   * re-picking from scratch. It is a preference rather than a state: the
   * Pokemon half is a policy ("lead with the highest level"), because the ids
   * change every raid. Absent on every save written before it, which reads as
   * the default, which is the policy anyway - so no version bump.
   */
  readonly securePreference?: SecurePreference;
  /**
   * Who went down last raid, by stash id, so the bench comes back as it was
   * left (`DeploymentFlow`). Absent on every save written before it, which reads
   * as a bench nobody has sat on - so no version bump.
   */
  readonly lastBench?: readonly string[];
  /**
   * Every Pokemon, by stash id, the rail has asked about or seen go down on a
   * raid (`hub/benchOffer.ts`): one received that is not here is asked about
   * once, at the rail, while the team has room. Absent on every save written
   * before it, which reads as every Pokemon it holds known - a chest of old
   * catches is never asked about one raid at a time - and is written so, with
   * the stash as it stands, the first time either writes it.
   */
  readonly benchKnown?: readonly string[];
  /**
   * The counts the player set in the pack, by kind, when it was last laid out
   * at the ARMOURY RACK or taken down, so the next loadout packs them again
   * (`DeploymentFlow`) and the default fills in around them. The rack packed
   * only its default every time, and a player who added the Old Rod found it
   * back on the shelf after one raid (the overnight playtest of 20 Nov 2026).
   * Absent reads as never laid out - so no version bump.
   *
   * A save written before 12 Dec 2026 kept the whole pack under `lastPack`,
   * the default's counts with the player's, so a default packed lean from a
   * short chest came back as a choice and never topped up again (the old-saves
   * bug hunt of 15 Dec 2026, F1). That record is read once, by
   * `readPackChosen`, and never written again.
   */
  readonly lastPackChosen?: BagContents;
  /**
   * The kinds the player took out of the pack at the rack, so the default
   * medicine and balls are not packed over that choice next time
   * (`DeploymentFlow`). Absent reads as nothing taken out - so no version bump.
   */
  readonly packLeftOut?: readonly string[];
  /**
   * What the default medicine and balls had put in the pack, as it was last
   * put down, so the next loadout packs no less of it
   * (`DeploymentFlow.packedForYou`). Apart from `lastPackChosen` because it is
   * a floor and never a choice: the default still tops it up. Absent reads as
   * nothing packed yet - so no version bump.
   */
  readonly packFilled?: BagContents;
  /**
   * The pack worn, where the player put on another than the biggest they have:
   * a smaller one is less to lose. Absent, it is the biggest, which is also
   * what stands in once this one is gone.
   */
  readonly packWorn?: string;
  /**
   * Who walks about THE BOLTHOLE's garden, by stash id, once a PC has been used
   * to choose (`base/homeGarden.ts`). Absent reads as the default - the six
   * highest level not going on the next raid - so no version bump.
   */
  readonly garden?: readonly string[];
  /** Raids that ended with no time on the clock to speak of, or abandoned: the Day-Care does not count them (`hub/dayCare.ts`). */
  readonly shortRaids?: number;
  /**
   * The banks of the portal's cloud over THE HARBOUR this save has earned: one
   * for every raid it came home from since the cloud came in, up to the last
   * (`base/harbourCloud.ts`). Absent reads as none, which is what every save
   * written before the cloud is: a player already playing has their town under
   * cloud again and wakes it in the new order, as a new player does (the
   * captain, 30 Nov 2026), with everything they own untouched.
   */
  readonly cloudEarned?: number;
  /** How many of those banks the player has watched lift: the rest lift the next time they are out in the harbour. */
  readonly cloudLifted?: number;
  /**
   * What the last raid lost had found, and where the player fell, waiting for
   * the next raid only (`run/lostHaul.ts`): written with the wipe's settlement
   * and taken off the save as the next raid deploys (`takeLostHaul`), found
   * or not. Absent reads as nothing waiting.
   */
  readonly lostHaul?: LostHaul;
  /**
   * How the player last laid the two containers out, as lists of seats
   * (`items/itemGrid.ts`). A pack somebody arranged by hand comes back the way
   * they left it - across screens, across a save and across a raid - because an
   * auto-tidy that undoes that work is worse than no arranging at all (the
   * captain's ruling, 2026-09-20).
   *
   * They are seats and never a grid, for the reason every other permanent
   * effect in this save is a list of ids: a blob can disagree with the contents
   * it describes. A seat names a piece and a square, the packer drops any seat
   * that no longer works, and whatever is left over is packed automatically.
   * Absent on every save written before it, which reads as a container nobody
   * has arranged - which is the automatic pack, so no version bump.
   */
  readonly packArrangement?: GridArrangement;
  readonly secureArrangement?: GridArrangement;
  /**
   * Where everything in THE BOLTHOLE stands (`../home/arrangement`): each piece
   * put down, by furniture id, room, tile and which way round. It is the one
   * thing about the house that is stored - what the save owns is derived from
   * the vault and the Pokédex, and a piece it no longer owns, or that no longer
   * fits, is read back as being in the box. Absent on every save that has never
   * decorated, which reads as the house as it always stood, so no version bump.
   */
  readonly homeLayout?: readonly Placement[];
  /**
   * How many raids each map has seen, by map id: deployed, and how each of
   * those ended. It is a record of what the player has done rather than a
   * reward - the drop-in screen reads it back so choosing where to go is made
   * against your own history of the place. Nothing else is stored: how many
   * bosses a map has left, how much of it has been walked and which of its
   * districts have been reached are all derived, here from `defeatedBosses`
   * and there from `surveyed`. Absent on every save written before it, which
   * reads as a player who has been nowhere - true of the record, and the
   * screen says so rather than claiming a zero it invented.
   */
  readonly raidRecord?: Readonly<Record<string, MapRaidRecord>>;
  /**
   * The ground the player has walked, per map, as a bitset (`world/survey.ts`).
   * The drop-in screen's bird's-eye picture is dark everywhere this does not
   * reach, so this is the whole of what makes that picture a record. Absent on
   * older saves, which is a map nobody has walked - and every insertion the
   * player holds lights its own landing anyway, so such a save opens on a map
   * with a way in on it rather than on a black square.
   */
  readonly surveyed?: SurveyRecord;
  /**
   * The tiles the player has stood on, per map, in the survey's bitset
   * (`world/trodden.ts`): what THE MAP on M shows in colour. A save from before
   * it was kept is given what its survey says it walked when it is read.
   */
  readonly trodden?: SurveyRecord;
  /**
   * The places whose local has told their tale to the end, by map and then by
   * the place's name (`world/locals.ts`): each is on THE MAP whole. Absent on every
   * save from before the locals, which is nobody heard yet.
   */
  readonly placesOnMap?: Readonly<Record<string, readonly string[]>>;
}

/** One map's raid history. Every other number on the drop-in screen is derived. */
export interface LandingRecord {
  readonly streak: number;
  readonly best: number;
}

export interface MapRaidRecord {
  readonly deployed: number;
  readonly extracted: number;
  readonly wiped: number;
}

/**
 * Floodplain Relay is the area every save starts with: it is where the first
 * contract lives. Every other insertion is the first contract's reward.
 */
/**
 * Extracting the first contract opens every other level at once. They are three
 * different maps rather than three doors into one, which is the whole point of
 * the unlock.
 */
export const CONTRACT_REWARD_INSERTIONS: readonly string[] =
  contractUnlockedInsertionIds([FIRST_CONTRACT_ID]);

/**
 * `south-verge` was a second insertion on the Pallet Town map whose entire
 * route was contained in the Town Square route - the same level under two
 * names. It is gone; saves that unlocked it keep Town Square instead.
 */
const RETIRED_INSERTIONS: Readonly<Record<string, string>> = { 'south-verge': 'town-square' };

/**
 * The last save version that could be written by the free-roam game, where the
 * player's team lived in `party` and their supplies in `bag`. The extraction
 * game reads neither - the vault is the team, and a raid party is a selection
 * out of it - so a save at or below this version whose vault is empty is
 * holding everything the player owns in fields nothing will ever look at again.
 *
 * Version 1 always looks like that: its `WorldScene.saveGame()` wrote party,
 * position and bag and nothing else. Versions 2 and 3 can, because the vault
 * arrived before free roam left and that same save call kept overwriting the
 * vault with an empty one until it learned to carry it through.
 */
const LAST_FREE_ROAM_SAVE_VERSION = 3;

/**
 * The last version that could write a Bulbasaur without its level-1 Tackle. It
 * is pinned rather than compared against the current version: read as "anything
 * older than today", every later version bump would quietly re-open the repair
 * on saves that never had the fault.
 */
const LAST_MISSING_TACKLE_SAVE_VERSION = 4;

/**
 * The last version written while every species levelled on one level-cubed
 * curve. Version 7 is FireRed's experience: each species on its own growth
 * rate (`experienceForLevel`). A total written on the old curve is not a total
 * on the new one - a level-10 Bulbasaur with 1,000 XP is level 12 on its
 * medium-slow curve - so a Pokemon from an older save keeps the level it was
 * saved at and the share of the way to its next level it had made, carried
 * onto its own curve (`experienceOnFireRedCurve`). Pinned, like the version
 * above, so a later bump cannot re-open the conversion.
 */
const LAST_CUBIC_EXPERIENCE_SAVE_VERSION = 6;

export const DEFAULT_RAID_PROGRESS: RaidProgress = {
  firstContractExtracted: false,
  unlockedInsertions: ['floodplain-relay'],
  completedContracts: [],
  defeatedBosses: [],
  openedGates: [],
  trainersPaid: [],
  reachedInsertions: [],
  workshopUpgrades: [],
  standingContractsBanked: 0,
  giftsReceived: [],
  traderMoneySpent: 0,
  traderBarters: [],
  traderCabinet: [],
  securePreference: DEFAULT_SECURE_PREFERENCE,
  packArrangement: EMPTY_ARRANGEMENT,
  secureArrangement: EMPTY_ARRANGEMENT,
  raidRecord: {},
  surveyed: {},
  trodden: {},
  placesOnMap: {},
};

export interface SaveData {
  readonly version: typeof SAVE_VERSION;
  readonly party: readonly SavedPokemon[];
  readonly mapId: WorldMapId;
  readonly position: GridPosition;
  readonly items: readonly string[];
  readonly bag: BagContents;
  readonly stash: SavedStash;
  readonly raidProgress: RaidProgress;
  readonly starterSpeciesId: StarterSpeciesId | null;
  /**
   * Raid time owed for recovery already carried out at base, subtracted from
   * the next raid's clock. Saves written before recovery existed simply have no
   * debt, so they keep loading unchanged and need no version bump.
   */
  readonly pendingRecoveryMs: number;
  /**
   * The healing owed was owed by a raid too short to pay it
   * (`DAY_CARE_LEAST_RAID_MS`), so Oak, the rim and the arena say so rather
   * than reading the same debt as a fresh charge: eight playtest reports took
   * it for healing 'charged twice' (22 Nov 2026). Written only while true.
   */
  readonly recoveryCarried?: boolean;
  /**
   * Quarantine ward beds already used before the coming raid. It is cleared
   * with `pendingRecoveryMs`, when that raid resolves, for the same reason: a
   * page reload must not hand the bed back. Absent on older saves, which have
   * used none.
   */
  readonly wardTreatmentsUsed: number;
  /**
   * The day on the player's own clock that the free heal was last taken
   * (`healDayOf` in `hub/recovery.ts`): the first heal each day costs no raid
   * time. Absent until a save has taken one.
   */
  readonly freeHealDay?: string;
  /**
   * Units of Bill's stock already bought before the coming raid. It is
   * per-raid state rather than an effect, so it is stored, and it is cleared by
   * the same `RAID_RESOLVED` as the ward's bed for the same reason: a reload
   * must not hand the ration back. Absent on older saves, which have bought
   * none.
   */
  readonly traderRationUsed: number;
  /**
   * Whether a berth in Bill's hold is paid for on the coming raid - one
   * more column of the secure container, this trip only. Cleared when the raid resolves
   * whether or not the stack was used, because what was bought was the trip.
   */
  readonly traderBerthPaid: boolean;
  /**
   * The raid deployed and not yet ended, if there is one (`run/raidInFlight.ts`).
   * Every ending clears it; one still here when the base opens was abandoned.
   * Absent on older saves and between raids.
   */
  readonly raidInFlight?: RaidInFlight;
}

export interface RestoredGame {
  readonly party: PokemonParty;
  readonly mapId: WorldMapId;
  readonly position: GridPosition;
  readonly items: readonly string[];
  readonly bag: Bag;
  readonly stash: Stash;
  readonly raidProgress: RaidProgress;
  readonly starterSpeciesId: StarterSpeciesId | null;
  readonly pendingRecoveryMs: number;
  readonly recoveryCarried?: boolean;
  readonly wardTreatmentsUsed: number;
  readonly freeHealDay?: string;
  readonly traderRationUsed: number;
  readonly traderBerthPaid: boolean;
  readonly raidInFlight?: RaidInFlight | null;
}

export interface SaveGameState {
  readonly party: PokemonParty;
  readonly mapId: WorldMapId;
  readonly position: GridPosition;
  readonly items?: readonly string[];
  readonly bag?: Bag;
  readonly stash?: Stash;
  readonly raidProgress?: RaidProgress;
  readonly starterSpeciesId?: StarterSpeciesId | null;
  readonly pendingRecoveryMs?: number;
  readonly recoveryCarried?: boolean;
  readonly wardTreatmentsUsed?: number;
  readonly freeHealDay?: string;
  readonly traderRationUsed?: number;
  readonly traderBerthPaid?: boolean;
  readonly raidInFlight?: RaidInFlight | null;
}

/**
 * A gift is received when it is banked, not when it is handed over: the
 * Pokemon rides in the raid's pack, so a raid that loses it has not received it
 * and the giver still has it to give. The record is the only thing the save
 * keeps about a gift - the giver's lines and whether they have anything left to
 * give are derived from it (`world/gifts.ts`).
 */
function withGiftsAndHoardsBanked(game: RestoredGame, result: RunResult): RestoredGame {
  const gifts = result.gifts ?? [];
  const hoards = result.hoards ?? [];
  if (gifts.length === 0 && hoards.length === 0) {
    return game;
  }
  return {
    ...game,
    raidProgress: {
      ...game.raidProgress,
      giftsReceived: [...new Set([...game.raidProgress.giftsReceived, ...gifts])],
      // A guard's hoard is had the same way: when a raid banks it (`world/guards.ts`).
      ...(hoards.length > 0
        ? { guardHoardsBanked: [...new Set([...(game.raidProgress.guardHoardsBanked ?? []), ...hoards])] }
        : {}),
    },
  };
}

/**
 * The progress with the raid in flight written into the raid log
 * (`run/raidLog.ts`), measured off `settled` - the vault as the ending has
 * left it, before anything is restocked. Unchanged when no raid was in flight.
 */
function withRaidEnded(
  progress: RaidProgress,
  start: RaidLogStart | null,
  settled: Stash,
  ending: RaidLogEnding,
  elapsedMs?: number,
  tale?: RaidTale,
): RaidProgress {
  // A mission's thing carried home is a piece of the harbour's cloud for the
  // pit to drink (`base/bankMissions.ts`); a raid home without one earns none.
  // Home is the vault as the ending left it, however the raid ended: a raid
  // lost with the thing in THE LOCKER brings it home, and its result says
  // MISSION 5 ... HOME. Asked of a ride home only, that raid earned nothing,
  // so Oak never met the player and the piece stayed shut over a thing the
  // game had just told them was home (the later-missions hunt, 7 Dec 2026).
  const earned = withMissionPiecesEarned(progress, (itemId) => settled.itemCount(itemId));
  if (start === null) {
    return earned;
  }
  const raidLog = withRaidLogged(earned.raidLog, closeRaidLog(start, settled, ending, new Date(), elapsedMs, tale));
  return raidLog === undefined ? earned : { ...earned, raidLog };
}

/** What every raid ending clears: the recovery a resolved raid has now paid for. */
const RAID_RESOLVED = {
  pendingRecoveryMs: 0,
  recoveryCarried: false,
  wardTreatmentsUsed: 0,
  traderRationUsed: 0,
  traderBerthPaid: false,
  // The raid is over, whichever way it ended, so nothing is left to abandon.
  raidInFlight: null,
} as const;

/** What an ending writes: the raid's mark gone, its berth used, and what it paid off. */
interface RaidResolution {
  readonly pendingRecoveryMs?: number;
  readonly recoveryCarried: boolean;
  readonly wardTreatmentsUsed?: number;
  readonly traderRationUsed?: number;
  readonly traderBerthPaid: boolean;
  readonly raidInFlight: null;
}

/**
 * What a raid got home from clears. Out again before the first hunter could
 * have come, it has paid for nothing (`DAY_CARE_LEAST_RAID_MS`), so the healing
 * it owed, the ward's bed and Bill's ration stand for the raid that does: at
 * 30 steps from the landing to an open exit, a dash would otherwise make every
 * heal free. Only the trip's own berth and the in-flight mark are done with.
 */
function resolvedBy(game: RestoredGame, elapsedMs: number | undefined): RaidResolution {
  return paidOff(game, elapsedMs === undefined || elapsedMs >= DAY_CARE_LEAST_RAID_MS);
}

/**
 * The raid in flight is over: what it owed is paid off when `paid`, and its
 * berth is used either way. Only what was owed *when it deployed*
 * (`RaidInFlight.owed`) is paid off - two tabs share one save, and a heal booked
 * or a ration bought in the other tab while this raid was out is owed by the
 * next raid, not cleared by this one. With no record of what was owed (no raid
 * in flight, or a marker written before it was kept) everything is paid off,
 * as it always was.
 */
function paidOff(game: RestoredGame, paid: boolean): RaidResolution {
  const owed = game.raidInFlight?.owed;
  if (owed === undefined) {
    return paid ? RAID_RESOLVED : { traderBerthPaid: false, raidInFlight: null, recoveryCarried: game.pendingRecoveryMs > 0 };
  }
  return {
    ...(paid
      ? {
        pendingRecoveryMs: Math.max(0, game.pendingRecoveryMs - owed.recoveryMs),
        wardTreatmentsUsed: Math.max(0, game.wardTreatmentsUsed - owed.wardTreatmentsUsed),
        traderRationUsed: Math.max(0, game.traderRationUsed - owed.traderRationUsed),
      }
      : {}),
    traderBerthPaid: owed.traderBerthPaid ? false : game.traderBerthPaid,
    raidInFlight: null,
    recoveryCarried: !paid && owed.recoveryMs > 0 && game.pendingRecoveryMs > 0,
  };
}

/**
 * Whether an ending for `raidId` is the ending of the raid this save has in
 * flight. A raid's ending writes its own copy of the team and the pack over
 * the vault, so it must only ever settle its own raid: one that was settled
 * as abandoned while its tab was frozen, and perhaps followed by a raid from
 * another tab, has nothing left to bank and must not clear the other raid's
 * mark. An ending that names no raid (the explorer run, the map maker's try,
 * a raid whose mark could not be written) is not held to it.
 */
function endsRaidInFlight(game: RestoredGame, raidId: string | undefined): boolean {
  return raidId === undefined || game.raidInFlight?.id === raidId;
}

/**
 * How many of an item the base can use while the raid in flight is out: the
 * vault in storage still holds what was packed until the raid settles, and
 * what was packed is the raid's.
 */
export function spareAtBase(game: Pick<RestoredGame, 'raidInFlight' | 'stash'>, itemId: string): number {
  return Math.max(0, game.stash.itemCount(itemId) - packedFor(game.raidInFlight, itemId));
}

function packedFor(raid: RaidInFlight | null | undefined, itemId: string): number {
  if (!raid) {
    return 0;
  }
  return (raid.items[itemId] ?? 0) + (raid.packItemId === itemId ? 1 : 0);
}

/** Why a write would take something from the raid in flight. */
export type RaidHold =
  | { readonly kind: 'pokemon'; readonly pokemonId: string }
  | { readonly kind: 'item'; readonly itemId: string };

/**
 * Whether writing `next` over `stored` (the save as storage holds it, raw)
 * would change what the raid in flight owns, and if so what. Two tabs share
 * one save, and the vault in storage is the pre-raid vault until the raid
 * ends, when its ending writes its own copy of every Pokemon it took back
 * over the vault and charges what it spent against the vault's supplies. So a
 * write in another tab that changed one of those Pokemon - healed it, taught
 * it, took its gear, boxed it at the Day-Care - would be undone or doubled by
 * that ending, and one that spent a packed supply would be spent twice.
 *
 * Only a write that keeps the raid in flight is held to this: an ending
 * clears the mark and a deployment writes a new one. `SaveManager.save` asks
 * it of every write, so no screen can get round it; screens ask `awayOnRaid`
 * and `spareAtBase` first, to say so in their own words.
 */
export function raidHoldRefusal(stored: unknown, next: SaveData): RaidHold | undefined {
  if (!isRecord(stored)) {
    return undefined;
  }
  const raid = readRaidInFlight(stored.raidInFlight, bagContents);
  if (!raid || next.raidInFlight?.id !== raid.id) {
    return undefined;
  }
  const storedStash = isRecord(stored.stash) ? stored.stash : {};
  const version = typeof stored.version === 'number' ? stored.version : SAVE_VERSION;
  const storedPokemon: readonly unknown[] = Array.isArray(storedStash.pokemon) ? storedStash.pokemon : [];
  for (const pokemonId of raid.pokemonIds) {
    const was = storedPokemon.find((entry) => isRecord(entry) && entry.id === pokemonId);
    const before = was === undefined ? null : deserializeStashedPokemon(was, version);
    const after = next.stash.pokemon.find((entry) => entry.id === pokemonId);
    const same =
      before === null
        ? after === undefined
        : after !== undefined && JSON.stringify(serializePokemon(before.pokemon)) === JSON.stringify(after.pokemon);
    if (!same || (next.stash.dayCare?.id === pokemonId && before !== null)) {
      return { kind: 'pokemon', pokemonId };
    }
  }
  const storedItems = bagContents(storedStash.items);
  const itemIds = new Set([...Object.keys(raid.items), ...(raid.packItemId === undefined ? [] : [raid.packItemId])]);
  for (const itemId of itemIds) {
    const had = storedItems[itemId] ?? 0;
    const has = next.stash.items[itemId] ?? 0;
    if (has < had && has < packedFor(raid, itemId)) {
      return { kind: 'item', itemId };
    }
  }
  return undefined;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * What the title screen needs to know about the one save there is, without
 * handing it the game: whether there is one to continue, and enough of it to
 * recognise it as theirs.
 *
 * `unreadable` is its own answer rather than `none` because the two are told
 * apart by what is in storage, not by what parses - a file the loader refuses
 * is still somebody's game, and a title that called it empty would offer to
 * start over it without a word.
 */
export type SaveSummary =
  | { readonly kind: 'none' }
  | { readonly kind: 'unreadable' }
  | {
      readonly kind: 'game';
      readonly pokemon: number;
      /** Gym badges won, as the badge case counts them (`wonBadges`). */
      readonly badges: number;
      readonly raids: number;
      /**
       * The number of the mission in hand, while Oak's ladder has one left
       * (`nextMission`): what CONTINUE goes back to, said under it.
       */
      readonly mission?: number;
      /** The raid still out that can be gone back into, by its id: where CONTINUE goes, and what the title can give up. */
      readonly raidOut?: string;
      /**
       * How many pieces of THE HARBOUR the player has seen come back, while
       * there are any left to win: what still hangs over the title's town
       * (`ui/titleOvercast.ts`).
       */
      readonly piecesHome?: number;
      /** They have seen the last of TEAM PLANET (`film/ending.ts`). */
      readonly ended?: true;
      /** The partner's species, for the title screen to run beside the trainer. */
      readonly partner?: string;
      /** What the player wears, for the title screen's trainer; absent is the classic look. */
      readonly look?: DressedLook;
      /** The gym honours they wear with it (`../look/gymHonours`). */
      readonly honours?: readonly HonourId[];
      /**
       * What the standing board is dealt from, when CONTINUE opens onto a
       * harbour with one: no raid in flight, and the authored chain finished.
       * The title hands it to the worker that deals the board while it is up
       * (`world/prebuiltCompositions.ts`).
       */
      readonly board?: StandingBoardProgress;
    };

/** What a prize bought at THE GAME CORNER came to: the game after it, and what it said or gave. */
export interface TicketPrizeBought {
  readonly game: RestoredGame;
  /** THE RUMOUR MILL's slip, when the prize was a rumour. */
  readonly rumour?: Rumour;
  /** The Pokémon put in a box, when the prize was one. */
  readonly pokemon?: Pokemon;
}

/** The rumour THE RUMOUR MILL would sell this save next (`millRumour`). */
function mill(game: RestoredGame): Rumour | undefined {
  return millRumour(
    { secretsFound: game.raidProgress.secretsFound ?? [], giftsReceived: game.raidProgress.giftsReceived },
    game.raidProgress.rumoursHeard ?? [],
  );
}

export class SaveManager {
  private readonly storage: StorageLike | null;
  /**
   * Which of the two games this manager is reading and writing, or null for
   * "whichever is being played" - see `dev/playtestMode.ts`. Every scene
   * constructs a manager with no arguments and so follows the live slot, which
   * is what lets the explorer run be a whole second save without a single call
   * site learning there are two. A slot is named only by the title screen,
   * which has to describe the other game without switching into it.
   */
  private readonly slot: SaveSlot | null;

  public constructor(
    storage: StorageLike | null = getBrowserStorage(),
    slot: SaveSlot | null = null,
  ) {
    this.storage = storage;
    this.slot = slot;
  }

  /** Resolved per call, never cached: the slot can change between two reads. */
  private get key(): string {
    const slot = this.slot ?? activeSaveSlot();
    return slot === 'playtest' ? PLAYTEST_SAVE_KEY : slot === 'try-it' ? TRY_IT_SAVE_KEY : SAVE_KEY;
  }

  public hasSave(): boolean {
    return this.load() !== null;
  }

  /** See `SaveSummary`. Reads the save once and keeps none of it. */
  public describe(): SaveSummary {
    try {
      if (!this.storage?.getItem(this.key)) {
        return { kind: 'none' };
      }
    } catch {
      return { kind: 'none' };
    }
    const game = this.load();
    if (!game) {
      return { kind: 'unreadable' };
    }
    const progress = game.raidProgress;
    const partner = game.stash.partner();
    // The one whose thing is home and still in the player's hands is not over:
    // the title said MISSION 2 with JOY's bag not yet given back (a veteran, 22 Dec 2026).
    const toHandOver = BANK_MISSIONS.find(
      ({ errand }) => errandRecord(progress.errands, errand.id)?.status === 'started' && game.stash.itemCount(errand.itemId) > 0,
    );
    const inHand = toHandOver ?? nextMission(progress);
    const mission = pidgeyStep(progress) === 'catch' ? PIDGEY_MISSION.number : inHand && missionTitle(inHand.errand)?.number;
    const piecesHome = cloudBanksLifted(progress);
    return {
      kind: 'game',
      pokemon: game.stash.listPokemon().length,
      badges: wonBadges(game).length,
      raids: raidsDeployed(progress),
      ...(mission ? { mission } : {}),
      ...(endingSeen(progress) ? { ended: true } : { piecesHome }),
      ...(partner ? { partner: partner.pokemon.base.id } : {}),
      ...(progress.look ? { look: progress.look } : {}),
      ...(honoursWorn(progress).length > 0 ? { honours: honoursWorn(progress) } : {}),
      ...(game.raidInFlight && this.readRaidResume() ? { raidOut: game.raidInFlight.id } : {}),
      ...(!game.raidInFlight && isStandingBoardOpen(progress.completedContracts)
        ? { board: standingBoardProgressOf(progress) }
        : {}),
    };
  }

  /**
   * Whether this browser keeps anything at all: storage that is missing,
   * blocked or refuses a write. The whole game is read back out of the save
   * between screens, so a game that cannot be written cannot be played - a
   * new one started anyway opened onto a black screen.
   */
  public canSave(): boolean {
    if (!this.storage) {
      return false;
    }
    const probe = `${SAVE_KEY}.probe`;
    try {
      this.storage.setItem(probe, '1');
      this.storage.removeItem(probe);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Writes the whole game. Refused, with nothing written, when it would take
   * something from the raid in flight (`raidHoldRefusal`): that is a rule about
   * the save rather than about any one screen, so it is kept here, where every
   * write passes.
   */
  public save(state: SaveGameState): boolean {
    if (!this.storage) {
      return false;
    }

    try {
      const stored = this.storedData();
      const data = keepUnreadPokemon(serializeGame(state), stored);
      if (raidHoldRefusal(stored, data) !== undefined) {
        return false;
      }
      this.storage.setItem(this.key, JSON.stringify(data));
    } catch {
      return false;
    }
    // Now there is a game worth keeping, ask the browser to keep it (`keepSavesSafe.ts`).
    void saveWritten();
    return true;
  }

  /** What `save` would refuse to write over the stored game, and why (`raidHoldRefusal`). */
  public raidHold(state: SaveGameState): RaidHold | undefined {
    try {
      return raidHoldRefusal(this.storedData(), serializeGame(state));
    } catch {
      return undefined;
    }
  }

  /**
   * Whether the raid `raidId` is still the save's raid in flight - false once
   * another tab has settled it as abandoned, or banked it. Asked by a raid's
   * own ending before it writes anything, so a raid that comes home to a save
   * that has moved on says so rather than banking into it.
   */
  public ownsRaid(raidId: string | undefined): boolean {
    if (raidId === undefined) {
      return true;
    }
    const game = this.load();
    return game !== null && game.raidInFlight?.id === raidId;
  }

  /**
   * Whether the raid `raidId` was taken up by another page after this one
   * went quiet (`run/raidResume.ts`), rather than settled there: the save's
   * raid in flight is the same raid under a newer id.
   */
  public raidTakenUpElsewhere(raidId: string | undefined): boolean {
    const now = this.raidInFlightId();
    return raidId !== undefined && now !== null && now !== raidId && raidRoot(now) === raidRoot(raidId);
  }

  /** The id of the raid the stored save has in flight, read without restoring the game. */
  public raidInFlightId(): string | null {
    const stored = this.storedData();
    if (!isRecord(stored) || !isRecord(stored.raidInFlight)) {
      return null;
    }
    return typeof stored.raidInFlight.id === 'string' ? stored.raidInFlight.id : null;
  }

  /**
   * Writes down how far the raid in flight has got (`run/raidResume.ts`),
   * beside the save and never inside it: the base writes its own whole copy of
   * the game, and a copy made before the raid would put an old raid back.
   *
   * Written only while `raidId` is still the save's raid in flight, so a page
   * whose raid was settled or taken over elsewhere writes nothing. The plan -
   * the raid's map, the same from its first step to its last - is written once
   * a raid. And a record that cannot be brought up to date is taken away rather
   * than left standing, because an old record taken up after a reload would be
   * a way back to before whatever happened since.
   */
  public writeRaidResume(raidId: string, record: string, plan: () => string): boolean {
    if (!this.storage) {
      return false;
    }
    const key = `${this.key}${RAID_RESUME_SUFFIX}`;
    try {
      if (this.raidInFlightId() !== raidId) {
        return false;
      }
      const planKey = `${key}${RAID_RESUME_PLAN_SUFFIX}`;
      if (!this.storage.getItem(planKey)?.startsWith(raidResumePlanPrefix(raidId))) {
        this.storage.setItem(planKey, plan());
      }
      this.storage.setItem(key, record);
      return true;
    } catch {
      try {
        this.storage.removeItem(key);
      } catch {
        // Nothing more can be done: the raid will be settled as abandoned.
      }
      return false;
    }
  }

  /** The raid record and its plan, as written, or null for none. */
  public readRaidResume(): { readonly record: string; readonly plan: string } | null {
    try {
      const key = `${this.key}${RAID_RESUME_SUFFIX}`;
      const record = this.storage?.getItem(key);
      const plan = this.storage?.getItem(`${key}${RAID_RESUME_PLAN_SUFFIX}`);
      return record && plan ? { record, plan } : null;
    } catch {
      return null;
    }
  }

  /** Takes the raid record away: the raid it was for is over, or cannot be taken up. */
  public clearRaidResume(): void {
    const key = `${this.key}${RAID_RESUME_SUFFIX}`;
    try {
      this.storage?.removeItem(key);
      this.storage?.removeItem(`${key}${RAID_RESUME_PLAN_SUFFIX}`);
    } catch {
      // Nothing to take away.
    }
  }

  /** Keeps the last raid's result beside the save (`run/resultKept.ts`). One storage refuses is only not come back to. */
  public writeRaidResult(text: string): void {
    try {
      this.storage?.setItem(`${this.key}${RAID_RESULT_SUFFIX}`, text);
    } catch {
      this.clearRaidResult();
    }
  }

  /** The kept result, as written, or null for none. */
  public readRaidResult(): string | null {
    try {
      return this.storage?.getItem(`${this.key}${RAID_RESULT_SUFFIX}`) ?? null;
    } catch {
      return null;
    }
  }

  /** Takes the kept result away. */
  public clearRaidResult(): void {
    try {
      this.storage?.removeItem(`${this.key}${RAID_RESULT_SUFFIX}`);
    } catch {
      // Nothing to take away.
    }
  }

  /**
   * Gives the raid in flight a new id, for the page taking it up after a
   * reload: every ending, the heartbeat and every resume write are held to the
   * id, so a page that was only frozen and wakes later finds its raid settled
   * elsewhere rather than playing it a second time beside this one.
   */
  public handOverRaidInFlight(fromId: string, toId: string): boolean {
    const game = this.load();
    const raid = game?.raidInFlight;
    if (!game || !raid || raid.id !== fromId) {
      return false;
    }
    return this.save({ ...game, raidInFlight: { ...raid, id: toId } });
  }

  /** The id of the bout the stored save has under way, read without restoring the game. */
  public boutUnderWayId(): string | null {
    const stored = this.storedData();
    if (!isRecord(stored) || !isRecord(stored.raidProgress) || !isRecord(stored.raidProgress.boutUnderWay)) {
      return null;
    }
    return typeof stored.raidProgress.boutUnderWay.id === 'string' ? stored.raidProgress.boutUnderWay.id : null;
  }

  private storedData(): unknown {
    try {
      const raw = this.storage?.getItem(this.key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  public load(): RestoredGame | null {
    if (!this.storage) {
      return null;
    }

    try {
      const rawSave = this.storage.getItem(this.key);
      if (!rawSave) {
        return null;
      }

      return deserializeGame(JSON.parse(rawSave));
    } catch {
      return null;
    }
  }

  /**
   * The save exactly as storage holds it, for telling whether anything has
   * written it since a screen read it. Two tabs share one save, so a screen
   * that keeps its own copy of the game - the Pokemon Center does - can be
   * looking at a game another tab has since banked a raid into or wiped; it
   * compares this before it writes, and reloads instead of writing over it.
   * Null where there is no save or no storage, which is equal to itself.
   */
  public stamp(): string | null {
    try {
      return this.storage?.getItem(this.key) ?? null;
    } catch {
      return null;
    }
  }

  public clear(): void {
    try {
      this.storage?.removeItem(this.key);
    } catch {
      // Browser storage can be unavailable or full. A failed clear must not break play.
    }
  }

  /**
   * Adds successful extraction rewards to the persisted vault. The active save
   * must exist because its world state is retained while only the stash changes.
   *
   * The settlement is what the raid itself cost - the condition every deployed
   * Pokemon came home in, and the supplies that did not come home. It is applied
   * before the rewards so a raid is never free, and it is optional only so that
   * callers with nothing to settle (tests, and any future reward-only banking)
   * stay honest rather than passing an invented one.
   */
  public bankRun(result: RunResult, settlement?: RaidSettlement, elapsedMs?: number, raidId?: string, tale?: RaidTale): boolean {
    const loaded = this.load();
    if (!loaded || !endsRaidInFlight(loaded, raidId)) {
      return false;
    }
    const start = raidLogStart(loaded.raidInFlight, loaded.stash);
    const game = withGiftsAndHoardsBanked(loaded, result);

    applySettlement(game.stash, settlement);
    game.stash.bankRun(result);
    const raidProgress = withRaidEnded(game.raidProgress, start, game.stash, 'out', elapsedMs, tale);
    // The raid this debt paid for has now resolved, so it is settled. Charging
    // on resolution rather than on deployment is what stops a player healing,
    // deploying into the shortened raid and reloading the page to shed the bill.
    return this.save({ ...game, raidProgress, ...resolvedBy(game, elapsedMs) });
  }

  /**
   * Banks a raid that completed a contract, and applies that contract's
   * permanent reward exactly once. The persisted `completedContracts` list makes
   * repeated extraction handling idempotent, and it is the same path for every
   * contract: the first one is not a special case, it is just the one whose
   * reward happens to be insertions.
   *
   * An authored contract is named by id and looked up here. A standing contract
   * is handed over whole, because it was generated for the raid that carried it
   * and that raid may have changed the progress it was generated from; what
   * makes it pay once is the round in its id, which has to be the save's own.
   */
  public bankContract(
    carried: string | RaidContract,
    result: RunResult,
    settlement?: RaidSettlement,
    elapsedMs?: number,
    raidId?: string,
    /** How the raid ended, as only the raid could say, for the raid log (`run/raidLog.ts`). */
    tale?: RaidTale,
  ): { readonly saved: boolean; readonly granted: boolean } {
    const loaded = this.load();
    if (!loaded || !endsRaidInFlight(loaded, raidId)) {
      return { saved: false, granted: false };
    }
    const start = raidLogStart(loaded.raidInFlight, loaded.stash);
    const game = withGiftsAndHoardsBanked(loaded, result);
    // Written last of all, so a contract's reward is logged as come home with the raid.
    const logged = (progress: RaidProgress): RaidProgress => withRaidEnded(progress, start, game.stash, 'out', elapsedMs, tale);

    applySettlement(game.stash, settlement);
    game.stash.bankRun(result);
    const contractId = typeof carried === 'string' ? carried : carried.id;
    if (typeof carried !== 'string' && isStandingContractId(contractId)) {
      if (
        !isStandingBoardOpen(game.raidProgress.completedContracts) ||
        standingRoundOf(contractId) !== game.raidProgress.standingContractsBanked
      ) {
        return { saved: this.save({ ...game, raidProgress: logged(game.raidProgress), ...resolvedBy(game, elapsedMs) }), granted: false };
      }
      for (const { itemId, quantity } of carried.reward.items) {
        game.stash.addItem(itemId, quantity);
      }
      for (const pokemon of rewardPokemon(carried.reward)) {
        game.stash.addPokemon(pokemon);
      }
      const raidProgress: RaidProgress = {
        ...game.raidProgress,
        standingContractsBanked: game.raidProgress.standingContractsBanked + 1,
      };
      return { saved: this.save({ ...game, raidProgress: logged(raidProgress), ...resolvedBy(game, elapsedMs) }), granted: true };
    }

    const contract = getContract(contractId);
    if (!contract || game.raidProgress.completedContracts.includes(contractId)) {
      return { saved: this.save({ ...game, raidProgress: logged(game.raidProgress), ...resolvedBy(game, elapsedMs) }), granted: false };
    }

    const completedContracts = [...game.raidProgress.completedContracts, contractId];
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      firstContractExtracted:
        game.raidProgress.firstContractExtracted || contractId === FIRST_CONTRACT_ID,
      unlockedInsertions: [
        ...new Set([
          ...game.raidProgress.unlockedInsertions,
          ...(contract.reward.unlockedInsertionIds ?? []),
        ]),
      ],
      completedContracts,
    };
    for (const { itemId, quantity } of contract.reward.items) {
      game.stash.addItem(itemId, quantity);
    }
    return {
      saved: this.save({ ...game, raidProgress: logged(raidProgress), ...resolvedBy(game, elapsedMs) }),
      granted: true,
    };
  }

  /**
   * Whether the opening fight still owes this save its lesson, recording that
   * it has now been given. Asked at the moment the fight is handed to the
   * battle screen, so a raid lost inside that very fight does not buy the
   * lecture a second time. With no save to remember it in, the lesson is given.
   */
  public claimBattleLesson(): boolean {
    const game = this.load();
    if (!game) {
      return true;
    }
    if (game.raidProgress.battleLessonGiven === true) {
      return false;
    }
    this.save({ ...game, raidProgress: { ...game.raidProgress, battleLessonGiven: true } });
    return true;
  }

  /**
   * Whether THE RAID ARENA's trailer is this save's first sight of it,
   * recording that it now has been seen (`../cutscene/arenaIntro`). Asked as it
   * starts, so skipping it or closing the tab does not buy it unasked again.
   * With no save to remember it in, it is always the first.
   */
  /**
   * How a bout for show went, written by the hall as the player comes back to it
   * and nothing else: the fight itself writes nothing (`base/arenaBouts.ts`), and
   * this is the one field a bout can move.
   */
  public recordBout(
    rival: OrdinaryRivalId,
    won: boolean,
    boutId?: string,
  ): { readonly game: RestoredGame; readonly record: BoutRecord; readonly ladderDone: boolean } | null {
    const game = this.load();
    if (!game || !comesBackTo(game, boutId)) {
      return null;
    }
    const { record, ladderDone } = afterBout(game.raidProgress.bouts, rival, won);
    const next: RestoredGame = { ...game, raidProgress: withoutBout({ ...game.raidProgress, bouts: record }) };
    return this.save(next) ? { game: next, record, ladderDone } : null;
  }

  /**
   * Writes a bout as under way (`arena/boutUnderWay.ts`), as it starts: one
   * that never comes back - a reload, a closed tab - is a loss when the base
   * next opens. Answers whether it was written.
   */
  public startBout(bout: BoutUnderWay): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, boutUnderWay: bout } });
  }

  /**
   * Settles a bout that started and never came back as the loss it would have
   * been walked away from, and reports it, or null when there was none to
   * settle. A bout still being fought in another tab is left to that tab.
   */
  public settleBoutUnderWay(
    liveElsewhere: (boutId: string) => boolean = () => false,
    now: Date = new Date(),
  ): BoutUnderWay | null {
    const game = this.load();
    const bout = game?.raidProgress.boutUnderWay;
    if (!game || !bout || liveElsewhere(bout.id)) {
      return null;
    }
    const progress = withoutBout(game.raidProgress);
    const corner = progress.gameCorner ?? NO_GAME_CORNER;
    let raidProgress: RaidProgress;
    if (bout.kind === 'hall') {
      raidProgress = { ...progress, bouts: afterBout(progress.bouts, bout.rival, false).record };
    } else if (bout.run) {
      const settled = settleRunBout(progress.dojo, corner, bout.run, bout.opponent, false, now);
      raidProgress = { ...progress, dojo: settled.dojo, gameCorner: settled.gameCorner };
    } else {
      const settled = settleDojoBout(progress.dojo, corner, bout.opponent, false, now);
      raidProgress = { ...progress, dojo: settled.record, gameCorner: settled.gameCorner };
    }
    return this.save({ ...game, raidProgress }) ? bout : null;
  }

  /**
   * How a bout in THE BATTLE ARENA went, written by the dojo as the player comes
   * back to its counter: the fight itself writes nothing (`arena/boutRules.ts`),
   * and this is the one field a bout there can move.
   */
  public recordDojoBout(opponent: string, won: boolean, now: Date = new Date(), boutId?: string): DojoSettlement | null {
    const game = this.load();
    if (!game || !comesBackTo(game, boutId)) {
      return null;
    }
    // The tally, the class ladder, the tickets and any of the dojo's prize
    // Pokémon, in one write (`arena/classes.ts`).
    const settled = settleDojoBout(game.raidProgress.dojo, game.raidProgress.gameCorner ?? NO_GAME_CORNER, opponent, won, now);
    for (const speciesId of settled.prizes) {
      const species = getSpeciesById(speciesId);
      if (species) {
        game.stash.addPokemon(new Pokemon(species, DOJO_PRIZE_LEVEL));
      }
    }
    const next = { ...game, raidProgress: withoutBout({ ...game.raidProgress, dojo: settled.record, gameCorner: settled.gameCorner }) };
    return this.save(next) ? settled : null;
  }

  /**
   * A bout of THE BATTLE ARENA's cup or rental run (`arena/arenaRuns.ts`), written
   * as the player comes back to the counter: the tally, the run and its tickets,
   * in one write. Nothing else in the save moves.
   */
  public recordArenaRun(run: DojoRun, opponent: string, won: boolean, now: Date = new Date(), boutId?: string): RunSettlement | null {
    const game = this.load();
    if (!game || !comesBackTo(game, boutId)) {
      return null;
    }
    const settled = settleRunBout(game.raidProgress.dojo, game.raidProgress.gameCorner ?? NO_GAME_CORNER, run, opponent, won, now);
    const next = { ...game, raidProgress: withoutBout({ ...game.raidProgress, dojo: settled.dojo, gameCorner: settled.gameCorner }) };
    return this.save(next) ? settled : null;
  }

  /**
   * A gym leader met in a raid, written as the fight starts - as a beaten boss is
   * written at the win - so a raid lost to them, or abandoned in the middle of
   * the fight, has still met them. Nothing but `raidProgress.gymsMet` is
   * touched. Answers whether this was the first meeting.
   */
  public recordGymMet(bossId: string): boolean {
    const game = this.load();
    const met = game?.raidProgress.gymsMet ?? [];
    if (!game || gymOf(bossId) === undefined || met.includes(bossId)) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, gymsMet: [...met, bossId] } });
  }

  /**
   * A hunter who has caught the player, written as the fight starts for the
   * reason a gym leader met is: a raid lost to them has still met them. Nothing
   * but `raidProgress.huntersMet` is touched. Answers whether this was the
   * first meeting.
   */
  public recordHunterMet(rivalId: string): boolean {
    const game = this.load();
    const met = game?.raidProgress.huntersMet ?? [];
    if (!game || !EVERY_HUNTER.some((rival) => rival.id === rivalId) || met.includes(rivalId)) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, huntersMet: [...met, rivalId] } });
  }

  /**
   * A coin over the rail of THE RAID ARENA, in one write: money out of the vault
   * and one more on the count. Hands back the game, or null if it could not be paid for.
   */
  public tossCoin(): RestoredGame | null {
    const game = this.load();
    if (!game || game.stash.itemCount(TRADER_CURRENCY_ITEM_ID) < COIN_PRICE) {
      return null;
    }
    game.stash.removeItem(TRADER_CURRENCY_ITEM_ID, COIN_PRICE);
    const pit = game.raidProgress.pit;
    const next: RestoredGame = { ...game, raidProgress: { ...game.raidProgress, pit: { fed: (pit?.fed ?? 0) + 1, taken: pit?.taken ?? 0 } } };
    return this.save(next) ? next : null;
  }

  /** What the pit gave back, picked up off the floor: a piece of furniture in the vault or a hat in the wardrobe. */
  public takePitGift(): { readonly game: RestoredGame; readonly gift: PitGift } | null {
    const game = this.load();
    const gift = giftWaiting(game?.raidProgress.pit);
    if (!game || !gift) {
      return null;
    }
    if (gift.kind === 'item') {
      game.stash.addItem(gift.id, 1);
    }
    const wardrobe = game.raidProgress.wardrobe ?? [];
    const next: RestoredGame = {
      ...game,
      raidProgress: {
        ...game.raidProgress,
        pit: { fed: game.raidProgress.pit?.fed ?? 0, taken: (game.raidProgress.pit?.taken ?? 0) + 1 },
        ...(gift.kind === 'wearable' ? { wardrobe: [...new Set([...wardrobe, gift.id])] } : {}),
      },
    };
    return this.save(next) ? { game: next, gift } : null;
  }

  /**
   * A landing out of the pit: one more on the streak if it was stuck, and the
   * streak over if not. Hands back how many are running.
   */
  public recordLanding(clean: boolean): number {
    const game = this.load();
    if (!game) {
      return clean ? 1 : 0;
    }
    const held = game.raidProgress.landings;
    const streak = clean ? (held?.streak ?? 0) + 1 : 0;
    if (!clean && !held?.streak) {
      return 0;
    }
    this.save({
      ...game,
      raidProgress: { ...game.raidProgress, landings: { streak, best: Math.max(streak, held?.best ?? 0) } },
    });
    return streak;
  }

  /** One more of the camera's big moments seen, counted no further than `upTo`: past that every one is the short one, and nothing is written. */
  public sawMoment(moment: CameraMoment, upTo: number): void {
    const game = this.load();
    const seen = game?.raidProgress.momentsSeen?.[moment] ?? 0;
    if (game && seen < upTo) {
      this.save({ ...game, raidProgress: { ...game.raidProgress, momentsSeen: { ...game.raidProgress.momentsSeen, [moment]: seen + 1 } } });
    }
  }

  /**
   * A race crossed (`world/races.ts`): counted, and its time and mark kept if
   * they are the best. Written at the line rather than at extraction, because
   * a time is not loot - nothing of it rides in the pack. Returns the record
   * as it stood before, so the line can say whether this was a new best.
   */
  public recordRace(
    courseId: string,
    timeMs: number,
    won: boolean,
    medal: RaceMedal | null,
    trail?: RaceTrail,
    perfect = false,
  ): RaceRecord | undefined {
    const game = this.load();
    if (!game) {
      return undefined;
    }
    const was = game.raidProgress.races?.[courseId];
    const best = was?.bestMs === undefined ? timeMs : Math.min(was.bestMs, timeMs);
    const record: RaceRecord = {
      ...was,
      runs: (was?.runs ?? 0) + 1,
      wins: (was?.wins ?? 0) + (won ? 1 : 0),
      bestMs: Math.round(best),
      ...(betterMedal(was?.medal, medal) ? { medal: betterMedal(was?.medal, medal) } : {}),
      // The best run is the one raced again: a slower one leaves it where it was.
      ...(trail && readTrail(trail) && (was?.bestMs === undefined || timeMs < was.bestMs) ? { ghost: [...trail] } : {}),
      ...(perfect || was?.perfect ? { perfect: true as const } : {}),
    };
    this.save({
      ...game,
      raidProgress: { ...game.raidProgress, races: { ...game.raidProgress.races, [courseId]: record } },
    });
    return was;
  }

  /**
   * What a race paid that is written down only once a raid has carried it home:
   * the day's purse, and the trophy. A raid lost with them in the pack has not
   * won them, and the racer offers them again.
   */
  public bankRaceWinnings(
    courseId: string,
    bank: { readonly purseDay?: string; readonly trophy?: boolean; readonly perfectTrophy?: boolean },
  ): void {
    if (!bank.purseDay && !bank.trophy && !bank.perfectTrophy) {
      return;
    }
    const game = this.load();
    if (!game) {
      return;
    }
    const was = game.raidProgress.races?.[courseId] ?? { runs: 0, wins: 0 };
    const record: RaceRecord = {
      ...was,
      ...(bank.purseDay ? { purseDay: bank.purseDay } : {}),
      ...(bank.trophy || was.trophy ? { trophy: true as const } : {}),
      ...(bank.perfectTrophy || was.perfectTrophy ? { perfectTrophy: true as const } : {}),
    };
    this.save({
      ...game,
      raidProgress: { ...game.raidProgress, races: { ...game.raidProgress.races, [courseId]: record } },
    });
  }

  /** Writes down that BLUE has taken his partner off the rail and gone in first (`RaidProgress.rivalWentIn`). */
  public rivalHasGoneIn(): boolean {
    const game = this.load();
    if (!game || game.raidProgress.rivalWentIn === true) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, rivalWentIn: true } });
  }

  /** Oak has given them this job off his board: the next raid is out for it (`RaidProgress.jobGiven`). */
  public giveJob(id: string): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, jobGiven: { id, raids: raidsDeployed(game.raidProgress) } } });
  }

  /** What came back for the last thing handed over has been said and read (`RaidProgress.giftUntold`). */
  public giftHasBeenTold(): boolean {
    const game = this.load();
    if (!game || game.raidProgress.giftUntold === undefined) {
      return false;
    }
    const raidProgress = { ...game.raidProgress };
    delete (raidProgress as { giftUntold?: GiftUntold }).giftUntold;
    return this.save({ ...game, raidProgress });
  }

  /** BROCK's workshop has been shown, or looked into without him (`RaidProgress.workshopShown`). */
  public workshopHasBeenShown(): boolean {
    const game = this.load();
    if (!game || game.raidProgress.workshopShown === true) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, workshopShown: true } });
  }

  /** BROCK opens the crate they carried home: the parts of his first machine are theirs (`RaidProgress.brocksCrateOpened`). Whether there were any in it. */
  public openBrocksCrate(): boolean {
    const game = this.load();
    const parts = game ? partsInHisCrate(game.raidProgress.workshopUpgrades, game.raidProgress.brocksCrateOpened === true) : [];
    if (!game || parts.length === 0) {
      return false;
    }
    parts.forEach(({ itemId, quantity }) => game.stash.addItem(itemId, quantity));
    return this.save({ ...game, raidProgress: { ...game.raidProgress, brocksCrateOpened: true } });
  }

  /** Walked out of BROCK's workshop with him waiting to show it (`RaidProgress.workshopShown`). */
  public workshopWalkedOutOn(): boolean {
    const game = this.load();
    if (!game || game.raidProgress.workshopShown !== undefined) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, workshopShown: false } });
  }

  public watchArenaIntro(): boolean {
    const game = this.load();
    if (!game) {
      return true;
    }
    if (game.raidProgress.arenaIntroSeen === true) {
      return false;
    }
    this.save({ ...game, raidProgress: { ...game.raidProgress, arenaIntroSeen: true } });
    return true;
  }

  /** Whether these first words have been said to this save, recording nothing: for words that count as said only once they have stood long enough to read. */
  public hasHeardFirstWords(id: FirstWordsId): boolean {
    return this.load()?.raidProgress.firstWordsHeard?.includes(id) === true;
  }

  /** Whether this save has been shown this film to its end, or skipped it. One not written yet has nowhere to remember it. */
  public hasSeenFilm(id: string): boolean {
    return this.load()?.raidProgress.filmsSeen?.includes(id) === true;
  }

  /**
   * This film has been shown to this save. Recorded as it is over, watched or
   * skipped, and not as it starts: a tab closed two seconds into it had it
   * counted as seen, and it never came again (the veteran of 22 Dec 2026,
   * finding 2).
   */
  public filmHasBeenSeen(id: string): boolean {
    const game = this.load();
    const seen = game?.raidProgress.filmsSeen ?? [];
    if (!game || seen.includes(id)) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, filmsSeen: [...seen, id] } });
  }

  /**
   * Whether these first words still have to be said to this save, recording
   * that they now have been (`../hub/firstWords`). Asked as the screen opens, so
   * leaving it unread does not buy a second hearing. With no save to remember
   * it in, the words are said.
   */
  public hearFirstWords(id: FirstWordsId): boolean {
    const game = this.load();
    if (!game) {
      return true;
    }
    const heard = game.raidProgress.firstWordsHeard ?? [];
    if (heard.includes(id)) {
      return false;
    }
    this.save({ ...game, raidProgress: { ...game.raidProgress, firstWordsHeard: [...heard, id] } });
    return true;
  }

  /**
   * Writes down that the Gym Guide has talked about the raid logged at `at`
   * (`base/gymGuide.ts`), so he stops watching the player go by until the next
   * one. Loads first, as every write from the harbour does.
   */
  public welcomeHome(at: string): boolean {
    const game = this.load();
    if (!game || game.raidProgress.welcomedHomeFrom === at) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, welcomedHomeFrom: at } });
  }

  /**
   * Writes down that Oak has now told this many lines of his tale of THE RAID
   * ARENA (`base/arenaTale.ts`), as each is shown. Never fewer than before.
   * Loads first, as every write from the harbour does.
   */
  public tellArenaTale(told: number): boolean {
    const game = this.load();
    if (!game || told <= (game.raidProgress.arenaTaleTold ?? 0)) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, arenaTaleTold: taleToldFrom(told) } });
  }

  /**
   * Writes down that the player said LATER to YOUR NAME? with this many
   * missions home (`names/nameDue.ts`). Loads first, as every write from the
   * harbour does.
   */
  public nameAskedLater(missions: number): boolean {
    const game = this.load();
    return game !== null && this.save({ ...game, raidProgress: { ...game.raidProgress, nameLaterAt: missions } });
  }

  /**
   * Nurse Joy heals everyone at her counter (`../hub/centerCounter`): the whole
   * team restored and the time booked to the next raid, in one write. Read from
   * storage rather than handed a copy, so a tab behind the one that banked or
   * lost a raid heals the game as it stands.
   */
  public healAtCenter(now: Date = new Date()): RecoveryOutcome | undefined {
    const game = this.load();
    if (!game) {
      return undefined;
    }
    // Only the Pokemon at base: the raid in flight in another tab has the rest,
    // and its ending writes their own condition back.
    const away = awayOnRaid(game);
    const outcome = applyRecovery(
      game.stash,
      game.pendingRecoveryMs,
      pokemonNeedingRecovery(game.stash)
        .map((stored) => stored.id)
        .filter((id) => !away.has(id)),
      recoveryTermsFor(game.raidProgress.workshopUpgrades, game.wardTreatmentsUsed, game.freeHealDay, now, isOpeningRaid(game.raidProgress)),
    );
    if (outcome.recoveredIds.length === 0) {
      return outcome;
    }
    return this.save({
      ...game,
      pendingRecoveryMs: outcome.pendingRecoveryMs,
      wardTreatmentsUsed: game.wardTreatmentsUsed + outcome.wardTreatmentsUsed,
      // Before the first two raids every heal is free, so none of them is the day's one.
      ...(outcome.usedFreeHeal && !isOpeningRaid(game.raidProgress) ? { freeHealDay: healDayOf(now) } : {}),
    })
      ? outcome
      : undefined;
  }

  /**
   * The banks of the harbour's cloud the player has watched go
   * (`base/harbourCloud.ts`), written once it is off the ground, so a reload in
   * the middle of it shows it again: seen twice is better than never. Never more
   * than the save has earned, and never fewer than it had already watched.
   */
  public recordCloudLifted(count: number): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const was = cloudBanksLifted(game.raidProgress);
    const lifted = Math.min(cloudBanksEarned(game.raidProgress), Math.max(was, count));
    if (lifted === was) {
      return true;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, cloudLifted: lifted } });
  }

  /**
   * The harbour's missions due now, given (`base/bankMissions.ts`): the want of
   * every bank up to the next one still under cloud, in hand from now on and
   * laid on every raid until it is found. Written as the harbour or the hall
   * opens, before anything is shown. True when one was given.
   */
  public giveMissions(): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const errands = withMissionsGiven(game.raidProgress);
    if (errands === game.raidProgress.errands) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, errands } });
  }

  /**
   * Professor Oak at THE RAID ARENA's rail, while Joy's Center is still under
   * the harbour's cloud (`base/harbourCloud.ts`): a team come home with nobody
   * at base left standing is brought round, every one of them, as FireRed
   * brings round a player who whites out before there is a Center to go back
   * to. Nothing is charged, for there is no Joy to charge it; and nothing is
   * done while anybody at base can still fight, or once the Center is out of
   * the cloud. True when he did.
   */
  public reviveWhileTheCenterIsShut(): boolean {
    const game = this.load();
    if (!game || hasLifted('center', cloudBanksLifted(game.raidProgress))) {
      return false;
    }
    const away = awayOnRaid(game);
    const home = game.stash.listPokemon().filter((stored) => !away.has(stored.id));
    if (home.length === 0 || home.some((stored) => !stored.pokemon.isFainted)) {
      return false;
    }
    home.forEach((stored) => game.stash.recoverPokemon(stored.id));
    return this.save(game);
  }

  /**
   * Nurse Joy at the cloud's edge, as Oak brings the player home from their
   * first raid (`base/oakEscort.ts`): everybody at base mended, fainted or
   * not, for nothing - her welcome, before her Center is even out of the
   * cloud. True when the save was written.
   */
  public healAtTheShore(): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const away = awayOnRaid(game);
    game.stash
      .listPokemon()
      .filter((stored) => !away.has(stored.id))
      .forEach((stored) => game.stash.recoverPokemon(stored.id));
    return this.save(game);
  }

  /**
   * Remembers rumours as heard (`../world/rumours.ts`), so the cork board and
   * the telescope can show them. Nothing is written when nothing is new.
   */
  public recordRumoursHeard(ids: readonly string[]): void {
    const game = this.load();
    if (!game) {
      return;
    }
    const heard = game.raidProgress.rumoursHeard ?? [];
    const fresh = ids.filter((id) => isRumourId(id) && !heard.includes(id));
    if (fresh.length > 0) {
      this.save({ ...game, raidProgress: { ...game.raidProgress, rumoursHeard: [...heard, ...fresh] } });
    }
  }

  /**
   * Puts a fossil from the vault on Professor Oak's machine (`../hub/fossils`),
   * in one write: out of the vault, on the machine at today's raid count. False
   * when the machine is busy, the vault holds none, or it could not be saved,
   * and then nothing has happened.
   */
  public leaveFossil(itemId: FossilItemId): boolean {
    const game = this.load();
    if (!game || game.raidProgress.fossil || game.stash.itemCount(itemId) < 1) {
      return false;
    }
    game.stash.removeItem(itemId, 1);
    return this.save({
      ...game,
      raidProgress: {
        ...game.raidProgress,
        fossil: { itemId, raidsAt: raidsCompleted(game.raidProgress, game.raidInFlight) },
      },
    });
  }

  /**
   * One trade with the TRADER (`../hub/trades.ts`), in one write: a trade of
   * his - the Pokémon out of the vault, his into it at its level, with its
   * gear back in the vault and the trade written down - or a trade and back,
   * the Pokémon evolved where it stands. Undefined, and nothing done, when he
   * would not take it (`tradeRefusal`) or the game could not be saved.
   */
  public makeTrade(pokemonId: string): { readonly lines: readonly string[]; readonly traded: TradeMade } | undefined {
    const game = this.load();
    if (!game) {
      return undefined;
    }
    const made = game.raidProgress.tradesMade ?? [];
    if (tradeRefusal(game.stash, pokemonId, awayOnRaid(game), made) !== undefined) {
      return undefined;
    }
    const pokemon = game.stash.listPokemon().find((stored) => stored.id === pokemonId)!.pokemon;
    const deal = tradeDealFor(pokemon.base.id, made)!;
    const given = pokemon.name.toUpperCase();
    const gave = { speciesId: pokemon.base.id, isShiny: pokemon.shiny };
    const isPartner = game.stash.partnerId() === pokemonId;
    if (deal.kind === 'and-back') {
      pokemon.evolveInto(deal.into);
      return this.save(game)
        ? { lines: tradeMadeLines(given, deal, deal.into.name.toUpperCase()), traded: { gave, got: { speciesId: deal.into.id, isShiny: pokemon.shiny }, comesBack: true, isPartner } }
        : undefined;
    }
    if (pokemon.heldItemId) {
      game.stash.takeHeldItem(pokemonId);
    }
    game.stash.removePokemon(pokemonId);
    const received = tradedPokemon(deal.trade, pokemon.level);
    game.stash.addPokemon(received);
    const raidProgress: RaidProgress = { ...game.raidProgress, tradesMade: [...made, deal.trade.id] };
    return this.save({ ...game, raidProgress })
      ? { lines: tradeMadeLines(given, deal, received.name.toUpperCase()), traded: { gave, got: { speciesId: received.base.id, isShiny: received.shiny }, comesBack: false, isPartner } }
      : undefined;
  }

  /**
   * Takes the woken Pokemon off Oak's machine into the vault, in one write.
   * Undefined when nothing on it has woken yet or it could not be saved.
   */
  public takeRevivedFossil(): Pokemon | undefined {
    const game = this.load();
    const fossil = game?.raidProgress.fossil;
    if (!game || !fossil || !fossilAwake(fossil, game.raidProgress, game.raidInFlight)) {
      return undefined;
    }
    const pokemon = revivedPokemon(fossil.itemId);
    game.stash.addPokemon(pokemon);
    const raidProgress: RaidProgress = { ...game.raidProgress };
    delete (raidProgress as { fossil?: FossilOnMachine }).fossil;
    return this.save({ ...game, raidProgress }) ? pokemon : undefined;
  }

  /**
   * Picks the bottle up off THE BEACH (`../treasure/treasureMap.ts`): its
   * chart into the vault, in one write. False when it is not lying there - it
   * has been picked up already, or its piece is on the wall - or the game
   * could not be saved, and then nothing has happened.
   */
  public takeBottledChart(): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const hunt = game.raidProgress.treasureHunt ?? NO_TREASURE_HUNT;
    const shore = CHART_PIECES.find((piece) => piece.from.kind === 'beach');
    if (!shore || !bottleOnTheBeach(hunt, (itemId) => game.stash.itemCount(itemId))) {
      return false;
    }
    game.stash.addItem(shore.itemId, 1);
    return this.save(game);
  }

  /** MARLOW opens the bookcase into THE CHART ROOM, for good. Nothing is written when it is open already. */
  public openChartRoom(): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const hunt = game.raidProgress.treasureHunt ?? NO_TREASURE_HUNT;
    if (hunt.roomOpen) {
      return true;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, treasureHunt: { ...hunt, roomOpen: true } } });
  }

  /**
   * Pins a piece of the chart from the vault on THE CHART ROOM's wall, in one
   * write: out of the vault, onto the wall, and kept as found
   * (`secretsFound`) so its nook never gives it again. Undefined when the
   * room is shut, the piece is up already or the vault holds none, or it could
   * not be saved; otherwise the hunt as it now stands.
   */
  public pinChartPiece(pieceId: string): TreasureHunt | undefined {
    const game = this.load();
    const piece = pieceById(pieceId);
    if (!game || !piece) {
      return undefined;
    }
    const hunt = game.raidProgress.treasureHunt ?? NO_TREASURE_HUNT;
    if (!hunt.roomOpen || hunt.pinned.includes(piece.id) || game.stash.itemCount(piece.itemId) < 1) {
      return undefined;
    }
    game.stash.removeItem(piece.itemId, 1);
    const after: TreasureHunt = { ...hunt, pinned: [...hunt.pinned, piece.id] };
    const found = game.raidProgress.secretsFound ?? [];
    const secretsFound = piece.from.kind === 'secret' && !found.includes(piece.itemId) ? [...found, piece.itemId] : found;
    return this.save({
      ...game,
      raidProgress: {
        ...game.raidProgress,
        treasureHunt: after,
        ...(secretsFound.length > 0 ? { secretsFound } : {}),
      },
    })
      ? after
      : undefined;
  }

  /**
   * Opens the SEA CHEST in THE CHART ROOM, in one write: the chest out of the
   * vault and onto MARLOW's floor for good, and what was in it
   * (`CHEST_CONTENTS`, and the `CHEST_POKEMON` packed among them) into the vault. False when the chart is not whole, the
   * vault holds no chest, it is open already, or it could not be saved.
   */
  public openSeaChest(): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const hunt = game.raidProgress.treasureHunt ?? NO_TREASURE_HUNT;
    if (hunt.chestOpened || !chartWhole(hunt) || game.stash.itemCount(CHEST_ITEM_ID) < 1) {
      return false;
    }
    const species = getSpeciesById(CHEST_POKEMON.speciesId);
    if (!species) {
      return false;
    }
    game.stash.removeItem(CHEST_ITEM_ID, 1);
    for (const { itemId, quantity } of CHEST_CONTENTS) {
      game.stash.addItem(itemId, quantity);
    }
    // The old POKé BALL packed among them: the rare find the X leads to, and a shiny one.
    const rareFind = new Pokemon(species, CHEST_POKEMON.level);
    rareFind.shiny = CHEST_POKEMON.shiny;
    game.stash.addPokemon(rareFind);
    const found = game.raidProgress.secretsFound ?? [];
    return this.save({
      ...game,
      raidProgress: {
        ...game.raidProgress,
        treasureHunt: { ...hunt, chestOpened: true },
        secretsFound: found.includes(CHEST_ITEM_ID) ? found : [...found, CHEST_ITEM_ID],
      },
    });
  }

  /**
   * Leaves one Pokémon with the Day-Care Man, or says why not. It is asked of
   * the save as it stands, because two tabs share one: the other may have left
   * him somebody, or taken this one on a raid, since this one's yard was drawn.
   */
  public leaveAtDayCare(pokemonId: string): { readonly name: string } | { readonly refusal: string } {
    const game = this.load();
    if (!game) {
      return { refusal: 'There is no saved game.' };
    }
    const refusal = dayCareRefusal(game.stash, pokemonId, awayOnRaid(game));
    if (refusal !== undefined) {
      return { refusal };
    }
    game.stash.leaveAtDayCare(pokemonId, raidsCompleted(game.raidProgress, game.raidInFlight));
    const left = game.stash.dayCare();
    return left && this.save(game) ? { name: left.pokemon.name } : { refusal: 'It could not be saved.' };
  }

  /**
   * Takes the Day-Care's Pokémon back into the vault, grown by every raid it was
   * away (`../hub/dayCare`), in one write. Undefined when nobody is in his care
   * or it could not be saved, and then nothing has happened.
   */
  public takeBackFromDayCare(): TakenBackFromDayCare | undefined {
    const game = this.load();
    const levelBefore = game?.stash.dayCare()?.pokemon.level;
    if (!game || levelBefore === undefined) {
      return undefined;
    }
    const taken = takeBack(game.stash, raidsCompleted(game.raidProgress, game.raidInFlight));
    if (!taken || !this.save(game)) {
      return undefined;
    }
    return {
      name: taken.pokemon.name,
      levelBefore,
      level: taken.pokemon.level,
      learned: taken.grown.learnedMoves.map((move) => move.name),
      noRoomFor: taken.grown.movesToChoose.map((move) => move.name),
    };
  }

  /**
   * A game of POKéMON JUMP played at THE GAME CORNER, in one write: the score
   * on the cabinet's record, and whatever the day's best is newly worth in
   * tickets and berries (`../minigames/tickets`). The berries go to the vault,
   * one of the seven at random each, as FireRed's cabinet hands one of its
   * own. Null if there is no game to write to.
   */
  public playJump(
    score: number,
    now: Date = new Date(),
    random: () => number = Math.random,
  ): { readonly game: RestoredGame; readonly payout: GamePayout; readonly berries: readonly string[] } | null {
    return this.playGame('pokemon-jump', score, now, random);
  }

  /**
   * A game played at one of THE GAME CORNER's cabinets or round THE FIELD-MOVE
   * COURSE, in one write: the result - a score, or a time round in
   * milliseconds - on its record, and whatever the day's best is newly worth
   * in tickets and berries (`../minigames/tickets`). The berries go to the
   * vault, one of the seven at random each. Null if there is no game to write to.
   */
  public playGame(
    source: TicketSource,
    result: number,
    now: Date = new Date(),
    random: () => number = Math.random,
  ): { readonly game: RestoredGame; readonly payout: GamePayout; readonly berries: readonly string[] } | null {
    const game = this.load();
    if (!game) {
      return null;
    }
    const payout = payGame(game.raidProgress.gameCorner ?? NO_GAME_CORNER, source, result, now);
    const berries = Array.from(
      { length: payout.berries },
      () => JUMP_PRIZE_BERRIES[Math.min(JUMP_PRIZE_BERRIES.length - 1, Math.floor(random() * JUMP_PRIZE_BERRIES.length))],
    );
    for (const berry of berries) {
      game.stash.addItem(berry, 1);
    }
    const next: RestoredGame = { ...game, raidProgress: { ...game.raidProgress, gameCorner: payout.record } };
    return this.save(next) ? { game: next, payout, berries } : null;
  }

  /**
   * One of THE PROMENADE's outdoor games played (`minigames/derby.ts`,
   * `dig.ts`, `fishingDerby.ts`), in one write: the day's best raised and the
   * tickets it is owed (`payGame`), and what was dug up sent home - every
   * ornament, and berries up to the day's five (`digBerriesAllowed`). Null if
   * there is no game to write to.
   */
  public playOutdoorGame(
    source: DerbySource | 'dig' | 'fishing-derby',
    score: number,
    finds: readonly string[] = [],
    now: Date = new Date(),
  ): { readonly game: RestoredGame; readonly payout: GamePayout; readonly kept: readonly string[] } | null {
    const game = this.load();
    if (!game) {
      return null;
    }
    const payout = payGame(game.raidProgress.gameCorner ?? NO_GAME_CORNER, source, score, now);
    const berries = finds.filter((itemId) => itemId.endsWith('-berry'));
    const allowed = digBerriesAllowed(payout.record, berries.length, now);
    const kept = [...berries.slice(0, allowed), ...finds.filter((itemId) => !itemId.endsWith('-berry'))];
    for (const itemId of kept) {
      game.stash.addItem(itemId, 1);
    }
    const record = allowed > 0 ? withBerriesSent(payout.record, source, allowed, now) : payout.record;
    const next: RestoredGame = { ...game, raidProgress: { ...game.raidProgress, gameCorner: record } };
    return this.save(next) ? { game: next, payout: { ...payout, record }, kept } : null;
  }

  /**
   * A race of THE PROMENADE DERBY run on a level (`minigames/derby.ts`), in
   * one write: the place scored and paid as every outdoor game is
   * (`playOutdoorGame`), and a podium on the newest open level opening the
   * next (`derbyClearedAfter`). Null if there is no game to write to.
   */
  public playDerby(
    level: DerbyLevel,
    place: number | null,
    now: Date = new Date(),
  ): { readonly game: RestoredGame; readonly payout: GamePayout; readonly cleared: number } | null {
    const game = this.load();
    if (!game) {
      return null;
    }
    // Each level pays its own tiers, once a day (`derbySource`).
    const payout = payGame(game.raidProgress.gameCorner ?? NO_GAME_CORNER, derbySource(level.number), derbyScore(place), now);
    const cleared = derbyClearedAfter(level, place, game.raidProgress.derbyCleared ?? 0);
    const next: RestoredGame = {
      ...game,
      raidProgress: { ...game.raidProgress, gameCorner: payout.record, ...(cleared > 0 ? { derbyCleared: cleared } : {}) },
    };
    return this.save(next) ? { game: next, payout, cleared } : null;
  }

  /**
   * What the prize window is asked about a save beyond its ledger: what it
   * holds of an item anywhere, and whether THE RUMOUR MILL has anything new.
   */
  public static prizeSituation(game: RestoredGame): PrizeSituation {
    return { holding: (itemId) => game.stash.holdingCount(itemId), rumourToTell: mill(game) !== undefined };
  }

  /**
   * A prize bought at THE GAME CORNER's prize window with tickets, in one
   * write: the tickets spent and the prize had - a thing in the vault, a
   * Pokémon in a box, or a rumour heard and kept. Null if it could not be had
   * (`prizeRefusal` says why).
   */
  public buyTicketPrize(id: string, now: Date = new Date()): TicketPrizeBought | null {
    const game = this.load();
    const prize = prizeById(id);
    if (!game || !prize) {
      return null;
    }
    const rumour = prize.gives.kind === 'rumour' ? mill(game) : undefined;
    const record = buyPrize(game.raidProgress.gameCorner ?? NO_GAME_CORNER, id, now, SaveManager.prizeSituation(game));
    if (!record) {
      return null;
    }
    let pokemon: Pokemon | undefined;
    if (prize.gives.kind === 'item') {
      game.stash.addItem(prize.gives.itemId, 1);
    } else if (prize.gives.kind === 'pokemon') {
      const species = getSpeciesById(prize.gives.speciesId);
      if (!species) {
        return null;
      }
      pokemon = new Pokemon(species, prize.gives.level);
      if (prize.gives.shiny) {
        pokemon.shiny = true;
      }
      game.stash.addPokemon(pokemon);
    }
    const heard = game.raidProgress.rumoursHeard ?? [];
    const next: RestoredGame = {
      ...game,
      raidProgress: {
        ...game.raidProgress,
        gameCorner: record,
        ...(rumour ? { rumoursHeard: [...heard, rumour.id] } : {}),
      },
    };
    return this.save(next) ? { game: next, ...(rumour ? { rumour } : {}), ...(pokemon ? { pokemon } : {}) } : null;
  }

  /**
   * Adds a kind reeled in off the harbour to the angler's tally
   * (`../base/harbourFishing`). Returns whether it was a new one for him.
   */
  public recordHarbourCatch(dexId: number): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const caught = game.raidProgress.harbourCatches ?? [];
    if (caught.includes(dexId)) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, harbourCatches: [...caught, dexId] } });
  }

  /**
   * Records keys as used, so the HUDs stop naming them (`../input/keyBindings`).
   * Returns what is newly learned; a key already known writes nothing.
   */
  public learnKeys(keys: readonly LearnableKeyId[]): readonly LearnableKeyId[] {
    const game = this.load();
    if (!game) {
      return [];
    }
    const already = game.raidProgress.keysLearned ?? [];
    const fresh = [...new Set(keys)].filter((key) => !already.includes(key));
    if (fresh.length === 0) {
      return [];
    }
    const raidProgress: RaidProgress = { ...game.raidProgress, keysLearned: [...already, ...fresh] };
    return this.save({ ...game, raidProgress }) ? fresh : [];
  }

  /**
   * Puts a place on THE MAP, its local's tale heard to the end
   * (`world/locals.ts`). It changes nothing a raid in flight holds, so it is
   * written the moment it is heard, as a key learned is, and a raid lost
   * afterwards has still heard it. Returns whether it was new.
   */
  public putPlaceOnMap(mapId: string, placeName: string): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const held = game.raidProgress.placesOnMap ?? {};
    if (held[mapId]?.includes(placeName)) {
      return false;
    }
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      placesOnMap: { ...held, [mapId]: [...(held[mapId] ?? []), placeName] },
    };
    return this.save({ ...game, raidProgress });
  }

  /**
   * Registers kinds as seen in the Pokédex (`../hub/pokedex`), as a fight shows
   * them. Loads first and writes only what is new, so a kind met a hundred
   * times costs one write; returns the kinds newly registered. It changes
   * nothing a raid in flight holds, so it is written mid-raid like a key
   * learned, and a raid lost afterwards has still met them.
   */
  public registerSeen(dexIds: readonly number[]): readonly number[] {
    const game = this.load();
    if (!game) {
      return [];
    }
    const owned = pokedexOwned(game.raidProgress.pokedexOwned, game.stash);
    const already = pokedexSeen(game.raidProgress.pokedexSeen, owned);
    const fresh = tidyDexIds(dexIds).filter((dexId) => !already.includes(dexId));
    if (fresh.length === 0) {
      return [];
    }
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      pokedexSeen: tidyDexIds([...(game.raidProgress.pokedexSeen ?? []), ...fresh]),
    };
    return this.save({ ...game, raidProgress }) ? fresh : [];
  }

  /**
   * Puts a look on (`../look/look`): only a look whose every piece this save
   * owns (`../look/wardrobe`), and the classic look - `null` - always. Returns
   * the game as written, or nothing when it could not be.
   */
  public wearLook(look: PlayerLook): RestoredGame | undefined {
    const game = this.load();
    if (!game) {
      return undefined;
    }
    const worn = readLook(look);
    if (!canWear(worn, ownedWearables(game.raidProgress.wardrobe, game.stash))) {
      return undefined;
    }
    const raidProgress: RaidProgress = { ...game.raidProgress };
    delete (raidProgress as { look?: DressedLook }).look;
    const next: RestoredGame = { ...game, raidProgress: worn ? { ...raidProgress, look: worn } : raidProgress };
    return this.save(next) ? next : undefined;
  }

  /**
   * Puts a gym honour on or takes it off (`../look/gymHonours`): only one this
   * save has earned. Returns the game as written, or nothing when it could not be.
   */
  public showHonour(id: string, shown: boolean): RestoredGame | undefined {
    const game = this.load();
    if (!game || !isHonourId(id) || !honoursEarned(game.raidProgress.defeatedBosses).includes(id)) {
      return undefined;
    }
    const hidden = new Set(game.raidProgress.honoursHidden ?? []);
    if (shown) hidden.delete(id);
    else hidden.add(id);
    const raidProgress: RaidProgress = { ...game.raidProgress };
    delete (raidProgress as { honoursHidden?: readonly string[] }).honoursHidden;
    const kept = readHonours([...hidden]);
    const next: RestoredGame = { ...game, raidProgress: kept.length > 0 ? { ...raidProgress, honoursHidden: kept } : raidProgress };
    return this.save(next) ? next : undefined;
  }

  /**
   * Uses one thing out of storage on one of the player's own Pokémon at base: a
   * disc read or a stone, from BAG (`scenes/ThingsScene.ts`). Loads
   * first, so `use` acts on the stored game's own Pokémon rather than a copy a
   * second tab has moved on from, and writes nothing for a use that changed
   * nothing. `spent` takes the one thing out of the vault in the same write.
   */
  public useAtHome(
    itemId: string,
    pokemonId: string,
    use: (pokemon: Pokemon) => { readonly changed: boolean; readonly spent: boolean },
  ): RestoredGame | undefined {
    const game = this.load();
    const stashed = game?.stash.listPokemon().find((entry) => entry.id === pokemonId);
    // Not one out on a raid in another window, nor the last of a thing packed
    // for it: that raid's ending writes its own copy of both back.
    if (!game || !stashed || spareAtBase(game, itemId) < 1 || awayOnRaid(game).has(pokemonId)) {
      return undefined;
    }
    const { changed, spent } = use(stashed.pokemon);
    if (!changed) {
      return undefined;
    }
    if (spent) {
      game.stash.removeItem(itemId);
    }
    return this.save(game) ? game : undefined;
  }

  /**
   * Gives one of the player's Pokémon at base a thing to hold, out of storage,
   * on TEAM (`scenes/TeamScene.ts`): whatever it held before goes
   * back into storage in the same write. Loads first, as `useAtHome` does, and
   * refuses a Pokémon out on a raid in another window or the last of a thing
   * packed for one.
   */
  public giveHeldAtHome(pokemonId: string, itemId: string): RestoredGame | undefined {
    const game = this.load();
    if (!game || spareAtBase(game, itemId) < 1 || awayOnRaid(game).has(pokemonId)) {
      return undefined;
    }
    if (!game.stash.giveHeldItem(pokemonId, itemId)) {
      return undefined;
    }
    return this.save(game) ? game : undefined;
  }

  /** Takes what one of the player's Pokémon at base is holding back into storage. */
  public takeHeldAtHome(pokemonId: string): RestoredGame | undefined {
    const game = this.load();
    if (!game || awayOnRaid(game).has(pokemonId) || !game.stash.takeHeldItem(pokemonId)) {
      return undefined;
    }
    return this.save(game) ? game : undefined;
  }

  /**
   * Buys every piece of a try-on this save does not own yet, out of the vault:
   * Pokédollars for the priced pieces, found goods for the barter ones, in one
   * write, and then wears it. A raid-only piece is refused, and so is a bill
   * the vault cannot cover - nothing is taken from a purchase that fails.
   */
  public buyAndWear(look: DressedLook): { readonly ok: boolean; readonly message: string; readonly game?: RestoredGame } {
    const game = this.load();
    if (!game) {
      return { ok: false, message: 'There is no saved game to shop on.' };
    }
    const worn = readLook(look);
    if (!worn) {
      return { ok: false, message: 'That is not something anybody can wear.' };
    }
    const owned = ownedWearables(game.raidProgress.wardrobe, game.stash);
    const pieces = unownedIn(worn, owned);
    const check = checkBill(billFor(pieces), game.stash);
    if (check.refusal !== undefined) {
      return { ok: false, message: check.why ?? 'Not today.' };
    }
    if (check.bill.money > 0) {
      game.stash.removeItem(TRADER_CURRENCY_ITEM_ID, check.bill.money);
    }
    for (const [itemId, quantity] of Object.entries(check.bill.goods)) {
      game.stash.removeItem(itemId, quantity);
    }
    const wardrobe = [...new Set([...(game.raidProgress.wardrobe ?? []), ...pieces.map((piece) => piece.id)])];
    const next: RestoredGame = { ...game, raidProgress: { ...game.raidProgress, wardrobe, look: worn } };
    if (!this.save(next)) {
      return { ok: false, message: 'The till jammed. Nothing was taken.' };
    }
    return {
      ok: true,
      message: pieces.length === 0 ? 'You change into it.' : `Paid ${billLine(check.bill)}. It suits you.`,
      game: next,
    };
  }

  /**
   * Writes where everything in THE BOLTHOLE stands (`../home/arrangement`).
   * The house is decorated in place, a piece at a time, so each piece put down
   * is saved as it lands; the layout is the whole list, not a change to it.
   * Returns the game as written, or nothing when it could not be.
   */
  public arrangeHome(layout: readonly Placement[]): RestoredGame | undefined {
    const game = this.load();
    if (!game) {
      return undefined;
    }
    const next: RestoredGame = {
      ...game,
      raidProgress: { ...game.raidProgress, homeLayout: readHomeLayout(layout) ?? [] },
    };
    return this.save(next) ? next : undefined;
  }

  /**
   * Hands over the lowest Pokédex milestone this save has reached and not been
   * rewarded for, if there is one (`../hub/pokedex`): its reward goes into the
   * vault and the milestone is recorded in the same write, so it is paid once
   * per save. Returns the milestone and how many kinds were counted, or nothing
   * when no reward is due or nothing could be saved.
   */
  public claimPokedexReward(): { readonly milestone: PokedexMilestone; readonly owned: number } | undefined {
    const game = this.load();
    if (!game) {
      return undefined;
    }
    const owned = pokedexOwned(game.raidProgress.pokedexOwned, game.stash).length;
    const claimed = game.raidProgress.pokedexRewards ?? [];
    const milestone = dueMilestone(owned, claimed);
    if (!milestone) {
      return undefined;
    }
    for (const { itemId, quantity } of milestone.reward) {
      game.stash.addItem(itemId, quantity);
    }
    const raidProgress: RaidProgress = { ...game.raidProgress, pokedexRewards: [...claimed, milestone.kinds] };
    return this.save({ ...game, raidProgress }) ? { milestone, owned } : undefined;
  }

  /**
   * Records an errand as asked (`../hub/errands`), as its giver asks it. Asked
   * at the moment the words are shown, as first words are, so leaving the
   * screen unread does not leave the errand unasked.
   */
  public askErrand(id: string): boolean {
    const game = this.load();
    if (!game || !getErrand(id)) {
      return false;
    }
    if (errandRecord(game.raidProgress.errands, id)) {
      return true;
    }
    return this.save({
      ...game,
      raidProgress: { ...game.raidProgress, errands: withErrandAsked(game.raidProgress.errands, id) },
    });
  }

  /**
   * Records an errand's thing as picked up in the raid in progress. Written at
   * the moment it happens, as a beaten boss is, and touching nothing but
   * `raidProgress`: the vault in storage is the pre-raid vault until the raid
   * settles. It is what lets the giver know, at base, that the thing was found
   * and did not come home - whichever way the raid ended, a closed tab
   * included.
   */
  public recordErrandFound(itemId: string): boolean {
    const errand = errandForItem(itemId);
    const game = this.load();
    if (!errand || !game || errandRecord(game.raidProgress.errands, errand.id)?.status !== 'started') {
      return false;
    }
    return this.save({
      ...game,
      raidProgress: { ...game.raidProgress, errands: withErrandFound(game.raidProgress.errands, errand.id) },
    });
  }

  /**
   * Records that a mission's keeper has said what they want, once the last of
   * it is read: closed before that, the game is come back to with Oak ready to
   * walk the player to them (`../base/comingBack.ts`).
   */
  public tellErrand(id: string): boolean {
    const game = this.load();
    const record = game && errandRecord(game.raidProgress.errands, id);
    if (!game || record?.status !== 'started') {
      return false;
    }
    return (
      record.told === true ||
      this.save({ ...game, raidProgress: { ...game.raidProgress, errands: withErrandTold(game.raidProgress.errands, id) } })
    );
  }

  /**
   * JOY, run into THE RAID ARENA behind the PIDGEY that found her
   * (`hub/pidgeyMission.ts`): her very last POTION on everybody at base, her
   * MEDICINE BAG asked for, and the PIDGEY on the team for the raid it has just
   * started, in the one write. It is only put there the once: one the player has
   * already been asked about (`benchKnown`) is where they want it. True when it
   * was saved.
   */
  public joyAsksForHerBag(): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const away = awayOnRaid(game);
    const home = game.stash.listPokemon().filter((stored) => !away.has(stored.id));
    home.forEach((stored) => game.stash.recoverPokemon(stored.id));
    const { lastBench = [], benchKnown = [] } = game.raidProgress;
    const finder = home.find(({ id, pokemon }) => pokemon.base.dexId === PIDGEY_DEX && !lastBench.includes(id) && !benchKnown.includes(id));
    // An empty bench is whoever leads, which one name on it would turn away.
    const comes = finder && lastBench.length > 0 && lastBench.length < MAX_RUN_PARTY
      ? { lastBench: [...lastBench, finder.id], benchKnown: benchKnownWith(game, [finder.id]) }
      : {};
    return this.save({ ...game, raidProgress: { ...game.raidProgress, ...comes, errands: withJoysMission(game.raidProgress.errands) } });
  }

  /** Records that the giver has said their piece about an errand's lost thing. */
  public hearErrandLoss(id: string): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    return this.save({
      ...game,
      raidProgress: { ...game.raidProgress, errands: withErrandLossesHeard(game.raidProgress.errands, id) },
    });
  }

  /**
   * Hands an errand's thing over and takes its reward, in one write: the thing
   * leaves the vault, the reward arrives in it and the errand is recorded as
   * done, so it is paid once however the screen is left. Returns the errand, or
   * nothing when the thing is not in the vault, the errand is not in hand, or
   * nothing could be saved.
   */
  public completeErrand(
    id: string,
  ): { readonly errand: Errand; readonly reward: ErrandReward; readonly heldBy?: string } | undefined {
    const errand = getErrand(id);
    const game = this.load();
    if (
      !errand ||
      !game ||
      errandRecord(game.raidProgress.errands, id)?.status !== 'started' ||
      game.stash.itemCount(errand.itemId) < 1
    ) {
      return undefined;
    }
    // An HM the vault already holds is paid as its worth at Bill's instead (`errandRewardFor`).
    const reward = errandRewardFor(errand, (itemId) => game.stash.itemCount(itemId) > 0);
    game.stash.removeItem(errand.itemId, 1);
    // Put on the partner by the giver, if its slot is empty (`ErrandReward.putOnThePartner`).
    const partner = reward.putOnThePartner ? game.stash.partner()?.pokemon : undefined;
    const only = reward.items.length === 1 && reward.items[0].quantity === 1 ? reward.items[0].itemId : undefined;
    const putOn = partner && partner.heldItemId === null && isHeldItemId(only) ? only : undefined;
    if (partner && putOn !== undefined) {
      partner.giveHeldItem(putOn);
    }
    for (const { itemId, quantity } of reward.items) {
      if (itemId !== putOn) {
        game.stash.addItem(itemId, quantity);
      }
    }
    for (const pokemon of rewardPokemon({ summary: reward.summary, items: [], pokemon: reward.pokemon })) {
      game.stash.addPokemon(pokemon);
    }
    const heldBy = partner && putOn !== undefined && partner.heldItemId === putOn ? partner.name.toUpperCase() : undefined;
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      errands: withErrandCompleted(game.raidProgress.errands, id),
      giftUntold: { errand: id, ...(heldBy !== undefined ? { as: 'held' } : reward !== errand.reward ? { as: 'swapped' } : {}) },
    };
    if (!this.save({ ...game, raidProgress })) {
      return undefined;
    }
    return heldBy !== undefined ? { errand, reward, heldBy } : { errand, reward };
  }

  /** The first contract's banking path, named for the one raid that uses it. */
  public bankFirstContractRun(
    result: RunResult,
    settlement?: RaidSettlement,
  ): { readonly saved: boolean; readonly granted: boolean } {
    return this.bankContract(FIRST_CONTRACT_ID, result, settlement);
  }

  /**
   * Records bosses beaten in the raid in progress, and reports which of them
   * were new. It is written at the moment of the win rather than at extraction:
   * a gate is the map changing, not loot being carried out, so a raid that beats
   * the boss and is then lost to the hunter has still opened the door. Nothing
   * but `raidProgress` is touched - the vault in storage is the pre-raid vault
   * and has to stay that way until the raid settles.
   */
  public recordDefeatedBosses(bossIds: readonly string[]): readonly string[] {
    const game = this.load();
    if (!game) {
      return [];
    }
    const fresh = [...new Set(bossIds)].filter(
      (bossId) => !game.raidProgress.defeatedBosses.includes(bossId),
    );
    if (fresh.length === 0) {
      return [];
    }
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      defeatedBosses: [...game.raidProgress.defeatedBosses, ...fresh],
    };
    return this.save({ ...game, raidProgress }) ? fresh : [];
  }

  /**
   * Records field-move doors opened in the raid in progress, and reports which
   * of them were new.
   *
   * The same promise `recordDefeatedBosses` makes, for the same reason: the
   * door is written at the moment the move is used, not at extraction, so a
   * raid that opens the wood and is then lost to the hunter has still opened
   * it. Nothing but `raidProgress` is touched - the vault in storage is the
   * pre-raid vault and has to stay that way until the raid settles.
   */
  public recordOpenedGates(gateIds: readonly string[]): readonly string[] {
    const game = this.load();
    if (!game) {
      return [];
    }
    const already = game.raidProgress.openedGates ?? [];
    const fresh = [...new Set(gateIds)].filter((gateId) => !already.includes(gateId));
    if (fresh.length === 0) {
      return [];
    }
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      openedGates: [...already, ...fresh],
    };
    return this.save({ ...game, raidProgress }) ? fresh : [];
  }

  /**
   * Records trainers who have just paid their prize money, so they never pay
   * this save again (`world/prizeMoney.ts`). Written when the raid that won
   * them is banked, never at the win: a wipe loses the prize with the pack, and
   * a trainer marked paid then would have burned it for good. Nothing but
   * `raidProgress` is touched.
   */
  public recordPaidTrainers(trainerIds: readonly string[]): readonly string[] {
    const game = this.load();
    if (!game) {
      return [];
    }
    const already = game.raidProgress.trainersPaid ?? [];
    const fresh = [...new Set(trainerIds)].filter((trainerId) => !already.includes(trainerId));
    if (fresh.length === 0) {
      return [];
    }
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      trainersPaid: [...already, ...fresh],
    };
    return this.save({ ...game, raidProgress }) ? fresh : [];
  }

  /**
   * Counts one more time this legend got away from the throw (`legendWear`).
   * Written the moment it misses, as the fight is written over, so a reload is
   * not a throw at the old odds. Nothing but `raidProgress` is touched.
   */
  public recordLegendMiss(dexId: number): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const misses = game.raidProgress.legendMisses ?? {};
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      legendMisses: { ...misses, [String(dexId)]: (misses[String(dexId)] ?? 0) + 1 },
    };
    return this.save({ ...game, raidProgress });
  }

  /**
   * Takes what the last raid lost off the save for the raid deploying now
   * (`run/lostHaul.ts`): it is that raid's, found or not, and never waits for
   * a second. Undefined when nothing was waiting.
   */
  public takeLostHaul(): LostHaul | undefined {
    const game = this.load();
    const haul = game?.raidProgress.lostHaul;
    if (!game || !haul) {
      return undefined;
    }
    return this.save({ ...game, raidProgress: withLostHaul(game.raidProgress, undefined) }) ? haul : undefined;
  }

  /**
   * Counts one raid deployed to a map, at the moment the player commits to it.
   *
   * Deployments are counted where they are made rather than where they end,
   * because a raid nobody came back from is still a raid you went on - and it
   * is the difference between the two numbers that says how a place has treated
   * you. Nothing else in a save is touched.
   */
  public recordDeployment(mapId: string): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    return this.save({ ...game, raidProgress: bumpRaid(game.raidProgress, mapId, 'deployed') });
  }

  /**
   * Records the raid just deployed as in flight (`run/raidInFlight.ts`), so
   * that one which never reaches an ending can be settled on the next load.
   *
   * Only the ordinary game is held to it. The explorer run cannot lose and the
   * map maker's try is a walk round a draft: neither has a pack worth taking,
   * and both are played on a save of their own.
   */
  public recordRaidInFlight(raid: RaidInFlight): boolean {
    if ((this.slot ?? activeSaveSlot()) !== 'normal') {
      return false;
    }
    const game = this.load();
    if (!game) {
      return false;
    }
    const owed = {
      recoveryMs: game.pendingRecoveryMs,
      wardTreatmentsUsed: game.wardTreatmentsUsed,
      traderRationUsed: game.traderRationUsed,
      traderBerthPaid: game.traderBerthPaid,
    };
    return this.save({ ...game, raidInFlight: { ...raid, owed } });
  }

  /**
   * Settles a raid that was deployed and never ended - the tab closed, the
   * page reloaded, the browser crashed - and reports what it cost, or null
   * when there was nothing to settle.
   *
   * The captain's ruling (`run/raidInFlight.ts`): the pack and everything in
   * it are lost, and the team comes home. The team comes home as the vault
   * holds it, which is as it deployed, because nothing a raid does to a
   * Pokemon is written until the raid ends. The secure container is honoured
   * exactly as a wipe honours it - it is the one thing in a raid that is
   * protected from losing it - but only for what was packed into it at base,
   * because what it would have held of anything *found* is not known. The
   * kit is restocked as after a wipe, so nobody is stranded without a pack.
   *
   * A raid still being played in another tab is not abandoned:
   * `liveElsewhere` is asked first, and a raid it vouches for is left alone.
   */
  public settleAbandonedRaid(
    liveElsewhere: (raidId: string) => boolean = () => false,
  ): AbandonedRaid | null {
    const game = this.load();
    const raid = game?.raidInFlight;
    if (!game || !raid || liveElsewhere(raid.id)) {
      return null;
    }
    const start = raidLogStart(raid, game.stash);
    const brought = Object.entries(raid.items).map(([itemId, quantity]) => ({ itemId, quantity }));
    const secured = Object.entries(raid.secured)
      .filter(([itemId]) => !isFoundOnly(itemId))
      .map(([itemId, quantity]) => ({ itemId, quantity }));
    const before = { ...game.stash.listItems() };
    game.stash.applyWipeLoss([], brought, { items: secured }, {
      pokemon: 0,
      grid: secureGrid(
        game.raidProgress.completedContracts,
        game.raidProgress.workshopUpgrades,
        raid.owed?.traderBerthPaid ?? game.traderBerthPaid,
      ),
    });
    const lost = brought
      .map(({ itemId }) => ({
        itemId,
        quantity: (before[itemId] ?? 0) - (game.stash.listItems()[itemId] ?? 0),
      }))
      .filter(({ quantity }) => quantity > 0);
    const kept = brought
      .map(({ itemId, quantity }) => ({
        itemId,
        quantity: quantity - (lost.find((each) => each.itemId === itemId)?.quantity ?? 0),
      }))
      .filter(({ quantity }) => quantity > 0);
    if (raid.packItemId !== undefined) {
      game.stash.removeItem(raid.packItemId, 1);
    }
    const afterLoss = game.stash.listItems();
    const withLog = withRaidEnded(game.raidProgress, start, game.stash, 'walked-away');
    game.stash.ensurePlayable(
      game.starterSpeciesId ? getStarterSpecies(game.starterSpeciesId) : undefined,
    );
    game.stash.restockMinimumSupplies();
    // Named back to the player, as the wipe screen names it: a vault that
    // quietly still holds a Satchel reads as the base having lied about losing one.
    const after = game.stash.listItems();
    const restocked = Object.entries(after)
      .map(([itemId, quantity]) => ({ itemId, quantity: quantity - (afterLoss[itemId] ?? 0) }))
      .filter(({ quantity }) => quantity > 0);
    // Whoever the raid before beat by the road has been away for one: they are back.
    const raidProgress = { ...countShortRaid(withLog), stayingAway: undefined };
    // And it has paid for nothing, as a raid out before the first hunter has:
    // what is owed - the heal booked against its clock, the ward's bed, Bill's
    // ration - is owed by the next raid that runs. Its length is not known
    // here, so it is read as the shortest; cleared, a reload made every heal
    // free (the saves hunt, finding 2).
    if (!this.save({ ...game, raidProgress, ...paidOff(game, false) })) {
      return null;
    }
    return {
      mapId: raid.mapId,
      ...(raid.packItemId === undefined ? {} : { packItemId: raid.packItemId }),
      lost,
      kept,
      restocked,
    };
  }

  /**
   * Closes a raid's entry in the record: how it ended, and the ground it walked.
   *
   * The survey is written here rather than a tile at a time because a save is
   * the whole game serialised and a step is 150ms - a write a step would be a
   * write four hundred times a raid. A raid that is abandoned by closing the
   * tab therefore surveys nothing, which is the same answer the rest of the
   * save gives about it.
   */
  public recordRaidEnded(
    mapId: string,
    outcome: 'extracted' | 'wiped',
    survey: { readonly width: number; readonly walked: Iterable<number>; readonly trodden?: Iterable<number> } | undefined = undefined,
    memory:
      | {
          readonly walk: RaidWalk | undefined;
          readonly ending: { readonly kind: RaidMarkKind; readonly line: string };
          /** The hunter after the player, for the pit's replay (`world/raidMemory.ts`). */
          readonly chased?: RaidChase;
          /** Whoever was beaten by the road, to stay away for the next raid (`world/stayingAway.ts`). */
          readonly beaten?: readonly string[];
        }
      | undefined = undefined,
    clockMs: number | undefined = undefined,
    raidId: string | undefined = undefined,
  ): boolean {
    const game = this.load();
    if (!game || !endsRaidInFlight(game, raidId)) {
      return false;
    }
    let raidProgress = bumpRaid(game.raidProgress, mapId, outcome);
    if (clockMs !== undefined && clockMs < DAY_CARE_LEAST_RAID_MS) {
      raidProgress = countShortRaid(raidProgress);
    }
    if (memory) {
      raidProgress = {
        ...raidProgress,
        raidMemory: remembering(raidProgress.raidMemory, mapId, memory.walk, memory.ending, memory.chased),
        // This raid's in place of the last one's, so nobody is away for two.
        stayingAway: memory.beaten?.length ? memory.beaten : undefined,
      };
    }
    if (survey && survey.width > 0) {
      raidProgress = {
        ...raidProgress,
        surveyed: {
          ...(raidProgress.surveyed ?? {}),
          [mapId]: mergeSurvey(raidProgress.surveyed?.[mapId], survey.width, survey.walked),
        },
        trodden: {
          ...(raidProgress.trodden ?? {}),
          [mapId]: mergeTrodden(raidProgress.trodden?.[mapId], survey.width, survey.trodden ?? []),
        },
      };
    }
    return this.save({ ...game, raidProgress });
  }

  /**
   * Records an insertion the player has just stood on, and reports whether that
   * made it newly selectable - false for one a contract had already unlocked,
   * so the map only ever announces a drop-in the lobby did not already offer.
   */
  /**
   * Remembers what the secure container was filled with, at the moment a raid
   * deploys. It is written on the way out rather than on the way home, because
   * it is what the player *chose*, and a raid that wipes chose it too.
   */
  public recordSecurePreference(preference: SecurePreference): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const raidProgress: RaidProgress = { ...game.raidProgress, securePreference: preference };
    return this.save({ ...game, raidProgress });
  }

  /**
   * Remembers who went down, at the moment a raid deploys, for the same reason
   * as the secure preference: a raid that wipes chose them too.
   */
  public recordBench(pokemonIds: readonly string[]): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    // A fainted member who could not go is kept in their place, as the bench
    // keeps them (`chooseBench`): written over at the door, a partner who sat a
    // raid out fainted was off the team once Nurse Joy healed it (tester 2's
    // release blocker 2, 22 Nov 2026).
    const team = withFaintedKept(game.raidProgress.lastBench ?? [], pokemonIds, game.stash);
    const benchKnown = benchKnownWith(game, pokemonIds);
    return this.save({ ...game, raidProgress: { ...game.raidProgress, lastBench: team, benchKnown } });
  }

  /**
   * Writes down that the rail has asked about `pokemonId` (`hub/benchOffer.ts`),
   * whatever the answer, so it is asked once.
   */
  public noteBenchAsked(pokemonId: string): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    return this.save({ ...game, raidProgress: { ...game.raidProgress, benchKnown: benchKnownWith(game, [pokemonId]) } });
  }

  /**
   * What the pack holds as the player left it, written at the door and as the
   * ARMOURY RACK is put away, so the next loadout packs it again
   * (`DeploymentFlow`'s `packLastPack`). Only the counts the player set
   * (`DeploymentFlow.packToKeep`), under `lastPackChosen`: a default kept here
   * would never top up again, so `filled` - what the default had in it - is kept
   * apart. `worn` is the pack itself, where it is not the biggest there is
   * (`DeploymentFlow.packWorn`). Nothing is written when it is already what the save holds.
   */
  public choosePack(
    contents: Readonly<Record<string, number>>,
    leftOut: readonly string[] = [],
    filled: Readonly<Record<string, number>> = {},
    worn?: string,
  ): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const kept = bagContents(contents);
    const out = [...new Set(leftOut.map(currentItemId))].filter((itemId) => !(kept[itemId] > 0)).sort();
    const packedForThem = bagContents(filled);
    const before = game.raidProgress.lastPackChosen;
    const outBefore = game.raidProgress.packLeftOut ?? [];
    const same =
      before !== undefined &&
      sameContents(before, kept) &&
      sameContents(game.raidProgress.packFilled ?? {}, packedForThem) &&
      game.raidProgress.packWorn === worn &&
      outBefore.length === out.length &&
      out.every((itemId, index) => outBefore[index] === itemId);
    if (same) {
      return true;
    }
    const raidProgress: RaidProgress = { ...game.raidProgress, lastPackChosen: kept, packLeftOut: out, packFilled: packedForThem };
    if (out.length === 0) {
      delete (raidProgress as { packLeftOut?: readonly string[] }).packLeftOut;
    }
    if (Object.keys(packedForThem).length === 0) {
      delete (raidProgress as { packFilled?: BagContents }).packFilled;
    }
    if (worn === undefined) {
      delete (raidProgress as { packWorn?: string }).packWorn;
    } else {
      (raidProgress as { packWorn?: string }).packWorn = worn;
    }
    return this.save({ ...game, raidProgress });
  }

  /**
   * Who walks about THE BOLTHOLE's garden, by stash id (`base/homeGarden.ts`
   * works out who may), written over the save as it stands now, so a second
   * tab's raid or wipe is never written back over.
   */
  public chooseGarden(pokemonIds: readonly string[]): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const kept = new Set(game.stash.listPokemon().map((stored) => stored.id));
    const garden = [...new Set(pokemonIds)].filter((id) => kept.has(id));
    return this.save({ ...game, raidProgress: { ...game.raidProgress, garden } });
  }

  /**
   * The next raid's team, chosen outside the hall: TEAM on P
   * (`scenes/TeamScene.ts`). It writes the same `lastBench` the hall's bench
   * opens on, so the bench holds who was chosen in the yard.
   */
  public chooseBench(pokemonIds: readonly string[]): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const before = game.raidProgress.lastBench ?? [];
    // Who on the team is fainted is kept in their place: a fainted Pokemon
    // cannot sit on the bench, so a bench chosen while one was waiting for Nurse
    // Joy left them out, and healed they were no longer on the team (playtests
    // of 22 Nov 2026: a wiped partner was replaced by a Lv 5 Magikarp for good).
    const team = withFaintedKept(before, pokemonIds, game.stash);
    return this.save({ ...game, raidProgress: { ...game.raidProgress, lastBench: team } });
  }

  /**
   * Remembers how the two containers were laid out.
   *
   * Written on the way out of the lobby, as the secure preference is, and again
   * when a raid ends - because the pack is arranged in the field as much as at
   * base, and a layout that did not survive the raid it was made in would be
   * the one promise this feature cannot break.
   */
  public recordContainerArrangements(
    pack: GridArrangement,
    secure?: GridArrangement,
  ): boolean {
    const game = this.load();
    if (!game) {
      return false;
    }
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      packArrangement: pack,
      ...(secure ? { secureArrangement: secure } : {}),
    };
    return this.save({ ...game, raidProgress });
  }

  public recordReachedInsertion(insertionId: string): boolean {
    const game = this.load();
    if (
      !game ||
      game.raidProgress.reachedInsertions.includes(insertionId) ||
      game.raidProgress.unlockedInsertions.includes(insertionId)
    ) {
      return false;
    }
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      reachedInsertions: [...game.raidProgress.reachedInsertions, insertionId],
    };
    return this.save({ ...game, raidProgress });
  }

  /**
   * Trades the player's sole remaining Pokemon for a fresh level-5 starter and
   * records the new species, so later wipe re-grants restore what the player
   * has just chosen rather than the species they picked on their first run.
   *
   * @returns Whether the swap was applied and persisted.
   */
  public reselectStarter(starterId: StarterSpeciesId): boolean {
    const game = this.load();
    if (
      !game ||
      !game.stash.swapStarter(getStarterSpecies(starterId))
    ) {
      return false;
    }

    return this.save({ ...game, starterSpeciesId: starterId });
  }

  /**
   * Builds one workshop upgrade, paying for it with the materials it lists.
   * This is the only path that spends:
   * it reloads the vault, so the payment is checked against what is really
   * banked rather than against whatever a screen was showing, and it records
   * the upgrade in the same write that removes the payment, so a save can never
   * hold one without the other.
   *
   * An upgrade already built is refused rather than charged again, which makes
   * a repeated click a no-op instead of a second payment.
   */
  public buildWorkshopUpgrade(upgradeId: string, place = 0): PaymentCheck & { readonly saved: boolean } {
    const game = this.load();
    if (!game) {
      return {
        ok: false,
        refusal: 'unknown-upgrade',
        message: 'There is no saved game to build on.',
        saved: false,
      };
    }

    const payment = takePayment({ stash: game.stash }, game.raidProgress.workshopUpgrades, upgradeId);
    if (!payment.ok) {
      return { ...payment, saved: false };
    }
    const raidProgress: RaidProgress = withFixturePlace(
      { ...game.raidProgress, workshopUpgrades: [...game.raidProgress.workshopUpgrades, payment.upgrade.id] },
      payment.upgrade.id,
      placeOf(payment.upgrade.id, place),
    );
    return { ...payment, saved: this.save({ ...game, raidProgress }) };
  }

  /**
   * Moves a build that stands to another of its places, for nothing: where a
   * thing stands is the player's to change, and it was paid for once. Refused
   * for a build that is not up, or a place it does not have.
   */
  public placeFixture(upgradeId: string, place: number): boolean {
    const game = this.load();
    const fixture = BASE_FIXTURES.find((each) => each.upgradeId === upgradeId);
    if (!game || !fixture || !game.raidProgress.workshopUpgrades.includes(upgradeId) || !Number.isInteger(place) || place < 0 || place >= fixture.places.length) {
      return false;
    }
    return this.save({ ...game, raidProgress: withFixturePlace(game.raidProgress, upgradeId, place) });
  }

  /**
   * What Bill is looking at, for this save: the vault he is paid out
   * of, the record he reads standing off, and the two per-raid facts.
   *
   * It is built here, from the loaded save alone, so the lobby that draws his
   * counter and the methods that spend at it can never be judging different
   * states. Undefined when there is no save to deal against.
   */
  public traderCounter(): TraderCounter | undefined {
    const game = this.load();
    return game === null ? undefined : traderCounterFor(game);
  }

  /**
   * Buys one unit off Bill's shelf.
   *
   * Nothing moves unless the whole deal stands - standing, ration and price all
   * checked against the save that is about to be written - so a refused
   * purchase costs nothing. The ration is spent here rather than at the shelf,
   * and the price is added to turnover, which is what raises standing: money
   * spent is the only kind he counts.
   */
  public buyTraderStock(itemId: string, quantity = 1): TraderPurchaseResult {
    const game = this.load();
    if (!game) {
      return { ok: false, message: 'There is no saved game to deal on.', saved: false };
    }
    const offer = checkPurchase(traderCounterFor(game), itemId, quantity);
    if (!offer) {
      return { ok: false, message: 'He does not stock that.', saved: false };
    }
    if (offer.refusal !== undefined) {
      return { ok: false, message: offer.message ?? 'He will not deal.', saved: false };
    }
    const total = offer.item.price * quantity;
    game.stash.removeItem(TRADER_CURRENCY_ITEM_ID, total);
    game.stash.addItem(offer.item.itemId, quantity);
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      traderMoneySpent: clampTraderCount(game.raidProgress.traderMoneySpent) + total,
    };
    return {
      ok: true,
      message: quantity === 1 ? `Bought one for ${formatMoney(total)}.` : `Bought ${quantity} for ${formatMoney(total)}.`,
      saved: this.save({
        ...game,
        raidProgress,
        // Potions and Poke Balls are off the ration (`TraderStockItem.rationed`).
        traderRationUsed: clampTraderCount(game.traderRationUsed) + (offer.item.rationed ? quantity : 0),
      }),
    };
  }

  /**
   * Takes one barter: found goods across the counter, gear or a stone back.
   *
   * No money changes hands here and none may - these are the things the
   * captain's ruling puts beyond money - so this path deliberately never
   * touches turnover. A barter offered once is recorded the moment it is taken,
   * which is what stops the boat becoming a gear faucet.
   */
  public takeTraderBarter(
    barterId: string,
    quantity = 1,
    when: Date = new Date(),
  ): TraderPurchaseResult {
    const game = this.load();
    if (!game) {
      return { ok: false, message: 'There is no saved game to deal on.', saved: false };
    }
    const offer = checkBarter(traderCounterFor(game), barterId, quantity);
    if (!offer) {
      return { ok: false, message: 'He has nothing like that.', saved: false };
    }
    if (offer.refusal !== undefined) {
      return { ok: false, message: offer.message ?? 'He will not deal.', saved: false };
    }
    const times = quantity;
    for (const { itemId, quantity } of offer.barter.takes) {
      game.stash.removeItem(itemId, quantity * times);
    }
    game.stash.addItem(offer.barter.gives.itemId, offer.barter.gives.quantity * times);
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      traderBarters: offer.barter.once
        ? [...new Set([...clampTraderBarters(game.raidProgress.traderBarters), offer.barter.id])]
        : clampTraderBarters(game.raidProgress.traderBarters),
      // Everything he takes goes on a shelf in his cottage.
      traderCabinet: [
        ...clampCabinet(game.raidProgress.traderCabinet),
        cabinetEntryFor(offer.barter, times, when),
      ],
    };
    return {
      ok: true,
      message:
        times === 1
          ? `Traded ${itemAmountsFor(offer.barter.takes)} for the ${offer.barter.name}. It goes on his shelves.`
          : `Traded ${itemAmountsFor(offer.barter.takes.map((stack) => ({ ...stack, quantity: stack.quantity * times })))} for ${itemAmountFor(offer.barter.gives.itemId, offer.barter.gives.quantity * times)}. It all goes on his shelves.`,
      saved: this.save({ ...game, raidProgress }),
    };
  }

  /**
   * Rents a berth in his hold for the coming raid: one more column of the
   * secure container, cleared with everything else when that raid resolves.
   *
   * The column itself is never stored - `secureGrid` derives it from this flag,
   * exactly as it derives the banked and built ones - so a save can only ever
   * hold the fact that the berth was paid for.
   */
  public buyTraderBerth(): TraderPurchaseResult {
    const game = this.load();
    if (!game) {
      return { ok: false, message: 'There is no saved game to deal on.', saved: false };
    }
    const offer = checkBerth(traderCounterFor(game));
    if (offer.refusal !== undefined) {
      return { ok: false, message: offer.message ?? 'He will not deal.', saved: false };
    }
    game.stash.removeItem(TRADER_CURRENCY_ITEM_ID, TRADER_BERTH_PRICE);
    const raidProgress: RaidProgress = {
      ...game.raidProgress,
      traderMoneySpent: clampTraderCount(game.raidProgress.traderMoneySpent) + TRADER_BERTH_PRICE,
    };
    return {
      ok: true,
      message: `Shelf paid. +${berthSquares(BASE_SECURE_GRID)} safe squares in RESCUE, this raid.`,
      saved: this.save({ ...game, raidProgress, traderBerthPaid: true }),
    };
  }

  /**
   * Persists a wipe after permanently deleting deployed assets outside the
   * secure slot. How much the slot protects is read from the save itself - the
   * contracts banked and the upgrades built - so no caller can under-report it.
   *
   * Only the condition half of a settlement applies here: a secured Pokemon
   * comes home in the state the raid left it in, usually fainted, while every
   * other deployed Pokemon and the whole deployed supply are removed outright,
   * so a supply delta would only take the same items away twice.
   */
  public applyWipeLoss(
    broughtPokemonIds: readonly string[],
    broughtItems: readonly { readonly itemId: string; readonly quantity: number }[],
    secureSlot: SecureSlot = {},
    condition: readonly RaidCondition[] = [],
    packItemId?: string,
    raidId?: string,
  ): boolean {
    return this.settleWipe(broughtPokemonIds, broughtItems, secureSlot, condition, packItemId, raidId).saved;
  }

  /**
   * `applyWipeLoss`, saying as well what the last-resort restock put back
   * (`restocked`): the result screen names it, because a vault refilled in
   * silence after 'gone for good' read as the screen lying (AI playtest, 22
   * Nov 2026). Measured between the loss and the restock, so it is exactly the
   * restock's and never a thing the raid was still holding.
   */
  public settleWipe(
    broughtPokemonIds: readonly string[],
    broughtItems: readonly { readonly itemId: string; readonly quantity: number }[],
    secureSlot: SecureSlot = {},
    condition: readonly RaidCondition[] = [],
    packItemId?: string,
    raidId?: string,
    ending: Exclude<RaidLogEnding, 'out'> = 'fainted',
    elapsedMs?: number,
    /** What the raid had found, left where the player fell for the next raid (`run/lostHaul.ts`). */
    lostHaul?: LostHaul,
    /** How the raid ended, as only the raid could say - who won the fight - for the raid log (`run/raidLog.ts`). */
    tale?: RaidTale,
  ): { readonly saved: boolean; readonly restocked: readonly { readonly itemId: string; readonly quantity: number }[] } {
    const game = this.load();
    if (!game || !endsRaidInFlight(game, raidId)) {
      return { saved: false, restocked: [] };
    }
    const start = raidLogStart(game.raidInFlight, game.stash);

    game.stash.applyRaidCondition(condition);
    game.stash.applyWipeLoss(broughtPokemonIds, broughtItems, secureSlot, {
      pokemon: securePokemonLimit(game.raidProgress.workshopUpgrades),
      grid: secureGrid(
        game.raidProgress.completedContracts,
        game.raidProgress.workshopUpgrades,
        // A berth is paid for before the raid and read here, at the end of it,
        // because a rented stack has to protect a haul from the wipe it was
        // rented against. `paidOff` below is what takes it away again - and one
        // bought in another tab while this raid was out was not rented for it.
        game.raidInFlight?.owed?.traderBerthPaid ?? game.traderBerthPaid,
      ),
    });
    // The pack the raid was lost in goes with it, and it is taken *after* the
    // accounting above rather than before, because the two are about different
    // objects that share an id. The pack being worn was never in the bag - it
    // *is* the bag - so nothing above can see it and the secure container
    // cannot protect it: the container is something the pack is carried past,
    // not something the pack is inside. A *spare* pack found in the field is
    // ordinary loot, is in the bag, and is protected by the container exactly
    // as a material is - so a player who wore a Ranger pack and found another
    // keeps the one they secured and loses the one they wore.
    if (packItemId !== undefined) {
      game.stash.removeItem(packItemId, 1);
    }
    const afterLoss = game.stash.listItems();
    const raidProgress = withLostHaul(withRaidEnded(game.raidProgress, start, game.stash, ending, elapsedMs, tale), lostHaul);
    // A wipe must never hand the player back a run they cannot attempt: a fresh
    // starter when none survived, and whatever the kit is short of either way,
    // including when the secure slot saved a Pokemon but no items. It is the
    // last resort and adds nothing to a vault that can already field a raid.
    game.stash.ensurePlayable(
      game.starterSpeciesId ? getStarterSpecies(game.starterSpeciesId) : undefined,
    );
    game.stash.restockMinimumSupplies();
    const after = game.stash.listItems();
    const restocked = Object.entries(after)
      .map(([itemId, quantity]) => ({ itemId, quantity: quantity - (afterLoss[itemId] ?? 0) }))
      .filter(({ quantity }) => quantity > 0);
    const saved = this.save({ ...game, raidProgress, ...paidOff(game, true) });
    return { saved, restocked: saved ? restocked : [] };
  }
}

/**
 * Whether a bout's result is the result of the bout this save has under way:
 * one already settled as a loss (the page went away mid-bout and the base has
 * opened since) must not be written a second time. A result that names no
 * bout is not held to it.
 */
function comesBackTo(game: RestoredGame, boutId: string | undefined): boolean {
  return boutId === undefined || game.raidProgress.boutUnderWay?.id === boutId;
}

function withoutBout(progress: RaidProgress): RaidProgress {
  if (progress.boutUnderWay === undefined) {
    return progress;
  }
  const rest: { -readonly [Field in keyof RaidProgress]: RaidProgress[Field] } = { ...progress };
  delete rest.boutUnderWay;
  return rest;
}

/** Every raid this save has gone on, on every map - what the hunters take turns by. */
/** A save's legend misses, kept only where a count is a whole number above nought. */
function readLegendMisses(value: unknown): { readonly legendMisses?: Readonly<Record<string, number>> } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }
  const kept = Object.entries(value as Record<string, unknown>).filter(
    (entry): entry is [string, number] => /^\d+$/.test(entry[0]) && Number.isInteger(entry[1]) && (entry[1] as number) > 0,
  );
  return kept.length === 0 ? {} : { legendMisses: Object.fromEntries(kept) };
}

export function raidsDeployed(progress: RaidProgress): number {
  return Object.values(progress.raidRecord ?? {}).reduce((total, record) => total + record.deployed, 0);
}

/** Whether a ride has ever taken this save home from a raid. */
export function riddenHome(progress: Pick<RaidProgress, 'raidRecord'> | undefined): boolean {
  return Object.values(progress?.raidRecord ?? {}).some(({ extracted }) => extracted > 0);
}

/**
 * The rail's known Pokemon with `pokemonIds` added (`RaidProgress.benchKnown`).
 * A save from before it knew every Pokemon it held, so the first write starts
 * from the stash as it stands.
 */
function benchKnownWith(game: RestoredGame, pokemonIds: readonly string[]): readonly string[] {
  const known = game.raidProgress.benchKnown ?? game.stash.listPokemon().map(({ id }) => id);
  return uniqueStrings([...known, ...pokemonIds]);
}

/** A team as chosen, with every fainted member of the team before it kept in their place. */
export function withFaintedKept(before: readonly string[], chosen: readonly string[], stash: Stash): string[] {
  const team = [...chosen];
  before.forEach((id, index) => {
    const stored = stash.listPokemon().find((each) => each.id === id);
    if (stored?.pokemon.isFainted && !team.includes(id)) {
      team.splice(Math.min(index, team.length), 0, id);
    }
  });
  return team;
}

/**
 * The harbour's cloud as a save holds it: whole numbers of banks, none past the
 * last, and never more watched lifting than earned. Nothing for a save that has
 * earned none, which is what keeps a save from before the cloud as it was written.
 */
function readCloud(earned: unknown, lifted: unknown): Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'> {
  const whole = (value: unknown): number =>
    Number.isInteger(value) ? Math.max(0, Math.min(CLOUD_BANK_COUNT, value as number)) : 0;
  const banks = whole(earned);
  const watched = Math.min(banks, whole(lifted));
  return {
    ...(banks > 0 ? { cloudEarned: banks } : {}),
    ...(watched > 0 ? { cloudLifted: watched } : {}),
  };
}

/** Raid progress with this haul waiting, or with none when there is none. */
function withLostHaul(progress: RaidProgress, haul: LostHaul | undefined): RaidProgress {
  if (haul) {
    return { ...progress, lostHaul: haul };
  }
  if (progress.lostHaul === undefined) {
    return progress;
  }
  const rest: { -readonly [Field in keyof RaidProgress]: RaidProgress[Field] } = { ...progress };
  delete rest.lostHaul;
  return rest;
}

function countShortRaid(progress: RaidProgress): RaidProgress {
  return { ...progress, shortRaids: (progress.shortRaids ?? 0) + 1 };
}

/** Every raid this save has lost, on every map, however it was lost. */
export function raidsLost(progress: RaidProgress): number {
  return Object.values(progress.raidRecord ?? {}).reduce((total, record) => total + record.wiped, 0);
}

/** One more raid of a kind on one map, leaving every other map's count alone. */
function bumpRaid(
  progress: RaidProgress,
  mapId: string,
  field: keyof MapRaidRecord,
): RaidProgress {
  const held = progress.raidRecord?.[mapId] ?? { deployed: 0, extracted: 0, wiped: 0 };
  return {
    ...progress,
    raidRecord: {
      ...(progress.raidRecord ?? {}),
      [mapId]: { ...held, [field]: held[field] + 1 },
    },
  };
}

/** Settles the raid's own cost before anything it earned is added. */
function applySettlement(stash: Stash, settlement: RaidSettlement | undefined): void {
  if (!settlement) {
    return;
  }
  stash.applyRaidCondition(settlement.condition);
  stash.applyRaidSupplies(settlement.supplies);
}

export function serializeGame(state: SaveGameState): SaveData {
  return {
    version: SAVE_VERSION,
    party: state.party.pokemon.map(serializePokemon),
    mapId: state.mapId,
    position: { ...state.position },
    items: [...(state.items ?? [])],
    bag: state.bag?.toJSON() ?? {},
    stash: serializeStash(state.stash ?? new Stash()),
    raidProgress: withVaultRegistered(state.raidProgress ?? DEFAULT_RAID_PROGRESS, state.stash),
    starterSpeciesId: state.starterSpeciesId ?? inferStarterSpeciesId(state.stash),
    pendingRecoveryMs: clampPendingRecoveryMs(state.pendingRecoveryMs),
    ...(state.recoveryCarried === true && clampPendingRecoveryMs(state.pendingRecoveryMs) > 0 ? { recoveryCarried: true } : {}),
    wardTreatmentsUsed: clampWardTreatmentsUsed(state.wardTreatmentsUsed),
    ...(readHealDay(state.freeHealDay) ? { freeHealDay: state.freeHealDay } : {}),
    traderRationUsed: clampTraderCount(state.traderRationUsed),
    traderBerthPaid: state.traderBerthPaid === true,
    ...(state.raidInFlight ? { raidInFlight: state.raidInFlight } : {}),
  };
}

/**
 * The progress with every kind the vault holds registered in the Pokédex
 * (`../hub/pokedex`). Every write goes through here, which is what makes being
 * banked the whole of registering a kind: no banking path has to remember to.
 */
function withVaultRegistered(progress: RaidProgress, stash: Stash | undefined): RaidProgress {
  const owned = pokedexOwned(progress.pokedexOwned, stash);
  const shiny = pokedexShiny(progress.pokedexShiny, stash);
  const registered = {
    ...progress,
    ...(owned.length === 0 ? {} : { pokedexOwned: owned }),
    ...(shiny.length === 0 ? {} : { pokedexShiny: shiny }),
  };
  // And what the vault holds of the vale's secrets, by the same rule: a find is
  // found once it has been banked, whichever way it was banked - a Pokemon by
  // being the one the secret was (`Pokemon.fromSecret`), never by its species.
  // A key already written stays written: a save keeps every find it shows.
  const held = stash
    ? secretsHeldBy({
        itemCount: (itemId) => stash.itemCount(itemId),
        pokemon: stash.listPokemon().map(({ pokemon }) => ({ fromSecret: pokemon.fromSecret })),
      })
    : [];
  const already = registered.secretsFound ?? [];
  const fresh = held.filter((key) => !already.includes(key));
  return fresh.length === 0 ? registered : { ...registered, secretsFound: [...already, ...fresh] };
}

/** A fossil on Oak's machine, read back: a known fossil and a whole raid count, or none. */
function readFossil(value: unknown): FossilOnMachine | undefined {
  return isRecord(value) &&
    typeof value.itemId === 'string' &&
    isFossil(value.itemId) &&
    typeof value.raidsAt === 'number' &&
    Number.isSafeInteger(value.raidsAt) &&
    value.raidsAt >= 0
    ? { itemId: value.itemId, raidsAt: value.raidsAt }
    : undefined;
}

export function deserializeGame(stored: unknown): RestoredGame | null {
  // A save is ids, numbers and cleaned names, so markup in one was put there by
  // somebody else: on this origin's storage, or in a house snapshot another
  // player sent (`storedText.ts`; the security review of 3 Dec 2026, F11).
  const value = withoutMarkup(stored);
  if (
    !isRecord(value) ||
    typeof value.version !== 'number' ||
    ![1, 2, 3, 4, 5, 6, SAVE_VERSION].includes(value.version)
  ) {
    return null;
  }

  const mapId = value.mapId;
  const position = value.position;
  const party = value.party;
  if (
    !isWorldMapId(mapId) ||
    !isGridPosition(position) ||
    position.x >= getWorldMap(mapId).width ||
    position.y >= getWorldMap(mapId).height ||
    !Array.isArray(party)
  ) {
    return null;
  }

  const pokemon: Pokemon[] = [];
  for (const savedPokemon of party) {
    const restoredPokemon = deserializePokemon(savedPokemon, value.version);
    if (!restoredPokemon) {
      return null;
    }
    pokemon.push(restoredPokemon);
  }

  const stash = deserializeStash(value.stash, value.version);
  const carriedIntoVault = moveFreeRoamHoldingsIntoVault(
    value.version,
    pokemon,
    // Both halves, added rather than one shadowing the other: the earliest
    // saves carried picked-up items as a list of ids and the Bag replaced it,
    // so a save from the changeover can hold supplies in either field.
    addBagContents(bagContents(value.bag), stringArrayToBagContents(value.items)),
    stash,
  );
  // A save written before the pack was gear holds no pack at all, and would
  // load into a loadout with nothing to pack into. It is issued the starting
  // one - eighteen squares, exactly what that save was played with - so the
  // change costs nobody a square. It cannot be farmed: every wipe restocks the
  // Satchel (`MINIMUM_SUPPLIES`), so a vault that has ever been loaded since is
  // never packless again.
  stash.ensureAPack();
  const starterSpeciesId = deserializeStarterSpeciesId(value.starterSpeciesId) ?? inferStarterSpeciesId(stash);
  // Undefined is a save from before the partner was recorded; null is one
  // whose partner has been lost, and stays lost.
  if (!isRecord(value.stash) || value.stash.partnerId === undefined) {
    stash.adoptPartner(inferPartnerId(stash, starterSpeciesId));
  }
  return {
    party: new PokemonParty(carriedIntoVault ? [] : pokemon),
    mapId,
    position: { ...position },
    items: carriedIntoVault ? [] : stringArray(value.items),
    // The persisted bag is the free-roam inventory, which no raid reads and
    // which never had a size; a raid's own pack is built from the loadout.
    bag: new Bag(carriedIntoVault ? {} : bagContents(value.bag), null),
    stash,
    raidProgress: partnerOutOfTheContainer(deserializeRaidProgress(value.raidProgress), stash.partnerId()),
    starterSpeciesId,
    pendingRecoveryMs: clampPendingRecoveryMs(value.pendingRecoveryMs),
    recoveryCarried: value.recoveryCarried === true && clampPendingRecoveryMs(value.pendingRecoveryMs) > 0,
    wardTreatmentsUsed: clampWardTreatmentsUsed(value.wardTreatmentsUsed),
    ...(readHealDay(value.freeHealDay) ? { freeHealDay: value.freeHealDay } : {}),
    traderRationUsed: clampTraderCount(value.traderRationUsed),
    traderBerthPaid: value.traderBerthPaid === true,
    raidInFlight: readRaidInFlight(value.raidInFlight, bagContents),
  };
}

/**
 * Moves a free-roam save's team and supplies into the vault, and reports
 * whether it did.
 *
 * Without this the loader accepted such a save and handed back a hub with an
 * empty vault: `Stash.ensurePlayable()` filled it with a fresh level-5 starter
 * and `TitleScene` wrote that back over the file at the current version. A
 * levelled team was destroyed, and the loader said yes throughout. Refusing to
 * load would have been better than that; migrating is better still, because the
 * team is right there in the save - only in the wrong field.
 *
 * The move is gated on the vault being entirely empty, which is the signature
 * of a free-roam save and of nothing else. A legacy save whose vault holds
 * anything is a save the vault-era game wrote, and its party is a raid
 * selection taken out of that vault, so merging it would bank the same Pokemon
 * twice. Everything migrated is moved rather than copied, for the same reason.
 */
function moveFreeRoamHoldingsIntoVault(
  saveVersion: number,
  party: readonly Pokemon[],
  supplies: BagContents,
  stash: Stash,
): boolean {
  if (
    saveVersion > LAST_FREE_ROAM_SAVE_VERSION ||
    stash.listPokemon().length > 0 ||
    Object.keys(stash.listItems()).length > 0 ||
    (party.length === 0 && Object.keys(supplies).length === 0)
  ) {
    return false;
  }

  for (const pokemon of party) {
    stash.addPokemon(pokemon);
  }
  for (const [itemId, quantity] of Object.entries(supplies)) {
    stash.addItem(itemId, quantity);
  }
  return true;
}

/**
 * A save written before the partner had a place of its own may have laid the
 * secure container out with the partner in it. The partner is never in the
 * container now (`Stash.applyWipeLoss` keeps it by its own mark), so its seat
 * is taken out on load: it held nothing, and left there it would be a seat for
 * a piece that never comes. The partner loses nothing by it - it moved from
 * the container's squares to its own place - and the rest of the layout stays
 * exactly as the player left it.
 */
function partnerOutOfTheContainer(progress: RaidProgress, partnerId: string | null): RaidProgress {
  const arrangement = progress.secureArrangement;
  if (partnerId === null || !arrangement?.cargo.some((seat) => seat.cargoId === partnerId)) {
    return progress;
  }
  return {
    ...progress,
    secureArrangement: { ...arrangement, cargo: arrangement.cargo.filter((seat) => seat.cargoId !== partnerId) },
  };
}

/** A place this build has, or its first. */
function placeOf(upgradeId: string, place: number): number {
  const fixture = BASE_FIXTURES.find((each) => each.upgradeId === upgradeId);
  return fixture && Number.isInteger(place) && place >= 0 && place < fixture.places.length ? place : 0;
}

/** A save's places with one build's changed; its first place is written as nothing at all. */
function withFixturePlace(progress: RaidProgress, upgradeId: string, place: number): RaidProgress {
  const others = Object.fromEntries(Object.entries(progress.fixturePlaces ?? {}).filter(([id]) => id !== upgradeId));
  const fixturePlaces: FixturePlaces = place > 0 ? { ...others, [upgradeId]: place } : others;
  const rest: RaidProgress = { ...progress };
  delete (rest as { fixturePlaces?: FixturePlaces }).fixturePlaces;
  return Object.keys(fixturePlaces).length > 0 ? { ...rest, fixturePlaces } : rest;
}

/** The places a save has chosen, kept only for a build that has places and a place it has. */
function readFixturePlaces(value: unknown): { readonly fixturePlaces: FixturePlaces } | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const kept = Object.fromEntries(
    BASE_FIXTURES.flatMap((fixture) => {
      const index = value[fixture.upgradeId];
      return typeof index === 'number' && Number.isInteger(index) && index > 0 && index < fixture.places.length
        ? [[fixture.upgradeId, index] as const]
        : [];
    }),
  );
  return Object.keys(kept).length > 0 ? { fixturePlaces: kept } : undefined;
}

function deserializeRaidProgress(value: unknown): RaidProgress {
  if (!isRecord(value)) {
    return DEFAULT_RAID_PROGRESS;
  }

  const unlockedInsertions = (
    Array.isArray(value.unlockedInsertions)
      ? value.unlockedInsertions.filter((insertion): insertion is string => typeof insertion === 'string')
      : DEFAULT_RAID_PROGRESS.unlockedInsertions
  ).map((insertion) => RETIRED_INSERTIONS[insertion] ?? insertion);
  const savedContracts = Array.isArray(value.completedContracts)
    ? value.completedContracts.filter((id): id is string => typeof id === 'string')
    : [];
  // A save written before contracts were a list still records the first one as
  // a flag, so a player who banked it keeps its reward and is offered the next
  // contract rather than being asked to recover the field kit twice.
  const firstContractExtracted =
    value.firstContractExtracted === true || savedContracts.includes(FIRST_CONTRACT_ID);
  const completedContracts = [
    ...new Set([...(firstContractExtracted ? [FIRST_CONTRACT_ID] : []), ...savedContracts]),
  ];
  // Only upgrades the ladder still knows are kept, once each: an id nothing
  // derives an effect from is not an upgrade, and a duplicate must not be able
  // to count a locker twice.
  //
  // `outfitterUpgrades` is what this list was called before the base's four
  // people had names, and a save written then is still holding it under that
  // key. A field is wire format rather than a name anybody reads, so it is
  // read here and never written: dropping it would have silently un-built
  // every rung somebody had paid for. `SaveManager.test.ts` pins it.
  const savedUpgrades = Array.isArray(value.workshopUpgrades)
    ? value.workshopUpgrades
    : Array.isArray(value.outfitterUpgrades)
      ? value.outfitterUpgrades
      : [];
  const workshopUpgrades = [
    ...new Set(
      savedUpgrades.filter(
        (id): id is string => typeof id === 'string' && getWorkshopUpgrade(id) !== undefined,
      ),
    ),
  ];
  return {
    firstContractExtracted,
    completedContracts,
    // Saves written before gates and drop-in points existed have beaten no boss
    // and reached nowhere, which is exactly what a missing list reads as.
    defeatedBosses: uniqueStrings(value.defeatedBosses),
    openedGates: uniqueStrings(value.openedGates),
    trainersPaid: uniqueStrings(value.trainersPaid),
    reachedInsertions: uniqueStrings(value.reachedInsertions),
    workshopUpgrades,
    // Saves written before gifts existed have received none.
    giftsReceived: uniqueStrings(value.giftsReceived),
    ...(readFixturePlaces(value.fixturePlaces) ?? {}),
    ...(Array.isArray(value.guardHoardsBanked) ? { guardHoardsBanked: uniqueStrings(value.guardHoardsBanked) } : {}),
    ...(value.battleLessonGiven === true ? { battleLessonGiven: true } : {}),
    ...(value.arenaIntroSeen === true ? { arenaIntroSeen: true } : {}),
    ...(value.rivalWentIn === true ? { rivalWentIn: true } : {}),
    ...(readGiftUntold(value.giftUntold) ?? {}),
    ...(readJobGiven(value.jobGiven) === undefined ? {} : { jobGiven: readJobGiven(value.jobGiven) }),
    ...(typeof value.workshopShown === 'boolean' ? { workshopShown: value.workshopShown } : {}),
    ...(value.brocksCrateOpened === true ? { brocksCrateOpened: true } : {}),
    ...(Array.isArray(value.filmsSeen) ? { filmsSeen: uniqueStrings(value.filmsSeen) } : {}),
    ...(readLandings(value.landings) ?? {}),
    ...(readMomentsSeen(value.momentsSeen) ?? {}),
    ...(readRaces(value.races) ?? {}),
    ...(readPit(value.pit) ?? {}),
    ...(value.bouts === undefined ? {} : { bouts: readBouts(value.bouts) }),
    ...(value.dojo === undefined ? {} : { dojo: readDojoRecord(value.dojo) }),
    ...(readBoutUnderWay(value.boutUnderWay) === undefined ? {} : { boutUnderWay: readBoutUnderWay(value.boutUnderWay) }),
    ...(Array.isArray(value.gymsMet) ? { gymsMet: uniqueStrings(value.gymsMet).filter((id) => gymOf(id) !== undefined) } : {}),
    ...(Array.isArray(value.huntersMet) ? { huntersMet: uniqueStrings(value.huntersMet).filter((id) => EVERY_HUNTER.some((rival) => rival.id === id)) } : {}),
    ...(value.raidMemory === undefined ? {} : { raidMemory: readRaidMemory(value.raidMemory) }),
    ...(Array.isArray(value.stayingAway) ? { stayingAway: uniqueStrings(value.stayingAway).slice(0, STAYING_AWAY_MOST) } : {}),
    ...(readRaidLog(value.raidLog) === undefined ? {} : { raidLog: readRaidLog(value.raidLog) }),
    ...(typeof value.welcomedHomeFrom === 'string' ? { welcomedHomeFrom: value.welcomedHomeFrom } : {}),
    ...(taleToldFrom(value.arenaTaleTold) === undefined ? {} : { arenaTaleTold: taleToldFrom(value.arenaTaleTold) }),
    ...(Number.isInteger(value.nameLaterAt) && (value.nameLaterAt as number) >= 0 ? { nameLaterAt: value.nameLaterAt as number } : {}),
    ...(Array.isArray(value.firstWordsHeard)
      ? { firstWordsHeard: uniqueStrings(value.firstWordsHeard).filter(isFirstWordsId) }
      : {}),
    ...(Array.isArray(value.keysLearned)
      ? { keysLearned: uniqueStrings(value.keysLearned).filter(isLearnableKey) }
      : {}),
    ...(Array.isArray(value.pokedexOwned) ? { pokedexOwned: tidyDexIds(value.pokedexOwned) } : {}),
    ...readLegendMisses(value.legendMisses),
    ...(Array.isArray(value.pokedexSeen) ? { pokedexSeen: tidyDexIds(value.pokedexSeen) } : {}),
    ...(Array.isArray(value.pokedexShiny) ? { pokedexShiny: tidyDexIds(value.pokedexShiny) } : {}),
    ...(Array.isArray(value.harbourCatches) ? { harbourCatches: tidyDexIds(value.harbourCatches) } : {}),
    ...(Array.isArray(value.secretsFound) ? { secretsFound: uniqueStrings(value.secretsFound) } : {}),
    ...(Array.isArray(value.rumoursHeard)
      ? { rumoursHeard: uniqueStrings(value.rumoursHeard).filter(isRumourId) }
      : {}),
    ...(readFossil(value.fossil) ? { fossil: readFossil(value.fossil) } : {}),
    ...(Array.isArray(value.tradesMade) ? { tradesMade: clampTradesMade(value.tradesMade) } : {}),
    ...(readTreasureHunt(value.treasureHunt) ? { treasureHunt: readTreasureHunt(value.treasureHunt) } : {}),
    ...(readGameCorner(value.gameCorner) ? { gameCorner: readGameCorner(value.gameCorner) } : {}),
    ...(readDerbyCleared(value.derbyCleared) ? { derbyCleared: readDerbyCleared(value.derbyCleared) } : {}),
    ...(readLook(value.look) ? { look: readLook(value.look) as DressedLook } : {}),
    ...(Array.isArray(value.wardrobe) ? { wardrobe: uniqueStrings(value.wardrobe).filter(isWearableId) } : {}),
    ...(Array.isArray(value.honoursHidden) && readHonours(uniqueStrings(value.honoursHidden)).length > 0
      ? { honoursHidden: readHonours(uniqueStrings(value.honoursHidden)) }
      : {}),
    ...(Array.isArray(value.errands) ? { errands: clampErrandRecords(value.errands) } : {}),
    ...(Array.isArray(value.pokedexRewards)
      ? {
          pokedexRewards: tidyDexIds(value.pokedexRewards).filter((kinds) => pokedexMilestone(kinds) !== undefined),
        }
      : {}),
    // A save written before the standing board has banked none of it.
    standingContractsBanked:
      typeof value.standingContractsBanked === 'number' &&
      Number.isSafeInteger(value.standingContractsBanked) &&
      value.standingContractsBanked > 0
        ? value.standingContractsBanked
        : 0,
    // Absent on every save written before Bill tied up, which reads as
    // nothing spent and nothing bartered - so such a save simply meets him as a
    // stranger who has banked whatever it banked.
    traderMoneySpent: clampTraderCount(value.traderMoneySpent ?? value.traderScripSpent),
    traderBarters: clampTraderBarters(value.traderBarters),
    traderCabinet: clampCabinet(value.traderCabinet),
    // A save written before the container filled itself has no preference, and
    // the default is exactly what such a player wants: lead with the Pokemon.
    securePreference: readSecurePreference(value.securePreference),
    ...(value.lastBench === undefined ? {} : { lastBench: uniqueStrings(value.lastBench) }),
    ...(value.benchKnown === undefined ? {} : { benchKnown: uniqueStrings(value.benchKnown) }),
    ...readPackChosen(value),
    ...(value.packLeftOut === undefined ? {} : { packLeftOut: uniqueStrings(value.packLeftOut).map(currentItemId) }),
    ...(value.packFilled === undefined ? {} : { packFilled: bagContents(value.packFilled) }),
    ...(typeof value.packWorn === 'string' ? { packWorn: currentItemId(value.packWorn) } : {}),
    ...(value.garden === undefined ? {} : { garden: uniqueStrings(value.garden) }),
    ...(Number.isInteger(value.shortRaids) && (value.shortRaids as number) > 0 ? { shortRaids: value.shortRaids as number } : {}),
    ...readCloud(value.cloudEarned, value.cloudLifted),
    ...(readLostHaul(value.lostHaul) ? { lostHaul: readLostHaul(value.lostHaul) } : {}),
    packArrangement: readArrangement(value.packArrangement),
    secureArrangement: readArrangement(value.secureArrangement),
    ...(Array.isArray(value.homeLayout) ? { homeLayout: readHomeLayout(value.homeLayout) } : {}),
    // A save written before the record was kept has been nowhere, which is
    // what an empty record says: the drop-in screen reads that as "you have
    // not been here" rather than as a raid that went badly.
    raidRecord: clampRaidRecord(value.raidRecord),
    surveyed: clampSurvey(value.surveyed),
    // Read off the survey on a save written before the steps were kept, so a
    // player who has walked half the vale does not open THE MAP on fog.
    trodden: value.trodden === undefined ? troddenFromSurvey(clampSurvey(value.surveyed)) : clampSurvey(value.trodden),
    placesOnMap: clampPlacesOnMap(value.placesOnMap),
    // The starting area is never lost, so a save written before Floodplain Relay
    // became the first raid still opens on an insertion the player can use, and
    // a save that already banked the contract gets every level the contract now
    // pays out rather than only the ones that existed when it was written.
    unlockedInsertions: [
      ...new Set([
        'floodplain-relay',
        ...unlockedInsertions,
        ...(firstContractExtracted ? CONTRACT_REWARD_INSERTIONS : []),
      ]),
    ],
  };
}

/** What has gone over the rail, or nothing if what is stored is not that. */
function readPit(value: unknown): { readonly pit: PitRecord } | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { fed, taken } = value as Record<string, unknown>;
  return Number.isInteger(fed) && (fed as number) >= 0 && Number.isInteger(taken) && (taken as number) >= 0
    ? { pit: { fed: fed as number, taken: taken as number } }
    : null;
}

/** Only courses that still exist, with whole counts and a sane time. */
function readRaces(value: unknown): { readonly races: Readonly<Record<string, RaceRecord>> } | null {
  if (!isRecord(value)) {
    return null;
  }
  const whole = (count: unknown): number => (Number.isInteger(count) && (count as number) > 0 ? (count as number) : 0);
  const races: Record<string, RaceRecord> = {};
  for (const [id, held] of Object.entries(value)) {
    if (!courseById(id) || !isRecord(held)) {
      continue;
    }
    const best = held.bestMs;
    const medal = held.medal;
    races[id] = {
      runs: whole(held.runs),
      wins: whole(held.wins),
      ...(typeof best === 'number' && Number.isFinite(best) && best > 0 ? { bestMs: Math.round(best) } : {}),
      ...(medal === 'gold' || medal === 'silver' || medal === 'bronze' ? { medal } : {}),
      ...(typeof held.purseDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(held.purseDay) ? { purseDay: held.purseDay } : {}),
      ...(held.trophy === true ? { trophy: true as const } : {}),
      ...(readTrail(held.ghost) ? { ghost: readTrail(held.ghost) } : {}),
      ...(held.perfect === true ? { perfect: true as const } : {}),
      ...(held.perfectTrophy === true ? { perfectTrophy: true as const } : {}),
    };
  }
  return Object.keys(races).length > 0 ? { races } : null;
}

function readGiftUntold(value: unknown): { readonly giftUntold: GiftUntold } | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { errand, as } = value as Record<string, unknown>;
  if (typeof errand !== 'string' || getErrand(errand) === undefined) {
    return null;
  }
  return { giftUntold: { errand, ...(as === 'held' || as === 'swapped' ? { as } : {}) } };
}

function readMomentsSeen(value: unknown): { readonly momentsSeen: MomentsSeen } | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const held = value as Record<string, unknown>;
  const seen = [...CAMERA_MOMENTS, ...FIRST_SIGHTS].flatMap((moment) => (Number.isInteger(held[moment]) && (held[moment] as number) > 0 ? [[moment, held[moment]] as const] : []));
  return seen.length > 0 ? { momentsSeen: Object.fromEntries(seen) } : null;
}

function readLandings(value: unknown): { readonly landings: LandingRecord } | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { streak, best } = value as Record<string, unknown>;
  const whole = (count: unknown): count is number => Number.isInteger(count) && (count as number) >= 0;
  return whole(streak) && whole(best) ? { landings: { streak, best: Math.max(streak, best) } } : null;
}

/** Only whole, non-negative counts, on maps that still exist. */
function clampRaidRecord(value: unknown): Readonly<Record<string, MapRaidRecord>> {
  if (!isRecord(value)) {
    return {};
  }
  const count = (entry: unknown): number =>
    typeof entry === 'number' && Number.isSafeInteger(entry) && entry > 0 ? entry : 0;
  const record: Record<string, MapRaidRecord> = {};
  for (const [mapId, held] of Object.entries(value)) {
    if (!isWorldMapId(mapId) || !isRecord(held)) {
      continue;
    }
    record[mapId] = {
      deployed: count(held.deployed),
      extracted: count(held.extracted),
      wiped: count(held.wiped),
    };
  }
  return record;
}

/** The places on THE MAP, by map: names only, each once, on a map the game still has. */
function clampPlacesOnMap(value: unknown): Record<string, string[]> {
  if (!isRecord(value)) {
    return {};
  }
  const places: Record<string, string[]> = {};
  for (const [mapId, held] of Object.entries(value)) {
    if (isWorldMapId(mapId)) {
      places[mapId] = uniqueStrings(held);
    }
  }
  return places;
}

/**
 * A survey is only ever read back through `world/survey.ts`, which clips it to
 * the map as it is drawn today, so all that is checked here is its shape.
 */
function clampSurvey(value: unknown): SurveyRecord {
  if (!isRecord(value)) {
    return {};
  }
  const record: Record<string, { width: number; tiles: string }> = {};
  for (const [mapId, held] of Object.entries(value)) {
    if (
      !isWorldMapId(mapId) ||
      !isRecord(held) ||
      typeof held.width !== 'number' ||
      !Number.isSafeInteger(held.width) ||
      held.width <= 0 ||
      typeof held.tiles !== 'string'
    ) {
      continue;
    }
    record[mapId] = { width: held.width, tiles: held.tiles };
  }
  return record;
}

function uniqueStrings(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((entry): entry is string => typeof entry === 'string'))]
    : [];
}

/**
 * A copy of a Pokemon made the way the save makes one, so nothing the copy is
 * put through can reach the original: the Day-Care shows a Pokemon grown by
 * the raids it has been away for without growing the one it is keeping.
 */
export function copyPokemon(pokemon: Pokemon): Pokemon {
  const copy = deserializePokemon(serializePokemon(pokemon));
  if (!copy) {
    throw new Error(`${pokemon.name} could not be copied.`);
  }
  return copy;
}

export function serializePokemon(pokemon: Pokemon): SavedPokemon {
  return {
    speciesId: pokemon.base.id,
    level: pokemon.level,
    currentHp: pokemon.currentHp,
    xp: getPokemonXp(pokemon),
    moves: pokemon.moves.map((move) => move.base.name),
    pendingMoves: pokemon.pendingMoves.map((move) => move.name),
    primaryStatus: pokemon.primaryStatus,
    ...(pokemon.primaryStatus === 'sleep' && pokemon.sleepTurns > 0 ? { sleepTurns: pokemon.sleepTurns } : {}),
    heldItemId: pokemon.heldItemId,
    ...(pokemon.shiny ? { shiny: true } : {}),
    ...(pokemon.nickname === null ? {} : { nickname: pokemon.nickname }),
    ...(pokemon.fromSecret === null ? {} : { fromSecret: pokemon.fromSecret }),
  };
}

export function deserializePokemon(value: unknown, saveVersion = SAVE_VERSION): Pokemon | null {
  if (!isRecord(value) || typeof value.speciesId !== 'string' || !isPositiveInteger(value.level)) {
    return null;
  }

  const species = getSpeciesById(value.speciesId);
  if (!species) {
    return null;
  }

  const pokemon = new Pokemon(species, value.level);
  pokemon.currentHp = clampInteger(value.currentHp, 0, pokemon.maxHp, pokemon.maxHp);
  // A status the Pokemon's own types now refuse is not carried in: a save
  // written before generation III's type immunities could hold a burned
  // Charmeleon or a poisoned Venusaur, which the rules say cannot exist, and
  // carried in it went on burning every turn (playtest 21).
  const savedStatus = isPrimaryStatus(value.primaryStatus) ? value.primaryStatus : null;
  pokemon.primaryStatus =
    savedStatus !== null && typeRefusesStatus(savedStatus, pokemonTypes(pokemon)) ? null : savedStatus;
  // FireRed's counter is two to five, so anything else is not a sleep it wrote.
  pokemon.sleepTurns = pokemon.primaryStatus === 'sleep' ? clampInteger(value.sleepTurns, 0, 5, 0) : 0;
  pokemon.giveHeldItem(typeof value.heldItemId === 'string' ? value.heldItemId : null);
  pokemon.shiny = value.shiny === true;
  // Read through the same rule a name is typed through, so a hand-edited save
  // cannot carry markup or an eleventh character onto a screen.
  pokemon.giveNickname(typeof value.nickname === 'string' ? value.nickname : null);
  pokemon.fromSecret = typeof value.fromSecret === 'string' && value.fromSecret.length > 0 ? value.fromSecret : null;

  if (Array.isArray(value.moves)) {
    // Learnsets and machines across the whole line, through the same lookup
    // `restoreMoveset` uses (see `knowableMoves`).
    const movesByName = knowableMoves(species);
    const savedMoves = value.moves
      .filter((move): move is string => typeof move === 'string')
      .map((name) => movesByName.get(name))
      .filter((move): move is NonNullable<typeof move> => move !== undefined)
      .slice(0, 4);
    reconcileLegacyBulbasaurMoves(species.id, savedMoves, saveVersion);
    if (savedMoves.length > 0) {
      pokemon.moves.splice(0, pokemon.moves.length, ...savedMoves.map((move) => new Move(move)));
    }
  }

  if (Array.isArray(value.pendingMoves)) {
    pokemon.restoreMoveset(
      pokemon.moves.map((move) => move.base.name),
      value.pendingMoves.filter((name): name is string => typeof name === 'string'),
    );
  }

  // Experience is held to the saved level's own span on the species' curve.
  // Floored at the level's total rather than at zero: a save written before XP
  // was recorded has a level and no XP, and reading that as "level 5 with 0 XP"
  // would make the next level cost the whole curve from scratch - so a
  // returning player would be charged twice for progress they had already
  // made. And below the next level's total, because the level is what was
  // saved and a total can only pass it by being read on the wrong curve.
  const curve = pokemon.base.growthRate;
  const start = experienceForLevel(pokemon.level, curve);
  const end = Math.max(start, experienceForLevel(pokemon.level + 1, curve) - 1);
  const saved = clampInteger(value.xp, 0, Number.MAX_SAFE_INTEGER, 0);
  const xp =
    saveVersion <= LAST_CUBIC_EXPERIENCE_SAVE_VERSION
      ? experienceOnFireRedCurve(saved, pokemon.level, curve)
      : saved;
  setPokemonXp(pokemon, Math.min(end, Math.max(start, xp)));
  return pokemon;
}

function serializeStash(stash: Stash): SavedStash {
  return {
    pokemon: stash.listPokemon().map(({ id, pokemon }) => ({ id, pokemon: serializePokemon(pokemon) })),
    items: stash.listItems(),
    partnerId: stash.partnerId(),
    dayCare: serializeDayCare(stash.dayCare()),
  };
}

function serializeDayCare(stay: DayCareStay | null): SavedDayCareStay | null {
  return stay === null
    ? null
    : { id: stay.id, pokemon: serializePokemon(stay.pokemon), leftAfterRaids: stay.leftAfterRaids };
}

/** A stay read back, or null for anything that is not one: nobody is invented. */
function deserializeDayCare(value: unknown, saveVersion: number): DayCareStay | null {
  if (!isRecord(value)) {
    return null;
  }
  const stored = deserializeStashedPokemon(value, saveVersion);
  if (!stored) {
    return null;
  }
  const raids = typeof value.leftAfterRaids === 'number' && Number.isFinite(value.leftAfterRaids)
    ? Math.max(0, Math.floor(value.leftAfterRaids))
    : 0;
  return { id: stored.id, pokemon: stored.pokemon, leftAfterRaids: raids };
}

function deserializeBoxes(value: unknown): StashBox[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry) => ({
      name: typeof entry.name === 'string' ? entry.name : '',
      pokemonIds: Array.isArray(entry.pokemonIds)
        ? entry.pokemonIds.filter((id): id is string => typeof id === 'string')
        : [],
    }));
}

function deserializeStash(value: unknown, saveVersion: number): Stash {
  if (!isRecord(value)) {
    return new Stash();
  }

  if (saveVersion === 1) {
    const pokemon = Array.isArray(value.pokemon)
      ? value.pokemon
          .map((entry, index) => {
            const restored = deserializePokemon(entry, saveVersion);
            return restored ? { id: `legacy-${index + 1}`, pokemon: restored } : null;
          })
          .filter((entry): entry is { id: string; pokemon: Pokemon } => entry !== null)
      : [];
    return new Stash({ pokemon, items: stringArrayToBagContents(value.items) });
  }

  const pokemon = Array.isArray(value.pokemon)
    ? value.pokemon
        .map((entry) => deserializeStashedPokemon(entry, saveVersion))
        .filter((entry): entry is { id: string; pokemon: Pokemon } => entry !== null)
    : [];
  return new Stash({
    pokemon,
    items: bagContents(value.items),
    boxes: deserializeBoxes(value.boxes),
    // A save written before the partner was recorded has none here, and
    // `deserializeGame` settles it, because only it knows the starter's line.
    partnerId: typeof value.partnerId === 'string' ? value.partnerId : null,
    dayCare: deserializeDayCare(value.dayCare, saveVersion),
  });
}

/**
 * Which stored Pokemon a save written before the partner was recorded meant
 * by it: the strongest of the starter's line, evolved or not, first kept on a
 * tie. A save cannot say whether that Pokemon is the original or a re-issue,
 * so the old save is given the benefit of the doubt - its oldest friend walks
 * with it - rather than being told it lost one it may never have lost.
 */
function inferPartnerId(stash: Stash, starterSpeciesId: StarterSpeciesId | null): string | null {
  if (starterSpeciesId === null) {
    return null;
  }
  const line = new Set(evolutionFamily(starterSpeciesId).map((species) => species.id));
  const candidates = stash.listPokemon().filter(({ pokemon }) => line.has(pokemon.base.id));
  const strongest = candidates.reduce<(typeof candidates)[number] | undefined>(
    (best, entry) => (best === undefined || entry.pokemon.experience > best.pokemon.experience ? entry : best),
    undefined,
  );
  return strongest?.id ?? null;
}

/**
 * The stored game's Pokémon of a kind this game cannot read, carried into the
 * game being written exactly as they were stored.
 *
 * A save is wire format, and accepting one is a promise to honour everything in
 * it: a species the game does not know (one renamed, or one from a build with
 * more of the roster) cannot be loaded, but writing the game back over it used
 * to destroy it without a word (the characters bug hunt, 11 Nov 2026). It
 * waits in the file instead, out of every box and every raid - nothing can
 * deploy, trade or lose a kind it cannot play - for a build that knows it.
 * Only a well-formed entry of an unknown species is kept, never one the game
 * being written already holds by id, and a new game from the title clears the
 * file first, so it starts clean.
 */
function keepUnreadPokemon(data: SaveData, stored: unknown): SaveData {
  if (!isRecord(stored) || !isRecord(stored.stash) || !Array.isArray(stored.stash.pokemon)) {
    return data;
  }
  const written = new Set(data.stash.pokemon.map(({ id }) => id));
  const unread = stored.stash.pokemon.filter(
    (entry): entry is SavedStashedPokemon =>
      isRecord(entry) &&
      typeof entry.id === 'string' &&
      entry.id.length > 0 &&
      !written.has(entry.id) &&
      isRecord(entry.pokemon) &&
      typeof entry.pokemon.speciesId === 'string' &&
      getSpeciesById(entry.pokemon.speciesId) === undefined,
  );
  return unread.length === 0 ? data : { ...data, stash: { ...data.stash, pokemon: [...data.stash.pokemon, ...unread] } };
}

function deserializeStashedPokemon(
  value: unknown,
  saveVersion: number,
): { id: string; pokemon: Pokemon } | null {
  if (!isRecord(value) || typeof value.id !== 'string' || value.id.length === 0) {
    return null;
  }
  const pokemon = deserializePokemon(value.pokemon, saveVersion);
  return pokemon ? { id: value.id, pokemon } : null;
}

/**
 * Version 4 and earlier could persist Bulbasaur without its required level-1
 * Tackle. Add only that omitted move, leaving all legitimate saved moves and
 * any full custom moveset untouched.
 */
function reconcileLegacyBulbasaurMoves(
  speciesId: string,
  moves: MoveBase[],
  saveVersion: number,
): void {
  if (
    saveVersion > LAST_MISSING_TACKLE_SAVE_VERSION ||
    speciesId !== 'bulbasaur' ||
    moves.length >= 4
  ) {
    return;
  }

  const tackle = getSpeciesById('bulbasaur')?.learnset.find(
    ({ level, move }) => level === 1 && move.name === 'Tackle',
  )?.move;
  if (tackle && !moves.some((move) => move.name === tackle.name)) {
    moves.unshift(tackle);
  }
}

function deserializeStarterSpeciesId(value: unknown): StarterSpeciesId | null {
  if (value === null) {
    return null;
  }
  return typeof value === 'string' && isStarterSpeciesId(value) ? value : null;
}

function inferStarterSpeciesId(stash: Stash | undefined): StarterSpeciesId | null {
  const speciesId = stash?.listPokemon().find(({ pokemon }) => isStarterSpeciesId(pokemon.base.id))?.pokemon.base.id;
  return speciesId && isStarterSpeciesId(speciesId) ? speciesId : null;
}

function isStarterSpeciesId(value: string): value is StarterSpeciesId {
  return value === 'bulbasaur' || value === 'charmander' || value === 'squirtle';
}

/**
 * A total written on the old level-cubed curve, moved onto a species' own
 * FireRed curve without moving its level: the share of the way from this level
 * to the next stays the share it was.
 */
function experienceOnFireRedCurve(saved: number, level: number, curve: GrowthRate): number {
  const oldStart = experienceForLevel(level);
  const oldSpan = experienceForLevel(level + 1) - oldStart;
  const share = oldSpan > 0 ? Math.min(1, Math.max(0, (saved - oldStart) / oldSpan)) : 0;
  const start = experienceForLevel(level, curve);
  return start + Math.floor(share * (experienceForLevel(level + 1, curve) - start));
}

/** A Pokemon's one or two types, as the type immunities read them. */
function pokemonTypes(pokemon: Pokemon): readonly PokemonType[] {
  return [pokemon.base.primaryType, ...(pokemon.base.secondaryType ? [pokemon.base.secondaryType] : [])];
}

function getPokemonXp(pokemon: Pokemon): number {
  const value = pokemon.experience;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function setPokemonXp(pokemon: Pokemon, xp: number): void {
  pokemon.experience = xp;
}

function getBrowserStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}


function isGridPosition(value: unknown): value is GridPosition {
  return (
    isRecord(value) &&
    isNonNegativeInteger(value.x) &&
    isNonNegativeInteger(value.y)
  );
}

function isPrimaryStatus(value: unknown): value is PrimaryStatus | null {
  return value === null || (typeof value === 'string' && PRIMARY_STATUSES.has(value as PrimaryStatus));
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function clampInteger(value: unknown, minimum: number, maximum: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(maximum, Math.max(minimum, Math.floor(value)));
}

function stringArray(value: unknown): readonly string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

/**
 * The counts the player set in the pack (`RaidProgress.lastPackChosen`). A
 * save written before 12 Dec 2026 has only `lastPack`, which kept the whole
 * pack as it went down, and nothing in it tells the default's counts from the
 * player's: kept whole, a pack the default filled from a short chest stayed
 * lean for good, one Poke Ball raid after raid with five in the chest (the
 * old-saves bug hunt of 15 Dec 2026, F1). So of that record only the kinds the
 * default never packs are kept - those were the player's - and the medicine and
 * balls are left to the default, which packs as much as the chest now holds.
 * The cost: a count of medicine or balls set by hand before then is the
 * default's for one loadout, and set again at the rack. It is never written
 * back under `lastPack`, so this happens once.
 */
function readPackChosen(value: Record<string, unknown>): { readonly lastPackChosen?: BagContents } {
  if (value.lastPackChosen !== undefined) {
    return { lastPackChosen: bagContents(value.lastPackChosen) };
  }
  if (value.lastPack === undefined) {
    return {};
  }
  return {
    lastPackChosen: Object.fromEntries(
      Object.entries(bagContents(value.lastPack)).filter(([itemId]) => !isPackedByDefault(itemId)),
    ),
  };
}

function bagContents(value: unknown): BagContents {
  if (!isRecord(value)) {
    return {};
  }

  const contents: Record<string, number> = {};
  for (const [itemId, quantity] of Object.entries(value)) {
    if (typeof quantity === 'number' && Number.isInteger(quantity) && quantity > 0) {
      // Read under the name the item goes by now, so a save written before a
      // rename keeps what it held - `scrip` is the Pokedollars.
      const current = currentItemId(itemId);
      contents[current] = (contents[current] ?? 0) + quantity;
    }
  }
  return contents;
}

function sameContents(first: BagContents, second: BagContents): boolean {
  return Object.keys(first).length === Object.keys(second).length && Object.entries(second).every(([itemId, quantity]) => first[itemId] === quantity);
}

function addBagContents(first: BagContents, second: BagContents): BagContents {
  const contents: Record<string, number> = { ...first };
  for (const [itemId, quantity] of Object.entries(second)) {
    contents[itemId] = (contents[itemId] ?? 0) + quantity;
  }
  return contents;
}

function stringArrayToBagContents(value: unknown): BagContents {
  const contents: Record<string, number> = {};
  for (const itemId of stringArray(value).map(currentItemId)) {
    contents[itemId] = (contents[itemId] ?? 0) + 1;
  }
  return contents;
}


/** The result of one deal across the counter, in the one line the lobby prints. */
export interface TraderPurchaseResult {
  readonly ok: boolean;
  readonly message: string;
  readonly saved: boolean;
}

/**
 * Bill's view of one loaded save. It is a function rather than a field
 * so it is always read off the save that is about to be written, never off a
 * snapshot the lobby happens to be holding.
 */
export function traderCounterFor(game: RestoredGame): TraderCounter {
  return {
    stash: game.stash,
    progress: traderProgressOf(game.raidProgress),
    rationUsed: clampTraderCount(game.traderRationUsed),
    berthPaid: game.traderBerthPaid,
  };
}

/** The part of a save's raid progress Bill reads standing off. */
export function traderProgressOf(raidProgress: RaidProgress): TraderProgress {
  return {
    completedContracts: raidProgress.completedContracts,
    standingContractsBanked: raidProgress.standingContractsBanked,
    defeatedBosses: raidProgress.defeatedBosses,
    traderMoneySpent: clampTraderCount(raidProgress.traderMoneySpent),
    traderBarters: clampTraderBarters(raidProgress.traderBarters),
  };
}

/** A free-heal day as a save may hold it (`healDayOf`), or undefined for anything else. */
function readHealDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
