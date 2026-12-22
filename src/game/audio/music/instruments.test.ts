import { describe, expect, it } from 'vitest';
import { earRms, INSTRUMENTS, roomEcho, SAMPLE_RATE, sampleMidi, type InstrumentName } from './instruments';

const names = Object.keys(INSTRUMENTS) as InstrumentName[];

describe('the band', () => {
  it.each(names)('%s is as loud as the rest, never clips and never clicks', (name) => {
    const instrument = INSTRUMENTS[name];
    const { data, loop, hz } = instrument.make(instrument.drum ? 0 : sampleMidi(64));
    expect(data.every(Number.isFinite)).toBe(true);
    expect(hz > 0).toBe(!instrument.drum);
    // One loudness by ear for all of them, so a part's level in a tune means the same on any of them.
    expect(earRms(data, 0, data.length)).toBeGreaterThan(0.02);
    expect(data.reduce((most, value) => Math.max(most, Math.abs(value)), 0)).toBeLessThan(3);
    expect(instrument.attack).toBeGreaterThan(0);
    if (loop) {
      const [from, to] = loop.map((seconds) => Math.round(seconds * SAMPLE_RATE));
      const steps = data.slice(from + 1, to).map((value, index) => Math.abs(value - data[from + index]));
      const usual = steps.reduce((most, step) => Math.max(most, step), 0);
      expect(Math.abs(data[to - 1] - data[from])).toBeLessThanOrEqual(usual * 1.5);
    } else {
      // Nothing left to cut off at the end of a sound that dies away by itself.
      expect(Math.abs(data[data.length - 1])).toBeLessThan(0.02);
    }
  });

  it('plays in a room that dies away', () => {
    const echo = roomEcho(8000, 0);
    const loudest = (from: number, to: number): number => echo.slice(from, to).reduce((most, value) => Math.max(most, Math.abs(value)), 0);
    expect(loudest(echo.length - 400, echo.length)).toBeLessThan(loudest(0, 2000) / 50);
  });
});
