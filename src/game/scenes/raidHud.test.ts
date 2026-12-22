import { describe, expect, it } from 'vitest';
import {
  PLACE_PLATE_MS,
  placePlate,
  raidClockView,
  raidDawn,
  raidLight,
  rivalAceView,
  weatherChipLine,
} from './raidHud';
import { raidConditions } from '../world/secrets';
import { WeatherId } from '../pokemon/battle/weather';
import { PLACE_BOARD_SLIDE_MS } from '../ui/placeBoard';

describe('the arrival plate', () => {
  it('names a place while arriving in it is news, and then gets out of the way', () => {
    expect(placePlate('OLD TOWN', PLACE_PLATE_MS)?.name).toBe('OLD TOWN');
    expect(placePlate('OLD TOWN', PLACE_PLATE_MS / 2)?.name).toBe('OLD TOWN');
    expect(placePlate('OLD TOWN', 0)).toBeNull();
  });

  it('drops in on the harbour\'s map-name board, rests, and goes back up before its time is out', () => {
    // The same board, moving the same way, as THE HARBOUR names its parts on (`ui/placeBoard.ts`).
    expect(placePlate('OLD TOWN', PLACE_PLATE_MS)?.drop).toBe(0);
    expect(placePlate('OLD TOWN', PLACE_PLATE_MS - PLACE_BOARD_SLIDE_MS / 2)?.drop).toBeCloseTo(0.5);
    expect(placePlate('OLD TOWN', PLACE_PLATE_MS / 2)?.drop).toBe(1);
    expect(placePlate('OLD TOWN', PLACE_BOARD_SLIDE_MS / 2)?.drop).toBeCloseTo(0.5);
    expect(placePlate('OLD TOWN', 1)?.drop).toBeLessThan(0.01);
  });

  it('says nothing on a map that names no districts', () => {
    expect(placePlate(null, PLACE_PLATE_MS)).toBeNull();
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

  // Jo's first raid of the 12 Dec usability test left at dawn and ran past
  // 7 am, and the chip, asking the clock every frame, turned to DUSK.
  it('takes the dawn from the raid as it deployed, however late the raid runs', () => {
    const leftAtDawn = { night: false, conditions: raidConditions(new Date(2026, 11, 12, 6, 58), [], [], false, []) };
    expect(raidDawn(leftAtDawn)).toBe(true);
    expect(raidClockView(300_000, false, 0, false, raidLight(leftAtDawn), raidDawn(leftAtDawn)).label).toMatch(/^DAWN /);
    expect(raidDawn({ conditions: raidConditions(new Date(2026, 11, 12, 19, 30), [], [], false, []) })).toBe(false);
    // A raid written down before the dawn was is the evening's, as the chip always said at night.
    expect(raidDawn(undefined)).toBe(false);
  });
});

describe("BLUE's starter by the clock", () => {
  const ace = (overrides: Partial<Parameters<typeof rivalAceView>[0]> = {}) =>
    rivalAceView({ starter: 'charmander', shown: true, tone: 'calm', cameAndWent: false, ...overrides });

  it('stands there only once BLUE has said it comes, and only for a starter the game can draw', () => {
    expect(ace()?.species).toBe('charmander');
    expect(ace({ shown: false })).toBeNull();
    expect(ace({ starter: undefined })).toBeNull();
    expect(ace({ starter: 'missingno' })).toBeNull();
  });

  it('frets faster as the clock runs down, and hops only once it has come at 0:00', () => {
    const paces = (['calm', 'caution', 'urgent', 'enraged'] as const).map((tone) => ace({ tone })!);
    paces.slice(1).forEach((pace, index) => expect(pace.frameMs).toBeLessThan(paces[index].frameMs));
    expect(paces.map((pace) => pace.hops)).toEqual([false, false, false, true]);
    expect(paces.map((pace) => pace.tone)).toEqual(['calm', 'caution', 'urgent', 'enraged']);
  });

  it('goes once it has come and been beaten', () => {
    expect(ace({ tone: 'enraged', cameAndWent: true })).toBeNull();
  });
});
