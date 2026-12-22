import { describe, expect, it } from 'vitest';
import { TAP_RUN_MS, TAP_RUN_REACH, TapRun } from './tapRun';

describe('a quick run of taps through what is being said', () => {
  it('goes on past the last box for as long as the taps keep coming', () => {
    const run = new TapRun();
    run.spend({ x: 100, y: 80, atMs: 1_000 });
    expect(run.goesOn({ x: 104, y: 77, atMs: 1_250 })).toBe(true);
    // Counted from the tap before it, not from the box: a third is the same run too.
    expect(run.goesOn({ x: 98, y: 82, atMs: 1_250 + TAP_RUN_MS - 1 })).toBe(true);
  });

  it('is over a moment later: the same spot is somewhere to walk', () => {
    const run = new TapRun();
    run.spend({ x: 100, y: 80, atMs: 1_000 });
    expect(run.goesOn({ x: 100, y: 80, atMs: 1_000 + TAP_RUN_MS })).toBe(false);
  });

  it('is over at once when the finger goes somewhere else, and does not come back', () => {
    const run = new TapRun();
    run.spend({ x: 100, y: 80, atMs: 1_000 });
    expect(run.goesOn({ x: 100 + TAP_RUN_REACH + 1, y: 80, atMs: 1_100 })).toBe(false);
    expect(run.goesOn({ x: 100, y: 80, atMs: 1_200 })).toBe(false);
  });

  it('never began where nothing was being said', () => {
    expect(new TapRun().goesOn({ x: 100, y: 80, atMs: 50 })).toBe(false);
  });
});
