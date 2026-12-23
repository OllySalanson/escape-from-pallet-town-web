import { describe, expect, it } from 'vitest';
import { SOUND_EFFECTS } from '../audio/soundEffects';
import { BREATH_MS, breathAt, dustAt, JUMPS_MS, LANDS_MS, LEAVES_MS, leavesAt, notesAt, NOTES_MS, STIRS_MS, wakingAt, wobbleAt, zedsAt } from './snorlaxSleeps';

const every = (from: number, to: number, step = 10): number[] => Array.from({ length: Math.ceil((to - from) / step) }, (_, index) => from + index * step);

describe('SNORLAX asleep', () => {
  it('breathes in and out, and a Z goes up from every breath, getting bigger', () => {
    expect(breathAt(0)).toBe(1);
    expect(breathAt(BREATH_MS - 1)).toBe(0);
    expect(zedsAt(0)).toEqual([]);
    const over = every(0, BREATH_MS * 3).map(zedsAt);
    expect(Math.max(...over.map((zeds) => zeds.length))).toBeLessThanOrEqual(5);
    // Once he is snoring there is nearly always one in the air.
    expect(over.slice(BREATH_MS / 10).filter((zeds) => zeds.length === 0).length).toBeLessThan(20);
    for (const { x, y, size } of over.flat()) {
      expect([x, y].every(Number.isInteger)).toBe(true);
      expect(y).toBeLessThanOrEqual(0);
      expect(size === 2).toBe(size === 2 && y < -10);
    }
  });

  it('rocks when he is prodded, and then lies still again', () => {
    expect(wobbleAt(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(wobbleAt(0)).not.toBe(0);
    expect(every(0, 330).reduce((sum, ms) => sum + wobbleAt(ms), 0)).toBeGreaterThan(-20);
    expect(wobbleAt(400)).toBe(0);
  });
});

describe('the flute waking him', () => {
  it('sends a note over for each one of the tune, and he does not stir until it has been played', () => {
    const blown = SOUND_EFFECTS.pokeFlute.tones.map(({ delay = 0 }) => Math.round(delay * 1000));
    expect(NOTES_MS).toEqual(blown);
    expect(STIRS_MS).toBeGreaterThanOrEqual(Math.max(...SOUND_EFFECTS.pokeFlute.tones.map(({ delay = 0, duration }) => Math.round((delay + duration) * 1000))));
    for (const ms of every(0, STIRS_MS)) {
      expect(wakingAt(ms)).toEqual({ isUp: false, dx: 0, lift: 0, pose: 0 });
    }
    expect(notesAt(Math.max(...NOTES_MS) + 200)).toHaveLength(2);
    expect(notesAt(STIRS_MS + 80)).toEqual([]);
  });

  it('has him shake harder, leap and come down on his feet, and stamp until the fight', () => {
    const shakes = every(STIRS_MS, JUMPS_MS).map(wakingAt);
    expect(shakes.every(({ isUp, dx }) => !isUp && dx !== 0)).toBe(true);
    expect(Math.abs(shakes[0].dx)).toBeLessThan(Math.abs(shakes[shakes.length - 1].dx));
    const leap = every(JUMPS_MS, LANDS_MS).map(wakingAt);
    expect(leap.every(({ isUp }) => isUp)).toBe(true);
    expect(Math.max(...leap.map(({ lift }) => lift))).toBe(20);
    expect(wakingAt(LANDS_MS).lift).toBe(0);
    const stamps = every(LANDS_MS, LANDS_MS + 2000).map(wakingAt);
    expect(new Set(stamps.map(({ pose }) => pose))).toEqual(new Set([0, 1]));
    expect(Math.max(...stamps.map(({ lift }) => lift))).toBeLessThanOrEqual(2);
  });

  it('throws dust out both ways and shakes leaves out of the trees there are, and leaves nothing behind', () => {
    const dust = dustAt(100);
    expect(dust.some(({ x }) => x < 0) && dust.some(({ x }) => x > 0)).toBe(true);
    expect(dustAt(-1)).toEqual([]);
    expect(dustAt(1000)).toEqual([]);
    expect(leavesAt(300, 0)).toEqual([]);
    const falling = leavesAt(400, 5);
    expect(falling.length).toBeGreaterThan(12);
    expect(falling.every(({ crown }) => crown >= 0 && crown < 5)).toBe(true);
    expect(leavesAt(-1, 5)).toEqual([]);
    expect(leavesAt(LEAVES_MS, 5)).toEqual([]);
  });
});
