import { isContractBankable, type RaidContract } from './contracts';
import type { RunSnapshot } from '../run/RunManager';
import { workLeftByContract } from '../world/workedLandmarks';
import { boardContracts, type StandingBoardProgress } from './standingBoard';

/** What became of the contract a raid carried, as its result screen needs it. */
export interface ContractOutcome {
  /** This exit banked it. */
  readonly banked: boolean;
  /** The save paid it out - false when it had been banked on an earlier raid. */
  readonly granted: boolean;
  readonly stopsComplete: boolean;
  readonly exitLabel: string;
  /**
   * The progress the next board will be dealt from - the save as it stands
   * *after* this raid, bosses beaten in it included.
   */
  readonly progressAfter: StandingBoardProgress;
}

/**
 * Whether the board the player is about to be shown still lists this contract.
 * The board is a pure function of progress and a raid changes progress: the
 * sealed contract is drawn behind a gate still shut, so the raid that beats its
 * boss to reach the stop is the raid that takes it off the board.
 */
export function isStillOnBoard(contract: RaidContract, progressAfter: StandingBoardProgress): boolean {
  // A standing contract's id is its round and its map, which a redealt board
  // shares with the one it replaced - so the id alone would call PAST THE
  // ORCHARD FENCE the same contract as PAST THE TOLL BRIDGE.
  const asked = JSON.stringify([contract.name, contract.markers, contract.requiredExitLabel]);
  return boardContracts(progressAfter).some(
    (offer) =>
      offer.id === contract.id &&
      JSON.stringify([offer.name, offer.markers, offer.requiredExitLabel]) === asked,
  );
}

/**
 * The way a job was lost at the very last step - every stop made, and walked
 * out of the wrong exit - as `SMUGGLERS' PATH is not DEER GAP`, or null when
 * that is not what happened. The result screen's summary leads with it: said
 * only in the contract's own row, which is the last thing in its pane, it was
 * under the fold, under a verdict of "You got out with a little.", on the one
 * raid where the player most needed telling (break-it test, 23 Nov 2026).
 */
export function missedGate(contract: RaidContract, outcome: ContractOutcome): string | null {
  return !outcome.banked && outcome.stopsComplete && contract.requiredExitLabel
    ? `${outcome.exitLabel} is not ${contract.requiredExitLabel}`
    : null;
}

/**
 * The same loss as the result's opening moment says it, in the words the raid
 * used when the thing was lifted - "Only one bike can carry it home!" - rather
 * than two gates' names: "Only one bike could carry the case home, so the job
 * went unpaid." The moment said "Nothing found this time." to a player who had
 * carried the case all the way out, and NEXT JOB: THE CASE under it with no
 * reason (the later-missions hunt, 6 Dec 2026). Null when `missedGate` is.
 */
export function missedRideLine(contract: RaidContract, outcome: ContractOutcome, rideNoun: string): string | null {
  if (missedGate(contract, outcome) === null) {
    return null;
  }
  return `Only one ${rideNoun} could carry ${jobThing(contract)} home, so the job went unpaid.`;
}

/** What a job with one ride home has the player carry, as the raid says it when it is lifted. */
function jobThing(contract: RaidContract): string {
  return contract.standingTemplate === 'dispatch' ? 'the case' : contract.standingTemplate === 'sealed' ? 'the box' : 'the job';
}

/**
 * Asked on a ride that cannot bank the job in hand, before it leaves: "This
 * bike can't carry the case. Leave without it?", NO first, because YES cannot
 * be taken back. Stepping onto any open ride used to leave at once, and the
 * job went unpaid without a word until the result (the later-missions hunt, 6
 * Dec 2026). Null when this ride banks it, or when nothing is in hand yet.
 */
export function wrongRidePrompt(
  contract: RaidContract,
  snapshot: Pick<RunSnapshot, 'contractSteps'>,
  exitLabel: string,
  rideNoun: string,
): { readonly lines: readonly string[]; readonly options: readonly string[]; readonly selected: number } | null {
  if (
    contract.requiredExitLabel === undefined ||
    !isContractBankable(contract, snapshot, contract.requiredExitLabel) ||
    isContractBankable(contract, snapshot, exitLabel)
  ) {
    return null;
  }
  const thing = jobThing(contract);
  return {
    lines:
      thing === 'the job'
        ? [`This ${rideNoun} won't finish the job.`, 'Leave anyway?']
        : [`This ${rideNoun} can't carry ${thing}.`, 'Leave without it?'],
    options: ['YES', 'NO'],
    selected: 1,
  };
}

/**
 * The result screen's line for a contract. It promises the contract back only
 * when the board that will be dealt holds it: "stays on the board" was once said
 * of a sealed contract to a player who had just beaten its boss, and the board
 * they walked back to had a different contract on it.
 */
export function contractReportLine(contract: RaidContract, outcome: ContractOutcome): string {
  if (outcome.banked) {
    // What the world keeps is said on the raid that bought it and never again:
    // it is a change to the map, so a player who reads it once knows to expect
    // it, and `world/workedLandmarks.ts` derives it from this same list.
    const kept = workLeftByContract(contract.id);
    return outcome.granted
      ? `${contract.reward.summary}${kept ? ` ${kept.note}` : ''}`
      : 'Already banked on an earlier raid, so there is no new unlock this time.';
  }
  const stays = isStillOnBoard(contract, outcome.progressAfter);
  const gate = missedGate(contract, outcome);
  if (gate !== null) {
    const missed = `You had it, and ${gate}. It came home unpaid`;
    return stays
      ? `${missed} and stays on the board.`
      : `${missed}, and the board has moved on: what you opened out there stays open.`;
  }
  return stays
    ? 'Unfinished, so it stays on the board for the next raid.'
    : 'Unfinished, and the board has moved on: what you opened out there stays open.';
}

/**
 * The result screen's contract row for a raid lost with a job in hand. A wipe
 * said nothing about the job at all: a player who went down carrying the
 * Sealed dispatch learned it was still open only when the rim offered it again
 * (the overnight retest's job chaser, 23 Nov 2026).
 */
export function wipedContractReport(
  contract: RaidContract,
  progressAfter: StandingBoardProgress,
): { readonly description: string; readonly complete: false; readonly reward: string } {
  return {
    description: contract.description,
    complete: false,
    reward: isStillOnBoard(contract, progressAfter)
      ? 'Lost with the raid, so it went unpaid. It stays on the board for the next raid.'
      : 'Lost with the raid, so it went unpaid, and the board has moved on.',
  };
}

