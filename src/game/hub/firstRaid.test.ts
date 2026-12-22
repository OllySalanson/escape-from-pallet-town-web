import { describe, expect, it } from 'vitest';
import { OPENING_RAID_DURATION_MS, RAID_DURATION_MS } from '../run/raidClock';
import { WAY_MARK_MISSIONS, OPENING_RAIDS, clockGrownBy, firstJumpPlates, isEarlyRaid, isFirstRaid, isOpeningRaid, kitWords, layKitPlates, raidClockFor, showsTheWayToTheArena, yardWayMarkDoor, type KitMeasures } from './firstRaid';
import { buildContractBoard } from './contractBoard';
import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';

describe('the way into a first raid', () => {
  it('is a new save, and only until it has gone on one', () => {
    expect(isFirstRaid(DEFAULT_RAID_PROGRESS)).toBe(true);
    expect(isFirstRaid({ raidRecord: { 'greystone-vale': { deployed: 1 } } })).toBe(false);
  });

  it('is behind a save written before raids were counted, with a contract banked', () => {
    expect(isFirstRaid({ completedContracts: ['floodplain-kit'] })).toBe(false);
    expect(isFirstRaid({ standingContractsBanked: 2 })).toBe(false);
  });

  it('is followed by the early raids, to the end of the opening ones', () => {
    const begun = (deployed: number) => ({ raidRecord: { 'greystone-vale': { deployed } } });
    expect([0, 1, 2, 3, 4].map((raids) => isOpeningRaid(begun(raids)))).toEqual([true, true, true, false, false]);
    expect([0, 1, 2, 3, 4].map((raids) => isEarlyRaid(begun(raids)))).toEqual([false, true, true, false, false]);
    expect(OPENING_RAIDS).toBe(3);
    expect(isEarlyRaid({ raidRecord: { 'greystone-vale': { deployed: 2 }, 'route-1': { deployed: 1 } } })).toBe(false);
  });

  it('runs on the short clock for the opening raids, and on the full one from the fourth', () => {
    const begun = (deployed: number) => ({ raidRecord: { 'greystone-vale': { deployed } } });
    expect([DEFAULT_RAID_PROGRESS, begun(1), begun(2), begun(3), begun(9)].map(raidClockFor)).toEqual([
      OPENING_RAID_DURATION_MS,
      OPENING_RAID_DURATION_MS,
      OPENING_RAID_DURATION_MS,
      RAID_DURATION_MS,
      RAID_DURATION_MS,
    ]);
    // A save from before raids were counted is past them.
    expect(raidClockFor({ completedContracts: ['floodplain-kit'] })).toBe(RAID_DURATION_MS);
  });

  it('grows the clock in front of the player on the fourth raid alone, by what it really gained', () => {
    const landed = (deployed: number) => ({ raidRecord: { 'greystone-vale': { deployed } } });
    expect([1, 2, 3, 4, 5].map((deployed) => clockGrownBy(landed(deployed), RAID_DURATION_MS))).toEqual([0, 0, 0, 150_000, 0]);
    // Joy's healing came off it first.
    expect(clockGrownBy(landed(4), RAID_DURATION_MS - 30_000)).toBe(120_000);
    expect(clockGrownBy(landed(4), 100_000)).toBe(0);
  });

  it('has no job on the board until it has gone out once, and then it has', () => {
    expect(buildContractBoard(DEFAULT_RAID_PROGRESS).rows).toEqual([]);
    expect(
      buildContractBoard({ ...DEFAULT_RAID_PROGRESS, raidRecord: { 'greystone-vale': { deployed: 1 } } }).rows.length,
    ).toBeGreaterThan(0);
  });
});

/**
 * The critic's problem 5: the first jump had no confirm. Then the captain, playing
 * new (1 Dec 2026): the words that answered it - "CHARMANDER off the BENCH, 3 POKÉ
 * BALLS off the RACK, 3 POTIONS safe in the LOCKER" - named three things he had
 * never seen. So the question is a picture of what goes and what stays.
 */
describe("the yard's way mark to THE RAID ARENA", () => {
  const raided = (deployed: number, more: Partial<typeof DEFAULT_RAID_PROGRESS> = {}) => ({
    ...DEFAULT_RAID_PROGRESS,
    raidRecord: deployed === 0 ? {} : { 'greystone-vale': { deployed } },
    ...more,
  });

  it('shows the way to the first raid', () => {
    expect(showsTheWayToTheArena(DEFAULT_RAID_PROGRESS)).toBe(true);
  });

  it('still shows the way back for every one of a newcomer\u2019s missions, however often they lost on the way', () => {
    // Two new players on phones, 22 Dec 2026: MISSION 3 given, a raid lost
    // before it, and nothing in the harbour said where to go.
    for (let home = 0; home < WAY_MARK_MISSIONS; home += 1) {
      for (const deployed of [home, home + 1, home + 12]) {
        expect(showsTheWayToTheArena(raided(deployed, { cloudEarned: home, cloudLifted: home })), `${home} home, ${deployed} raids`).toBe(true);
      }
    }
  });

  it('goes once the sixth is home, and after the first raid of a game with no cloud', () => {
    expect(WAY_MARK_MISSIONS).toBe(6);
    expect(showsTheWayToTheArena(raided(6, { cloudEarned: 6, cloudLifted: 6 }))).toBe(false);
    // Its piece of the cloud still to be watched lifting, it is not handed over yet.
    expect(showsTheWayToTheArena(raided(6, { cloudEarned: 6, cloudLifted: 5 }))).toBe(true);
    const noCloud = { cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT };
    expect(showsTheWayToTheArena(raided(0, noCloud))).toBe(true);
    expect(showsTheWayToTheArena(raided(1, noCloud))).toBe(false);
  });

  it('points at Joy\u2019s door while nobody can fight and her Center is open, and at the Arena otherwise', () => {
    expect(yardWayMarkDoor(true, true)).toBe('stash');
    // Under the cloud Oak revives them in the hall, so the Arena is still the way.
    expect(yardWayMarkDoor(true, false)).toBe('arena');
    expect(yardWayMarkDoor(false, true)).toBe('arena');
    expect(yardWayMarkDoor(false, false)).toBe('arena');
  });
});

