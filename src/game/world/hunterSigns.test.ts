import { describe, expect, it } from 'vitest';
import { frostGrown } from '../ui/HunterFrost';
import { HUNTER_SIGN_AGAIN_STEPS, HUNTER_SIGN_STEPS, signFrom } from './hunterSigns';

describe('a hunter’s own sign', () => {
  it('is given before anybody could be seen, on the widest screen there is', () => {
    // A laptop's shows twelve and a half tiles either side of the player.
    expect(HUNTER_SIGN_STEPS).toBeGreaterThan(13);
  });

  it('is given once as they come near, and again only when they have been well away', () => {
    let given = false;
    const heard = [30, 20, HUNTER_SIGN_STEPS, 10, 3, 14, HUNTER_SIGN_STEPS + 1, HUNTER_SIGN_STEPS, HUNTER_SIGN_AGAIN_STEPS + 1, 12].map((steps) => {
      const next = signFrom(given, steps);
      given = next.given;
      return next.gives;
    });
    expect(heard).toEqual([false, false, true, false, false, false, false, false, false, true]);
  });

  it('is forgotten for one who has gone in or been beaten', () => {
    expect(signFrom(true, Infinity)).toEqual({ gives: false, given: false });
  });
});

describe('the frost it comes with', () => {
  it('grows in, stays and goes by itself, and is only there or not with less motion', () => {
    expect(frostGrown(0, false)).toBe(0);
    expect(frostGrown(350, false)).toBeGreaterThan(0);
    expect(frostGrown(350, false)).toBeLessThan(1);
    expect(frostGrown(1_500, false)).toBe(1);
    expect(frostGrown(2_900, false)).toBeLessThan(1);
    expect(frostGrown(10_000, false)).toBeNull();
    expect(frostGrown(0, true)).toBe(1);
    expect(frostGrown(10_000, true)).toBeNull();
  });
});
