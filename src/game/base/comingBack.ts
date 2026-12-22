import { errandRecord, hasAsked } from '../hub/errands';
import type { RestoredGame } from '../save/SaveManager';
import { keeperAtTheShore, missionOfBank, type BankMission } from './bankMissions';
import { joyForTheFaintedPartner } from './faintedPartner';
import { firstGymDue } from './firstGym';
import { harbourAwakeDue } from './harbourAwake';
import { cloudBankIndex, cloudBanksEarned, cloudBanksLifted, type CloudBankId } from './harbourCloud';
import { OAK_DESIGN, oakShortTourDue, oakTourDue } from './oakEscort';

/**
 * Where Oak was taking a player when they closed the tab, or was about to:
 * - `tour`, out to the keeper whose thing came home, after one of the first missions;
 * - `short-tour`, the same from the third mission on, theirs to take or leave;
 * - `joys-counter`, in to Joy with her bag, her square awake and it still in their hands;
 * - `joys-door`, in to her with the partner fainted, or `joy-at-the-shore`, to her at the cloud's edge
 *   while her Center is still under it (`base/faintedPartner.ts`);
 * - `house`, to THE BOLTHOLE's door, its key handed over and never yet turned;
 * - `workshop`, in after BROCK, his crate home and his workshop not yet shown;
 * - `next-keeper`, on to whoever wants the next thing, who has not said so yet;
 * - `own-want`, nowhere but to his own cloud: the next thing is his parcel;
 * - `the-end`, nowhere yet: everything is home and the harbour's ending has not been seen (`base/harbourAwake.ts`);
 * - `first-gym`, every mission done and no gym beaten, to THE RAID ARENA's telescope (`base/firstGym.ts`).
 */
export type OakOwes = 'tour' | 'short-tour' | 'joys-counter' | 'joys-door' | 'joy-at-the-shore' | 'the-end' | 'first-gym' | OnFromHere;

/** His walks on from where the last one ended, once nobody needs Joy. */
export type OnFromHere = 'house' | 'workshop' | 'next-keeper' | 'own-want';

/**
 * What Oak still owes a save as it is come back to, read off the save, or null
 * when he has nowhere to take them.
 *
 * His walks were remembered only while the page was, so CONTINUE put the player
 * down alone on FOSSIL AVENUE, facing away, with him waiting off the bottom of
 * the screen, back at his cloud or nowhere at all. Three testers met it: Finn
 * and a fresh player on 11 and 15 Dec 2026, and a veteran who closed the tab
 * six times on 22 Dec and was alone all six. Olly, 22 Dec 2026: "oak can go
 * beside the player on continue".
 */
export function whatOakOwes(game: RestoredGame, free = false): OakOwes | null {
  const { raidProgress: progress, stash } = game;
  const lifted = cloudBanksLifted(progress);
  const keeper = keeperAtTheShore(progress);
  if (cloudBanksEarned(progress) > lifted) {
    // With nobody waiting for it - handed over already - the cloud lifts by itself as the yard opens.
    if (keeper === null) {
      return null;
    }
    return oakTourDue(progress) ? 'tour' : oakShortTourDue(progress) ? 'short-tour' : null;
  }
  const bag = thingOf('center');
  if (wokeLast('center', lifted) && bag && errandRecord(progress.errands, bag.id)?.status === 'started' && stash.itemCount(bag.itemId) > 0) {
    return 'joys-counter';
  }
  const joy = joyForTheFaintedPartner(game, free);
  if (joy !== null) {
    return joy === 'center' ? 'joys-door' : 'joy-at-the-shore';
  }
  // Closed on the last hand-over, or as the last cloud went: the street was empty and the story had no end (the veteran of 22 Dec 2026, finding 10).
  if (!free && harbourAwakeDue(progress)) {
    return 'the-end';
  }
  return !free && firstGymDue(progress) ? 'first-gym' : whereHeGoesOnTo(progress);
}

/**
 * The mission in hand on a game come back to with nobody left to say it: given,
 * heard to the end, and its thing still out there. Its ribbon comes down again
 * with the place under it (`BaseScene.remindOfTheMission`), because Oak only
 * comes when he owes a walk, and the title says no more than MISSION 11: a week
 * on, "Where was I? A bell? A book?" (a veteran, 22 Dec 2026, finding 11).
 */
export function missionToRemindOf(progress: RestoredGame['raidProgress']): BankMission | null {
  const keeper = cloudBanksEarned(progress) > cloudBanksLifted(progress) ? null : keeperAtTheShore(progress);
  const want = keeper && errandRecord(progress.errands, keeper.errand.id);
  return want && (want.told === true || want.found > 0) ? keeper : null;
}

/** The piece of cloud that went last, so what is inside it is what the walk had come to. */
const wokeLast = (bank: CloudBankId, lifted: number): boolean => lifted === cloudBankIndex(bank) + 1;
const thingOf = (bank: CloudBankId) => missionOfBank(cloudBankIndex(bank))?.errand;

/** Where Oak's walk had still to go on to when nobody needs Joy: to THE BOLTHOLE's door, in to BROCK's workshop, to whoever wants the next thing, or his own want. */
export function whereHeGoesOnTo(progress: RestoredGame['raidProgress']): OnFromHere | null {
  const lifted = cloudBanksLifted(progress);
  // Its key turning is what first stands anything in it (`BaseScene.theKeyTurns`).
  const key = thingOf('bolthole');
  if (wokeLast('bolthole', lifted) && key && errandRecord(progress.errands, key.id)?.status === 'completed' && progress.homeLayout === undefined) {
    return 'house';
  }
  // The first thing wanted is JOY's bag, and she runs in and says so herself (`hub/pidgeyMission.ts`).
  // One found and lost again was wanted out loud long ago, whatever an old save says of it.
  const keeper = keeperAtTheShore(progress);
  const want = keeper && errandRecord(progress.errands, keeper.errand.id);
  if (!keeper || !want || lifted === 0 || hasAsked(keeper.errand, want)) {
    return null;
  }
  // Closed at BROCK's door, the next want came first and his workshop never did (the veteran of 22 Dec 2026, finding 4).
  if (wokeLast('workshop', lifted) && progress.workshopShown === undefined) {
    return 'workshop';
  }
  return keeper.errand.speaker === OAK_DESIGN ? 'own-want' : 'next-keeper';
}
