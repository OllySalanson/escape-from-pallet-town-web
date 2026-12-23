import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SOUND_EFFECTS,
  SOUND_EFFECT_NAMES,
  ducksMusic,
  isCryEffect,
  soundEffectLength,
  type SoundChannel,
  type ToneEffect,
} from './soundEffects';

/** The longest an effect on each channel may sound, in seconds. */
const LONGEST: Record<Exclude<SoundChannel, 'cry'>, number> = {
  // The cursor is heard hundreds of times a session.
  ui: 0.25,
  world: 0.55,
  // The crowd stays to the world's length; this is for the wind of a whole drop.
  hall: 1.8,
  // Over before the quickest beat comes round again.
  heart: 0.4,
  // Gone before the next one, with a hunter behind.
  feet: 0.12,
  // Known by its shape, and heard perhaps twice in a raid.
  hunter: 1.4,
  battle: 0.6,
  alert: 0.7,
  // A fanfare is the last word on something, and still has to be over before
  // the player has read the line it goes with.
  fanfare: 1,
};

/** Every effect made of tones. A cry is a recording, and `cries.test.ts` holds those. */
const effects = SOUND_EFFECT_NAMES.flatMap((name) => {
  const effect = SOUND_EFFECTS[name];
  return isCryEffect(effect) ? [] : [[name, effect] as const];
});

/** The loudest the effect's voices ever add up to. */
function peakGain(effect: ToneEffect): number {
  return Math.max(
    ...effect.tones.map((tone) => {
      const at = (tone.delay ?? 0) + 0.01;
      return effect.tones
        .filter((other) => (other.delay ?? 0) <= at && at < (other.delay ?? 0) + other.duration)
        .reduce((total, other) => total + other.volume, 0);
    }),
  );
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return path.endsWith('.ts') && !path.endsWith('.test.ts') ? [path] : [];
  });
}

