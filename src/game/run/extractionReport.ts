import { honoursEarned, type HonourId } from '../look/gymHonours';
import { withArticle } from '../ui/article';
import {
  CURRENCY_ITEM_ID,
  getItemById,
  ITEM_DEFINITIONS,
  ItemCategory,
  heldItemName,
  isFoundOnly,
  isPackId,
  itemAmountFor,
  itemNameFor,
  packName,
  packSquares,
  RELIC_ITEM_IDS,
  type BagContents,
} from '../items';
import { experienceForLevel, type Pokemon } from '../pokemon';
import { MAX_LEVEL } from '../pokemon/Pokemon';
import type { RunSnapshot } from './RunManager';
import { hunterFleePenaltyMs } from './fleePenalty';
import { survivingSecureItems } from './raidSettlement';
import { formatElapsedClock, formatRaidClock } from './raidClock';
import { errandForItem, errandThingSaid, giverCalled, type Errand } from '../hub/errands';
import { missionTitle } from '../base/bankMissions';
import { DAY_CARE_LEAST_RAID_MS } from '../hub/dayCare';
import { recoveryStillOwedLine } from '../hub/recovery';
import { BADGES } from '../base/badgeCase';
import { fireRedCaps } from '../ui/fireRedCaps';

/**
 * The one description of how a raid ended, shared by every way it can end.
 *
 * Extraction is the payoff of the whole loop and a wipe is its mirror, so both
 * are described here rather than in three separate dialogue scripts. Everything
 * is derived from the run snapshot and the banked or lost totals the caller
 * already applied to the stash, so the screen cannot claim a reward the save did
 * not receive. Keeping it free of Phaser keeps the wording testable.
 */

/** Any item quantity the report is handed, whatever produced it. */
interface Stack {
  readonly itemId: string;
  readonly quantity: number;
}

export type ExtractionOutcome = 'ESCAPED' | 'WIPED';

/** Why a lost raid ended, which changes the headline but not the accounting. */
export type WipeCause = 'defeated' | 'timer';

export type LostTo = 'wild' | 'trainer';

/** How much a successful raid was actually worth, used to grade the headline. */
export type HaulTier = 'empty' | 'thin' | 'solid' | 'loaded';

export interface ReportItem {
  readonly itemId: string;
  readonly label: string;
  readonly quantity: number;
}

export interface ReportPokemon {
  readonly name: string;
  readonly dexId: number;
  readonly level: number;
  readonly currentHp: number;
  readonly maxHp: number;
  /** Set only for a shiny (`Pokemon.shiny`), which the screen marks and draws in its colours. */
  readonly shiny?: true;
  /** Set only for one the last raid lost, come back from where it fell (`RunSnapshot.returnedPokemon`): carried home, not caught. */
  readonly cameBack?: true;
}

/**
 * One member of the party that was on the field when the raid was lost.
 *
 * The result screen's defeat sequence is built from this rather than from the
 * ledger, because the ledger only lists what was deleted: the secured member
 * came home and would be missing from the line-up that actually went down.
 */
export interface FallenPokemon extends ReportPokemon {
  /** True when the secure slot is why this one came home rather than dying. */
  readonly secured: boolean;
  /** The one still standing when the party ran out, so it can be named. */
  readonly lastStand: boolean;
  /** A catch that waits where the raid fell, one raid (`ExtractionReport.waiting`): neither held nor gone. */
  readonly waits?: true;
}

export interface ReportGroup {
  readonly pokemon: readonly ReportPokemon[];
  readonly items: readonly ReportItem[];
}

/**
 * What one Pokemon took out of the raid in its own right.
 *
 * Experience is the only thing a raid pays that is not an object, so it is the
 * one part of the haul the ledger cannot list. It is reported per Pokemon
 * because that is how the player thinks about it - a level is something that
 * happened to Bulbasaur, not to the stash.
 */
export interface ReportProgress {
  readonly name: string;
  readonly dexId: number;
  readonly fromLevel: number;
  readonly toLevel: number;
  readonly experienceGained: number;
  /** Experience still owed for the next level, once this raid is banked. */
  readonly experienceToNextLevel: number;
  /** Set only for a shiny, which its row marks as the party's row does. */
  readonly shiny?: true;
}

/**
 * One of the team a raid walked out with, as the stage it opens on stands it
 * (`resultMoment.ts`): who it is, and how far its experience bar moved.
 */
export interface ReportTeamMate extends ReportPokemon {
  /** The level it deployed at; lower than `level` when it grew. */
  readonly fromLevel: number;
  /** How far through its level it stood as it deployed, 0 to 1 - 0 when it has grown, as the bar starts again. */
  readonly barFrom: number;
  /** How far through its level it stands now, 0 to 1; 1 at the last level there is. */
  readonly barTo: number;
}

/**
 * One piece of gear, and what became of it.
 *
 * Gear is the only thing a raid can hold that is neither in the pack nor a
 * Pokemon in its own right, so neither the ledger nor the supplies line can
 * account for it: it rides on a Pokemon, and it comes home, changes hands or is
 * lost exactly as that Pokemon does. It gets its own lines for the same reason
 * experience does - it is a thing that happened to a Pokemon, and the player
 * thinks of it that way.
 */
export interface ReportGear {
  readonly itemId: string;
  readonly label: string;
  /** Who carried it out of the raid, or who it went down with. */
  readonly holder: string;
  readonly fate: 'kept' | 'lost' | 'found';
  /**
   * Held by the partner when a lost raid ended, so it came home in the
   * partner's own place rather than in the secure container. Absent otherwise.
   */
  readonly onPartner?: true;
}

/**
 * What became of the pack the raid was carried in.
 *
 * It is its own line rather than an entry in the ledger because it is not a
 * haul: it is the thing the haul was in. A lost raid takes it, whatever the
 * secure container held, and that is the sentence the player is owed on the
 * screen where they find out.
 */
export interface ReportPack {
  readonly itemId: string;
  readonly name: string;
  readonly squares: number;
  readonly fate: 'kept' | 'lost';
}

/** A mission's thing home from a raid (`missionsHome`). */
export interface ReportMission {
  readonly number: number;
  readonly title: string;
  readonly itemId: string;
}

export interface ReportContract {
  readonly description: string;
  readonly complete: boolean;
  readonly reward: string;
  /**
   * The job as Oak's cork board pinned it up: its name, and the icon of the
   * thing it is about (`objectives/jobPicture.ts`). A job banked is shown as
   * that, stamped DONE. Absent on a report written before a job had either.
   */
  readonly name?: string;
  readonly icon?: string;
  /**
   * Every stop was made and the job walked out of the wrong exit, as
   * `SMUGGLERS' PATH is not DEER GAP` (`missedGate` in
   * `objectives/contractReport.ts`); the summary leads with it.
   */
  readonly missedGate?: string;
  /**
   * The same, as the result's opening moment says it: "Only one bike could
   * carry the case home, so the job went unpaid." (`missedRideLine`).
   */
  readonly unpaid?: string;
}

