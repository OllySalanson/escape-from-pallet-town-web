import { describe, expect, it } from 'vitest';
import { BAG_LEAVES_MS, BEAM_AT_MS, BEAM_OUT_MS, LOOKS_BACK_MS, robbedAt, SHADOW_IN_MS, SHADOW_OUT_MS, theyRanOff } from './joyWasRobbed';

const every = (from: number, to: number, step = 10): readonly number[] => Array.from({ length: Math.ceil((to - from) / step) }, (_, index) => from + index * step);

describe('what was done to JOY', () => {
  it('starts with nothing over anybody, and the shadow comes right over them before the light', () => {
    expect(robbedAt(0)).toEqual({ shadow: 0, beam: 0, bag: null, jump: 0, looksUp: false });
    expect(robbedAt(SHADOW_IN_MS).shadow).toBe(1);
    expect(robbedAt(BEAM_AT_MS).shadow).toBeGreaterThan(0.95);
    expect(every(0, BEAM_AT_MS).every((ms) => robbedAt(ms).beam === 0 && robbedAt(ms).bag === null)).toBe(true);
  });

  it('has her bag seen in her hands first, and then it goes up and never comes down', () => {
    expect(every(BEAM_AT_MS, BAG_LEAVES_MS).every((ms) => robbedAt(ms).bag?.up === 0)).toBe(true);
    expect(BAG_LEAVES_MS - BEAM_AT_MS).toBeGreaterThanOrEqual(300);
    const ups = every(BAG_LEAVES_MS, BEAM_OUT_MS).map((ms) => robbedAt(ms).bag!.up);
    expect(ups.every((up, at) => at === 0 || up >= ups[at - 1])).toBe(true);
    // Out of the top of the closest view there is, three times over on a small phone, with JOY as low in it as she ever is.
    expect(ups.at(-1)).toBeGreaterThan(180);
    expect(robbedAt(BEAM_OUT_MS).bag).toBeNull();
  });

  it('has her jump for it twice, higher the second time, never reaching it, with her feet down between', () => {
    const jumps = every(0, 4000).map((ms) => robbedAt(ms));
    const heights = jumps.map(({ jump }) => jump);
    expect(heights.filter((jump, at) => jump > 0 && heights[at - 1] === 0)).toHaveLength(2);
    expect(Math.max(...heights.slice(120))).toBeGreaterThan(Math.max(...heights.slice(0, 120)));
    expect(jumps.every(({ jump, bag }) => jump === 0 || bag === null || bag.up + 8 > jump)).toBe(true);
    expect(jumps.every(({ jump, looksUp }) => jump === 0 || looksUp)).toBe(true);
    expect(heights.every((jump) => Number.isInteger(jump) && jump >= 0)).toBe(true);
  });

  it('leaves her looking after it, and then at whoever she is telling, under the shadow still', () => {
    expect(robbedAt(LOOKS_BACK_MS - 1)).toMatchObject({ looksUp: true, bag: null });
    expect(robbedAt(LOOKS_BACK_MS)).toEqual({ shadow: 1, beam: 0, bag: null, jump: 0, looksUp: false });
    expect(robbedAt(60_000)).toEqual(robbedAt(LOOKS_BACK_MS));
  });

  it('goes off the way they went, from however much of it there was', () => {
    for (const at of [0, 200, 700, 1000, 3000]) {
      const was = robbedAt(at);
      const going = every(0, SHADOW_OUT_MS).map((ms) => theyRanOff(was, ms));
      expect(going[0].shadow).toBe(was.shadow);
      expect(going[0].beam).toBe(was.beam);
      expect(going.every(({ bag, jump }) => bag === null && jump === 0)).toBe(true);
      expect(going.every(({ shadow }, index) => index === 0 || shadow <= going[index - 1].shadow)).toBe(true);
      expect(theyRanOff(was, 100).beam).toBe(0);
      expect(theyRanOff(was, SHADOW_OUT_MS).shadow).toBe(0);
    }
  });
});
