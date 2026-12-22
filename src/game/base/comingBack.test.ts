import { describe, expect, it } from 'vitest';
import { withErrandTold, type ErrandRecord } from '../hub/errands';
import type { ItemId } from '../items/items';
import type { RaidProgress } from '../save/SaveManager';
import { baseGame } from './baseGames.testkit';
import { BANK_MISSIONS } from './bankMissions';
import { missionToRemindOf, whatOakOwes, whereHeGoesOnTo } from './comingBack';
import { CLOUD_BANK_COUNT } from './harbourCloud';
import { MISTY_BOSS_ID } from '../world/valeQuarters';

/** A mission's record, by its place in the order the harbour's banks lift. */
const wanted = (index: number, status: ErrandRecord['status'] = 'started', found = 0): ErrandRecord => ({
  id: BANK_MISSIONS[index].errand.id,
  status,
  found,
  lossesHeard: found,
});

/** A save with this much cloud earned and watched go, these missions, and these things at base. */
function saved(progress: Partial<RaidProgress>, holding: readonly ItemId[] = []) {
  const game = baseGame();
  holding.forEach((itemId) => game.stash.addItem(itemId, 1));
  return { ...game, raidProgress: { ...game.raidProgress, homeLayout: undefined, ...progress } };
}

const thingOf = (index: number): ItemId => BANK_MISSIONS[index].errand.itemId;
const done = (upTo: number): readonly ErrandRecord[] => BANK_MISSIONS.slice(0, upTo).map((_mission, index) => wanted(index, 'completed', 1));

/**
 * Six tabs closed on the way home, and six times alone on FOSSIL AVENUE (a
 * veteran's playtest, 22 Dec 2026): each of those moments, and what Oak was
 * doing in it, read back off nothing but the save.
 */