export interface ExtractionReport {
  readonly outcome: ExtractionOutcome;
  readonly cause?: WipeCause;
  /** Small caps line above the headline: how the raid ended, and where. */
  readonly eyebrow: string;
  readonly headline: string;
  /** One sentence naming what actually happened to this player's stuff. */
  readonly summary: string;
  /** How close it was, when it was, for the crowd and the board. */
  readonly closeCall?: string;
  readonly haulTier: HaulTier;
  readonly clockLabel: string;
  readonly elapsedMs: number;
  readonly durationMs: number;
  /** Everything the stash gained (ESCAPED) or lost for good (WIPED). */
  readonly ledger: ReportGroup;
  /**
   * The part of `ledger` a contract paid rather than the raid found. The
   * result screen tags it as the contract's reward, because a Super Potion the
   * contract handed over listed as banked read as one found in the field
   * (playtest 43 B6). Empty on a lost raid.
   */
  readonly ledgerPaid: ReportGroup;
  /** The rest of `ledger`: what the raid itself brought out, or lost. */
  readonly ledgerFound: ReportGroup;
  /**
   * What a lost raid dropped that waits one raid where the player fell
   * (`run/lostHaul.ts`), apart from `ledger`, which is then only what is gone
   * for good. Absent on a survived raid and on a loss that left nothing.
   */
  readonly waiting?: ReportGroup;
  readonly ledgerHeading: string;
  readonly ledgerEmptyText: string;
  readonly contract?: ReportContract;
  /**
   * The partner, when it came on the raid: it comes home whatever happens, in a
   * place of its own beside the secure slot rather than in it, so it is said
   * apart from `secured` and never counted as at risk.
   */
  readonly partner?: ReportPokemon;
  readonly secured: ReportGroup;
  /**
   * What the secure-slot panel says when `secured` is empty. A slot that was
   * filled and then drunk dry is not a slot that was left empty, and telling
   * that player they protected nothing is wrong about the one choice they made.
   */
  readonly securedEmptyText: string;
  readonly risked: ReportGroup;
  /** What the secure-slot decision was worth, in this raid, in one sentence. */
  readonly gambleVerdict: string;
  /** Undefined when the losing scene could not see the bag, never an empty lie. */
  readonly spent?: readonly ReportItem[];
  /**
   * What was put down out of the pack for room. Neither used up nor carried
   * out, so it is never counted as spent (playtest 43 B6).
   */
  readonly dropped: readonly ReportItem[];
  /**
   * Every Pokemon that came home having learned something, most improved
   * first. Empty when the raid taught nobody anything, which is when the screen
   * says nothing about it at all.
   */
  readonly progress: readonly ReportProgress[];
  /** One sentence naming what the party earned, or null when it earned nothing. */
  readonly progressSummary: string | null;
  /**
   * The team that walked out, in the order it went in - every one of them,
   * whether or not it earned anything. Only on a raid that got out, and absent
   * on a report written down before the stage stood them.
   */
  readonly team?: readonly ReportTeamMate[];
  /**
   * Every piece of gear the raid ended holding, on the Pokemon holding it.
   * Empty when nobody carried any, which is when the screen says nothing about
   * it at all.
   */
  readonly gear: readonly ReportGear[];
  /** One sentence naming what became of the gear, or null when there was none. */
  readonly gearSummary: string | null;
  /** The pack the raid was carried in, and whether it came home. */
  readonly pack: ReportPack | null;
  /** One sentence naming what became of the pack, or null when there was none. */
  readonly packSummary: string | null;
  /** What the raid put the player through: escapes, fights, the clock. */
  readonly pressure: readonly string[];
  /**
   * The harbour's missions whose thing came home this raid: each is a row of
   * its own on the result screen, its name on Oak's red ribbon, stamped HOME.
   * Absent on a report written before missions had rows.
   */
  readonly missionsHome?: readonly ReportMission[];
  /**
   * The party as the raid was lost, in deployment order: as it went down in a
   * battle, or as it stood when the clock ran out. Present only on a lost raid.
   */
  readonly fallen?: readonly FallenPokemon[];
  /** What won the fight the raid was lost in, when it was lost in one. */
  readonly lostTo?: LostTo;
  /**
   * What beat you in that fight, when one thing stands out: a fact and a count
   * read off the fight's own lines (`pokemon/battle/whatBeatYou.ts`).
   */
  readonly beatenBy?: string;
  /**
   * A line for every keeper's badge the raid won, in the badge case's order:
   * the badge, and what its keeper no longer holds. Beating one is the biggest
   * thing a raid can do, and it is won when they fall, so a raid lost
   * afterwards has still won it. Absent when the raid won none.
   */
  readonly badgesWon?: readonly string[];
  /**
   * The gym honours those badges put on the player (`../look/gymHonours`), in
   * the order they are drawn: the result card shows the player wearing them.
   * Absent when the raid won none.
   */
  readonly honoursWon?: readonly HonourId[];
  /**
   * The secure container went in as the autofill left it, so what it held was
   * not a call the player made. Absent reads as chosen.
   */
  readonly secureFilledForYou?: boolean;
  /**
   * What the base is like to come home to after a lost raid, or null after a
   * survived one. A wipe restocks the kit, but it revives nobody: a secured
   * partner comes home fainted, and promising "a loadout you can deploy with"
   * over a team that cannot deploy sent the player to a lab that refused them.
   */
  readonly baseNote: string | null;
  /**
   * What Oak's starter kit put back at base after a lost raid, in words ("a
   * Satchel and 3 Poké Balls"), or absent when the vault needed nothing. The
   * wipe's own line about the pack says it too (`defeatSequence.ts`): said
   * only in `baseNote`, under the ledger, five of the overnight retest's
   * players (23 Nov 2026) read "gone for good" and then found the same Satchel
   * and balls at base, and took the loss for a lie.
   */
  readonly kitAtBase?: string;
  /**
   * A raid home too soon to pay for the healing it owed (`DAY_CARE_LEAST_RAID_MS`)
   * says so, and what the next raid's clock still is. Absent when nothing is owed.
   */
  readonly recoveryStillOwed?: string;
  readonly saved: boolean;
  /**
   * Another tab settled this raid before it ended - it was taken for
   * abandoned while this tab was frozen or asleep - so nothing on this screen
   * was written. Absent reads as no.
   */
  readonly settledElsewhere?: boolean;
  /**
   * And it was not settled at all: another window took it up where this one
   * left it (`run/raidResume.ts`), and is playing it still.
   */
  readonly takenUpElsewhere?: boolean;
}

export interface ExtractionReportInput {
  readonly outcome: ExtractionOutcome;
  readonly cause?: WipeCause;
  readonly snapshot: RunSnapshot;
  readonly durationMs: number;
  /** The exit that was used, when the raid was survived. */
  readonly exitLabel?: string;
  /** How close it was, when it was: the mark's own line (`world/raidMemory.ts`). */
  readonly closeCall?: string;
  /**
   * Exactly what the caller wrote to the stash. Passing it rather than deriving
   * it keeps the screen from ever reporting a reward that was not banked.
   */
  readonly banked?: { readonly pokemon: readonly Pokemon[]; readonly items: readonly Stack[] };
  readonly lost?: { readonly pokemon: readonly Pokemon[]; readonly items: readonly Stack[] };
  /**
   * The part of `lost` that waits one raid where the player fell
   * (`run/lostHaul.ts`): what the raid had found, and the catches it did not
   * secure, as the haul the caller wrote. Absent when it wrote none. The
   * screen said all of it was GONE FOR GOOD and "What you lost stays lost",
   * over JOY's MEDICINE BAG and a PIDGEY that were waiting by the fountain
   * (missions first-hour playtest, 6 Dec 2026).
   */
  readonly waiting?: { readonly pokemon: readonly Pokemon[]; readonly items: readonly Stack[] };
  readonly contract?: ReportContract;
  /**
   * The part of `banked` a contract paid. It is in the ledger because the stash
   * received it, but the summary's "plus" is what the raid brought out on top of
   * the contract, and two Great Balls waiting at base are not that.
   */
  readonly contractPaid?: { readonly pokemon: readonly Pokemon[]; readonly items: readonly Stack[] };
  /** The bag as it stood at the end, which is how supplies spent is measured. */
  readonly carriedOut?: BagContents;
  /**
   * The favours the save has in hand (`errandsInHand`), by id. A thing found
   * for one that is done - Bill's amber, which PINE HOLLOW goes on weeping for
   * Oak's machine - is nobody's errand, and is not reported as one. Absent,
   * every errand's thing is reported as wanted.
   */
  readonly favoursInHand?: readonly string[];
  /**
   * The Pokemon that was out when the party ran out of Pokemon. Naming the one
   * that actually fell last is the whole point of the defeat sequence, and it
   * cannot be recovered from the party afterwards: by then they are all at 0 HP.
   */
  readonly lastStand?: Pokemon;
  /**
   * What won the fight a raid was lost in: a wild Pokemon, or a trainer (the
   * hunter is one). A wild Pokemon takes nothing off anybody, so the defeat
   * sequence only says somebody stripped you when somebody was there. Absent
   * reads as a trainer.
   */
  readonly lostTo?: LostTo;
  /** What beat you in the fight the raid was lost in, if one thing stands out (`whatBeatYou`). */
  readonly beatenBy?: string;
  /**
   * Rare finds this raid saw and left on the ground, by display name.
   *
   * It is passed in rather than derived because only the world knows what was
   * ever in view (`world/loot.ts`, `prizesLeftBehind`), and a report that
   * guessed at it from the plan would name things the player never met.
   */
  readonly leftBehind?: readonly string[];
  /**
   * Whether anyone at base can fight once a lost raid's losses are applied,
   * read off the stash the caller just wrote. Absent is taken as yes, which is
   * the old claim; only a caller that looked can say otherwise.
   */
  readonly fitToRaid?: boolean;
  /**
   * What the wipe's restock put back at base (`Stash.ensurePlayable` and
   * `restockMinimumSupplies`), as `SaveManager.settleWipe` measured it
   * between the loss and the restock. The screen said a Satchel and three balls
   * were 'gone for good' and the vault had them again, with nothing said, which
   * read as either a lie or a bug (AI playtest, 22 Nov 2026, eight times).
   */
  readonly restocked?: readonly Stack[];
  /**
   * The healing still owed after a survived raid that was out too soon to pay
   * for it, read off the save the caller just wrote. Absent or zero when the
   * raid paid, or nothing was owed.
   */
  readonly recoveryStillOwedMs?: number;
  readonly saved: boolean;
  /**
   * The keepers (`trainers.ts`' `bossId`) this raid beat, whose badges it won.
   * The raid's own plan never stands up a keeper already beaten, so every one
   * is new.
   */
  readonly bossesBeaten?: readonly string[];
  /** See `ExtractionReport.settledElsewhere`. */
  readonly settledElsewhere?: boolean;
  /** See `ExtractionReport.takenUpElsewhere`. */
  readonly takenUpElsewhere?: boolean;
}

