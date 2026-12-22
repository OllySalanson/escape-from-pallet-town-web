import { describe, expect, it } from 'vitest';
import { ACROSS_MS, NEXT_ONE_MS, PUT_AWAY_MS, handedAt, type Handing } from './handedOver';

const GIVEN: Handing = { from: { x: 100, y: 40 }, to: { x: 100, y: 80 }, held: { x: 100, y: 62 }, count: 1 };

describe('a thing handed over', () => {
  it('leaves one pair of hands, goes up over the way between, and is held up over the other', () => {
    expect(handedAt(GIVEN, 0, null)!.things[0]).toMatchObject({ x: 100, y: 40 });
    const half = handedAt(GIVEN, ACROSS_MS / 2, null)!.things[0]!;
    expect(half.y).toBeLessThan((40 + 62) / 2 - 8);
    for (const ms of [ACROSS_MS + 200, 5000, 60000]) {
      expect(handedAt(GIVEN, ms, null)!.things[0]).toEqual({ x: 100, y: 62, size: 1 });
    }
  });

  it('shines as it is caught and now and then after, and not before', () => {
    expect(handedAt(GIVEN, ACROSS_MS - 15, null)!.glints).toEqual([]);
    expect(handedAt(GIVEN, ACROSS_MS + 15, null)!.glints).toHaveLength(8);
    const later = Array.from({ length: 300 }, (_each, step) => handedAt(GIVEN, 1000 + step * 15, null)!.glints.length);
    expect(new Set(later)).toEqual(new Set([0, 1]));
  });

  it('is put away the moment its line is read, wherever it had got to', () => {
    for (const readAt of [90, 2000]) {
      const last = handedAt(GIVEN, readAt + PUT_AWAY_MS - 1, readAt)!;
      expect(last.things[0]!.size).toBeLessThan(0.3);
      expect(Math.abs(last.things[0]!.y - GIVEN.to.y)).toBeLessThan(2);
      expect(last.glints).toEqual([]);
      expect(handedAt(GIVEN, readAt + PUT_AWAY_MS, readAt)).toBeNull();
    }
  });

  it('comes a few at a time, and they are held side by side', () => {
    const five = { ...GIVEN, count: 5 };
    expect(handedAt(five, NEXT_ONE_MS * 2, null)!.things.filter(Boolean)).toHaveLength(3);
    const held = handedAt(five, 2000, null)!.things.map((thing) => thing!.x);
    expect(held).toEqual([78, 89, 100, 111, 122]);
  });

  it('given away, goes into their hands and is theirs', () => {
    const away = { ...GIVEN, held: null };
    expect(handedAt(away, ACROSS_MS, null)!.things[0]).toMatchObject({ x: 100, y: 80 });
    expect(handedAt(away, ACROSS_MS + PUT_AWAY_MS, null)).toBeNull();
  });

  it('with less motion asked for is simply over whoever was given it, until it is read', () => {
    expect(handedAt(GIVEN, 0, null, true)).toEqual({ things: [{ x: 100, y: 62, size: 1 }], glints: [] });
    expect(handedAt(GIVEN, 10, 10, true)).toBeNull();
    expect(handedAt({ ...GIVEN, held: null }, 0, null, true)).toBeNull();
  });
});
