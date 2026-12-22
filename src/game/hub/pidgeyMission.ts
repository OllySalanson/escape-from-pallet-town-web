import type { RaidProgress } from '../save/SaveManager';
import { errandRecord } from './errands';
import { isFirstRaid, type FirstRaidProgress } from './firstRaid';

/**
 * MISSION 1 is A PIDGEY, and nothing else.
 *
 * Olly, playing the opening on 22 Dec 2026: "I feel like the first mission should
 * be get pidgy, and then once you've got that, mission two should be Joy's
 * medicine bag, and it's like right at the beginning when you start, you know
 * nothing about Joy or a medicine bag, but it still lets you go out and speak to
 * her anyway." Until then the first raid was a catch, a call from a nurse nobody
 * had met, her bag, a chase and a ride, in one minute and five seconds.
 *
 * So the first raid is a story by itself. TEAM PLANET have a spaceship, OAK needs
 * a PIDGEY, and nobody says why. The valley is quiet: nobody hunts, nothing is
 * stolen, and one PIDGEY hops about the square. Caught, the bike comes for it at
 * once. Home, it does what a PIDGEY is for: it flies out into the cloud where
 * everybody is lost, and comes back with JOY running behind it. Then, and never
 * before, there is a MEDICINE BAG (`base/bankMissions.ts` has it from there, the
 * second mission and all it ever was).
 *
 * It is read off what the save has done, as the first raid is, and nothing new is
 * kept for it. A save from before it is never sent for a PIDGEY: it has a raid
 * behind it and JOY's bag in hand already, and the most it meets is JOY herself,
 * once, if she had not yet said what she wants.
 */
export const PIDGEY_MISSION = { number: 1, title: 'A PIDGEY' } as const;

/** Its number in the Pokédex, by which a save says it has owned one. */
export const PIDGEY_DEX = 16;

/** The mission JOY runs in with once there is a PIDGEY to find her: the first bank's (`bankMissions.ts`). */
export const JOYS_MISSION = 'medicine-bag';

/** What `pidgeyStep` reads off a save. */
export type PidgeyProgress = FirstRaidProgress & Pick<RaidProgress, 'cloudEarned' | 'cloudLifted' | 'errands' | 'pokedexOwned'>;

/**
 * Where a save is in it: still to `catch` one, home with it and waiting on `joy`
 * to run in, or past it altogether. A kind is registered by the write that banks
 * it (`SaveManager`'s `withVaultRegistered`), so the register alone is asked.
 */
export type PidgeyStep = 'catch' | 'joy';

export function pidgeyStep(progress: PidgeyProgress): PidgeyStep | null {
  const bag = errandRecord(progress.errands, JOYS_MISSION);
  if ((progress.cloudEarned ?? 0) > 0 || bag?.status === 'completed' || bag?.told === true || (bag?.found ?? 0) > 0) {
    return null;
  }
  if (progress.pokedexOwned?.includes(PIDGEY_DEX)) {
    return 'joy';
  }
  // With a raid behind it and her bag in hand, or a contract banked, it is a save from
  // before MISSION 1 was a PIDGEY. A new one has neither until she has asked.
  const banked = (progress.completedContracts?.length ?? 0) > 0 || (progress.standingContractsBanked ?? 0) > 0;
  return banked || (!isFirstRaid(progress) && bag) ? 'joy' : 'catch';
}

/** Whether the raid jumped into now is out for the PIDGEY. */
export function isPidgeyRaid(progress: PidgeyProgress): boolean {
  return pidgeyStep(progress) === 'catch';
}

/**
 * Whether the raid jumped into now is out for JOY's bag, and nobody has yet laid
 * a hand on it: the raid staged with a fright (`RunPlan.stagedChase`). By the
 * mission and never by the count of raids, so a player who needed two goes at the
 * PIDGEY still meets BLUE where he is met best.
 */
export function isTheFrightRaid(progress: PidgeyProgress, guidedErrandId: string | undefined): boolean {
  const bag = errandRecord(progress.errands, JOYS_MISSION);
  return guidedErrandId === JOYS_MISSION && bag?.status === 'started' && bag.found === 0;
}
