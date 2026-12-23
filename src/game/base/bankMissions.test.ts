import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { ERRANDS, errandDistrict, harbourGiver, withErrandCompleted } from '../hub/errands';
import { frontDoorFor, requireInsertion } from '../run/runGeneration';
import { districtsForMap } from '../world/districts';
import { cloudOver, cloudOverLanding } from '../world/valeCloud';
import { isLandingOpen } from '../world/valeQuarters';
import { BASE_SPAWN, getBaseMap, getBaseMapWithEveryPlace } from './baseMap';
import { BANK_MISSIONS, beforeTheKeeper, keeperAtTheShore, keeperHasAWord, missionAskedFor, missionToFollow, missionWantedBy, missionsDue, withJoysMission, withMissionPiecesEarned, withMissionsGiven } from './bankMissions';
import { BASE_DOORS } from './doors';
import { CLOUD_BANK_COUNT, CLOUD_BANKS, cloudBankIndexAt, isUnderCloud } from './harbourCloud';
import { DAY_CARE_KEEPER } from './dayCarePen';
import { HARBOUR_PEOPLE } from './harbourLife';

const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const ahead = (tile: GridPosition, facing: string): GridPosition =>
  ({ up: { x: tile.x, y: tile.y - 1 }, down: { x: tile.x, y: tile.y + 1 }, left: { x: tile.x - 1, y: tile.y }, right: { x: tile.x + 1, y: tile.y } })[facing]!;

/** Where somebody who asks for a mission lives: a keeper behind their door, or out about the harbour. */
function homeOf(giver: string): GridPosition | undefined {
  if (giver === harbourGiver(DAY_CARE_KEEPER.id)) {
    return DAY_CARE_KEEPER.position;
  }
  if (giver.startsWith('harbour:')) {
    return HARBOUR_PEOPLE.find((person) => harbourGiver(person.id) === giver)?.position;
  }
  return BASE_DOORS.find((door) => door.screen === giver)?.tiles[0];
}

