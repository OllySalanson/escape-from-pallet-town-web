import type { AudioTheme } from '../audio/AudioManager';
import type { TuneState } from '../audio/music/score';
import type { SoundEffectName } from '../audio/soundEffects';
import type { Picture } from './pixels';

/**
 * A film: one of the few moments where the game stops being a map and becomes
 * a picture.
 *
 * The captain, 22 Dec 2026, on the first one: "Wow, the animations are really
 * good ... keep repetitively going over this and seeing where we can introduce
 * animations". And before it, on 1 Nov, that the way into a first raid had "too
 * many barriers to entry". So the rules every one of them is held to
 * (`checkFilm`, and `films.test.ts` over all of them):
 *
 * - **any key or tap ends it, at once** (`FilmPlayback.skip`), and it goes on to
 *   where it was going anyway - but not in its first second and a half, so the
 *   press that started it never does, nor its double (`FILM_ARMING_MS`);
 * - **it plays once a save** (`SaveManager.filmHasBeenSeen`), and is over in
 *   `FILM_CAP_MS`;
 * - **it is a moment of the story or a reward, never a lesson** (the captain,
 *   22 Dec 2026, of four little teaching films: "I don't like them");
 * - TEAM PLANET's colour is gold, and red is TEAM ROCKET's.
 *
 * Where `cutscene/cutscene.ts` moves the raid's own figures about on the raid's
 * own map, a film is painted: every frame is worked out from the time alone and
 * nothing else, so a slow phone drops frames and never drops behind its sounds,
 * and any moment of any film can be drawn and looked at by itself
 * (`tools/film/frames.mts`). `scenes/FilmScene.ts` plays one.
 *
 * Phaser-free.
 */

/** The longest a film may be. */
export const FILM_CAP_MS = 15_000;
/** And the longest the one at the end of the story may be, credits and all. */
export const FINALE_CAP_MS = 23_000;
/**
 * How long a film takes no press for once it starts: the press that started it
 * has its double behind it, and a hand that has not looked up yet. At a quarter
 * of a second a double click on NEW GAME was the whole robbery gone, for good
 * (22 Dec 2026). SKIP is said from this moment and not before.
 */
export const FILM_ARMING_MS = 1_500;
/** The least time worth saying SKIP for. */
const SKIP_READ_MS = 600;

/** What a film asks for by what it is; the game finds it among its textures, and the tool among its files. */
export type FilmSheet =
  | { readonly kind: 'icon'; readonly name: string }
  | { readonly kind: 'person'; readonly design: string }
  | { readonly kind: 'follower'; readonly species: string }
  | { readonly kind: 'tiles'; readonly textureKey: string }
  /** TEAM PLANET's scarecrows, and GARDENER IVY's (`base/ivysScarecrow.ts`). */
  | { readonly kind: 'scarecrows' }
  /** The DAY-CARE MAN's feed sack, tied and open (`world/planetTug.ts`). */
  | { readonly kind: 'feed-sack' }
  /** The player, in whatever they are wearing: the texture the game is drawing them from (`look/lookTexture.ts`). */
  | { readonly kind: 'player'; readonly textureKey: string };

/** What a film is made from, and for whom. */
export interface FilmSetting {
  readonly width: number;
  readonly height: number;
  readonly sheet: (sheet: FilmSheet) => Picture;
}

/** Paints the whole of one frame: `ms` in, from nothing. */
export type FilmPainter = (screen: Picture, ms: number) => void;

/**
 * A part of a film that takes a phone a while to get ready, got ready a little
 * at a time while the part before it plays: a step to a frame, by the film that
 * has it (`prepare`), and whatever is left of it the moment it is wanted.
 */
export interface Shot {
  readonly paint: FilmPainter;
  readonly prepare: () => void;
}

export function shotInSteps(steps: Generator<void, FilmPainter>): Shot {
  let painter: FilmPainter | undefined;
  const prepare = (): void => {
    if (!painter) {
      const next = steps.next();
      painter = next.done ? next.value : undefined;
    }
  };
  return {
    prepare,
    paint: (screen, ms) => {
      while (!painter) {
        prepare();
      }
      painter(screen, ms);
    },
  };
}

export interface FilmSound {
  readonly atMs: number;
  readonly effect: SoundEffectName;
  /** Whose, for a cry. */
  readonly species?: number;
}

/** What the music does from a moment of a film on: whose tune it is, or nobody's. */
export interface FilmMusic {
  readonly atMs: number;
  readonly theme: AudioTheme | null;
  readonly state?: TuneState;
}

/** What is playing at a moment of a film, or undefined before it has had its say: whatever came in with it goes on. */
export const musicAt = (music: readonly FilmMusic[], ms: number): FilmMusic | undefined => music.findLast(({ atMs }) => atMs <= ms);

/** From one moment of a film to another. */
export type Stretch = readonly [fromMs: number, toMs: number];

/** What a film can leave on the screen for the game to come back up out of, and its colour. */
export const COMES_BACK_FROM = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  /** The light of a town with its lamps lit. */
  evening: [226, 160, 96],
} as const satisfies Record<string, readonly [number, number, number]>;
export type FilmEnd = keyof typeof COMES_BACK_FROM;

