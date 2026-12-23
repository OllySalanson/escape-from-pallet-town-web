import { nextTileFromDirection, type Direction, type GridPosition } from '../movement/gridMovement';
import { ERRANDS, errandRecord, errandThingSaid, giverCalled, hasAsked, withErrandAsked, withErrandTold, type Errand, type ErrandGiver, type ErrandRecord, type MissionErrand } from '../hub/errands';
import { JOYS_MISSION, PIDGEY_MISSION, pidgeyStep, type PidgeyProgress } from '../hub/pidgeyMission';
import type { RaidProgress } from '../save/SaveManager';
import { CLOUD_BANK_COUNT, CLOUD_BANKS, cloudBankIndex, cloudBanksEarned, cloudBanksLifted, earnCloudBank, type CloudBankId } from './harbourCloud';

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
 * JOY's comes first of them, and she runs into THE RAID ARENA to give it, home
 * from the PIDGEY that found her (`hub/pidgeyMission.ts`): that raid is MISSION 1,
 * and these are numbered from 2.
 */
export interface BankMission {
  readonly bank: CloudBankId;
  readonly errand: MissionErrand;
  /** Where the keeper waits while their bank is next under cloud: open ground at its edge. */
  readonly shore: GridPosition;
  /** Which way they look while they wait: out over their bank. */
  readonly facing: Direction;
}

/** Each shore: on the ground the piece before it leaves open, facing the piece's cloud. */
const SHORES: Readonly<Record<CloudBankId, { readonly shore: GridPosition; readonly facing: Direction }>> = {
  // At the avenue's foot, by the fire bowl, over the street to her Center.
  center: { shore: { x: 26, y: 35 }, facing: 'down' },
  // At the street's east end, looking along it to the Bolthole's door.
  bolthole: { shore: { x: 34, y: 37 }, facing: 'right' },
  // The street's west end, past the Center, over the old forecourt.
  lab: { shore: { x: 14, y: 36 }, facing: 'left' },
  // On the old forecourt, at the workshop's door.
  workshop: { shore: { x: 10, y: 37 }, facing: 'up' },
  // The square's east side, over the warehouses' quay.
  cove: { shore: { x: 35, y: 42 }, facing: 'right' },
  // On the quay, at the cottage and the jetty.
  bills: { shore: { x: 14, y: 43 }, facing: 'up' },
  // On the quay, at the boutique's door.
  boutique: { shore: { x: 49, y: 43 }, facing: 'up' },
  // The street's east end, past the Bolthole, over THE GREEN.
  green: { shore: { x: 43, y: 36 }, facing: 'right' },
  // On the green, below the library's lawn.
  library: { shore: { x: 58, y: 32 }, facing: 'up' },
  // On the green, by the pen's fence.
  'day-care': { shore: { x: 44, y: 35 }, facing: 'right' },
  // The square's south side, beside the gangway down to the long pier.
  'long-pier': { shore: { x: 26, y: 43 }, facing: 'down' },
  // The promenade's west end, past the derby's board.
  'battle-arena': { shore: { x: 64, y: 36 }, facing: 'right' },
  // Past THE BATTLE ARENA, on the promenade.
  'game-corner': { shore: { x: 79, y: 37 }, facing: 'right' },
  // Past THE GAME CORNER, over the gardens and the bay.
  promenade: { shore: { x: 94, y: 37 }, facing: 'right' },
};

/** The missions, in the order their pieces wake. A piece whose people want nothing has none. */
export const BANK_MISSIONS: readonly BankMission[] = CLOUD_BANKS.flatMap((bank) => {
  const errand = ERRANDS.find((each: Errand): each is MissionErrand => each.mission === bank.id);
  return errand ? [{ bank: bank.id, errand, ...SHORES[bank.id] }] : [];
});

/** The mission of a bank, by its order. */
export function missionOfBank(index: number): BankMission | undefined {
  const bank = CLOUD_BANKS[index];
  return bank ? BANK_MISSIONS.find((mission) => mission.bank === bank.id) : undefined;
}

/**
 * The missions given by now: one for every bank up to and including the next
 * one still under cloud. Given is whoever wants it standing at their shore, and
 * not yet the player sent for it: that waits until they have asked
 * (`firstChapter.ts`). None once the last has lifted - by then each was
 * given as it came next - so a save that starts with no cloud at all (the
 * explorer run, a driver's) is given none.
 */
export function missionsDue(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>): readonly BankMission[] {
  const lifted = cloudBanksLifted(progress);
  return lifted >= CLOUD_BANK_COUNT ? [] : BANK_MISSIONS.filter((mission) => cloudBankIndex(mission.bank) <= lifted);
}

