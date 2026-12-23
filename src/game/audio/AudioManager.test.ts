import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioManager, DUCK_LEVEL, MUTE_STORAGE_KEY, musicStyleFor, RETRIGGER_GUARD_S, type AudioTheme, type MusicBox } from './AudioManager';
import { createStubAudioContext } from './audioTestStub';
import { MusicPlayer } from './music/MusicPlayer';
import { quietSamples, testTune } from './music/testTune.testkit';
import { DEFAULT_MUSIC_VOLUME, musicGainAt } from '../settings/musicVolume';
import { SOUND_EFFECTS, SOUND_EFFECT_NAMES, isCryEffect, soundEffectLength } from './soundEffects';

describe('AudioManager', () => {
  it('tracks mute state without creating an AudioContext', () => {
    let factoryCalls = 0;
    const audio = new AudioManager(() => {
      factoryCalls += 1;
      return null;
    });

    expect(audio.isMuted).toBe(false);
    expect(audio.toggleMute()).toBe(true);
    expect(audio.isMuted).toBe(true);
    audio.setMuted(false);
    expect(audio.isMuted).toBe(false);
    expect(factoryCalls).toBe(0);
  });

  it('safely declines activation when Web Audio is unavailable', async () => {
    const audio = new AudioManager(() => null);

    await expect(audio.activate()).resolves.toBe(false);
  });

  it('selects themes and clamps volume without Web Audio', async () => {
    const audio = new AudioManager(() => null);

    await audio.startTheme('fight');
    audio.setVolume(2);
    expect(audio.currentTheme).toBe('fight');
    expect(audio.currentVolume).toBe(1);

    audio.setVolume(-1);
    expect(audio.currentVolume).toBe(0);
  });

  it('keeps background themes silent while playtesting', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);

    await expect(audio.activate()).resolves.toBe(true);
    await audio.startTheme('raid');
    await audio.startTheme('fight');

    expect(audio.currentTheme).toBe('fight');
    expect(stub.sources).toHaveLength(0);
  });

  it('opens or closes a noise as it is written to, as it slides the other three voices', async () => {
    // Seventeen sounds asked for it and none got it, until 22 Dec 2026: a page turned on one flat hiss.
    const sliding = SOUND_EFFECT_NAMES.filter((name) => {
      const effect = SOUND_EFFECTS[name];
      return !isCryEffect(effect) && effect.tones.some((tone) => tone.wave === 'noise' && tone.slideTo !== undefined);
    });
    expect(sliding).toContain('pageTurn');
    for (const name of sliding) {
      const stub = createStubAudioContext();
      const audio = new AudioManager(() => stub.context);
      await audio.activate();
      audio.play(name);
      const effect = SOUND_EFFECTS[name];
      const noises = isCryEffect(effect) ? [] : effect.tones.filter((tone) => tone.wave === 'noise');
      expect(stub.filters.map(({ from, slide }) => [from, slide?.to]), name).toEqual(noises.map((tone) => [tone.frequency, tone.slideTo]));
      // Over the whole of it, not all at once.
      const starts = stub.sources.filter(({ kind }) => kind === 'noise').map(({ startAt }) => startAt ?? 0);
      stub.filters.forEach(({ slide }, index) => {
        if (slide) expect(slide.at - starts[index], name).toBeCloseTo(noises[index].duration);
      });
    }
  });

  it('still plays sound effects while background themes are silenced', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);

    await audio.activate();
    await audio.startTheme('raid');
    audio.play('lootPickup');

    expect(stub.sources).toHaveLength(3);
    expect(stub.sources.every((oscillator) => oscillator.started)).toBe(true);

    audio.play('lowHp');
    expect(stub.sources).toHaveLength(5);
  });

  it('wakes a sleeping browser audio on the press that asks for a sound (playtest 41)', async () => {
    const stub = createStubAudioContext();
    // A browser hands out audio asleep until somebody presses something.
    const context = stub.context as unknown as { state: string; resume(): Promise<void> };
    context.state = 'suspended';
    context.resume = () => {
      context.state = 'running';
      return Promise.resolve();
    };
    const audio = new AudioManager(() => stub.context);

    expect(audio.play('select')).toBe(false);
    expect(stub.sources).toHaveLength(0);

    await expect(audio.playWaking('select')).resolves.toBe(true);
    expect(stub.sources.length).toBeGreaterThan(0);
    expect(stub.sources.every((source) => source.started)).toBe(true);
  });

  it('wakes nothing and sounds nothing while muted', async () => {
    let made = 0;
    const audio = new AudioManager(() => {
      made += 1;
      return createStubAudioContext().context;
    });
    audio.setMuted(true);

    await expect(audio.playWaking('select')).resolves.toBe(false);
    expect(made).toBe(0);
  });

  it('is heard again when the sound comes back on, on a page that opened with it off (22 Dec 2026)', async () => {
    const stub = createStubAudioContext();
    const kept = new Map([[MUTE_STORAGE_KEY, 'true']]);
    const audio = new AudioManager(() => stub.context, undefined, { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) });
    // Any press wakes the sound, muted or not.
    await audio.activate();
    expect(audio.play('select')).toBe(false);

    expect(audio.toggleMute()).toBe(false);
    expect(audio.play('select')).toBe(true);
    const [master] = stub.gains;
    expect(master.events.at(-1)?.value).toBeGreaterThan(0);
  });

  it('mutes sound effects when muted and resumes them when unmuted', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);

    await audio.activate();
    audio.setMuted(true);
    audio.play('lootPickup');
    expect(stub.sources).toHaveLength(0);

    expect(audio.toggleMute()).toBe(false);
    audio.play('lootPickup');
    expect(stub.sources).toHaveLength(3);
  });

  it('sounds every effect in the vocabulary by name', async () => {
    for (const name of SOUND_EFFECT_NAMES) {
      const effect = SOUND_EFFECTS[name];
      // A cry is a recording rather than tones, and is played in `cries.test.ts`.
      if (isCryEffect(effect)) {
        continue;
      }
      const stub = createStubAudioContext();
      const audio = new AudioManager(() => stub.context);
      await audio.activate();

      expect(audio.play(name), name).toBe(true);
      expect(stub.sources, name).toHaveLength(effect.tones.length);
      expect(stub.sources.every((source) => source.started), name).toBe(true);
      expect(audio.recentlyPlayed.map((played) => played.name)).toEqual([name]);
    }
  });

  it('sounds an effect as loud as it is asked, never louder than it is written', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);
    await audio.activate();
    // The voice's own gain is the first made for it; its tones' envelopes come after.
    const playedAt = (options?: { readonly loudness?: number }): number => {
      const first = stub.gains.length;
      audio.play('pitBreath', options);
      stub.advance(2);
      return stub.gains[first].events[0].value;
    };

    expect(playedAt({ loudness: 0.6 })).toBeCloseTo(0.6);
    expect(playedAt({ loudness: 3 })).toBe(1);
    expect(playedAt()).toBe(1);
  });

  it('keeps a held sound up for most of its length, where a struck one dies away from its first instant', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);
    await audio.activate();
    const [tone] = SOUND_EFFECTS.diveWind.tones;
    const first = stub.gains.length;
    audio.play('diveWind');

    // The voice's own gain, and then the first tone's envelope.
    const [, up, still, gone] = stub.gains[first + 1].events;
    expect(up).toMatchObject({ kind: 'ramp', value: tone.volume });
    expect(still).toMatchObject({ kind: 'set', value: tone.volume });
    expect(still.at - up.at).toBeGreaterThan(tone.duration / 2);
    expect(gone.at).toBeCloseTo(stub.gains[first + 1].events[0].at + tone.duration);
  });

  it('sounds one event once, however many times it is asked for', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);
    await audio.activate();

    expect(audio.play('encounter')).toBe(true);
    expect(audio.play('encounter')).toBe(false);
    stub.advance(RETRIGGER_GUARD_S / 2);
    expect(audio.play('encounter')).toBe(false);
    expect(stub.sources).toHaveLength(SOUND_EFFECTS.encounter.tones.length);

    // Later is a different event.
    stub.advance(RETRIGGER_GUARD_S);
    expect(audio.play('encounter')).toBe(true);
  });

  it('lets a channel say one thing at a time', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);
    await audio.activate();

    audio.play('faint');
    const faint = [...stub.sources];
    const scheduledEnd = faint.map((source) => source.stopAt);
    stub.advance(0.1);
    audio.play('hitPhysical');

    // Every voice of the faint was pulled in to stop now rather than when it was due.
    faint.forEach((source, index) => {
      if (scheduledEnd[index]! > 0.2) {
        expect(source.stopAt).toBeLessThan(scheduledEnd[index]!);
      }
      expect(source.stopAt).toBeLessThan(0.2);
    });
  });

  it('never lets the cursor talk over the game, and lets it talk under a fanfare', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);
    await audio.activate();

    // The key that advanced the line, then the hit the line describes.
    audio.play('confirm');
    const confirm = [...stub.sources];
    audio.play('hitPhysical');
    expect(confirm.every((source) => source.stopAt! < 0.05)).toBe(true);
    // Replaced before it was heard, so it is not on the record of what was.
    expect(audio.recentlyPlayed.map((played) => played.name)).toEqual(['hitPhysical']);

    stub.advance(1);
    audio.play('levelUp');
    const fanfare = stub.sources.slice(-SOUND_EFFECTS.levelUp.tones.length);
    const due = fanfare.map((source) => source.stopAt);
    audio.play('confirm');
    expect(fanfare.map((source) => source.stopAt)).toEqual(due);
  });

  it('cuts everything for a fanfare', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);
    await audio.activate();

    audio.play('hunterArrival');
    const arrival = [...stub.sources];
    audio.play('extract');
    expect(arrival.every((source) => source.stopAt! < 0.05)).toBe(true);
  });

  it('cuts whatever is sounding when muted', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);
    await audio.activate();

    audio.play('clockExpired');
    audio.setMuted(true);
    expect(stub.sources.every((source) => source.stopAt! < 0.05)).toBe(true);
  });

  it('lets the grass rustle give way to what the step found, unheard', async () => {
    const stub = createStubAudioContext();
    const audio = new AudioManager(() => stub.context);
    await audio.activate();

    audio.play('grassRustle');
    audio.play('encounter');
    expect(audio.recentlyPlayed.map((played) => played.name)).toEqual(['encounter']);

    stub.advance(1);
    audio.play('grassRustle');
    stub.advance(1);
    expect(audio.recentlyPlayed.map((played) => played.name)).toEqual(['encounter', 'grassRustle']);
  });

  describe('ducking', () => {
    /** The music bus's own automation: the second gain made, after the master. */
    const musicBus = (stub: ReturnType<typeof createStubAudioContext>) => stub.gains[1];
    const targets = (stub: ReturnType<typeof createStubAudioContext>) =>
      musicBus(stub).events.filter((event) => event.kind === 'target');

    it('puts the music on a bus of its own, under the master', async () => {
      const stub = createStubAudioContext();
      const audio = new AudioManager(() => stub.context);
      await audio.activate();

      expect(stub.gains[0].connectedTo).toBe(stub.context.destination);
      expect(musicBus(stub).connectedTo).toBeDefined();
      expect(audio.musicLevel).toBe(1);
    });

    it('ducks the music for the length of a fanfare and brings it back', async () => {
      const stub = createStubAudioContext();
      const audio = new AudioManager(() => stub.context);
      await audio.activate();
      stub.advance(2);

      audio.play('levelUp');

      const [down, up] = targets(stub);
      expect(down).toMatchObject({ value: DUCK_LEVEL, at: 2 });
      expect(up).toMatchObject({ value: 1 });
      expect(up.at).toBeCloseTo(2 + soundEffectLength(SOUND_EFFECTS.levelUp), 5);
    });

    it('leaves the music alone for the cursor, the world and battle noises', async () => {
      const stub = createStubAudioContext();
      const audio = new AudioManager(() => stub.context);
      await audio.activate();

      for (const name of ['confirm', 'bump', 'hitPhysical', 'hunterNear', 'lowHp'] as const) {
        stub.advance(1);
        audio.play(name);
      }

      expect(targets(stub)).toHaveLength(0);
    });

    it('ducks for the alerts that are one-off stings', async () => {
      const stub = createStubAudioContext();
      const audio = new AudioManager(() => stub.context);
      await audio.activate();

      audio.play('hunterArrival');

      expect(targets(stub)[0]).toMatchObject({ value: DUCK_LEVEL });
    });

    it('holds one quiet stretch through two stings in a row, and ends it with the last', async () => {
      const stub = createStubAudioContext();
      const audio = new AudioManager(() => stub.context);
      await audio.activate();

      audio.play('levelUp');
      stub.advance(0.2);
      audio.play('victory');

      const releases = targets(stub).filter((event) => event.value === 1);
      // The first sting's release was cancelled and replaced: only the second's stands.
      expect(musicBus(stub).events.filter((event) => event.kind === 'cancel').length).toBeGreaterThanOrEqual(2);
      expect(releases.at(-1)!.at).toBeCloseTo(0.2 + soundEffectLength(SOUND_EFFECTS.victory), 5);
    });

    it('lets go of the music at once when everything is muted', async () => {
      const stub = createStubAudioContext();
      const audio = new AudioManager(() => stub.context);
      await audio.activate();

      audio.play('clockExpired');
      stub.advance(0.1);
      audio.setMuted(true);

      expect(targets(stub).at(-1)).toMatchObject({ value: 1, at: 0.1 });
    });

    it('never plays a theme, whatever ducks: music stays off by design', async () => {
      const stub = createStubAudioContext();
      const audio = new AudioManager(() => stub.context);
      await audio.activate();
      await audio.startTheme('raid');
      audio.play('victory');

      expect(stub.sources.filter((source) => source.kind === 'oscillator' && source.frequency === 392)).toHaveLength(0);
      expect(stub.sources).toHaveLength(SOUND_EFFECTS.victory.tones.length);
    });
  });
});

