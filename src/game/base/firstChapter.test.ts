import { describe, expect, it } from 'vitest';
import { errandsInHand, errandsToLay, withErrandAsked, withErrandTold, type ErrandRecord } from '../hub/errands';
import { nextStepCard } from '../hub/nextStep';
import { BANK_MISSIONS, guidedMission, missionAskedFor, withMissionsGiven } from './bankMissions';
import { CHAPTER_MISSIONS, comesIntoSight, isFreeRoam, mayGoOut, missionInHand, whatComesFirst, whoComesBeforeThePit, whoHasYetToAsk } from './firstChapter';
import { CLOUD_BANK_COUNT } from './harbourCloud';

const nothing = (): number => 0;

/** A save with this many missions home and watched, and the next one given: whoever wants it is at their shore. */
function home(lifted: number, next: Partial<ErrandRecord> = {}) {
  const done: readonly ErrandRecord[] = BANK_MISSIONS.slice(0, lifted).map(({ errand }) => ({ id: errand.id, status: 'completed', found: 1, lossesHeard: 1 }));
  const errands = (withMissionsGiven({ cloudEarned: lifted, cloudLifted: lifted, errands: done }) ?? []).map((record) => (record.status === 'started' ? { ...record, ...next } : record));
  return { cloudEarned: lifted, cloudLifted: lifted, errands };
}

const EVERY_COUNT = Array.from({ length: CLOUD_BANK_COUNT + 1 }, (_, lifted) => lifted);

/**
 * Olly, 22 Dec 2026, straight from THE BOLTHOLE to THE RAID ARENA past OAK: "it
 * lets me go into the map, and it comes up with Oaks Parcel, even though I
 * haven't spoken to Oak about his parcel yet."
 */
describe('one thing at a time, until free roam', () => {
  it("keeps the pit for OAK, with THE BOLTHOLE KEY home and his parcel still to ask for", () => {
    const save = home(2);
    expect(whoComesBeforeThePit(save)?.errand.id).toBe('oaks-parcel');
    // Once he has asked, it is open.
    expect(whoComesBeforeThePit({ ...save, errands: withErrandTold(save.errands, 'oaks-parcel') })).toBeNull();
  });

  it('is free roam with OAK’S PARCEL home, and not a mission sooner', () => {
    expect(BANK_MISSIONS[CHAPTER_MISSIONS - 1].errand.id).toBe('oaks-parcel');
    expect(EVERY_COUNT.filter((lifted) => isFreeRoam(home(lifted)))).toEqual(EVERY_COUNT.slice(CHAPTER_MISSIONS));
    // From there nobody is waited for, though they still have it to ask.
    for (const lifted of EVERY_COUNT.slice(CHAPTER_MISSIONS)) {
      expect(whoComesBeforeThePit(home(lifted)), `${lifted} home`).toBeNull();
    }
  });

  it('has a name for what comes before going out, and never for a thing nobody has asked for', () => {
    expect(whatComesFirst(home(0))).toBe('The PIDGEY');
    // A PIDGEY home and JOY still on her way in: nobody has said a word about a bag.
    const caught = { ...home(0), pokedexOwned: [16] };
    expect(whatComesFirst(caught)).toBeNull();
    const asked = { ...caught, errands: withErrandTold(withErrandAsked(caught.errands, 'medicine-bag'), 'medicine-bag') };
    expect(whatComesFirst(asked)).toBe("JOY's MEDICINE BAG");
    expect([caught, asked].some(mayGoOut)).toBe(false);
  });

  it('counts the missions up one at a time for a friend who is waiting, and to nothing with every one home', () => {
    expect(missionInHand(home(0))).toBe(1);
    expect(missionInHand({ ...home(0), pokedexOwned: [16] })).toBe(2);
    expect(EVERY_COUNT.slice(1, -1).map((lifted) => missionInHand(home(lifted)))).toEqual(EVERY_COUNT.slice(1, -1).map((lifted) => lifted + 2));
    expect(missionInHand(home(CLOUD_BANK_COUNT))).toBeNull();
  });

  // An old save, or one in the middle of any of this, must never be stuck.
  it('never shuts the pit without somebody whose asking opens it, whatever the save has been through', () => {
    const places: Partial<ErrandRecord>[] = [{}, { told: true }, { found: 1 }, { found: 2, lossesHeard: 1 }, { told: true, found: 1 }];
    for (const lifted of EVERY_COUNT) {
      for (const next of places) {
        for (const cloudEarned of [lifted, Math.min(CLOUD_BANK_COUNT, lifted + 1)]) {
          const save = { ...home(lifted, next), cloudEarned };
          const first = whoComesBeforeThePit(save);
          if (first) {
            const asked = { ...save, errands: withErrandTold(save.errands, first.errand.id) };
            expect(whoComesBeforeThePit(asked), `${lifted} home, ${JSON.stringify(next)}`).toBeNull();
          }
        }
      }
    }
    // Nor for a save with nothing written of any mission, one from before the cloud, or one with a hole in it.
    for (const save of [{}, { cloudLifted: 2 }, { cloudEarned: 2, cloudLifted: 2, errands: [] }, { errands: undefined }]) {
      expect(whoComesBeforeThePit(save)).toBeNull();
    }
  });

  it('opens a new game on its first jump: OAK has said what he wants, and nobody else wants anything yet', () => {
    expect(whoHasYetToAsk(home(0))).toBeNull();
  });

  it('keeps the pit for JOY on a save from before she ran in, with her bag in hand and never a word of it from her', () => {
    const save = { raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }, errands: withErrandAsked(undefined, 'medicine-bag') };
    expect(whoComesBeforeThePit(save)?.errand.id).toBe('medicine-bag');
    expect(errandsInHand(save)).toEqual([]);
    expect(whoComesBeforeThePit({ ...save, errands: withErrandTold(save.errands, 'medicine-bag') })).toBeNull();
  });
});

