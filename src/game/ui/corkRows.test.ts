import { describe, expect, it } from 'vitest';
import { corkOutOfSight, corkRestFor, outOfSightLabel, pinOnPicture, type CorkRow } from './corkRows';

// A board in a small window: a row of jobs 95 high, then four rows of rumours
// 56 high, 3 apart, under 3 of room. The pane shows the first row and no more.
const HEAD = 3;
const rows: CorkRow[] = [
  { top: 3, bottom: 98, slips: 4 },
  { top: 101, bottom: 157, slips: 5 },
  { top: 160, bottom: 216, slips: 5 },
  { top: 219, bottom: 275, slips: 5 },
  { top: 278, bottom: 334, slips: 5 },
];
const ROOM = 98;

describe("the cork's rows", () => {
  it('rests where it is while the row shows whole', () => {
    expect(corkRestFor(rows, 0, 0, ROOM, HEAD)).toBe(0);
    expect(corkRestFor(rows, 1, 98, ROOM, HEAD)).toBe(98);
  });

  it('goes down to the first row from which the row fits whole, and never part of a row', () => {
    expect(corkRestFor(rows, 1, 0, ROOM, HEAD)).toBe(98);
    expect(corkRestFor(rows, 2, 98, ROOM, HEAD)).toBe(157);
    // A taller pane keeps the row above in sight where both fit.
    expect(corkRestFor(rows, 2, 0, 160, HEAD)).toBe(98);
    expect(corkRestFor(rows, 4, 0, 160, HEAD)).toBe(216);
  });

  it('goes up with the row at the top', () => {
    expect(corkRestFor(rows, 0, 216, ROOM, HEAD)).toBe(0);
    expect(corkRestFor(rows, 2, 275, ROOM, HEAD)).toBe(157);
  });

  it('always rests on a row, whichever way it is walked', () => {
    const tops = rows.map((row) => row.top - HEAD);
    for (const room of [60, 98, 130, 160, 240]) {
      let at = 0;
      for (const to of [1, 2, 3, 4, 3, 2, 1, 0, 4, 0, 2]) {
        at = corkRestFor(rows, to, at, room, HEAD);
        expect(tops).toContain(at);
        // And the row asked for is whole in the pane, where the pane can hold it.
        if (rows[to].bottom - rows[to].top + HEAD <= room) {
          expect(rows[to].bottom).toBeLessThanOrEqual(at + room);
        }
      }
    }
  });

  it('counts the slips above and the slips that do not show whole, and says where its foot starts', () => {
    expect(corkOutOfSight(rows, 0, ROOM)).toEqual({ above: 0, below: 20, fold: undefined });
    // The first row of rumours at the top: the next starts 59 down and is cut, so the foot is drawn from there.
    expect(corkOutOfSight(rows, 98, ROOM)).toEqual({ above: 4, below: 15, fold: 62 });
    expect(corkOutOfSight(rows, 275, ROOM)).toEqual({ above: 19, below: 0, fold: undefined });
    expect(corkOutOfSight(rows, 0, 400)).toEqual({ above: 0, below: 0, fold: undefined });
  });

  it('writes the count as the cork shows it', () => {
    expect(outOfSightLabel(0, 20)).toBe('20 MORE');
    expect(outOfSightLabel(4, 15)).toBe('4 ABOVE · 15 MORE');
    expect(outOfSightLabel(19, 0)).toBe('19 ABOVE');
    expect(outOfSightLabel(0, 0)).toBe('');
  });
});

describe("a pin on a slip's map", () => {
  it('falls on the tile it marks and stays whole inside the picture', () => {
    const picture = { width: 46, height: 36, tilesPerPixel: 4 };
    expect(pinOnPicture(picture, { x: 40, y: 80 })).toEqual({ x: 10, y: 20 });
    expect(pinOnPicture(picture, { x: 0, y: 0 })).toEqual({ x: 1, y: 1 });
    expect(pinOnPicture(picture, { x: 999, y: 999 })).toEqual({ x: 44, y: 34 });
  });
});
