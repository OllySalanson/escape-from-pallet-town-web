import { describe, expect, it } from 'vitest';
import { SOUND_EFFECTS } from '../audio/soundEffects';
import type { Errand } from '../hub/errands';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { checkFilm, FILM_ARMING_MS, FILM_CAP_MS, FilmPlayback, musicAt, type Film, type FilmMusic, type FilmSetting } from './film';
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

  it('can be shown in part: one stretch of it straight into the next, and only what is heard in them', () => {
    const showing = new FilmPlayback(film, false, [[500, 1100], [2800, 3000]]);
    expect(showing.ms).toBe(500);
    expect(showing.advance(400)).toEqual([]);
    expect(showing.ms).toBe(900);
    expect(showing.advance(150)).toEqual([{ atMs: 1000, effect: 'cancel' }]);
    expect(showing.advance(100)).toEqual([]);
    expect(showing.ms, 'the second of them, fifty in').toBe(2850);
    expect(showing.advance(50)).toEqual([{ atMs: 2900, effect: 'confirm' }]);
    expect(showing.finished).toBe(false);
    showing.advance(100);
    expect([showing.finished, showing.ms]).toEqual([true, 3000]);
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

describe('a piece of town coming home, for the fourteenth time', () => {
  /** What is shown of it to a save with this much home and awake. */
  const shownOf = (home: readonly Errand['id'][], lifted: number, filmsSeen: readonly FilmId[] = []) => {
    const progress = {
      ...DEFAULT_RAID_PROGRESS,
      cloudLifted: lifted,
      cloudEarned: lifted + 1,
      filmsSeen: [...filmsSeen],
      errands: home.map((id) => ({ id, status: 'completed' as const, found: 1, lossesHeard: 0 })),
    };
    return FILMS.homecoming.cut!({ bank: lifted, progress, player: 'player' });
  };
  const lasts = (stretches: readonly (readonly [number, number])[]): number => stretches.reduce((sum, [from, to]) => sum + to - from, 0);
  /** From the blow to the ship gone down out of the picture. */
  const showsTheShip = (stretches: readonly (readonly [number, number])[]): boolean => stretches.some(([from, to]) => from < 2300 && to > 1860);
  const lightsComeOn = [2720, FILMS.homecoming.lengthMs];
  const showsTheLights = (stretches: readonly (readonly [number, number])[]): boolean => stretches.some(([from, to]) => from <= lightsComeOn[0] && to === lightsComeOn[1]);

  // The judge of the first ten minutes, 22 Dec 2026: the same 4.4 seconds four times in five minutes.
  it('is whole the first time, and cuts to the blow every time after it, with the lights whole', () => {
    expect(shownOf(['medicine-bag'], 0)).toEqual([[0, FILMS.homecoming.lengthMs]]);
    const again = shownOf(['medicine-bag', 'bolthole-key'], 1);
    expect(lasts(again)).toBeLessThan(3000);
    expect([showsTheShip(again), showsTheLights(again)]).toEqual([true, true]);
  });

  it('leaves the ship out when the film of whoever sent them comes next, and has it back once that has been seen', () => {
    const next = shownOf(['medicine-bag', 'bolthole-key', 'oaks-parcel'], 2);
    expect([showsTheShip(next), showsTheLights(next)]).toEqual([false, true]);
    expect(showsTheShip(shownOf(['medicine-bag', 'bolthole-key', 'oaks-parcel'], 2, ['boss']))).toBe(true);
  });

  it('cuts between moments of the film, in order, and says SKIP for long enough to read or not at all', () => {
    for (const stretches of [shownOf(['medicine-bag'], 0), shownOf(['medicine-bag', 'bolthole-key'], 1), shownOf(['oaks-parcel'], 2)]) {
      const edges = stretches.flat();
      expect(edges).toEqual([...edges].sort((a, b) => a - b));
      expect(edges[edges.length - 1]).toBe(FILMS.homecoming.lengthMs);
      expect(lasts(stretches)).toBeGreaterThan(FILM_ARMING_MS + 600);
    }
  });
});

describe('the music of a film', () => {
  const musicOf = (id: FilmId): readonly FilmMusic[] => (FILMS[id].music as ((told?: never) => readonly FilmMusic[]) | undefined)?.() ?? [];

  it('changes in order, inside the film', () => {
    for (const id of Object.keys(FILMS) as FilmId[]) {
      const times = musicOf(id).map(({ atMs }) => atMs);
      expect(times, id).toEqual([...times].sort((a, b) => a - b));
      expect(times.every((atMs) => atMs >= 0 && atMs < FILMS[id].lengthMs), id).toBe(true);
    }
  });

  it("leaves the title's own tune playing until the first of TEAM PLANET lands on it", () => {
    const music = musicOf('robbery');
    const [first] = FILMS.robbery.sounds.filter(({ effect }) => effect === 'landThud');
    expect(musicAt(music, first.atMs - 1)).toBeUndefined();
    expect(musicAt(music, first.atMs)?.theme).toBe('robbery');
  });

  it('is quiet before the finger snap, and brings a player home with one more in the tune', () => {
    const [snap] = FILMS.turn.sounds.filter(({ effect }) => effect === 'fingerSnap');
    expect(musicAt(musicOf('turn'), snap.atMs)?.theme).toBeNull();
    const home = FILMS.homecoming.music!({ bank: 6 } as never);
    expect(home.at(-1)).toMatchObject({ theme: 'home', state: { home: 7 } });
  });
});
