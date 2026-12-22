import { describe, expect, it } from 'vitest';
import { BATTLE_PANEL, evolvingSpots, seatedSpriteY } from '../scenes/battlePresentation';
import { COMES_OUT_MS, EVOLVES_MS, evolvedAt, evolvingAt, ONE_LIGHT_MS, SHADOW_FIRST_MS, TRADES } from './evolves';

const EVERY_STEP = Array.from({ length: Math.ceil(EVOLVES_MS / 15) + 1 }, (_step, index) => Math.min(EVOLVES_MS, index * 15));

describe('a partner evolving', () => {
  it('comes out of its place with its back to you and turns round in the middle', () => {
    expect(evolvingAt(0)).toMatchObject({ dark: 0, out: 0, back: true, wide: 1, white: 0, shape: 'was', swell: 1 });
    expect(evolvingAt(COMES_OUT_MS / 2 - 1).back).toBe(true);
    expect(evolvingAt(COMES_OUT_MS / 2)).toMatchObject({ back: false });
    expect(evolvingAt(COMES_OUT_MS / 2).wide).toBeLessThan(0.1);
    expect(evolvingAt(COMES_OUT_MS)).toMatchObject({ dark: 1, out: 1, back: false, wide: 1, white: 0, shape: 'was' });
  });

  it('has its new shadow for half a second before it has changed at all', () => {
    expect(evolvingAt(SHADOW_FIRST_MS - 1).shadow.shape).toBe('was');
    for (let ms = SHADOW_FIRST_MS; ms < TRADES[0]; ms += 15) {
      expect(evolvingAt(ms)).toMatchObject({ shape: 'was', shadow: { shape: 'is' } });
    }
    expect(TRADES[0] - SHADOW_FIRST_MS).toBeGreaterThanOrEqual(500);
  });

  it('trades shapes with it faster and faster, never faster than eleven a second, and ends as what it becomes', () => {
    const gaps = TRADES.slice(1).map((at, index) => at - TRADES[index]);
    expect(gaps).toEqual([...gaps].sort((a, b) => b - a));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(90);
    for (const ms of EVERY_STEP.filter((each) => each >= TRADES[0] && each < ONE_LIGHT_MS)) {
      const { shape, shadow } = evolvingAt(ms);
      expect(shadow.shape).not.toBe(shape);
    }
    expect(evolvingAt(EVOLVES_MS)).toMatchObject({ shape: 'is', bloom: 1, shadow: { strength: 0 } });
  });

  it('jumps nowhere: its place, its size and its light move a little at a time', () => {
    for (const [index, ms] of EVERY_STEP.slice(1).entries()) {
      const [was, now] = [evolvingAt(EVERY_STEP[index]), evolvingAt(ms)];
      expect(Math.abs(now.out - was.out)).toBeLessThan(0.08);
      expect(Math.abs(now.white - was.white)).toBeLessThan(0.08);
      expect(Math.abs(now.swell - was.swell)).toBeLessThan(0.08);
    }
  });

  it('stands there in its colours once the light has gone, for as long as its line is up', () => {
    expect(evolvedAt(0)).toMatchObject({ light: 1, swell: 1.25, motes: [] });
    for (const ms of [600, 5_000, 400_000]) {
      expect(evolvedAt(ms)).toMatchObject({ light: 0, rays: 1, shadow: 1 });
      expect(evolvedAt(ms).swell).toBeCloseTo(1);
    }
    expect(evolvedAt(5_000).motes.length).toBeGreaterThan(20);
  });

  it('turns, trades and flashes nothing with less motion asked for', () => {
    expect(new Set(EVERY_STEP.map((ms) => JSON.stringify(evolvingAt(ms, true)))).size).toBe(1);
    expect(new Set(EVERY_STEP.map((ms) => JSON.stringify(evolvedAt(ms, true)))).size).toBe(1);
    expect(evolvedAt(0, true)).toMatchObject({ light: 0, swell: 1, motes: [] });
  });

  it('has room for the tallest of them in the middle, and for its shadow, on any screen', () => {
    for (const rise of [0, 60, 200]) {
      const { stands, shadow } = evolvingSpots(rise);
      expect(stands.ground).toBeLessThan(BATTLE_PANEL.y);
      expect(shadow.ground).toBeLessThan(BATTLE_PANEL.y);
      // Charizard and Gyarados: every row of the 64 is used.
      for (const dexId of [6, 130]) {
        expect(seatedSpriteY(stands, 'enemy', dexId) - 32 * stands.scale).toBeGreaterThan(-rise);
        expect(seatedSpriteY(shadow, 'enemy', dexId) - 32 * shadow.scale).toBeGreaterThan(-rise - 8);
      }
    }
  });
});
