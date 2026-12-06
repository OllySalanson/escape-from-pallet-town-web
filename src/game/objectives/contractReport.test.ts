import { describe, expect, it } from 'vitest';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { gatesForMap } from '../world/gates';
import { FIRST_CONTRACT, RAID_CONTRACTS } from './contracts';
import { contractReportLine, isStillOnBoard, missedGate, missedRideLine, wipedContractReport, wrongRidePrompt } from './contractReport';
import { standingBoard, type StandingBoardProgress } from './standingBoard';

const CHAIN_BANKED: StandingBoardProgress = {
  ...DEFAULT_RAID_PROGRESS,
  unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
  completedContracts: RAID_CONTRACTS.map((contract) => contract.id),
  standingContractsBanked: 0,
};

/** The first round of the standing board that deals a sealed contract, and that contract. */
function firstSealedBoard() {
  for (let round = 0; round < 40; round += 1) {
    const progress = { ...CHAIN_BANKED, standingContractsBanked: round };
    const sealed = standingBoard(progress).find((contract) => contract.sealedBehind);
    if (sealed) {
      return { progress, sealed };
    }
  }
  throw new Error('no round of the standing board deals a sealed contract');
}

describe('the result screen\'s line for a contract that was not banked', () => {
  it('promises an authored contract back, because the chain does not move until it is banked', () => {
    const line = contractReportLine(FIRST_CONTRACT, {
      banked: false,
      granted: false,
      stopsComplete: false,
      exitLabel: 'SOUTH GATE',
      progressAfter: DEFAULT_RAID_PROGRESS,
    });
    expect(line).toBe('Unfinished, so it stays on the board for the next raid.');
  });

  /**
   * Playtest 4, bug 3: PAST THE TOLL BRIDGE, Briggs beaten, cache taken, out by
   * the wrong exit - "It came home unpaid and stays on the board", and the board
   * at base offered PAST THE ORCHARD FENCE.
   */
  it('never promises back a sealed contract whose boss this raid beat', () => {
    const { progress, sealed } = firstSealedBoard();
    const keeper = gatesForMap(sealed.mapId).find(
      (gate) => gate.label === sealed.sealedBehind!.gateLabel,
    )!.bossId!;
    expect(isStillOnBoard(sealed, progress)).toBe(true);

    // Beating the boss is what finishing it takes, and is written at the win.
    const progressAfter = { ...progress, defeatedBosses: [...progress.defeatedBosses, keeper] };

    const outcome = { banked: false, granted: false, exitLabel: 'SIGNAL FIRE', progressAfter };
    for (const stopsComplete of [true, false]) {
      const line = contractReportLine(sealed, { ...outcome, stopsComplete });
      expect(line).not.toContain('stays on the board');
      expect(line).toContain('the board has moved on');
    }
    // And with the boss still standing it is there to be tried again, and says so.
    expect(
      contractReportLine(sealed, { ...outcome, stopsComplete: false, progressAfter: progress }),
    ).toContain('stays on the board');
  });
});