describe('the harbour’s missions', () => {
  it('want one thing for each bank of the cloud, asked for by somebody who lives in it', () => {
    expect(BANK_MISSIONS.map((mission) => mission.bank)).toEqual(CLOUD_BANKS.map((bank) => bank.id));
    expect(ERRANDS.filter((errand) => errand.mission !== undefined)).toHaveLength(CLOUD_BANK_COUNT);
    BANK_MISSIONS.forEach((mission, index) => {
      const home = homeOf(mission.errand.giver);
      expect(home, mission.errand.id).toBeDefined();
      expect(cloudBankIndexAt(home!), mission.errand.id).toBe(index);
    });
  });

  it('start with Joy’s, whose thing lies where a new save’s first raid lands', () => {
    const first = BANK_MISSIONS[0].errand;
    const door = frontDoorFor(first.mapId)!;
    const landing = districtsForMap(first.mapId).find((district) =>
      district.areas.some((area) => door.position.x >= area.x && door.position.x < area.x + area.width && door.position.y >= area.y && door.position.y < area.y + area.height),
    );
    expect(first.giver).toBe('stash');
    expect(errandDistrict(first)?.id).toBe(landing?.id);
  });

  it.each(BANK_MISSIONS.map((mission, index) => [mission.bank, mission, index] as const))(
    'wait for %s at a shore that is open ground looking over its cloud, in nobody’s way',
    (_bank, mission, index) => {
      for (const map of [getBaseMap(), getBaseMapWithEveryPlace()]) {
        const { shore, facing } = mission;
        expect(map.collision[shore.y][shore.x], `${mission.bank} shore is solid`).toBe(false);
        expect(isUnderCloud(shore, index), `${mission.bank} shore is under cloud`).toBe(false);
        expect(cloudBankIndexAt(ahead(shore, facing)), `${mission.bank} keeper looks elsewhere`).toBe(index);
        // With the keeper standing there, every door that is open is still walked to.
        const key = (x: number, y: number): string => `${x},${y}`;
        const open = (x: number, y: number): boolean =>
          x >= 0 && y >= 0 && y < map.height && x < map.width && !map.collision[y][x] && !isUnderCloud({ x, y }, index) && !(x === shore.x && y === shore.y);
        const seen = new Set([key(BASE_SPAWN.x, BASE_SPAWN.y)]);
        const queue: [number, number][] = [[BASE_SPAWN.x, BASE_SPAWN.y]];
        for (let at = 0; at < queue.length; at += 1) {
          const [x, y] = queue[at];
          for (const [dx, dy] of STEPS) {
            if (open(x + dx, y + dy) && !seen.has(key(x + dx, y + dy))) {
              seen.add(key(x + dx, y + dy));
              queue.push([x + dx, y + dy]);
            }
          }
        }
        for (const door of BASE_DOORS) {
          if (!isUnderCloud(door.returnTo, index)) expect(seen.has(key(door.returnTo.x, door.returnTo.y)), `${mission.bank}: ${door.id}`).toBe(true);
        }
      }
    },
  );

  // Forty-eight jumps came down on two squares out of the six (23 Dec 2026).
  it('each come down somewhere the one before did not, on every landing a save with no gym beaten has', () => {
    const [bag, ...rest] = BANK_MISSIONS.map(({ errand }) => errand);
    const landings = [bag.landsAt ?? frontDoorFor(bag.mapId)!.id, ...rest.map((errand) => errand.landsAt)];
    landings.forEach((id, index) => {
      const { errand } = BANK_MISSIONS[index];
      expect(id, errand.id).toBeDefined();
      expect(id, errand.id).not.toBe(landings[index - 1]);
      expect(requireInsertion(id!).mapId, errand.id).toBe(errand.mapId);
      expect(isLandingOpen(id!, []), errand.id).toBe(true);
      expect(cloudOver(index), errand.id).not.toContain(cloudOverLanding(id!));
    });
    expect(new Set(landings).size).toBe(6);
  });

  it('are given one at a time as each piece comes next, and none once the cloud is gone', () => {
    expect(missionsDue({}).map((mission) => mission.bank)).toEqual(['center']);
    expect(missionsDue({ cloudEarned: 4, cloudLifted: 3 }).map((mission) => mission.bank)).toEqual(['center', 'bolthole', 'lab', 'workshop']);
    expect(missionsDue({ cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT })).toEqual([]);
  });

  // Olly, 22 Dec 2026: "at the beginning when you start, you know nothing about Joy or a medicine bag".
  it('gives JOY’s bag to nobody she has not asked, and to her own asking alone', () => {
    const started = { id: 'medicine-bag', status: 'started' as const, found: 0, lossesHeard: 0 };
    // A new game, and a new game home without a PIDGEY.
    expect(withMissionsGiven({})).toBeUndefined();
    expect(withMissionsGiven({ raidRecord: { 'greystone-vale': { deployed: 1 } } })).toBeUndefined();
    // Home with one: JOY has still to run in.
    expect(withMissionsGiven({ raidRecord: { 'greystone-vale': { deployed: 1 } }, pokedexOwned: [4, 16] })).toBeUndefined();
    // A game begun when the bag was MISSION 1, and never jumped: it is out for the PIDGEY now.
    expect(withMissionsGiven({ errands: [started] })).toEqual([]);
    // One that has jumped for it keeps it.
    expect(withMissionsGiven({ raidRecord: { 'greystone-vale': { deployed: 2 } }, errands: [started] })).toEqual([started]);
    expect(withJoysMission(undefined)).toEqual([{ ...started, told: true }]);
  });

  it('are written down as given without touching a favour already done', () => {
    const done = withErrandCompleted([{ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0 }], 'medicine-bag');
    const given = withMissionsGiven({ cloudEarned: 2, cloudLifted: 1, errands: done });
    expect(given).toEqual([
      { id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 1 },
      { id: 'bolthole-key', status: 'started', found: 0, lossesHeard: 0 },
    ]);
  });

  it('are thought of by their givers while in hand, and only missions are', () => {
    const given = withMissionsGiven({ cloudEarned: 2, cloudLifted: 2 });
    expect(missionWantedBy('stash', { errands: given })?.id).toBe('medicine-bag');
    expect(missionWantedBy(harbourGiver('harbour-policeman'), { errands: given })?.id).toBe('bolthole-key');
    expect(missionWantedBy(harbourGiver('harbour-policeman'), { errands: withErrandCompleted(given, 'bolthole-key') })).toBeUndefined();
    // The favours that are asked are not missions, however they stand.
    expect(missionWantedBy(harbourGiver('ss-anne-captain'), { errands: [{ id: 'ships-log', status: 'started', found: 1, lossesHeard: 0 }] })).toBeUndefined();
  });

  it('have the next piece’s keeper wait at its shore while their mission is in hand', () => {
    const given = withMissionsGiven({ cloudEarned: 1, cloudLifted: 1 });
    expect(keeperAtTheShore({ cloudEarned: 1, cloudLifted: 1, errands: given })?.bank).toBe('bolthole');
    const handed = withErrandCompleted(given, 'bolthole-key');
    expect(keeperAtTheShore({ cloudEarned: 1, cloudLifted: 1, errands: handed })).toBeNull();
    expect(keeperAtTheShore({ cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT, errands: given })).toBeNull();
  });
});

