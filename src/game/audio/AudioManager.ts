import { clampVolume, musicGainAt, storedMusicVolume, storeMusicVolume } from '../settings/musicVolume';
import { CRY_GAIN, cryPlaybackRate, cryUrl, hasCry } from './cries';
import {
  ducksMusic,
  isCryEffect,
  SOUND_EFFECTS,
  soundEffectLength,
  type CryEffect,
  type SoundChannel,
  type SoundEffect,
  type SoundEffectName,
  type SoundTone,
} from './soundEffects';
import type { MusicPlayer } from './music/MusicPlayer';
import type { Tune, TuneState } from './music/score';

type AudioContextFactory = () => AudioContext | null;
/** Fetches a cry's file. A parameter so a test can hand over bytes without a network. */
type CryFetcher = (dexId: number) => Promise<ArrayBuffer>;

export interface PlayedSound {
  readonly name: SoundEffectName;
  /** AudioContext time, in seconds. */
  readonly at: number;
  /** Whose cry, for a cry. */
  readonly species?: number;
}

export interface PlayOptions {
  /** The National Dex number of the Pokemon whose cry this is. A cry needs one. */
  readonly species?: number;
  /**
   * How loud, as a share of the effect's own loudness (0 to 1): for the one
   * sound that swells with something, the Raid Arena's pit breathing louder
   * the nearer its rail somebody stands (`base/pitGlow.ts`). Left out, it is
   * as loud as it is written.
   */
  readonly loudness?: number;
  /** How high, as a share of what is written: for a sound made again and again that is never twice the same, a foot (`feel/ownFeet.ts`). */
  readonly pitch?: number;
  /** A blow on the player's own Pokemon: the same sound, felt harder in the hand (`feel/rumble.ts`). */
  readonly taken?: boolean;
}

/**
 * The channels a cry waits for rather than talking over. A cry is heard after
 * the ball's pop that lets the Pokemon out and after the fanfare that says it
 * was caught - FireRed's own order - and never on top of another cry: two
 * Pokemon sent out together cry one after the other.
 */
const CRY_WAITS_FOR: readonly SoundChannel[] = ['battle', 'fanfare', 'cry'];

/** One sounding effect: everything it scheduled, behind one gain so it can be cut as a unit. */
interface Voice {
  readonly channel: SoundChannel;
  readonly gain: GainNode;
  readonly sources: Set<AudioScheduledSourceNode>;
  readonly logged: PlayedSound;
  /** When it falls silent, in AudioContext seconds, if nothing cuts it first. */
  readonly endsAt: number;
  /** When the music may come back, if this voice is holding it down. */
  readonly duckUntil?: number;
}

/** Two requests for the same effect closer together than this are one event. */
export const RETRIGGER_GUARD_S = 0.05;
const CUT_TIME_CONSTANT_S = 0.005;
/** The shares of a held tone's length it takes to come up and to go (`SoundTone.holds`). */
export const HELD_COMES = 0.15;
export const HELD_GOES = 0.3;
/** How far ahead of the audio clock a cursor blip is scheduled. See `play()`. */
export const UI_LEAD_S = 0.04;
const PLAY_LOG_LIMIT = 64;

/**
 * How far the music drops while a sting sounds, as a share of its own level.
 * Low enough that the sting is the loudest thing in the mix by a clear margin,
 * high enough that the music is still there and is heard coming back rather
 * than starting over.
 */
export const DUCK_LEVEL = 0.25;
/** Time constants, in seconds: quick in, so the sting's first note is clear, slower out. */
export const DUCK_ATTACK_S = 0.02;
export const DUCK_RELEASE_S = 0.15;

/** The moments that have a tune. Which tune is whose is `music/musicBox.ts`; a moment that is not here is a quiet one. */
export type AudioTheme =
  | 'title'
  /** TEAM PLANET robbing it: two ugly chords over the title's own tune, and then theirs. */
  | 'robbery'
  | 'teamPlanet'
  /** THE HARBOUR and every room of it, with as many playing as have come home. */
  | 'home'
  | 'raid'
  | 'fight'
  | 'hunterFight'
  | 'gettingOut'
  | 'losing'
  /** The harbour's tune once more from its first bar, with everybody in it. */
  | 'ending';