describe('the mute', () => {
  const memory = () => {
    const kept = new Map<string, string>();
    return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
  };

  it('is remembered by the browser, so the next visit starts muted', () => {
    const store = memory();
    const first = new AudioManager(() => null, undefined, store);
    expect(first.isMuted).toBe(false);
    first.toggleMute();
    expect(store.getItem(MUTE_STORAGE_KEY)).toBe('true');

    const next = new AudioManager(() => null, undefined, store);
    expect(next.isMuted).toBe(true);
    next.toggleMute();
    expect(new AudioManager(() => null, undefined, store).isMuted).toBe(false);
  });

  it('starts with sound, and still mutes, in a browser that stores nothing', () => {
    const refusing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const audio = new AudioManager(() => null, undefined, refusing);
    expect(audio.isMuted).toBe(false);
    expect(audio.toggleMute()).toBe(true);
  });
});

describe('the music', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const memory = (kept = new Map<string, string>()) => ({
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });

  /** A manager whose music is switched on, with a tune for two of its moments. */
  function playing(options: { silenced?: boolean; store?: ReturnType<typeof memory> } = {}) {
    const stub = createStubAudioContext();
    let fetched = 0;
    let players = 0;
    const listening = new Map<string, Set<() => void>>();
    const page = {
      hidden: false,
      addEventListener: (event: string, listener: () => void) => void (listening.get(event) ?? listening.set(event, new Set()).get(event)!).add(listener),
      removeEventListener: (event: string, listener: () => void) => void listening.get(event)?.delete(listener),
    };
    const happens = (event: string) => [...(listening.get(event) ?? [])].forEach((listener) => listener());
    const tunes: Partial<Record<AudioTheme, ReturnType<typeof testTune>>> = { title: testTune('title'), raid: testTune('raid') };
    const box: MusicBox = {
      tuneFor: (theme) => tunes[theme] ?? null,
      createMusicPlayer: (context, out) => {
        players += 1;
        return new MusicPlayer(context, out, quietSamples().make);
      },
    };
    const audio = new AudioManager(() => stub.context, undefined, options.store ?? memory(), {
      style: options.silenced ? 'off' : 'B',
      load: () => {
        fetched += 1;
        return Promise.resolve(box);
      },
      page: page as unknown as Document,
    });
    /** Notes handed over and not taken back. */
    const sounding = () => stub.sources.filter((source) => source.stopAt! > stub.context.currentTime).length;
    const settle = () => vi.advanceTimersByTimeAsync(0);
    const look = (hidden: boolean) => {
      page.hidden = hidden;
      happens('visibilitychange');
    };
    return { audio, stub, sounding, settle, look, happens, waiting: () => [...listening.values()].reduce((sum, { size }) => sum + size, 0), fetched: () => fetched, players: () => players };
  }

  it('is not so much as fetched while it is switched off', async () => {
    const { audio, stub, fetched } = playing({ silenced: true });
    await audio.startTheme('title');
    audio.setMusicVolume(5);
    audio.toggleMute();
    audio.toggleMute();
    expect(audio.musicOffered).toBe(false);
    expect(fetched()).toBe(0);
    expect(stub.sources).toHaveLength(0);
  });

  it('plays the tune a scene asks for, on the bus the stings duck, and fetches itself once', async () => {
    const { audio, stub, sounding, fetched, players } = playing();
    await audio.startTheme('title');
    expect(sounding()).toBeGreaterThan(0);
    await audio.startTheme('raid');
    expect(fetched()).toBe(1);
    expect(players()).toBe(1);
    const volume = stub.gains.find((gain) => gain.events[0]?.value === musicGainAt(DEFAULT_MUSIC_VOLUME) && gain.connectedTo !== stub.context.destination);
    expect(volume).toBeDefined();
  });

  it('falls quiet for a moment that has no tune of its own', async () => {
    const { audio, stub, sounding } = playing();
    await audio.startTheme('title');
    await audio.startTheme('fight');
    stub.advance(5);
    expect(sounding()).toBe(0);
  });

  it('is not fetched for a player who has it turned off, and starts when they turn it up', async () => {
    const store = memory(new Map([['escape-from-pallet-town.music-volume', '0']]));
    const { audio, sounding, fetched, settle } = playing({ store });
    await audio.startTheme('title');
    expect(audio.musicVolume).toBe(0);
    expect(fetched()).toBe(0);

    audio.setMusicVolume(2);
    await settle();
    expect(sounding()).toBeGreaterThan(0);
    expect(store.getItem('escape-from-pallet-town.music-volume')).toBe('2');
  });

  it('turned off, stops; and the sound effects do not', async () => {
    const { audio, stub, sounding } = playing();
    await audio.startTheme('title');
    audio.setMusicVolume(0);
    stub.advance(5);
    expect(sounding()).toBe(0);
    expect(audio.play('confirm')).toBe(true);
  });

  it('goes with the mute, and comes back with it only where a scene still wants it', async () => {
    const { audio, stub, sounding, settle } = playing();
    await audio.startTheme('title');
    audio.toggleMute();
    stub.advance(5);
    expect(sounding()).toBe(0);
    audio.toggleMute();
    await settle();
    expect(sounding()).toBeGreaterThan(0);

    audio.stopTheme();
    stub.advance(5);
    audio.toggleMute();
    audio.toggleMute();
    await settle();
    expect(sounding()).toBe(0);
  });

  it('goes while the console has a tune of its own on, whatever is asked for meanwhile, and comes back after', async () => {
    const { audio, stub, sounding, settle } = playing();
    await audio.startTheme('title');
    audio.lendTheRoom();
    stub.advance(5);
    expect(sounding()).toBe(0);

    // M pressed in the game and pressed again, the volume touched, another tune asked for: still the game's.
    audio.toggleMute();
    audio.toggleMute();
    audio.setMusicVolume(4);
    await audio.startTheme('raid');
    await settle();
    expect(sounding()).toBe(0);
    expect(audio.play('confirm')).toBe(true);
    stub.advance(5);

    audio.takeTheRoomBack();
    await settle();
    expect(sounding()).toBeGreaterThan(0);
    expect(audio.currentTheme).toBe('raid');
  });

  it('tells whoever follows it each time it is turned off or on, and nobody once they stop', () => {
    const { audio } = playing();
    const heard: boolean[] = [];
    const stop = audio.onMuteChange((muted) => heard.push(muted));
    audio.toggleMute();
    audio.setMuted(true);
    audio.toggleMute();
    stop();
    audio.toggleMute();
    expect(heard).toEqual([true, false]);
  });

  it('does not come back from the console to a house that was muted there', async () => {
    const { audio, stub, sounding, settle } = playing();
    await audio.startTheme('title');
    audio.lendTheRoom();
    audio.toggleMute();
    audio.takeTheRoomBack();
    await settle();
    stub.advance(5);
    expect(sounding()).toBe(0);
    audio.toggleMute();
    await settle();
    expect(sounding()).toBeGreaterThan(0);
  });

  it('stops while nobody is looking at the page, and comes back when they are', async () => {
    const { audio, stub, sounding, settle, look } = playing();
    await audio.startTheme('title');
    look(true);
    stub.advance(5);
    expect(sounding()).toBe(0);
    look(false);
    await settle();
    expect(sounding()).toBeGreaterThan(0);
  });

  describe('on a page nobody has pressed anything on', () => {
    beforeEach(() => vi.stubGlobal('navigator', { userActivation: { hasBeenActive: false } }));
    afterEach(() => vi.unstubAllGlobals());

    it('waits, ready, and starts with the first tap wherever it lands', async () => {
      const { audio, sounding, settle, happens, waiting } = playing();
      await audio.startTheme('title');
      await audio.prepareTheme('title');
      expect(sounding()).toBe(0);
      happens('touchend');
      await settle();
      expect(sounding()).toBeGreaterThan(0);
      expect(waiting(), 'and only the page being turned from is listened for after').toBe(1);
    });

    it('stays off with that tap for a player who has turned it off', async () => {
      const store = memory(new Map([['escape-from-pallet-town.music-volume', '0']]));
      const { audio, stub, settle, happens, fetched } = playing({ store });
      await audio.startTheme('title');
      await audio.prepareTheme('title');
      happens('touchend');
      await settle();
      expect(fetched()).toBe(0);
      expect(stub.sources).toHaveLength(0);
    });

    it('listens for nothing with the music switched off', () => {
      expect(playing({ silenced: true }).waiting()).toBe(0);
    });
  });

  it('moves only its own dials: a raid being asked for does not turn the town down on its way out', async () => {
    const { audio } = playing();
    await audio.startTheme('title', { home: 9 });
    const moved = vi.spyOn(MusicPlayer.prototype, 'setState');
    void audio.startTheme('raid', { clock: 0.5 });
    audio.setThemeState({ clock: 0.6 });
    expect(moved).not.toHaveBeenCalled();
    moved.mockRestore();
  });

  it('never plays a tune that arrived after it was given up on', async () => {
    const { audio, stub } = playing();
    const asked = audio.startTheme('title');
    audio.stopTheme();
    await asked;
    expect(stub.sources).toHaveLength(0);
  });
});

describe('the one switch', () => {
  it('is off, until the captain has picked', () => {
    expect(musicStyleFor(undefined)).toBe('off');
    expect(new AudioManager(() => null).musicOffered).toBe(false);
  });

  it('is one letter, and a build may ask for either before it is thrown', () => {
    expect(musicStyleFor(undefined, 'A')).toBe('A');
    expect(musicStyleFor('A')).toBe('A');
    expect(musicStyleFor('B', 'A')).toBe('B');
  });

  it('is the recommended one for a build that only asks for music', () => {
    expect(musicStyleFor('on')).toBe('B');
    expect(musicStyleFor('on', 'A')).toBe('A');
  });
});
