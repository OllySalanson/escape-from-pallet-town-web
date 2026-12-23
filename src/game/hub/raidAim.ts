import type { GymOnTheGlass } from '../base/firstGym';
import type { ItemId } from '../items/items';
import type { RaidContract } from '../objectives/contracts';
import { jobChoice, mayTurnJobDown, noJobChoice } from '../objectives/standingBoard';

/**
 * What a raid is out for, as it is chosen at the pit's edge (`base/atTheEdge.ts`): the
 * mission in hand, one of Oak's jobs, or nothing (the guided-missions plan,
 * "Free play after mission 2", the captain's pick of decision 5: "the mission
 * rides on top" and is followed unless the player switches it off).
 *
 * A mission is always in hand once the first two are home, and never forced
 * again: its thing is laid on every raid until it comes home, whatever the
 * raid is out for. What the choice changes is what the compass follows, and
 * whether a job is carried. The first two missions are the whole of the raid
 * that carries them, and until free roam a mission is the only thing there is to
 * do (`base/firstChapter.ts`), so their row has nothing else on it.
 *
 * Phaser-free, so the card's rules are tested without a browser.
 */

/** The mission a raid could be out for: in hand, laid this raid, and whether its ride waits for it (`guidedMission`). */
export interface AimMission {
  readonly errandId: string;
  readonly held: boolean;
  /** Until free roam, one thing at a time: nothing else is on offer beside it (`isFreeRoam`). */
  readonly alone?: true;
  /**
   * Its thing, when it is not laid in its own place but waits in the bag the
   * last raid lost, where the player fell (`run/lostHaul.ts`): the raid is out
   * for that bag. A thing lost with the raid is still the mission.
   */
  readonly inTheLostHaul?: ItemId;
}

/**
 * The gym a raid could be out for: the next to beat, once the missions are done.
 * A raid that carries no job was already the gym's - the compass goes to its door
 * from the landing (`WorldScene.gymDoorNear`) - so nothing beside the jobs is the
 * gym, and is named for it.
 */
export interface AimGym extends GymOnTheGlass {
  /** Oak has just shown it to them through the glass and none is beaten: the raid is for it, unless a job is chosen (`gymLeads`). */
  readonly leads: boolean;
}

/** The choice that is the mission. */
export const MISSION_AIM = 'mission';
/** The choice that is nothing, where no job carries a choice of its own for it (`noJobChoice`). */
export const NO_AIM = 'none';

export type RaidAim =
  | { readonly kind: 'mission'; readonly mission: AimMission }
  | { readonly kind: 'job'; readonly contract: RaidContract }
  | { readonly kind: 'gym'; readonly gym: AimGym }
  | { readonly kind: 'none' };

/** The choice that is nothing, for these jobs, beside a mission: the jobs' own while they have one. */
function nothingBeside(jobs: readonly RaidContract[]): string {
  return noJobChoice(jobs) ?? NO_AIM;
}

/**
 * The row's values, in its order: the mission first, then each job, then
 * nothing. A held mission, or one of the first chapter's, is the only value its row has; with no mission, the
 * jobs and nothing only where a job may be turned down, as the JOB row was - and
 * any job may be, for a gym.
 */
export function aimChoices(mission: AimMission | undefined, jobs: readonly RaidContract[], gym?: AimGym): readonly string[] {
  if (mission?.held || mission?.alone) {
    return [MISSION_AIM];
  }
  const ids = jobs.map((job) => job.id);
  if (mission) {
    return [MISSION_AIM, ...ids, nothingBeside(jobs)];
  }
  const none = gym ? nothingBeside(jobs) : mayTurnJobDown(jobs) ? noJobChoice(jobs) : undefined;
  return [...ids, ...(none === undefined ? [] : [none])];
}

/**
 * What the raid is out for, out of what is on offer and what the player chose
 * at the rim. The mission while it is chosen, or nothing is chosen, or the
 * choice has lapsed; a job or nothing only while that is still on offer. With
 * no mission, the job chosen as `jobChoice` reads it, or the gym: where it was
 * chosen, or where it leads and no job was.
 */
export function aimChosen(mission: AimMission | undefined, jobs: readonly RaidContract[], chosen: string | undefined, gym?: AimGym): RaidAim {
  if (mission) {
    if (!mission.held && !mission.alone) {
      const job = jobs.find((each) => each.id === chosen);
      if (job) {
        return { kind: 'job', contract: job };
      }
      if (chosen === nothingBeside(jobs)) {
        return { kind: 'none' };
      }
    }
    return { kind: 'mission', mission };
  }
  const picked = jobs.some((job) => job.id === chosen);
  if (gym && !picked && (gym.leads || jobs.length === 0 || chosen === NO_AIM || chosen === nothingBeside(jobs))) {
    return { kind: 'gym', gym };
  }
  const contract = jobChoice(jobs, chosen);
  return contract ? { kind: 'job', contract } : { kind: 'none' };
}

/** The value of the row a choice is, as `aimChoices` lists it. */
export function aimChoiceOf(aim: RaidAim, mission: AimMission | undefined, jobs: readonly RaidContract[]): string | undefined {
  return aim.kind === 'mission' ? MISSION_AIM : aim.kind === 'job' ? aim.contract.id : mission || aim.kind === 'gym' ? nothingBeside(jobs) : noJobChoice(jobs);
}