/** The two ways the tunes were written: A on a pocket machine's own voices, B on a small band. */
export type MusicStyle = 'A' | 'B';

const DEFAULT_VOLUME = 0.55;

/**
 * **The one switch.** The music stays off until the captain has picked by ear;
 * then this is his letter, and nothing else has to change.
 */
const BACKGROUND_MUSIC: MusicStyle | 'off' = 'off';
/** The one played by a build that only asks for music: the one that is recommended. */
const RECOMMENDED_STYLE: MusicStyle = 'B';

/** What a build plays: `VITE_EPTW_MUSIC=A`, `=B` or `=on` hears it in the game before the switch is thrown. */
export function musicStyleFor(asked: unknown, switchedTo: MusicStyle | 'off' = BACKGROUND_MUSIC): MusicStyle | 'off' {
  if (asked === 'A' || asked === 'B') {
    return asked;
  }
  return asked === 'on' && switchedTo === 'off' ? RECOMMENDED_STYLE : switchedTo;
}

/** The moments that cannot wait for the bar line of what is playing: a fight has started, or they are out. */
const CUTS_IN: ReadonlySet<AudioTheme> = new Set<AudioTheme>(['robbery', 'teamPlanet', 'fight', 'hunterFight', 'gettingOut', 'losing', 'ending']);

/** What the music is made of, fetched as a part of its own (`music/musicBox.ts`). */
export interface MusicBox {
  tuneFor(theme: AudioTheme, style: MusicStyle): Tune | null;
  createMusicPlayer(context: AudioContext, out: AudioNode): MusicPlayer;
}

export interface MusicOptions {
  readonly style: MusicStyle | 'off';
  readonly load: () => Promise<MusicBox>;
  /** The page, whose first press lets the music be heard and whose being looked away from pauses it. */
  readonly page?: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;
}

const GAME_MUSIC: MusicOptions = {
  style: musicStyleFor(import.meta.env.VITE_EPTW_MUSIC),
  load: () => import('./music/musicBox'),
  ...(typeof document === 'undefined' ? {} : { page: document }),
};

/** How long the music takes to go when it is told to: by a scene, and by the mute key or a page turned away from. */
const MUSIC_STOP_S = 0.8;
const MUSIC_HUSH_S = 0.2;
/** Too quick to be heard going, and not so quick that it clicks. */
const MUSIC_DEAD_S = 0.06;

/** What a browser takes for a press, and so lets a page be heard after. */
const FIRST_PRESSES = ['keydown', 'mousedown', 'pointerup', 'touchend', 'click'] as const;

/**
 * Where the mute key's choice is kept (`MUTE_KEY`), so a player who muted the game is not met by its
 * sounds again on every visit (scenario loop, 22 Nov 2026: the mute was
 * forgotten on each reload). A per-browser convenience, never part of the save:
 * a browser that stores nothing simply starts with sound, as it always did.
 */
export const MUTE_STORAGE_KEY = 'escape-from-pallet-town.muted';

export interface MuteStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserMuteStore(): MuteStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * A small Web Audio wrapper for the game's synthesized music and effects.
 * Call activate from a user input handler before requesting audio playback.
 */
