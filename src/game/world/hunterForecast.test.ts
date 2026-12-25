import { describe, expect, it } from 'vitest';
import { hunterForecastLine } from './hunterForecast';

const facts = { spawned: false, defeated: false, returnsForEnrage: true, rivalName: 'MISTY', msUntilSpawn: 42_500 };

describe("the ranger station's hunter forecast", () => {
  it('counts down to an arrival that is still to come', () => {
    expect(hunterForecastLine(facts)).toContain('in about 43s');
  });

  it('says the hunter is here once it is', () => {
    expect(hunterForecastLine({ ...facts, spawned: true, msUntilSpawn: -5_000 })).toContain('active in this area');
  });

  it('says a beaten hunter comes back for the enrage, never a countdown (playtest 45)', () => {
    const line = hunterForecastLine({ ...facts, spawned: true, defeated: true, msUntilSpawn: -60_000 });
    expect(line).toBe('HUNTER FORECAST: MISTY is beaten, but will be back if the clock runs out.');
    expect(line).not.toMatch(/\d+s\b/);
  });

  it('says the trail is gone once the hunter is beaten after the enrage', () => {
    const line = hunterForecastLine({
      ...facts,
      spawned: true,
      defeated: true,
      returnsForEnrage: false,
      msUntilSpawn: -60_000,
    });
    expect(line).toBe('HUNTER FORECAST: MISTY is beaten. Nobody else is on your trail this raid.');
  });

  // A reading of 25 Dec 2026: the radio counted down to hunters who had
  // been out on their patches for minutes, because it read the lone hunter's
  // state on a map a pack keeps.
  it('says a pack is out on its patches, and beaten only once all of them are', () => {
    const pack = { ...facts, onPatches: true };
    expect(hunterForecastLine(pack)).toBe('HUNTER FORECAST: hunters come out in about 43s. Waiting for a timed exit may cost you.');
    expect(hunterForecastLine({ ...pack, spawned: true })).toBe(
      'HUNTER FORECAST: hunters are out, each on a patch of its own. Keep out of their sight.',
    );
    const beaten = { ...pack, spawned: true, defeated: true };
    expect(hunterForecastLine(beaten)).toContain('one will be back if the clock runs out');
    expect(hunterForecastLine({ ...beaten, returnsForEnrage: false })).toContain('Nobody else is on your trail');
    for (const line of [hunterForecastLine(pack), hunterForecastLine({ ...pack, spawned: true }), hunterForecastLine(beaten)]) {
      expect(line).not.toContain('MISTY');
    }
  });

  /** Playtest 33: the radio promised a line of sight the hunter has never had. */
  it('states only rules the hunter keeps', () => {
    const active = hunterForecastLine({ ...facts, spawned: true, msUntilSpawn: -5_000 });
    expect(active).not.toMatch(/line of sight/i);
    expect(active).toContain('standing still will not hide you');
  });

  it('never reads nought seconds while an arrival that is due waits for its moment', () => {
    for (const msUntilSpawn of [0, -1, -90_000]) {
      const line = hunterForecastLine({ ...facts, msUntilSpawn });
      expect(line).not.toContain('0s');
      expect(line).toContain('any moment now');
    }
  });
});
