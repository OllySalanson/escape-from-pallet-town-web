import type { Direction, GridPosition } from '../movement/gridMovement';
import { ERRANDS, errandPlace, errandRecord, errandThing, withErrandAsked, type Errand, type ErrandGiver, type ErrandRecord, type MissionErrand } from '../hub/errands';
import type { RaidProgress } from '../save/SaveManager';
import { CLOUD_BANK_COUNT, CLOUD_BANKS, cloudBanksLifted, type CloudBankId } from './harbourCloud';

/**
 * The harbour's missions: what the people of each bank of the portal's cloud
 * want carried home (the captain, 30 Nov 2026: "on each of these raids we
 * should be given a mission ... to find something for the people that we're
 * unlocking, and then when we come out and we've unlocked that bit, we go and
 * give them the thing and then they give us something"; the plan's keepers
 * "at each shore").
 *
 * A mission is an errand (`hub/errands.ts`) whose `mission` names its bank. It
 * is given, never asked: as soon as its bank is the next under cloud, it is in
 * hand, and its thing lies in the vale on every raid until it is found. Its
 * keeper waits at the shore - the open ground at that bank's cloud - with what
 * they want in a thought bubble over them, and says where it is when spoken
 * to. The raid come home from lifts the bank, and the keeper is home again
 * inside it, where the thing is handed over and paid for as any favour is.
 * The square's comes first, from Oak at THE RAID ARENA's rail with the
 * partner: a new game jumps before it ever walks out.
 */
export interface BankMission {
  readonly bank: CloudBankId;
  readonly errand: MissionErrand;
  /** Where the keeper waits while their bank is next under cloud: open ground at its edge. */
  readonly shore: GridPosition;
  /** Which way they look while they wait: out over their bank. */
  readonly facing: Direction;
}

/** Each shore: on the ground the bank before it leaves open, facing the bank's cloud. */
const SHORES: Readonly<Record<CloudBankId, { readonly shore: GridPosition; readonly facing: Direction }>> = {
  // At the avenue's foot, by the fire bowl, over the square.
  square: { shore: { x: 26, y: 35 }, facing: 'down' },
  // The square's east side, over the warehouses' quay.
  docks: { shore: { x: 35, y: 42 }, facing: 'right' },
  // The street's west end, over the old forecourt.
  quay: { shore: { x: 14, y: 36 }, facing: 'left' },
  // The street's east end, past the Bolthole, over THE GREEN.
  green: { shore: { x: 43, y: 36 }, facing: 'right' },
  // The square's south side, beside the gangway down to the long pier.
  'long-pier': { shore: { x: 26, y: 43 }, facing: 'down' },
  // The promenade's west end, past the derby's board.
  'battle-arena': { shore: { x: 64, y: 36 }, facing: 'right' },
  // Past THE BATTLE ARENA, on the promenade.
  'game-corner': { shore: { x: 79, y: 37 }, facing: 'right' },
  // Past THE GAME CORNER, over the gardens and the bay.
  promenade: { shore: { x: 94, y: 37 }, facing: 'right' },
};

export const BANK_MISSIONS: readonly BankMission[] = CLOUD_BANKS.map((bank) => {
  const errand = ERRANDS.find((each: Errand): each is MissionErrand => each.mission === bank.id);
  if (!errand) {
    throw new Error(`no mission for ${bank.id}`);
  }
  return { bank: bank.id, errand, ...SHORES[bank.id] };
});

/** The mission of a bank, by its order. */
export function missionOfBank(index: number): BankMission | undefined {
  return BANK_MISSIONS[index];
}

/**
 * The missions given by now: one for every bank up to and including the next
 * one still under cloud. None once the last has lifted - by then each was
 * given as it came next - so a save that starts with no cloud at all (the
 * explorer run, a driver's) is given none.
 */
export function missionsDue(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>): readonly BankMission[] {
  const lifted = cloudBanksLifted(progress);
  return lifted >= CLOUD_BANK_COUNT ? [] : BANK_MISSIONS.slice(0, lifted + 1);
}

/** The errand records with every mission due given: started, unless the errand already has a record. */
export function withMissionsGiven(
  progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted' | 'errands'>,
): readonly ErrandRecord[] | undefined {
  const due = missionsDue(progress).filter((mission) => !errandRecord(progress.errands, mission.errand.id));
  return due.length === 0 ? progress.errands : due.reduce<readonly ErrandRecord[] | undefined>((records, mission) => withErrandAsked(records, mission.errand.id), progress.errands);
}

/**
 * The keeper waiting at the shore now: the next bank's, while their mission is
 * in hand. The bank is the first still under cloud as the player has seen it.
 */
export function keeperAtTheShore(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted' | 'errands'>): BankMission | null {
  const lifted = cloudBanksLifted(progress);
  const mission = lifted < CLOUD_BANK_COUNT ? missionOfBank(lifted) : undefined;
  return mission && errandRecord(progress.errands, mission.errand.id)?.status === 'started' ? mission : null;
}

/**
 * The mission this giver is waiting on, in hand and not yet home: what they
 * are thinking of. Their thing in a thought bubble over them says so, and
 * never a "!" (the captain, 1 Dec 2026: nobody spoken to about a part of the
 * map wears one).
 */
export function missionWantedBy(giver: ErrandGiver, progress: Pick<RaidProgress, 'errands'>): MissionErrand | undefined {
  return BANK_MISSIONS.find(({ errand }) => errand.giver === giver && errandRecord(progress.errands, errand.id)?.status === 'started')?.errand;
}

/**
 * The first mission given and not yet handed over, in the order the banks
 * lift: what Oak reminds the player of when spoken to again (`oakRemindsOf`).
 */
export function missionOpen(progress: Pick<RaidProgress, 'errands'>): BankMission | undefined {
  return BANK_MISSIONS.find(({ errand }) => errandRecord(progress.errands, errand.id)?.status === 'started');
}

/**
 * What Oak says of the square's want as he hands a new game its partner at the
 * rail: it jumps before it ever walks out to Joy's, so it is told here.
 */
export function firstMissionLine(): string {
  const { errand } = BANK_MISSIONS[0];
  return `${errand.name}'s ${errandThing(errand).toUpperCase()} is in ${errandPlace(errand)}. Bring it home for her!`;
}