/**
 * The errand records with every mission due given: started, unless the errand
 * already has a record. JOY's is not due until there is a PIDGEY home to find her
 * and she has run in and asked (`withJoysMission`): nobody is sent for a thing that
 * nobody has asked them for (Olly, 22 Dec 2026). A game begun before that, still to
 * jump for the first time, has her bag in hand already and hands it back.
 */
export function withMissionsGiven(progress: PidgeyProgress): readonly ErrandRecord[] | undefined {
  const step = pidgeyStep(progress);
  if (step === 'catch') {
    return errandRecord(progress.errands, JOYS_MISSION) ? progress.errands?.filter(({ id }) => id !== JOYS_MISSION) : progress.errands;
  }
  const due = missionsDue(progress).filter((mission) => !errandRecord(progress.errands, mission.errand.id) && !(step === 'joy' && mission.errand.id === JOYS_MISSION));
  return due.length === 0 ? progress.errands : due.reduce<readonly ErrandRecord[] | undefined>((records, mission) => withErrandAsked(records, mission.errand.id), progress.errands);
}

/** The errand records once JOY has run in and said what she wants: her mission in hand, and told, in the one write. */
export function withJoysMission(records: readonly ErrandRecord[] | undefined): readonly ErrandRecord[] {
  return withErrandTold(withErrandAsked(records, JOYS_MISSION), JOYS_MISSION);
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
 * lift, whether or not whoever wants it has said so yet (`missionAskedFor`).
 */
export function missionOpen(progress: Pick<RaidProgress, 'errands'>): BankMission | undefined {
  return BANK_MISSIONS.find(({ errand }) => errandRecord(progress.errands, errand.id)?.status === 'started');
}

/** Whether a mission is in hand and whoever wants it has said so (`hasAsked`). */
const isAskedFor = ({ errand }: BankMission, progress: Pick<RaidProgress, 'errands'>): boolean => {
  const record = errandRecord(progress.errands, errand.id);
  return record?.status === 'started' && hasAsked(errand, record);
};

/** The mission open that the player has been asked for: what may be said of it, and by anybody. */
export function missionAskedFor(progress: Pick<RaidProgress, 'errands'>): BankMission | undefined {
  return BANK_MISSIONS.find((mission) => isAskedFor(mission, progress));
}

/**
 * The pieces of the harbour's cloud a raid come home has earned: only a
 * mission brought home lifts cloud (the captain's pick of the guided-missions
 * plan, 4 Dec 2026: "the harbour should grow by what Sam did, not by turning
 * up"). Each piece still under cloud, in order, is earned while its mission's
 * thing is at base - in the vault, carried home - or already handed over; a
 * raid home empty-handed earns nothing, and its keeper waits at the shore.
 */
export function withMissionPiecesEarned<T extends Pick<RaidProgress, 'cloudEarned' | 'errands'>>(
  progress: T,
  held: (itemId: string) => number,
): T {
  let earned = progress;
  for (let next = cloudBanksEarned(earned); next < CLOUD_BANK_COUNT; next = cloudBanksEarned(earned)) {
    const mission = missionOfBank(next);
    const home = mission !== undefined && (held(mission.errand.itemId) > 0 || errandRecord(progress.errands, mission.errand.id)?.status === 'completed');
    if (!home) {
      break;
    }
    earned = earnCloudBank(earned);
  }
  return earned;
}

/**
 * How many of the banks' first missions are guided (the guided-missions
 * plan, 4 Dec 2026; missions 2 and 3, now that the PIDGEY is 1): the raid is out
 * for the thing and nothing else. The compass goes to it, and the ride home waits until it is in the pack or
 * the clock is down to a minute. JOY'S MEDICINE BAG is laid a short walk from
 * the landing (`GUIDED_SEAT_STEPS`); THE BOLTHOLE KEY is kept in MEOWTH'S
 * HOARD in THE CROSSING (`Errand.keptIn`), guarded by the MEOWTH.
 */
export const GUIDED_MISSIONS = 2;

/**
 * The guided mission a raid deploying now is out for: the next piece's, while
 * it is one of the first `GUIDED_MISSIONS` and in hand. None once its thing is
 * home, and none on a save with no cloud (the explorer run, a driver's), which
 * is given no missions.
 */
export function guidedMission(progress: Pick<RaidProgress, 'cloudEarned' | 'errands'>): MissionErrand | undefined {
  const next = cloudBanksEarned(progress);
  const mission = next < GUIDED_MISSIONS ? missionOfBank(next) : undefined;
  return mission && isAskedFor(mission, progress) ? mission.errand : undefined;
}

/**
 * The mission a raid deploying now can be out for (`hub/raidAim.ts`): the
 * first in hand whose thing this raid lays (`laid`, `errandsToLay`) - not one
 * whose thing is already at base, waiting to be handed over - and whether its
 * ride waits for it, as the first two missions' rides do (`guidedMission`).
 * From the third on it is never forced: it is what the pit's edge shows, followed
 * unless the player chooses a job or nothing (the guided-missions plan, "Free
 * play after mission 2").
 */
export function missionToFollow(
  progress: Pick<RaidProgress, 'cloudEarned' | 'errands'>,
  laid: readonly Pick<Errand, 'id'>[],
): { readonly errand: MissionErrand; readonly held: boolean } | undefined {
  const isLaid = (errand: MissionErrand): boolean => laid.some((each) => each.id === errand.id);
  // A held mission is the whole of its raid, whatever else is in hand.
  const held = guidedMission(progress);
  if (held && isLaid(held)) {
    return { errand: held, held: true };
  }
  const mission = BANK_MISSIONS.find(({ errand }) => errandRecord(progress.errands, errand.id)?.status === 'started' && isLaid(errand));
  return mission ? { errand: mission.errand, held: false } : undefined;
}

/**
 * A mission as it is named wherever it appears: its number in the order the
 * banks lift and its title, the thing as somebody would ask for it by name
 * (JOY'S MEDICINE BAG, BROCK'S CRATE, THE CHAMPION BELT). A mission is drawn on
 * Oak's red ribbon (`ui/missionRibbon.ts`) and nothing else is, so the same
 * words on the same ribbon mean the same job on the cork board, the favours
 * list, Oak's wireless and the result screen.
 */
export interface MissionTitle {
  readonly number: number;
  readonly title: string;
}

/** What the first bank's mission is numbered: MISSION 1 is the PIDGEY, which no bank wants (`hub/pidgeyMission.ts`). */
export const FIRST_BANK_MISSION = PIDGEY_MISSION.number + 1;

/** The title of the mission an errand is, or undefined for a favour that is not one. */
export function missionTitle(errand: Pick<Errand, 'id'>): MissionTitle | undefined {
  const index = BANK_MISSIONS.findIndex((mission) => mission.errand.id === errand.id);
  if (index < 0) {
    return undefined;
  }
  const { errand: given } = BANK_MISSIONS[index];
  const said = given.titled ?? errandThingSaid(given);
  // A keeper called by what they do needs no "the" in a title: ANGLER'S TACKLE BOX.
  const keepers = said.startsWith(`${giverCalled(given)}'s `);
  return { number: index + FIRST_BANK_MISSION, title: (keepers ? said.replace(/^the /, '') : said).toUpperCase() };
}

/** A mission by its number, MISSION 1's PIDGEY with the rest, or undefined for a number that is not one. */
export function missionNumbered(number: number): MissionTitle | undefined {
  const errand = BANK_MISSIONS[number - FIRST_BANK_MISSION]?.errand;
  return number === PIDGEY_MISSION.number ? PIDGEY_MISSION : errand && missionTitle(errand);
}

const OPPOSITE: Readonly<Record<Direction, Direction>> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const ACROSS: Readonly<Record<Direction, readonly [Direction, Direction]>> = {
  up: ['left', 'right'],
  down: ['left', 'right'],
  left: ['up', 'down'],
  right: ['up', 'down'],
};

/**
 * Where a player stands to speak to a keeper waiting at their shore, and the
 * way they face there: at their back, off the cloud they look out over, else
 * at one side of them. Null with no open tile beside them. It is where the
 * way mark goes when that keeper has a word to say (`keeperHasAWord`).
 */
export function beforeTheKeeper(
  mission: Pick<BankMission, 'shore' | 'facing'>,
  open: (tile: GridPosition) => boolean,
): { readonly tile: GridPosition; readonly face: Direction } | null {
  const { shore, facing } = mission;
  for (const from of [OPPOSITE[facing], ...ACROSS[facing]]) {
    const tile = nextTileFromDirection(shore, from);
    if (open(tile)) {
      return { tile, face: OPPOSITE[from] };
    }
  }
  return null;
}

/**
 * Whether the keeper at the shore has a word for the player now: a mission
 * they have not yet been told, or one whose thing has come home to hand over.
 * Told and still out in the vale, they have nothing new to say, and the way
 * on is a raid (the fresh-player usability test, 12 Dec 2026: out of THE
 * BOLTHOLE, Oak stood at his lab's cloud with the parcel and the newcomers
 * "stood there", with nothing saying he had a word for them).
 */
export function keeperHasAWord(told: boolean, thingHome: boolean): boolean {
  return !told || thingHome;
}
