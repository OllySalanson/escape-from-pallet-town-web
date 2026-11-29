import { describe, expect, it } from 'vitest';
import { Pokemon } from '../pokemon';
import { CHARMANDER, PIDGEY } from '../pokemon/species';
import { DEFAULT_HUNTER_TUNING, hunterIntelFor } from '../world/hunter';
import {
  HUNTER_ALERT_DISTANCE,
  PLACE_PLATE_MS,
  hunterIntelLine,
  hunterRadioLines,
  placePlateLine,
  raidClockView,
  weatherChipLine,
} from './raidHud';
import { WeatherId } from '../pokemon/battle/weather';

const FAR = { searching: false, distance: null, direction: 'to the north' } as const;

/**
 * The hunter chip under the clock is gone (the captain, 28 Nov 2026), and
 * every fact it carried is Oak's to say on the radio (`hunterRadioLines`).
 */
describe('the hunter, on the radio', () => {
  it('says no hunter is on the trail on a raid from a base with no radio mast', () => {
    expect(hunterRadioLines(FAR)).toEqual(['No hunter is on your trail.']);
    expect(hunterRadioLines({ ...FAR, distance: HUNTER_ALERT_DISTANCE + 1 })).toEqual(['No hunter is on your trail.']);
  });

  it('says which way a near hunter is and how far, and how long an escape still holds', () => {
    expect(hunterRadioLines({ ...FAR, distance: 5, direction: 'to the north-west' })).toEqual([
      'The hunter is closing in, to the north-west, 5 steps away!',
    ]);
    expect(hunterRadioLines({ ...FAR, distance: 1, direction: 'to the east' })).toEqual([
      'The hunter is closing in, to the east, 1 step away!',
    ]);
    expect(hunterRadioLines({ ...FAR, searching: true, searchRemainingMs: 8_200 })).toEqual([
      'The hunter has lost you, for 9 more seconds.',
    ]);
  });

  it("says the enrage's hunter from wherever it is, so the last fifteen seconds read as a race", () => {
    expect(hunterRadioLines({ ...FAR, who: 'LORELEI', distance: 74, direction: 'to the west', enraged: true })).toEqual([
      'LORELEI is closing in, to the west, 74 steps away!',
    ]);
  });

  it("says when the patch's keeper heard a fight, and how long the grass still gives the player away", () => {
    expect(hunterRadioLines({ ...FAR, who: 'BRUNO', shout: 'heard' })).toEqual(['BRUNO heard that fight!']);
    expect(hunterRadioLines({ ...FAR, who: 'BRUNO', heardLeftMs: 58_000 })).toEqual([
      'The grass here still gives you away to BRUNO for 0:58.',
    ]);
    // A hunter in reach says where it is instead: that is the more urgent line.
    expect(hunterRadioLines({ ...FAR, who: 'BRUNO', heardLeftMs: 58_000, distance: 5, direction: 'to the north' })).toEqual([
      'BRUNO is closing in, to the north, 5 steps away!',
    ]);
  });

  it('names any rival hunting the raid, a new one as well as the old', () => {
    for (const who of ['MISTY', 'GIOVANNI']) {
      expect(hunterRadioLines({ ...FAR, who, searching: true, searchRemainingMs: 8_200 })).toEqual([
        `${who} has lost you, for 9 more seconds.`,
      ]);
    }
  });

  it('says who has picked up the trail as the hunter arrives or comes back, unless it has already been fled', () => {
    expect(hunterRadioLines({ ...FAR, who: 'BLUE', shout: 'arrived' })).toEqual(['BLUE is on your tail!']);
    expect(hunterRadioLines({ ...FAR, who: 'KOGA', shout: 'back', distance: 3, direction: 'to the east' })).toEqual(['KOGA is back!']);
    expect(hunterRadioLines({ ...FAR, who: 'BLUE', shout: 'arrived', searching: true, searchRemainingMs: 4_000 })).toEqual([
      'BLUE has lost you, for 4 more seconds.',
    ]);
  });

  it('says so when a hunter of the pack gives up on you, or a roof is between', () => {
    expect(hunterRadioLines({ ...FAR, who: 'MISTY', shout: 'lost' })).toEqual(['MISTY has lost you.']);
    expect(hunterRadioLines({ ...FAR, who: 'MISTY', offTheScent: true, distance: 2 })).toEqual([
      'MISTY is off your scent while you are under this roof.',
    ]);
  });
});

