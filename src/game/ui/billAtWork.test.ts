import { describe, expect, it } from 'vitest';
import { HIDDEN_FROM } from '../base/billCounterArt';
import { behindHisCounter, BILL_POSES, BILL_TALL } from './billAtWork';
import type { FigurePixels } from './fineFigure';

const WIDE = 48;
const COAT = [60, 90, 40, 255] as const;
/** Somebody 48 by 96, all one colour. */
const somebody = (): FigurePixels => {
  const figure = { width: WIDE, height: 96, data: new Uint8ClampedArray(WIDE * 96 * 4) };
  for (let y = 20; y < 94; y += 1) {
    for (let x = 6; x < 42; x += 1) {
      figure.data.set(COAT, (y * WIDE + x) * 4);
    }
  }
  return figure;
};
const strip = behindHisCounter(somebody());
const inkAt = (pose: number, x: number, y: number): readonly number[] => [...strip.data.slice((y * strip.width + pose * WIDE + x) * 4, (y * strip.width + pose * WIDE + x) * 4 + 4)];
/** The rows his arms are drawn on, which are in no colour of the one he is drawn from. */
const armRows = (pose: number): readonly number[] =>
  Array.from({ length: BILL_TALL }, (_, y) => y).filter((y) => Array.from({ length: WIDE }, (_, x) => inkAt(pose, x, y)).some((ink) => ink[3] === 255 && ink.join() !== COAT.join()));

describe('BILL behind his counter', () => {
  it('is two of him side by side, with nothing half there, and nothing of him but his arms below its edge', () => {
    expect({ width: strip.width, height: strip.height }).toEqual({ width: WIDE * BILL_POSES, height: BILL_TALL });
    expect(strip.data.every((value, at) => at % 4 !== 3 || value === 0 || value === 255)).toBe(true);
    for (const pose of [0, 1]) {
      expect(inkAt(pose, 24, HIDDEN_FROM)).toEqual([0, 0, 0, 0]);
      expect(inkAt(pose, 24, HIDDEN_FROM - 8)).toEqual([...COAT]);
    }
  });

  it('has both hands up by his head, and then both out over the counter', () => {
    const [up, out] = [0, 1].map(armRows);
    expect(Math.min(...up)).toBeLessThan(26);
    expect(Math.max(...up)).toBeLessThan(HIDDEN_FROM);
    expect(Math.min(...out)).toBeGreaterThan(50);
    expect(Math.max(...out)).toBeGreaterThan(HIDDEN_FROM);
  });

  it('has one arm the other turned over', () => {
    for (const pose of [0, 1]) {
      for (const [x, y] of [[8, 58], [4, 48], [6, 66]]) {
        expect(inkAt(pose, WIDE - 1 - x, y)[3]).toBe(inkAt(pose, x, y)[3]);
      }
    }
  });
});
