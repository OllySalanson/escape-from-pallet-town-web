import { describe, expect, it } from 'vitest';
import { GREYSTONE_VALE } from '../../../tools/mapcraft/worlds/greystoneVale/plan';
import { ladderErrand } from '../world/missionWalk';
import { standoffTrainerId } from '../world/planetStandoff';
import { SPYGLASS_SIGHTS, WENT_OVER, sawThemGoOver, spyglassLines } from './spyglass';

/** Every name in the vale's plan, wherever it is, with the `reach` brief of the place that carries it. */
function namedInPlan(): Map<string, string> {
  const found = new Map<string, string>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if (typeof record.name === 'string') {
        found.set(record.name, JSON.stringify(record.reach ?? ''));
      }
      Object.values(record).forEach(walk);
    }
  };
  walk(GREYSTONE_VALE);
  return found;
}

describe('the captain\'s spyglass', () => {
  it('shows, after dark, every far place the vale plans as hard to reach - each one a place the plan names', () => {
    const plan = namedInPlan();
    const shown = SPYGLASS_SIGHTS.night.map((sight) => sight.place);
    for (const place of shown) {
      expect([place, plan.has(place ?? '')]).toEqual([place, true]);
      expect([place, (plan.get(place ?? '') ?? '').length > 2]).toEqual([place, true]);
    }
    expect(new Set(shown).size).toBe(shown.length);
  });

  it('lends the glass once and then goes round the sights for the hour, in order', () => {
    expect(spyglassLines('night', 0)[0]).toContain('have a look through my glass');
    expect(spyglassLines('night', 1)[0]).toContain('Another look');
    expect(spyglassLines('night', 0)[1]).toBe(SPYGLASS_SIGHTS.night[0].line);
    expect(spyglassLines('night', SPYGLASS_SIGHTS.night.length)[1]).toBe(SPYGLASS_SIGHTS.night[0].line);
    expect(spyglassLines('day', 1)[1]).toBe(SPYGLASS_SIGHTS.day[1].line);
  });

  it('tells a player by day to come back after dark', () => {
    expect(SPYGLASS_SIGHTS.day.some((sight) => sight.line.includes('after dark'))).toBe(true);
  });
});

/** The morning's twilight is the lights going out: "wait for full dark" at six in the morning waited for nothing. */
describe("the captain's glass at dawn", () => {
  it('says the sun is coming up, and never to wait for the dark', () => {
    const dawn = [0, 1].map((look) => spyglassLines('dusk', look, true)[1]);
    expect(dawn[0]).toContain('coming up');
    expect(dawn.join(' ')).not.toMatch(/wait for full dark|going down/i);
    expect(spyglassLines('dusk', 1)[1]).toContain('Wait for full dark');
  });

  it('has the captain see who went over, for as long as his bell is the last thing home (22 Dec 2026)', () => {
    expect(ladderErrand(11).id).toBe('ships-bell');
    const beaten = ['planet-brocks-crate', standoffTrainerId('ships-bell')];
    expect([10, 11, 12].map((home) => sawThemGoOver(home, beaten))).toEqual([false, true, false]);
    // Walked round, they never went anywhere with it.
    expect(sawThemGoOver(11, ['planet-brocks-crate'])).toBe(false);
    expect(sawThemGoOver(11)).toBe(false);
    expect(spyglassLines('day', 0, false, true)).toEqual([spyglassLines('day', 0)[0], WENT_OVER]);
  });
});