export class AudioManager {
  /** Told of every effect asked for, whether or not it could be heard. */
  public onAsked: ((name: SoundEffectName, options: PlayOptions) => void) | null = null;
  private context: AudioContext | null = null;
  private muted = false;
  private readonly muteListeners = new Set<(muted: boolean) => void>();
  private volume = DEFAULT_VOLUME;
  private theme: AudioTheme = 'title';
  /** Whether a scene wants its theme, whatever the mute or the volume says about hearing it. */
  private themeWanted = false;
  /** Whether a game with a tune of its own is being played (`lendTheRoom`). */
  private roomLent = false;
  private themeState: TuneState = {};
  /** The theme the player was last asked for: the one the dials belong to. */
  private themeAskedFor: AudioTheme | null = null;
  private musicStep: number;
  private readonly music: MusicOptions;
  private player: MusicPlayer | null = null;
  private musicBox: Promise<MusicBox | null> | null = null;
  /** Counts what was last decided, so a tune that took a while to arrive knows whether it is still wanted. */
  private musicAsked = 0;
  private readonly voices = new Set<Voice>();
  /** Keyed by effect, and by whose cry for a cry: two Pokemon crying together are two events. */
  private readonly lastPlayedAt = new Map<string, number>();
  private readonly played: PlayedSound[] = [];
  private noiseBuffer: AudioBuffer | null = null;
  private readonly contextFactory: AudioContextFactory;
  private readonly cryFetcher: CryFetcher;
  /** Each cry's file as fetched, waiting for an AudioContext to decode it in. */
  private readonly cryBytes = new Map<number, ArrayBuffer>();
  private readonly cryBuffers = new Map<number, AudioBuffer>();
  /** A cry being fetched or decoded, so asking twice fetches once. */
  private readonly cryLoads = new Map<number, Promise<void>>();
  private masterGain: GainNode | null = null;
  /** Everything the themes sound goes through this, so a sting can duck it as one. */
  private musicGain: GainNode | null = null;
  /** The player's own say, before the ducking: SETTINGS' music volume. */
  private musicVolumeGain: GainNode | null = null;

  private readonly muteStore: MuteStore | null;

