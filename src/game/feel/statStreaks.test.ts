import { describe, expect, it } from 'vitest';
import { STREAKS_MS, streaksAt } from './statStreaks';

const ROWS = 64;
const every = (stages: number) => Array.from({ length: STREAKS_MS / 10 }, (_, step) => streaksAt(step * 10, stages, ROWS));

describe('a stat raised or lowered, seen on the Pokemon', () => {
  it('climbs for one raised and comes down for one lowered', () => {
    const first = (stages: number, ms: number) => streaksAt(ms, stages, ROWS)[0].top;
    expect(first(1, 200)).toBeLessThan(first(1, 100));
    expect(first(-1, 200)).toBeGreaterThan(first(-1, 100));
  });

  it('is never off the picture, crosses all of it, and is gone at the end', () => {
    for (const stages of [1, -1, 2, -2]) {
      const rows = new Set<number>();
      for (const { top, rows: tall } of every(stages).flat()) {
        expect(top).toBeGreaterThanOrEqual(0);
        expect(top + tall).toBeLessThanOrEqual(ROWS);
        for (let row = top; row < top + tall; row += 1) rows.add(row);
      }
      expect(rows.size).toBeGreaterThan(ROWS * 0.9);
      expect(streaksAt(STREAKS_MS, stages, ROWS)).toEqual([]);
    }
  });

  it('is two inks a band, so it shows on a Pokemon of either colour', () => {
    const bands = streaksAt(200, 1, ROWS);
    expect(new Set(bands.map(({ part }) => part))).toEqual(new Set(['edge', 'core']));
    const at = bands.findIndex(({ part }) => part === 'core');
    expect(bands[at - 1]).toMatchObject({ part: 'edge' });
    expect(bands[at - 1].rows).toBeGreaterThan(bands[at].rows);
  });

  it('has more of them for two stages at once', () => {
    const most = (stages: number) => Math.max(...every(stages).map((bands) => bands.length));
    expect(most(2)).toBeGreaterThan(most(1));
  });
});