describe('what Oak still owes a game come back to', () => {
  it("the first win card closed: his walk out to JOY with her bag", () => {
    expect(whatOakOwes(saved({ cloudEarned: 1, errands: [wanted(0, 'started', 1)] }, [thingOf(0)]))).toBe('tour');
  });

  it('the square awake and her bag still in their hands: in to her counter', () => {
    const errands = [wanted(0, 'started', 1), wanted(1)];
    expect(whatOakOwes(saved({ cloudEarned: 1, cloudLifted: 1, errands }, [thingOf(0)]))).toBe('joys-counter');
  });

  it('her bag handed over and the POLICEMAN not yet heard: on to him - and once he is heard to the end, nowhere', () => {
    const errands = [...done(1), wanted(1)];
    const progress = { cloudEarned: 1, cloudLifted: 1 };
    expect(whatOakOwes(saved({ ...progress, errands }))).toBe('next-keeper');
    expect(whatOakOwes(saved({ ...progress, errands: withErrandTold(errands, BANK_MISSIONS[1].errand.id) }))).toBeNull();
  });

  it('nowhere for JOY and her bag, on a save from before she ran in with it: she comes to them', () => {
    const progress = { raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }, errands: [wanted(0)] };
    expect(whatOakOwes(saved(progress))).toBeNull();
    expect(whereHeGoesOnTo(saved(progress).raidProgress)).toBeNull();
  });

  it("the BOLTHOLE's key home: his walk to the POLICEMAN with it", () => {
    expect(whatOakOwes(saved({ cloudEarned: 2, cloudLifted: 1, errands: [...done(1), wanted(1, 'started', 1)] }, [thingOf(1)]))).toBe('tour');
  });

  it('the key handed over and the door never opened: to the door, and then his own want', () => {
    const progress = { cloudEarned: 2, cloudLifted: 2, errands: [...done(2), wanted(2)] };
    expect(whatOakOwes(saved(progress))).toBe('house');
    expect(whatOakOwes(saved({ ...progress, homeLayout: [] }))).toBe('own-want');
  });

  it('from the third mission on, his short walk with its thing home, and on to whoever is next', () => {
    expect(whatOakOwes(saved({ cloudEarned: 3, cloudLifted: 2, homeLayout: [], errands: [...done(2), wanted(2, 'started', 1)] }, [thingOf(2)]))).toBe('short-tour');
    expect(whatOakOwes(saved({ cloudEarned: 3, cloudLifted: 3, homeLayout: [], errands: [...done(3), wanted(3)] }))).toBe('next-keeper');
  });

  // A veteran closed the tab on "Come in. I'll show you." and Oak walked them past his door (22 Dec 2026, finding 4).
  it("BROCK's crate home and his workshop not yet shown: in after him first, and then on to whoever is next", () => {
    const home = BANK_MISSIONS.findIndex(({ bank }) => bank === 'workshop') + 1;
    const progress = { cloudEarned: home, cloudLifted: home, homeLayout: [], errands: [...done(home), wanted(home)] };
    expect(whatOakOwes(saved(progress))).toBe('workshop');
    expect(whatOakOwes(saved({ ...progress, workshopShown: true }))).toBe('next-keeper');
    // Walked out on, and the tab closed as the ANGLER asks: he is not back with "Come in." a second time.
    expect(whatOakOwes(saved({ ...progress, workshopShown: false }))).toBe('next-keeper');
    // A save from before it was written down, already on its way to the next thing, is not taken back.
    expect(whatOakOwes(saved({ ...progress, errands: withErrandTold(progress.errands, BANK_MISSIONS[home].errand.id) }))).toBeNull();
    expect(whatOakOwes(saved({ ...progress, cloudEarned: home + 1, cloudLifted: home + 1, errands: [...done(home + 1), wanted(home + 1)] }))).toBe('next-keeper');
  });

  // A veteran closed the tab on "You handed over the SUN HAT." and came back to an empty street (22 Dec 2026, finding 10).
  it('everything home and the ending not seen: that, once the last cloud has gone, and then the first gym', () => {
    const all = BANK_MISSIONS.length;
    const progress = { cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT, homeLayout: [], errands: done(all) };
    expect(whatOakOwes(saved({ ...progress, cloudLifted: CLOUD_BANK_COUNT - 1 }))).toBeNull();
    expect(whatOakOwes(saved(progress))).toBe('the-end');
    expect(whatOakOwes(saved({ ...progress, defeatedBosses: [MISTY_BOSS_ID] }))).toBe('the-end');
    expect(whatOakOwes(saved(progress), true), 'never on the playtest board').toBeNull();
    expect(whatOakOwes(saved({ ...progress, firstWordsHeard: ['harbourAwake'] }))).toBe('first-gym');
  });

  it('nothing on a game whose first jump or first raid is still what is next, or one lost and wanted again', () => {
    expect(whatOakOwes(saved({ errands: [wanted(0)] }))).toBeNull();
    // Found once and lost with the raid: whoever wants it said so long ago, on a save that has no record of it.
    expect(whatOakOwes(saved({ cloudEarned: 1, cloudLifted: 1, errands: [...done(1), wanted(1, 'started', 1)] }))).toBeNull();
  });

  it('every mission done and the harbour awake: to the telescope and the first gym, until the glass has shown it or a gym is beaten', () => {
    const awake = { cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT, homeLayout: [], errands: done(BANK_MISSIONS.length), firstWordsHeard: ['harbourAwake'] };
    expect(whatOakOwes(saved(awake))).toBe('first-gym');
    expect(whatOakOwes(saved({ ...awake, firstWordsHeard: ['harbourAwake', 'firstGym'] }))).toBeNull();
    expect(whatOakOwes(saved({ ...awake, defeatedBosses: [MISTY_BOSS_ID] }))).toBeNull();
    // The explorer run and a maker's try are nobody's story.
    expect(whatOakOwes(saved(awake), true)).toBeNull();
  });

  it('to Joy with the partner fainted, before anywhere else his walk had still to go, and after a thing they came home with', () => {
    const down = (progress: Partial<RaidProgress>, holding: readonly ItemId[] = []) => {
      const game = saved(progress, holding);
      game.stash.partner()!.pokemon.currentHp = 0;
      return game;
    };
    const unheard = { cloudEarned: 1, cloudLifted: 1, errands: [...done(1), wanted(1)] };
    expect(whatOakOwes(down(unheard))).toBe('joys-door');
    // Out of her door again, he waits where the walk goes on to.
    expect(whereHeGoesOnTo(down(unheard).raidProgress)).toBe('next-keeper');
    expect(whatOakOwes(down({ cloudEarned: 2, cloudLifted: 2, errands: [...done(2), wanted(2)] }))).toBe('joys-door');
    // Her bag still in hand: she sees to them all as she takes it.
    expect(whatOakOwes(down({ cloudEarned: 1, cloudLifted: 1, errands: [wanted(0, 'started', 1), wanted(1)] }, [thingOf(0)]))).toBe('joys-counter');
    expect(whatOakOwes(down({ cloudEarned: 3, cloudLifted: 2, homeLayout: [], errands: [...done(2), wanted(2, 'started', 1)] }, [thingOf(2)]))).toBe('short-tour');
  });

  it('nothing while the cloud has still to go with its thing handed over already: that is watched first', () => {
    expect(whatOakOwes(saved({ cloudEarned: 2, cloudLifted: 1, errands: done(2) }))).toBeNull();
  });
});

// Five tabs closed with a mission in hand and a week let go by, and nobody said what it was (a veteran, 22 Dec 2026, finding 11).
describe('the mission a game come back to is reminded of', () => {
  const inHand = (index: number, record: Partial<ErrandRecord> = { told: true }): Partial<RaidProgress> => ({
    cloudEarned: index,
    cloudLifted: index,
    homeLayout: [],
    workshopShown: true,
    errands: [...done(index), { ...wanted(index), ...record }],
  });

  it('is the one its keeper has asked for, whichever it is, just when nobody comes to walk them anywhere', () => {
    BANK_MISSIONS.forEach((mission, index) => {
      if (index === 0) {
        return;
      }
      const game = saved(inHand(index));
      expect(missionToRemindOf(game.raidProgress)?.errand.id, mission.errand.id).toBe(mission.errand.id);
      expect(whatOakOwes(game), mission.errand.id).toBeNull();
    });
  });

  it('is told again on an old save too, whose record says it was found once and lost', () => {
    expect(missionToRemindOf(saved(inHand(10, { found: 1, lossesHeard: 1 })).raidProgress)?.errand.id).toBe(BANK_MISSIONS[10].errand.id);
  });

  it("is none before anybody has asked, with its thing home, or with it all done", () => {
    expect(missionToRemindOf(saved(inHand(10, {})).raidProgress)).toBeNull();
    expect(missionToRemindOf(saved({ ...inHand(10), cloudEarned: 11 }).raidProgress)).toBeNull();
    expect(missionToRemindOf(saved({ cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT, errands: done(BANK_MISSIONS.length) }).raidProgress)).toBeNull();
    expect(missionToRemindOf(saved({}).raidProgress)).toBeNull();
  });
});