  public constructor(
    contextFactory: AudioContextFactory = createBrowserAudioContext,
    cryFetcher: CryFetcher = fetchCry,
    muteStore: MuteStore | null = browserMuteStore(),
    music: MusicOptions = GAME_MUSIC,
  ) {
    this.contextFactory = contextFactory;
    this.cryFetcher = cryFetcher;
    this.muteStore = muteStore;
    this.music = music;
    this.musicStep = storedMusicVolume(muteStore);
    try {
      this.muted = muteStore?.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
    this.wakeWithTheFirstPress();
  }

  public get isMuted(): boolean {
    return this.muted;
  }

  public get currentTheme(): AudioTheme {
    return this.theme;
  }

  public get currentVolume(): number {
    return this.volume;
  }

  /** Told each time the sound is turned off or on, whoever turned it. Returns the unsubscribe. */
  public onMuteChange(listener: (muted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    return () => void this.muteListeners.delete(listener);
  }

  public setMuted(muted: boolean): void {
    const changed = muted !== this.muted;
    this.muted = muted;
    if (changed) {
      this.muteListeners.forEach((listener) => listener(muted));
    }

    if (muted) {
      this.hushMusic(MUSIC_HUSH_S);
      this.stopEffects();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    try {
      this.muteStore?.setItem(MUTE_STORAGE_KEY, String(this.muted));
    } catch {
      // A browser that refuses to store anything keeps the choice for this visit only.
    }
    if (!this.muted) {
      void this.soundTheme();
    }
    return this.muted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.updateMasterGain();
  }

  /** Whether there is any music to turn up or down, which is whether SETTINGS offers to. */
  public get musicOffered(): boolean {
    return this.music.style !== 'off';
  }

  /** The music's step in SETTINGS: 0 is off (`settings/musicVolume.ts`). */
  public get musicVolume(): number {
    return this.musicStep;
  }

  /** Turns the music up or down, for this browser, and starts or stops it where that is what it comes to. */
  public setMusicVolume(volume: number): void {
    const before = this.musicStep;
    this.musicStep = clampVolume(volume);
    storeMusicVolume(this.musicStep, this.muteStore);
    if (this.musicStep === 0) {
      this.hushMusic(MUSIC_HUSH_S);
      return;
    }
    if (this.context !== null) {
      this.musicVolumeGain?.gain.setTargetAtTime(musicGainAt(this.musicStep), this.context.currentTime, 0.05);
    }
    if (before === 0) {
      void this.soundTheme();
    }
  }

  /**
   * Creates and resumes the AudioContext. Invoke only from a user gesture.
   */
  public async activate(): Promise<boolean> {
    if (this.context === null) {
      this.context = this.contextFactory();
    }

    if (this.context === null) {
      return false;
    }

    this.createMasterGain();
    this.decodeFetchedCries();
    try {
      // Not only `suspended`: a phone call leaves an iPhone's `interrupted`.
      if (this.context.state !== 'running') {
        await this.context.resume();
      }
      return this.context.state === 'running';
    } catch {
      return false;
    }
  }

  /**
   * A sound asked for by a key or a click that may be the first the page has
   * had. A browser keeps audio asleep until somebody presses something, and
   * `play` never wakes it, so on the title every cursor blip before the first
   * choice was silent (playtest 41). The press is the gesture that may wake
   * it, so this wakes it and then plays. Returns whether it sounded.
   */
  public async playWaking(name: SoundEffectName, options: PlayOptions = {}): Promise<boolean> {
    if (this.muted || !(await this.activate())) {
      return false;
    }
    return this.play(name, options);
  }

  /**
   * Asks for the music a moment calls for. It takes over from what is playing
   * at that tune's next bar line, or at once for a moment that cannot wait
   * (`CUTS_IN`), and asked for again it only hears the new state: how much of
   * the town is home, how hard the clock presses. So a scene may ask for what it
   * wants every time it opens, and a door never starts a tune again. Asked for
   * before the page's first press, it is heard with that press.
   */
  public async startTheme(theme: AudioTheme = this.theme, state: TuneState = {}): Promise<void> {
    this.theme = theme;
    this.themeState = state;
    this.themeWanted = true;
    if (this.muted || !pageHasBeenPressed() || !(await this.activate())) {
      return;
    }
    await this.soundTheme();
  }

  /** Moves the dials of the theme that is playing, and is heard as its layers coming and going. */
  public setThemeState(state: TuneState): void {
    this.themeState = state;
    if (this.themeAskedFor === this.theme) {
      this.player?.setState(state);
    }
  }

  /**
   * Gets a moment's tune ready before it comes, off the page: a film that has
   * TEAM PLANET come in on the second they land cannot wait for their notes to be
   * made. Safe before the first press, and nothing at all with the music off.
   */
  public async prepareTheme(theme: AudioTheme, state: TuneState = {}): Promise<void> {
    if (!this.musicOffered || this.musicStep === 0 || this.muted) {
      return;
    }
    const box = await this.loadMusic();
    const tune = this.tuneOf(box, theme);
    this.context ??= this.contextFactory();
    if (box === null || tune === null || this.context === null) {
      return;
    }
    this.createMasterGain();
    this.player ??= this.createPlayer(box);
    await this.player?.prepare(tune, state);
  }

  /** Lets the music go; `dead` is stopped short, with only the room it was in ringing on. */
  public stopTheme(dead = false): void {
    this.themeWanted = false;
    this.hushMusic(dead ? MUSIC_DEAD_S : MUSIC_STOP_S);
  }

  /**
   * Somebody else has a tune on in here: the console's game, for as long as it
   * is played (`console/consoleSession.ts`). The music goes, and is kept off
   * whatever is asked for meanwhile, the mute key let go of included. The
   * game's own sounds are not touched.
   */
  public lendTheRoom(): void {
    this.roomLent = true;
    this.hushMusic(MUSIC_STOP_S);
  }

  /** They are done, and what is wanted by now comes back. */
  public takeTheRoomBack(): void {
    if (!this.roomLent) {
      return;
    }
    this.roomLent = false;
    void this.soundTheme();
  }

  /** Sounds the theme that is wanted, if there is anybody to hear it. */
  private async soundTheme(): Promise<void> {
    this.musicAsked += 1;
    const asked = this.musicAsked;
    if (!this.musicHeard() || !(await this.activate())) {
      return;
    }
    const box = await this.loadMusic();
    if (box === null || asked !== this.musicAsked || !this.musicHeard()) {
      return;
    }
    const tune = this.tuneOf(box, this.theme);
    if (tune === null) {
      this.themeAskedFor = null;
      this.player?.stop(MUSIC_STOP_S);
      return;
    }
    this.player ??= this.createPlayer(box);
    this.themeAskedFor = this.theme;
    await this.player?.play(tune, { state: this.themeState, when: CUTS_IN.has(this.theme) ? 'now' : 'bar' });
  }

  private tuneOf(box: MusicBox | null, theme: AudioTheme): Tune | null {
    return box === null || this.music.style === 'off' ? null : box.tuneFor(theme, this.music.style);
  }

  private musicHeard(): boolean {
    return this.themeWanted && !this.roomLent && !this.muted && this.musicOffered && this.musicStep > 0 && !this.music.page?.hidden;
  }

  /**
   * A browser keeps a page silent until somebody presses something, and on a
   * phone that is the first tap. So the title asks for its tune as it opens, and
   * whatever is pressed first, wherever it is, is what starts it.
   */
  private wakeWithTheFirstPress(): void {
    const { page } = this.music;
    if (!page || !this.musicOffered) {
      return;
    }
    const pressed = (): void => {
      void this.activate().then((awake) => {
        if (awake) {
          FIRST_PRESSES.forEach((press) => page.removeEventListener(press, pressed, true));
          void this.soundTheme();
        }
      });
    };
    // Caught on the way down: a menu keeps the presses it answers to itself.
    FIRST_PRESSES.forEach((press) => page.addEventListener(press, pressed, true));
  }

  /** Lets the music go, leaving what is wanted as it was. */
  private hushMusic(seconds: number): void {
    this.musicAsked += 1;
    this.themeAskedFor = null;
    this.player?.stop(seconds);
  }

  /** The music's own part of the game, fetched once. One that would not come is asked for again next time. */
  private loadMusic(): Promise<MusicBox | null> {
    this.musicBox ??= this.music.load().catch(() => {
      this.musicBox = null;
      return null;
    });
    return this.musicBox;
  }

  private createPlayer(box: MusicBox): MusicPlayer | null {
    if (this.context === null || this.musicGain === null) {
      return null;
    }
    this.musicVolumeGain = this.context.createGain();
    this.musicVolumeGain.gain.value = musicGainAt(this.musicStep);
    this.musicVolumeGain.connect(this.musicGain);
    this.music.page?.addEventListener('visibilitychange', () => this.pageTurned());
    return box.createMusicPlayer(this.context, this.musicVolumeGain);
  }

  /**
   * The game stops when its page is hidden, so its music does too: a tab
   * nobody is looking at that goes on playing is the first thing anybody
   * closes, and a phone in a pocket is paying for it.
   */
  private pageTurned(): void {
    if (this.music.page?.hidden) {
      this.hushMusic(MUSIC_HUSH_S);
    } else {
      void this.soundTheme();
    }
  }

  /**
   * Plays one effect from `SOUND_EFFECTS` by name. This is the only way an
   * effect is ever sounded, so the three rules that keep a busy moment from
   * turning into noise are all here rather than at forty call sites:
   *
   * - a channel says one thing at a time, so starting an effect cuts whatever
   *   its channel was still sounding;
   * - the cursor never talks over the game: anything that is not `ui` cuts
   *   `ui`, which is what keeps the blip of the key that advanced a line from
   *   landing on top of the hit that line describes, and a fanfare cuts
   *   everything because it is the last word on what just happened;
   * - one event is one sound: the same effect asked for twice inside
   *   `RETRIGGER_GUARD_S` sounds once.
   *
   * Returns whether it sounded.
   */
  public play(name: SoundEffectName, options: PlayOptions = {}): boolean {
    // Asked before the mute is: a phone on silent still feels it (`feel/rumble.ts`).
    this.onAsked?.(name, options);
    const context = this.context;
    if (this.muted || context === null || this.masterGain === null || context.state !== 'running') {
      return false;
    }

    const effect: SoundEffect = SOUND_EFFECTS[name];
    if (isCryEffect(effect)) {
      return this.playCry(name, effect, options.species, context);
    }

    const now = context.currentTime;
    if (!this.passesRetriggerGuard(name, now)) {
      return false;
    }
    this.cutVoicesFor(effect.channel, now);

    // The cursor starts a breath late. The browser's audio clock runs ahead of
    // the frame that is asking, so a blip started "now" has already sounded for
    // a few milliseconds by the time the game effect that replaces it, later in
    // the same frame, can cut it - which is a click. Started just ahead of the
    // clock, it is cut before it begins.
    const startsAt = now + (effect.channel === 'ui' || effect.yields ? UI_LEAD_S : 0);
    const gain = context.createGain();
    gain.gain.setValueAtTime(Math.max(0, Math.min(1, options.loudness ?? 1)), now);
    gain.connect(this.masterGain);
    const logged: PlayedSound = { name, at: startsAt };
    const ducks = ducksMusic(effect);
    const endsAt = startsAt + soundEffectLength(effect);
    const voice: Voice = {
      channel: effect.channel,
      gain,
      sources: new Set(),
      logged,
      endsAt,
      ...(ducks ? { duckUntil: endsAt } : {}),
    };
    this.voices.add(voice);
    for (const tone of effect.tones) {
      this.scheduleEffectTone(context, voice, tone, startsAt, options.pitch);
    }

    if (ducks) {
      this.duckMusic(startsAt);
    }

    this.log(logged);
    return true;
  }

  /**
   * Fetches and decodes these Pokemon's cries ahead of the moment they are
   * wanted. `play()` never waits on the network: a cry asked for before its
   * sample has arrived sounds its stand-in instead, so a battle asks for its
   * cast's cries before its first line is read. Safe to call before the first
   * gesture - the files are fetched then and decoded once there is a context.
   */
  public loadCries(dexIds: Iterable<number>): Promise<void> {
    const loads: Promise<void>[] = [];
    for (const dexId of new Set(dexIds)) {
      if (!hasCry(dexId) || this.cryBuffers.has(dexId)) {
        continue;
      }
      let load = this.cryLoads.get(dexId);
      if (!load) {
        load = this.cryFetcher(dexId)
          .then((bytes) => {
            this.cryBytes.set(dexId, bytes);
            return this.decodeCry(dexId);
          })
          // A cry that will not load is a cry that is not heard: its stand-in
          // goes on sounding, and the next battle asks again.
          .catch(() => undefined)
          .finally(() => this.cryLoads.delete(dexId));
        this.cryLoads.set(dexId, load);
      }
      loads.push(load);
    }
    return Promise.all(loads).then(() => undefined);
  }

  /** Whether this Pokemon's cry can sound now, rather than its stand-in. */
  public hasCryReady(dexId: number): boolean {
    return this.cryBuffers.has(dexId);
  }

  /**
   * A cry is not cut and does not cut: it waits until the battle, fanfare and
   * cry channels have finished what they are saying (`CRY_WAITS_FOR`), so the
   * Pokemon is heard after the ball opens and after the catch's fanfare, and a
   * second Pokemon sent out on the same line cries after the first. It still
   * silences the cursor, as every game sound does. A fanfare that starts while
   * a cry is sounding or waiting cuts it, because a fanfare is the last word.
   */
  private playCry(
    name: SoundEffectName,
    effect: CryEffect,
    species: number | undefined,
    context: AudioContext,
  ): boolean {
    if (species === undefined || !hasCry(species)) {
      return false;
    }
    const buffer = this.cryBuffers.get(species);
    if (!buffer) {
      void this.loadCries([species]);
      return effect.standIn !== undefined && this.play(effect.standIn as SoundEffectName);
    }

    const now = context.currentTime;
    if (!this.passesRetriggerGuard(`${name}:${species}`, now)) {
      return false;
    }
    this.cutVoicesFor(effect.channel, now);

    const startsAt = Math.max(
      now,
      ...[...this.voices]
        .filter((voice) => CRY_WAITS_FOR.includes(voice.channel))
        .map((voice) => voice.endsAt),
    );
    const rate = cryPlaybackRate(effect.cryPitch);
    const gain = context.createGain();
    gain.gain.setValueAtTime(1, now);
    gain.connect(this.masterGain!);
    const logged: PlayedSound = { name, at: startsAt, species };
    const voice: Voice = {
      channel: effect.channel,
      gain,
      sources: new Set(),
      logged,
      endsAt: startsAt + buffer.duration / rate,
      duckUntil: startsAt + buffer.duration / rate,
    };
    this.voices.add(voice);
    this.duckMusic(startsAt);

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(rate, startsAt);
    const level = context.createGain();
    level.gain.setValueAtTime(CRY_GAIN, startsAt);
    source.connect(level).connect(gain);
    source.onended = () => {
      voice.sources.delete(source);
      if (voice.sources.size === 0) {
        this.voices.delete(voice);
      }
    };
    voice.sources.add(source);
    source.start(startsAt);

    this.log(logged);
    return true;
  }

  /** One event is one sound: the same thing asked for twice in `RETRIGGER_GUARD_S` sounds once. */
  private passesRetriggerGuard(key: string, now: number): boolean {
    const last = this.lastPlayedAt.get(key);
    if (last !== undefined && now - last < RETRIGGER_GUARD_S) {
      return false;
    }
    this.lastPlayedAt.set(key, now);
    return true;
  }

  /**
   * The channel rule. A channel says one thing at a time - except the cry
   * channel, whose cries queue instead (see `playCry`) - anything that is not
   * `ui` cuts `ui`, but for a foot, and a fanfare cuts everything.
   */
  private cutVoicesFor(channel: SoundChannel, now: number): void {
    for (const voice of [...this.voices]) {
      if (
        (voice.channel === channel && channel !== 'cry') ||
        (voice.channel === 'ui' && channel !== 'ui' && channel !== 'feet') ||
        channel === 'fanfare'
      ) {
        this.cutVoice(voice, now);
      }
    }
  }

  private log(logged: PlayedSound): void {
    this.played.push(logged);
    if (this.played.length > PLAY_LOG_LIMIT) {
      this.played.shift();
    }
  }

  private decodeFetchedCries(): void {
    for (const dexId of this.cryBytes.keys()) {
      void this.decodeCry(dexId);
    }
  }

  private async decodeCry(dexId: number): Promise<void> {
    const context = this.context;
    const bytes = this.cryBytes.get(dexId);
    if (context === null || bytes === undefined) {
      return;
    }
    // Taken before decoding, because decoding detaches the bytes it is handed.
    this.cryBytes.delete(dexId);
    try {
      this.cryBuffers.set(dexId, await context.decodeAudioData(bytes));
    } catch {
      // An undecodable file is a cry that is not heard; its stand-in is.
    }
  }

  /**
   * What has sounded lately, oldest first, in AudioContext seconds. It exists
   * so "nothing plays twice for one event" can be checked against a played
   * raid rather than argued from the code.
   */
  public get recentlyPlayed(): readonly PlayedSound[] {
    return this.played;
  }

  /**
   * The music's level right now, 1 when it is not ducked. Read off the gain
   * itself rather than off the bookkeeping, so it is what the ear gets.
   */
  public get musicLevel(): number {
    return this.musicGain?.gain.value ?? 1;
  }

  /**
   * Ducks the music from `from` until every voice holding it down is done: it
   * falls to `DUCK_LEVEL`, holds for the sting, and comes back. A second sting
   * inside the first extends the hold rather than releasing between them, so
   * two fanfares in a row are one quiet stretch and not a pump.
   *
   * This is the tutorial's `PlaySfx(id, pauseMusic)` as data: the effect says
   * whether it wants the room (`ducksMusic`) and the length it needs is the
   * effect's own.
   */
  private duckMusic(from: number): void {
    const gain = this.musicGain?.gain;
    if (!gain || this.context === null) {
      return;
    }
    const holdUntil = Math.max(
      from,
      ...[...this.voices].map((voice) => voice.duckUntil ?? 0),
    );
    gain.cancelScheduledValues(this.context.currentTime);
    gain.setTargetAtTime(DUCK_LEVEL, from, DUCK_ATTACK_S);
    gain.setTargetAtTime(1, holdUntil, DUCK_RELEASE_S);
  }

  /** Puts the music back at once, for whatever cut the sting that was holding it down. */
  private releaseMusic(now: number): void {
    const gain = this.musicGain?.gain;
    if (!gain) {
      return;
    }
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(1, now, DUCK_RELEASE_S);
  }

  private stopEffects(): void {
    const now = this.context?.currentTime ?? 0;
    this.releaseMusic(now);
    for (const voice of [...this.voices]) {
      this.cutVoice(voice, now);
    }
  }

  /** Fades a voice out over a few milliseconds: an abrupt stop is a click. */
  private cutVoice(voice: Voice, now: number): void {
    this.voices.delete(voice);
    // Cut before it began, it was never heard - and the log is a record of
    // what was heard.
    if (now < voice.logged.at) {
      const index = this.played.indexOf(voice.logged);
      if (index >= 0) {
        this.played.splice(index, 1);
      }
    }
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, CUT_TIME_CONSTANT_S);
    for (const source of voice.sources) {
      source.onended = null;
      source.stop(now + CUT_TIME_CONSTANT_S * 6);
    }
    voice.sources.clear();
  }

  private scheduleEffectTone(
    context: AudioContext,
    voice: Voice,
    tone: SoundTone,
    effectStart: number,
    pitch = 1,
  ): void {
    const startTime = effectStart + (tone.delay ?? 0);
    const endTime = startTime + tone.duration;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, startTime);
    if (tone.holds) {
      envelope.gain.linearRampToValueAtTime(tone.volume, startTime + tone.duration * HELD_COMES);
      envelope.gain.setValueAtTime(tone.volume, endTime - tone.duration * HELD_GOES);
      envelope.gain.linearRampToValueAtTime(0.0001, endTime);
    } else {
      envelope.gain.exponentialRampToValueAtTime(tone.volume, startTime + 0.01);
      envelope.gain.exponentialRampToValueAtTime(0.0001, endTime);
    }
    envelope.connect(voice.gain);

    let source: AudioScheduledSourceNode;
    if (tone.wave === 'noise') {
      const noise = context.createBufferSource();
      noise.buffer = this.noiseBufferFor(context);
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(tone.frequency * pitch, startTime);
      if (tone.slideTo !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(tone.slideTo * pitch, endTime);
      }
      noise.connect(filter).connect(envelope);
      source = noise;
    } else {
      const oscillator = context.createOscillator();
      oscillator.type = tone.wave;
      oscillator.frequency.setValueAtTime(tone.frequency * pitch, startTime);
      if (tone.slideTo !== undefined) {
        oscillator.frequency.exponentialRampToValueAtTime(tone.slideTo * pitch, endTime);
      }
      oscillator.connect(envelope);
      source = oscillator;
    }

    source.onended = () => {
      voice.sources.delete(source);
      if (voice.sources.size === 0) {
        this.voices.delete(voice);
      }
    };
    voice.sources.add(source);
    source.start(startTime);
    source.stop(endTime + 0.01);
  }

  /** One second of white noise, made once: the fourth Game Boy voice. */
  private noiseBufferFor(context: AudioContext): AudioBuffer {
    if (this.noiseBuffer === null) {
      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = buffer.getChannelData(0);
      // A fixed sequence rather than Math.random, so the rustle the captain
      // auditions is the rustle that ships.
      let seed = 0x2f6e2b1;
      for (let index = 0; index < samples.length; index += 1) {
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        samples[index] = seed / 0x80000000;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  private createMasterGain(): void {
    if (this.context === null || this.masterGain !== null) {
      return;
    }

    this.masterGain = this.context.createGain();
    this.masterGain.connect(this.context.destination);
    this.musicGain = this.context.createGain();
    this.musicGain.connect(this.masterGain);
    this.updateMasterGain();
  }

  private updateMasterGain(): void {
    if (this.context === null || this.masterGain === null) {
      return;
    }

    // Never nothing for being muted, which is `play` and the music's own to
    // keep: made at nothing on a page that opened muted, it stayed there, and
    // the sound turned back on was silence until the next visit.
    this.masterGain.gain.setValueAtTime(this.volume, this.context.currentTime);
  }
}

async function fetchCry(dexId: number): Promise<ArrayBuffer> {
  const response = await fetch(cryUrl(dexId));
  if (!response.ok) {
    throw new Error(`No cry for ${dexId}: ${response.status}`);
  }
  return response.arrayBuffer();
}

/** Whether anybody has pressed anything on this page yet; a browser that cannot say is taken to have been pressed. */
const pageHasBeenPressed = (): boolean => (typeof navigator === 'undefined' ? undefined : navigator.userActivation)?.hasBeenActive !== false;

function createBrowserAudioContext(): AudioContext | null {
  // A browser with no Web Audio - or a page with no window of its own - is
  // silent rather than broken.
  const Context = typeof window === 'undefined' ? undefined : window.AudioContext;
  return typeof Context === 'function' ? new Context() : null;
}

export const audioManager = new AudioManager();
