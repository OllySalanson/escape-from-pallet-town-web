import type { AudioTheme } from '../AudioManager';
import { MusicPlayer } from './MusicPlayer';
import { makeSamplesHere, makeSamplesInWorker } from './sampleMaker';
import type { Tune } from './score';

/**
 * Everything the music needs, as one part of the game that is fetched the
 * first time a tune is going to be heard and never before: with the music
 * switched off or turned down to nothing, a player downloads none of it.
 */

/** Which tune belongs to which moment. Empty until the captain has picked them by ear. */
const TUNES: Readonly<Partial<Record<AudioTheme, () => Tune>>> = {};

const written = new Map<AudioTheme, Tune>();

/** The tune for a moment, written out the first time it is asked for, or null where there is none. */
export function tuneFor(theme: AudioTheme): Tune | null {
  const been = written.get(theme);
  if (been) return been;
  const tune = TUNES[theme]?.() ?? null;
  if (tune) written.set(theme, tune);
  return tune;
}

export function createMusicPlayer(context: AudioContext, out: AudioNode): MusicPlayer {
  const makeSample =
    typeof Worker === 'undefined'
      ? makeSamplesHere()
      : makeSamplesInWorker(() => new Worker(new URL('./sampleWorker.ts', import.meta.url), { type: 'module' }));
  return new MusicPlayer(context, out, makeSample);
}
