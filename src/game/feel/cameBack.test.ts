import { describe, expect, it } from 'vitest';
import { cameBackAt, GONE_MS, headGoes, LANDS_MS, LEAPS_MS, leapsFrom, type CameBackSeat } from './cameBack';

/** From the middle of the pen to somebody standing left of the man at its fence, three tiles away. */
const seat: CameBackSeat = { from: { x: 808, y: 544 }, you: { x: 712, y: 576 }, fenceX: 776, head: -1 };
const upTo = (ms: number): readonly number[] => Array.from({ length: ms }, (_each, index) => index);

describe('one coming back from THE DAY-CARE', () => {
  it('comes nearer the whole way, over the ground to the fence and through the air from there', () => {
    const way = upTo(LANDS_MS).map((ms) => cameBackAt(ms, seat).it!);
    way.slice(1).forEach((now, ms) => expect(now.x).toBeLessThanOrEqual(way[ms].x));
    const fence = leapsFrom(seat);
    expect(way.slice(600, LEAPS_MS).every(({ x, up }) => up === 0 && x >= fence.x)).toBe(true);
    expect(way.slice(LEAPS_MS).every(({ isOver }) => isOver)).toBe(true);
    // Clear of a fence, and of a man's hat, over the middle of it.
    expect(Math.max(...way.map(({ up }) => up))).toBeGreaterThan(32);
    expect(way.at(-1)!.x - seat.you.x).toBeLessThan(3);
  });

  it('leaves you standing until it lands, and flat on your back from then', () => {
    expect(upTo(LANDS_MS).every((ms) => cameBackAt(ms, seat).you.is === 'up')).toBe(true);
    expect(cameBackAt(LANDS_MS, seat).you.is).toBe('on your heels');
    expect([100, 900, 60_000].map((on) => cameBackAt(LANDS_MS + on, seat).you.is)).toEqual(['flat', 'flat', 'flat']);
    // Off the ground for as long as it is stood on somebody.
    expect(cameBackAt(LANDS_MS + 60_000, seat).it!.up).toBeGreaterThan(0);
  });

  it('has you up at once when it has been read, and is in its ball', () => {
    for (const ms of [0, LEAPS_MS, LANDS_MS + 500]) {
      expect(cameBackAt(ms, seat, 0).you).toEqual({ is: 'up', x: 0 });
      expect(cameBackAt(ms, seat, GONE_MS).it).toBeNull();
    }
  });

  it('is always on whole pixels', () => {
    for (const ms of upTo(LANDS_MS + 2_000)) {
      const { it: one, you, hearts, dust } = cameBackAt(ms, seat);
      const all = [one!.x, one!.y, one!.up, you.x, ...[...hearts, ...dust].flatMap(({ x, y }) => [x, y])];
      expect(all.every((each) => Number.isInteger(each))).toBe(true);
    }
  });

  it('knocks you away from the pen, or the other way where somebody is standing there', () => {
    expect(headGoes({ x: 44, y: 35 }, 50, () => true)).toBe(-1);
    expect(headGoes({ x: 46, y: 35 }, 50, ({ x }) => x !== 45)).toBe(1);
    expect(headGoes({ x: 46, y: 35 }, 50, () => false)).toBe(-1);
  });
});
