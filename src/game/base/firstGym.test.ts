import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { availableInsertionIds, runInsertion } from '../run/runGeneration';
import { DEFAULT_RAID_PROGRESS, type RaidProgress } from '../save/SaveManager';
import { retireMapsForTests, RETIRED_MAPS } from '../world/mapRoster';
import { KOGA_BOSS_ID, MISTY_BOSS_ID } from '../world/valeQuarters';
import { getWorldMap } from '../worldMap';
import { arenaTelescopeAt } from './arenaHall';
import { BANK_MISSIONS } from './bankMissions';
import { firstGymDue, GYM_TELESCOPE, gymCard, gymLeads, gymOnTheGlass, ladderDone } from './firstGym';
import { harbourAwakeDue } from './harbourAwake';
import { CLOUD_BANK_COUNT } from './harbourCloud';
import { OAK_AT_THE_RAIL } from './starterTable';
import { mapPointOfTile, wayInNearest } from './valeOverview';

const vale = getWorldMap('greystone-vale');
const handed = (count: number, last: 'completed' | 'started' = 'completed'): RaidProgress['errands'] =>
  BANK_MISSIONS.slice(0, count).map(({ errand }, index) => ({ id: errand.id, status: index === count - 1 ? last : 'completed', found: 1, lossesHeard: 0 }));
const awake = (more: Partial<RaidProgress> = {}): RaidProgress => ({
  ...DEFAULT_RAID_PROGRESS,
  cloudEarned: CLOUD_BANK_COUNT,
  cloudLifted: CLOUD_BANK_COUNT,
  errands: handed(BANK_MISSIONS.length),
  firstWordsHeard: ['harbourAwake'],
  ...more,
});

describe('the first gym, once the missions are done', () => {
  // What a player is offered: the vale alone (`world/mapRoster.ts`).
  beforeAll(() => retireMapsForTests(RETIRED_MAPS));
  afterAll(() => retireMapsForTests([]));

  it('is shown after the harbour’s ending, once, and to nobody who has beaten a gym', () => {
    expect(firstGymDue(awake())).toBe(true);
    // The ending comes first: the last thing handed over, and the harbour awake.
    expect(harbourAwakeDue(awake({ firstWordsHeard: [] }))).toBe(true);
    expect(firstGymDue(awake({ firstWordsHeard: [] }))).toBe(false);
    expect(firstGymDue(awake({ firstWordsHeard: ['harbourAwake', 'firstGym'] }))).toBe(false);
    expect(firstGymDue(awake({ defeatedBosses: [MISTY_BOSS_ID] }))).toBe(false);
    expect(firstGymDue(DEFAULT_RAID_PROGRESS)).toBe(false);
    // Another boss is not a gym.
    expect(firstGymDue(awake({ defeatedBosses: ['somebody-else'] }))).toBe(true);
  });

  it('stands on the glass from the ladder’s end, over the next gym to beat, and not a mission before', () => {
    expect(ladderDone(awake())).toBe(true);
    expect(gymOnTheGlass(awake({ errands: handed(BANK_MISSIONS.length, 'started') }), vale)).toBeUndefined();
    expect(gymOnTheGlass(awake({ cloudEarned: CLOUD_BANK_COUNT - 1, errands: handed(BANK_MISSIONS.length - 1) }), vale)).toBeUndefined();
    expect(gymOnTheGlass(awake(), vale)?.gym.leader).toBe('Misty');
    expect(gymOnTheGlass(awake(), vale)?.badge.name).toBe('CASCADE BADGE');
    expect(gymOnTheGlass(awake({ defeatedBosses: [MISTY_BOSS_ID] }), vale)?.gym.leader).toBe('Koga');
    expect(gymOnTheGlass(awake({ defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] }), vale)).toBeUndefined();
  });

  it('is what a raid is for from Oak’s showing it until one is beaten', () => {
    expect(gymLeads(awake())).toBe(false);
    expect(gymLeads(awake({ firstWordsHeard: ['harbourAwake', 'firstGym'] }))).toBe(true);
    expect(gymLeads(awake({ firstWordsHeard: ['harbourAwake', 'firstGym'], defeatedBosses: [MISTY_BOSS_ID] }))).toBe(false);
  });

  it('stands on the gym’s own door, out of doors, where a player walks in', () => {
    const outdoors = vale.areas!.find((area) => area.kind === 'outdoors')!.rect;
    for (const defeatedBosses of [[], [MISTY_BOSS_ID]]) {
      const { gym, door } = gymOnTheGlass(awake({ defeatedBosses }), vale)!;
      expect(door.x < outdoors.width && door.y < outdoors.height, gym.building).toBe(true);
      const warp = vale.warps.find((each) => Math.abs(each.source.x - door.x) + Math.abs(each.source.y - door.y) <= 1)!;
      const room = vale.areas!.find((area) => area.name === gym.building)!.rect;
      expect(warp.destination.x >= room.x && warp.destination.x < room.x + room.width, gym.building).toBe(true);
    }
  });

  it('says whose gym it is and what is won there, in one line', () => {
    expect(gymCard(gymOnTheGlass(awake(), vale)!)).toEqual({ title: 'CERULEAN GYM', lines: ['Beat MISTY for the CASCADE BADGE!'] });
  });

  it('has a way in near it that this save can land on', () => {
    const offered = availableInsertionIds(awake()).map((id) => runInsertion(id)!).filter((landing) => landing.mapId === 'greystone-vale');
    const { door } = gymOnTheGlass(awake(), vale)!;
    const nearest = wayInNearest(offered.map((landing) => ({ id: landing.id, tile: landing.position })), door)!;
    expect(offered.map(({ id }) => id)).toContain(nearest.id);
    expect(wayInNearest([], door)).toBeNull();
    // The badge and the light of a way in never stand on each other, or OK on the one would be OK on the other.
    const [badge, light] = [mapPointOfTile(door, 1), mapPointOfTile(nearest.tile, 1)];
    expect(Math.max(Math.abs(badge.x - light.x), Math.abs(badge.y - light.y))).toBeGreaterThan(12);
  });

  it('is looked at through the telescope beside Oak’s place at the rail', () => {
    expect(arenaTelescopeAt(GYM_TELESCOPE.tile)).toBeDefined();
    expect(Math.abs(GYM_TELESCOPE.stance.x - OAK_AT_THE_RAIL.x)).toBeLessThanOrEqual(3);
  });
});