export function buildExtractionReport(input: ExtractionReportInput): ExtractionReport {
  const { snapshot, outcome } = input;
  const escaped = outcome === 'ESCAPED';
  const pack = raidPack(snapshot, escaped);
  const banked = input.banked ?? { pokemon: [], items: [] };
  const lost = input.lost ?? { pokemon: [], items: [] };
  const contractPaid = input.contractPaid ?? { pokemon: [], items: [] };
  // What a lost raid found waits where it fell, one raid (`run/lostHaul.ts`): it is not gone for good.
  const waitingSource = escaped ? undefined : input.waiting;
  const waiting: ReportGroup | undefined =
    waitingSource && (waitingSource.pokemon.length > 0 || waitingSource.items.length > 0)
      ? { pokemon: waitingSource.pokemon.map(toReportPokemon), items: toReportItems(waitingSource.items) }
      : undefined;
  const ledgerSource = escaped
    ? banked
    : {
      pokemon: lost.pokemon.filter((pokemon) => !(waitingSource?.pokemon ?? []).includes(pokemon)),
      items: subtractStacks(lost.items, waitingSource?.items ?? []),
    };
  const ledger: ReportGroup = {
    pokemon: ledgerSource.pokemon.map(toReportPokemon),
    items: toReportItems(ledgerSource.items),
  };
  const ledgerPaid: ReportGroup = escaped
    ? { pokemon: contractPaid.pokemon.map(toReportPokemon), items: toReportItems(contractPaid.items) }
    : { pokemon: [], items: [] };
  const ledgerFound: ReportGroup = escaped
    ? {
      pokemon: banked.pokemon
        .filter((pokemon) => !contractPaid.pokemon.includes(pokemon))
        .map((pokemon) => ((snapshot.returnedPokemon ?? []).includes(pokemon) ? { ...toReportPokemon(pokemon), cameBack: true as const } : toReportPokemon(pokemon))),
      items: toReportItems(subtractStacks(banked.items, contractPaid.items)),
    }
    : ledger;

  // A secure slot is a decision right up until the raid ends, and then it is an
  // outcome - on a survived raid as much as a lost one. A Potion declared secure
  // and then drunk in the field did not come home, and a panel saying it did
  // contradicts the supplies-spent line beside it, under a footer that says
  // everything above is in the stash. Only a caller that could not see the pack
  // falls back to the slot as it was chosen.
  const declaredSecureItems = snapshot.secureSlot.items ?? [];
  const securedItems =
    input.carriedOut === undefined
      ? declaredSecureItems
      : survivingSecureItems(declaredSecureItems, input.carriedOut);
  const secured: ReportGroup = {
    pokemon: securedPokemon(snapshot).map(toReportPokemon),
    items: toReportItems(securedItems),
  };
  const partner = snapshot.secureSlot.partner === undefined ? undefined : toReportPokemon(snapshot.secureSlot.partner);
  // What rode out unprotected. A lost raid's answer is the ledger itself - what
  // actually failed to come home - rather than the loadout minus the secure
  // slot, which counts a drunk Potion as one the raid was still carrying and
  // leaves found loot out of a loss it was part of. A survived raid's answer is
  // what it deployed with that is still in the pack: found loot is already the
  // banked ledger and what was drunk is already the spent line, so secured,
  // risked, banked and spent add back up to everything the raid ever held.
  const risked: ReportGroup = escaped
    ? {
      pokemon: (snapshot.loadout?.party ?? [])
        .filter((member) => !protectedPokemon(snapshot).includes(member))
        .map(toReportPokemon),
      items: toReportItems(
        subtractStacks(
          survivingLoadoutItems(snapshot.loadout?.items ?? [], input.carriedOut),
          securedItems,
        ),
      ),
    }
    : ledger;

  // A carried contract is reported whether or not it paid. Leaving an unbanked
  // one off the screen was harmless while the only contract completed on the
  // tile you stood on; a contract that banks through one exit can be walked out
  // of the wrong gate, and that is the moment the player most needs telling.
  const contract = input.contract;
  const contractBanked = contract?.complete === true;
  const progress = partyProgress(snapshot, escaped);
  const gear = partyGear(snapshot, escaped);
  const spent =
    input.carriedOut === undefined ? undefined : suppliesSpent(snapshot, input.carriedOut);
  const haulTier = gradeHaul(ledger, contractBanked, escaped, progress, gear);
  const lostPack = pack?.fate === 'lost' ? pack : null;
  // What a wipe takes is more than the ledger: the pack the haul was in, and
  // the gear on every Pokemon that went down. What a survived raid had at stake
  // is everything a wipe would have taken - the catches it was carrying home
  // and whatever it found as much as what it deployed with.
  const stakes = escaped
    ? describeStakes(exposedGroup(snapshot, risked, securedItems, input.carriedOut), exposedGear(snapshot), pack)
    : describeStakes(ledger, gear.filter((piece) => piece.fate === 'lost'), lostPack);

  return {
    outcome,
    ...(input.cause ? { cause: input.cause } : {}),
    ...(input.closeCall ? { closeCall: input.closeCall } : {}),
    eyebrow: escaped
      ? // EXTRACTED was a shooter's word; a newcomer reads OUT BY (the first-hour words pass, 2 Dec 2026).
        input.exitLabel ? `Out by ${input.exitLabel}` : 'Out'
      : 'Raid lost',
    headline: escaped
      ? (relicHeadline(ledgerFound, input.favoursInHand) ??
        escapeHeadline(
          haulTier,
          isEmptyGroup(ledger) && !contractBanked && !gear.some((piece) => piece.fate === 'found'),
          progress.some((entry) => entry.toLevel > entry.fromLevel),
          lootScore(ledger, gear) <= 2,
          contractBanked,
        ))
      : wipeHeadline(input.cause, secured, partner),
    summary: escaped
      ? escapeSummary(
        ledgerFound,
        risked,
        contractBanked,
        progress,
        gear,
        pack,
        contract?.missedGate,
        secured,
      )
      : wipeSummary(input.cause, stakes, secured, partner, waiting),
    haulTier,
    // 'used': '1:32 of 5:00' was read as time left as often as time taken (AI playtest, 22 Nov 2026).
    clockLabel: `${formatElapsedClock(snapshot.elapsedMs)} used of ${formatRaidClock(input.durationMs)}`,
    elapsedMs: snapshot.elapsedMs,
    durationMs: input.durationMs,
    ledger,
    ledgerPaid,
    ledgerFound,
    ...(waiting ? { waiting } : {}),
    // Where it fell leads a loss that left things there: under GONE FOR GOOD,
    // the things waiting by the fountain were said to be gone.
    ledgerHeading: escaped ? 'Brought home' : waiting ? 'Where you fell' : 'Gone for good',
    // What is true of the pane, and no more: each line went on to point at the
    // rows under it ("What your party earned is below.", "What the raid used
    // up is counted below.", "Only your Raid Pack, below, went down"), the
    // screen read aloud to the player looking at it (the AI-stank hunt, 8 Dec
    // 2026). The rows say what they are.
    ledgerEmptyText: escaped
      ? gear.some((piece) => piece.fate === 'found') || progress.length > 0
        // The pack is empty and the gear is on a Pokemon, or the party levelled,
        // which is exactly why those have their own rows: "nothing new" is not
        // true of a raid that walked a piece of gear out of the field.
        ? 'Nothing new in the pack.'
        : 'Nothing new.'
      : lostPack !== null
        ? `Only your ${lostPack.name} went down outside THE LOCKER.`
        : 'Nothing outside THE LOCKER was at stake.',
    ...(contract ? { contract } : {}),
    ...(partner === undefined ? {} : { partner }),
    secured,
    securedEmptyText:
      declaredSecureItems.length > 0 || securedPokemon(snapshot).length > 0
        ? declaredSecureItems.length > 0 &&
          securedPokemon(snapshot).length === 0 &&
          declaredSecureItems.every((item) => isFoundOnly(item.itemId))
          // A material, or money, is protected before it exists, so an empty
          // slot may only mean the raid never turned one up.
          ? 'None of what you protected turned up in the raid.'
          : 'Everything you protected was used up in the field.'
        : partner === undefined
          ? 'You protected nothing.'
          // The partner's place is not the container, and the row above it says so.
          : 'You put nothing in THE LOCKER.',
    risked,
    gambleVerdict: gambleVerdict(escaped, secured, stakes),
    ...(spent === undefined ? {} : { spent }),
    dropped: toReportItems(snapshot.droppedItems),
    progress,
    progressSummary: progressSummary(progress),
    ...(escaped ? { team: teamThatWalkedOut(snapshot) } : {}),
    gear,
    gearSummary: gearSummary(gear, escaped),
    pack,
    packSummary: packSummary(pack),
    ...missionsBroughtHome(escaped ? ledger.items : secured.items, input.favoursInHand),
    pressure: [
      ...errandLines(
        escaped ? ledger.items : [],
        escaped ? [] : ledger.items,
        escaped ? [] : secured.items,
        snapshot.foundItems.map((item) => item.itemId),
        input.favoursInHand,
        waiting?.items ?? [],
      ),
      ...pressureLines(snapshot, escaped, input.leftBehind ?? []),
    ],
    ...(input.cause === 'defeated' ? { fallen: fallenParty(snapshot, input.lastStand ?? 'last', waitingSource?.pokemon ?? []) } : {}),
    // The clock takes the whole line-up at once, so nobody stands front and centre.
    ...(input.cause === 'timer' ? { fallen: fallenParty(snapshot, null, waitingSource?.pokemon ?? []) } : {}),
    ...(input.cause === 'defeated' && input.lostTo ? { lostTo: input.lostTo } : {}),
    ...beatenByLine(input.cause === 'defeated' ? input.beatenBy : undefined, input.cause === 'defeated' ? unusedMedicineLine(input.carriedOut, spent) : null),
    ...badgeLines(input.bossesBeaten ?? []),
    ...(honoursEarned(input.bossesBeaten ?? []).length > 0 ? { honoursWon: honoursEarned(input.bossesBeaten ?? []) } : {}),
    ...(snapshot.secureFilledForYou ? { secureFilledForYou: true } : {}),
    baseNote: escaped ? null : wipedBaseNote(input.fitToRaid ?? true, input.restocked ?? [], waiting !== undefined),
    ...(escaped ? {} : kitAtBaseOf(input.restocked ?? [])),
    ...(escaped && (input.recoveryStillOwedMs ?? 0) > 0
      ? { recoveryStillOwed: recoveryStillOwedLine(input.recoveryStillOwedMs ?? 0, DAY_CARE_LEAST_RAID_MS) }
      : {}),
    saved: input.saved,
    ...(input.settledElsewhere ? { settledElsewhere: true } : {}),
    ...(input.settledElsewhere && input.takenUpElsewhere ? { takenUpElsewhere: true } : {}),
  };
}

