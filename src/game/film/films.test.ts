import { describe, expect, it } from 'vitest';
import { SOUND_EFFECTS } from '../audio/soundEffects';
import { checkFilm, FILM_ARMING_MS, FILM_CAP_MS, FilmPlayback, type Film, type FilmSetting } from './film';
import { FILMS, type FilmId } from './films';
import { blank, ink } from './pixels';

const film = {
  lengthMs: 3000,
  sounds: [
    { atMs: 0, effect: 'confirm' },
    { atMs: 1000, effect: 'cancel' },
    { atMs: 2900, effect: 'confirm' },
  ],
  still: { atMs: 2000, holdMs: 1200 },
} as const;

describe('a film being shown', () => {
  it('sounds each of its sounds once, as its moment goes by, and is over at its length', () => {
    const showing = new FilmPlayback(film);
    const heard = (ms: number) => showing.advance(ms).map(({ effect }) => effect);
    expect(heard(16)).toEqual(['confirm']);
    expect(heard(900)).toEqual([]);
    expect(heard(100)).toEqual(['cancel']);
    expect(showing.finished).toBe(false);
    expect(heard(1984)).toEqual(['confirm']);
    expect(showing.finished).toBe(true);
    expect(showing.ms).toBe(3000);
    expect(showing.advance(16), 'and nothing after it').toEqual([]);
  });

  it('leaves out the sounds of a stretch a stopped machine never showed, rather than sounding them all at once', () => {
    const showing = new FilmPlayback(film);
    expect(showing.advance(2950)).toEqual([{ atMs: 2900, effect: 'confirm' }]);
  });

  it('is ended by a press at any moment but the one that started it', () => {
    const showing = new FilmPlayback(film);
    showing.advance(FILM_ARMING_MS - 1);
    expect(showing.skippable).toBe(false);
    expect(showing.skip()).toBe(false);
    showing.advance(1);
    expect(showing.skippable).toBe(true);
    expect(showing.skip()).toBe(true);
    expect(showing.skippable, 'over already').toBe(false);
    expect(showing.finished).toBe(true);
    expect(showing.skip(), 'once').toBe(false);
  });

  it('is one held frame, in silence, for a player who has asked for less movement', () => {
    const showing = new FilmPlayback(film, true);
    expect(showing.advance(16)).toEqual([]);
    expect(showing.ms).toBe(2000);
    showing.advance(1000);
    expect(showing.ms).toBe(2000);
    expect(showing.finished).toBe(false);
    showing.advance(184);
    expect(showing.finished).toBe(true);
  });
});

describe('the rules a film is held to', () => {
  const good = { ...film, id: 'good', needs: [], words: ['PIKACHU!'], endsIn: 'black' } as const;

  it('passes a good one, and names what is wrong with a bad one', () => {
    expect(checkFilm(good)).toEqual([]);
    expect(checkFilm({ ...good, lengthMs: FILM_CAP_MS + 1 })).toHaveLength(1);
    expect(checkFilm({ ...good, sounds: [{ atMs: 3000, effect: 'confirm' }] })).toHaveLength(1);
    expect(checkFilm({ ...good, sounds: [...film.sounds].reverse() }).length).toBeGreaterThan(0);
    expect(checkFilm({ ...good, still: { atMs: 3001, holdMs: 1000 } })).toHaveLength(1);
    expect(checkFilm({ ...good, still: { atMs: 2000, holdMs: FILM_ARMING_MS + 100 } }), 'a SKIP nobody could read').toHaveLength(1);
    expect(checkFilm({ ...good, words: ['Grab it back!'] })).toHaveLength(1);
    expect(checkFilm({ ...good, sounds: [{ atMs: 0, effect: 'cry' }] })).toHaveLength(1);
    expect(checkFilm({ ...good, sounds: [{ atMs: 0, effect: 'cry', species: 25 }] })).toEqual([]);
  });
});

/** Any picture a film asks for, blank: the drawing over it is what is being asked about. */
const sheet: FilmSetting['sheet'] = (wanted) => (wanted.kind === 'icon' ? blank(16, 16) : blank(64, 128));
/** The stage on a laptop, on a tall phone and a short one, and the smallest there is. */
const STAGES = [[400, 240], [360, 464], [374, 282], [320, 240]] as const;

describe.each(Object.entries(FILMS) as [FilmId, Film<never>][])('the film %s', (id, shown) => {
  it('keeps every rule', () => {
    expect(shown.id).toBe(id);
    expect(checkFilm(shown)).toEqual([]);
    expect(shown.sounds.filter(({ effect }) => !(effect in SOUND_EFFECTS))).toEqual([]);
  });

  it.each(STAGES)('paints every pixel of a %ix%i stage, the same way whatever was painted before it', (width, height) => {
    const paint = shown.open({ width, height, sheet }, undefined as never);
    const times = [0, 0.13, 0.37, 0.5, 0.71, 0.88, 1].map((share) => Math.round(share * shown.lengthMs));
    const first = times.map((ms) => {
      // A frame that left a hole would show the one before it through it.
      const screen = blank(width, height);
      paint(screen, ms);
      expect(screen.data.indexOf(0), `${ms}ms`).toBe(-1);
      return screen.data;
    });
    const again = blank(width, height, ink('#ff00ff'));
    [...times].reverse().forEach((ms, index) => {
      paint(again, ms);
      expect(Buffer.from(again.data.buffer).equals(Buffer.from(first[times.length - 1 - index].buffer)), `${ms}ms, painted backwards`).toBe(true);
    });
  });
});
