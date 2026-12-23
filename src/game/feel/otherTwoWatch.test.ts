import { describe, expect, it } from 'vitest';
import { GOES_MS, WATCH_MS, otherAt } from './otherTwoWatch';

describe('one of the two that were not chosen', () => {
  it('is out on the sill from YES, white for a moment, and stays there', () => {
    expect(otherAt(0, null, null)).toMatchObject({ along: 0, lift: 0, lit: true });
    for (const ms of [400, 3000, 60000]) {
      expect(otherAt(ms, null, null)).toMatchObject({ along: 0, lift: 0, lit: false });
    }
  });

  it('hops once as the partner lands, and looks on', () => {
    const lifts = Array.from({ length: 100 }, (_each, step) => otherAt(2000 + step * 20, 2000, null)!.lift);
    expect(Math.max(...lifts)).toBeGreaterThan(3);
    expect(lifts.findLastIndex((lift) => lift > 0) * 20).toBeLessThan(300);
    // A second, and not a scene.
    expect(WATCH_MS).toBeLessThanOrEqual(1000);
  });

  it('goes over to whoever is taking it, white as it gets there, and is gone', () => {
    const going = Array.from({ length: GOES_MS / 10 }, (_each, step) => otherAt(5000 + step * 10, 4000, 5000)!);
    going.slice(1).forEach(({ along }, index) => expect(along).toBeGreaterThan(going[index].along));
    expect(going[0].lit).toBe(false);
    expect(going.at(-1)).toMatchObject({ lit: true });
    expect(otherAt(5000 + GOES_MS, 4000, 5000)).toBeNull();
  });

  it('stands there and looks on for somebody who has asked for less motion, and is gone at once', () => {
    for (const ms of [0, 400, 2100, 60000]) {
      expect(otherAt(ms, 2000, null, true)).toEqual({ along: 0, lift: 0, lit: false, pose: 0 });
    }
    expect(otherAt(5000, 4000, 5000, true)).toBeNull();
  });
});
