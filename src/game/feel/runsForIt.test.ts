import { describe, expect, it } from 'vitest';
import { AWAY_MS, BOLTS_MS, boltsAt, CAUGHT_MS, caughtAt, cutsOffAt, runsAt } from './runsForIt';

const ground = 175;
const steps = (lasts: number) => Array.from({ length: Math.floor(lasts / 15) + 1 }, (_one, index) => index * 15);

describe('running for it', () => {
  it('turns round to face you, comes nearer the whole way, and is gone over the top', () => {
    expect(runsAt(0)).toMatchObject({ facing: false, x: 0, up: 0, near: 1 });
    const seen = steps(AWAY_MS).map((ms) => runsAt(ms));
    expect(seen.findIndex(({ facing }) => facing)).toBeLessThan(8);
    seen.slice(1).forEach((now, index) => expect(now.near).toBeGreaterThanOrEqual(seen[index].near));
    // Every row of it over the top of the screen, however much sky the screen has.
    expect(runsAt(AWAY_MS).up).toBeGreaterThan(ground);
    expect(runsAt(AWAY_MS, { fills: 3, sky: 200 }).up).toBeGreaterThan(ground + 200);
  });

  it('never shows the cut its back picture ends in', () => {
    for (const ms of steps(AWAY_MS)) {
      for (const now of [runsAt(ms), caughtAt(ms)]) {
        expect(now.facing || now.up <= 0, `${ms}`).toBe(true);
      }
    }
  });

  it('comes no nearer than its face fits, until it is on its way over', () => {
    const tall = { fills: 2, sky: 0 };
    expect(Math.max(...steps(600).map((ms) => runsAt(ms, tall).near))).toBeLessThanOrEqual(2);
  });

  it('is over you as the picture goes dark, running from a hunter', () => {
    expect(boltsAt(0).facing).toBe(true);
    expect(boltsAt(BOLTS_MS)).toEqual(runsAt(AWAY_MS));
  });

  it('is back as it was after a try that failed, and so is the one that stopped it', () => {
    expect(caughtAt(CAUGHT_MS)).toEqual(runsAt(0));
    expect(cutsOffAt(CAUGHT_MS)).toMatchObject({ x: 0, near: 1, wide: 1, tall: 1 });
    expect(cutsOffAt(CAUGHT_MS).up).toBeCloseTo(0);
    expect(cutsOffAt(0)).toMatchObject({ x: 0, near: 1 });
    // It is right in front of it for a moment.
    expect(Math.min(...steps(CAUGHT_MS).map((ms) => cutsOffAt(ms).x))).toBeLessThan(-90);
  });
});
