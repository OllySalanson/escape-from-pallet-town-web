import { describe, expect, it } from 'vitest';
import { boardLook, CROSS_LANDS_MS, flecksAt, heatAt, LINE_RUN_MS, LINE_RUNS_MS, lineAt, looksTowards, PIN_MS, pieceAt, pinAt, PINNED_MS, SLAPS_MS } from './chartPinned';

describe('a piece of the chart going up', () => {
  it('leaves the hands small, comes over its place big, and is flat on it before the pin goes in', () => {
    expect(pieceAt(0)).toMatchObject({ along: 0, over: 0, off: 0 });
    expect(pieceAt(0).scale).toBeLessThan(0.3);
    expect(pieceAt(250)).toMatchObject({ along: 1 });
    expect(pieceAt(250).scale).toBeCloseTo(1.2);
    expect(pieceAt(SLAPS_MS)).toEqual({ along: 1, over: 0, scale: 1, turn: 0, off: 0 });
    expect(SLAPS_MS).toBeLessThan(PIN_MS);
  });

  it('is pinned by a pin that comes in from in front, and never holds the player as long as a second', () => {
    expect(pinAt(SLAPS_MS)).toBeNull();
    expect(pinAt(PIN_MS - 100)!).toBeGreaterThan(pinAt(PIN_MS - 20)!);
    expect(pinAt(PIN_MS)).toBeNull();
    expect(flecksAt(PIN_MS - 1)).toEqual([]);
    expect(flecksAt(PIN_MS + 40)).toHaveLength(5);
    expect(flecksAt(PINNED_MS + 100)).toEqual([]);
    expect(PINNED_MS).toBeLessThan(1_000);
  });
});

describe('the view of the board', () => {
  it('goes up to the top of the board, back to where the words are off the player, and nowhere if it is all in view', () => {
    expect(boardLook({ viewTop: 24, boardTop: 0, feet: 96, boxTop: 112 })).toEqual({ whole: 24, talking: 15 });
    expect(boardLook({ viewTop: 8, boardTop: 0, feet: 80, boxTop: 112 })).toEqual({ whole: 8, talking: 8 });
    expect(boardLook({ viewTop: -10, boardTop: 0, feet: 96, boxTop: 112 })).toEqual({ whole: 0, talking: 0 });
    expect(boardLook({ viewTop: 24, boardTop: 0, feet: 120, boxTop: 112 })).toEqual({ whole: 24, talking: 0 });
  });

  it('is there before the pin goes in, and back before anything is said, however long a frame is', () => {
    for (const frame of [16, 100]) {
      let look = 0;
      for (let ms = 0; ms < PIN_MS - 110; ms += frame) look = looksTowards(look, 24, frame);
      expect(look).toBe(24);
      for (let ms = PIN_MS; ms < PINNED_MS; ms += frame) look = looksTowards(look, 15, frame);
      expect(look).toBe(15);
    }
  });
});

describe('the red line running', () => {
  const STEPS = 60;

  it('goes from the landing to the X, every step after the last, faster as it goes', () => {
    const at = (ms: number): number => lineAt(ms, STEPS).spark!;
    expect(at(0)).toBe(0);
    for (let ms = 50; ms < LINE_RUNS_MS; ms += 50) expect(at(ms)).toBeGreaterThan(at(ms - 50));
    expect(at(LINE_RUNS_MS - 1)).toBeGreaterThan(STEPS - 2);
    expect(at(100) - at(0)).toBeLessThan(at(LINE_RUNS_MS - 1) - at(LINE_RUNS_MS - 101));
    expect(lineAt(LINE_RUNS_MS, STEPS).spark).toBeNull();
  });

  it('lifts the X, in whole pixels, and lands it before anything is gold', () => {
    const up = lineAt(LINE_RUNS_MS + 200, STEPS);
    expect(up.cross).toEqual({ scale: 4, up: 6 });
    expect(up).toMatchObject({ gilt: 0, flash: 0, hop: 0 });
    for (let ms = LINE_RUNS_MS; ms < CROSS_LANDS_MS; ms += 10) expect(Number.isInteger(lineAt(ms, STEPS).cross!.scale)).toBe(true);
    const down = lineAt(CROSS_LANDS_MS, STEPS);
    expect(down).toMatchObject({ cross: null, flash: 1, gilt: 0 });
    expect(lineAt(CROSS_LANDS_MS + 100, STEPS).hop).toBeGreaterThan(0);
    expect(lineAt(LINE_RUN_MS, STEPS)).toEqual({ spark: null, cross: null, flash: 0, gilt: 1, hop: 0 });
  });

  it('is hot under the spark, cooler behind it, and cold where it has not been', () => {
    const running = { spark: 20, cross: null, flash: 0, gilt: 0, hop: 0 };
    expect(heatAt(20, running)).toBe(1);
    expect(heatAt(15, running)).toBeGreaterThan(heatAt(10, running));
    expect(heatAt(1, running)).toBe(0);
    expect(heatAt(21, running)).toBe(0);
    expect(heatAt(40, { ...running, spark: null, flash: 0.5 })).toBe(0.5);
  });
});
