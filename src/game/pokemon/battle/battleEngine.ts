import { foeCannotFaint, playerCannotFaint } from '../../dev/playtestMode';
import type { AbilityEffectKind, AbsorbedOutcome } from '../AbilityBase';
import type { MoveBase, NormalizedMoveEffects, NormalizedSecondaryEffect } from '../MoveBase';
import { MoveCategory, MoveCharge, MoveTarget, targetsTheOtherSide } from '../MoveBase';
import type { Pokemon } from '../Pokemon';
import { PokemonType } from '../PokemonType';
import {
  type AbilityCarrier,
  abilityLabel,
  absorbedHeal,
  absorbs,
  accuracyMultiplier,
  blocksBoost,
  blocksCondition,
  blocksRecoil,
  blocksSecondaries,
  contactStatus,
  curesOnSwitchOut,
  drainBackfires,
  extraPpCost,
  incomingAccuracyMultiplier,
  reflectsStatus,
  secondaryChance,
  sendOutBoosts,
  shedsStatus,
  shelteredFromWeather,
  sleepTurnsPerTurn,
  speedMultiplier,
  suppressesWeather,
} from './abilityHooks';
import {
  calculateDamage,
  confusionSelfHitDamage,
  type DamageAbilities,
  type RandomSource,
} from './damage';
import {
  berryBite,
  type BerryMoment,
  endOfTurnHeal,
  gearLabel,
  rollsFirstStrike,
  survivesKnockout,
} from './heldItems';
import { withPower } from '../movePower';
import { STRUGGLE } from '../moves';
import {
  PrimaryStatus,
  type PrimaryStatus as PrimaryStatusType,
  type StatusName,
  typeRefusesStatus,
} from './status';
import { getTypeEffectiveness } from './typeChart';
import { chooseTrainerMove, drawMove, isUselessMove, movesWorthATurn, type TrainerAi, type TrainerMoveChoice } from './trainerAi';
import type { TrainerFrontPicId } from './trainerFrontPics';
import { WEATHER_MOVE_TURNS, WeatherId, weatherChipDamage } from './weather';
import {
  applyStatBoost,
  createStatStages,
  getStagedStat,
  stagedAccuracy,
  STAT_STAGE_LIMIT,
  type StageStat,
  type StatBoost,
  type StatStages,
} from './statStages';

export interface BattleMove {
  readonly base: MoveBase;
  readonly pp: number;
}

/** Which team a Pokemon is fighting for. */
export type BattleSide = 'player' | 'enemy';

/**
 * How many Pokemon a side may have on the field at once.
 *
 * Two, because this game is generation III and generation III's multi battle is
 * the double battle: triples and rotations are generation V. The tutorial's
 * `TrainerController.battleUnitCount` is a bare int with no ceiling; here the
 * number has a reason, so it has a name and a cap.
 */
export const SLOTS_PER_SIDE = 2;

/**
 * One place on the field. `side` is whose it is and `slot` is which of that
 * side's two, and every rule in this engine that used to say `'player'` now
 * says `{ side: 'player', slot: 0 }` instead.
 *
 * A slot is addressed rather than held in an array because a slot is a *place*:
 * it can be full, empty, or holding somebody who has fainted and is waiting to
 * be carried off, and those are three different things. `unitAt` answers what
 * is standing there and `isEngaged` whether it can still fight.
 */
export interface SlotRef {
  readonly side: BattleSide;
  readonly slot: number;
}

export const slotRef = (side: BattleSide, slot = 0): SlotRef => ({ side, slot });

/** The slot every single battle is fought in, on either side. */
export const leadOf = (side: BattleSide): SlotRef => slotRef(side, 0);

export const sameSlot = (left: SlotRef, right: SlotRef): boolean =>
  left.side === right.side && left.slot === right.slot;

export const opposing = (side: BattleSide): BattleSide =>
  side === 'player' ? 'enemy' : 'player';

/**
 * How a slot is written into an event: by number, and not at all when it is the
 * lead.
 *
 * Every event's `slot` is optional and absent means slot 0, so a single battle
 * emits exactly the events it emitted before there were slots - which is the
 * one thing a change this wide has to be able to show rather than claim. The
 * engine's own test file was not touched to make this pass.
 */
const inSlot = (ref: SlotRef): { readonly slot?: number } =>
  ref.slot === 0 ? {} : { slot: ref.slot };

/** The same, for the target side of a hit. */
const atSlot = (ref: SlotRef): { readonly targetSlot?: number } =>
  ref.slot === 0 ? {} : { targetSlot: ref.slot };

export interface BattleCombatant {
  readonly pokemon: Pokemon;
  readonly currentHp: number;
  readonly moves: readonly BattleMove[];
  readonly primaryStatus: PrimaryStatusType | null;
  readonly sleepTurns: number;
  readonly confusionTurns: number;
  readonly statStages: StatStages;
  /**
   * Whether the gear this Pokemon carries has already done its one thing in this
   * battle - a Focus Band that has taken its blow.
   *
   * *Which* item is held is not copied here: it is read through to
   * `pokemon.heldItemId`, so the fight can never disagree with the party about
   * what is being carried, the way a copied move list used to disagree after a
   * level-up. What belongs to the fight is only this flag, and it resets when the
   * Pokemon is sent out, exactly as sleep turns and stat stages do.
   */
  readonly heldItemSpent: boolean;
  /**
   * Whether this Pokemon's ability has done its one thing in this battle. Flash
   * Fire is the only thing that sets it - the fire it swallowed is what powers
   * its own from then on - and, exactly as with `heldItemSpent`, *which*
   * ability is carried is never copied here but read through to the species.
   */
  readonly abilityCharged: boolean;
  /**
   * Whether this ability has already introduced itself in the log.
   *
   * An ability that changes a number every turn - a pinch boost, Compound Eyes,
   * Thick Fat, armour turning a critical aside - says so once and then stays
   * quiet, because the player has to be able to learn what their ability does
   * by playing and a line every turn is not a lesson, it is noise. Everything
   * discrete is said each time it happens.
   */
  readonly abilityAnnounced: boolean;
  /**
   * Set by whoever moved first this turn, read and spent by whoever moves
   * second. It is cleared at the top of every turn for both sides, which is
   * what makes "a flinch only works if you were faster" true by construction
   * rather than by a check.
   */
  readonly flinching: boolean;
  /**
   * A move that has taken this combatant's next action away from it: a charge
   * turn that must land, or a recharge that must be sat out. It survives into
   * the next turn, which is the one thing `applyMove` could not do - an action
   * used to be resolved entirely inside one call.
   */
  readonly pendingMove: PendingMove | null;
  /**
   * Who planted a Leech Seed on this Pokemon, by the *place* they stood in, or
   * null when it is not seeded. FireRed keeps the seeder's battler position
   * (`STATUS3_LEECHSEED_BATTLER`), not the seeder, so whoever stands in that
   * slot at the end of a turn is the one the HP goes to - including a Pokemon
   * sent in after the seeder fell or was switched. The seed itself belongs to
   * this combatant and goes when it leaves the field, as every snapshot here
   * does.
   */
  readonly seededBy: SlotRef | null;
  /**
   * The last move this Pokemon used since it came out, or null before its
   * first: a foe never uses the same makes-you-worse move twice running
   * (`movesWorthATurn` in `trainerAi.ts`). A turn lost to sleep or a flinch
   * used no move and leaves this as it was.
   */
  readonly lastMove: MoveBase | null;
  /**
   * The last turn this Pokemon counts as just out, by `BattleState.turnsPlayed`:
   * the turn it opened the fight in, or the one after it was sent in. Fake Out
   * asks (FireRed's `gDisableStructs.isFirstTurn`). Absent is the fight's first.
   */
  readonly newUntil?: number;
  /** How many hits running a Fury Cutter has landed: FireRed's `furyCutterCounter`. */
  readonly hitsRunning?: number;
  /** Its last action was a Rage that landed, so every hit it takes raises its Attack: `STATUS2_RAGE`. */
  readonly raging?: boolean;
  /** Who has taken HP off it this turn with a move. Cleared as each turn begins, with the flinch. */
  readonly hurtBy?: readonly SlotRef[];
}

export interface PendingMove {
  readonly moveIndex: number;
  /** `charge` will fire the move next turn; `recharge` will lose the turn. */
  readonly kind: MoveCharge;
}

export interface TrainerBattle {
  readonly id: string;
  readonly name: string;
  readonly party: readonly Pokemon[];
  /**
   * FireRed's picture of this trainer, stood on the field while they challenge
   * and slid off as they send their first Pokemon out (`trainerFrontPics.ts`).
   * Absent, the fight opens with their Pokemon already standing there.
   */
  readonly frontPic?: TrainerFrontPicId;
  /** Their picture once beaten, back on the field as they say so (`defeatText`), as FireRed brings a trainer back to. */
  readonly beatenPic?: TrainerFrontPicId;
  readonly defeatText?: string;
  readonly prize?: string;
  /**
   * How many Pokemon this trainer puts on the field at once - the tutorial's
   * `TrainerController.battleUnitCount`. Absent is one, which is every fight
   * this game shipped with.
   *
   * It is what the trainer *asks* for, not what they get: a double battle needs
   * two able Pokemon on each side, so a trainer who declares two still fights a
   * single battle against a player who has only one left. That is generation
   * III's own rule and it is also the only one that is fair here - a lone
   * starter facing two would be handed two actions a turn against its one, and
   * this game's authored fights are priced on the party that walks up to them.
   */
  readonly unitCount?: number;
  /**
   * How this trainer chooses its moves. Absent is at random from whatever is
   * worth a turn, which is every wild Pokemon, every hunter and every trainer
   * this game shipped before its gyms; `gym` is FireRed's own trainer AI, as much of
   * it as a designed combo needs (`trainerAi.ts`).
   */
  readonly ai?: TrainerAi;
  /**
   * The moves their Pokemon uses on the fight's first turns, one a turn, by
   * their names, each if it knows it and it would do anything. Absent, and
   * after the last of them, is their usual choice. A hunter's
   * first meeting is what has it (`HunterFirstMeeting`): LORELEI's fight
   * is about her JYNX's LOVELY KISS, and left to chance a CHARMANDER won more
   * than half of them without ever seeing it.
   */
  readonly opensWith?: readonly string[];
  /**
   * What they say as the next of their party comes out, for a trainer whose next is the
   * same Pokemon got up again: SORE LOSER RUFUS, who says it did not count
   * (`world/heldThings.ts`). There is no ball and no sending out, and nobody is asked
   * whether they would like to switch.
   */
  readonly again?: string;
}

/**
 * The weather over this fight: which, and how many turns it has left.
 *
 * `turnsRemaining` is null for weather that has no clock - the weather a
 * *place* has, which is the field for as long as the fight is fought there.
 * Weather a move brings on carries `WEATHER_MOVE_TURNS` and counts down.
 */
export interface ActiveWeather {
  readonly id: WeatherId;
  readonly turnsRemaining: number | null;
}

export interface BattleState {
  /** The player's lead - slot 0, and the whole of a single battle. */
  readonly player: BattleCombatant;
  /** The enemy's lead - slot 0. */
  readonly enemy: BattleCombatant;
  /**
   * Slot 1 on each side: the double battle, and `null` in every single one.
   *
   * Each slot is one field and one field only, so nothing here can drift out of
   * step with anything else here - which is why this is not an array with
   * `player` mirroring its first entry. `unitAt` is how the engine reads a slot
   * by reference and `withUnit` is how it writes one; only those two know the
   * shape.
   *
   * A slot holding a fainted Pokemon is not the same as an empty one: the
   * enemy's stays filled until the trainer sends the next body into it, and the
   * player's until the scene asks who is going in.
   */
  readonly playerPartner: BattleCombatant | null;
  readonly enemyPartner: BattleCombatant | null;
  readonly trainer?: TrainerBattle;
  /** Which of the trainer's party is in the enemy's lead slot. */
  readonly enemyPartyIndex: number;
  /** Which of the trainer's party is in the enemy's second slot, if any. */
  readonly enemyPartnerPartyIndex: number | null;
  /**
   * How much of the trainer's party has been sent out, which is the next index
   * to draw from. With two slots drawing from one party, "the next one" can no
   * longer be read off either slot's own index.
   */
  readonly enemySentOut: number;
  /**
   * How many Pokemon each side is fielding: one for every fight this game shipped
   * with, two for a double. It is settled when the battle opens and never moves,
   * because it is the shape of the screen as much as the shape of the turn - a
   * double battle whose second slot has emptied is still a double battle.
   */
  readonly unitCount: number;
  readonly outcome: 'active' | 'victory' | 'defeat' | 'caught';
  /** The tutorial's `BattleField`, which is one field wide so far. */
  readonly weather: ActiveWeather | null;
  /**
   * The weather this *place* has, if any. A move covers it for five turns and
   * then hands it back, because a squall does not stop a fight being outdoors
   * in a sandstorm - see `weather.ts`.
   */
  readonly ambientWeather: WeatherId | null;
  /**
   * The player's whole party, so the engine can count the player's bench the
   * way it counts a trainer's: a side is beaten only when nobody on it is left
   * standing *and* nobody is left to send in. Absent - the measuring harnesses
   * and most tests - the field is the whole side, which is how it always was.
   *
   * Without it the engine called the battle lost the moment the player's field
   * emptied, mid-turn, and everything after that was skipped: the trainer's next
   * Pokemon never came out when both actives fell in one turn, so the player won
   * a fight with the trainer's bench still full (playtest 20, N1), and a foe that
   * knocked the player's Pokemon out was never charged its own end of turn (N5).
   */
  readonly playerParty?: readonly Pokemon[];
  /**
   * How many turns have been played out, which is FireRed's
   * `gBattleResults.battleTurnCounter`: a trainer's AI sets up on turn one
   * (`AI_SetupFirstTurn`). Absent is none yet. Counted at the end of
   * `resolveTurn` and `resolveEnemyTurn`, the two places a turn ends.
   */
  readonly turnsPlayed?: number;
}

/** Who gave a status by their ability rather than by a move. */
export interface StatusCause {
  readonly user: 'player' | 'enemy';
  readonly slot?: number;
  readonly name: string;
  readonly ability: string;
}

