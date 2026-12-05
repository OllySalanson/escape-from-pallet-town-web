import { describe, expect, it } from 'vitest';
import { countBelowPlate } from './minigameCards';

describe('the countdown while the ready plate is up', () => {
  it('stands where its game puts it when the plate ends above that', () => {
    expect(countBelowPlate(176, 150, 18)).toBe(176);
  });

  it('stands just under the plate when the plate reaches past where its game puts it', () => {
    // A plate down to row 180 (its bar included) over a count planned at 176:
    // three clear pixels, then the count's top half.
    expect(countBelowPlate(176, 180, 18)).toBe(192);
    expect(countBelowPlate(176, 180, 18) - 18 / 2).toBeGreaterThan(180);
  });
});
