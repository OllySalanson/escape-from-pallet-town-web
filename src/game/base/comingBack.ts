import { errandRecord } from '../hub/errands';
import type { RestoredGame } from '../save/SaveManager';
import { keeperAtTheShore, missionOfBank } from './bankMissions';
import { cloudBankIndex, cloudBanksEarned, cloudBanksLifted, type CloudBankId } from './harbourCloud';
import { OAK_DESIGN, oakShortTourDue, oakTourDue } from './oakEscort';

/**
 * Where Oak was taking a player when they closed the tab, or was about to:
 * - `tour`, out to the keeper whose thing came home, after one of the first missions;
 * - `short-tour`, the same from the third mission on, theirs to take or leave;
 * - `joys-counter`, in to Joy with her bag, her square awake and it still in their hands;
 * - `house`, to THE BOLTHOLE's door, its key handed over and never yet turned;
 * - `next-keeper`, on to whoever wants the next thing, who has not said so yet;
 * - `own-want`, nowhere but to his own cloud: the next thing is his parcel.
 */
export type OakOwes = 'tour' | 'short-tour' | 'joys-counter' | 'house' | 'next-keeper' | 'own-want';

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
export function whatOakOwes({ raidProgress: progress, stash }: Pick<RestoredGame, 'raidProgress' | 'stash'>): OakOwes | null {
  const lifted = cloudBanksLifted(progress);
  const keeper = keeperAtTheShore(progress);
  if (cloudBanksEarned(progress) > lifted) {
    // With nobody waiting for it - handed over already - the cloud lifts by itself as the yard opens.
    if (keeper === null) {
      return null;
    }
    return oakTourDue(progress) ? 'tour' : oakShortTourDue(progress) ? 'short-tour' : null;
  }
  /** The piece that woke last, so what is inside it is what the walk had come to. */
  const wokeLast = (bank: CloudBankId): boolean => lifted === cloudBankIndex(bank) + 1;
  const thingOf = (bank: CloudBankId) => missionOfBank(cloudBankIndex(bank))?.errand;
  const bag = thingOf('center');
  if (wokeLast('center') && bag && errandRecord(progress.errands, bag.id)?.status === 'started' && stash.itemCount(bag.itemId) > 0) {
    return 'joys-counter';
  }
  // Its key turning is what first stands anything in it (`BaseScene.theKeyTurns`).
  const key = thingOf('bolthole');
  if (wokeLast('bolthole') && key && errandRecord(progress.errands, key.id)?.status === 'completed' && progress.homeLayout === undefined) {
    return 'house';
  }
  // The first thing wanted is JOY's bag, and she says so herself in the vale (`world/firstCatch.ts`).
  // One found and lost again was wanted out loud long ago, whatever an old save says of it.
  const want = keeper && errandRecord(progress.errands, keeper.errand.id);
  if (!keeper || !want || lifted === 0 || want.told === true || want.found > 0) {
    return null;
  }
  return keeper.errand.speaker === OAK_DESIGN ? 'own-want' : 'next-keeper';
}