export type BattleEvent =
  | {
      readonly type: 'used-move';
      readonly user: 'player' | 'enemy';
      readonly slot?: number;
      readonly target?: 'player' | 'enemy';
      /** Which of the target side's slots the hit landed in. */
      readonly targetSlot?: number;
      /**
       * Who it landed on, named only in a double battle: there "Foe STARYU used
       * TACKLE! -6 HP" did not say which of two Pokémon lost the six.
       */
      readonly targetName?: string;
      readonly name: string;
      readonly move: string;
      /**
       * The HP the hit actually took, which is what the battle log prints. A
       * hit that rolled 5 into a target on 2 HP cost it 2: reporting the roll
       * made the log claim more HP than the bar had ever shown.
       */
      readonly damage?: number;
      /** What kind of move it was, so the hit can sound like one. */
      readonly category?: MoveCategory;
      /** The web game's same-type bonus, reported so its 1.5x is not hidden. */
      readonly isStab?: boolean;
      /**
       * Set when this line only *names* the move, because it hit more than one
       * Pokemon and each of them is reported in its own `spread-damage`. What
       * the hit sounded and looked like belongs to those, not to this.
       */
      readonly spread?: boolean;
    }
  | {
      readonly type: 'missed';
      readonly user: 'player' | 'enemy';
      readonly slot?: number;
      /** Whose attack missed, so the line can say so as FireRed's does. */
      readonly name: string;
    }
  // What a move that hits more than one Pokemon took off each of them.
  //
  // `used-move` carries the damage when there is exactly one target, which is
  // every hit in a single battle. A spread move has no one number to carry: a
  // sum would explain neither hit, and the two are rarely even the same
  // effectiveness. So the move names itself once and each target is then said
  // in its own line, which is also the order a player reads the field in.
  | {
      readonly type: 'spread-damage';
      readonly user: 'player' | 'enemy';
      readonly slot?: number;
      readonly target: 'player' | 'enemy';
      readonly targetSlot?: number;
      /** The Pokemon that took it. */
      readonly name: string;
      readonly damage: number;
      readonly isStab?: boolean;
      readonly category?: MoveCategory;
    }
  // A move aimed at somebody who is no longer standing there, with nobody else
  // to aim it at. Only a double battle can reach it: in a single battle the one
  // foe is the battle, and a battle with no foe has already ended.
  | { readonly type: 'no-target'; readonly user: 'player' | 'enemy'; readonly slot?: number }
  // A move that does nothing at all - Splash - says so, as FireRed does.
  | { readonly type: 'nothing-happened'; readonly user: 'player' | 'enemy'; readonly slot?: number }
  /** A move that could not be used as things stand: FireRed's "But it failed!". */
  | { readonly type: 'move-failed'; readonly user: 'player' | 'enemy'; readonly slot?: number }
  | { readonly type: 'critical-hit' }
  // How well a hit landed. A move that does nothing at all to its target also
  // says *whose* target it was - FireRed's "It doesn't affect FOE GEODUDE..."
  // - so `user`, `slot` and `name` are the Pokemon it did not affect.
  | {
      readonly type: 'effectiveness';
      readonly multiplier: number;
      readonly user?: 'player' | 'enemy';
      readonly slot?: number;
      readonly name?: string;
    }
  | { readonly type: 'fainted'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string }
  | { readonly type: 'no-pp'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly move: string }
  | { readonly type: 'status-applied'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly status: StatusName;
      /** The ability that gave it (a Static touched, a Synchronize handing it back), said in the same line as FireRed's `sText_PkmnWasParalyzedBy` and its neighbours do. */
      readonly by?: StatusCause }
  | { readonly type: 'status-already'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly status: StatusName;
      /** The status it already has, when that is not the one just tried: FireRed's "But it failed!". */
      readonly held?: PrimaryStatusType }
  /** A move only a sleeping target can take, used on one awake: FireRed's `sText_PkmnWasntAffected`. */
  | { readonly type: 'unaffected'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string }
  | { readonly type: 'status-prevented'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly status: PrimaryStatusType }
  | { readonly type: 'status-damage'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly status: PrimaryStatusType; readonly damage: number }
  | { readonly type: 'status-cured'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly status: 'sleep' | 'freeze' | 'confusion' }
  // FireRed's "X is confused!", said every turn a confused Pokemon tries to
  // move before the coin is tossed, so the self-hit after it needs no name.
  | { readonly type: 'confused'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string }
  | { readonly type: 'confusion-self-hit'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly damage: number }
  // Leech Seed, in FireRed's three lines. `seed-evaded` is "X evaded the
  // attack!", which FireRed says both for a seed that missed and for one aimed
  // at a Pokemon already seeded (`Cmd_setseeded`'s B_MSG_LEECH_SEED_MISS); a
  // Grass type is "It doesn't affect X..." through the ordinary effectiveness
  // line. `seed-sapped` is the end-of-turn drain: `user` is the seeded Pokemon
  // and `damage` what it lost, and `to` is whoever stood in the seeder's place
  // and what they gained - or, when the seeded Pokemon has Liquid Ooze, what
  // they lost instead (`oozed`).
  | { readonly type: 'seeded'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string }
  | { readonly type: 'seed-evaded'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string }
  | {
      readonly type: 'seed-sapped';
      readonly user: 'player' | 'enemy';
      readonly slot?: number;
      readonly name: string;
      readonly damage: number;
      readonly to: {
        readonly user: 'player' | 'enemy';
        readonly slot?: number;
        readonly name: string;
        /** HP the seeder gained, or lost when `oozed`. */
        readonly amount: number;
        readonly oozed: boolean;
      };
    }
  | { readonly type: 'stat-stage-changed'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly stat: StageStat; readonly stages: number }
  // A status move asked a stat already at +6 or -6 to move further. FireRed
  // says so ("won't go higher!"); a rolled secondary at the cap says nothing.
  | { readonly type: 'stat-capped'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly stat: StageStat; readonly rising: boolean }
  // What a move does beyond its damage, each announced where it happens, so the
  // battle log explains a turn without the player having to read the HP bar.
  | { readonly type: 'flinched'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string }
  | { readonly type: 'multi-hit'; readonly hits: number }
  | { readonly type: 'drained'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly amount: number;
      /** Whose energy was drained: FireRed's line names the target, not the drainer. */
      readonly from: { readonly user: 'player' | 'enemy'; readonly name: string } }
  | { readonly type: 'recoil'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly damage: number;
      /** A drain that met Liquid Ooze, rather than recoil. */
      readonly oozed?: boolean;
      /** A kick that missed, and came down on its user. */
      readonly crashed?: boolean }
  /** A raging Pokemon was hit, and its Attack rose for it. */
  | { readonly type: 'rage-building'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string }
  | { readonly type: 'healed'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly amount: number }
  | { readonly type: 'heal-failed'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string }
  | { readonly type: 'charging'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly move: string }
  | { readonly type: 'recharging'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string }
  /** `ball` is the one thrown, as the bag names it; absent reads as a Poke Ball. */
  | { readonly type: 'ball-thrown'; readonly name: string; readonly ball?: string }
  | { readonly type: 'catch-shake'; readonly count: number }
  | { readonly type: 'caught'; readonly name: string }
  /**
   * `shakes` is how many of the four checks the ball passed before it opened -
   * absent is none, as an absent `slot` is the lead - because FireRed's line
   * for a break-out says how close it came.
   */
  | { readonly type: 'broke-free'; readonly name: string; readonly shakes?: number }
  | { readonly type: 'catch-disabled' }
  // `trainer` is who sent it, because the line is theirs - "MAYA sent out
  // PIKACHU!" - and "Go! PIKACHU!" is the player's own words.
  /** `again` is what is said of one got up rather than sent out (`TrainerBattle.again`). */
  | { readonly type: 'enemy-sent-out'; readonly trainer: string; readonly name: string; readonly slot?: number; readonly again?: string }
  // Gear. Each one is announced the moment it acts, because an item whose effect
  // is only visible in the HP bar is an item the player has to be told about in
  // a menu - and the whole point of these four is that they explain themselves.
  | { readonly type: 'gear-first-strike'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly item: string }
  // `item` is what it hung on by. Without one it simply did (`foeCannotFaint`).
  | { readonly type: 'gear-endured'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly item?: string }
  | { readonly type: 'gear-recoil'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly item: string; readonly damage: number }
  | { readonly type: 'gear-heal'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly item: string; readonly amount: number }
  // A held berry, eaten by itself (`heldItems.ts`, `berryBite`): FireRed's
  // `BattleScript_BerryCure*` and `BattleScript_ItemHealHP_RemoveItem`, each
  // said in FireRed's own words and each the end of the berry.
  | { readonly type: 'berry-cure'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly item: string; readonly status: PrimaryStatusType }
  | { readonly type: 'berry-heal'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly item: string; readonly amount: number }
  // Weather. It is the one thing in a fight that belongs to neither side, so
  // each of these names the field rather than a combatant - except the chip,
  // which is the weather taking HP off someone and says whose.
  | { readonly type: 'weather-set'; readonly weather: WeatherId; readonly byMove: boolean }
  | { readonly type: 'weather-ended'; readonly weather: WeatherId }
  | { readonly type: 'weather-damage'; readonly user: 'player' | 'enemy';
      readonly slot?: number; readonly name: string; readonly weather: WeatherId; readonly damage: number }
  // Abilities. A player is never shown their ability in a menu, so the only way
  // to learn what it does is to watch it happen - which is why everything an
  // ability does arrives as one of these, and `battlePresentation.ts` has a
  // line for every `AbilityEffectKind`.
  | {
      readonly type: 'ability';
      readonly user: 'player' | 'enemy';
      readonly slot?: number;
      readonly name: string;
      /** In capitals, as the log names gear and moves. */
      readonly ability: string;
      readonly effect: AbilityEffectKind;
      readonly status?: StatusName;
      readonly stat?: StageStat;
      readonly amount?: number;
      /** The move an absorbing ability took, named by its line. */
      readonly move?: string;
      /** How that move ended, when it healed nobody. */
      readonly absorbed?: AbsorbedOutcome;
      /** The Pokemon an arrival's ability cut a stat of (Intimidate), named by its line. */
      readonly target?: { readonly user: 'player' | 'enemy'; readonly slot?: number; readonly name: string };
    };

export type { StatusName } from './status';

export interface TurnResult {
  readonly state: BattleState;
  readonly events: readonly BattleEvent[];
}

export interface CatchAttempt {
  readonly chance: number;
  readonly caught: boolean;
  readonly shakes: number;
}

/**
 * FireRed's capture rate, `Cmd_handleballthrow` (pret/pokefirered
 * `src/battle_script_commands.c` at 037335f), in its own integer arithmetic.
 *
 * The species' own catch rate (out of 255) times the ball's bonus in tenths -
 * ten for a Poke Ball, fifteen for a Great Ball - scaled by how much HP is
 * gone, `(3 x max - 2 x current) / (3 x max)`, then doubled for sleep or
 * freeze and raised by half for poison, burn or paralysis. Over 254 is a sure
 * catch; anything else is four shake checks, each passing when a 16-bit roll
 * is under `1048560 / sqrt(sqrt(16711680 / odds))`, and the Pokemon is caught
 * only if all four pass.
 *
 * The rule this replaced was a flat, species-blind 20% at full HP rising to
 * 80%, so a 1-HP starter-line Pokemon was 77% in a Poke Ball against FireRed's
 * 17%, and a Rattata at full HP 20% against FireRed's 33% (playtest 2.5).
 */
export const catchOdds = (
  catchRate: number,
  currentHp: number,
  maxHp: number,
  primaryStatus: PrimaryStatusType | null,
  ballModifier = 1,
): number => {
  const ballBonus = Math.round(ballModifier * 10);
  const max = Math.max(1, maxHp);
  const hp = Math.max(0, Math.min(max, currentHp));
  let odds = Math.floor(
    (Math.floor((catchRate * ballBonus) / 10) * (max * 3 - hp * 2)) / (3 * max),
  );
  if (primaryStatus === PrimaryStatus.Sleep || primaryStatus === PrimaryStatus.Freeze) {
    odds *= 2;
  } else if (primaryStatus !== null) {
    odds = Math.floor((odds * 15) / 10);
  }
  return odds;
};

/** A sure catch: FireRed's `odds > 254`. */
const CERTAIN_CATCH_ODDS = 254;
/** How many checks a ball makes; all of them must pass. */
const SHAKE_CHECKS = 4;

/** The bar each of the four 16-bit shake rolls must be under, or null for a sure catch. */
export const shakeThreshold = (odds: number): number | null => {
  if (odds > CERTAIN_CATCH_ODDS) {
    return null;
  }
  const root = Math.floor(Math.sqrt(Math.floor(Math.sqrt(Math.floor(16711680 / Math.max(1, odds))))));
  return Math.floor(1048560 / Math.max(1, root));
};

/** The chance a throw catches: one, or the shake check passing four times running. */
export const getCatchChance = (
  catchRate: number,
  currentHp: number,
  maxHp: number,
  primaryStatus: PrimaryStatusType | null,
  ballModifier = 1,
): number => {
  const threshold = shakeThreshold(catchOdds(catchRate, currentHp, maxHp, primaryStatus, ballModifier));
  return threshold === null ? 1 : Math.min(1, threshold / 65536) ** SHAKE_CHECKS;
};

export const attemptCatch = (
  combatant: BattleCombatant,
  random: RandomSource,
  ballModifier = 1,
): CatchAttempt => {
  const odds = catchOdds(
    combatant.pokemon.base.catchRate,
    combatant.currentHp,
    combatant.pokemon.maxHp,
    combatant.primaryStatus,
    ballModifier,
  );
  const chance = getCatchChance(
    combatant.pokemon.base.catchRate,
    combatant.currentHp,
    combatant.pokemon.maxHp,
    combatant.primaryStatus,
    ballModifier,
  );
  const threshold = shakeThreshold(odds);
  if (threshold === null) {
    return { chance, caught: true, shakes: 3 };
  }
  // The checks stop at the first that fails, so the wobbles a player sees are
  // the checks that passed - three at most, because the fourth is the catch.
  let passed = 0;
  while (passed < SHAKE_CHECKS && Math.floor(clampRandom(random()) * 65536) < threshold) {
    passed += 1;
  }
  const caught = passed === SHAKE_CHECKS;
  return { chance, caught, shakes: Math.min(3, passed) };
};

export const toCombatant = (pokemon: Pokemon): BattleCombatant => ({
  pokemon,
  currentHp: pokemon.currentHp,
  moves: pokemon.moves.map((move) => ({ base: move.base, pp: move.pp })),
  primaryStatus: pokemon.primaryStatus,
  // A Pokemon sent back out asleep sleeps on for what its counter had left;
  // starting it at nothing woke it the moment it came back (veteran playtest,
  // 22 Nov 2026: Hypnosis, a switch out and back, and no sleep at all).
  sleepTurns: pokemon.primaryStatus === PrimaryStatus.Sleep ? pokemon.sleepTurns : 0,
  confusionTurns: 0,
  statStages: createStatStages(),
  heldItemSpent: false,
  abilityCharged: false,
  abilityAnnounced: false,
  flinching: false,
  pendingMove: null,
  seededBy: null,
  lastMove: null,
});

/**
 * What is standing in a slot, or `null` when nothing is.
 *
 * This and `withUnit` are the only two things in the engine that know how
 * `BattleState` stores its four places; everything else addresses a slot by
 * reference. That is what made the double battle a change to this file rather
 * than a change to every file that reads a battle.
 */
export const unitAt = (state: BattleState, ref: SlotRef): BattleCombatant | null =>
  ref.side === 'player'
    ? ref.slot === 0
      ? state.player
      : state.playerPartner
    : ref.slot === 0
      ? state.enemy
      : state.enemyPartner;

export const withUnit = (state: BattleState, ref: SlotRef, combatant: BattleCombatant): BattleState => {
  if (ref.side === 'player') {
    return ref.slot === 0 ? { ...state, player: combatant } : { ...state, playerPartner: combatant };
  }
  return ref.slot === 0 ? { ...state, enemy: combatant } : { ...state, enemyPartner: combatant };
};

/** Whether what is standing in a slot can still act and still be aimed at. */
export const isEngaged = (combatant: BattleCombatant | null): combatant is BattleCombatant =>
  combatant !== null && combatant.currentHp > 0;

/** Every slot this battle fields for a side, whether or not anyone is in it. */
export const slotsOf = (state: BattleState, side: BattleSide): readonly SlotRef[] =>
  Array.from({ length: state.unitCount }, (_, slot) => slotRef(side, slot));

/** The slots on a side with somebody in them who is still standing. */
export const engagedSlots = (state: BattleState, side: BattleSide): readonly SlotRef[] =>
  slotsOf(state, side).filter((ref) => isEngaged(unitAt(state, ref)));

/** Every slot in the battle with a body in it at all, player side first. */
const occupiedSlots = (state: BattleState): readonly SlotRef[] =>
  [...slotsOf(state, 'player'), ...slotsOf(state, 'enemy')].filter(
    (ref) => unitAt(state, ref) !== null,
  );

/**
 * A combatant as `abilityHooks.ts` reads one: the numbers the *fight* has left
 * it on rather than the ones its Pokemon was saved with, because a pinch
 * ability is about the HP it is standing on now.
 */
/**
 * The ability, in capitals, that will take this move without being hurt or
 * touched by it - Levitate, the absorbing four, Soundproof - or undefined
 * where nothing refuses it. The same question `applyMove` asks before the
 * accuracy roll (step 6a), put where the move panel can ask it first.
 */
export const abilityRefusing = (combatant: BattleCombatant, move: MoveBase): string | undefined =>
  targetsTheOtherSide(move.target) && absorbs(abilityCarrier(combatant), move)
    ? abilityLabel(abilityCarrier(combatant))
    : undefined;

export const abilityCarrier = (combatant: BattleCombatant): AbilityCarrier => ({
  abilityId: combatant.pokemon.base.abilityId,
  currentHp: combatant.currentHp,
  maxHp: combatant.pokemon.maxHp,
  primaryStatus: combatant.primaryStatus,
  types: getCombatantTypes(combatant),
  charged: combatant.abilityCharged,
});

/**
 * The weather as far as this fight is concerned.
 *
 * Cloud Nine is asked here and nowhere else. It holds the weather off rather
 * than ending it - the clock in `applyWeather` runs underneath regardless, so a
 * move's five turns are spent whether or not anybody could feel them - and
 * every rule that reads the field reads this instead: the chip, the damage
 * weather bends, and the three abilities that are about the weather themselves.
 */
export const effectiveWeather = (state: BattleState): WeatherId | null => {
  if (state.weather === null) {
    return null;
  }
  // Every body on the field is asked, not both leads: one Cloud Nine holds the
  // weather off the whole field whichever of the four slots it is standing in.
  return weatherStilledBy(state) === null ? state.weather.id : null;
};

/**
 * The abilities on both sides of one swing, in the order `calculateDamage`
 * wants them.
 */
const damageAbilities = (attacker: BattleCombatant, defender: BattleCombatant): DamageAbilities => ({
  attacker: abilityCarrier(attacker),
  defender: abilityCarrier(defender),
});

/**
 * What an ability says when it does something, and whether it is worth saying
 * again.
 *
 * The continuous effects speak once per battle and mark the combatant;
 * everything else is a separate thing happening and is said every time. A
 * Pokemon with no ability says nothing, which is what makes this safe to call
 * without asking first.
 */
const CONTINUOUS_ABILITY_EFFECTS: ReadonlySet<AbilityEffectKind> = new Set([
  // The weather abilities are a standing state, not an event: a Swift Swim in
  // the rain is racing it every turn, and saying so every turn was the most-read
  // line in the first raid. Introduced once.
  'quickened',
  'weathered-out',
]);