/** `ExtractionReport.kitAtBase`, when the restock put anything back. */
function kitAtBaseOf(restocked: readonly Stack[]): { readonly kitAtBase?: string } {
  const kit = describeGroup({ pokemon: [], items: toReportItems(restocked) });
  return kit === null ? {} : { kitAtBase: kit };
}

/** True of any wipe: the restock adds only what the kit is short of, so a stocked vault is given nothing. */
function wipedBaseNote(fitToRaid: boolean, restocked: readonly Stack[], somethingWaits: boolean): string {
  const kit = describeGroup({ pokemon: [], items: toReportItems(restocked) });
  // The note is the screen's two-line help bar, which clips: "...waiting at
  // base, but nobody is fit to raid: revive a Pokémon at the Pokémon Center
  // first." needed three, and a friend whose only Pokémon had fainted read it
  // stop at "revive a Pokémon at the" (persona playtest, 23 Nov 2026).
  const notFit = 'Joy must revive somebody before you can raid.';
  if (kit !== null) {
    // What was lost stays lost; the kit is the last resort a wipe always leaves.
    // Not when the raid's finds wait where it fell: they are not lost yet.
    const waits = `${kit} ${restocked.length === 1 && restocked[0].quantity === 1 ? 'is' : 'are'} waiting at base.`;
    return fitToRaid
      ? somethingWaits
        ? `Oak keeps a starter kit for this: ${waits}`
        : `What you lost stays lost, but Oak keeps a starter kit for this: ${waits}`
      : `Oak's starter kit is at base: ${kit}. ${notFit}`;
  }
  return fitToRaid ? 'You still have what you need to raid again.' : `You have the supplies to raid again. ${notFit}`;
}


/**
 * The deployed party in the order it was deployed, then every Pokemon the raid
 * caught or was given, flagged with what the secure slot did for each member.
 * A catch goes down with the raid like the rest of them - it was named among
 * what "they stripped" off you and stood in no column of its own (playtest 47)
 * - and is often the one still standing, sent in once the party had fallen.
 *
 * The last-stand flag falls back to the final member rather than going missing:
 * a losing battle always has one Pokemon out when it ends, and a caller that
 * cannot name it should still get a line-up with a subject. Null names nobody:
 * the clock runs out on the whole line-up at once.
 */
function fallenParty(snapshot: RunSnapshot, lastStand: Pokemon | 'last' | null, waiting: readonly Pokemon[]): FallenPokemon[] {
  const deployed = snapshot.loadout?.party ?? [];
  const party = [...deployed, ...snapshot.caughtPokemon];
  const standing =
    lastStand === null ? null : party.includes(lastStand as Pokemon) ? lastStand : deployed[deployed.length - 1];
  return party.map((member) => ({
    ...toReportPokemon(member),
    secured: protectedPokemon(snapshot).includes(member),
    lastStand: member === standing,
    ...(waiting.includes(member) ? { waits: true as const } : {}),
  }));
}

/** Every Pokemon the raid's secure container protected. The partner is not one: it has its own place. */
function securedPokemon(snapshot: RunSnapshot): readonly Pokemon[] {
  return snapshot.secureSlot.pokemon ?? [];
}

/** Every Pokemon a wipe could not take: the partner, and whoever was in the container. */
function protectedPokemon(snapshot: RunSnapshot): readonly Pokemon[] {
  const partner = snapshot.secureSlot.partner;
  return partner === undefined ? securedPokemon(snapshot) : [partner, ...securedPokemon(snapshot)];
}

/**
 * A raid that walked a relic home - a piece of the old sea chart, the
 * smugglers' chest, a fossil (`RELIC_ITEM_IDS`) - is headlined by it: it is
 * the end of a hunt, or a secret found under its own sky, and graded by the
 * haul alone it read "You scraped out." under the chest a four-piece hunt
 * leads to (playtest 51, finding 2). The rarest first, when several came home.
 */
const RELIC_HEADLINES: readonly { readonly itemIds: readonly string[]; readonly headline: string }[] = [
  { itemIds: ['sea-chest'], headline: "You dug up the smugglers' chest!" },
  { itemIds: ['helix-fossil', 'dome-fossil'], headline: 'You brought a fossil home!' },
  { itemIds: ['chart-piece-1', 'chart-piece-2', 'chart-piece-3', 'bottled-chart'], headline: 'You found a piece of the old sea chart!' },
];

/**
 * The headline a relic carried home earns, or null when none was. Old Amber is
 * a fossil once Bill has his (`hub/errands.ts`, `afterwards`): only then is it
 * headlined as one, because before then it is his.
 */
function relicHeadline(found: ReportGroup, favoursInHand: readonly string[] | undefined): string | null {
  const home = new Set(found.items.map((item) => item.itemId));
  if (home.has('old-amber') && favoursInHand !== undefined && !favoursInHand.includes('old-amber')) {
    home.add('helix-fossil');
  }
  return RELIC_HEADLINES.find((relic) => relic.itemIds.some((id) => home.has(id)))?.headline ?? null;
}

/** Whether an item is a relic: what a secret or the treasure hunt turns up, once (`items.ts`). */
function isRelic(itemId: string): boolean {
  return (RELIC_ITEM_IDS as readonly string[]).includes(itemId);
}

/**
 * `emptyHanded` is a raid that banked nothing - no item, no Pokemon, no
 * contract, no gear - and is graded above empty only for the experience it
 * earned. "You got out with the goods." over "BANKED 0 ENTRIES" read as a
 * contradiction (veteran playtest, 20 Nov 2026), so it says what it did earn.
 */
