import { describe, expect, it } from 'vitest';
import { countBelowPlate, resultCardWidth } from './minigameCards';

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

describe('the result card\'s width', () => {
  it('is 296 pixels while its keys line fits', () => {
    expect(resultCardWidth(400, 180)).toBe(296);
  });

  it('grows to hold a keys line too long for it, a 10-pixel margin each side', () => {
    // `[SPACE] race THE GRAND DERBY · [TAB] who plays · [ESC] leave` ran out at "ESC leav".
    expect(resultCardWidth(400, 301.5)).toBe(322);
  });

  it('never stands closer than 12 pixels to the screen\'s edge', () => {
    expect(resultCardWidth(400, 390)).toBe(376);
  });
});