const announceAbility = (
  state: BattleState,
  ref: SlotRef,
  effect: AbilityEffectKind,
  detail: {
    readonly status?: StatusName;
    readonly stat?: StageStat;
    readonly amount?: number;
    readonly move?: string;
    readonly absorbed?: AbsorbedOutcome;
    readonly target?: { readonly user: 'player' | 'enemy'; readonly slot?: number; readonly name: string };
  } = {},
): { readonly state: BattleState; readonly events: readonly BattleEvent[] } => {
  const combatant = unitAt(state, ref);
  if (!combatant) {
    return { state, events: [] };
  }
  const ability = abilityLabel(abilityCarrier(combatant));
  if (!ability) {
    return { state, events: [] };
  }
  let nextState = state;
  if (CONTINUOUS_ABILITY_EFFECTS.has(effect)) {
    if (combatant.abilityAnnounced) {
      return { state, events: [] };
    }
    nextState = withUnit(state, ref, { ...combatant, abilityAnnounced: true });
  }
  return {
    state: nextState,
    events: [
      {
        type: 'ability',
        user: ref.side,
        ...inSlot(ref),
        name: combatant.pokemon.name,
        ability,
        effect,
        ...detail,
      },
    ],
  };
};

/**
 * Intimidate, and anything else that happens because a Pokemon has arrived.
 *
 * The boost is applied to the *other side*, and it is applied through
 * `applyStatBoosts` like every other, so each foe's own Clear Body refuses it
 * and says so. In a double battle it lands on **both** foes, which is canon and
 * also the only reading that makes sense: the Pokemon is glaring across the
 * field, not at one of the two things on it.
 */
export const applySendOut = (
  state: BattleState,
  ref: SlotRef,
): { readonly state: BattleState; readonly events: readonly BattleEvent[] } => {
  const combatant = unitAt(state, ref);
  if (!combatant) {
    return { state, events: [] };
  }
  const boosts = sendOutBoosts(abilityCarrier(combatant));
  if (boosts.length === 0) {
    return { state, events: [] };
  }
  // FireRed says it once for each foe it cuts, in one line ("Foe ARBOK's
  // INTIMIDATE cuts BULBASAUR's ATTACK!", `sText_PkmnCutsAttackWith`), says
  // nothing for a foe already at the floor, and lets a Clear Body say why it
  // did not work - so the cut is the ability's line, not a separate fall.
  let nextState = state;
  const events: BattleEvent[] = [];
  for (const foe of engagedSlots(nextState, opposing(ref.side))) {
    const boosted = applyStatBoosts(nextState, foe, boosts, ref);
    nextState = boosted.state;
    for (const event of boosted.events) {
      if (event.type !== 'stat-stage-changed') {
        events.push(event);
        continue;
      }
      const cut = announceAbility(nextState, ref, 'sent-out', {
        stat: event.stat,
        target: { user: event.user, ...(event.slot ? { slot: event.slot } : {}), name: event.name },
      });
      nextState = cut.state;
      events.push(...cut.events);
    }
  }
  return { state: nextState, events };
};

/**
 * What to say when a battle opens, after both sides have been sent out.
 *
 * `createBattleState` has already applied it - a state is never handed out with
 * an arrival still owing - so this is the words for what is already true, asked
 * once by the scene that is about to narrate the opening. It reads the stage a
 * boost left behind rather than the change it made, which is the same number
 * only because nothing has moved a stage yet: it is the *opening*, and a switch
 * mid-battle gets its events from `replacePlayerPokemon` instead.
 */
export const openingAbilityEvents = (state: BattleState): readonly BattleEvent[] =>
  occupiedSlots(state).flatMap((ref) => openingEventsFor(state, ref));

const openingEventsFor = (state: BattleState, ref: SlotRef): readonly BattleEvent[] => {
  const combatant = unitAt(state, ref);
  if (!combatant) {
    return [];
  }
  const boosts = sendOutBoosts(abilityCarrier(combatant));
  if (boosts.length === 0) {
    return [];
  }
  const ability = abilityLabel(abilityCarrier(combatant));
  if (!ability) {
    return [];
  }
  return engagedSlots(state, opposing(ref.side)).flatMap((foeRef): BattleEvent[] => {
    const foe = unitAt(state, foeRef);
    if (!foe) {
      return [];
    }
    return boosts.flatMap((boost): BattleEvent[] =>
      foe.statStages[boost.stat] === 0
        ? []
        : [
            {
              type: 'ability',
              user: ref.side,
              ...inSlot(ref),
              name: combatant.pokemon.name,
              ability,
              effect: 'sent-out',
              stat: boost.stat,
              target: { user: foeRef.side, ...inSlot(foeRef), name: foe.pokemon.name },
            },
          ],
    );
  });
};

/**
 * `weather` is the weather of the *place* the fight is happening in, which on a
 * raid is the district the player was standing in. It has no duration: it is
 * the field until a move covers it, and it comes back when that move lapses.
 */
/** The second Pokemon each side puts on the field, where a battle has one. */
export interface BattlePartners {
  readonly player?: Pokemon | null;
  readonly enemy?: Pokemon | null;
}

export const createBattleState = (
  player: Pokemon,
  enemy: Pokemon,
  weather: WeatherId | null = null,
  partners: BattlePartners = {},
): BattleState => {
  const playerCombatant = toCombatant(player);
  // Two a side or one a side, never one and two: a double battle wants a second
  // body on each side, and half of one is the handicap match this game has no
  // fight for. Whichever side is short decides it for both.
  const playerPartner = partners.player && !partners.player.isFainted ? partners.player : null;
  const enemyPartner = partners.enemy && !partners.enemy.isFainted ? partners.enemy : null;
  const double = playerPartner !== null && enemyPartner !== null;
  const playerPartnerCombatant = double && playerPartner ? toCombatant(playerPartner) : null;
  const opening: BattleState = {
    player: playerCombatant,
    enemy: toCombatant(enemy),
    playerPartner: playerPartnerCombatant,
    enemyPartner: double && enemyPartner ? toCombatant(enemyPartner) : null,
    enemyPartyIndex: 0,
    enemyPartnerPartyIndex: double ? 1 : null,
    enemySentOut: double ? 2 : 1,
    unitCount: double ? 2 : 1,
    outcome: player.isFainted ? 'defeat' : enemy.isFainted ? 'victory' : 'active',
    weather: weather === null ? null : { id: weather, turnsRemaining: null },
    ambientWeather: weather,
  };
  // Everyone has arrived, so everyone's arrival is already owed: a state is
  // never handed out with one outstanding, and `openingAbilityEvents` is the
  // words for what this has already made true.
  if (opening.outcome !== 'active') {
    return opening;
  }
  return occupiedSlots(opening).reduce(
    (state, ref) => applySendOut(state, ref).state,
    opening,
  );
};

/**
 * `playerPartner` is the second Pokemon the player is fielding, and it is what
 * decides whether a double-battle trainer actually gets one: see
 * `TrainerBattle.unitCount`.
 */
export const createTrainerBattleState = (
  player: Pokemon,
  trainer: TrainerBattle,
  weather: WeatherId | null = null,
  playerPartner: Pokemon | null = null,
): BattleState => {
  const firstEnemy = trainer.party[0];
  if (!firstEnemy) {
    throw new Error('A trainer battle requires at least one Pokemon.');
  }
  const wantsTwo = (trainer.unitCount ?? 1) > 1 && trainer.party.length > 1;
  return {
    ...createBattleState(player, firstEnemy, weather, {
      player: wantsTwo ? playerPartner : null,
      enemy: wantsTwo ? trainer.party[1] : null,
    }),
    trainer,
  };
};

export const canCatchEnemy = (state: BattleState): boolean => state.trainer === undefined;

/**
 * The move index that means Struggle. It is not a slot in anybody's moveset -
 * nobody learns Struggle - so it is a value no slot can have.
 */
export const STRUGGLE_MOVE_INDEX = -1;

/**
 * Whether this combatant has nothing left to choose: every move it knows is out
 * of PP. FireRed answers FIGHT then with "X has no moves left!" and Struggle
 * (`gProtectStructs[].noValidMoves`, pret/pokefirered `src/battle_main.c`);
 * without it a trainer fight with an empty bench and an empty bag had no
 * button that moved it on, and an enemy out of PP simply stopped acting
 * (playtest finding B4).
 */
export const mustStruggle = (combatant: BattleCombatant): boolean =>
  combatant.moves.length > 0 && combatant.moves.every((move) => move.pp <= 0);

/**
 * The move a foe with no plan uses: one of those worth a turn, at random. Null
 * when it has nothing left to pay for.
 */
export const chooseEnemyMove = (state: BattleState, ref: SlotRef, random: RandomSource): number | null => {
  const self = unitAt(state, ref);
  const worth = self ? movesWorthATurn(state, ref).map((index) => ({ index, move: self.moves[index].base })) : [];
  return worth.length > 0 ? drawMove(worth, self?.lastMove ?? null, random).index : null;
};

/**
 * What the enemy does this turn: a move it can pay for, Struggle when every move
 * it knows is spent, or nothing at all for a Pokemon that knows no move - which
 * no Pokemon in a real fight does, and which tests use to stand a target still.
 *
 * This is the one door every foe's move comes through, wild and trainer, and
 * `movesWorthATurn` is asked behind it whichever way the foe chooses.
 */
const enemyAction = (
  state: BattleState,
  ref: SlotRef,
  combatant: BattleCombatant,
  random: RandomSource,
): TrainerMoveChoice | null => {
  const locked = lockedMove(state, 'enemy', ref.slot);
  if (locked !== null) {
    return { moveIndex: locked };
  }
  const struggling = mustStruggle(combatant) ? { moveIndex: STRUGGLE_MOVE_INDEX } : null;
  const opening = state.trainer?.opensWith?.[state.turnsPlayed ?? 0];
  const opener = opening === undefined ? -1 : combatant.moves.findIndex((move) => move.base.name === opening);
  if (opener >= 0 && movesWorthATurn(state, ref).includes(opener)) {
    return { moveIndex: opener };
  }
  // A trainer that plays its combo chooses the move and the foe together; every
  // other enemy chooses a move here and then who it is for.
  if (state.trainer?.ai === 'gym') {
    return chooseTrainerMove(state, ref, random) ?? struggling;
  }
  const moveIndex = chooseEnemyMove(state, ref, random);
  if (moveIndex === null) {
    return struggling;
  }
  // Where there are two to aim at, it is for one the move does something to.
  const move = combatant.moves[moveIndex].base;
  const minded = engagedSlots(state, 'player').filter((foe) => !isUselessMove(state, ref, move, foe));
  return { moveIndex, ...(minded.length > 0 ? { target: chooseTarget(minded, random) } : {}) };
};

/** The move an action names: a slot of the moveset, or Struggle. */
const moveAt = (combatant: BattleCombatant, moveIndex: number): BattleMove | undefined =>
  moveIndex === STRUGGLE_MOVE_INDEX ? { base: STRUGGLE, pp: 1 } : combatant.moves[moveIndex];

/**
 * The move this side is not free to choose this turn, if any: the second half of
 * a charge, or a recharge that will be sat out. `BattleScene` asks before it
 * opens the command menu, because a turn the player did not choose still has to
 * be narrated as a turn.
 */
export const lockedMove = (state: BattleState, side: BattleSide, slot = 0): number | null => {
  const pending = unitAt(state, slotRef(side, slot))?.pendingMove;
  return pending ? pending.moveIndex : null;
};

/**
 * One of the player's slots and what it is doing this turn.
 *
 * `target` is which foe the move is aimed at, and it is only ever read by a
 * move that aims at one foe: a move that hits both foes hits both of them, and
 * a move a Pokemon uses on itself has nowhere else to go. Left out, the aim
 * falls on the first foe still standing, which is what a single battle has
 * always meant and what `resolveTurn(state, 0, rng)` still means.
 */
export interface PlayerMoveChoice {
  readonly slot?: number;
  readonly moveIndex: number;
  readonly target?: SlotRef;
}

/**
 * What the player chose this turn: a move index for a single battle, or one
 * choice per slot for a double. The number is not a shorthand kept for the old
 * call sites - it is what "the player's move" means when there is one Pokemon
 * out, and a fight with one Pokemon out is still most of this game.
 */
export type PlayerTurnChoice = number | readonly PlayerMoveChoice[];

/** One action waiting to be taken, before the turn is put in order. */
interface QueuedAction {
  readonly ref: SlotRef;
  readonly moveIndex: number;
  readonly target?: SlotRef;
  readonly speed: number;
  readonly priority: number;
  readonly claw: 0 | 1;
}

/**
 * Everything that happens between the player choosing and the player being
 * asked again.
 *
 * **How a turn is put in order, over however many units are on the field.**
 * Every action is sorted on four keys, in this order, and the first three are
 * exactly the two a single battle already used:
 *
 *  1. the **move's own priority** - a Quick Attack goes before everything with
 *     a lower number whatever the Speed;
 *  2. **Quick Claw**, rolled per holder before the order is settled, which
 *     breaks the tie *inside* a priority bracket rather than outranking it;
 *  3. **Speed**, read through the stat stages and through Chlorophyll and Swift
 *     Swim; then
 *  4. a **fixed** tie-break: the player's side first, and within a side the
 *     lead before the partner.
 *
 * Generation III breaks a true Speed tie with a coin. This does not, and the
 * reason is that a seed here has to replay: `trainerMeasure.ts`,
 * `encounterMeasure.ts` and the whole boss ladder are numbers measured over
 * this engine, and a coin in the ordering would move them without anything
 * changing. A tie is decided the same way every time instead, and the direction
 * it falls is stated rather than incidental.
 */
export const resolveTurn = (
  state: BattleState,
  playerChoice: PlayerTurnChoice,
  random: RandomSource,
): TurnResult => {
  if (state.outcome !== 'active') {
    return { state, events: [] };
  }

  const playerSlots = engagedSlots(state, 'player');
  const choices: readonly PlayerMoveChoice[] =
    typeof playerChoice === 'number' ? [{ slot: 0, moveIndex: playerChoice }] : playerChoice;

  // Every chosen move is checked before any of them is taken. A turn half of
  // which cannot be played is not a turn: the scene asks again, and the one
  // thing it must never do is spend the other slot's action on the question.
  const playerActions: { readonly ref: SlotRef; readonly moveIndex: number; readonly target?: SlotRef }[] = [];
  for (const ref of playerSlots) {
    const choice = choices.find((candidate) => (candidate.slot ?? 0) === ref.slot);
    if (!choice) {
      continue;
    }
    const forced = lockedMove(state, 'player', ref.slot);
    const unit = unitAt(state, ref);
    const moveIndex = forced ?? (unit && mustStruggle(unit) ? STRUGGLE_MOVE_INDEX : choice.moveIndex);
    const move = unit ? moveAt(unit, moveIndex) : undefined;
    if (!move) {
      return { state, events: [] };
    }
    if (move.pp <= 0 && forced === null) {
      return {
        state,
        events: [{ type: 'no-pp', user: 'player', ...inSlot(ref), move: move.base.name }],
      };
    }
    playerActions.push({ ref, moveIndex, target: choice.target });
  }
  if (playerActions.length === 0) {
    return { state, events: [] };
  }

  // The enemy chooses next, exactly as it did when there was one of it: a move,
  // and - only where there is more than one thing to aim at - who to aim it at.
  // A single battle draws no target roll at all, so a seeded fight plays the
  // same sequence it always did.
  const enemyActions: { readonly ref: SlotRef; readonly moveIndex: number; readonly target?: SlotRef }[] = [];
  for (const ref of engagedSlots(state, 'enemy')) {
    const combatant = unitAt(state, ref);
    if (!combatant) {
      continue;
    }
    const action = enemyAction(state, ref, combatant, random);
    if (action === null) {
      continue;
    }
    enemyActions.push({
      ref,
      moveIndex: action.moveIndex,
      target: action.target ?? chooseTarget(engagedSlots(state, 'player'), random),
    });
  }

  // Quick Claw is rolled before the order is decided, once for each holder, so
  // the claw is the reason the turn came out the way it did rather than an
  // adjustment made afterwards. A claw that fires is announced before the move
  // it let through.
  const claws: BattleEvent[] = [];
  const firstStrike = (ref: SlotRef, combatant: BattleCombatant): 1 | 0 => {
    if (!rollsFirstStrike(combatant.pokemon, random)) {
      return 0;
    }
    claws.push({
      type: 'gear-first-strike',
      user: ref.side,
      ...inSlot(ref),
      name: combatant.pokemon.name,
      item: gearLabel(combatant.pokemon.heldItemId),
    });
    return 1;
  };
  const movePriority = (combatant: BattleCombatant, moveIndex: number): number =>
    moveAt(combatant, moveIndex)?.base.priority ?? 0;
  // Chlorophyll and Swift Swim are read here, where the order is settled, and
  // nowhere else: doubling a Speed that only matters for who goes first is the
  // whole of both abilities.
  const field = effectiveWeather(state);
  const speedOf = (combatant: BattleCombatant): number => turnSpeed(state, combatant);
  const actions: QueuedAction[] = [...playerActions, ...enemyActions].flatMap((action) => {
    const combatant = unitAt(state, action.ref);
    return combatant
      ? [
          {
            ...action,
            speed: speedOf(combatant),
            priority: movePriority(combatant, action.moveIndex),
            claw: firstStrike(action.ref, combatant),
          },
        ]
      : [];
  });
  actions.sort(
    (left, right) =>
      right.priority - left.priority ||
      right.claw - left.claw ||
      right.speed - left.speed ||
      tieBreak(left.ref, right.ref),
  );

  // Flinch is cleared for everybody before anyone acts, so the only flinch a
  // combatant can be carrying when its turn comes is one somebody set this
  // turn - which is exactly the rule that a flinch needs you to be faster.
  let nextState = clearFlinching(state);
  const events: BattleEvent[] = [...claws];
  // A Speed the weather doubled is announced before the turn it decided, in the
  // same place and for the same reason Quick Claw's line is: the order came out
  // the way it did *because* of it.
  for (const ref of occupiedSlots(nextState)) {
    const combatant = unitAt(nextState, ref);
    if (!combatant || speedMultiplier(abilityCarrier(combatant), field) === 1) {
      continue;
    }
    const raced = announceAbility(nextState, ref, 'quickened');
    nextState = raced.state;
    events.push(...raced.events);
  }
  for (const action of actions) {
    if (nextState.outcome !== 'active') {
      break;
    }
    // A Pokemon that has already fallen this turn does not take the action it
    // had queued - the tutorial's `action.IsInvalid`, and the reason a double
    // battle rewards going first with more than the first hit.
    if (!isEngaged(unitAt(nextState, action.ref))) {
      continue;
    }
    const result = applyMove(nextState, action.ref, action.moveIndex, random, action.target);
    const eaten = eatBerries(result.state, 'after-move');
    nextState = eaten.state;
    events.push(...result.events, ...eaten.events);
  }

  // The weather is charged once for the whole turn, after everybody has acted -
  // it is the field's turn, not any combatant's, so four units on the field are
  // still one weather - and then each Pokemon's own end of turn, in the order
  // the turn was played (FireRed's `DoFieldEndTurnEffects`, then
  // `DoBattlerEndTurnEffects`).
  const weathered = applyWeather(clearFlinching(nextState));
  const ended = applyEndOfTurn(
    weathered.state,
    endOfTurnOrder(weathered.state, actions.map((action) => action.ref)),
    random,
  );
  const refilled = sendOutReplacements(ended.state);
  return {
    state: { ...refilled.state, turnsPlayed: (state.turnsPlayed ?? 0) + 1 },
    events: [...events, ...weathered.events, ...ended.events, ...refilled.events],
  };
};

