import { describe, expect, it } from 'vitest';
import { blocksDemo, DEMO_COLUMNS, DEMO_ROWS } from './blocksDemo';

const WHOLE_GAME = 1_400;
const moments = Array.from({ length: WHOLE_GAME }, (_, beat) => blocksDemo(beat));
const standing = (beat: number): number => moments[beat].well.flat().filter((each) => each !== null).length;

describe('the game the telly plays to itself', () => {
  it('keeps every block inside the well, and none on top of another', () => {
    const faults = moments.flatMap(({ well, falling }, beat) =>
      (falling?.cells ?? []).filter(([x, y]) => x < 0 || x >= DEMO_COLUMNS || y >= DEMO_ROWS || (y >= 0 && well[y][x] !== null)).map((cell) => `${beat}: ${cell.join()}`),
    );
    expect(faults).toEqual([]);
  });

  it('lights only rows that are full, and they are gone the beat after', () => {
    const cleared = moments.flatMap(({ clearing }, beat) => (clearing.length > 0 && moments[beat + 1]?.clearing.length === 0 ? [beat] : []));
    expect(cleared.length).toBeGreaterThan(20);
    for (const beat of cleared) {
      expect(moments[beat].clearing.every((row) => moments[beat].well[row].every((each) => each !== null))).toBe(true);
      expect(standing(beat + 1)).toBe(standing(beat) - moments[beat].clearing.length * DEMO_COLUMNS);
    }
  });

  it('starts again from a well swept clean, not from one with a game still in it', () => {
    const emptied = moments.flatMap((_moment, beat) => (beat > 0 && standing(beat) === 0 && standing(beat - 1) > 0 ? [beat] : []));
    expect(emptied.length).toBeGreaterThan(0);
    expect(moments.every((_moment, beat) => beat === 0 || standing(beat) > 0 || standing(beat - 1) <= DEMO_COLUMNS)).toBe(true);
  });

  it('has something in the well as it comes on, and never fills it to the top', () => {
    expect(standing(0)).toBeGreaterThan(8);
    expect(moments.every(({ well }) => well[2].every((each) => each === null))).toBe(true);
  });
});