function escapeHeadline(tier: HaulTier, emptyHanded: boolean, levelled: boolean, thinLoot = false, contractBanked = false): string {
  // A raid graded well for its job or its levels, with little carried, says
  // what earned it: 'You got out with the goods.' over ₽10 read as the grade
  // measuring something other than the haul (AI playtest, 22 Nov 2026).
  if (!emptyHanded && thinLoot && (tier === 'solid' || tier === 'loaded')) {
    if (contractBanked) {
      return 'You got out with the job done.';
    }
    if (levelled) {
      return 'You got out a little richer, and stronger.';
    }
  }
  if (emptyHanded && tier !== 'empty') {
    // 'Stronger' only when somebody levelled: over 'Nobody levelled.' it read
    // as the screen contradicting itself (AI playtest, 22 Nov 2026, six times).
    // Said as every other way out is ("You got out ..."): "Nothing banked, but
    // the experience came home." and "You came back stronger, if
    // empty-handed." were the only two that were not (the AI-stank hunt, 7 Dec 2026).
    return levelled ? 'You got out empty-handed, but stronger.' : 'You got out with nothing but experience.';
  }
  switch (tier) {
    case 'loaded':
      return 'You walked out loaded.';
    case 'solid':
      return 'You got out with the goods.';
    case 'thin':
      // Not "You scraped out.", which reads as a narrow escape: both AI
      // playtesters took it for a near miss on raids with minutes still on the
      // clock (20 Nov 2026). A thin haul is a small one, and the line says so.
      return 'You got out with a little.';
    case 'empty':
      return 'You got out clean, and empty.';
  }
}

function wipeHeadline(cause: WipeCause | undefined, secured: ReportGroup, partner: ReportPokemon | undefined): string {
  if (cause === 'timer') {
    return 'The clock ran out with you still inside.';
  }
  return isEmptyGroup(secured) && partner === undefined ? 'You went down with everything on you.' : 'You went down.';
}

/** `fieldHaul` is the ledger less whatever the contract paid. */
/**
 * What came home in THE LOCKER, said after what rode out at risk: said only
 * lower on the screen, "5 Poké Balls and your Raid pack rode out unprotected
 * and came home" read as the Potions in the locker being lost (the overnight
 * retest's tidy packer, 23 Nov 2026).
 */
function lockerLine(secured: ReportGroup | undefined): string {
  const held = secured === undefined ? null : describeGroup(secured);
  return held === null ? '' : ` ${capitalise(held)} came home in THE LOCKER.`;
}

/** Whether what rode out at risk is said as more than one thing: two names, or a count past one. */
function riskedAreMany(risked: ReportGroup, pack: ReportPack | null): boolean {
  const named = risked.pokemon.length + risked.items.length + (pack === null ? 0 : 1);
  return named > 1 || risked.items.some((item) => item.quantity > 1 && item.itemId !== CURRENCY_ITEM_ID);
}

function escapeSummary(
  fieldHaul: ReportGroup,
  risked: ReportGroup,
  contractComplete: boolean,
  progress: readonly ReportProgress[],
  gear: readonly ReportGear[],
  pack: ReportPack | null,
  missedGate?: string,
  secured?: ReportGroup,
): string {
  const lost = missedGate === undefined ? null : `Job unpaid: ${missedGate}.`;
  // A catch of a kind already in the team: "Banked Pidgey. Pidgey, Rattata
  // ... rode out" named two Pokémon one way (break-it test, 23 Nov 2026).
  const twice = namesSeenTwice([...fieldHaul.pokemon, ...risked.pokemon]);
  const haul = describeStakes(fieldHaul, [], null, twice);
  const carried = gear.filter((piece) => piece.fate === 'found');
  // The pack is never protected, so a raid that wore one never took nothing in
  // exposed. What did ride out is named, never counted: "One entry" was ledger
  // talk, and read beside CARRIED AT RISK - Potion x3 - it was not even the
  // count the player could see.
  const riskLine = isEmptyGroup(risked)
    ? pack === null
      ? 'Nothing you took in was at risk.'
      : `Only your ${pack.name} was at risk.`
    : // "rode out unprotected" was a briefing's words (the first-hour words pass,
      // 2 Dec 2026), and "3 Poké Balls and your Raid pack: at risk, and home
      // safe." a label stuck on a list (the first-missions hunt, 6 Dec 2026).
      `${capitalise(describeStakes(risked, [], pack, twice) ?? '')} ${riskedAreMany(risked, pack) ? 'were' : 'was'} at risk, and came home safe.${lockerLine(secured)}`;
  if (haul === null) {
    // A raid that levelled a Pokemon, or walked a piece of gear out of the
    // field, is not an empty raid - and saying "no new haul" about it was the
    // screen's own contradiction.
    const earned =
      carried.length > 0
        ? `${listNames(carried)} came out of the field with you.`
        : progressSummary(progress);
    const opening = contractComplete ? 'Job done.' : earned === null ? 'Nothing new.' : null;
    return [lost, opening, earned, riskLine].filter((part) => part !== null).join(' ');
  }
  return [lost, `${contractComplete ? 'Job done, and you brought home ' : 'You brought home '}${haul}. ${riskLine}`]
    .filter((part) => part !== null)
    .join(' ');
}

function wipeSummary(
  cause: WipeCause | undefined,
  gone: string | null,
  secured: ReportGroup,
  partner: ReportPokemon | undefined,
  waiting: ReportGroup | undefined,
): string {
  // The headline already says the clock ran out ("The clock ran out with you
  // still inside."), and "Time ran out." under it said it twice in a row (the
  // later-missions hunt, 6 Dec 2026).
  const opening = cause === 'timer' ? '' : 'The raid ended where you fell.';
  // Said whichever way the rest went, because it is the one thing a FireRed
  // player fears for and the one thing no wipe can touch.
  // A fainted partner did not come home "with you": it was carried, as one come
  // back from where it fell is (`cameBack`) - "BULBASAUR, your partner, came
  // home with you." sat over its fainted card (the AI-stank hunt, 7 Dec 2026).
  const home =
    partner === undefined
      ? ''
      : ` ${fireRedCaps(partner.name)}, your partner, ${partner.currentHp <= 0 ? 'was carried home' : 'came home with you'}.`;
  const where = waitingLine(waiting);
  const left = where === null ? '' : ` ${where}`;
  if (gone === null) {
    return `${opening}${left}${where === null ? ' Nothing was taken from you.' : ''}${home}`.trim();
  }
  const kept = describeGroup(secured);
  return `${opening}${left} You lost ${gone}.${home}${
    kept === null ? (partner === undefined ? ' Nothing was protected.' : '') : ` THE LOCKER held ${kept}.`
  }`.trim();
}

/**
 * What the secure-slot decision was worth. `riskedDescription` is everything outside the
 * slot: what a wipe would have taken from a survived raid, or what it did take
 * from a lost one - pack and gear included, because neither is ever protected.
 */
function gambleVerdict(escaped: boolean, secured: ReportGroup, riskedDescription: string | null): string {
  const securedDescription = describeGroup(secured);
  if (escaped) {
    if (riskedDescription === null) {
      return securedDescription === null
        ? 'You jumped in with nothing to lose, so THE LOCKER had nothing to do.'
        : `Everything you took in was protected, so the raid was never a gamble.`;
    }
    // "A wipe would have cost you": wipe is a raider's word for a whole team down.
    return `Had you gone down, you would have lost ${riskedDescription}.`;
  }
  if (securedDescription === null) {
    return riskedDescription === null
      ? 'There was nothing in THE LOCKER, and nothing outside it either.'
      : `THE LOCKER was empty, so ${riskedDescription} went with the raid.`;
  }
  return riskedDescription === null
    ? // In the words the rail and the pack say it in, SAFE and AT RISK: "did not
      // make it" and "exposed" were nobody's words (the first-missions hunt, 6
      // Dec 2026). What was lost is not listed again: the summary over this
      // panel has just said it, and listed twice the verdict ran past the
      // panel's fold on a newcomer's first loss.
      `THE LOCKER brought ${securedDescription} home. Nothing else was at risk.`
    : `THE LOCKER brought ${securedDescription} home. The raid kept the rest.`;
}

/**
 * Supplies burned during the raid: what was carried in, plus what was picked up,
 * minus what was still in the bag at the end and what was put down for room.
 */
/** What beat you, with the medicine that never came out of the pack said after it. */
function beatenByLine(fact: string | undefined, unused: string | null): { readonly beatenBy?: string } {
  const line = [fact, unused].filter((part): part is string => Boolean(part)).join(' ');
  return line ? { beatenBy: line } : {};
}