/**
 * The Speed a turn is ordered on: the stat through its stage, doubled by
 * Chlorophyll or Swift Swim in their weather, and **quartered by paralysis** -
 * FireRed's `GetWhoStrikesFirst` (`src/battle_main.c`), `speed /= 4` for a
 * paralysed battler. The tutorial left a paralysed Pokemon's Speed alone.
 */
const turnSpeed = (state: BattleState, combatant: BattleCombatant): number => {
  const speed = Math.floor(
    getStagedStat(combatant.pokemon.stats.speed, combatant.statStages.speed) *
      speedMultiplier(abilityCarrier(combatant), effectiveWeather(state)),
  );
  return combatant.primaryStatus === PrimaryStatus.Paralysis ? Math.floor(speed / 4) : speed;
};

/**
 * Who a side's move lands on when the side did not say, and who the enemy aims
 * at. Uniform among whoever is still standing, as the tutorial picks, and it
 * spends no randomness at all where there is only one of them - which is every
 * single battle in the game.
 */
const chooseTarget = (candidates: readonly SlotRef[], random: RandomSource): SlotRef | undefined => {
  if (candidates.length <= 1) {
    return candidates[0];
  }
  return candidates[Math.floor(clampRandom(random()) * candidates.length)];
};

/** What lasts one turn and no longer: a flinch, and who has hurt whom. */
const clearFlinching = (state: BattleState): BattleState =>
  occupiedSlots(state).reduce((carried, ref) => {
    const combatant = unitAt(carried, ref);
    return combatant && (combatant.flinching || combatant.hurtBy)
      ? withUnit(carried, ref, { ...combatant, flinching: false, hurtBy: undefined })
      : carried;
  }, state);

/** The hits running that a Fury Cutter grows for: sixteen times its power at the fifth. */
const MOST_HITS_RUNNING = 5;

/**
 * Sent in during the turn being played, or as it ends, and so just out until
 * the next one is over. One sent in for a fallen Pokemon comes out between two
 * turns, and has the coming one alone.
 */
const sentIn = (state: BattleState, pokemon: Pokemon, forTheFallen = false): BattleCombatant => ({
  ...toCombatant(pokemon),
  newUntil: (state.turnsPlayed ?? 0) + (forTheFallen ? 0 : 1),
});

/**
 * The player calls one back and sends another out, with everything that hangs
 * off both halves of that.
 *
 * It returns events as well as a state because a switch is now a thing that can
 * *happen*: the one going back may shed its status to Natural Cure and the one
 * coming out may cow the other side as it lands. Natural Cure is also the one
 * place this module writes to a Pokemon outside `persistCombatantToPokemon` -
 * the status being cured belongs to the Pokemon now, not to the fight, because
 * the fight is done with it.
 */
export const replacePlayerPokemon = (
  state: BattleState,
  pokemon: Pokemon,
  slot = 0,
): TurnResult => {
  const ref = slotRef('player', slot);
  const outgoing = unitAt(state, ref);
  const events: BattleEvent[] = [];
  let withdrawn = state;
  if (outgoing && outgoing.primaryStatus && curesOnSwitchOut(abilityCarrier(outgoing))) {
    const status = outgoing.primaryStatus;
    withdrawn = withUnit(state, ref, { ...outgoing, primaryStatus: null, sleepTurns: 0 });
    outgoing.pokemon.primaryStatus = null;
    const said = announceAbility(withdrawn, ref, 'cured-on-switch', { status });
    withdrawn = said.state;
    events.push(...said.events);
  }

  // Whoever arrives arrives fresh: stat stages and confusion are things that
  // happen to a Pokemon on the field, and FireRed clears them as it goes back
  // (`SwitchInClearSetData`). What stays with the Pokemon is what stays in its
  // ball - HP, PP and a primary status - which `persistCombatantToPokemon`
  // wrote back before the switch was asked for.
  const arriving = sentIn(state, pokemon, !isEngaged(outgoing));
  const placed = withUnit(withdrawn, ref, arriving);
  // Won only if the foe has nobody left to send in either: a trainer whose
  // active fell in the same turn as the player's still has a bench.
  const switched: BattleState = { ...placed, outcome: outcomeOf(placed) };
  if (switched.outcome !== 'active') {
    return { state: switched, events };
  }
  const arrived = applySendOut(switched, ref);
  return { state: arrived.state, events: [...events, ...arrived.events] };
};

/**
 * Re-reads the two things a level-up reached mid-battle changes on the Pokemon
 * underneath a combatant, so the fight that earned the level is the fight that
 * pays it out.
 *
 * A `BattleCombatant` is a snapshot taken when its Pokemon was sent out, which
 * is what lets the battle own PP, status, its counters and stat stages without
 * writing them to the party. Level and stats are read through `pokemon` and so
 * are already live; the move *list* and the HP that a raised maximum carries
 * are not, and both arrive with a level-up. Only a trainer battle with a second
 * Pokemon keeps a battle alive long enough to see it - a wild battle ends on the
 * knockout that awarded the experience.
 *
 * `previousMaxHp` is the maximum before the level-up, so the HP a higher maximum
 * grants is added exactly as `Pokemon.gainExperience` grants it. Everything the
 * battle owns is kept: PP on a move already known is carried across by move
 * identity rather than by position, and a fainted combatant is left fainted.
 */
export const refreshCombatantAfterLevelUp = (
  combatant: BattleCombatant,
  previousMaxHp: number,
): BattleCombatant => {
  const gainedHp = Math.max(0, combatant.pokemon.maxHp - previousMaxHp);
  const { pendingMove } = combatant;
  // A move forgotten while it was still gathering goes with what it was
  // gathering: the one learned over it went off at once, for no PP.
  const forgotten =
    pendingMove?.kind === MoveCharge.Charge &&
    combatant.pokemon.moves[pendingMove.moveIndex]?.base !== combatant.moves[pendingMove.moveIndex]?.base;
  return {
    ...combatant,
    pendingMove: forgotten ? null : pendingMove,
    currentHp:
      combatant.currentHp === 0
        ? 0
        : Math.min(combatant.pokemon.maxHp, combatant.currentHp + gainedHp),
    moves: combatant.pokemon.moves.map((move) => {
      const known = combatant.moves.find((candidate) => candidate.base === move.base);
      return known ?? { base: move.base, pp: move.pp };
    }),
  };
};

/** `refreshCombatantAfterLevelUp` for the side that can gain experience. */
export const refreshPlayerAfterLevelUp = (
  state: BattleState,
  previousMaxHp: number,
  slot = 0,
): BattleState => {
  const ref = slotRef('player', slot);
  const combatant = unitAt(state, ref);
  return combatant
    ? withUnit(state, ref, refreshCombatantAfterLevelUp(combatant, previousMaxHp))
    : state;
};

/** Which of the player's slots, if any, this Pokemon is standing in. */
export const playerSlotOf = (state: BattleState, pokemon: Pokemon): SlotRef | null =>
  slotsOf(state, 'player').find((ref) => unitAt(state, ref)?.pokemon === pokemon) ?? null;

/** Everything the player has on the field, in slot order. */
export const playerCombatants = (state: BattleState): readonly BattleCombatant[] =>
  slotsOf(state, 'player').flatMap((ref) => {
    const combatant = unitAt(state, ref);
    return combatant ? [combatant] : [];
  });

/** Writes bounded, battle-owned state back to the matching party Pokemon. */
export const persistCombatantToPokemon = (combatant: BattleCombatant): void => {
  combatant.pokemon.currentHp = combatant.currentHp;
  combatant.pokemon.primaryStatus = combatant.primaryStatus;
  combatant.pokemon.sleepTurns = combatant.primaryStatus === PrimaryStatus.Sleep ? combatant.sleepTurns : 0;
  combatant.pokemon.moves.forEach((move, index) => {
    const battleMove =
      combatant.moves.find((candidate) => candidate.base === move.base) ?? combatant.moves[index];
    if (battleMove) {
      move.setPp(battleMove.pp);
    }
  });
};

export const resolveEnemyTurn = (state: BattleState, random: RandomSource): TurnResult => {
  if (state.outcome !== 'active') {
    return { state, events: [] };
  }

  // A turn the player spent on an item, a switch or a ball is still a turn, so
  // the weather is charged for it here too. Every path that resolves one ends
  // in exactly one of this function or `resolveTurn`, so nothing is charged twice.
  // Both of the other side's slots take theirs: a turn the player spent on the
  // bag is a turn each of them got for nothing, which is what the bag costs.
  let nextState = state;
  const events: BattleEvent[] = [];
  for (const ref of engagedSlots(state, 'enemy')) {
    if (nextState.outcome !== 'active' || !isEngaged(unitAt(nextState, ref))) {
      break;
    }
    const combatant = unitAt(nextState, ref);
    if (!combatant) {
      continue;
    }
    const action = enemyAction(nextState, ref, combatant, random);
    if (action === null) {
      continue;
    }
    const target = action.target ?? chooseTarget(engagedSlots(nextState, 'player'), random);
    const acted = applyMove(nextState, ref, action.moveIndex, random, target);
    const eaten = eatBerries(acted.state, 'after-move');
    nextState = eaten.state;
    events.push(...acted.events, ...eaten.events);
  }
  const weathered = applyWeather(nextState);
  const ended = applyEndOfTurn(weathered.state, endOfTurnOrder(weathered.state, []), random);
  const refilled = sendOutReplacements(ended.state);
  return {
    state: { ...refilled.state, turnsPlayed: (state.turnsPlayed ?? 0) + 1 },
    events: [...events, ...weathered.events, ...ended.events, ...refilled.events],
  };
};

/**
 * What a combatant's HP becomes after taking damage.
 *
 * Nothing but the explorer run makes this anything other than the subtraction
 * it has always been: in a playtest run (`dev/playtestMode.ts`) the player's
 * side is floored at one hit point, so no move, status, weather, recoil or
 * confusion can knock it out and the run cannot be lost - except in a bout for
 * show (`playerCannotFaint`), which risks nothing. MISSION 1's fights are the one
 * other place: the player's side there, and a PIDGEY there to be caught. It is asked here, in
 * the one function every path that takes HP goes through, rather than by a
 * scene - HP reaches nothing inside the engine, and a faint is emitted the
 * instant it does. The flag is false everywhere else, which is why the measured
 * ladders (`trainerMeasure.ts`, `encounterMeasure.ts`) read exactly what they
 * always read.
 */
function hpAfterDamage(side: 'player' | 'enemy', currentHp: number, damage: number): number {
  const floor = (side === 'player' ? playerCannotFaint() : foeCannotFaint()) ? Math.min(1, currentHp) : 0;
  return Math.max(floor, currentHp - damage);
}

/**
 * The end of a turn for the field itself: what the weather takes, and whether
 * it is still there next turn.
 *
 * The order is the tutorial's and generation III's - the chip lands first and
 * the clock is read afterwards, so weather set on turn one chips on turn one
 * and on each of the four after it. A place's weather has no clock and so is
 * never spent; weather a move brought on lapses back into the place's, which is
 * why the field is two fields and not one.
 */
const applyWeather = (state: BattleState): TurnResult => {
  const weather = state.weather;
  if (!weather || state.outcome !== 'active') {
    return { state, events: [] };
  }

  let nextState = state;
  const events: BattleEvent[] = [];
  // Cloud Nine flattens the chip but not the clock: the field is still weather
  // and still spending its five turns, and it is only what the weather *does*
  // that stops - which is why this is asked here and the clock below is not.
  const field = effectiveWeather(state);
  if (field === null) {
    const stilled = weatherStilledBy(state);
    if (stilled) {
      const said = announceAbility(nextState, stilled, 'weathered-out');
      nextState = said.state;
      events.push(...said.events);
    }
  }
  // Every slot in turn, player side first, exactly as the tutorial walks its
  // units. It is charged **once per unit per turn**, not once per attacker:
  // this is the field's own turn, taken after everybody has acted, so four
  // Pokemon on the field are four chips and never eight. Speed order would
  // matter only for which of two simultaneous knockouts is printed first, and a
  // fixed order is the one that replays the same way every time.
  for (const ref of occupiedSlots(nextState)) {
    if (nextState.outcome !== 'active') {
      break;
    }
    const combatant = unitAt(nextState, ref);
    if (!isEngaged(combatant)) {
      continue;
    }
    if (shelteredFromWeather(abilityCarrier(combatant), weather.id)) {
      continue;
    }
    const damage = weatherChipDamage(field, getCombatantTypes(combatant), combatant.pokemon.maxHp);
    if (damage === 0) {
      continue;
    }
    const buffeted = { ...combatant, currentHp: hpAfterDamage(ref.side, combatant.currentHp, damage) };
    nextState = withUnit(nextState, ref, buffeted);
    events.push({
      type: 'weather-damage',
      user: ref.side,
      ...inSlot(ref),
      name: combatant.pokemon.name,
      weather: weather.id,
      damage: combatant.currentHp - buffeted.currentHp,
    });
    if (buffeted.currentHp === 0) {
      const fallen = resolveFaint(nextState);
      nextState = fallen.state;
      events.push(
        { type: 'fainted', user: ref.side, ...inSlot(ref), name: combatant.pokemon.name },
        ...fallen.events,
      );
    }
  }

  if (weather.turnsRemaining === null) {
    return { state: nextState, events };
  }
  const remaining = weather.turnsRemaining - 1;
  if (remaining > 0) {
    return { state: { ...nextState, weather: { ...weather, turnsRemaining: remaining } }, events };
  }
  events.push({ type: 'weather-ended', weather: weather.id });
  const ambient = nextState.ambientWeather;
  if (ambient !== null) {
    events.push({ type: 'weather-set', weather: ambient, byMove: false });
  }
  return {
    state: {
      ...nextState,
      weather: ambient === null ? null : { id: ambient, turnsRemaining: null },
    },
    events,
  };
};

export const resolveCatchAttempt = (
  state: BattleState,
  random: RandomSource,
  ballModifier = 1,
  /** The ball's own name, so the line says which ball went (playtest B5). */
  ballName?: string,
): TurnResult => {
  if (state.outcome !== 'active') {
    return { state, events: [] };
  }
  if (!canCatchEnemy(state)) {
    return { state, events: [{ type: 'catch-disabled' }] };
  }

  const attempt = attemptCatch(state.enemy, random, ballModifier);
  const name = state.enemy.pokemon.name;
  const events: BattleEvent[] = [
    { type: 'ball-thrown', name, ...(ballName ? { ball: ballName } : {}) },
    ...Array.from({ length: attempt.shakes }, (_, index) => ({ type: 'catch-shake' as const, count: index + 1 })),
  ];
  if (attempt.caught) {
    return {
      state: { ...state, outcome: 'caught' },
      events: [...events, { type: 'caught', name }],
    };
  }
  return {
    state,
    events: [...events, { type: 'broke-free', name, ...(attempt.shakes ? { shakes: attempt.shakes } : {}) }],
  };
};