describe('a piece of the harbour’s cloud is earned only by a mission brought home', () => {
  const none = () => 0;
  it('earns nothing for a raid home empty-handed', () => {
    expect(withMissionPiecesEarned({}, none)).toEqual({});
    expect(withMissionPiecesEarned({ cloudEarned: 3 }, none)).toEqual({ cloudEarned: 3 });
  });

  it('earns the next piece when its thing is at base, and never one out of order', () => {
    expect(withMissionPiecesEarned({}, (id) => (id === 'medicine-bag' ? 1 : 0))).toEqual({ cloudEarned: 1 });
    // The key home before the bag earns nothing: one mission at a time, in order.
    expect(withMissionPiecesEarned({}, (id) => (id === 'bolthole-key' ? 1 : 0))).toEqual({});
  });

  it('earns every piece in a row whose thing is home or handed over', () => {
    const errands = withErrandCompleted([{ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0 }], 'medicine-bag');
    expect(withMissionPiecesEarned<{ cloudEarned?: number; errands?: typeof errands }>({ errands }, (id) => (id === 'bolthole-key' ? 1 : 0)).cloudEarned).toBe(2);
  });
});

describe('the mission a raid can be out for', () => {
  /** Everything given by now, and whoever wants each of them having said so. */
  const given = (cloudEarned: number) => ({
    cloudEarned,
    errands: (withMissionsGiven({ cloudEarned, cloudLifted: cloudEarned, errands: cloudEarned === 0 ? withJoysMission(undefined) : undefined }) ?? []).map((record) => ({ ...record, told: true as const })),
  });
  const laid = (progress: { readonly errands?: readonly { readonly id: string; readonly status: string }[] }) =>
    (progress.errands ?? []).filter((record) => record.status === 'started').map((record) => ({ id: record.id }));

  it('is one of the first two held, its ride waiting for its thing', () => {
    const first = given(0);
    expect(missionToFollow(first, laid(first))).toEqual({ errand: BANK_MISSIONS[0].errand, held: true });
    const second = { ...given(1), errands: withErrandCompleted(given(1).errands, 'medicine-bag') };
    expect(missionToFollow(second, laid(second))).toEqual({ errand: BANK_MISSIONS[1].errand, held: true });
  });

  it('is the held one while it is in hand, ahead of an earlier mission still out there', () => {
    // JOY'S MEDICINE BAG still in hand and laid, with its piece earned: THE BOLTHOLE KEY is the raid's.
    const second = given(1);
    expect(missionToFollow(second, laid(second))).toEqual({ errand: BANK_MISSIONS[1].errand, held: true });
  });

  it('is none whose keeper has still to say what they want', () => {
    const second = { cloudEarned: 1, errands: withErrandCompleted(withMissionsGiven({ cloudEarned: 1, cloudLifted: 1 }), 'medicine-bag') };
    expect(missionToFollow(second, laid(second))?.held).not.toBe(true);
    expect(missionAskedFor(second)).toBeUndefined();
  });

  it('is followed in free play from the third, and never held', () => {
    const third = { cloudEarned: 2, errands: withErrandCompleted(withErrandCompleted(given(2).errands, 'medicine-bag'), 'bolthole-key') };
    expect(missionToFollow(third, laid(third))).toEqual({ errand: BANK_MISSIONS[2].errand, held: false });
  });

  it('is none whose thing this raid does not lay: home already, waiting to be handed over', () => {
    // OAK'S PARCEL home, its piece earned and not yet watched lift: the next mission is not given until it does.
    const errands = withErrandCompleted(withErrandCompleted(withMissionsGiven({ cloudEarned: 3, cloudLifted: 2 }) ?? [], 'medicine-bag'), 'bolthole-key');
    const third = { cloudEarned: 3, errands };
    expect(missionToFollow(third, laid(third).filter((errand) => errand.id !== BANK_MISSIONS[2].errand.id))).toBeUndefined();
    expect(missionToFollow({}, [])).toBeUndefined();
  });
});

