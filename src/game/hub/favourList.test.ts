import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ItemId } from '../items';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { retireMapsForTests, RETIRED_MAPS } from '../world/mapRoster';
import { KOGA_BOSS_ID, MISTY_BOSS_ID } from '../world/valeQuarters';
import {
  declineErrand,
  ERRANDS,
  errandOf,
  forgetDeclinedErrands,
  harbourGiver,
  withErrandAsked,
  withErrandCompleted,
  type ErrandProgress,
} from './errands';
import { askedFor } from './errands.testkit';
import { isUnderCloud } from '../base/harbourCloud';
import { missionTitle } from '../base/bankMissions';
import { favourEntries, favourGiverTile, favourGiverWhere } from './favourList';

const nothing = (): number => 0;

/** A raid and a job behind it, which is when anybody first asks a favour (`mayAskAFavour`). */
const BEEN_OUT = { ...DEFAULT_RAID_PROGRESS, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }, standingContractsBanked: 1 };
/** The same, with both gyms beaten: the Marsh's two favours are asked once Koga's doors are open. */
const GYMS_BEATEN = { ...BEEN_OUT, defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] };

/** Every favour and where it stands: who comes up round you in FAVOURS (`ui/favourRoom.test.ts` is what is said of them). */
describe('where every favour stands', () => {
  // The roster as shipped: Greystone Vale alone, which a new save can drop into.
  beforeEach(() => {
    retireMapsForTests(RETIRED_MAPS);
    forgetDeclinedErrands();
  });
  afterEach(() => {
    retireMapsForTests([]);
    forgetDeclinedErrands();
  });

  it('lists every favour a save can be asked, by who asks it and where they are found', () => {
    // A new save is asked everything but the Marsh's two, which lie past Koga,
    // and the harbour's missions, which are given as each bank comes next
    // rather than asked (`base/bankMissions.ts`).
    const marsh = ['gold-teeth', 'ships-log'];
    const asked = ERRANDS.filter((errand) => errand.mission === undefined);
    expect(favourEntries(BEEN_OUT, nothing, 0).map((entry) => entry.errand.id).sort()).toEqual(
      asked.map((errand) => errand.id).filter((id) => !marsh.includes(id)).sort(),
    );
    const entries = favourEntries(GYMS_BEATEN, nothing, 0);
    expect(entries.map((entry) => entry.errand.id).sort()).toEqual(asked.map((errand) => errand.id).sort());
    expect(entries.every((entry) => entry.standing === 'ask')).toBe(true);
    // A mission given is in hand, and listed by who wants it.
    const given = favourEntries({ ...BEEN_OUT, errands: askedFor('tackle-box') }, nothing, 0);
    expect(given.find((entry) => entry.errand.id === 'tackle-box')?.standing).not.toBe('ask');
    // With whoever wants it still to say so, it is not on the list at all (Olly's rule, 22 Dec 2026).
    const unasked = favourEntries({ ...BEEN_OUT, errands: withErrandAsked(undefined, 'tackle-box') }, nothing, 0);
    expect(unasked.map((entry) => entry.errand.id)).not.toContain('tackle-box');
    expect(favourGiverWhere(errandOf('lab')!)).toBe('OAK’S LAB');
    expect(favourGiverWhere(errandOf('workshop')!)).toBe('BROCK’S WORKSHOP');
    expect(favourGiverWhere(errandOf(harbourGiver('ss-anne-captain'))!)).toBe('THE LONG PIER');
    expect(favourGiverWhere(errandOf(harbourGiver('safari-warden'))!)).toBe('THE COVE');
  });

  it('sends nobody to a giver still under the harbour cloud', () => {
    // Home to a town with only Joy's Center out of the cloud: the captain on
    // the long pier and the Warden at THE COVE are still under it, so neither
    // asks from there.
    const lifted = 1;
    const seen = (tile: { x: number; y: number }): boolean => !isUnderCloud(tile, lifted);
    const captain = errandOf(harbourGiver('ss-anne-captain'))!.id;
    const warden = errandOf(harbourGiver('safari-warden'))!.id;
    const ids = favourEntries(GYMS_BEATEN, nothing, 0, seen).map((entry) => entry.errand.id);
    expect(ids).not.toContain(captain);
    expect(ids).not.toContain(warden);
    // Every one still listed has its giver out of the cloud.
    for (const entry of favourEntries(GYMS_BEATEN, nothing, 0, seen)) {
      const at = favourGiverTile(entry.errand);
      expect(at === undefined || seen(at), entry.errand.id).toBe(true);
    }
    // With the cloud gone they are back.
    expect(favourEntries(GYMS_BEATEN, nothing, 0, () => true).map((entry) => entry.errand.id)).toContain(captain);
  });

  it('orders what to hand over first, then what is in hand, who wants a word, and what is done', () => {
    const [oak, joy, brock] = ['lab', 'stash', 'workshop'].map((giver) => errandOf(giver as never)!);
    const bill = errandOf(harbourGiver('ss-anne-captain'))!;
    let errands = askedFor(oak.id, joy.id, brock.id);
    errands = withErrandCompleted(errands, brock.id);
    declineErrand(bill.id, 0);
    const progress: ErrandProgress = { ...GYMS_BEATEN, errands };
    const joyHome = (itemId: ItemId): number => (itemId === joy.itemId ? 1 : 0);
    const entries = favourEntries(progress, joyHome, 0);
    const standing = Object.fromEntries(entries.map((entry) => [entry.errand.id, entry.standing]));
    expect(standing).toMatchObject({ [joy.id]: 'home', [oak.id]: 'in-hand', [brock.id]: 'done' });
    // Turned down, the captain's is listed to be asked again.
    expect(standing[bill.id]).toBe('ask-later');
    expect(entries[0].errand).toBe(joy);
    expect(entries.at(-1)!.errand).toBe(brock);
  });

  it('lists the missions under each heading by their number, and the other favours after them', () => {
    // In the catalogue's order, DONE's numbered ribbons read 3, 1, 4, 6, 2, 7, 5
    // (the first session's look, 9 Dec 2026).
    const everyDone = ERRANDS.reduce(
      (records, errand) => withErrandCompleted(withErrandAsked(records, errand.id), errand.id),
      withErrandAsked(undefined, ERRANDS[0].id),
    );
    const done = favourEntries({ ...BEEN_OUT, errands: everyDone }, nothing, 0);
    const numbers = done.map((entry) => missionTitle(entry.errand)?.number);
    const missions = numbers.filter((number) => number !== undefined);
    expect(missions.length).toBeGreaterThan(1);
    expect(missions).toEqual([...missions].sort((a, b) => a - b));
    expect(numbers.slice(0, missions.length)).toEqual(missions);
    // The favours off the ladder keep the catalogue's order among themselves.
    const others = done.filter((entry) => missionTitle(entry.errand) === undefined).map((entry) => entry.errand.id);
    expect(others).toEqual(ERRANDS.filter((errand) => missionTitle(errand) === undefined).map((errand) => errand.id));
  });

  it('has every one of them down as done once they are', () => {
    const everyDone = ERRANDS.reduce(
      (records, errand) => withErrandCompleted(withErrandAsked(records, errand.id), errand.id),
      withErrandAsked(undefined, ERRANDS[0].id),
    );
    expect(favourEntries({ ...BEEN_OUT, errands: everyDone }, nothing, 0).every((entry) => entry.standing === 'done')).toBe(true);
  });
});