/**
 * One combatant's action, start to finish.
 *
 * The order is generation III's and each step is a thing a move may now declare
 * rather than a thing this function knows about a move by name:
 *
 *  1. a pending recharge, or the second half of a charge, takes the turn over;
 *  2. a flinch set by whoever moved first;
 *  3. status that forbids the action (paralysis, freeze, sleep, confusion);
 *  4. PP;
 *  5. a charge move's first turn, which ends here;
 *  6. who the move is actually landing on;
 *  7. then, **per target**: one accuracy roll, one to five hits, and what
 *     touching it cost;
 *  8. the move's own drain, recoil and healing, off the total it dealt;
 *  9. its guaranteed `effects`, then each of its `secondaries` on its own roll;
 * 10. held-item recoil, then end-of-action status and gear.
 *
 * **Who a move lands on.** A move that names one foe lands on the one it was
 * aimed at; if that foe fell earlier in this same turn it is re-aimed at
 * whoever else is standing, which is generation III's redirection and the thing
 * that stops a double battle punishing you for choosing first. A move that
 * names `BothFoes` lands on everything still standing opposite, each with its
 * own accuracy roll, its own damage roll and its own effectiveness - and each at
 * `SPREAD_DAMAGE_MULTIPLIER` while there is more than one of them. The
 * same-type bonus is the one term that cannot vary between targets: it is a
 * fact about the attacker and the move, so it is the same 1.5 against both.
 */
