import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { WAVE_SHOWN_MS } from '../harbour/harbourLink';
import { FriendLandings, isSeat, justLandedAt, seatAmongFriends, type Landing } from './friendLanding';

const AT: GridPosition = { x: 20, y: 20 };
const everywhere = (): boolean => true;

const seat = (over: Partial<Landing>): GridPosition =>
  seatAmongFriends({ at: AT, me: 'jo', others: ['sam'], standing: [], open: everywhere, clear: everywhere, ...over });

const apart = (a: GridPosition, b: GridPosition): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

describe('friends who jump together come down side by side (two friends on their first night, 23 Dec 2026)', () => {
  it('leaves a player alone in their room on the landing itself', () => {
    expect(seat({ others: [] })).toEqual(AT);
  });

  it('puts two who jump in the same moment beside each other, whichever browser is asked', () => {
    const jo = seat({ me: 'jo', others: ['sam'] });
    const sam = seat({ me: 'sam', others: ['jo'] });
    expect(apart(jo, sam)).toBe(1);
    expect(jo.y).toBe(sam.y);
  });

  it('never puts one down where another already stands', () => {
    // SAM jumped first and alone on the map: on the landing, or on the seat beside it.
    for (const sam of [AT, { x: AT.x - 1, y: AT.y }]) {
      const jo = seat({ standing: [sam] });
      expect(apart(jo, sam)).toBe(1);
    }
  });

  it('has a partner wait on no square a friend may come down on: JO landed on SAM\'s CHARMANDER', () => {
    for (const standing of [[], [AT], [{ x: AT.x - 1, y: AT.y }]]) {
      for (const me of ['jo', 'zed']) {
        expect(isSeat(seat({ me, standing }), [AT])).toBe(true);
      }
    }
    // And there is room for one at the side of either of two in a row.
    expect(isSeat({ x: AT.x + 1, y: AT.y }, [AT])).toBe(false);
    expect(isSeat({ x: AT.x - 2, y: AT.y }, [AT])).toBe(false);
  });

  it('gives a full room four tiles of its own, all near', () => {
    const ids = ['ann', 'bea', 'jo', 'sam'];
    const seats = ids.map((me) => seat({ me, others: ids.filter((id) => id !== me) }));
    expect(new Set(seats.map(({ x, y }) => `${x},${y}`)).size).toBe(4);
    for (const each of seats) {
      expect(apart(each, AT)).toBeLessThanOrEqual(4);
    }
  });

  it('goes round what is in the way, and never over a wall', () => {
    // A wall down the left of the landing: the seat past it is not beside anybody.
    const open = ({ x }: GridPosition): boolean => x !== AT.x - 1;
    const beside = seat({ me: 'sam', others: ['jo'], open, clear: open });
    expect(beside).not.toEqual(AT);
    expect(beside.x).toBeGreaterThanOrEqual(AT.x);
  });

  it('comes down on nothing a raid is for, though it may walk over it', () => {
    const clear = ({ x, y }: GridPosition): boolean => !(x === AT.x - 1 && y === AT.y);
    expect(seat({ me: 'sam', others: ['jo'], clear })).toEqual({ x: AT.x + 2, y: AT.y });
  });

  it('is the landing itself with nowhere to stand beside it', () => {
    expect(seat({ me: 'sam', others: ['jo'], open: () => false, clear: () => false })).toEqual(AT);
  });
});

describe('a friend is the first thing noticed', () => {
  const falls = (): boolean => true;

  it('stands there with a hand up, turned to this player, when they were there first', () => {
    const landings = new FriendLandings();
    expect(landings.see(['sam'], 1000, falls)).toEqual([]);
    expect(landings.poseOf('sam', AT, { x: AT.x - 1, y: AT.y }, 1000)).toMatchObject({ lift: 0, heelLift: 0, facing: 'left', waving: true });
  });

  it('comes down out of the sky when they come after, and says so once as they land', () => {
    const landings = new FriendLandings();
    landings.see([], 1000, falls);
    landings.see(['jo'], 2000, falls);
    const player = { x: AT.x + 1, y: AT.y };
    const heights = [2000, 2100, 2200, 2300].map((now) => landings.poseOf('jo', AT, player, now)!.lift);
    expect(heights[0]).toBeGreaterThan(100);
    expect([...heights].sort((a, b) => b - a)).toEqual(heights);
    const landed = [2100, 2200, 2300, 2340, 2400, 2500].flatMap((now) => landings.see(['jo'], now, falls));
    expect(landed).toEqual(['jo']);
    expect(landings.poseOf('jo', AT, player, 2400)).toMatchObject({ lift: 0, facing: 'right', waving: true });
  });

  it('puts the hand down again, and nobody comes down twice in one raid', () => {
    const landings = new FriendLandings();
    landings.see(['sam'], 1000, falls);
    expect(landings.poseOf('sam', AT, AT, 1000 + WAVE_SHOWN_MS)).toBeNull();
    // A fight later, the world is built again and SAM is still there.
    landings.see(['sam'], 90_000, falls);
    expect(landings.poseOf('sam', AT, AT, 90_000)).toBeNull();
  });

  it('greets a friend again who went home and came back', () => {
    const landings = new FriendLandings();
    landings.see(['sam'], 1000, falls);
    landings.see([], 60_000, falls);
    landings.see(['sam'], 90_000, falls);
    expect(landings.poseOf('sam', AT, AT, 90_000)!.lift).toBeGreaterThan(100);
  });

  it('drops nobody out of the sky in the middle of the map', () => {
    expect(justLandedAt({ x: AT.x - 1, y: AT.y }, [AT])).toBe(true);
    expect(justLandedAt({ x: AT.x + 9, y: AT.y }, [AT])).toBe(false);
  });
});
