import { describe, expect, it } from 'vitest';
import type { AudioTheme, MusicStyle } from '../AudioManager';
import { INSTRUMENTS } from './instruments';
import { tuneFor } from './musicBox';
import { loopSeconds, partGains } from './score';
import { TOWN_PIECES } from './tunes/home';

const THEMES: Readonly<Record<AudioTheme, true>> = {
  title: true, robbery: true, teamPlanet: true, home: true, raid: true, fight: true, hunterFight: true, gettingOut: true, losing: true, ending: true,
};
const every = (['A', 'B'] as const).flatMap((style) => (Object.keys(THEMES) as AudioTheme[]).map((theme) => ({ style, theme, tune: tuneFor(theme, style) })));

describe('the tunes', () => {
  it('are a minute or more before anything comes round again, every one in both ways of writing them', () => {
    for (const { style, theme, tune } of every) {
      expect(loopSeconds(tune), `${style} ${theme}`).toBeGreaterThanOrEqual(60);
    }
  });

  it('are never shrill: nothing in one is written higher than the A at 1760 Hz', () => {
    for (const { style, theme, tune } of every) {
      const top = Math.max(...tune.notes.filter(({ part }) => !INSTRUMENTS[tune.parts[part].instrument].drum).map(({ midi }) => midi));
      expect(top, `${style} ${theme}`).toBeLessThanOrEqual(93);
    }
  });

  it('are the same tune asked for twice, so a door never starts one again', () => {
    expect(tuneFor('home', 'B')).toBe(tuneFor('home', 'B'));
  });

  it.each(['A', 'B'] satisfies MusicStyle[])('end the story in %s with everybody in the town playing, from the first bar', (style) => {
    const [home, ending] = [tuneFor('home', style), tuneFor('ending', style)];
    expect(ending.id).not.toBe(home.id);
    expect(ending.comesBack).toBe('at the top');
    expect(partGains(ending, {})).toEqual(partGains(home, { home: TOWN_PIECES }));
    expect(ending.notes).toEqual(home.notes);
  });

  it('let another player in with every piece of the town that comes home', () => {
    const home = tuneFor('home', 'B');
    const playing = (pieces: number): number => new Set(home.parts.filter((_, index) => partGains(home, { home: pieces })[index] > 0).map(({ layer }) => layer)).size;
    expect(playing(0)).toBeLessThan(playing(7));
    expect(playing(7)).toBeLessThan(playing(TOWN_PIECES));
  });
});