const applyMove = (
  asTheTurnHasIt: BattleState,
  ref: SlotRef,
  moveIndex: number,
  random: RandomSource,
  chosenTarget?: SlotRef,
): TurnResult => {
  const user = ref.side;
  // What it had running is over unless this very action keeps it going: another
  // move, a miss or a turn lost to sleep or a flinch starts it again, which is
  // FireRed's `CancelMultiTurnMoves`.
  const before = unitAt(asTheTurnHasIt, ref);
  const state =
    before?.hitsRunning || before?.raging
      ? withUnit(asTheTurnHasIt, ref, { ...before, hitsRunning: 0, raging: false })
      : asTheTurnHasIt;
  const attacker = unitAt(state, ref);
  if (!attacker) {
    return { state, events: [] };
  }
  const pending = attacker.pendingMove;

  // 1. A recharge is the whole action. The pending move is spent either way, so
  // a Hyper Beam can never cost two turns in a row.
  if (pending?.kind === MoveCharge.Recharge) {
    const rested = withUnit(state, ref, { ...attacker, pendingMove: null });
    return {
      state: rested,
      events: [{ type: 'recharging', user, ...inSlot(ref), name: attacker.pokemon.name }],
    };
  }
  const releasingCharge = pending?.kind === MoveCharge.Charge;
  const chosenIndex = releasingCharge ? pending.moveIndex : moveIndex;
  const move = moveAt(attacker, chosenIndex);
  // PP was already spent on the winding-up turn, so a released charge never
  // checks it - otherwise a Solar Beam on its last PP would fizzle halfway.
  if (!move || (!releasingCharge && move.pp <= 0)) {
    return {
      state,
      events: move ? [{ type: 'no-pp', user, ...inSlot(ref), move: move.base.name }] : [],
    };
  }

  // 2. Sleep and ice are asked before a flinch, and everything else after it:
  // the order of FireRed's `AtkCanceller_UnableToUseMove`. A Pokemon fast
  // asleep never "flinched!", and its sleep is counted down all the same.
  const flinched = (from: BattleState, before: readonly BattleEvent[]): TurnResult => ({
    state: withUnit(from, ref, { ...unitAt(from, ref)!, flinching: false, pendingMove: null }),
    events: [...before, { type: 'flinched', user, ...inSlot(ref), name: attacker.pokemon.name }],
  });
  const heldStill =
    attacker.primaryStatus === PrimaryStatus.Sleep || attacker.primaryStatus === PrimaryStatus.Freeze;
  if (attacker.flinching && !heldStill) {
    return flinched(state, []);
  }

  // 3.
  const attempted = resolveStatusBeforeMove(state, ref, random, move.base);
  if (!attempted.canAct) {
    return { state: attempted.state, events: attempted.events };
  }
  if (attacker.flinching) {
    return flinched(attempted.state, attempted.events);
  }

  let nextState = attempted.state;
  const attackerAfterStatus = unitAt(nextState, ref)!;
  const attackerName = attackerAfterStatus.pokemon.name;

  // 6. Who this lands on, settled before the PP is spent because Pressure is
  // read off whoever it is aimed at. A move a Pokemon uses on itself costs its
  // own PP and no more however heavily the other side leans on it; a move aimed
  // at two Pressure holders is leaned on by both, which is generation III's rule.
  const targets = resolveTargets(nextState, ref, move.base, chosenTarget);
  const pressure = targetsTheOtherSide(move.base.target)
    ? targets.reduce((total, targetRef) => {
        const target = unitAt(nextState, targetRef);
        return total + (target ? extraPpCost(abilityCarrier(target)) : 0);
      }, 0)
    : 0;

  // 4. PP, and the charge that is being released is now spent.
  const spentAttacker: BattleCombatant = {
    ...attackerAfterStatus,
    pendingMove: null,
    lastMove: move.base,
    moves: releasingCharge
      ? attackerAfterStatus.moves
      : attackerAfterStatus.moves.map((known, index) =>
          index === chosenIndex ? { ...known, pp: Math.max(0, known.pp - 1 - pressure) } : known,
        ),
  };
  nextState = withUnit(nextState, ref, spentAttacker);
  const events: BattleEvent[] = [...attempted.events];

  // 5. A charge move's first turn announces itself and stops. The move is
  // remembered on the combatant, which is the one piece of state that has to
  // outlive this call.
  if (move.base.charge === MoveCharge.Charge && !releasingCharge) {
    nextState = withUnit(nextState, ref, {
      ...spentAttacker,
      pendingMove: { moveIndex: chosenIndex, kind: MoveCharge.Charge },
    });
    events.push(
      { type: 'used-move', user, ...inSlot(ref), name: attackerName, move: move.base.name },
      { type: 'charging', user, ...inSlot(ref), name: attackerName, move: move.base.name },
    );
    return { state: nextState, events };
  }

  // A move aimed at a side with nobody left standing on it. Only a double
  // battle can reach this: it is the co-target falling to the faster ally's
  // swing between the choice and the action.
  if (targets.length === 0) {
    events.push(
      { type: 'used-move', user, ...inSlot(ref), name: attackerName, move: move.base.name },
      { type: 'no-target', user, ...inSlot(ref) },
    );
    return { state: nextState, events };
  }

  // A move that does nothing at all is used, and then nothing happens - and the
  // player is told so, or a Magikarp's turn reads as a line that went missing.
  if (move.base.doesNothing) {
    events.push(
      { type: 'used-move', user, ...inSlot(ref), name: attackerName, move: move.base.name },
      { type: 'nothing-happened', user, ...inSlot(ref) },
    );
    return { state: nextState, events };
  }

  // Snore out of its sleep fails, with its PP spent: FireRed's
  // `BattleScript_EffectSnore`, which jumps past the failure only when the user
  // is asleep.
  if (move.base.whileAsleep && attackerAfterStatus.primaryStatus !== PrimaryStatus.Sleep) {
    events.push(
      { type: 'used-move', user, ...inSlot(ref), name: attackerName, move: move.base.name },
      { type: 'move-failed', user, ...inSlot(ref) },
    );
    return { state: nextState, events };
  }

  // Fake Out after its first turn fails the same way (`EFFECT_FAKE_OUT`).
  if (move.base.rule === 'first-turn' && (state.turnsPlayed ?? 0) > (attacker.newUntil ?? 0)) {
    events.push(
      { type: 'used-move', user, ...inSlot(ref), name: attackerName, move: move.base.name },
      { type: 'move-failed', user, ...inSlot(ref) },
    );
    return { state: nextState, events };
  }

  const attackerNow = (): BattleCombatant => unitAt(nextState, ref)!;
  const hitsRunning = move.base.rule === 'again-stronger' ? (before?.hitsRunning ?? 0) : 0;
  /** The move as hard as it lands on this target now, for the two that grow. */
  const swungAt = (targetRef: SlotRef): MoveBase =>
    move.base.rule === 'again-stronger'
      ? withPower(move.base, move.base.power * 2 ** Math.min(hitsRunning, MOST_HITS_RUNNING - 1))
      : move.base.rule === 'answers' && attackerNow().hurtBy?.some((from) => sameSlot(from, targetRef))
        ? withPower(move.base, move.base.power * 2)
        : move.base;
  const spread = targets.length > 1;
  // The same-type bonus is the attacker's business and the move's, so it is the
  // same figure against every target and is known before a single roll.
  const isStab =
    !move.base.typeless &&
    (move.base.type === attackerNow().pokemon.base.primaryType ||
      move.base.type === attackerNow().pokemon.base.secondaryType);
  if (spread) {
    // A spread move names itself once and then says what it took off each
    // target in that target's own line - see the `spread-damage` event.
    events.push({
      type: 'used-move',
      user,
      ...inSlot(ref),
      name: attackerName,
      move: move.base.name,
      category: move.base.category,
      isStab,
      spread: true,
    });
  }

  /** What one target took, and whether it is still standing afterwards. */
  interface Struck {
    readonly ref: SlotRef;
    readonly damage: number;
    readonly landedHits: number;
    readonly immune: boolean;
    readonly missed: boolean;
    readonly fainted: boolean;
    readonly absorbed: boolean;
    readonly recoil: number;
  }
  const struck: Struck[] = [];
  let totalDamage = 0;

  for (const targetRef of targets) {
    const defenderNow = (): BattleCombatant => unitAt(nextState, targetRef)!;
    if (!isEngaged(unitAt(nextState, targetRef))) {
      continue;
    }
    const defenderName = defenderNow().pokemon.name;

    // 6a. A move the other side's ability simply will not take. It is asked
    // before the accuracy roll because none of these five is a miss - Levitate
    // is not dodging, and a Soundproof Pokemon does not hear the move go past -
    // and before the hit loop because three of them give something back instead.
    if (targetsTheOtherSide(move.base.target)) {
      const absorption = absorbs(abilityCarrier(defenderNow()), move.base);
      if (absorption) {
        if (!spread) {
          events.push({ type: 'used-move', user, ...inSlot(ref), name: attackerName, move: move.base.name });
        }
        const healed = absorbedHeal(abilityCarrier(defenderNow()), absorption);
        if (healed > 0) {
          const soaked = defenderNow();
          nextState = withUnit(nextState, targetRef, {
            ...soaked,
            currentHp: soaked.currentHp + healed,
          });
        }
        const wasCharged = defenderNow().abilityCharged;
        if (absorption.charges) {
          nextState = withUnit(nextState, targetRef, {
            ...defenderNow(),
            abilityCharged: true,
          });
        }
        // FireRed says each of these its own way (`battle_util.c`'s
        // ABILITYEFFECT_ABSORBING and the Soundproof and Levitate checks).
        const outcome: AbsorbedOutcome | undefined =
          healed > 0
            ? undefined
            : absorption.charges
              ? wasCharged
                ? 'ineffective'
                : 'charged'
              : absorption.heal
                ? 'useless'
                : absorption.blocks
                  ? 'blocked'
                  : 'missed';
        const said = announceAbility(nextState, targetRef, 'absorbed', {
          amount: healed,
          move: move.base.name,
          ...(outcome ? { absorbed: outcome } : {}),
        });
        nextState = said.state;
        events.push(...said.events);
        struck.push({
          ref: targetRef,
          damage: 0,
          landedHits: 0,
          immune: false,
          missed: false,
          fainted: false,
          absorbed: true,
          recoil: 0,
        });
        continue;
      }
    }

    // 6a'. Dream Eater on a Pokemon that is awake: FireRed's
    // `BattleScript_EffectDreamEater` checks the target's sleep straight after
    // the attack canceller, so it is never a miss and never a hit - "wasn't
    // affected", with nothing drained. It used to land as a plain 100-power
    // drain on anybody (the overnight playtest of 20 Nov 2026, a one-hit KO).
    if (move.base.onlyAsleep && defenderNow().primaryStatus !== PrimaryStatus.Sleep) {
      if (!spread) {
        events.push({ type: 'used-move', user, ...inSlot(ref), name: attackerName, move: move.base.name });
      }
      events.push({ type: 'unaffected', user: targetRef.side, ...inSlot(targetRef), name: defenderName });
      struck.push({
        ref: targetRef,
        damage: 0,
        landedHits: 0,
        immune: true,
        missed: false,
        fainted: false,
        absorbed: false,
        recoil: 0,
      });
      continue;
    }

    // 6b. One accuracy roll per target, read through both stages and through
    // both abilities. A move with `alwaysHits` skips it, which is the only way
    // Swift can exist. Compound Eyes and Sand Veil are silent, as FireRed's
    // are: they move a roll nobody sees, and a line about taking aim read as
    // something having happened when nothing had (playtest 20 Nov). The
    // abilities that change a hit itself still say so.
    const abilityAccuracy = accuracyMultiplier(abilityCarrier(attackerNow()), move.base);
    // Sand Veil moves the *move's* accuracy rather than an evasion stage,
    // because a quarter is not a step on generation III's evasion ladder.
    const veiled = incomingAccuracyMultiplier(
      abilityCarrier(defenderNow()),
      effectiveWeather(nextState),
    );
    // FireRed's order: the stages first, then Compound Eyes (130/100) and
    // Sand Veil (80/100) on the result, each floored.
    const percentOf = (value: number, multiplier: number): number =>
      Math.floor((value * Math.round(multiplier * 100)) / 100);
    const accuracy = percentOf(
      percentOf(
        stagedAccuracy(move.base.accuracy, attackerNow().statStages.accuracy, defenderNow().statStages.evasion),
        abilityAccuracy,
      ),
      veiled,
    );
    // A status move whose status this target cannot take is refused before it
    // is aimed: FireRed's `BattleScript_EffectSleep` (and Poison's, Paralyze's
    // and Confuse's) jump to "already asleep", "It doesn't affect..." or the
    // ability's refusal ahead of `accuracycheck`. Rolled first, a Sleep Powder
    // on a sleeping foe read "attack missed", which blames the dice for a
    // wasted move (playtest 20 Nov). A move that also moves a stat - Swagger -
    // is aimed first, as FireRed's is.
    const refusedUnaimed = statusMoveRefusedBeforeAim(nextState, ref, targetRef, move.base);
    if (!move.base.alwaysHits && !refusedUnaimed && clampRandom(random()) * 100 >= accuracy) {
      if (!spread) {
        events.push({ type: 'used-move', user, ...inSlot(ref), name: attackerName, move: move.base.name });
      }
      // A Leech Seed that misses says the target evaded it, as FireRed does:
      // `BattleScript_EffectLeechSeed` sends a miss on to `setseeded` rather
      // than to the ordinary miss line.
      events.push(
        move.base.effects.seed
          ? { type: 'seed-evaded', user: targetRef.side, ...inSlot(targetRef), name: defenderName }
          : { type: 'missed', user, ...inSlot(ref), name: attackerName },
      );
      // A kick that misses comes down on whoever threw it, for half of what it
      // would have dealt and never more than half of the target's HP: FireRed's
      // `BattleScript_MoveMissedDoDamage`. A Ghost it could not touch costs
      // nothing. Told through the same line a recoil is, so the bar goes down.
      if (move.base.rule === 'crash') {
        const wouldBe = calculateDamage(
          attackerNow().pokemon,
          defenderNow().pokemon,
          move.base,
          random,
          attackerNow().statStages,
          defenderNow().statStages,
          effectiveWeather(nextState),
          damageAbilities(attackerNow(), defenderNow()),
          spread,
        );
        const thrower = attackerNow();
        const most = Math.max(1, Math.floor(defenderNow().pokemon.maxHp / 2));
        const owed = Math.min(most, Math.max(1, Math.floor(wouldBe.damage / 2)));
        const left = hpAfterDamage(ref.side, thrower.currentHp, Math.min(thrower.currentHp, owed));
        if (wouldBe.typeEffectiveness > 0) {
          nextState = withUnit(nextState, ref, { ...thrower, currentHp: left });
          events.push({
            type: 'recoil', user, ...inSlot(ref), name: attackerName, damage: thrower.currentHp - left, crashed: true,
          });
        }
      }
      struck.push({
        ref: targetRef,
        damage: 0,
        landedHits: 0,
        immune: false,
        missed: true,
        fainted: false,
        absorbed: false,
        recoil: 0,
      });
      continue;
    }

    // 7. Hits. A single-hit move runs this loop once, so there is one path.
    const hitCount = rollHitCount(move.base, random);
    let damageHere = 0;
    let landedHits = 0;
    let critical = false;
    let effectiveness = 1;
    let recoilHere = 0;
    let defenderFainted = false;
    let endured = false;
    let hungOn = false;
    let immune = false;

    for (let hit = 0; hit < hitCount && !defenderFainted; hit += 1) {
      const defender = defenderNow();
      const result = calculateDamage(
        attackerNow().pokemon,
        defender.pokemon,
        swungAt(targetRef),
        random,
        attackerNow().statStages,
        defender.statStages,
        effectiveWeather(nextState),
        damageAbilities(attackerNow(), defender),
        spread,
      );
      effectiveness = result.typeEffectiveness;
      critical = critical || result.isCritical;
      recoilHere += result.recoil;
      // A move the defender is immune to does nothing at all, secondaries
      // included: a Normal move cannot make a Ghost flinch on the way past.
      if (result.typeEffectiveness === 0 && move.base.category !== MoveCategory.Status) {
        immune = true;
        break;
      }
      if (result.damage <= 0 && move.base.category === MoveCategory.Status) {
        break;
      }
      // False Swipe leaves one HP, and asks nothing of what the foe holds:
      // FireRed's `Cmd_adjustnormaldamage`.
      const spares = move.base.leavesOneHp && result.damage >= defender.currentHp;
      const survived =
        !spares &&
        survivesKnockout(defender.pokemon, defender.currentHp, result.damage, defender.heldItemSpent);
      endured = endured || survived;
      hungOn = hungOn || (targetRef.side === 'enemy' && foeCannotFaint() && result.damage >= defender.currentHp);
      const hurt: BattleCombatant = {
        ...defender,
        currentHp:
          survived || spares ? 1 : hpAfterDamage(targetRef.side, defender.currentHp, result.damage),
        heldItemSpent: defender.heldItemSpent || survived,
      };
      damageHere += defender.currentHp - hurt.currentHp;
      landedHits += 1;
      nextState = withUnit(nextState, targetRef, hurt);
      defenderFainted = hurt.currentHp === 0;
    }

    totalDamage += damageHere;
    if (damageHere > 0 && !defenderFainted && targetRef.side !== ref.side) {
      const hit = defenderNow();
      nextState = withUnit(nextState, targetRef, { ...hit, hurtBy: [...(hit.hurtBy ?? []), ref] });
    }
    if (damageHere > 0 && move.base.rule === 'again-stronger') {
      nextState = withUnit(nextState, ref, {
        ...attackerNow(),
        hitsRunning: Math.min(MOST_HITS_RUNNING, hitsRunning + 1),
      });
    }
    if (damageHere > 0 && move.base.rule === 'rage') {
      nextState = withUnit(nextState, ref, { ...attackerNow(), raging: true });
    }
    let thaw: BattleEvent | null = null;
    // A Fire move that hurts a frozen Pokemon thaws it - FireRed's
    // `MOVEEND_DEFROST`.
    const scorched = unitAt(nextState, targetRef);
    if (
      damageHere > 0 &&
      !defenderFainted &&
      move.base.type === PokemonType.Fire &&
      !move.base.typeless &&
      scorched?.primaryStatus === PrimaryStatus.Freeze
    ) {
      nextState = withUnit(nextState, targetRef, { ...scorched, primaryStatus: null });
      thaw = { type: 'status-cured', user: targetRef.side, ...inSlot(targetRef), name: defenderName, status: 'freeze' };
    }
    // Only a hit that actually took HP is reported per target. A spread
    // *status* move takes none from anybody, and a line saying so for each of
    // them is two presses that tell the player nothing - what a Growl did is
    // the Attack that fell, and that line follows on its own.
    if (spread && damageHere > 0) {
      events.push({
        type: 'spread-damage',
        user,
        ...inSlot(ref),
        target: targetRef.side,
        ...atSlot(targetRef),
        name: defenderName,
        damage: damageHere,
        isStab,
        category: move.base.category,
      });
    } else if (!spread) {
      events.push({
        type: 'used-move',
        user,
        ...inSlot(ref),
        target: targetRef.side,
        ...atSlot(targetRef),
        ...(nextState.unitCount > 1 ? { targetName: defenderName } : {}),
        name: attackerName,
        move: move.base.name,
        damage: damageHere,
        category: move.base.category,
        isStab,
      });
    }
    if (critical) {
      events.push({ type: 'critical-hit' });
    }
    if (landedHits > 1) {
      events.push({ type: 'multi-hit', hits: landedHits });
    }
    if (isDamagingMove(move)) {
      events.push(...effectivenessEvents(effectiveness, targetRef, defenderName));
    }
    if (endured || hungOn) {
      events.push({
        type: 'gear-endured',
        user: targetRef.side,
        ...inSlot(targetRef),
        name: defenderName,
        ...(endured ? { item: gearLabel(defenderNow().pokemon.heldItemId) } : {}),
      });
    }
    if (thaw) {
      events.push(thaw);
    }

    // A Pokemon in a rage takes each hit as a stage of Attack
    // (`MOVEEND_RAGE`), for as long as RAGE is the move it goes on with.
    if (damageHere > 0 && !defenderFainted && defenderNow().raging && targetRef.side !== ref.side) {
      const angry = defenderNow();
      const attack = Math.min(STAT_STAGE_LIMIT, angry.statStages.attack + landedHits);
      if (attack > angry.statStages.attack) {
        nextState = withUnit(nextState, targetRef, { ...angry, statStages: { ...angry.statStages, attack } });
        events.push({ type: 'rage-building', user: targetRef.side, ...inSlot(targetRef), name: defenderName });
      }
    }

    // 7b. What touching it cost. Static and the three like it need the move to
    // have made contact and the holder to still be standing: a Pokemon knocked
    // out by the blow does not answer it, which is generation III's rule and
    // also the only one that reads right. It is asked once per target, so two
    // Pokemon that both answer a spread move both answer it - and a Pokemon hit
    // twice in one turn by two different attackers answers each of them, because
    // each is its own action.
    if (landedHits > 0 && damageHere > 0 && !defenderFainted && !immune) {
      const shock = contactStatus(abilityCarrier(defenderNow()), move.base, random);
      // The roll is spent either way, but an attacker that cannot take the
      // status hears nothing about it: FireRed's Static sets its effect and
      // `SetMoveEffect` simply breaks on a Pokemon already carrying a status,
      // a type that refuses it or an ability that does (playtest finding B7 -
      // "Your SQUIRTLE already has a status condition!" off a Static).
      // FireRed says it in one line, the holder's ability naming whom it hit:
      // "Foe PIKACHU's STATIC paralyzed CHARMANDER!" (`sText_PkmnWasParalyzedBy`).
      if (shock && wouldTakeStatus(nextState, ref, shock, targetRef)) {
        const strike = applyStatus(nextState, ref, shock, random, targetRef, statusCause(nextState, targetRef));
        nextState = strike.state;
        events.push(...strike.events);
      }
    }

    struck.push({
      ref: targetRef,
      damage: damageHere,
      landedHits,
      immune,
      missed: false,
      fainted: defenderFainted,
      absorbed: false,
      recoil: recoilHere,
    });
  }

  // 8. What the swing gives back and what it costs, in that order: a drain that
  // takes the attacker to full and a recoil that then takes HP off it read as
  // two things, and netting them would explain neither. Both are figured off
  // everything the move dealt, across every target, which is what a share of
  // the damage means.
  if (move.base.drain > 0 && totalDamage > 0) {
    const healer = attackerNow();
    const taste = Math.max(1, Math.floor(totalDamage * move.base.drain));
    const oozing = struck.find((hit) => hit.damage > 0 && drainBackfires(abilityCarrier(unitAt(nextState, hit.ref)!)));
    if (oozing) {
      // Liquid Ooze: the same figure, taken off the drainer instead of given to
      // it, in FireRed's one line in place of the drain's (`oozed`), never as
      // recoil.
      const sickened = attackerNow();
      const paid = Math.min(sickened.currentHp, taste);
      nextState = withUnit(nextState, ref, { ...sickened, currentHp: sickened.currentHp - paid });
      events.push({ type: 'recoil', user, ...inSlot(ref), name: attackerName, damage: paid, oozed: true });
    } else {
      const drained = Math.min(healer.pokemon.maxHp - healer.currentHp, taste);
      const tapped = struck.find((hit) => hit.damage > 0)!;
      if (drained > 0) {
        nextState = withUnit(nextState, ref, { ...healer, currentHp: healer.currentHp + drained });
        events.push({
          type: 'drained',
          user,
          ...inSlot(ref),
          name: attackerName,
          amount: drained,
          from: { user: tapped.ref.side, name: unitAt(nextState, tapped.ref)!.pokemon.name },
        });
      }
    }
  }
  if (move.base.healing > 0) {
    const healer = attackerNow();
    const restored = Math.min(
      healer.pokemon.maxHp - healer.currentHp,
      Math.max(1, Math.floor(healer.pokemon.maxHp * move.base.healing)),
    );
    if (healer.currentHp >= healer.pokemon.maxHp) {
      events.push({ type: 'heal-failed', user, ...inSlot(ref), name: attackerName });
    } else {
      nextState = withUnit(nextState, ref, { ...healer, currentHp: healer.currentHp + restored });
      events.push({ type: 'healed', user, ...inSlot(ref), name: attackerName, amount: restored });
    }
  }
  if (move.base.recoil > 0 && totalDamage > 0) {
    // Struggle's recoil is the price of having nothing else, so Rock Head does
    // not waive it - `BattleScript_MoveEffectRecoil` jumps straight past the
    // ability for Struggle.
    if (move.base !== STRUGGLE && blocksRecoil(abilityCarrier(attackerNow()))) {
      const said = announceAbility(nextState, ref, 'no-recoil');
      nextState = said.state;
      events.push(...said.events);
    } else {
      const hurt = attackerNow();
      const owed = Math.min(hurt.currentHp, Math.max(1, Math.floor(totalDamage * move.base.recoil)));
      const left = hpAfterDamage(ref.side, hurt.currentHp, owed);
      const paid = hurt.currentHp - left;
      nextState = withUnit(nextState, ref, { ...hurt, currentHp: left });
      events.push({ type: 'recoil', user, ...inSlot(ref), name: attackerName, damage: paid });
    }
  }

  // Self-Destruct and Explosion cost the user everything, hit or miss
  // (`Cmd_faintifabilitynotdamp` runs before the accuracy check). It falls
  // after whatever it struck, through the same faint as a recoil's below.
  if (move.base.userFaints) {
    const spentUser = attackerNow();
    nextState = withUnit(nextState, ref, {
      ...spentUser,
      currentHp: hpAfterDamage(ref.side, spentUser.currentHp, spentUser.currentHp),
    });
  }

  for (const hit of struck) {
    if (!hit.fainted) {
      continue;
    }
    const fallen = unitAt(nextState, hit.ref);
    const resolved = resolveFaint(nextState);
    nextState = resolved.state;
    events.push(
      {
        type: 'fainted',
        user: hit.ref.side,
        ...inSlot(hit.ref),
        name: fallen?.pokemon.name ?? '',
      },
      ...resolved.events,
    );
  }

  // 9. The move's own effects, then its secondaries, on each target that took
  // the move and is still standing. Both are skipped once a target is down or
  // the battle is over - a flinch on a fainted Pokemon is a line of log about
  // nothing - and a move a Pokemon uses on itself runs them once whatever it hit.
  // Whoever the move actually reached and is still standing - and that is read
  // off what happened rather than off the move's target, so a move a Pokemon
  // uses on *itself* and misses with does not land its own boost either. The
  // single-target path used to get that right by returning early on a miss.
  const effectTargets: readonly SlotRef[] = struck
    .filter((hit) => !hit.fainted && !hit.immune && !hit.absorbed && !hit.missed)
    .map((hit) => hit.ref);
  const landedSomewhere = struck.some(
    (hit) => hit.landedHits > 0 || move.base.category === MoveCategory.Status,
  );
  // Whether the user's own share of the move - Superpower's drop, Metal Claw's
  // raise - has been rolled yet. It belongs to the user, so it is rolled once
  // whether the foe it hit is still standing or not.
  let selfRolled = false;
  if (landedSomewhere && nextState.outcome === 'active') {
    for (const targetRef of effectTargets) {
      if (nextState.outcome !== 'active' || !isEngaged(unitAt(nextState, targetRef))) {
        continue;
      }
      const guaranteed = applyMoveEffects(
        nextState,
        ref,
        move.base.effects,
        move.base.target,
        targetRef,
        move.base,
        random,
      );
      nextState = guaranteed.state;
      events.push(...guaranteed.events);
      // Shield Dust refuses the extra effect of a move aimed at it, and nothing
      // about a move's effect on its *own* user - Metal Claw still raises its
      // own Attack through a Shield Dust.
      const defender = unitAt(nextState, targetRef);
      const dusted = defender !== null && blocksSecondaries(abilityCarrier(defender));
      let dustSaid = false;
      for (const secondary of move.base.secondaries) {
        if (nextState.outcome !== 'active') {
          break;
        }
        if (secondary.target === MoveTarget.Self) {
          if (selfRolled) {
            continue;
          }
          selfRolled = true;
        }
        // Each secondary rolls on its own, exactly as the tutorial does it: a
        // move with two of them can land both, one, or neither, and a move that
        // hit two Pokemon rolls for each of them. Serene Grace doubles the
        // chance and never the number of rolls, so a seeded battle draws the
        // same sequence with it or without it.
        if (
          clampRandom(random()) * 100 >=
          secondaryChance(abilityCarrier(attackerNow()), secondary.chance)
        ) {
          continue;
        }
        // Said only when there was something to block: an extra effect that
        // would not have come anyway was never blocked by anybody.
        if (dusted && secondary.target !== MoveTarget.Self) {
          if (!dustSaid) {
            dustSaid = true;
            const said = announceAbility(nextState, targetRef, 'blocked-secondaries');
            nextState = said.state;
            events.push(...said.events);
          }
          continue;
        }
        const rolled = applyMoveEffects(
          nextState,
          ref,
          secondary,
          secondary.target,
          targetRef,
          move.base,
          random,
        );
        nextState = rolled.state;
        events.push(...rolled.events);
      }
    }
  }
  // The hit knocked out everything it struck, so the loop above had nobody to
  // roll for - but a change to the *user's* stats is still the user's.
  // FireRed's `SetMoveEffect` checks the HP of whoever the effect lands on, and
  // for Superpower or Metal Claw that is the attacker: a Superpower that
  // knocks out its foe still costs its user the Attack and Defence. Skipping it
  // made a knockout the one way to use Superpower for free.
  const connected = struck.some((hit) => hit.landedHits > 0 && !hit.immune && !hit.absorbed);
  if (!selfRolled && connected && nextState.outcome === 'active' && isEngaged(unitAt(nextState, ref))) {
    for (const secondary of move.base.secondaries.filter((each) => each.target === MoveTarget.Self)) {
      if (
        clampRandom(random()) * 100 >=
        secondaryChance(abilityCarrier(attackerNow()), secondary.chance)
      ) {
        continue;
      }
      const rolled = applyMoveEffects(nextState, ref, secondary, secondary.target, ref, move.base, random);
      nextState = rolled.state;
      events.push(...rolled.events);
    }
  }

  // 10. A recharge is booked now, on the turn the move landed.
  if (move.base.charge === MoveCharge.Recharge && nextState.outcome === 'active') {
    const spent = unitAt(nextState, ref);
    if (spent && spent.currentHp > 0) {
      nextState = withUnit(nextState, ref, {
        ...spent,
        pendingMove: { moveIndex: chosenIndex, kind: MoveCharge.Recharge },
      });
    }
  }

  // Life Orb, after the hit has landed and after whatever it knocked out has
  // fallen: the price is paid for a hit that connected, and it is paid second,
  // so a holder that takes its last two HP paying for a knockout still wins the
  // fight it just ended. It is the **largest** of what the targets cost rather
  // than their sum, because the price is what the swing cost the holder and a
  // holder swings once however many Pokemon are standing in front of it.
  const heldItemRecoil = struck.reduce((worst, hit) => Math.max(worst, hit.recoil), 0);
  if (heldItemRecoil > 0) {
    const holder = unitAt(nextState, ref);
    const paid = holder ? Math.min(holder.currentHp, heldItemRecoil) : 0;
    if (holder && paid > 0) {
      nextState = withUnit(nextState, ref, { ...holder, currentHp: holder.currentHp - paid });
      events.push({
        type: 'gear-recoil',
        user,
        ...inSlot(ref),
        name: attackerName,
        item: gearLabel(holder.pokemon.heldItemId),
        damage: paid,
      });
    }
  }

  // Even if the blow just won the fight: a Pokemon that knocked out the last
  // foe and fell to its own recoil fell, and if it was the last of the
  // player's that is FireRed's draw, which is a loss (`outcomeOf`).
  const standing = unitAt(nextState, ref);
  if (standing && standing.currentHp === 0) {
    const fallen = resolveFaint(nextState);
    nextState = fallen.state;
    events.push(
      { type: 'fainted', user, ...inSlot(ref), name: attackerName },
      ...fallen.events,
    );
  }

  return { state: nextState, events };
};

