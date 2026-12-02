import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ItemId } from '../items';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { retireMapsForTests, RETIRED_MAPS } from '../world/mapRoster';
import { KOGA_BOSS_ID, MISTY_BOSS_ID } from '../world/valeQuarters';
import {
  declineErrand,
  ERRANDS,
  errandOf,
  errandThing,
  forgetDeclinedErrands,
  harbourGiver,
  withErrandAsked,
  withErrandCompleted,
  type ErrandProgress,
} from './errands';
import { isUnderCloud } from '../base/harbourCloud';
import { favourEntries, favourGiverTile, favourGiverWhere, favourListMarkup } from './favourList';

const nothing = (): number => 0;

/** A raid and a job behind it, which is when anybody first asks a favour (`mayAskAFavour`). */
const BEEN_OUT = { ...DEFAULT_RAID_PROGRESS, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }, standingContractsBanked: 1 };
/** The same, with both gyms beaten: the Marsh's two favours are asked once Koga's doors are open. */
const GYMS_BEATEN = { ...BEEN_OUT, defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] };

/**
 * The quiet place a favour's detail is read: every favour, where it stands,
 * grouped, with the whole of the one the cursor is on - opened with O at base
 * rather than laid over anybody's screen.
 */
describe('the favours list', () => {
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
    const given = favourEntries({ ...BEEN_OUT, errands: withErrandAsked(undefined, 'tackle-box') }, nothing, 0);
    expect(given.find((entry) => entry.errand.id === 'tackle-box')?.standing).not.toBe('ask');
    expect(favourGiverWhere(errandOf('lab')!)).toBe('OAK’S LAB');
    expect(favourGiverWhere(errandOf('workshop')!)).toBe('BROCK’S WORKSHOP');
    expect(favourGiverWhere(errandOf(harbourGiver('ss-anne-captain'))!)).toBe('THE LONG PIER');
    expect(favourGiverWhere(errandOf(harbourGiver('safari-warden'))!)).toBe('THE COVE');
  });

  it('sends nobody to a giver still under the harbour cloud', () => {
    // A veteran home to a town under cloud, the square lifted: Oak's Lab and
    // Bill's cottage are on THE QUAY, still under it, so neither is listed.
    const lifted = 1;
    const seen = (tile: { x: number; y: number }): boolean => !isUnderCloud(tile, lifted);
    const ids = favourEntries(BEEN_OUT, nothing, 0, seen).map((entry) => entry.errand.id);
    expect(ids).not.toContain(errandOf('lab')!.id);
    expect(ids).not.toContain(errandOf('trader')!.id);
    // Every one still listed has its giver out of the cloud.
    for (const entry of favourEntries(BEEN_OUT, nothing, 0, seen)) {
      const at = favourGiverTile(entry.errand);
      expect(at === undefined || seen(at), entry.errand.id).toBe(true);
    }
    // With the cloud gone they are back.
    expect(favourEntries(BEEN_OUT, nothing, 0, () => true).map((entry) => entry.errand.id)).toContain(errandOf('lab')!.id);
  });

  it('never names a favour nobody has asked yet: the giver says what it is', () => {
    const markup = favourListMarkup(favourEntries(GYMS_BEATEN, nothing, 0));
    for (const errand of ERRANDS.filter((each) => each.mission === undefined)) {
      expect(markup, errand.id).toContain(errand.name);
      expect(markup, errand.id).not.toContain(errandThing(errand));
    }
    expect(markup).toContain('Somebody wants a word');
  });

  it('orders what to hand over first, then what is in hand, who wants a word, and what is done', () => {
    const [oak, joy, brock, bill] = ['lab', 'stash', 'workshop', 'trader'].map((giver) => errandOf(giver as never)!);
    let errands = withErrandAsked(withErrandAsked(withErrandAsked(undefined, oak.id), joy.id), brock.id);
    errands = withErrandCompleted(errands, brock.id);
    declineErrand(bill.id, 0);
    const progress: ErrandProgress = { ...BEEN_OUT, errands };
    const joyHome = (itemId: ItemId): number => (itemId === joy.itemId ? 1 : 0);
    const entries = favourEntries(progress, joyHome, 0);
    const standing = Object.fromEntries(entries.map((entry) => [entry.errand.id, entry.standing]));
    expect(standing).toMatchObject({ [joy.id]: 'home', [oak.id]: 'in-hand', [brock.id]: 'done' });
    // Nobody asks a new favour while one is in hand, so Bill's is not listed.
    expect(standing[bill.id]).toBeUndefined();
    expect(entries[0].errand).toBe(joy);
    expect(entries.at(-1)!.errand).toBe(brock);

    const markup = favourListMarkup(entries);
    // In hand: where it lies on its pin and what it takes of the pack as squares,
    // shown rather than said (the captain, 1 Dec 2026: "In Millbrook, Greystone
    // Vale, two squares of your pack ... It's just not very human, is it?").
    expect(markup).toContain('<span class="px-pin">MILLBROOK</span>');
    expect(markup).toContain('role="img" aria-label="2 squares of your pack"');
    expect(markup).not.toContain('Greystone Vale');
    expect(markup).not.toMatch(/>[^<]*squares? of your pack/);
    expect(markup).not.toContain('Lost with the pack if you wipe.');
    // And below, the giver's own words and what it pays.
    expect(markup).toContain(`“${oak.asks[0]}” Reward: ${oak.reward.summary}.`);
    // Home: where its giver is, on the pin, and to take it to them.
    expect(markup).toContain('<span class="px-pin">POKÉMON CENTER</span>');
    expect(markup).toContain(`Take it to Nurse Joy. Reward: ${joy.reward.summary}.`);
    // Done: what it paid.
    expect(markup).toContain(`<span class="px-wrap">${brock.reward.summary}</span>`);
    expect(markup).toContain("You brought Brock BROCK'S CRATE.");
    expect(markup).toContain('2 in hand · 1 done');
    // A NOT NOW, with nothing in hand, is still on the list and says when it comes round again.
    const declined = favourListMarkup(favourEntries({ ...BEEN_OUT, errands: withErrandCompleted(withErrandAsked(undefined, brock.id), brock.id) }, nothing, 0));
    expect(declined).toContain('Asked again after your next raid');
    // The first row is where the cursor starts, and its pane is the one shown.
    expect(markup.match(/data-cursor-start/g)).toHaveLength(1);
    expect(markup).toContain(`data-shown-by="favour-${joy.id}">`);
  });

  it('says so when there is nothing to list', () => {
    const everyDone = ERRANDS.reduce(
      (records, errand) => withErrandCompleted(withErrandAsked(records, errand.id), errand.id),
      withErrandAsked(undefined, ERRANDS[0].id),
    );
    expect(favourEntries({ ...BEEN_OUT, errands: everyDone }, nothing, 0).every((entry) => entry.standing === 'done')).toBe(true);
    expect(favourListMarkup([])).toContain('Nobody has a favour to ask yet.');
  });
});
