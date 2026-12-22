import { describe, expect, it } from 'vitest';
import { clampVolume, DEFAULT_MUSIC_VOLUME, LOUDEST_MUSIC, musicGainAt, MUSIC_VOLUME_STORAGE_KEY, storedMusicVolume, storeMusicVolume } from './musicVolume';

const keeping = (kept: string | null = null) => {
  let value = kept;
  return { getItem: () => value, setItem: (_key: string, next: string) => void (value = next) };
};

describe('the music volume', () => {
  it('is off at nothing, the tunes as written where it starts, and louder every step', () => {
    expect(musicGainAt(0)).toBe(0);
    expect(musicGainAt(DEFAULT_MUSIC_VOLUME)).toBe(1);
    for (let step = 1; step <= LOUDEST_MUSIC; step += 1) {
      // Three decibels and more: a step nobody can hear is a press that did nothing.
      expect(musicGainAt(step)).toBeGreaterThan(Math.max(0.1, musicGainAt(step - 1) * 1.4));
    }
  });

  it('is remembered by the browser, and off is remembered as off', () => {
    const store = keeping();
    expect(storedMusicVolume(store)).toBe(DEFAULT_MUSIC_VOLUME);
    storeMusicVolume(0, store);
    expect(storedMusicVolume(store)).toBe(0);
    storeMusicVolume(99, store);
    expect(storedMusicVolume(store)).toBe(LOUDEST_MUSIC);
  });

  it('is the ordinary one where what was kept is nonsense, or nothing can be kept', () => {
    for (const nonsense of ['', '9', '-1', 'loud', '3.5']) expect(storedMusicVolume(keeping(nonsense))).toBe(DEFAULT_MUSIC_VOLUME);
    const refusing = {
      getItem: (): string => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(storedMusicVolume(refusing)).toBe(DEFAULT_MUSIC_VOLUME);
    expect(() => storeMusicVolume(2, refusing)).not.toThrow();
    expect(storedMusicVolume(null)).toBe(DEFAULT_MUSIC_VOLUME);
    expect(MUSIC_VOLUME_STORAGE_KEY).toMatch(/^escape-from-pallet-town\./);
    expect(clampVolume(-4)).toBe(0);
  });
});