describe('the way a job was lost at its very last step', () => {
  /** Break-it test, 23 Nov 2026: the sealed dispatch carried out of SMUGGLERS' PATH, not DEER GAP. */
  it('names the exit taken and the one it needed, only when every stop was made', () => {
    const carried = RAID_CONTRACTS.find((contract) => contract.requiredExitLabel)!;
    const outcome = {
      banked: false,
      granted: false,
      stopsComplete: true,
      exitLabel: 'SOUTH GATE',
      progressAfter: DEFAULT_RAID_PROGRESS,
    };

    expect(missedGate(carried, outcome)).toBe(`SOUTH GATE is not ${carried.requiredExitLabel}`);
    expect(contractReportLine(carried, outcome)).toContain(`You had it, and SOUTH GATE is not ${carried.requiredExitLabel}.`);
    expect(missedGate(carried, { ...outcome, stopsComplete: false })).toBe(null);
    expect(missedGate(carried, { ...outcome, banked: true, granted: true })).toBe(null);
    // A job any exit banks is never lost at the gate.
    expect(missedGate(RAID_CONTRACTS.find((contract) => !contract.requiredExitLabel)!, outcome)).toBe(null);
  });

  /**
   * The later-missions hunt, 6 Dec 2026: THE CASE carried out by the nearest
   * ride, and the result's moment said "Nothing found this time."
   */
  it('says it for the moment as the ride the raid named, never as two gates', () => {
    const carried = RAID_CONTRACTS.find((contract) => contract.requiredExitLabel)!;
    const outcome = { banked: false, granted: false, stopsComplete: true, exitLabel: 'SOUTH GATE', progressAfter: DEFAULT_RAID_PROGRESS };
    const line = missedRideLine({ ...carried, standingTemplate: 'dispatch' }, outcome, 'bike');
    expect(line).toBe('Only one bike could carry the case home, so the job went unpaid.');
    expect(line).not.toContain('SOUTH GATE');
    expect(missedRideLine({ ...carried, standingTemplate: 'sealed' }, outcome, 'boat')).toBe('Only one boat could carry the box home, so the job went unpaid.');
    expect(missedRideLine(carried, { ...outcome, stopsComplete: false }, 'bike')).toBe(null);
    expect(missedRideLine(carried, { ...outcome, banked: true, granted: true }, 'bike')).toBe(null);
  });

  /**
   * The later-missions hunt, 6 Dec 2026: stepping onto any open ride left at
   * once, case in hand, and the job went unpaid without a word. Firstmate's
   * call: the wrong ride asks first, and NO keeps the player in the raid.
   */
  it('is asked on the wrong ride before it leaves, NO first, and only with the job in hand', () => {
    const carried = RAID_CONTRACTS.find((contract) => contract.requiredExitLabel)!;
    const held = { contractSteps: carried.markers.map((marker) => marker.id) };
    const asked = wrongRidePrompt({ ...carried, standingTemplate: 'dispatch' }, held, 'SOUTH GATE', 'bike');
    expect(asked).toEqual({ lines: ["This bike can't carry the case.", 'Leave without it?'], options: ['YES', 'NO'], selected: 1 });
    expect(wrongRidePrompt({ ...carried, standingTemplate: 'sealed' }, held, 'SOUTH GATE', 'boat')?.lines).toEqual(["This boat can't carry the box.", 'Leave without it?']);
    expect(wrongRidePrompt(carried, held, 'SOUTH GATE', 'bike')?.lines).toEqual(["This bike won't finish the job.", 'Leave anyway?']);
    // The ride that carries it leaves as every ride does, and a ride with nothing in hand is just a ride.
    expect(wrongRidePrompt(carried, held, carried.requiredExitLabel!, 'bike')).toBe(null);
    expect(wrongRidePrompt(carried, { contractSteps: [] }, 'SOUTH GATE', 'bike')).toBe(null);
    expect(wrongRidePrompt({ ...carried, requiredExitLabel: undefined }, held, 'SOUTH GATE', 'bike')).toBe(null);
  });
});

describe('a job lost with the raid', () => {
  /**
   * The overnight retest's job chaser (23 Nov 2026) went down carrying the
   * Sealed dispatch, and none of the wipe screens said a word about the job:
   * they learned it was still open when the rim offered it again.
   */
  it('is named on the result as unpaid, and says whether the board still has it', () => {
    const { progress, sealed } = firstSealedBoard();
    const row = wipedContractReport(sealed, progress);
    expect(row).toEqual({
      description: sealed.description,
      complete: false,
      reward: 'Lost with the raid, so it went unpaid. It stays on the board for the next raid.',
    });
    const keeper = gatesForMap(sealed.mapId).find((gate) => gate.label === sealed.sealedBehind!.gateLabel)!.bossId!;
    const moved = { ...progress, defeatedBosses: [...progress.defeatedBosses, keeper] };
    expect(wipedContractReport(sealed, moved).reward).toBe('Lost with the raid, so it went unpaid, and the board has moved on.');
  });
});

