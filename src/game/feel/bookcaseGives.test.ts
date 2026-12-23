import { describe, expect, it } from 'vitest';
import { CASE_PX, DOORWAY, givesAt, GIVEN_MS, HITS_MS, LIGHT_MS, NOBODY_FROM_MS, SHOVES, shoveMeets, shovingAt, SWUNG_PX, THUD_MS } from './bookcaseGives';

const FROM = { x: -8, y: 48 };
const every = (until: number): number[] => Array.from({ length: Math.ceil(until / 10) }, (_, index) => index * 10);

describe('the bookcase that sticks', () => {
  it('stands still till its words are up, takes three shoves, and does not give to any of them', () => {
    expect(shovingAt(0)).toEqual({ lean: 0, shudder: 0, dust: [] });
    for (let index = 0; index < SHOVES; index += 1) {
      const met = shovingAt(shoveMeets(index));
      expect(met.lean).toBeGreaterThan(2);
      expect(met.shudder).toBe(1);
      expect(met.dust.length).toBeGreaterThan(0);
    }
    // And however long the line is left up, he has given up.
    expect(shovingAt(60_000)).toEqual({ lean: 0, shudder: 0, dust: [] });
  });

  it('gives as it is hit and not before, and rests swung in', () => {
    for (const ms of every(HITS_MS)) {
      expect(givesAt(ms, FROM).wide).toBe(CASE_PX);
    }
    expect(givesAt(GIVEN_MS, FROM).wide).toBe(SWUNG_PX);
    for (const ms of every(GIVEN_MS)) {
      expect(givesAt(ms, FROM).wide).toBeGreaterThanOrEqual(SWUNG_PX);
    }
  });

  it('has whoever ran at it gone in the dark till after the thud, and then in the doorway looking back', () => {
    expect(givesAt(0, FROM).it).toMatchObject({ ...FROM, up: 0, facing: 'right' });
    expect(givesAt(THUD_MS, FROM)).toMatchObject({ it: null, lit: false });
    expect(givesAt(LIGHT_MS - 1, FROM)).toMatchObject({ it: null, lit: false });
    expect(givesAt(LIGHT_MS, FROM)).toMatchObject({ it: { ...DOORWAY, facing: 'down', isInside: true }, lit: true });
    expect(givesAt(GIVEN_MS, FROM).it).toMatchObject({ ...DOORWAY, up: 0 });
  });

  it('moves it without a jump from where it stood to the doorway', () => {
    const steps = every(HITS_MS).map((ms) => givesAt(ms, FROM).it!);
    steps.slice(1).forEach(({ x, y }, index) => {
      expect(Math.abs(x - steps[index].x) + Math.abs(y - steps[index].y)).toBeLessThanOrEqual(3);
    });
  });

  it("gives to MARLOW's shoulder where nobody is at the player's heel, who has nobody to get out of the way of", () => {
    expect(givesAt(NOBODY_FROM_MS, null)).toMatchObject({ it: null, lean: 0, aside: 0, wide: CASE_PX });
    expect(givesAt(HITS_MS, null)).toMatchObject({ it: null, lean: 4 });
    expect(givesAt(GIVEN_MS, null)).toMatchObject({ it: null, wide: SWUNG_PX, aside: 0, lit: true });
  });

  it('takes under two seconds', () => {
    expect(GIVEN_MS).toBeLessThan(2_000);
  });
});
