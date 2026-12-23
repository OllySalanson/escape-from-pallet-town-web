import type { ItemId } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import { BASE_DOORS } from '../base/doors';
import { HARBOUR_PEOPLE } from '../base/harbourLife';
import { missionTitle } from '../base/bankMissions';
import { DAY_CARE_KEEPER } from '../base/dayCarePen';
import { harbourPlaceAt } from '../base/harbourPlaces';
import {
  ERRANDS,
  errandBeat,
  errandOpen,
  errandRewardFor,
  errandRecord,
  errandToSay,
  harbourGiver,
  hasAsked,
  type Errand,
  type ErrandProgress,
  type ErrandReward,
} from './errands';

/**
 * Every favour and where it stands, for FAVOURS (`ui/favourRoom.ts`), opened
 * with O anywhere at base - the key Oak's wireless is on in a raid.
 *
 * A favour is asked face to face, a box a line (`BaseScene.speakToKeeper`), and
 * its detail is there instead of laid over a keeper's screen: what is in hand,
 * where it lies and what it pays; what is home waiting to be handed over; who
 * has a favour to ask and where they stand, without saying what it is - they
 * say that themselves; and what is done. Oak's board, the drop-in screen and
 * his wireless still name a favour where it matters to them.
 */

/** Where a favour stands, in the order they are looked at. */
export type FavourStanding = 'home' | 'in-hand' | 'ask' | 'ask-later' | 'done';

export interface FavourEntry {
  readonly errand: Errand;
  readonly standing: FavourStanding;
  /**
   * What it pays this save (`errandRewardFor`): an HM already owned is paid as
   * its worth at Bill's, and the list says so before the favour is done.
   */
  readonly reward: ErrandReward;
}

const ORDER: readonly FavourStanding[] = ['home', 'in-hand', 'ask', 'ask-later', 'done'];

/**
 * Every favour that can be done from here, and where it stands. A favour on a
 * map nobody can drop into is left out, and so is one whose giver is still
 * under THE HARBOUR's cloud (`seen` says no): nobody is sent to a pin in it.
 */
export function favourEntries(
  progress: ErrandProgress,
  held: (itemId: ItemId) => number,
  raidsDeployed: number,
  seen: (tile: GridPosition) => boolean = () => true,
): readonly FavourEntry[] {
  const entries = ERRANDS.flatMap((errand): FavourEntry[] => {
    const record = errandRecord(progress.errands, errand.id);
    const status = record?.status;
    // A favour done paid what it paid; one still to do pays what it would today.
    const reward = status === 'completed' ? errand.reward : errandRewardFor(errand, (itemId) => held(itemId) > 0);
    if (status === 'completed') {
      return [{ errand, standing: 'done', reward }];
    }
    if (record && status === 'started') {
      // Somebody still to say what they want is found, and not read of here.
      if (!hasAsked(errand, record) && held(errand.itemId) === 0) {
        return [];
      }
      return [{ errand, standing: held(errand.itemId) > 0 ? 'home' : 'in-hand', reward }];
    }
    if (!errandOpen(errand, progress) || errandBeat(errand.giver, progress, held)?.kind !== 'ask') {
      return [];
    }
    const giverAt = favourGiverTile(errand);
    if (giverAt && !seen(giverAt)) {
      return [];
    }
    // Turned down since the last raid: still theirs to ask, after the next one.
    const asking = errandToSay(errand.giver, progress, held, raidsDeployed)?.kind === 'ask';
    return [{ errand, standing: asking ? 'ask' : 'ask-later', reward }];
  });
  return [...entries].sort((a, b) => ORDER.indexOf(a.standing) - ORDER.indexOf(b.standing) || ladderPlace(a) - ladderPlace(b));
}

/**
 * Where a favour stands among its heading's rows: a mission at its number on
 * the ladder, and a favour off it after every mission, in the catalogue's
 * order. In the catalogue's order alone, DONE's numbered ribbons read 3, 1, 4,
 * 6, 2, 7, 5 (the first session's look, 9 Dec 2026).
 */
function ladderPlace(entry: FavourEntry): number {
  return missionTitle(entry.errand)?.number ?? Number.MAX_SAFE_INTEGER;
}

/** The harbour tile somebody who gives a favour is found at: their keeper's door, or where they stand about. */
export function favourGiverTile(errand: Errand): GridPosition | undefined {
  if (errand.giver === harbourGiver(DAY_CARE_KEEPER.id)) {
    return DAY_CARE_KEEPER.position;
  }
  if (errand.giver.startsWith('harbour:')) {
    const id = errand.giver.slice('harbour:'.length);
    return HARBOUR_PEOPLE.find((each) => each.id === id)?.position;
  }
  return BASE_DOORS.find((door) => door.screen === errand.giver)?.tiles[0];
}

/** Where somebody who gives a favour is found: a keeper's building, or the part of the harbour they walk. */
export function favourGiverWhere(errand: Errand): string {
  if (errand.giver === harbourGiver(DAY_CARE_KEEPER.id)) {
    return harbourPlaceAt(DAY_CARE_KEEPER.position)?.name ?? 'THE HARBOUR';
  }
  if (errand.giver.startsWith('harbour:')) {
    const id = errand.giver.slice('harbour:'.length);
    const person = HARBOUR_PEOPLE.find((each) => each.id === id);
    return (person && harbourPlaceAt(person.position)?.name) ?? 'THE HARBOUR';
  }
  return BASE_DOORS.find((door) => door.screen === errand.giver)?.name ?? 'THE HARBOUR';
}

/** Whether a favour's name already says it is its giver's: JOY'S MEDICINE BAG, for Nurse Joy. */
export function saysWhose(name: string, errand: Errand): boolean {
  const owner = /^(\S+)'s /i.exec(name)?.[1]?.toLowerCase();
  return owner !== undefined && errand.name.toLowerCase().split(/\s+/).includes(owner);
}