/**
 * Who this move is actually landing on.
 *
 * A move aimed at one foe keeps its aim while that foe is standing and is
 * re-aimed at whoever else is if it is not - the choice was made before the
 * turn was ordered, and a faster ally clearing the slot must not cost the
 * slower one its action. `BothFoes` takes everything still standing opposite,
 * and a move a Pokemon uses on itself takes itself.
 */
const resolveTargets = (
  state: BattleState,
  ref: SlotRef,
  move: MoveBase,
  chosen?: SlotRef,
): readonly SlotRef[] => {
  if (!targetsTheOtherSide(move.target)) {
    return [ref];
  }
  const foes = engagedSlots(state, opposing(ref.side));
  if (move.target === MoveTarget.BothFoes) {
    return foes;
  }
  const aimed = chosen && foes.find((foe) => sameSlot(foe, chosen));
  return aimed ? [aimed] : foes.slice(0, 1);
};

/**
 * How many times a multi-hit move hits.
 *
 * Generation III does not roll this evenly: two and three hits are 3/8 each,
 * four and five are 1/8 each, which is why Double Slap averages a shade under
 * three. A move with `min === max` (Double Kick) is that number; anything else
 * is uniform, which is the honest fallback rather than a second invented curve.
 */
export const rollHitCount = (move: MoveBase, random: RandomSource): number => {
  if (!move.hits) {
    return 1;
  }
  const { min, max } = move.hits;
  if (min >= max) {
    return min;
  }
  if (min === 2 && max === 5) {
    const roll = clampRandom(random());
    return roll < 0.375 ? 2 : roll < 0.75 ? 3 : roll < 0.875 ? 4 : 5;
  }
  return min + Math.floor(clampRandom(random()) * (max - min + 1));
};

/**
 * One bundle of effects, landed on whichever side the bundle names.
 *
 * `target` is the whole reason this is a function rather than three lines in
 * `applyMove`: every stat boost in this engine used to go to the *other* side
 * unconditionally, so a move could lower a Defence but never raise its own
 * Attack. Metal Claw's 10% Attack raise is a secondary with `target: Self`, and
 * nothing else about it is special.
 *
 * `against` is which foe this bundle is landing on. It is passed in rather than
 * worked out here because `applyMove` has already decided who the move hit, and
 * a bundle landing on somebody the move missed would be a second answer to the
 * same question.
 */
const applyMoveEffects = (
  state: BattleState,
  ref: SlotRef,
  effects: NormalizedMoveEffects | NormalizedSecondaryEffect,
  target: MoveTarget,
  against: SlotRef,
  move: MoveBase,
  random: RandomSource,
): { readonly state: BattleState; readonly events: readonly BattleEvent[] } => {
  const side = target === MoveTarget.Self ? ref : against;
  let nextState = state;
  const events: BattleEvent[] = [];

  if (effects.boosts.length > 0) {
    // Only a status move's own effect says it found the stat at its cap, as
    // FireRed's `ChangeStatBuffs` does for a certain change and not a rolled one.
    const sayCapped = effects === move.effects && move.category === MoveCategory.Status;
    const boosted = applyStatBoosts(nextState, side, effects.boosts, ref, sayCapped);
    nextState = boosted.state;
    events.push(...boosted.events);
  }
  if (effects.status) {
    // A move that cannot touch the target at all cannot poison it either:
    // Thunder Wave used to paralyse a Ground type, because the status branch
    // never asked the type chart the damage branch was already asking.
    //
    // A type that refuses the status itself is the other half of the same
    // question, and FireRed asks it in the same place: a status *move* on it
    // says "It doesn't affect..." (`BattleScript_EffectPoison` jumps to
    // `BattleScript_NotAffected` on a Poison type), while a rolled secondary -
    // Ember's burn on a Charmander - simply does not happen, and says nothing.
    const receiver = unitAt(nextState, side);
    const untouchable =
      !sameSlot(side, ref) &&
      receiver !== null &&
      getTypeEffectiveness(move.type, getCombatantTypes(receiver)) === 0;
    const refused = receiver !== null && typeRefusesStatus(effects.status, getCombatantTypes(receiver));
    if (!untouchable && !refused) {
      const applied = applyStatus(nextState, side, effects.status, random, ref);
      nextState = applied.state;
      // Only a status move says the target already has one. A rolled secondary
      // - Lick's paralysis on a foe already paralysed - simply does not take,
      // and says nothing, as FireRed's `SetMoveEffect` breaks out silently on
      // a target whose status1 is already set.
      const rolled = effects !== move.effects;
      events.push(...applied.events.filter((event) => !(rolled && event.type === 'status-already')));
    } else if ((untouchable || effects === move.effects) && receiver) {
      events.push(...effectivenessEvents(0, side, receiver.pokemon.name));
    }
  }
  if (effects.flinch) {
    const victim = unitAt(nextState, side);
    if (victim && victim.currentHp > 0) {
      // Inner Focus is the same refusal as Insomnia's, asked of a flinch - which
      // is why flinch is one of `AbilityBlockedCondition`'s values rather than a
      // second gate of its own.
      if (!sameSlot(side, ref) && blocksCondition(abilityCarrier(victim), 'flinch')) {
        const held = announceAbility(nextState, side, 'blocked-status');
        nextState = held.state;
        events.push(...held.events);
      } else {
        nextState = withUnit(nextState, side, { ...victim, flinching: true });
      }
    }
  }
  if (effects.seed) {
    const seeded = applySeed(nextState, side, ref);
    nextState = seeded.state;
    events.push(...seeded.events);
  }
  if (effects.weather) {
    // The one effect that lands on nobody: `side` is not consulted. It replaces
    // whatever was over the field, its own weather included - a second Rain
    // Dance is five fresh turns of rain, as it is in the source material. A
    // spread move that brought weather on would set it once per target, so this
    // is written as a replacement rather than an addition and setting it twice
    // is setting it.
    nextState = {
      ...nextState,
      weather: { id: effects.weather, turnsRemaining: WEATHER_MOVE_TURNS },
    };
    events.push({ type: 'weather-set', weather: effects.weather, byMove: true });
  }

  return { state: nextState, events };
};

/**
 * A Leech Seed landing: FireRed's `Cmd_setseeded`. One already seeded "evaded
 * the attack", a Grass type is not affected, and anything else carries the
 * seed from now until it leaves the field, feeding whoever stands where `from`
 * stood.
 */
const applySeed = (
  state: BattleState,
  ref: SlotRef,
  from: SlotRef,
): { readonly state: BattleState; readonly events: readonly BattleEvent[] } => {
  const receiver = unitAt(state, ref);
  if (!isEngaged(receiver)) {
    return { state, events: [] };
  }
  const name = receiver.pokemon.name;
  if (receiver.seededBy !== null) {
    return { state, events: [{ type: 'seed-evaded', user: ref.side, ...inSlot(ref), name }] };
  }
  if (getCombatantTypes(receiver).includes(PokemonType.Grass)) {
    return { state, events: effectivenessEvents(0, ref, name) };
  }
  return {
    state: withUnit(state, ref, { ...receiver, seededBy: from }),
    events: [{ type: 'seeded', user: ref.side, ...inSlot(ref), name }],
  };
};

/**
 * One seeded Pokemon's end of turn: FireRed's `ENDTURN_LEECH_SEED` and
 * `BattleScript_LeechSeedTurnDrain`. Nothing happens unless both the seeded
 * Pokemon and whoever stands in the seeder's place are on their feet. The
 * seeded one loses an eighth of its maximum HP, at least one, and the other
 * gains exactly what it lost (`gHpDealt`), up to its own maximum - or, against
 * Liquid Ooze, loses it instead. The seeded Pokemon is asked to faint first.
 */
const applySeedDrain = (state: BattleState, ref: SlotRef): TurnResult => {
  const seeded = unitAt(state, ref);
  const from = seeded?.seededBy ?? null;
  const seeder = from ? unitAt(state, from) : null;
  if (!from || !isEngaged(seeded) || !isEngaged(seeder)) {
    return { state, events: [] };
  }
  const owed = Math.max(1, Math.floor(seeded.pokemon.maxHp / 8));
  const left = hpAfterDamage(ref.side, seeded.currentHp, owed);
  const damage = seeded.currentHp - left;
  let nextState = withUnit(state, ref, { ...seeded, currentHp: left });
  const oozed = drainBackfires(abilityCarrier(seeded));
  const fed = unitAt(nextState, from)!;
  const fedHp = oozed
    ? hpAfterDamage(from.side, fed.currentHp, damage)
    : Math.min(fed.pokemon.maxHp, fed.currentHp + damage);
  nextState = withUnit(nextState, from, { ...fed, currentHp: fedHp });
  const events: BattleEvent[] = [
    {
      type: 'seed-sapped',
      user: ref.side,
      ...inSlot(ref),
      name: seeded.pokemon.name,
      damage,
      to: {
        user: from.side,
        ...inSlot(from),
        name: fed.pokemon.name,
        amount: Math.abs(fedHp - fed.currentHp),
        oozed,
      },
    },
  ];
  for (const [who, fallen] of [[ref, left === 0], [from, fedHp === 0]] as const) {
    if (!fallen) {
      continue;
    }
    const resolved = resolveFaint(nextState);
    nextState = resolved.state;
    events.push(
      { type: 'fainted', user: who.side, ...inSlot(who), name: unitAt(nextState, who)?.pokemon.name ?? '' },
      ...resolved.events,
    );
  }
  return { state: nextState, events };
};

const resolveStatusBeforeMove = (
  state: BattleState,
  ref: SlotRef,
  random: RandomSource,
  move: MoveBase,
): { readonly state: BattleState; readonly events: readonly BattleEvent[]; readonly canAct: boolean } => {
  const combatant = unitAt(state, ref)!;
  const user = ref.side;
  const slot = inSlot(ref);
  const name = combatant.pokemon.name;
  const primary = combatant.primaryStatus;

  if (primary === PrimaryStatus.Paralysis && clampRandom(random()) < 0.25) {
    return {
      state,
      events: [{ type: 'status-prevented', user, ...slot, name, status: primary }],
      canAct: false,
    };
  }
  if (primary === PrimaryStatus.Freeze) {
    // One chance in five to thaw, each time it tries to move: FireRed's
    // `Random() % 5` in `CANCELLER_FROZEN`. The tutorial thawed a quarter.
    if (clampRandom(random()) >= 0.2) {
      return {
        state,
        events: [{ type: 'status-prevented', user, ...slot, name, status: primary }],
        canAct: false,
      };
    }
    state = withUnit(state, ref, { ...combatant, primaryStatus: null });
    return {
      state,
      events: [{ type: 'status-cured', user, ...slot, name, status: 'freeze' }],
      canAct: true,
    };
  }
  if (primary === PrimaryStatus.Sleep) {
    // FireRed's counter (`CANCELLER_ASLEEP`): it is spent first, and the
    // Pokemon sleeps on only while some is left - so a counter of two to five
    // is one to four turns asleep, and it wakes and moves on the turn the
    // counter runs out. Early Bird spends two of it for every one that passes,
    // which is the whole of the ability.
    const counter = Math.max(0, combatant.sleepTurns - sleepTurnsPerTurn(abilityCarrier(combatant)));
    if (counter > 0) {
      return {
        state: withUnit(state, ref, { ...combatant, sleepTurns: counter }),
        events: [{ type: 'status-prevented', user, ...slot, name, status: primary }],
        // Snore is said to be asleep like the rest, and goes ahead.
        canAct: move.whileAsleep,
      };
    }
    state = withUnit(state, ref, { ...combatant, primaryStatus: null, sleepTurns: 0 });
    return {
      state,
      events: [{ type: 'status-cured', user, ...slot, name, status: 'sleep' }],
      canAct: true,
    };
  }
  if (combatant.confusionTurns > 0) {
    // FireRed's `CANCELLER_CONFUSED`: the counter is spent first; at nothing
    // the Pokemon snaps out and moves, and otherwise it is a coin whether it
    // hurts itself instead - a 40-power typeless physical hit of its own Attack
    // on its own Defence, with no random roll and no critical. The tutorial
    // took an eighth of maximum HP.
    const confused = { ...combatant, confusionTurns: combatant.confusionTurns - 1 };
    state = withUnit(state, ref, confused);
    if (confused.confusionTurns === 0) {
      return {
        state,
        events: [{ type: 'status-cured', user, ...slot, name, status: 'confusion' }],
        canAct: true,
      };
    }
    const announced: BattleEvent = { type: 'confused', user, ...slot, name };
    if (clampRandom(random()) < 0.5) {
      return { state, events: [announced], canAct: true };
    }
    const damage = confusionSelfHitDamage(
      combatant.pokemon,
      confused.statStages,
      abilityCarrier(confused),
    );
    const hurt = { ...confused, currentHp: hpAfterDamage(ref.side, confused.currentHp, damage) };
    state = withUnit(state, ref, hurt);
    const events: BattleEvent[] = [
      announced,
      { type: 'confusion-self-hit', user, ...slot, name, damage: confused.currentHp - hurt.currentHp },
    ];
    if (hurt.currentHp === 0) {
      const fallen = resolveFaint(state);
      state = fallen.state;
      events.push({ type: 'fainted', user, ...slot, name }, ...fallen.events);
    }
    return { state, events, canAct: false };
  }
  return { state, events: [], canAct: true };
};

/**
 * The end of the turn for every Pokemon on the field, after the weather:
 * FireRed's `DoBattlerEndTurnEffects` (pret/pokefirered `src/battle_util.c`),
 * which takes each battler in the order the turn was played and, for each,
 * its ability (Shed Skin), then its gear (Leftovers), then poison, then burn.
 *
 * This used to hang off each *action* - a Pokemon was charged its burn the
 * moment it had moved - which put a poisoned Pokemon's damage before the
 * faster foe's swing it should have followed, charged a Pokemon that spent its
 * turn on the bag or a switch nothing at all, and paid Leftovers after the
 * burn instead of before it. Residual damage is a share of maximum HP, at least
 * one HP: an eighth for poison and burn.
 */
const applyEndOfTurn = (
  state: BattleState,
  order: readonly SlotRef[],
  random: RandomSource,
): TurnResult => {
  let nextState = state;
  const events: BattleEvent[] = [];
  for (const ref of order) {
    if (nextState.outcome !== 'active') {
      break;
    }
    const combatant = unitAt(nextState, ref);
    if (!isEngaged(combatant)) {
      continue;
    }
    const user = ref.side;
    const slot = inSlot(ref);
    const name = combatant.pokemon.name;

    // Shed Skin, first: FireRed asks the ability before anything is charged,
    // so a skin shed this turn takes the poison with it before it bites.
    if (combatant.primaryStatus && shedsStatus(abilityCarrier(combatant), random)) {
      nextState = withUnit(nextState, ref, { ...combatant, primaryStatus: null, sleepTurns: 0 });
      const said = announceAbility(nextState, ref, 'shed', { status: combatant.primaryStatus });
      nextState = said.state;
      events.push(...said.events);
    }

    // Leftovers, before the status: FireRed's `ENDTURN_ITEMS1` comes before
    // `ENDTURN_POISON` and `ENDTURN_BURN`.
    const fed = unitAt(nextState, ref)!;
    const healed = endOfTurnHeal(fed.pokemon, fed.currentHp);
    if (healed > 0) {
      nextState = withUnit(nextState, ref, { ...fed, currentHp: fed.currentHp + healed });
      events.push({
        type: 'gear-heal',
        user,
        ...slot,
        name,
        item: gearLabel(fed.pokemon.heldItemId),
        amount: healed,
      });
    }

    // A held berry, at the same point: FireRed's `ENDTURN_ITEMS1` is where
    // Leftovers is asked and where a berry is, the HP berries' only chance.
    const ate = eatBerry(nextState, ref, 'end-of-turn');
    nextState = ate.state;
    events.push(...ate.events);

    // Leech Seed, after the gear and before the status: FireRed's
    // `ENDTURN_LEECH_SEED` sits between `ENDTURN_ITEMS1` and `ENDTURN_POISON`.
    const sapped = applySeedDrain(nextState, ref);
    nextState = sapped.state;
    events.push(...sapped.events);
    if (nextState.outcome !== 'active' || !isEngaged(unitAt(nextState, ref))) {
      continue;
    }

    const hurt = unitAt(nextState, ref)!;
    if (hurt.primaryStatus === PrimaryStatus.Poison || hurt.primaryStatus === PrimaryStatus.Burn) {
      const damage = Math.max(1, Math.floor(hurt.pokemon.maxHp / 8));
      const updated = { ...hurt, currentHp: hpAfterDamage(ref.side, hurt.currentHp, damage) };
      nextState = withUnit(nextState, ref, updated);
      events.push({
        type: 'status-damage',
        user,
        ...slot,
        name,
        status: hurt.primaryStatus,
        damage: hurt.currentHp - updated.currentHp,
      });
      if (updated.currentHp === 0) {
        const fallen = resolveFaint(nextState);
        nextState = fallen.state;
        events.push({ type: 'fainted', user, ...slot, name }, ...fallen.events);
      }
    }
  }
  return { state: nextState, events };
};

