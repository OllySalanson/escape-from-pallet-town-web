import { describe, expect, it } from 'vitest';
import {
  PLACE_PLATE_MS,
  placePlateLine,
  raidClockView,
  weatherChipLine,
} from './raidHud';
import { WeatherId } from '../pokemon/battle/weather';

describe('the arrival plate', () => {
  it('names a place while arriving in it is news, and then gets out of the way', () => {
    expect(placePlateLine('OLD TOWN', PLACE_PLATE_MS)).toBe('OLD TOWN');
    expect(placePlateLine('OLD TOWN', 1)).toBe('OLD TOWN');
    expect(placePlateLine('OLD TOWN', 0)).toBeNull();
  });

  it('says nothing on a map that names no districts', () => {
    expect(placePlateLine(null, PLACE_PLATE_MS)).toBeNull();
  });

  it('is up long enough to read and short enough not to be furniture', () => {
    expect(PLACE_PLATE_MS).toBeGreaterThanOrEqual(2_000);
    expect(PLACE_PLATE_MS).toBeLessThanOrEqual(5_000);
  });
});

describe('the weather chip', () => {
  it('names the weather and nothing else', () => {
    expect(weatherChipLine(WeatherId.Rain)).toBe('RAIN');
    expect(weatherChipLine(WeatherId.HarshSunlight)).toBe('HARSH SUN');
    expect(weatherChipLine(WeatherId.Sandstorm)).toBe('SANDSTORM');
  });

  it('shows nothing where a place has no weather, which is most places', () => {
    expect(weatherChipLine(null)).toBeNull();
  });

  it('stays short enough to be a chip rather than a panel', () => {
    for (const weather of Object.values(WeatherId)) {
      expect(weatherChipLine(weather)!.length).toBeLessThanOrEqual('EXTRACT WITH YOUR HAUL'.length);
    }
  });
});

/**
 * The prize chip: the caption's memory, and the thing that makes leaving hard.
 *
 * A caption stops speaking the moment its subject scrolls off, which is exactly
 * the wrong moment for this one - the whole of greed is knowing a thing is back
 * there while the clock runs. The chip is what keeps asking.
 */
describe('the raid clock at twilight', () => {
  it('says DAWN for the morning twilight and DUSK for the evening', () => {
    expect(raidClockView(300_000, false, 0, false, 'dusk', true).label).toMatch(/^DAWN /);
    expect(raidClockView(300_000, false, 0, false, 'dusk').label).toMatch(/^DUSK /);
  });
});
