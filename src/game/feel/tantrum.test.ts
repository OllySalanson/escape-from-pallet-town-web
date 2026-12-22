import { describe, expect, it } from 'vitest';
import { BEAT_MS, DRUMS_MS, FLAT_AT_MS, PEEKS_MS, STAMPS_OFF_MS, stampingOff, tantrumAt } from './tantrum';

describe('a sore loser', () => {
  it('stamps off first, a foot at a time, and gets there', () => {
    expect(stampingOff(0, 2)).toMatchObject({ along: 0, step: 0 });
    expect(stampingOff(STAMPS_OFF_MS * 0.5, 2)).toMatchObject({ along: 0.25, column: 1, up: 2 });
    expect(stampingOff(STAMPS_OFF_MS * 1.5, 2)).toMatchObject({ along: 0.75, column: 3, up: 2, step: 1 });
    expect(stampingOff(STAMPS_OFF_MS * 2, 2)).toBeNull();
    // Nowhere to go is there already.
    expect(stampingOff(0, 0)).toBeNull();
  });

  it('stamps, throws himself down, and is flat in under a second', () => {
    expect(tantrumAt(0)).toMatchObject({ facing: 'down', flat: false });
    expect(tantrumAt(85).up).toBeGreaterThan(2);
    expect(tantrumAt(FLAT_AT_MS - 60)).toMatchObject({ facing: 'up', flat: true });
    expect(tantrumAt(FLAT_AT_MS).flat).toBe(true);
    expect(FLAT_AT_MS).toBeLessThan(1_000);
  });

  it('drums with one side and then the other, crying', () => {
    const [one, other] = [tantrumAt(FLAT_AT_MS + 600), tantrumAt(FLAT_AT_MS + 600 + BEAT_MS)];
    expect(new Set([one.column, other.column])).toEqual(new Set([1, 3]));
    expect(other.beat).toBe(one.beat! + 1);
    expect(one.tears).toHaveLength(3);
  });

  it('stops to see whether you are looking, and goes back to it for as long as you stay', () => {
    const peeks = FLAT_AT_MS + DRUMS_MS + 100;
    for (const round of [0, 1, 40]) {
      const later = round * (DRUMS_MS + PEEKS_MS);
      expect(tantrumAt(peeks + later)).toEqual({ facing: 'down', column: 0, flat: true, up: 0, tears: [], beat: null });
      expect(tantrumAt(peeks + later + PEEKS_MS).beat).not.toBeNull();
    }
  });

  it('is simply face down with less motion asked for', () => {
    expect(new Set([0, 400, 2_000, 9_000].map((ms) => JSON.stringify(tantrumAt(ms, true)))).size).toBe(1);
    expect(tantrumAt(0, true)).toMatchObject({ flat: true, up: 0, tears: [], beat: null });
  });
});
