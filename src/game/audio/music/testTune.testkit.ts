import type { Sample } from './instruments';
import type { SampleMaker } from './sampleMaker';
import { writeTune, type Tune, type TuneSource } from './score';

/**
 * A tune for the tests, and nobody's idea of music: two-second bars, a melody
 * that starts on the first beat, a bell let in by a dial, and a horn whose
 * first note does not come until the third bar.
 */
export const testTune = (id = 'test', more: Partial<TuneSource> = {}): Tune =>
  writeTune({
    id,
    beatsPerBar: 4,
    bpm: 120,
    db: 0,
    chords: 'C | F | G | C',
    parts: [
      { name: 'tune', on: 'flute', db: 0, line: 'c4:1 e4:1 g4:1 c5:1 | f4:2 a4:2 | g4:2 b4:2 | c5:4' },
      { name: 'bell', on: 'celesta', db: 0, layer: 'bell', line: 'c5:2 g5:2 | c5:2 a5:2 | d5:2 g5:2 | c5:4' },
      { name: 'late horn', on: 'horn', db: 0, line: 'r:4 | r:4 | g3:4 | c4:4' },
    ],
    layers: ({ bell = 0 }) => ({ bell }),
    ...more,
  });

/** Samples with nothing in them, made at once, and a count of what was asked for. */
export function quietSamples(): { readonly make: SampleMaker; readonly made: string[] } {
  const made: string[] = [];
  return {
    made,
    make: (name, midi) => {
      made.push(`${name}:${midi}`);
      const sample: Sample = { data: new Float32Array(8), hz: 440 };
      return Promise.resolve(sample);
    },
  };
}
