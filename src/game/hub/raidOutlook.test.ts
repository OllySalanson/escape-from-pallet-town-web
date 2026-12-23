import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bag } from '../items';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { RAID_CONTRACTS } from '../objectives';
import { JOB_WALK_ALLOWANCE, jobsForMap, standingJobWalk } from '../objectives/standingBoard';
import { CHARMANDER, PokemonParty } from '../pokemon';
import { OPENING_RAID_DURATION_MS, RAID_DURATION_MS } from '../run/raidClock';
import { frontDoorFor } from '../run/runGeneration';
import { DEFAULT_RAID_PROGRESS, SaveManager, type RaidProgress, type RestoredGame, type StorageLike } from '../save/SaveManager';
import { createStartingStash } from '../stash';
import { BANK_MISSIONS } from '../base/bankMissions';
import { CHAPTER_MISSIONS } from '../base/firstChapter';
import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { RETIRED_MAPS, retireMapsForTests } from '../world/mapRoster';
import { RaidOutlook } from './raidOutlook';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

const at = (hour: number) => () => new Date(2026, 11, 22, hour, 0);

const gameWith = (progress: Partial<RaidProgress>): RestoredGame => {
  const saves = new SaveManager(new MemoryStorage());
  saves.save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash: createStartingStash(CHARMANDER),
    starterSpeciesId: 'charmander',
    raidProgress: { ...DEFAULT_RAID_PROGRESS, ...progress },
  });
  return saves.load()!;
};

/** A save whose authored chain is banked, with the whole harbour awake: two jobs on the board. */
const onTheBoard: Partial<RaidProgress> = {
  raidRecord: { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } },
  firstContractExtracted: true,
  completedContracts: RAID_CONTRACTS.map(({ id }) => id),
  standingContractsBanked: 2,
  cloudEarned: CLOUD_BANK_COUNT,
  cloudLifted: CLOUD_BANK_COUNT,
};

describe('what the next raid would be', () => {
  beforeEach(() => retireMapsForTests(RETIRED_MAPS));
  afterEach(() => retireMapsForTests([]));

  // LINE SURVEY needed 5:54 of a 5:00 raid and was offered first every time (the veteran hunt, 2 Dec 2026).
  it('offers a job that fits the raid first, ahead of a longer one the board deals', () => {
    const game = gameWith(onTheBoard);
    const way = frontDoorFor('greystone-vale')!;
    const jobs = jobsForMap('greystone-vale', game.raidProgress);
    expect(jobs).toHaveLength(2);
    const allow = jobs.map((job) => standingJobWalk(job, way.position, game.raidProgress)! * STEP_DURATION_MS * JOB_WALK_ALLOWANCE);
    expect(allow[0]).not.toBe(allow[1]);
    const [shorter, longer] = allow[0] < allow[1] ? jobs : [jobs[1], jobs[0]];
    // A clock that fits the shorter job and not the longer.
    const clock = vi.spyOn(RaidOutlook.prototype, 'clockMs', 'get').mockReturnValue((allow[0] + allow[1]) / 2);
    try {
      const outlook = new RaidOutlook(game, {}, at(12));
      expect(outlook.jobsAt(way.id).map(({ id }) => id)).toEqual([shorter.id, longer.id]);
      expect(outlook.aimAt(way.id)).toMatchObject({ kind: 'job', contract: { id: shorter.id } });
      expect(outlook.jobTooLong(way.id)).toBe(false);
      expect(new RaidOutlook(game, { aim: longer.id }, at(12)).jobTooLong(way.id)).toBe(true);
    } finally {
      clock.mockRestore();
    }
  });

  it('is out for each job in turn and then for the next gym, and round again', () => {
    const game = gameWith(onTheBoard);
    const way = frontDoorFor('greystone-vale')!;
    const picked: string[] = [];
    let picks = {};
    for (let step = 0; step < 4; step += 1) {
      const outlook = new RaidOutlook(game, picks, at(12));
      const aim = outlook.aimAt(way.id);
      picked.push(aim.kind === 'job' ? aim.contract.id : aim.kind);
      picks = outlook.aimStepped(way.id, 1);
    }
    const jobs = new RaidOutlook(game, {}, at(12)).jobsAt(way.id).map(({ id }) => id);
    expect(picked).toEqual([jobs[0], jobs[1], 'gym', jobs[0]]);
  });

  // Olly, 22 Dec 2026: "it should be quite strict until you're at the free roam stage".
  it("is out for nothing but the mission in hand until the first chapter is over, and offers the jobs beside it from then on", () => {
    const way = frontDoorFor('greystone-vale')!;
    const home = (missions: number): RestoredGame =>
      gameWith({
        raidRecord: { 'greystone-vale': { deployed: missions, extracted: missions, wiped: 0 } },
        cloudEarned: missions,
        cloudLifted: missions,
        errands: BANK_MISSIONS.slice(0, missions + 1).map(({ errand }, index) => ({ id: errand.id, status: index < missions ? ('completed' as const) : ('started' as const), found: index < missions ? 1 : 0, lossesHeard: 0, told: true })),
      });
    for (let missions = 1; missions < CHAPTER_MISSIONS; missions += 1) {
      const outlook = new RaidOutlook(home(missions), { aim: 'none' }, at(12));
      expect(outlook.aimsAt(way.id), `${missions} home`).toHaveLength(1);
      expect(outlook.aimAt(way.id)).toMatchObject({ kind: 'mission', mission: { errandId: BANK_MISSIONS[missions].errand.id } });
    }
    expect(new RaidOutlook(home(CHAPTER_MISSIONS), {}, at(12)).aimsAt(way.id).length).toBeGreaterThan(1);
  });

  it('can wait only for the skies still to come, and a wait costs a minute', () => {
    const game = gameWith(onTheBoard);
    expect(new RaidOutlook(game, {}, at(12)).skies).toEqual([undefined, 'dusk', 'night']);
    expect(new RaidOutlook(game, {}, at(19)).skies).toEqual([undefined, 'night']);
    expect(new RaidOutlook(game, {}, at(23)).skies).toEqual([undefined]);
    const now = new RaidOutlook(game, {}, at(12));
    const waited = new RaidOutlook(game, now.skyStepped(1), at(12));
    expect([now.light, waited.light]).toEqual(['day', 'dusk']);
    expect(now.clockMs - waited.clockMs).toBe(60_000);
  });

  it("runs a save's opening raids on the short clock, with no sky to wait for", () => {
    for (const [deployed, clockMs, skies] of [[0, OPENING_RAID_DURATION_MS, 1], [1, OPENING_RAID_DURATION_MS, 1], [2, OPENING_RAID_DURATION_MS, 1], [3, RAID_DURATION_MS, 3]] as const) {
      const game = gameWith({ raidRecord: { 'greystone-vale': { deployed, extracted: deployed, wiped: 0 } } });
      // A sky picked in the hall by somebody who cannot wait for it changes nothing.
      const outlook = new RaidOutlook(game, skies === 1 ? { sky: 'night' } : {}, at(12));
      expect([outlook.clockMs, outlook.skies.length, outlook.waitingForSky, outlook.light], `after ${deployed}`).toEqual([clockMs, skies, false, 'day']);
    }
  });
});