describe('nobody is sent for a thing nobody has asked them for', () => {
  // JOY's has nothing written of it until she has asked (`hub/pidgeyMission.test.ts`).
  it.each(BANK_MISSIONS.slice(1).map((mission) => [mission.errand.id, mission] as const))(
    'not %s, to the last of them: it is not laid, not in hand and not what is next',
    (id, mission) => {
      const save = home(BANK_MISSIONS.indexOf(mission));
      expect(whoHasYetToAsk(save)?.errand.id).toBe(id);
      expect(errandsInHand(save)).toEqual([]);
      expect(errandsToLay(save, nothing, () => true)).toEqual([]);
      expect(guidedMission(save)).toBeUndefined();
      expect(missionAskedFor(save)).toBeUndefined();
      expect(nextStepCard({ ...save, raidRecord: { 'greystone-vale': { deployed: 3, extracted: 3, wiped: 0 } } } as never)?.mission).toBeUndefined();

      const asked = { ...save, errands: withErrandTold(save.errands, id) };
      expect(whoHasYetToAsk(asked)).toBeNull();
      expect(errandsInHand(asked).map((errand) => errand.id)).toEqual([id]);
      expect(errandsToLay(asked, nothing, () => true).map((errand) => errand.id)).toEqual([id]);
      expect(missionAskedFor(asked)?.errand.id).toBe(id);
    },
  );

  it('and a thing picked up once has been asked for, on a save from before that was written down', () => {
    expect(whoHasYetToAsk(home(2, { found: 1 }))).toBeNull();
    expect(errandsInHand(home(2, { found: 1 })).map((errand) => errand.id)).toEqual(['oaks-parcel']);
  });
});

describe('the part of their way that is seen', () => {
  const way = [0, 1, 2, 3, 4, 5, 6, 7];
  it('is from the step before they come into sight', () => {
    expect(comesIntoSight(way, (tile) => tile >= 5)).toEqual([4, 5, 6, 7]);
  });
  it('is all of it when they can be seen from the start', () => {
    expect(comesIntoSight(way, () => true)).toEqual(way);
  });
  it('is where they end up when none of it can', () => {
    expect(comesIntoSight(way, () => false)).toEqual([7]);
    expect(comesIntoSight([3], () => false)).toEqual([3]);
  });
});
