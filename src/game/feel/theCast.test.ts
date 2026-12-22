import { describe, expect, it } from 'vitest';
import type { Direction } from '../movement/gridMovement';
import { castDurationMs } from '../world/fishing';
import { BANK_PX, castOut, comesIn, COMES_IN_MS, FARTHEST, floatAt, keptIn, landsAt, leapAt, LEAPS_AFTER_MS, LEAPS_EVERY_MS, LEAP_MS, LETS_GO_MS, lineAt, onTheHook, OPEN_WATER_PX, rodAt } from './theCast';

const FACINGS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const OPEN = { up: OPEN_WATER_PX, down: OPEN_WATER_PX, left: OPEN_WATER_PX, right: OPEN_WATER_PX };
const SHORTEST = castDurationMs({ dots: 4, bites: true });
const steps = (until: number): readonly number[] => Array.from({ length: Math.ceil(until / 15) }, (_step, index) => index * 15);

describe('the cast', () => {
  it('goes back over the shoulder, and lets the float go as it comes forward', () => {
    expect(castOut(0, 2, SHORTEST, true)).toMatchObject({ float: null, rings: [], drops: [] });
    expect(castOut(LETS_GO_MS - 95, 2, SHORTEST, true).lean).toBeLessThan(-0.9);
    expect(castOut(LETS_GO_MS, 2, SHORTEST, true)).toMatchObject({ lean: 0, float: { out: 0 } });
    expect(castOut(landsAt(2), 2, SHORTEST, true)).toMatchObject({ float: { out: 1, isUnder: false } });
    expect(castOut(landsAt(2) + 30, 2, SHORTEST, true).drops.length).toBeGreaterThan(0);
  });

  it('is on the water before the first dot, however far out it goes', () => {
    expect(landsAt(FARTHEST)).toBeLessThan(1000);
  });

  it('is only nosed at when it is going to be taken', () => {
    const dips = (bites: boolean): boolean => steps(SHORTEST).some((ms) => castOut(ms, 2, SHORTEST, bites).bend > 0 && ms > landsAt(2));
    expect(dips(true)).toBe(true);
    expect(dips(false)).toBe(false);
  });

  it('bends the rod right over on a bite, and what took it leaps clear of the water and goes back in', () => {
    expect(onTheHook(200).bend).toBeGreaterThan(0.8);
    expect(onTheHook(LEAPS_AFTER_MS - 15).leap).toBeNull();
    for (const facing of FACINGS) {
      const at = (through: number) => leapAt(facing, { x: 0, y: 0 }, { way: 'left', through, aside: 0 }, OPEN);
      expect(at(0.5).y, facing).toBeLessThan(at(0).y - 12);
      expect(at(1).y, facing).toBe(at(0).y);
      // Nose up coming out, and nose down going in.
      expect(at(0).angle).toBe(-at(1).angle);
    }
    expect(onTheHook(LEAPS_AFTER_MS + LEAP_MS).leap).toBeNull();
    expect(onTheHook(LEAPS_AFTER_MS).leap?.way).not.toBe(onTheHook(LEAPS_AFTER_MS + LEAPS_EVERY_MS).leap?.way);
  });

  it('is never dragged up on a bank, or leaps over one', () => {
    const stream = { ...OPEN, left: BANK_PX, right: BANK_PX };
    for (const ms of steps(6_000)) {
      const now = keptIn(onTheHook(ms), 'up', stream);
      expect(Math.abs(now.float!.aside)).toBeLessThanOrEqual(BANK_PX);
      expect(now.rings.every(({ aside }) => Math.abs(aside) <= BANK_PX)).toBe(true);
      if (now.leap) {
        expect(Math.abs(leapAt('up', { x: 0, y: 0 }, now.leap, stream).x)).toBeLessThanOrEqual(BANK_PX);
      }
      expect(keptIn(onTheHook(ms), 'up', OPEN)).toEqual(onTheHook(ms));
    }
  });

  it('is wound in and put away when nothing takes it', () => {
    expect(comesIn(0)).toMatchObject({ float: { out: 1 } });
    expect(comesIn(COMES_IN_MS)).toBeNull();
  });

  it('holds still for anybody who asked for less motion: the rod, the line and the float, and bent and under on a bite', () => {
    expect(castOut(0, 3, SHORTEST, true, true)).toEqual(castOut(2_000, 3, SHORTEST, true, true));
    expect(castOut(0, 3, SHORTEST, true, true)).toMatchObject({ bend: 0, float: { out: 1, isUnder: false }, rings: [], drops: [], leap: null });
    expect(onTheHook(0, true)).toEqual(onTheHook(2_000, true));
    expect(onTheHook(0, true)).toMatchObject({ bend: 1, float: { isUnder: true }, leap: null });
  });

  it('is drawn in whole pixels, with no gap in the rod or the line', () => {
    for (const facing of FACINGS) {
      for (const [lean, bend] of [[-1, 0], [-0.4, 0.2], [0, 0], [0, 1]] as const) {
        const rod = rodAt(facing, lean, bend);
        const tip = rod.at(-1)!;
        const float = floatAt(facing, tip, { x: 40, y: 8 }, { out: 0.6, up: -9, aside: 5, isUnder: false });
        for (const pixels of [rod, lineAt(tip, float, 3)]) {
          pixels.forEach((pixel, index) => {
            expect(Number.isInteger(pixel.x) && Number.isInteger(pixel.y)).toBe(true);
            const last = pixels[index - 1] ?? pixel;
            expect(Math.max(Math.abs(pixel.x - last.x), Math.abs(pixel.y - last.y))).toBeLessThanOrEqual(1);
          });
        }
      }
    }
  });
});
