import { describe, expect, it } from 'vitest';
import type { FigurePixels } from './fineFigure';
import { BAY, bayInChalk, chalked, doubled, halfTheSize, twiceTheSize } from './machinePicture';

const INKS: Readonly<Record<string, readonly number[]>> = { '.': [0, 0, 0, 0], a: [40, 40, 40, 255], b: [200, 60, 40, 255], c: [204, 64, 44, 255], w: [240, 240, 232, 255] };
const drawn = (...rows: readonly string[]): FigurePixels => ({
  width: rows[0].length,
  height: rows.length,
  data: new Uint8ClampedArray(rows.flatMap((row) => [...row].flatMap((key) => INKS[key]))),
});
/** Where there is anything, by row. */
const shape = ({ width, height, data }: FigurePixels): readonly string[] =>
  Array.from({ length: height }, (_, y) => Array.from({ length: width }, (__, x) => (data[(y * width + x) * 4 + 3] > 0 ? '#' : '.')).join(''));

describe('a machine in chalk', () => {
  it('is its outline and the lines inside it, one ink and nothing filled in', () => {
    const chalk = chalked(drawn('wwwwwww', 'wwwwwww', 'wwwawww', 'wwwwwww', 'wwwwwww'));
    expect(shape(chalk)[0]).toBe('#######');
    expect(shape(chalk)[2][3]).toBe('#');
    expect(shape(chalk)[1][1]).toBe('.');
    const inks = new Set(shape(chalk).flatMap((row, y) => [...row].flatMap((dot, x) => (dot === '#' ? [chalk.data.slice((y * 7 + x) * 4, (y * 7 + x) * 4 + 4).join()] : []))));
    expect(inks.size).toBe(1);
  });

  it('never draws a line past the edge of the thing', () => {
    const picture = drawn('.bbb.', 'bbabb', '.bbb.');
    shape(chalked(picture)).forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && expect(shape(picture)[y][x]).toBe('#')));
  });
});

describe('a machine nearer, or further off', () => {
  it('is twice the size, or half, with nothing in between', () => {
    const picture = drawn('.bb.', 'bbbb', 'bbbb', '.bb.');
    expect(twiceTheSize(picture)).toMatchObject({ width: 8, height: 8 });
    expect(shape(doubled(picture))[0]).toBe('..####..');
    expect(halfTheSize(picture)).toMatchObject({ width: 2, height: 2 });
    const alphas = [twiceTheSize(picture), halfTheSize(picture)].flatMap(({ data }) => [...data].filter((_, index) => index % 4 === 3));
    expect(alphas.every((alpha) => alpha === 0 || alpha === 255)).toBe(true);
  });

  it('halves to a colour it already had, never one mixed of two', () => {
    const { data } = halfTheSize(drawn('ab', 'bb'));
    expect([...data]).toEqual(INKS.b);
  });
});

describe('the chalk on the floor round it', () => {
  it('is round the machine it is for, wider at the front, and nothing inside it', () => {
    const bay = bayInChalk(64);
    expect(bay).toMatchObject({ width: 64 + BAY.beside * 2, height: BAY.behind + BAY.before });
    const rows = shape(bay);
    expect(rows[0].indexOf('#')).toBeGreaterThan(rows.at(-1)!.indexOf('#'));
    expect(rows[6].slice(12, -12)).not.toContain('#');
  });
});
