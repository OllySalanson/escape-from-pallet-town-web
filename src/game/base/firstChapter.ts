import { errandRecord, errandThingSaid, hasAsked } from '../hub/errands';
import { PIDGEY_MISSION, pidgeyStep, type PidgeyProgress } from '../hub/pidgeyMission';
import type { RaidProgress } from '../save/SaveManager';
import { keeperAtTheShore, missionOfBank, missionTitle, type BankMission } from './bankMissions';
import { cloudBanksEarned, cloudBanksLifted } from './harbourCloud';

/**
 * The first chapter, played one thing at a time, and the one rule for it.
 *
 * Olly, 22 Dec 2026, playing it: "I've just come out of my bolt hole and I need to
 * go and see oak, but ... I tried to go to Raid Arena and then it does let me in,
 * and it lets me go into the map, and it comes up with Oaks Parcel, even though I
 * haven't spoken to Oak about his parcel yet. So, I think things should be
 * restricted to make you follow the flow."
 *
 * A mission is in hand from the moment its piece of the harbour comes next
 * (`bankMissions.ts`), which is what stands whoever wants it at their shore. It is
 * *asked for* once they have said so to the player's face (`hasAsked` in
 * `hub/errands.ts`), and nobody is sent for a thing before that, from the first
 * mission to the last: it is not laid in the vale, not what a raid is out for, and
 * not in a list.
 *
 * And until free roam the pit waits for it as well. THE RAID ARENA's gate is shut
 * while somebody still has to ask, and nobody is ever told no at it: whoever it is
 * comes after the player, wherever they have gone, and asks
 * (`BaseScene.theyComeAfterYou`). So the gate is never shut without somebody on
 * their way to open it, whatever the save has been through.
 *
 * Phaser-free, so `firstChapter.test.ts` asks it of every place a save can be in.
 */

/**
 * How many of the ladder's missions are the first chapter: with this many home,
 * the player goes where they like. OAK'S PARCEL is the third, and THE BOSS is seen
 * as it is handed over, before they have their feet back.
 */
export const CHAPTER_MISSIONS = 3;

/** Whether the first chapter is behind them, and the harbour and the pit are theirs to go about in any order. */
export function isFreeRoam(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted'>): boolean {
  return cloudBanksLifted(progress) >= CHAPTER_MISSIONS;
}

/**
 * Whether THE RAID ARENA's great doors open to them from the inside: once the
 * first piece of the harbour is won, which is the first thing there is out there
 * to see. Until then the pit is the whole of the game, and Oak fetches back
 * whoever heads for the doors (`BaseScene.oakFetchesYou`; Olly, 22 Dec 2026: "you
 * know nothing about Joy or a medicine bag, but it still lets you go out and speak
 * to her anyway. You should be forced to stay inside the raid arena").
 */
export function mayGoOut(progress: Pick<RaidProgress, 'cloudEarned'>): boolean {
  return cloudBanksEarned(progress) > 0;
}

/** Whoever wants the next thing and has not said so yet, or null: they have asked, or nobody wants anything. */
export function whoHasYetToAsk(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted' | 'errands'>): BankMission | null {
  const keeper = keeperAtTheShore(progress);
  const record = keeper && errandRecord(progress.errands, keeper.errand.id);
  return keeper && record && !hasAsked(keeper.errand, record) ? keeper : null;
}

/**
 * The one thing that comes before going out, as Oak calls it to whoever heads for
 * the great doors: the PIDGEY, and then the bag, in the words the raid's own corner
 * and JOY have for them. Null between the two, with JOY on her way in and nothing
 * asked for yet. "Not that way! The pit's over here!" said which way and never what
 * for, to a player off to find a friend, twice (two friends on their first night,
 * 23 Dec 2026).
 */
export function whatComesFirst(progress: PidgeyProgress): string | null {
  if (pidgeyStep(progress) === 'catch') {
    return 'The PIDGEY';
  }
  const keeper = keeperAtTheShore(progress);
  const record = keeper && errandRecord(progress.errands, keeper.errand.id);
  return keeper && record && hasAsked(keeper.errand, record) ? errandThingSaid(keeper.errand) : null;
}

/** The number of the mission a save is on, as a friend waiting for them is shown it (`raidRoom/friendLink.ts`), or null with every one of them home. */
export function missionInHand(progress: PidgeyProgress): number | null {
  if (pidgeyStep(progress) === 'catch') {
    return PIDGEY_MISSION.number;
  }
  const mission = missionOfBank(cloudBanksEarned(progress));
  return mission ? (missionTitle(mission.errand)?.number ?? null) : null;
}

/** Whoever has to be seen before the next raid, or null with the way into the pit open. */
export function whoComesBeforeThePit(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted' | 'errands'>): BankMission | null {
  return isFreeRoam(progress) ? null : whoHasYetToAsk(progress);
}

/** How many steps further from them than they have been a player walks before whoever wants them comes after them: a wrong turning, and not a look round. */
export const WALKS_PAST_STEPS = 5;

/** How far in at THE RAID ARENA's door they are caught up with. */
export const CAUGHT_IN_THE_HALL_STEPS = 3;

/**
 * The part of somebody's way to the player that is seen: from just out of sight,
 * so nobody waits for the rest of it, or all of it when they can be seen from the
 * start.
 */
export function comesIntoSight<Tile>(way: readonly Tile[], seen: (tile: Tile) => boolean): readonly Tile[] {
  let from = way.length;
  while (from > 0 && seen(way[from - 1])) {
    from -= 1;
  }
  return way.slice(Math.max(0, Math.min(from - 1, way.length - 1)));
}
