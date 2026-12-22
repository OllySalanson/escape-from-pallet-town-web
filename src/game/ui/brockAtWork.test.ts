import { describe, expect, it } from 'vitest';
import { POSE_WIDE, POSES, REACH, withHisHammer } from './brockAtWork';
import type { FigurePixels } from './fineFigure';

/** Somebody 48 by 96, all one colour, with a hand in front of them. */
const somebody = (): FigurePixels => {
  const figure = { width: 48, height: 96, data: new Uint8ClampedArray(48 * 96 * 4) };
  for (let y = 20; y < 94; y += 1) {
    for (let x = 14; x < 34; x += 1) {
      figure.data.set(y >= 65 && y < 74 && x >= 20 && x < 28 ? [240, 184, 144, 255] : [60, 90, 40, 255], (y * 48 + x) * 4);
    }
  }
  return figure;
};
const strip = withHisHammer(somebody());
const inkAt = (pose: number, x: number, y: number): readonly number[] => [...strip.data.slice((y * strip.width + pose * POSE_WIDE + x) * 4, (y * strip.width + pose * POSE_WIDE + x) * 4 + 4)];
const isSteel = ([r, g, b, a]: readonly number[]): boolean => a === 255 && b > r && b > g && b > 130;
const steelIn = (pose: number): readonly (readonly [number, number])[] =>
  Array.from({ length: strip.height * POSE_WIDE }, (_, at) => [at % POSE_WIDE, Math.floor(at / POSE_WIDE)] as const).filter(([x, y]) => isSteel(inkAt(pose, x, y)));

describe('BROCK with his hammer', () => {
  it('is three of him side by side, as tall as he was, with nothing half there', () => {
    expect({ width: strip.width, height: strip.height }).toEqual({ width: POSE_WIDE * POSES, height: 96 });
    expect(strip.data.every((value, at) => at % 4 !== 3 || value === 0 || value === 255)).toBe(true);
  });

  it('has it over his shoulder, then up, then down to his left where the machine is', () => {
    const middle = POSE_WIDE / 2;
    const [rest, up, down] = [0, 1, 2].map(steelIn);
    expect(rest.length).toBeGreaterThan(10);
    expect(rest.every(([x]) => x > middle)).toBe(true);
    const row = (points: readonly (readonly [number, number])[]): number => points.reduce((sum, [, y]) => sum + y, 0) / points.length;
    expect(row(up)).toBeLessThan(row(down) - 10);
    // It lands on the machine, which is `REACH` from the middle of him: a pixel or three into it, and no short of it.
    const lands = middle - Math.min(...down.map(([x]) => x));
    expect(lands).toBeGreaterThanOrEqual(REACH);
    expect(lands).toBeLessThanOrEqual(REACH + 4);
  });

  it('keeps his fingers over the handle, and all of him where he stood', () => {
    expect(inkAt(2, 24 + 23, 69)).toEqual([240, 184, 144, 255]);
    for (const pose of [0, 1]) {
      expect(inkAt(pose, 24 + 20, 90)).toEqual([60, 90, 40, 255]);
    }
  });
});