/**
 * The medicine a lost raid was still carrying, when it drank none: "You never
 * used your 3 Potions." Every wipe of the first-hour critic's evening (3 Dec 2026,
 * finding 3) fell with Potions in the pack, and the report said "Nothing used"
 * in one place and "YOUR PACK IS LOST: 3 Potions" in another without ever
 * putting the two together. Only medicine that heals HP is named - a Potion is
 * the answer to being knocked out, an Antidote is not - and nothing is said
 * once any medicine was drunk, because that raid was already healing.
 *
 * Said as an answer, because "What beat you?" stands in front of it, and in
 * the report's own sentence case for things: "What beat you? 2 POTIONS never
 * used." answered nothing, a line under "You lost PIDGEY and 2 Potions." (the
 * AI-stank hunt, 7 Dec 2026).
 */
export function unusedMedicineLine(carriedOut: BagContents | undefined, spent: readonly ReportItem[] | undefined): string | null {
  if (carriedOut === undefined || spent === undefined) {
    return null;
  }
  const isMedicine = (itemId: string) => getItemById(itemId)?.category === ItemCategory.Medicine;
  if (spent.some((item) => item.quantity > 0 && isMedicine(item.itemId))) {
    return null;
  }
  const heals = Object.entries(carriedOut).filter(
    ([itemId, quantity]) => quantity > 0 && getItemById(itemId)?.effect.type === 'heal',
  );
  if (heals.length === 0) {
    return null;
  }
  const named = heals.map(([itemId, quantity]) => `your ${quantity === 1 ? '' : `${quantity} `}${itemNameFor(itemId, quantity)}`);
  const list = named.length === 1 ? named[0] : `${named.slice(0, -1).join(', ')} or ${named[named.length - 1]}`;
  return `You never used ${list}.`;
}

function suppliesSpent(snapshot: RunSnapshot, carriedOut: BagContents): ReportItem[] {
  const held = new Map<string, number>();
  for (const { itemId, quantity } of [...(snapshot.loadout?.items ?? []), ...snapshot.foundItems]) {
    held.set(itemId, (held.get(itemId) ?? 0) + quantity);
  }
  for (const { itemId, quantity } of snapshot.droppedItems) {
    held.set(itemId, (held.get(itemId) ?? 0) - quantity);
  }
  return toReportItems(
    [...held].map(([itemId, quantity]) => ({
      itemId,
      quantity: quantity - (carriedOut[itemId] ?? 0),
    })),
  );
}

/**
 * What became of somebody's errand (`../hub/errands`), said plainly whichever
 * way it went: home and waiting to be handed over, lost with the pack, or
 * picked up and then put down again - dropped from the pack for room, which a
 * raid that walks out can do as easily as one that does not - each a thing to
 * own up to at base, because the giver asks after anything found and not
 * brought home.
 */
function errandLines(
  banked: readonly ReportItem[],
  lost: readonly ReportItem[],
  secured: readonly ReportItem[],
  found: readonly string[],
  favoursInHand: readonly string[] | undefined,
  waiting: readonly ReportItem[] = [],
): string[] {
  const wantedFor = (itemId: string) => {
    const errand = errandForItem(itemId);
    return errand && (favoursInHand === undefined || favoursInHand.includes(errand.id)) ? errand : undefined;
  };
  const named = (items: readonly ReportItem[]) =>
    items.flatMap((item) => {
      const errand = wantedFor(item.itemId);
      return errand ? [{ errand, thing: item.label.toUpperCase() }] : [];
    });
  const accounted = new Set([...banked, ...lost, ...secured, ...waiting].map((item) => item.itemId));
  const leftBehind = found.flatMap((itemId) => {
    const errand = accounted.has(itemId) ? undefined : wantedFor(itemId);
    const label = ITEM_DEFINITIONS.find((item) => item.id === itemId)?.displayName;
    return errand && label ? [{ errand, thing: label.toUpperCase() }] : [];
  });
  return [
    // A mission come home is a row of its own (`missionsBroughtHome`), never a line.
    ...named([...banked, ...secured])
      .filter(({ errand }) => missionTitle(errand) === undefined)
      .map(({ errand, thing }) => `${thing} is home - take it to ${giverCalled(errand)}`),
    // The giver as every line calls them: "Nurse Joy will want to hear" beside
    // JOY everywhere else (the missions tester, 6 Dec 2026).
    ...named(lost).map(({ errand, thing }) => `${thing} went down with the pack - ${giverCalled(errand)} will want to hear`),
    // Lost with the raid, it lies where the player fell, and the next raid goes for it (`base/bankMissions.ts`).
    ...named(waiting).map(({ thing }) => `${thing} waits where you fell - get it next raid`),
    ...leftBehind.map(({ errand, thing }) => `${thing} was left behind - ${giverCalled(errand)} will want to hear`),
  ];
}

/**
 * The missions whose thing is home: banked with the pack, or kept in the
 * secure container through a wipe. Each once, in the order the banks lift.
 */
function missionsBroughtHome(home: readonly ReportItem[], favoursInHand: readonly string[] | undefined): { readonly missionsHome?: readonly ReportMission[] } {
  const errands = new Map<string, Errand>();
  for (const item of home) {
    const errand = errandForItem(item.itemId);
    if (errand && (favoursInHand === undefined || favoursInHand.includes(errand.id))) {
      errands.set(errand.id, errand);
    }
  }
  const missions = [...errands.values()].flatMap((errand) => {
    const mission = missionTitle(errand);
    return mission ? [{ ...mission, itemId: errand.itemId }] : [];
  });
  return missions.length === 0 ? {} : { missionsHome: missions.sort((one, other) => one.number - other.number) };
}

function pressureLines(
  snapshot: RunSnapshot,
  escaped: boolean,
  leftBehind: readonly string[],
): string[] {
  const lines: string[] = [];
  // First, because it is the only line here that is about the next raid rather
  // than about this one. A raid is for something, and this is the screen saying
  // what it was for and that you did not get it.
  if (leftBehind.length > 0) {
    const named = [...new Set(leftBehind)].map((name) => name.toUpperCase());
    // It said "- you walked out past it", which got 'it' and 'them' wrong of a
    // prize of two (persona playtest, 23 Nov 2026) and told the player off.
    lines.push(`Left behind: ${named.join(', ')}`);
  }
  if (snapshot.hunterFlees > 0) {
    const clockCost = Array.from({ length: snapshot.hunterFlees }, (_unused, index) =>
      hunterFleePenaltyMs(index),
    ).reduce((total, penalty) => total + penalty, 0);
    lines.push(
      `${snapshot.hunterFlees === 1 ? 'One escape' : `${snapshot.hunterFlees} escapes`} from the hunter, for ${formatRaidClock(clockCost)} off the clock`,
    );
  }
  if (snapshot.defeatedTrainers > 0) {
    lines.push(
      `${snapshot.defeatedTrainers} ${snapshot.defeatedTrainers === 1 ? 'trainer' : 'trainers'} beaten`,
    );
  }
  if (snapshot.visitedMapIds.length > 1) {
    lines.push(`${snapshot.visitedMapIds.length} areas crossed`);
  }
  if (snapshot.isEnraged && escaped) {
    lines.push('Out after the clock ran out');
  }
  return lines;
}

/**
 * What every Pokemon that came home learned, most improved first.
 *
 * Only Pokemon that come home are listed. A wipe deletes everything outside the
 * secure slot, so reporting a level on a Pokemon the same screen says is gone
 * for good would be the cruellest possible way to be wrong.
 */
/**
 * The gear each deployed Pokemon is holding at the end of the raid, and whether
 * it came home.
 *
 * A survived raid keeps everything, so every held piece is `kept` - and one the
 * Pokemon was not carrying at deploy is `found`, because being handed a piece by
 * a boss and walking it out is the whole moment. A lost raid keeps only what the
 * secure slot protected; everything else went down with its holder and is named
 * as lost, which is the one thing a result screen must never round off.
 */
function partyGear(snapshot: RunSnapshot, escaped: boolean): ReportGear[] {
  const party = snapshot.loadout?.party ?? [];
  return party.flatMap((member, index) => {
    const label = heldItemName(member.heldItemId);
    if (member.heldItemId === null || label === undefined) {
      return [];
    }
    const kept = escaped || protectedPokemon(snapshot).includes(member);
    return [{
      itemId: member.heldItemId,
      label,
      holder: member.name,
      fate: !kept
        ? ('lost' as const)
        : snapshot.deployedHeldItems[index] === member.heldItemId
          ? ('kept' as const)
          : ('found' as const),
      ...(!escaped && member === snapshot.secureSlot.partner ? { onPartner: true as const } : {}),
    }];
  });
}

/** What the gear did for this raid, in the voice the progress line uses. */
/**
 * The pack the raid was carried in, read off the loadout the raid deployed with.
 *
 * Nothing but the loadout knows it: the pack never enters the bag, so the
 * supply accounting cannot see it, and the secure container cannot protect it -
 * the container is something the pack is carried *past*, not something the pack
 * is inside.
 */
