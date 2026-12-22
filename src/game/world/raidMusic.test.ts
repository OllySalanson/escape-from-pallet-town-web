import { beforeEach, describe, expect, it, vi } from 'vitest';

const heard = vi.hoisted(() => [] as string[]);
vi.mock('../audio/AudioManager', () => ({
  audioManager: {
    startTheme: (theme: string, state: object) => void heard.push(`${theme} ${JSON.stringify(state)}`),
    setThemeState: (state: object) => void heard.push(JSON.stringify(state)),
    stopTheme: (dead?: boolean) => void heard.push(dead ? 'dead' : 'nothing'),
  },
}));

import { INSTRUMENTS } from '../audio/music/instruments';
import { raidLayers, raidTune } from '../audio/music/tunes/raid';
import { RAID_CLOCK_CAUTION_MS, RAID_CLOCK_URGENT_MS } from '../scenes/raidHud';
import { standoffTrainerId, PLANET_STANDOFFS } from './planetStandoff';
import { LANDING_QUIET_MS, LIFT_QUIET_MS, clockDial, fightTheme, hunterDial, raidDials, raidMusic, type RaidHeard } from './raidMusic';

const quiet: RaidHeard = { remainingMs: 300_000, durationMs: 300_000, enraged: false, hunterSteps: null, planetAbout: false, carrying: false, heldUp: false, heardIt: false, hushed: false };
const tend = (raid: Partial<RaidHeard> = {}): void => raidMusic.tend(1000, () => ({ ...quiet, ...raid }));

beforeEach(() => {
  raidMusic.leave();
  heard.length = 0;
});

describe("the raid's music", () => {
  it('tightens as the clock runs, the last of it coming in with the warning and all there as the clock goes red', () => {
    const at = (remainingMs: number) => raidLayers({ clock: clockDial({ ...quiet, remainingMs }) });
    expect(at(300_000)).toMatchObject({ tick: 0, walk: 0, nerves: 0, last: 0, far: 1 });
    expect(at(150_000).tick).toBeGreaterThan(0);
    expect(at(RAID_CLOCK_CAUTION_MS)).toMatchObject({ tick: 1, walk: 1, last: 0 });
    expect(at(RAID_CLOCK_URGENT_MS).last).toBeCloseTo(1);
    expect(clockDial({ ...quiet, remainingMs: 200_000, enraged: true })).toBe(1);
    let before = -1;
    for (let left = 300_000; left >= 0; left -= 5000) {
      const dial = clockDial({ ...quiet, remainingMs: left });
      expect(dial).toBeGreaterThanOrEqual(before);
      before = dial;
    }
  });

  it('has nobody in it, then their footsteps, then them at your heels', () => {
    const steps = (away: number | null) => raidLayers({ hunter: hunterDial(away) });
    expect(steps(null)).toMatchObject({ steps: 0, heels: 0 });
    expect(steps(20)).toMatchObject({ steps: 1, heels: 0 });
    expect(steps(1)).toMatchObject({ steps: 1, heels: 1 });
  });

  it('leaves the fall to the wind and the landing to a look round, and then comes in from the quiet', () => {
    raidMusic.begin(true);
    raidMusic.landed();
    for (let ms = 0; ms < LANDING_QUIET_MS - 250; ms += 250) raidMusic.tend(250, () => quiet);
    expect(heard).toEqual([]);
    raidMusic.tend(250, () => quiet);
    expect(heard).toHaveLength(1);
    expect(heard[0]).toMatch(/^raid .*"clock":0,"hunter":0,/);
  });

  it('is nothing but drums once the clock is, and not a moment before', () => {
    const dials = (raid: Partial<RaidHeard>) => raidLayers(raidDials({ ...quiet, remainingMs: 200, carrying: true, planetAbout: true, hunterSteps: 2, ...raid }));
    const { last, left, drums, ...notes } = dials({ remainingMs: 0, enraged: true });
    expect([last, left]).toEqual([1, 1]);
    expect(drums).toBeGreaterThan(0);
    expect(Object.values(notes).every((layer) => layer === 0)).toBe(true);
    expect(dials({})).toMatchObject({ ground: 1, last: 1, left: 0, steps: 1, planet: 1 });
    const { parts } = raidTune();
    for (const part of parts) {
      expect(['last', 'left', 'drums'].includes(part.layer ?? ''), part.name).toBe(INSTRUMENTS[part.instrument].drum === true);
    }
  });

  it('only speaks when something has changed', () => {
    raidMusic.begin(false);
    tend();
    heard.length = 0;
    tend();
    tend();
    expect(heard).toEqual([]);
    tend({ hunterSteps: 3 });
    expect(heard).toHaveLength(1);
  });

  it("goes out for AGATHA's dark and comes back as it was", () => {
    raidMusic.begin(false);
    tend({ hunterSteps: 6 });
    heard.length = 0;
    tend({ hunterSteps: 6, hushed: true });
    tend({ hunterSteps: 5, hushed: true });
    expect(heard).toEqual(['nothing']);
    tend({ hunterSteps: 5 });
    expect(heard).toHaveLength(2);
    expect(heard[1]).toMatch(/^raid .*"hunter":0\./);
  });

  it('stops dead as what they came for is picked up, for a second or as long as it is held up', () => {
    raidMusic.begin(false);
    tend();
    heard.length = 0;
    raidMusic.lifted();
    expect(heard).toEqual(['dead']);
    const found = { carrying: true, heardIt: true };
    for (let ms = 0; ms < 3000; ms += 250) raidMusic.tend(250, () => ({ ...quiet, ...found, heldUp: true }));
    expect(heard).toEqual(['dead']);
    raidMusic.tend(250, () => ({ ...quiet, ...found }));
    expect(heard).toHaveLength(2);
    raidMusic.lifted();
    for (let ms = 0; ms < LIFT_QUIET_MS - 250; ms += 250) raidMusic.tend(250, () => ({ ...quiet, ...found }));
    expect(heard).toHaveLength(3);
    raidMusic.tend(250, () => ({ ...quiet, ...found }));
    expect(heard).toHaveLength(4);
    expect(heard[1]).toMatch(/^raid .*"hunter":0\.5.*"carry":1/);
  });

  it('goes home with its head down, and somebody coming till they have been and gone', () => {
    const open = raidLayers({ clock: 0.3 });
    const home = raidLayers({ clock: 0.3, carry: 1, hunter: hunterDial(null, true) });
    expect(home).toMatchObject({ far: 0, steps: 1, heels: 0 });
    expect(home.harp).toBeLessThan(open.harp);
    expect(home.walk).toBeGreaterThan(open.walk);
    expect(raidLayers({ hunter: hunterDial(null) }).steps).toBe(0);
  });

  it('comes back from a fight with the clock pressing as hard as it did', () => {
    raidMusic.begin(false);
    tend({ remainingMs: 90_000 });
    raidMusic.leave();
    heard.length = 0;
    tend({ remainingMs: 80_000 });
    expect(heard, 'the fight has it').toEqual([]);
    raidMusic.begin(false);
    expect(heard[0]).not.toBe('raid {}');
  });

  it('gives a hunter, TEAM PLANET and everybody else a tune each to fight to', () => {
    const planet = { id: standoffTrainerId(PLANET_STANDOFFS[0].errandId) } as never;
    expect(fightTheme({})).toBe('fight');
    expect(fightTheme({ trainer: { id: 'somebody' } as never })).toBe('fight');
    expect(fightTheme({ trainer: planet })).toBe('teamPlanet');
    expect(fightTheme({ trainer: { id: 'somebody' } as never, hunterBattle: true })).toBe('hunterFight');
  });
});
