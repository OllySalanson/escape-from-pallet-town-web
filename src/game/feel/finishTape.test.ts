import { describe, expect, it } from 'vitest';
import { TapeAcross, tapePixels, TIED_AT, WORN_FOR_PX, type Runner } from './finishTape';

const POST = 1170;
const TOP = 3490;
const BOTTOM = 3522;
const LINE = 1160;
/** The feet of somebody on the top plank, and on the bottom one. */
const PLANKS = [3503, 3519];

/** A step a tile long in 150ms, coming in from the right and stopping on the line. */
const runsIn = (ms: number, y: number): Runner => ({ x: Math.max(LINE, LINE + 48 - (ms * 16) / 150), y });

function through(y: number, frameMs: number, untilMs: number): { tape: TapeAcross; brokeAt: number | undefined } {
  const tape = new TapeAcross(POST, TOP, BOTTOM);
  let brokeAt: number | undefined;
  for (let ms = frameMs; ms <= untilMs; ms += frameMs) {
    if (tape.step(frameMs, [runsIn(ms, y)])) {
      brokeAt = ms;
    }
  }
  return { tape, brokeAt };
}

describe('the tape across a race', () => {
  it('stays up until somebody is through it', () => {
    const tape = new TapeAcross(POST, TOP, BOTTOM);
    for (let ms = 0; ms < 5000; ms += 50) {
      // Up to it, and stood there.
      expect(tape.step(50, [{ x: Math.max(POST + 6, POST + 200 - ms / 10), y: PLANKS[0] }])).toBe(false);
    }
    expect(tape.broken).toBe(false);
    const { points } = tape;
    expect([points[0], points[points.length - 1]].map(({ x, h }) => [x, h])).toEqual([[POST, TIED_AT], [POST, TIED_AT]]);
    expect(Math.min(...points.map(({ h }) => h))).toBeGreaterThan(TIED_AT / 2);
  });

  it.each(PLANKS)('goes with whoever is first over the line, on the step that takes them there (%i)', (y) => {
    const { tape, brokeAt } = through(y, 10, 1200);
    expect(brokeAt).toBeGreaterThan(300);
    expect(brokeAt).toBeLessThanOrEqual(450);
    // Stood there reading what they won, they still have it on.
    expect(tape.wornBy).toBe(0);
    expect(Math.max(...tape.points.map(({ h }) => h))).toBeCloseTo(TIED_AT);
  });

  it('trails off them a few steps on, and lies where it fell', () => {
    const { tape } = through(PLANKS[1], 10, 1200);
    for (let x = LINE; x > LINE - WORN_FOR_PX * 3; x -= 1) {
      tape.step(9, [{ x, y: PLANKS[1] }]);
    }
    expect(tape.wornBy).toBeUndefined();
    for (let ms = 0; ms < 4000; ms += 50) {
      tape.step(50, [{ x: LINE - 200, y: PLANKS[1] }]);
    }
    expect(tape.lying).toBe(true);
    expect(Math.max(...tape.points.map(({ h }) => h))).toBeLessThan(0.5);
  });

  it('is the same tape however many frames it was drawn in', () => {
    // Both have a frame that ends as they stop on the line, 450ms in.
    const slow = through(PLANKS[0], 90, 900).tape.points;
    const quick = through(PLANKS[0], 15, 900).tape.points;
    slow.forEach(({ x, y, h }, i) => {
      expect(x).toBeCloseTo(quick[i].x, 0);
      expect(y).toBeCloseTo(quick[i].y, 0);
      expect(h).toBeCloseTo(quick[i].h, 0);
    });
  });

  it('is on the planks already in a world built after somebody has been through it', () => {
    const tape = new TapeAcross(POST, TOP, BOTTOM);
    tape.runThrough({ x: LINE + 16, y: PLANKS[0] }, { x: LINE, y: PLANKS[0] });
    expect(tape.lying).toBe(true);
    expect(tape.wornBy).toBeUndefined();
    expect(Math.max(...tape.points.map(({ h }) => h))).toBeLessThan(0.5);
  });

  it('is theirs too when they come at the line from behind it', () => {
    const tape = new TapeAcross(POST, TOP, BOTTOM);
    tape.step(10, [{ x: LINE, y: PLANKS[0] }]);
    expect(tape.broken).toBe(false);
    expect(tape.takenBy(0)).toBe(true);
    expect(tape.takenBy(0)).toBe(false);
    expect(tape.wornBy).toBe(0);
  });

  it('is drawn on whole pixels, each once', () => {
    const pixels = tapePixels(through(PLANKS[1], 10, 460).tape.points, PLANKS[1]);
    expect(new Set(pixels.map(({ x, y }) => `${x},${y}`)).size).toBe(pixels.length);
    expect(pixels.every(({ x, y }) => Number.isInteger(x) && Number.isInteger(y))).toBe(true);
    // Round them: some of it behind, some across the front.
    expect(new Set(pixels.map(({ on }) => on))).toEqual(new Set(['behind', 'front']));
  });
});