describe('the picture at the rail before the first jump', () => {
  const names: Record<string, string> = { 'poke-ball': 'Poké Ball', potion: 'Potion', antidote: 'Antidote' };
  const newSave = {
    safePokemon: [{ name: 'Charmander', species: 'charmander' }],
    riskedPokemon: [],
    packAtRisk: true,
    packIcon: 'raid-pack',
    secured: [{ itemId: 'potion', quantity: 3 }],
    risked: [{ itemId: 'poke-ball', quantity: 3 }],
    homePokemon: [],
    home: [
      { itemId: 'poke-ball', quantity: 2 },
      { itemId: 'potion', quantity: 0 },
    ],
    itemName: (itemId: string) => names[itemId] ?? itemId,
    itemIcon: (itemId: string) => itemId,
  };

  it('shows the partner and the locked Potions safe, the pack and its balls at risk, and the two balls left at home', () => {
    const plates = firstJumpPlates(newSave);
    expect(plates.map(({ kind, lead }) => [kind, lead])).toEqual([
      ['safe', 'padlock'],
      ['risk', 'raid-pack'],
      ['home', 'home'],
    ]);
    expect(plates.map(({ things }) => things.map(({ picture, count }) => [picture, count]))).toEqual([
      [
        [{ pokemon: 'charmander' }, 1],
        [{ icon: 'potion' }, 3],
      ],
      [[{ icon: 'poke-ball' }, 3]],
      [[{ icon: 'poke-ball' }, 2]],
    ]);
  });

  it('says the picture in words for whatever reads rather than looks, and never names a station', () => {
    const words = kitWords(firstJumpPlates(newSave), 'Raid Pack');
    expect(words).toBe('SAFE: CHARMANDER, POTION ×3 · AT RISK: RAID PACK, POKÉ BALL ×3 · AT HOME: POKÉ BALL ×2');
    expect(words).not.toMatch(/BENCH|RACK|LOCKER|RESCUE/);
  });

  it('leaves out a plate with nothing on it, but keeps the pack when it is at stake', () => {
    const plates = firstJumpPlates({ ...newSave, secured: [], risked: [], home: [], safePokemon: [] });
    expect(plates.map(({ kind, things }) => [kind, things.length])).toEqual([['risk', 0]]);
    expect(firstJumpPlates({ ...newSave, risked: [], packAtRisk: false }).map(({ kind }) => kind)).toEqual(['safe', 'home']);
  });

  // "TAKE EEVEE?" over a SAFE plate of CHARMANDER and "+1" (a veteran, 22 Dec 2026).
  it('puts whoever is asked about first on the plate they are on, so a full plate never leaves them out', () => {
    const asked = {
      ...newSave,
      safePokemon: [
        { id: 'charmander-1', name: 'Charmander', species: 'charmander' },
        { id: 'eevee-1', name: 'Eevee', species: 'eevee' },
      ],
      homePokemon: [{ id: 'pidgey-1', name: 'Pidgey', species: 'pidgey' }],
    };
    const safe = (id?: string) => firstJumpPlates({ ...asked, asked: id })[0].things.map(({ name }) => name).slice(0, 2);
    expect(safe('eevee-1')).toEqual(['EEVEE', 'CHARMANDER']);
    expect(safe()).toEqual(['CHARMANDER', 'EEVEE']);
    expect(safe('pidgey-1')).toEqual(['CHARMANDER', 'EEVEE']);
  });

  const measures: KitMeasures = { inset: 3, gap: 3, between: 8, lead: 16, thing: (thing) => ('pokemon' in thing.picture ? 26 : 16) + (thing.count > 1 ? 13 : 0), more: () => 12 };

  it("lays a new save's kit in one row well inside the box, plates side by side", () => {
    const laid = layKitPlates(firstJumpPlates(newSave), 284, measures);
    expect(laid.map(({ more }) => more)).toEqual([0, 0, 0]);
    expect(laid[1].x).toBe(laid[0].x + laid[0].width + 8);
    expect(laid[2].x + laid[2].width).toBeLessThanOrEqual(284);
  });

  it('gives up things from the fullest plate before a row runs past the box, and says how many', () => {
    const heavy = {
      ...newSave,
      safePokemon: [
        { name: 'Charmander', species: 'charmander' },
        { name: 'Pidgey', species: 'pidgey' },
      ],
      risked: ['poke-ball', 'potion', 'antidote', 'great-ball', 'super-potion', 'repel'].map((itemId, index) => ({ itemId, quantity: 6 - index })),
    };
    const laid = layKitPlates(firstJumpPlates(heavy), 220, measures);
    const right = laid[laid.length - 1].x + laid[laid.length - 1].width;
    expect(right).toBeLessThanOrEqual(220);
    expect(laid.every(({ shown }) => shown.length >= 1)).toBe(true);
    expect(laid[1].more).toBeGreaterThan(0);
    expect(laid[1].shown.length + laid[1].more).toBe(6);
  });
});