/**
 * A held berry, eaten by itself if it is wanted now (`berryBite`): the status
 * it cures is gone, the HP it restores is back, and so is the berry - off the
 * Pokemon itself, not only out of this fight, because FireRed does not hand a
 * berry back when the battle ends. That is the one write to a Pokemon here
 * outside `persistCombatantToPokemon`, as Natural Cure's is, and it is what
 * carries an empty hand home from a raid (`RaidCondition.heldItemId`).
 */
const eatBerry = (state: BattleState, ref: SlotRef, moment: BerryMoment): TurnResult => {
  const combatant = unitAt(state, ref);
  if (!combatant) {
    return { state, events: [] };
  }
  const bite = berryBite(combatant.pokemon, combatant.currentHp, combatant.primaryStatus, moment);
  if (!bite) {
    return { state, events: [] };
  }
  const item = gearLabel(combatant.pokemon.heldItemId);
  combatant.pokemon.takeHeldItem();
  const said = { user: ref.side, ...inSlot(ref), name: combatant.pokemon.name, item };
  if (bite.kind === 'cure') {
    return {
      state: withUnit(state, ref, {
        ...combatant,
        primaryStatus: null,
        sleepTurns: bite.status === PrimaryStatus.Sleep ? 0 : combatant.sleepTurns,
      }),
      events: [{ type: 'berry-cure', ...said, status: bite.status }],
    };
  }
  return {
    state: withUnit(state, ref, { ...combatant, currentHp: combatant.currentHp + bite.amount }),
    events: [{ type: 'berry-heal', ...said, amount: bite.amount }],
  };
};

/**
 * Every battler's berry, asked at the end of a move (FireRed's
 * `MOVEEND_ITEM_EFFECTS_ALL`, battler by battler): a Pokemon put to sleep, a
 * Pokemon paralysed by the Static it touched and the Pokemon whose Synchronize
 * handed it back are all asked, whoever moved.
 */
const eatBerries = (state: BattleState, moment: BerryMoment): TurnResult =>
  occupiedSlots(state).reduce<TurnResult>(
    (carried, ref) => {
      const ate = eatBerry(carried.state, ref, moment);
      return { state: ate.state, events: [...carried.events, ...ate.events] };
    },
    { state, events: [] },
  );

/**
 * The order the end of a turn is taken in: whoever acted, in the order they
 * acted, then anybody on the field who did not, by Speed. FireRed's
 * `gBattlerByTurnOrder` is every battler in the order the turn was played.
 */
const endOfTurnOrder = (state: BattleState, acted: readonly SlotRef[]): readonly SlotRef[] => {
  const rest = occupiedSlots(state)
    .filter((ref) => !acted.some((done) => sameSlot(done, ref)))
    .sort((left, right) => {
      const a = unitAt(state, left);
      const b = unitAt(state, right);
      return (b ? turnSpeed(state, b) : 0) - (a ? turnSpeed(state, a) : 0) || tieBreak(left, right);
    });
  return [...acted, ...rest];
};

/** Whose turn a true Speed tie goes to: the player's side, then the lead. */
const tieBreak = (left: SlotRef, right: SlotRef): number =>
  left.side === right.side ? left.slot - right.slot : left.side === 'player' ? -1 : 1;

/** Which slot, if any, is holding the weather off the field. */
const weatherStilledBy = (state: BattleState): SlotRef | null =>
  occupiedSlots(state).find((ref) => {
    const combatant = unitAt(state, ref);
    return combatant !== null && suppressesWeather(abilityCarrier(combatant));
  }) ?? null;

/**
 * Nothing freezes in harsh sunlight: FireRed's `SetMoveEffect` breaks on
 * freeze when `B_WEATHER_SUN` is in effect.
 */
const sunPreventsFreeze = (state: BattleState, status: StatusName): boolean =>
  status === PrimaryStatus.Freeze && effectiveWeather(state) === WeatherId.HarshSunlight;

/**
 * Whether this move is a pure status move (no stat change with it) that the
 * target at `targetRef` will refuse whatever the dice say: it already has a
 * status, its type or ability will not take this one, or the move's type cannot
 * touch it at all. `applyMove` skips the accuracy roll for it, so the refusal
 * is what the log says rather than a miss.
 */
const statusMoveRefusedBeforeAim = (
  state: BattleState,
  ref: SlotRef,
  targetRef: SlotRef,
  move: MoveBase,
): boolean => {
  const status = move.effects.status;
  if (move.category !== MoveCategory.Status || !status || move.effects.boosts.length > 0 || sameSlot(ref, targetRef)) {
    return false;
  }
  const target = unitAt(state, targetRef);
  if (!isEngaged(target)) {
    return false;
  }
  return (
    getTypeEffectiveness(move.type, getCombatantTypes(target)) === 0 ||
    !wouldTakeStatus(state, targetRef, status, ref)
  );
};

/**
 * Whether a status sent at this slot would land, asked before anything is said
 * about it. The same refusals `applyStatus` makes, in the same order.
 */
const wouldTakeStatus = (
  state: BattleState,
  ref: SlotRef,
  status: StatusName,
  source: SlotRef,
): boolean => {
  const combatant = unitAt(state, ref);
  if (
    !isEngaged(combatant) ||
    typeRefusesStatus(status, getCombatantTypes(combatant)) ||
    sunPreventsFreeze(state, status)
  ) {
    return false;
  }
  if (!sameSlot(source, ref) && blocksCondition(abilityCarrier(combatant), status)) {
    return false;
  }
  return status === 'confusion' ? combatant.confusionTurns === 0 : combatant.primaryStatus === null;
};

/**
 * One status landing on one slot.
 *
 * `source` is who caused it, and it does two things: an ability only refuses a
 * condition the *other side* is inflicting, and Synchronize only has somebody
 * to pass one back to when there is somebody. A status a Pokemon gives itself -
 * Rest, a confusion off its own move - passes straight through both.
 */
/** The ability of whoever stands at `ref`, as the cause of a status it gave. */
const statusCause = (state: BattleState, ref: SlotRef): StatusCause | undefined => {
  const holder = unitAt(state, ref);
  const ability = holder ? abilityLabel(abilityCarrier(holder)) : undefined;
  return holder && ability ? { user: ref.side, ...inSlot(ref), name: holder.pokemon.name, ability } : undefined;
};

const applyStatus = (
  state: BattleState,
  ref: SlotRef,
  status: StatusName,
  random: RandomSource,
  source: SlotRef = ref,
  by?: StatusCause,
): TurnResult => {
  const combatant = unitAt(state, ref);
  if (!combatant) {
    return { state, events: [] };
  }
  const user = ref.side;
  const slot = inSlot(ref);
  const name = combatant.pokemon.name;
  const fromElsewhere = !sameSlot(source, ref);
  // A type that cannot carry the status refuses it silently, whoever sends it:
  // a Poison Point cannot poison a Poison type that touches it, and
  // Synchronize cannot hand a burn back to a Fire type.
  if (typeRefusesStatus(status, getCombatantTypes(combatant)) || sunPreventsFreeze(state, status)) {
    return { state, events: [] };
  }
  if (fromElsewhere && blocksCondition(abilityCarrier(combatant), status)) {
    const refused = announceAbility(state, ref, 'blocked-status', { status });
    return { state: refused.state, events: [...refused.events] };
  }
  if (status === 'confusion') {
    if (combatant.confusionTurns > 0) {
      return { state, events: [{ type: 'status-already', user, ...slot, name, status }] };
    }
    // Two to five, spent before each move: FireRed's
    // `STATUS2_CONFUSION_TURN(Random() % 4 + 2)`.
    const updated = { ...combatant, confusionTurns: randomTurnCount(random, 4) + 1 };
    return {
      state: withUnit(state, ref, updated),
      events: [{ type: 'status-applied', user, ...slot, name, status, ...(by ? { by } : {}) }],
    };
  }
  if (combatant.primaryStatus) {
    const held = combatant.primaryStatus === status ? {} : { held: combatant.primaryStatus };
    return { state, events: [{ type: 'status-already', user, ...slot, name, status, ...held }] };
  }
  const updated = {
    ...combatant,
    primaryStatus: status,
    // A counter of two to five, FireRed's `STATUS1_SLEEP_TURN(Random() & 3 + 2)`
    // - one to four turns asleep, since it is spent before each move.
    sleepTurns: status === PrimaryStatus.Sleep ? randomTurnCount(random, 4) + 1 : 0,
    // Sleep and ice break off a move half way through, as FireRed's
    // `CancelMultiTurnMoves` does. Kept, it chose for its user until it woke:
    // no menu, no bag and no switch for as long as the ice held.
    pendingMove:
      status === PrimaryStatus.Sleep || status === PrimaryStatus.Freeze ? null : combatant.pendingMove,
  };
  const nextState = withUnit(state, ref, updated);
  const events: BattleEvent[] = [{ type: 'status-applied', user, ...slot, name, status, ...(by ? { by } : {}) }];
  // Synchronize hands it straight back, and the return trip goes through this
  // same function - so the other side's own Limber can refuse it and say so.
  // Two Synchronizes cannot rally: the second pass finds the first holder
  // already carrying the status and stops on `status-already`.
  // FireRed's Synchronize says nothing of its own: the status it hands back is
  // said as given by it ("Foe ABRA's SYNCHRONIZE poisoned CHARMANDER!").
  if (fromElsewhere && reflectsStatus(abilityCarrier(updated), status)) {
    const passed = applyStatus(nextState, source, status, random, ref, statusCause(nextState, ref));
    return { state: passed.state, events: [...events, ...passed.events] };
  }
  return { state: nextState, events };
};

/**
 * Somebody has gone down. A side has lost only when nobody is left standing on
 * it *and* nobody is left to send in - the trainer's party for the foe, the
 * player's (`BattleState.playerParty`) for the player.
 *
 * A trainer's next Pokemon does **not** walk in here. It waits for the end of
 * the turn (`sendOutReplacements`), which is FireRed's rule and the tutorial's
 * (`NextStepsAfterFainting` marks the fallen unit's action invalid): the action
 * the fallen Pokemon had queued is lost with it, and the one that replaces it
 * acts first on the turn after. Filling the slot at the moment of the faint
 * used to hand the newcomer the fallen Pokemon's queued move in the same turn -
 * a free attack on every knockout that every trainer, boss and hunter number
 * in the game had been measured with. A player's empty slot is left empty too:
 * who goes into it is a decision, and `BattleScene` is where decisions are
 * asked for.
 */
const resolveFaint = (
  state: BattleState,
): { readonly state: BattleState; readonly events: readonly BattleEvent[] } => ({
  state: { ...state, outcome: outcomeOf(state) },
  events: [],
});

/**
 * Where the battle stands: lost when the player has nobody standing and nobody
 * to send in; won when the foe has nobody standing and nobody to send in; and
 * lost, not won, when both are true at once. That last is FireRed's draw -
 * `Cmd_checkteamslost` sets both bits and `IsPlayerDefeated` counts
 * `B_OUTCOME_DREW` as a loss - which a recoil, a Struggle or a burn can reach.
 */
const outcomeOf = (state: BattleState): BattleState['outcome'] => {
  const playerOut =
    engagedSlots(state, 'player').length === 0 && !playerCanSendIn(state);
  const enemyOut = engagedSlots(state, 'enemy').length === 0 && nextTrainerPokemon(state) === null;
  return playerOut ? 'defeat' : enemyOut ? 'victory' : 'active';
};

/** Whether the player has somebody able to fight who is not on the field. */
const playerCanSendIn = (state: BattleState): boolean =>
  (state.playerParty ?? []).some(
    (pokemon) =>
      !pokemon.isFainted &&
      !slotsOf(state, 'player').some((ref) => unitAt(state, ref)?.pokemon === pokemon),
  );

/**
 * Where in the trainer's party the next Pokemon able to fight is, or `null` when
 * there is nobody left. Drawn from `enemySentOut` rather than from either slot's
 * own party index, because two slots draw from one party.
 */
const nextTrainerPokemon = (state: BattleState, from = state.enemySentOut): number | null => {
  const party = state.trainer?.party;
  if (!party) {
    return null;
  }
  let index = from;
  while (index < party.length && party[index].isFainted) {
    index += 1;
  }
  return index < party.length ? index : null;
};

/**
 * The end of a turn for a trainer: every slot that emptied this turn is filled
 * from the party, in slot order, and each arrival is announced and lands its
 * own ability then - after the weather has been charged, so a newcomer is never
 * chipped by a turn it was not on the field for.
 *
 * Every path that resolves a turn ends here, so a state is never handed out
 * with a slot owing: the next turn opens with the replacement standing in it,
 * which is the first moment it is asked for an action.
 */
const sendOutReplacements = (state: BattleState): TurnResult => {
  if (!state.trainer || state.outcome !== 'active') {
    return { state, events: [] };
  }
  let nextState = state;
  const events: BattleEvent[] = [];
  for (const ref of slotsOf(state, 'enemy')) {
    const fallen = unitAt(nextState, ref);
    if (!fallen || fallen.currentHp > 0) {
      continue;
    }
    const index = nextTrainerPokemon(nextState);
    const trainer = nextState.trainer;
    const next = index === null ? undefined : trainer?.party[index];
    if (index === null || !next || !trainer) {
      continue;
    }
    const filled: BattleState = {
      ...withUnit(nextState, ref, sentIn(nextState, next)),
      enemySentOut: index + 1,
      ...(ref.slot === 0 ? { enemyPartyIndex: index } : { enemyPartnerPartyIndex: index }),
    };
    const arrived = applySendOut(filled, ref);
    nextState = arrived.state;
    events.push({ type: 'enemy-sent-out', trainer: trainer.name, name: next.name, ...inSlot(ref), ...(trainer.again === undefined ? {} : { again: trainer.again }) }, ...arrived.events);
  }
  return { state: nextState, events };
};

const randomTurnCount = (random: RandomSource, maximum: number): number =>
  Math.floor(clampRandom(random()) * maximum) + 1;

// The name-matching status table that used to live here is gone. A move now
// declares what it inflicts on itself (`MoveEffects.status`), so a new status
// move is a data row rather than an edit to this file, and a renamed move can
// no longer lose its effect silently.

/**
 * `source` is who is doing it, because Keen Eye, Hyper Cutter and Clear Body
 * refuse a drop from the *other side* and say nothing about one a Pokemon takes
 * on itself - Swords Dance's own cost is nobody else's doing.
 */
const applyStatBoosts = (
  state: BattleState,
  ref: SlotRef,
  boosts: readonly StatBoost[],
  source: SlotRef = ref,
  sayCapped = false,
): { readonly state: BattleState; readonly events: readonly BattleEvent[] } => {
  let nextState = state;
  const events: BattleEvent[] = [];
  const fromElsewhere = !sameSlot(source, ref);
  let saidEveryStat = false;
  for (const boost of boosts) {
    const combatant = unitAt(nextState, ref);
    if (!combatant) {
      break;
    }
    const carrier = abilityCarrier(combatant);
    if (boost.stages < 0 && fromElsewhere && blocksBoost(carrier, boost.stat)) {
      // FireRed's Clear Body refuses every stat and says so once a move
      // ("prevents stat loss!"); Keen Eye and Hyper Cutter name the one they keep.
      const everyStat = (Object.keys(combatant.statStages) as StageStat[]).every((stat) =>
        blocksBoost(carrier, stat),
      );
      if (everyStat && saidEveryStat) {
        continue;
      }
      saidEveryStat ||= everyStat;
      const refused = announceAbility(nextState, ref, 'blocked-boost', everyStat ? {} : { stat: boost.stat });
      nextState = refused.state;
      events.push(...refused.events);
      continue;
    }
    const updatedStages = applyStatBoost(combatant.statStages, boost);
    const change = updatedStages[boost.stat] - combatant.statStages[boost.stat];
    if (change === 0) {
      if (sayCapped && boost.stages !== 0) {
        events.push({
          type: 'stat-capped',
          user: ref.side,
          ...inSlot(ref),
          name: combatant.pokemon.name,
          stat: boost.stat,
          rising: boost.stages > 0,
        });
      }
      continue;
    }
    nextState = withUnit(nextState, ref, { ...combatant, statStages: updatedStages });
    events.push({
      type: 'stat-stage-changed',
      user: ref.side,
      ...inSlot(ref),
      name: combatant.pokemon.name,
      stat: boost.stat,
      stages: change,
    });
  }
  return { state: nextState, events };
};

const effectivenessEvents = (multiplier: number, target: SlotRef, name: string): BattleEvent[] => {
  if (multiplier === 0) {
    return [{ type: 'effectiveness', multiplier, user: target.side, ...inSlot(target), name }];
  }
  if (multiplier > 1 || multiplier < 1) {
    return [{ type: 'effectiveness', multiplier }];
  }
  return [];
};

const clampRandom = (value: number): number => Math.min(0.999999, Math.max(0, value));

export const getCombatantTypes = (combatant: BattleCombatant): readonly PokemonType[] => [
  combatant.pokemon.base.primaryType,
  ...(combatant.pokemon.base.secondaryType ? [combatant.pokemon.base.secondaryType] : []),
];

export const isDamagingMove = (move: BattleMove): boolean =>
  move.base.category !== MoveCategory.Status && move.base.power > 0;