function raidPack(snapshot: RunSnapshot, escaped: boolean): ReportPack | null {
  const itemId = snapshot.loadout?.packItemId;
  if (!isPackId(itemId)) {
    return null;
  }
  return {
    itemId,
    name: packName(itemId),
    squares: packSquares(itemId),
    fate: escaped ? 'kept' : 'lost',
  };
}

function packSummary(pack: ReportPack | null): string | null {
  if (pack === null) {
    return null;
  }
  // Come home, it says nothing: its row's CAME HOME says it, and the
  // sentence under it named the pack a second time.
  return pack.fate === 'kept'
    ? null
    : `Your ${pack.name} went down with the raid - ${pack.squares} squares, gone. Whatever else you own is still at base.`;
}

function gearSummary(gear: readonly ReportGear[], escaped: boolean): string | null {
  if (gear.length === 0) {
    return null;
  }
  const lost = gear.filter((piece) => piece.fate === 'lost');
  const found = gear.filter((piece) => piece.fate === 'found');
  if (!escaped) {
    // A lost raid brings gear home two ways, and they are two places: on the
    // partner, in its own place, and on whoever was in the container.
    const kept = gear.filter((piece) => piece.fate !== 'lost');
    const onPartner = kept.filter((piece) => piece.onPartner);
    const secured = kept.filter((piece) => !piece.onPartner);
    return [
      lost.length > 0
        ? `${listNames(lost)} went down with the raid. Gear is carried by the trainers holding the gates, and each of them has it once.`
        : '',
      onPartner.length > 0 ? `${listNames(onPartner)} came home with your partner, in its own place.` : '',
      secured.length > 0 ? `${listNames(secured)} came home in THE LOCKER.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }
  return found.length > 0
    ? `${listNames(found)} came out of the field with you.`
    : `${listNames(gear)} came home still held.`;
}

/** The badges `bossesBeaten` won, in the case's order, as the verdict window says them. */
function badgeLines(bossesBeaten: readonly string[]): { readonly badgesWon?: readonly string[] } {
  const won = BADGES.filter((badge) => bossesBeaten.includes(badge.bossId));
  return won.length === 0
    ? {}
    : { badgesWon: won.map((badge) => `You won the ${badge.name}! ${badge.keeper} no longer holds ${badge.held}.`) };
}

function listNames(gear: readonly ReportGear[]): string {
  const names = gear.map((piece) => `${fireRedCaps(piece.holder)}'s ${piece.label}`);
  return names.length === 1
    ? names[0]
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function partyProgress(snapshot: RunSnapshot, escaped: boolean): ReportProgress[] {
  const party = snapshot.loadout?.party ?? [];
  return party
    .map((member, index) => ({ member, before: snapshot.deployedExperience[index] }))
    .filter(({ member, before }) =>
      before !== undefined &&
      member.experience > before &&
      (escaped || protectedPokemon(snapshot).includes(member)))
    .map(({ member, before }) => ({
      name: member.name,
      dexId: member.base.dexId,
      fromLevel: levelForExperience(before, member.level, member.base.growthRate),
      toLevel: member.level,
      experienceGained: member.experience - before,
      experienceToNextLevel: Math.max(
        0,
        experienceForLevel(member.level + 1, member.base.growthRate) - member.experience,
      ),
      ...(member.shiny ? { shiny: true as const } : {}),
    }))
    .sort((a, b) => b.toLevel - b.fromLevel - (a.toLevel - a.fromLevel)
      || b.experienceGained - a.experienceGained);
}

/** How far through `level` a total of experience stands, 0 to 1; 1 at the last level there is. */
function throughLevel(experience: number, level: number, growthRate: Pokemon['base']['growthRate']): number {
  if (level >= MAX_LEVEL) {
    return 1;
  }
  const floor = experienceForLevel(level, growthRate);
  const span = experienceForLevel(level + 1, growthRate) - floor;
  return span <= 0 ? 1 : Math.max(0, Math.min(1, (experience - floor) / span));
}

/** The team a raid that got out walked out with, and how far each one's bar moved. */
function teamThatWalkedOut(snapshot: RunSnapshot): ReportTeamMate[] {
  return (snapshot.loadout?.party ?? []).map((member, index) => {
    const before = snapshot.deployedExperience[index] ?? member.experience;
    const fromLevel = levelForExperience(before, member.level, member.base.growthRate);
    return {
      ...toReportPokemon(member),
      fromLevel,
      barFrom: fromLevel < member.level ? 0 : throughLevel(before, member.level, member.base.growthRate),
      barTo: throughLevel(member.experience, member.level, member.base.growthRate),
    };
  });
}

/**
 * The level a total of experience buys, walked down from the level the Pokemon
 * is at now. Level is a function of experience through one curve, so deriving
 * the starting level is safer than storing a second number that can disagree.
 */
function levelForExperience(
  experience: number,
  currentLevel: number,
  growthRate: Pokemon['base']['growthRate'],
): number {
  let level = currentLevel;
  while (level > 1 && experience < experienceForLevel(level, growthRate)) {
    level -= 1;
  }
  return level;
}

/** "BULBASAUR came home at level 7", or null when nobody levelled. */
function describeLevels(progress: readonly ReportProgress[]): string | null {
  const levelled = progress.filter((entry) => entry.toLevel > entry.fromLevel);
  if (levelled.length === 0) {
    return null;
  }
  const names = levelled.map((entry) => `${fireRedCaps(entry.name)} at level ${entry.toLevel}`);
  return `${capitalise(joinList(names))} came home.`;
}

/**
 * One sentence about what the party earned. A level is the headline; short of
 * one, how close the nearest Pokemon came is the more useful thing to say than
 * a raw experience total nobody can price.
 */
function progressSummary(progress: readonly ReportProgress[]): string | null {
  if (progress.length === 0) {
    return null;
  }
  const levelled = describeLevels(progress);
  if (levelled !== null) {
    return levelled;
  }
  const closest = progress.reduce((best, entry) =>
    entry.experienceToNextLevel < best.experienceToNextLevel ? entry : best);
  return `Nobody levelled. ${fireRedCaps(closest.name)} came out ${closest.experienceToNextLevel} experience short of level ${closest.toLevel + 1}.`;
}

/**
 * Money is counted in single Pokedollars and everything else in things, so one
 * pile on the ground must not outweigh a Pokemon: a pile is one find.
 */
const POKEDOLLARS_TO_A_FIND = 40;

function haulPoints(item: ReportItem): number {
  return item.itemId === CURRENCY_ITEM_ID ? Math.ceil(item.quantity / POKEDOLLARS_TO_A_FIND) : item.quantity;
}

/** What was carried home, scored as `gradeHaul` scores it, without the job or the experience. */
function lootScore(ledger: ReportGroup, gear: readonly ReportGear[]): number {
  // Gear carried out of the field counts, and counts high: it comes off a boss
  // once per save, so walking one home is the rarest thing a raid can do.
  const carriedGear = gear.filter((piece) => piece.fate === 'found').length;
  // A relic counts as gear does, and for the same reason: each one is found once a save.
  const relics = ledger.items.filter((item) => isRelic(item.itemId)).reduce((total, item) => total + item.quantity, 0);
  return (
    ledger.pokemon.length * 3 +
    ledger.items.filter((item) => !isRelic(item.itemId)).reduce((total, item) => total + haulPoints(item), 0) +
    relics * 4 +
    carriedGear * 4
  );
}

function gradeHaul(
  ledger: ReportGroup,
  contractComplete: boolean,
  escaped: boolean,
  progress: readonly ReportProgress[],
  gear: readonly ReportGear[],
): HaulTier {
  if (!escaped) {
    return 'empty';
  }
  // Experience counts towards the haul, because it is the only thing a raid
  // pays that the ledger cannot hold: without it a raid that took a starter to
  // level 7 - the level the whole early game is priced against - was graded
  // "You got out clean, and empty."
  const levelsGained = progress.reduce((total, entry) => total + entry.toLevel - entry.fromLevel, 0);
  const score =
    lootScore(ledger, gear) +
    (contractComplete ? 4 : 0) +
    levelsGained * 2 +
    (progress.length > 0 ? 1 : 0);
  if (score === 0) {
    return 'empty';
  }
  if (score <= 2) {
    return 'thin';
  }
  return score <= 6 ? 'solid' : 'loaded';
}

/**
 * "Bulbasaur and 3 Potions", or null when the group holds nothing.
 *
 * Exported so the defeat sequence names a loss in the same words the report
 * beneath it uses; two phrasings of one loss is how they drift apart.
 */
/** Names more than one of `members` answers to, which a sentence must then tell apart by level. */
function namesSeenTwice(members: readonly { readonly name: string }[]): ReadonlySet<string> {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const { name } of members) {
    (seen.has(name) ? twice : seen).add(name);
  }
  return twice;
}

export function describeGroup(group: ReportGroup): string | null {
  return describeStakes(group, [], null);
}

/**
 * "Bulbasaur, Bulbasaur's Leftovers and your Raid pack": a group, the gear
 * riding on Pokemon and the pack, in the one sentence - or null for nothing.
 */
function describeStakes(
  group: ReportGroup,
  gear: readonly ReportGear[],
  pack: ReportPack | null,
  twice: ReadonlySet<string> = new Set(),
): string | null {
  const parts = [
    // A Pokémon in the capitals the battle and every box name one in: "Bulbasaur,
    // your partner, came home with you." and "THE LOCKER held Magnemite." sat
    // under "Knocked out by EEVEE's TACKLE" (the later-missions hunt, 7 Dec 2026).
    ...group.pokemon.map((member) => (twice.has(member.name) ? `${fireRedCaps(member.name)} Lv ${member.level}` : fireRedCaps(member.name))),
    // The catalogue owns the plural, and money is not counted at all: "₽40",
    // never "40 Scrips", which is what this line printed in a playtest.
    // A pack in the list beside the worn one was found on the raid, and named
    // plainly the two read as one thing twice: "1 Raid pack and your Raid pack".
    // One of a thing is "a Potion", as a sentence says it: "1 Potion, ₽32, 1
    // Medicine bag" read as a stock list (the first-missions hunt, 6 Dec 2026).
    ...group.items.map((item) =>
      pack !== null && isPackId(item.itemId)
        ? item.quantity === 1
          ? `a spare ${itemNameFor(item.itemId, 1)}`
          : `${item.quantity} spare ${itemNameFor(item.itemId, item.quantity)}`
        : // A favour's thing by the name every line gives it, over the ribbon
          // that says JOY'S MEDICINE BAG: "and a Medicine bag" (the first-missions hunt, 6 Dec 2026).
          item.quantity === 1 && errandForItem(item.itemId) !== undefined
          ? errandThingSaid(errandForItem(item.itemId)!)
          : item.quantity === 1 && item.itemId !== CURRENCY_ITEM_ID
            ? withArticle(itemNameFor(item.itemId, 1))
            : itemAmountFor(item.itemId, item.quantity),
    ),
    ...gear.map((piece) => `${fireRedCaps(piece.holder)}'s ${piece.label}`),
    ...(pack === null ? [] : [`your ${pack.name}`]),
  ];
  return parts.length === 0 ? null : joinList(parts);
}

/**
 * The count on the result's ledger pane lid: the rows under its heading that
 * went the heading's way, the pack and the gear drawn in the same window
 * included ("1 ENTRY" over two GONE rows read as the screen miscounting what
 * was lost), and rows counted as drawn, found and paid apart. A loss that left
 * things where it fell is headed WHERE YOU FELL, and counts only those: summed
 * with everything GONE FOR GOOD under them, a raid that lost its key and ₽90
 * by the hoard read "WHERE YOU FELL 7" over two things (missions first-hour
 * playtest, 6 Dec 2026).
 */
export function ledgerCount(report: ExtractionReport): number {
  if (report.waiting) {
    return report.waiting.pokemon.length + report.waiting.items.length;
  }
  const rows =
    report.ledgerFound.pokemon.length + report.ledgerFound.items.length + report.ledgerPaid.pokemon.length + report.ledgerPaid.items.length;
  return report.outcome === 'ESCAPED'
    ? rows + report.gear.filter((piece) => piece.fate === 'found').length
    : rows + report.gear.filter((piece) => piece.fate === 'lost').length + (report.pack?.fate === 'lost' ? 1 : 0);
}

/**
 * What waits where a lost raid fell, as a sentence: "PIDGEY and JOY's MEDICINE
 * BAG wait where you fell, for one raid." Null when nothing does.
 */
export function waitingLine(waiting: ReportGroup | undefined): string | null {
  const named = waiting === undefined ? null : describeStakes(waiting, [], null);
  if (waiting === undefined || named === null) {
    return null;
  }
  return `${capitalise(named)} ${riskedAreMany(waiting, null) ? 'wait' : 'waits'} where you fell, for one raid.`;
}

/**
 * What a lost raid took, in the words the report beneath the defeat sequence
 * uses: the ledger, the gear that went down with its holder, and the pack.
 * Exported so the line-up and the report cannot name one loss two ways.
 */
export function describeLoss(report: ExtractionReport): string | null {
  return describeStakes(
    report.ledger,
    report.gear.filter((piece) => piece.fate === 'lost'),
    report.pack?.fate === 'lost' ? report.pack : null,
  );
}

/**
 * Everything a survived raid ended holding outside the secure slot: the
 * deployed party it did not protect, every Pokemon it was carrying home, and
 * whatever was in the pack that the slot was not holding - found or brought.
 * A contract's reward is paid at base and was never in the pack, so it is read
 * off the pack rather than the ledger.
 */
function exposedGroup(
  snapshot: RunSnapshot,
  risked: ReportGroup,
  securedItems: readonly Stack[],
  carriedOut: BagContents | undefined,
): ReportGroup {
  return {
    pokemon: [...risked.pokemon, ...snapshot.caughtPokemon.map(toReportPokemon)],
    items:
      carriedOut === undefined
        ? risked.items
        : toReportItems(
          subtractStacks(
            Object.entries(carriedOut).map(([itemId, quantity]) => ({ itemId, quantity: quantity ?? 0 })),
            securedItems,
          ),
        ),
  };
}

/** The gear on every deployed Pokemon neither the partner's place nor the secure slot was protecting. */
function exposedGear(snapshot: RunSnapshot): ReportGear[] {
  return (snapshot.loadout?.party ?? [])
    .filter((member) => !protectedPokemon(snapshot).includes(member))
    .flatMap((member) => {
      const label = heldItemName(member.heldItemId);
      return member.heldItemId === null || label === undefined
        ? []
        : [{ itemId: member.heldItemId, label, holder: member.name, fate: 'kept' as const }];
    });
}

function joinList(parts: readonly string[]): string {
  if (parts.length <= 1) {
    return parts[0] ?? '';
  }
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

function countGroup(group: ReportGroup): number {
  return group.pokemon.length + group.items.length;
}

function isEmptyGroup(group: ReportGroup): boolean {
  return countGroup(group) === 0;
}

function toReportPokemon(pokemon: Pokemon): ReportPokemon {
  return {
    name: pokemon.name,
    dexId: pokemon.base.dexId,
    level: pokemon.level,
    currentHp: pokemon.currentHp,
    maxHp: pokemon.maxHp,
    ...(pokemon.shiny ? { shiny: true as const } : {}),
  };
}

function toReportItems(items: readonly Stack[]): ReportItem[] {
  const quantities = new Map<string, number>();
  for (const { itemId, quantity } of items) {
    quantities.set(itemId, (quantities.get(itemId) ?? 0) + quantity);
  }
  return [...quantities]
    .filter(([, quantity]) => quantity > 0)
    .map(([itemId, quantity]) => ({ itemId, label: itemLabel(itemId), quantity }));
}

/**
 * The deployed supplies that are still in the pack at the end of the raid.
 *
 * Capped per item by what was deployed, because anything beyond that was found
 * in the field and is the ledger's to list. Without a pack to read, the loadout
 * is reported as it was deployed.
 */
function survivingLoadoutItems(
  loadout: readonly Stack[],
  carriedOut: BagContents | undefined,
): readonly Stack[] {
  if (carriedOut === undefined) {
    return loadout;
  }
  return toReportItems(loadout).map(({ itemId, quantity }) => ({
    itemId,
    quantity: Math.min(quantity, carriedOut[itemId] ?? 0),
  }));
}

function subtractStacks(items: readonly Stack[], removed: readonly Stack[]): Stack[] {
  const remaining = new Map<string, number>();
  for (const { itemId, quantity } of items) {
    remaining.set(itemId, (remaining.get(itemId) ?? 0) + quantity);
  }
  for (const { itemId, quantity } of removed) {
    remaining.set(itemId, (remaining.get(itemId) ?? 0) - quantity);
  }
  return [...remaining]
    .filter(([, quantity]) => quantity > 0)
    .map(([itemId, quantity]) => ({ itemId, quantity }));
}

function itemLabel(itemId: string): string {
  return (
    ITEM_DEFINITIONS.find((item) => item.id === itemId)?.displayName ??
    itemId.replaceAll('-', ' ')
  );
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