export interface Film<Told = undefined> {
  readonly id: string;
  readonly lengthMs: number;
  /** The stretches of it that are shown, in order, for one that is seen more than once. Not given, it is shown whole. */
  readonly cut?: (told: Told) => readonly Stretch[];
  /** The end of the story, which is let run on to its credits. */
  readonly finale?: true;
  readonly sounds: readonly FilmSound[];
  /** The music, in the order it changes; one with none leaves it as it finds it. Heard only with the music on. */
  readonly music?: (told: Told) => readonly FilmMusic[];
  /** Every picture it asks for: a film whose pictures have not come is not waited for (`filmIsReady`). */
  readonly needs: readonly FilmSheet[];
  /** Every word said or shown in it, so they can be read without watching it. */
  readonly words: readonly string[];
  /** What its last frame is, for the game to come back up out of. */
  readonly endsIn: FilmEnd | 'picture';
  /** The one frame a player who has asked for less movement is shown instead, and for how long. */
  readonly still: { readonly atMs: number; readonly holdMs: number };
  /** Gets its pictures ready, once, for a screen this size. `told` is what it is about: this save's own things. */
  readonly open: (setting: FilmSetting, told: Told) => FilmPainter;
}

/** What is wrong with a film, in words; nothing for a good one. */
export function checkFilm(film: Omit<Film, 'open' | 'music' | 'cut'>): readonly string[] {
  const wrong: string[] = [];
  const cap = film.finale ? FINALE_CAP_MS : FILM_CAP_MS;
  if (film.lengthMs <= 0 || film.lengthMs > cap) {
    wrong.push(`${film.id} is ${film.lengthMs}ms long, and it is to be over in ${cap}ms`);
  }
  if (film.still.atMs < 0 || film.still.atMs > film.lengthMs) {
    wrong.push(`${film.id}'s still is not one of its own frames`);
  }
  if (film.still.holdMs > FILM_ARMING_MS && film.still.holdMs < FILM_ARMING_MS + SKIP_READ_MS) {
    wrong.push(`${film.id}'s still says SKIP for ${film.still.holdMs - FILM_ARMING_MS}ms, which nobody can read`);
  }
  film.sounds.forEach(({ atMs, effect }, index) => {
    if (atMs < 0 || atMs >= film.lengthMs) {
      wrong.push(`${film.id} sounds ${effect} at ${atMs}ms, when it is not playing`);
    }
    if (index > 0 && atMs < film.sounds[index - 1].atMs) {
      wrong.push(`${film.id}'s sounds are out of order at ${atMs}ms`);
    }
  });
  if (film.sounds.some(({ effect, species }) => (effect === 'cry') !== (species !== undefined))) {
    wrong.push(`${film.id} has a cry that is nobody's, or a Pokemon named for a sound that is not one`);
  }
  if (film.words.some((line) => /grab it back/i.test(line))) {
    wrong.push(`${film.id} says "Grab it back", which the captain has thrown out`);
  }
  return wrong;
}

/** A frame this late has missed its sound: a machine that stopped for a second would sound them all at once. */
const TOO_LATE_MS = 400;

/** One showing of a film: how far in it is, what to sound, and when it is over. */
export class FilmPlayback {
  private readonly film: Pick<Film, 'lengthMs' | 'sounds' | 'still'>;
  private readonly stillOnly: boolean;
  private readonly stretches: readonly Stretch[];
  /** How long the whole showing is, and what is heard in it and when, on its own clock. */
  private readonly lasts: number;
  private readonly sounds: readonly { readonly at: number; readonly sound: FilmSound }[];
  private elapsed = 0;
  private sounded = 0;
  private over = false;

  public constructor(film: Pick<Film, 'lengthMs' | 'sounds' | 'still'>, stillOnly = false, stretches: readonly Stretch[] = [[0, film.lengthMs]]) {
    this.film = film;
    this.stillOnly = stillOnly;
    this.stretches = stretches;
    let gone = 0;
    this.sounds = stretches.flatMap(([from, to]) => {
      const began = gone;
      gone += to - from;
      return film.sounds.filter(({ atMs }) => atMs >= from && atMs < to).map((sound) => ({ at: began + sound.atMs - from, sound }));
    });
    this.lasts = gone;
  }

  /** The moment of the film on the screen. */
  public get ms(): number {
    if (this.stillOnly) {
      return this.film.still.atMs;
    }
    let left = this.elapsed;
    for (const [from, to] of this.stretches) {
      if (left < to - from) {
        return from + left;
      }
      left -= to - from;
    }
    return this.stretches[this.stretches.length - 1][1];
  }

  public get finished(): boolean {
    return this.over;
  }

  /** Lets `deltaMs` go by, and says what is to be heard in it. */
  public advance(deltaMs: number): readonly FilmSound[] {
    if (this.over) {
      return [];
    }
    this.elapsed += Math.max(0, deltaMs);
    if (this.elapsed >= (this.stillOnly ? this.film.still.holdMs : this.lasts)) {
      this.over = true;
    }
    if (this.stillOnly) {
      return [];
    }
    const heard: FilmSound[] = [];
    while (this.sounded < this.sounds.length && this.sounds[this.sounded].at <= this.elapsed) {
      const { at, sound } = this.sounds[this.sounded];
      if (this.elapsed - at <= TOO_LATE_MS) {
        heard.push(sound);
      }
      this.sounded += 1;
    }
    return heard;
  }

  /** Whether a press would end it now: what SKIP is on the screen for. */
  public get skippable(): boolean {
    return !this.over && this.elapsed >= FILM_ARMING_MS;
  }

  /** Any key or a tap: over, unless it has only just started. Whether it was. */
  public skip(): boolean {
    if (!this.skippable) {
      return false;
    }
    this.over = true;
    return true;
  }
}