describe('the sound-effect vocabulary', () => {
  it.each(effects)('%s is short enough for its channel', (_name, effect) => {
    expect(effect.tones.length).toBeGreaterThan(0);
    expect(soundEffectLength(effect)).toBeLessThanOrEqual(LONGEST[effect.channel]);
  });

  it.each(effects)('%s ends: nothing in it can outlive the scene that asked for it', (_name, effect) => {
    for (const tone of effect.tones) {
      expect(Number.isFinite(tone.duration)).toBe(true);
      expect(tone.duration).toBeGreaterThan(0);
      expect(tone.delay ?? 0).toBeGreaterThanOrEqual(0);
    }
  });

  it.each(effects)('%s stays inside a comfortable loudness', (_name, effect) => {
    for (const tone of effect.tones) {
      expect(tone.volume).toBeGreaterThan(0);
      expect(tone.volume).toBeLessThanOrEqual(0.1);
    }
    expect(peakGain(effect)).toBeLessThanOrEqual(0.22);
  });

  it.each(effects)('%s stays where a laptop speaker can say it and an ear can bear it', (_name, effect) => {
    for (const tone of effect.tones) {
      for (const frequency of [tone.frequency, tone.slideTo ?? tone.frequency]) {
        expect(frequency).toBeGreaterThanOrEqual(80);
        expect(frequency).toBeLessThanOrEqual(tone.wave === 'noise' ? 6000 : 1600);
      }
    }
  });

  it('gives every moment a sound of its own', () => {
    const signature = (effect: ToneEffect): string =>
      effect.tones
        .map((tone) => `${tone.wave}:${tone.frequency}>${tone.slideTo ?? ''}@${tone.delay ?? 0}`)
        .join('|');
    const seen = new Map<string, string>();
    for (const [name, effect] of effects) {
      const key = signature(effect);
      expect(seen.get(key), `${name} sounds exactly like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, name);
    }
  });

  it('keeps the footstep the quietest thing the map says, and nothing but noise', () => {
    // Filtered noise carries about a third of the level a tone of the same gain
    // does (measured: the rustle peaks near 0.015 against the cursor's 0.030),
    // so being under every other world effect on paper is comfortably under on air.
    // A held note is as loud all through as a struck one is for an instant, so
    // it is written about a third as high to be heard as loudly: it is judged by
    // what it carries over its whole length, as a struck one that long would.
    const loudest = (effect: ToneEffect) => Math.max(...effect.tones.map((tone) => tone.volume));
    const carried = (effect: ToneEffect) => effect.tones.reduce((sum, tone) => (
      sum + tone.volume ** 2 * tone.duration * (tone.holds ? 0.7 : 1 / (2 * Math.log(tone.volume / 0.0001)))
    ), 0);
    const rustle: ToneEffect = SOUND_EFFECTS.grassRustle;
    expect(rustle.tones.every((tone) => tone.wave === 'noise')).toBe(true);
    for (const [name, effect] of effects) {
      if (name !== 'grassRustle' && effect.channel === 'world') {
        const measure = effect.tones.some((tone) => tone.holds) ? carried : loudest;
        expect(measure(effect), name).toBeGreaterThan(measure(rustle));
      }
    }
  });

  it("keeps the player's own feet under the quietest thing the map says", () => {
    const feet = effects.filter(([, effect]) => effect.channel === 'feet');
    expect(feet.map(([name]) => name)).toEqual(['footSoft', 'footHard', 'footBoards', 'freewheel']);
    const rustle = peakGain(SOUND_EFFECTS.grassRustle);
    for (const [name, effect] of feet) {
      expect(peakGain(effect), name).toBeLessThan(rustle);
    }
  });

  it('holds a noise that slides, or cuts it short, so the slide is heard', () => {
    // A struck note is a tenth of itself after a third of its length, so a
    // slide written over half a second was over before it had moved.
    for (const [name, effect] of effects) {
      for (const tone of effect.tones) {
        if (tone.wave === 'noise' && tone.slideTo !== undefined && !tone.holds) {
          expect(tone.duration, name).toBeLessThanOrEqual(0.3);
        }
      }
    }
  });

  it('gives the Raid Arena its own channel, so a chirp or a step never cuts the crowd off', () => {
    for (const name of ['crowdRoar', 'crowdCheer', 'crowdClap', 'crowdGroan', 'diveWind', 'torchCrackle', 'pitDraught'] as const) {
      expect(SOUND_EFFECTS[name].channel, name).toBe('hall');
    }
    expect(SOUND_EFFECTS.partnerHappy.channel).not.toBe('hall');
  });

  it('describes every effect for the sound board', () => {
    for (const [, effect] of effects) {
      expect(effect.moment.length).toBeGreaterThan(8);
    }
  });

  it('has no effect that nothing in the game plays', () => {
    const game = sourceFiles(join(__dirname, '..'))
      .filter((path) => !path.endsWith('soundEffects.ts') && !path.endsWith('TestLabScene.ts'))
      .map((path) => readFileSync(path, 'utf8'))
      .join('\n');
    // A cry's stand-in is played by `AudioManager` whenever the cry cannot be.
    const standIns: readonly string[] = SOUND_EFFECT_NAMES.flatMap((name) => {
      const effect = SOUND_EFFECTS[name];
      return isCryEffect(effect) && effect.standIn ? [effect.standIn] : [];
    });
    for (const name of SOUND_EFFECT_NAMES) {
      expect(game.includes(`'${name}'`) || standIns.includes(name), `${name} is defined but never played`).toBe(
        true,
      );
    }
  });

  it('leaves music out of it: no scene reaches past play() for a tone of its own', () => {
    for (const path of sourceFiles(join(__dirname, '..', 'scenes'))) {
      const source = readFileSync(path, 'utf8');
      expect(source, path).not.toMatch(/createOscillator|new AudioContext/);
    }
  });

  it('ducks the music for a fanfare, the one-off stings, the crowd and OAK, and for nothing that goes on', () => {
    const ducking = effects.filter(([, effect]) => ducksMusic(effect)).map(([name]) => name);
    for (const [name, effect] of effects) {
      if (effect.channel === 'fanfare') {
        expect(ducking, name).toContain(name);
      }
      if (effect.channel === 'ui' || effect.channel === 'world' || effect.channel === 'heart' || effect.channel === 'battle') {
        expect(ducking, `${name} would duck the music on every step`).not.toContain(name);
      }
    }
    // Everybody in the stands, a hunter's own way in, and the radio.
    for (const name of ['crowdRoar', 'crowdCheer', 'crowdClap', 'crowdGroan', 'standsOoh', 'standsGasp', 'applause', 'loreleiIce', 'brunoStamp', 'agathaShadow', 'blueScan', 'lanceWings', 'oakRings'] as const) {
      expect(ducking).toContain(name);
    }
    // The rhythmic alerts would hold the music down for a whole chase.
    for (const name of ['hunterNear', 'clockUrgent', 'lowHp'] as const) {
      expect(ducking).not.toContain(name);
    }
  });
});
