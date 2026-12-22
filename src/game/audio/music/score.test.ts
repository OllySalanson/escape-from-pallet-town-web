import { describe, expect, it } from 'vitest';
import { parseChord, partGains, pitchToMidi, writeTune, type PartSource } from './score';
import { testTune } from './testTune.testkit';

const over = (chords: string, part: PartSource) => writeTune({ id: 'one', bpm: 60, db: 0, chords, parts: [part] });

describe('a tune written down', () => {
  it('puts every note where its beats add up to', () => {
    const tune = testTune();
    const melody = tune.notes.filter((note) => tune.parts[note.part].name === 'tune').map((note) => note.at);
    // Nobody plays dead on the beat, and nobody is as much as a fiftieth of a second off it.
    [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6].forEach((beat, index) => expect(Math.abs(melody[index] - beat)).toBeLessThan(0.02));
  });

  it('refuses a bar that does not add up, by name, and a word it cannot read', () => {
    expect(() => over('C | F', { name: 'horn', on: 'horn', db: 0, line: 'c4:4 | c4:3' })).toThrow(/horn bar 2: 3 beats, not 4/);
    expect(() => over('C', { name: 'horn', on: 'horn', db: 0, line: 'c4:2 h4:2' })).toThrow(/horn bar 1/);
    expect(() => over('C | F', { name: 'horn', on: 'horn', db: 0, line: 'c4:4' })).toThrow(/1 bars written, 2 in the tune/);
    expect(() => over('C | F', { name: 'harp', on: 'harp', db: 0, figures: { a: '1 2' }, plan: 'a' })).toThrow(/a plan of 1 bars, 2 in the tune/);
  });

  it('gives a figure only the notes of the chord it is under', () => {
    const tune = over('Cm | Ab7 | F/A', { name: 'harp', on: 'harp', db: 0, figures: { a: '1 2 3 4 5 4 3 2' }, plan: 'aaa', floor: 'c4' });
    const allowed = [
      [0, 3, 7],
      [8, 0, 3, 6],
      [5, 9, 0],
    ];
    for (const note of tune.notes) {
      expect(allowed[Math.floor(note.at / 4 + 0.01)]).toContain(note.midi % 12);
      expect(note.midi).toBeGreaterThanOrEqual(pitchToMidi('c4'));
    }
  });

  it('reads pitches and chords, and says which it could not', () => {
    expect(pitchToMidi('a4')).toBe(69);
    expect(pitchToMidi('eb5')).toBe(75);
    expect(() => pitchToMidi('q4')).toThrow(/Not a pitch: q4/);
    expect(() => parseChord('Hm')).toThrow(/Not a chord: Hm/);
  });

  it('turns the dials into a loudness for each part', () => {
    expect(partGains(testTune(), { bell: 0.5 })).toEqual([1, 0.5, 1]);
    expect(partGains(testTune('quiet', { db: -20 }), {})[0]).toBeCloseTo(0.1);
  });
});
