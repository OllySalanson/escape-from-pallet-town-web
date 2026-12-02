import { describe, expect, it } from 'vitest';
import {
  BEAM_DRAWN,
  BEAM_FULL,
  BEAM_GROW_MS,
  BEAM_HEIGHT,
  BEAM_HOLD_MS,
  BEAM_SETTLE_MS,
  BEAM_STAYS,
  BEAM_WIDTH,
  STANDS_CRIES,
  STANDS_CRY_MS,
  beamMotes,
  beamOpacity,
  beamPixels,
  beamStrength,
  standsChip,
} from './onAir';

const key = (pixel: { readonly x: number; readonly y: number }): string => `${pixel.x},${pixel.y}`;

describe('on air', () => {
  it('shows a cry for a moment, then nothing', () => {
    expect(standsChip(null, 5_000)).toBeNull();
    expect(standsChip({ cry: 'ooh', atMs: 1_000 }, 1_000)).toEqual({ cry: 'ooh', ageMs: 0 });
    expect(standsChip({ cry: 'gasp', atMs: 1_000 }, 1_000 + STANDS_CRY_MS - 1)?.cry).toBe('gasp');
    expect(standsChip({ cry: 'gasp', atMs: 1_000 }, 1_000 + STANDS_CRY_MS)).toBeNull();
  });

  it('says each cry in a word or two, and only the gasp in red', () => {
    for (const cry of Object.values(STANDS_CRIES)) {
      expect(cry.words.length).toBeLessThanOrEqual(10);
    }
    expect(Object.entries(STANDS_CRIES).filter(([, cry]) => cry.alarm).map(([id]) => id)).toEqual(['gasp']);
  });

  it('brings the beam down, holds it, and settles it to what stays on the player, in whole sixteenths', () => {
    const steps: number[] = [];
    for (let ms = 0; ms <= BEAM_GROW_MS + BEAM_HOLD_MS + BEAM_SETTLE_MS + 500; ms += 25) {
      const strength = beamStrength(ms);
      expect(Number.isInteger(strength), `${ms}`).toBe(true);
      steps.push(strength);
    }
    expect(steps[0]).toBeGreaterThan(0);
    expect(Math.max(...steps)).toBe(BEAM_FULL);
    expect(steps.at(-1)).toBe(BEAM_STAYS);
    // Up, then down, never back up.
    const peak = steps.indexOf(BEAM_FULL);
    expect(steps.slice(0, peak + 1)).toEqual([...steps.slice(0, peak + 1)].sort((a, b) => a - b));
    expect(steps.slice(peak)).toEqual([...steps.slice(peak)].sort((a, b) => b - a));
    expect(beamStrength(BEAM_GROW_MS + 10)).toBe(BEAM_FULL);
    // Back from a fight, or a raid picked up again: already settled.
    expect(beamStrength(null)).toBe(BEAM_STAYS);
  });

  it('draws the beam in whole pixels, a cone out of the sky with its heart white', () => {
    const pixels = beamPixels(BEAM_FULL);
    expect(pixels.length).toBeGreaterThan(0);
    for (const pixel of pixels) {
      expect(Number.isInteger(pixel.x) && Number.isInteger(pixel.y)).toBe(true);
      expect(pixel.x).toBeGreaterThanOrEqual(0);
      expect(pixel.x).toBeLessThan(BEAM_WIDTH);
      expect(pixel.y).toBeGreaterThanOrEqual(0);
      expect(pixel.y).toBeLessThan(BEAM_HEIGHT);
    }
    const span = (rows: (y: number) => boolean): number => {
      const xs = pixels.filter((pixel) => rows(pixel.y)).map((pixel) => pixel.x);
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(span((y) => y < 16)).toBeGreaterThan(span((y) => y >= BEAM_HEIGHT - 16));
    const middle = (BEAM_WIDTH - 1) / 2;
    const heart = pixels.filter((pixel) => pixel.ink === 'core');
    expect(heart.length).toBeGreaterThan(0);
    expect(heart.every((pixel) => Math.abs(pixel.x - middle) <= 12)).toBe(true);
    expect(beamPixels(0)).toEqual([]);
  });

  it('shows a strength as how opaque one dense beam is, so the faint beam that stays is a column of light, not a lattice of dots (the fresh-player playtest, 2 Dec 2026)', () => {
    const drawn = new Set(beamPixels(BEAM_DRAWN).map(key));
    const middle = (BEAM_WIDTH - 1) / 2;
    // Its heart is one unbroken line from the sky to the player's feet.
    for (let y = 0; y < BEAM_HEIGHT; y += 1) {
      expect(drawn.has(key({ x: middle, y })), `row ${y}`).toBe(true);
    }
    // Stepped in whole sixteenths, from nothing to the moment of a lift and back to what stays.
    expect(beamOpacity(0)).toBe(0);
    expect(beamOpacity(BEAM_STAYS)).toBe(BEAM_STAYS / 16);
    expect(beamOpacity(BEAM_FULL)).toBe(BEAM_FULL / 16);
    expect(beamOpacity(BEAM_STAYS)).toBeGreaterThan(0);
  });

  it('only ever adds light as it strengthens, so a step never flickers a pixel off', () => {
    for (let strength = 1; strength <= BEAM_FULL; strength += 1) {
      const weaker = new Set(beamPixels(strength - 1).map(key));
      const stronger = new Set(beamPixels(strength).map(key));
      expect([...weaker].every((pixel) => stronger.has(pixel)), `${strength}`).toBe(true);
      expect(stronger.size).toBeGreaterThan(weaker.size);
    }
  });

  it('lets the motes climb inside the beam, from its foot to the top of the screen', () => {
    for (let ms = 0; ms < 3_000; ms += 100) {
      for (const mote of beamMotes(ms, 200)) {
        expect(Math.abs(mote.x)).toBeLessThanOrEqual(7);
        expect(mote.y).toBeLessThanOrEqual(0);
        expect(mote.y).toBeGreaterThanOrEqual(-200);
      }
    }
  });
});
