import { getItemById, type ItemId } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import { BASE_DOORS } from '../base/doors';
import { HARBOUR_PEOPLE } from '../base/harbourLife';
import { missionTitle } from '../base/bankMissions';
import { DAY_CARE_KEEPER } from '../base/dayCarePen';
import { harbourPlaceAt } from '../base/harbourPlaces';
import { missionRibbonMarkup } from '../ui/missionRibbon';
import { iconMarkup, itemIcon, WORLD_ICONS } from '../ui/icons';
import { COLUMN_MEASURES, pixelColumns, pixelFootprint, pixelPin, pixelScreen, pixelWindow } from '../ui/pixelUi';
import {
  ERRANDS,
  errandBeat,
  errandOpen,
  errandRewardFor,
  errandPlace,
  errandRecord,
  errandThing,
  errandToSay,
  harbourGiver,
  hasAsked,
  thingHandedOver,
  type Errand,
  type ErrandProgress,
  type ErrandReward,
} from './errands';

/**
 * Every favour in one notebook, a side panel opened with O anywhere at base -
 * the key Oak's wireless is on in a raid.
 *
 * A favour is asked face to face, a box a line (`BaseScene.speakToKeeper`), and
 * the detail that used to be laid over a keeper's screen is here instead, for
 * whoever wants to read it and not in anybody's way: what is in hand, where it
 * lies and what it pays; what is home waiting to be handed over; who has a
 * favour to ask and where they stand, without saying what it is - they say
 * that themselves; and what is done. Oak's board, the drop-in screen and his
 * wireless still name a favour where it matters to them.
 *
 * Phaser-free, so `favourList.test.ts` holds the words; the screen is
 * `ui/FavourListOverlay.ts`.
 */

/** Where a favour stands, in the order the screen lists them. */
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

const HEADINGS: Readonly<Record<FavourStanding, string>> = {
  home: 'To hand over',
  'in-hand': 'In hand',
  ask: 'Somebody wants a word',
  'ask-later': 'Asked again after your next raid',
  done: 'Done',
};

/**
 * The row's own line, shown rather than said (the captain, 1 Dec 2026, of "In
 * Millbrook, Greystone Vale, two squares of your pack": "It's just not very
 * human, is it?"): where the thing lies, on its pin, and what it takes of the
 * pack, as the pack's own squares; where its giver waits, once it is home or
 * while they have a favour to ask; what it paid, once it is done.
 */
function rowLine(entry: FavourEntry): string {
  const { errand } = entry;
  switch (entry.standing) {
    case 'in-hand': {
      const footprint = getItemById(errand.itemId)?.footprint ?? { width: 1, height: 1 };
      return `<span class="px-where">${pixelPin(errandPlace(errand))}${pixelFootprint(footprint.width, footprint.height)}</span>`;
    }
    case 'home':
    case 'ask':
    case 'ask-later':
      return `<span class="px-where">${pixelPin(favourGiverWhere(errand))}</span>`;
    case 'done':
      return entry.reward.summary;
  }
}

/** The pane under the list, for the row the cursor is on: the giver's own words, and what it pays. */
function detail(entry: FavourEntry): string {
  const { errand } = entry;
  switch (entry.standing) {
    case 'home':
      return `Take it to ${errand.name}. Reward: ${entry.reward.summary}.`;
    case 'in-hand':
      return `“${errand.asks[0]}” Reward: ${entry.reward.summary}.`;
    case 'ask':
      // No pronoun for a named person: 'Find them... they say' for Professor Oak
      // read as a template filled in (AI playtest, 22 Nov 2026).
      return `${errand.name} wants a word.`;
    case 'ask-later':
      return `${errand.name} will ask again after your next raid.`;
    case 'done':
      return `You brought ${errand.name} ${thingHandedOver(errand)}.`;
  }
}

/** Whether a favour's name already says it is its giver's: JOY'S MEDICINE BAG, for Nurse Joy. */
function saysWhose(name: string, errand: Errand): boolean {
  const owner = /^(\S+)'s /i.exec(name)?.[1]?.toLowerCase();
  return owner !== undefined && errand.name.toLowerCase().split(/\s+/).includes(owner);
}

/**
 * A row says its one line, and the pane under the list the whole of it: the
 * help line under the screen says nothing more of it, where it said the row's
 * own line a third time (the cynic's row 17).
 */
function row(entry: FavourEntry, first: boolean): string {
  const { errand } = entry;
  const known = entry.standing !== 'ask' && entry.standing !== 'ask-later';
  // A favour not yet asked is said by its giver, never here: the row names them.
  const mission = known ? missionTitle(errand) : undefined;
  // A mission's name is on Oak's red ribbon, as it is wherever a mission appears.
  const name = mission ? missionRibbonMarkup(mission) : `<strong class="px-name">${known ? errandThing(errand) : errand.name}</strong>`;
  // Whose it is is said once: "JOY'S MEDICINE BAG for Nurse Joy" named her
  // twice, two ways (the first-missions hunt, 6 Dec 2026).
  const by = known && !saysWhose(mission?.title ?? errandThing(errand), errand) ? `<small>for ${errand.name}</small>` : '';
  const icon = known ? itemIcon(errand.itemId, errandThing(errand)) : iconMarkup(WORLD_ICONS.favourAsk, 'Wants a word');
  return `<button class="px-row has-icon px-tall px-contract" data-shows="favour-${errand.id}"${
    first ? ' data-cursor-start' : ''
  } data-help="">${icon}<span class="px-row-main"><span class="px-row-line">${name}${by}</span><span class="px-wrap">${rowLine(entry)}</span></span></button>`;
}

/**
 * The screen: the favours grouped by where they stand, and the whole of the
 * one the cursor is on. `place` is where it was opened: a room's own name over
 * its door, or the harbour. It said THE HARBOUR over the list opened at THE
 * RAID ARENA's rail (the first-missions hunt, 6 Dec 2026), where every other
 * screen of a room names the room (OAK'S LAB > THE BOARD).
 */
export function favourListMarkup(entries: readonly FavourEntry[], place = 'The harbour'): string {
  const groups = ORDER.map((standing) => entries.filter((entry) => entry.standing === standing)).filter(
    (group) => group.length > 0,
  );
  const rows = groups
    .map(
      (group) =>
        `<h3 class="px-subheading">${HEADINGS[group[0].standing]}</h3>${group.map((entry) => row(entry, entry === entries[0])).join('')}`,
    )
    .join('');
  const details = entries
    .map(
      (entry, index) =>
        `<div class="px-detail" data-shown-by="favour-${entry.errand.id}"${index === 0 ? '' : ' hidden'}><span class="px-wrap">${detail(entry)}</span></div>`,
    )
    .join('');
  const inHand = entries.filter((entry) => entry.standing === 'in-hand' || entry.standing === 'home').length;
  const done = entries.filter((entry) => entry.standing === 'done').length;
  const pane =
    entries.length === 0
      ? '<p class="px-empty px-wrap">Nobody has a favour to ask yet.</p>'
      : `<div class="px-list px-scroll" ${pixelColumns(COLUMN_MEASURES.brief)}>${rows}</div>${details}`;
  return pixelScreen({
    title: 'Favours',
    place,
    close: { attribute: 'data-favours-close' },
    body: `<main class="px-body favour-list">${pixelWindow(pane, { heading: 'Favours', note: `${inHand} in hand · ${done} done` })}</main>`,
    hints: 'ARROWS read · ESC back',
  });
}
