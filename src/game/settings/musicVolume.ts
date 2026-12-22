/**
 * How loud the music is, apart from the sound effects (the captain, 22 Dec
 * 2026: music is coming back, and whoever finds it annoying has one place to
 * turn it down without losing the game's noises). Changed in SETTINGS
 * (`scenes/ControlsScene.ts`), heard through `AudioManager.setMusicVolume`.
 *
 * A per-browser convenience, kept as the mute is, never part of the save.
 */
export const MUSIC_VOLUME_STORAGE_KEY = 'escape-from-pallet-town.music-volume';

/**
 * What each step does to the music's own level. The third is the level the
 * tunes are written at, about 6dB under the middle sound effect, and the last
 * is level with it. Each step is a change anybody hears. 0 is off, and off
 * means nothing is played, not that it is played at nothing.
 */
const GAINS = [0, 0.35, 0.6, 1, 1.5, 2.2] as const;

export const LOUDEST_MUSIC = GAINS.length - 1;
export const DEFAULT_MUSIC_VOLUME = 3;

export interface MusicVolumeStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const musicGainAt = (volume: number): number => GAINS[clampVolume(volume)];

export function clampVolume(volume: number): number {
  return Math.max(0, Math.min(LOUDEST_MUSIC, Math.round(volume)));
}

/** The step the player last chose, or the ordinary one where there is none or it cannot be read. */
export function storedMusicVolume(store: MusicVolumeStore | null): number {
  try {
    const kept = store?.getItem(MUSIC_VOLUME_STORAGE_KEY);
    return kept && /^[0-5]$/.test(kept) ? Number(kept) : DEFAULT_MUSIC_VOLUME;
  } catch {
    return DEFAULT_MUSIC_VOLUME;
  }
}

/** Keeps the choice for this browser. One that refuses keeps it for this visit only. */
export function storeMusicVolume(volume: number, store: MusicVolumeStore | null): void {
  try {
    store?.setItem(MUSIC_VOLUME_STORAGE_KEY, String(clampVolume(volume)));
  } catch {
    // Heard now, forgotten next time.
  }
}
