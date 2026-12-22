import { describe, expect, it } from 'vitest';
import { WAY_OUT_GLOW, colourGone, lastSeconds, stepHeard, wayOutGlowAt, wayOutLight } from './lastSeconds';

const GRACE_MS = 15_000;
const at = (remainingMs: number) => lastSeconds({ remainingMs, enraged: false, graceRemainingMs: GRACE_MS, graceMs: GRACE_MS });
const hunted = (graceRemainingMs: number) => lastSeconds({ remainingMs: 0, enraged: true, graceRemainingMs, graceMs: GRACE_MS });

describe('the last ten seconds', () => {
  it('leaves the rest of the raid alone', () => {
    for (const ms of [300_000, 60_000, 30_000, 10_000]) {
      expect(at(ms)).toBe(0);
      expect(colourGone(at(ms))).toBe(0);
      expect(stepHeard(at(ms), 2)).toBeNull();
      expect(wayOutLight(at(ms), 0, false)).toBe(0);
    }
  });

  it('only ever goes on, from ten seconds left to the hunters\' last', () => {
    const run = [...Array.from({ length: 101 }, (_each, index) => at(10_000 - index * 100)), ...Array.from({ length: 151 }, (_each, index) => hunted(GRACE_MS - index * 100))];
    run.reduce((before, now) => {
      expect(now).toBeGreaterThanOrEqual(before);
      return now;
    });
    expect(run.at(-1)).toBe(1);
  });

  it('never takes quite all the colour: the map can still be read', () => {
    expect(colourGone(1)).toBeLessThan(1);
    expect(colourGone(1)).toBeGreaterThan(0.85);
  });

  it('sounds every other step, louder as it runs out', () => {
    expect(stepHeard(at(5000), 3)).toBeNull();
    expect(stepHeard(at(1000), 4)!).toBeGreaterThan(stepHeard(at(9000), 4)!);
    expect(stepHeard(1, 4)).toBe(1);
  });

  it('holds the light still for a player who asked for less motion', () => {
    const still = Array.from({ length: 30 }, (_each, index) => wayOutLight(0.5, index * 100, true));
    expect(new Set(still).size).toBe(1);
    const breathing = Array.from({ length: 30 }, (_each, index) => wayOutLight(0.5, index * 100, false));
    expect(new Set(breathing).size).toBeGreaterThan(1);
    expect(Math.min(...breathing)).toBeGreaterThan(0.4);
  });

  it('lights the ground brightest at the way out, and not at all past its edge', () => {
    const { width, height } = WAY_OUT_GLOW;
    expect(wayOutGlowAt(width / 2, height / 2)).toBeGreaterThan(130);
    expect(wayOutGlowAt(0, 0)).toBe(0);
    expect(wayOutGlowAt(width - 1, height / 2)).toBeLessThan(60);
  });
});