describe('the radio mast', () => {
  // The mast reads the hunter against the party being carried, because the
  // hunter mirrors it: one Pokemon to one, each a rung below the one it answers.
  const party = [new Pokemon(CHARMANDER, 12)];

  it('names the team that is coming and when the next one lands', () => {
    const intel = hunterIntelFor(75_000, 300_000, false, DEFAULT_HUNTER_TUNING, party);

    expect(intel).toEqual({ level: 8, teamSize: 1, next: { level: 9, teamSize: 1, inMs: 45_000 } });
    expect(hunterRadioLines({ ...FAR, who: 'BLUE', intel })).toEqual([
      'The radio mast hears BLUE with 1 Pokémon leading at Lv 8. Their next team is 1 Pokémon leading at Lv 9, in 0:45.',
    ]);
    expect(hunterIntelLine(intel)).toBe('Lv 9 ×1 IN 0:45');
  });

  it('follows a contact warning instead of replacing it', () => {
    const intel = hunterIntelFor(130_000, 300_000, false, DEFAULT_HUNTER_TUNING, party);

    expect(hunterRadioLines({ ...FAR, distance: 3, direction: 'to the east', intel })).toEqual([
      'The hunter is closing in, to the east, 3 steps away! The radio mast hears the hunter with 1 Pokémon leading at Lv 9. Their next team is 1 Pokémon leading at Lv 10, in 0:50.',
    ]);
  });

  it('counts a team of one for every Pokemon carried', () => {
    const three = [...party, new Pokemon(PIDGEY, 8), new Pokemon(PIDGEY, 7)];
    expect(hunterIntelFor(75_000, 300_000, false, DEFAULT_HUNTER_TUNING, three)).toMatchObject({
      level: 8,
      teamSize: 3,
    });
  });

  it('names the last scheduled rung, and then the enrage', () => {
    expect(hunterIntelFor(200_000, 300_000, false, DEFAULT_HUNTER_TUNING, party).next).toEqual({
      level: 11,
      teamSize: 1,
      inMs: 40_000,
    });
  });

  it('counts down to the enrage once the last scheduled team has landed', () => {
    const intel = hunterIntelFor(250_000, 300_000, false, DEFAULT_HUNTER_TUNING, party);

    expect(intel.next).toEqual({ level: 15, teamSize: 1, inMs: 50_000 });
    expect(hunterIntelLine(intel)).toBe('Lv 15 ×1 IN 0:50');
  });

  it('reports the enrage next on a raid recovery has shortened past a later team', () => {
    // Booked recovery can halve the clock, and then the third rung never starts.
    const intel = hunterIntelFor(130_000, 150_000, false, DEFAULT_HUNTER_TUNING, party);

    expect(intel.level).toBe(9);
    expect(intel.next).toEqual({ level: 15, teamSize: 1, inMs: 20_000 });
  });

  it('has nothing further to announce once the raid is enraged', () => {
    const intel = hunterIntelFor(300_000, 300_000, true, DEFAULT_HUNTER_TUNING, party);

    expect(intel).toEqual({ level: 15, teamSize: 1, next: null });
    expect(hunterIntelLine(intel)).toBe('FINAL TEAM');
    expect(hunterRadioLines({ ...FAR, who: 'BLUE', intel })[0]).toMatch(/That is their final team\.$/);
  });

  it('reports the team a shifted tuning will actually field', () => {
    const tuning = { ...DEFAULT_HUNTER_TUNING, teamTierOffset: 1 };
    const intel = hunterIntelFor(0, 300_000, false, tuning, party);

    expect(intel.level).toBe(9);
    expect(intel.next).toEqual({ level: 10, teamSize: 1, inMs: 120_000 });
  });
});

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
