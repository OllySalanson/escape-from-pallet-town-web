import { describe, expect, it } from 'vitest';
import { BREAK_OUT_MS, FLIGHT_MS, OPEN_MS, THROW_MS, ballAt, breakingOut, brokenBits, drawnIn, openRing, throwGlow } from './ballThrow';

const [hand, middle, feet] = [{ x: 60, y: 150 }, { x: 240, y: 70 }, { x: 240, y: 104 }];
const at = (ms: number) => ballAt(ms, hand, middle, feet);

describe('a thrown ball', () => {
  it('goes from the hand to the Pokémon, over the top, and ends still at its feet', () => {
    expect(at(0)).toEqual({ ...hand, angle: 0 });
    expect(at(FLIGHT_MS / 2).y).toBeLessThan(middle.y);
    expect(at(FLIGHT_MS + OPEN_MS / 2)).toEqual({ ...middle, angle: 0 });
    expect(at(THROW_MS)).toEqual({ ...feet, angle: 0 });
    expect(at(60_000)).toEqual({ ...feet, angle: 0 });
  });

  it('never sinks into the ground, and sits on whole pixels', () => {
    for (let ms = 0; ms <= THROW_MS; ms += 10) {
      expect(Number.isInteger(at(ms).x) && Number.isInteger(at(ms).y)).toBe(true);
      expect(ms > FLIGHT_MS ? at(ms).y : 0).toBeLessThanOrEqual(feet.y);
    }
  });

  it('is over inside the time its line stands', () => {
    // `BALL_THROWN_LINE_MS` in `BattleScene`, less a beat to look at it.
    expect(THROW_MS).toBeLessThanOrEqual(900);
  });

  it('takes the Pokémon only once it has opened, and all of it', () => {
    expect(drawnIn(FLIGHT_MS - 1)).toBeNull();
    expect(drawnIn(FLIGHT_MS)).toEqual({ size: 1, along: 0 });
    expect(drawnIn(FLIGHT_MS + OPEN_MS)).toEqual({ size: 0, along: 1 });
    expect(throwGlow(FLIGHT_MS - 1)).toEqual([]);
    expect(throwGlow(FLIGHT_MS + 100)).toHaveLength(8);
    expect(openRing(FLIGHT_MS + 20)).toBeGreaterThan(0);
    expect(openRing(FLIGHT_MS + OPEN_MS)).toBeNull();
  });
});

describe('a Pokémon that breaks out', () => {
  it('comes out of light, a little too big, and then itself', () => {
    expect(breakingOut(0)).toEqual({ size: 0.15, lit: true });
    const sizes = Array.from({ length: 39 }, (_step, index) => breakingOut(index * 10).size);
    expect(Math.max(...sizes)).toBeGreaterThan(1.05);
    expect(Math.max(...sizes)).toBeLessThan(1.2);
    expect(breakingOut(BREAK_OUT_MS).size).toBeCloseTo(1, 5);
    expect(breakingOut(BREAK_OUT_MS).lit).toBe(false);
    expect(brokenBits(BREAK_OUT_MS)).toEqual([]);
  });
});