describe('the way mark before a keeper at the shore', () => {
  it.each(BANK_MISSIONS.map((mission, index) => [mission.bank, mission, index] as const))(
    'stands for %s on open ground beside them, off their cloud, facing them, and walked to from the spawn',
    (_bank, mission, index) => {
      for (const map of [getBaseMap(), getBaseMapWithEveryPlace()]) {
        const { shore } = mission;
        const doorway = (tile: GridPosition): boolean => BASE_DOORS.some((door) => door.tiles.some((each) => each.x === tile.x && each.y === tile.y));
        const open = (tile: GridPosition): boolean =>
          tile.x >= 0 && tile.y >= 0 && tile.y < map.height && tile.x < map.width && !map.collision[tile.y][tile.x] && !isUnderCloud(tile, index) && !doorway(tile);
        const before = beforeTheKeeper(mission, open);
        expect(before, `${mission.bank}: nowhere to stand`).not.toBeNull();
        expect(open(before!.tile)).toBe(true);
        expect(ahead(before!.tile, before!.face)).toEqual(shore);
        // Reached on foot, round the keeper standing there.
        const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
        const seen = new Set([key(BASE_SPAWN)]);
        const queue: GridPosition[] = [BASE_SPAWN];
        for (let at = 0; at < queue.length; at += 1) {
          for (const [dx, dy] of STEPS) {
            const next = { x: queue[at].x + dx, y: queue[at].y + dy };
            if (open(next) && !(next.x === shore.x && next.y === shore.y) && !seen.has(key(next))) {
              seen.add(key(next));
              queue.push(next);
            }
          }
        }
        expect(seen.has(key(before!.tile)), `${mission.bank}: not walked to`).toBe(true);
      }
    },
  );

  it('prefers their back, away from the cloud they look over, then their sides', () => {
    const mission = { shore: { x: 5, y: 5 }, facing: 'down' as const };
    expect(beforeTheKeeper(mission, () => true)).toEqual({ tile: { x: 5, y: 4 }, face: 'down' });
    expect(beforeTheKeeper(mission, (tile) => tile.y !== 4)).toEqual({ tile: { x: 4, y: 5 }, face: 'right' });
    expect(beforeTheKeeper(mission, (tile) => tile.x === 6)).toEqual({ tile: { x: 6, y: 5 }, face: 'left' });
    expect(beforeTheKeeper(mission, () => false)).toBeNull();
  });

  it('is there while the keeper has a word: a mission not yet told, or its thing home', () => {
    expect(keeperHasAWord(false, false)).toBe(true);
    expect(keeperHasAWord(false, true)).toBe(true);
    expect(keeperHasAWord(true, true)).toBe(true);
    // Told, and the thing still out in the vale: the way on is a raid.
    expect(keeperHasAWord(true, false)).toBe(false);
  });
});
