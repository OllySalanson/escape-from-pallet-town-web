import { describe, expect, it } from 'vitest';
import { FINE_SCALE, fineFigure, type FigurePixels } from './fineFigure';

const INKS: Readonly<Record<string, readonly number[]>> = { k: [16, 8, 16], r: [200, 40, 40], w: [240, 240, 240] };

function figure(rows: readonly string[]): FigurePixels {
  const data = new Uint8ClampedArray(rows.length * rows[0].length * 4);
  rows.forEach((row, y) => [...row].forEach((ink, x) => INKS[ink] && data.set([...INKS[ink], 255], (y * row.length + x) * 4)));
  return { width: rows[0].length, height: rows.length, data };
}

const at = ({ width, data }: FigurePixels, x: number, y: number): readonly number[] => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];

const BALL = ['.kkk.', 'krrrk', 'krrrk', 'krrrk', '.kkk.'];

describe('a small figure drawn for being seen near', () => {
  it('is three times the size, with nothing in it half there', () => {
    const fine = fineFigure(figure(BALL));

    expect([fine.width, fine.height]).toEqual([5 * FINE_SCALE, 5 * FINE_SCALE]);
    expect(new Set(fine.data.filter((_, index) => index % 4 === 3))).toEqual(new Set([0, 255]));
  });

  it('takes its outline down from three pixels to one', () => {
    const fine = fineFigure(figure(BALL));
    const middle = 7;
    const outline = [0, 1, 2].filter((x) => at(fine, x, middle)[3] === 255);

    expect(outline).toEqual([2]);
    expect(at(fine, 2, middle)).toEqual([...INKS.k, 255]);
    expect(at(fine, 7, middle)).toEqual([...INKS.r, 255]);
  });

  it('leaves an eye two pixels tall as it was', () => {
    const fine = fineFigure(figure(['wwwww', 'wwkww', 'wwkww', 'wwwww']));

    for (let y = 3; y < 9; y += 1) {
      for (let x = 6; x < 9; x += 1) {
        expect(at(fine, x, y)).toEqual([...INKS.k, 255]);
      }
    }
  });
});
