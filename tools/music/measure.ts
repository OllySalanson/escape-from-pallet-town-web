import { loudnessFilters, midiToHz, SAMPLE_RATE } from '../../src/game/audio/music/instruments';
import { barSeconds, loopSeconds, partGains, type Tune, type TuneState } from '../../src/game/audio/music/score';
import { fft, mixdown, sampleFor, type Mix } from './mixdown';

/** Loudness the way broadcasters measure it (ITU-R BS.1770, gated), in LUFS, and the loudest three seconds. */
export function loudness(mix: Mix): { readonly whole: number; readonly loudest: number; readonly quietest: number } {
  const step = Math.round(mix.rate * 0.1);
  const powers: number[] = [];
  const filters = [loudnessFilters(mix.rate), loudnessFilters(mix.rate)];
  let sum = 0;
  for (let frame = 0; frame < mix.left.length; frame += 1) {
    sum += filters[0](mix.left[frame]) ** 2 + filters[1](mix.right[frame]) ** 2;
    if ((frame + 1) % step === 0) {
      powers.push(sum / step);
      sum = 0;
    }
  }
  const windows = (count: number): number[] => {
    const all: number[] = [];
    for (let at = 0; at + count <= powers.length; at += 1) {
      let total = 0;
      for (let k = 0; k < count; k += 1) total += powers[at + k];
      all.push(total / count);
    }
    return all;
  };
  const lufs = (power: number): number => -0.691 + 10 * Math.log10(Math.max(1e-12, power));
  const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
  const blocks = windows(4).filter((power) => lufs(power) > -70);
  const gate = lufs(mean(blocks)) - 10;
  const seconds = windows(30).map(lufs);
  return {
    whole: lufs(mean(blocks.filter((power) => lufs(power) > gate))),
    loudest: Math.max(...seconds),
    quietest: Math.min(...seconds),
  };
}

export function peak(mix: Mix): { readonly db: number; readonly clipped: number } {
  let most = 0;
  let clipped = 0;
  for (let frame = 0; frame < mix.left.length; frame += 1) {
    const value = Math.max(Math.abs(mix.left[frame]), Math.abs(mix.right[frame]));
    most = Math.max(most, value);
    if (value >= 1) clipped += 1;
  }
  return { db: 20 * Math.log10(Math.max(1e-9, most)), clipped };
}

/** Where the energy is: the share between 2 and 5kHz, where the ear is touchiest, and above 5kHz. */
export function brightness(mix: Mix): { readonly sharp: number; readonly hiss: number; readonly middle: number } {
  const size = 4096;
  const bands = [0, 0, 0];
  let total = 0;
  let weighted = 0;
  for (let at = 0; at + size <= mix.left.length; at += size * 4) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let k = 0; k < size; k += 1) re[k] = (mix.left[at + k] + mix.right[at + k]) * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / size));
    fft(re, im);
    for (let k = 1; k < size / 2; k += 1) {
      const hz = (k * mix.rate) / size;
      const power = re[k] ** 2 + im[k] ** 2;
      total += power;
      weighted += power * hz;
      if (hz >= 2000 && hz < 5000) bands[0] += power;
      if (hz >= 5000) bands[1] += power;
    }
  }
  return { sharp: bands[0] / total, hiss: bands[1] / total, middle: weighted / total };
}

export interface Clash {
  readonly bar: number;
  readonly notes: string;
  readonly seconds: number;
}

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const nameOf = (midi: number): string => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

/** Two notes a semitone apart (or an octave and a semitone) sounding together long enough to be heard rubbing. */
export function clashes(tune: Tune, state: TuneState = {}, atLeast = 0.3): Clash[] {
  const gains = partGains(tune, state);
  const heard = tune.notes
    .map((note) => {
      const part = tune.parts[note.part];
      const sample = sampleFor(part.instrument, note.midi);
      // A plucked note is gone when it has rung out, however long it is written.
      const ring = sample.loop ? note.seconds : Math.min(note.seconds + 0.15, sample.data.length / SAMPLE_RATE);
      return { ...note, seconds: ring, gain: (gains[note.part] / 10 ** (tune.db / 20)) * note.touch, name: part.name, drum: sample.hz === 0 };
    })
    .filter((note) => !note.drum && note.gain > 0.12);
  const found: Clash[] = [];
  heard.forEach((note, index) => {
    for (let k = index + 1; k < heard.length; k += 1) {
      const other = heard[k];
      if (other.at >= note.at + note.seconds) break;
      const apart = Math.abs(note.midi - other.midi);
      if (![1, 13].includes(apart)) continue;
      const together = Math.min(note.at + note.seconds, other.at + other.seconds) - other.at;
      if (together < atLeast) continue;
      found.push({
        bar: Math.floor(other.at / barSeconds(tune)) + 1,
        notes: `${note.name} ${nameOf(note.midi)} / ${other.name} ${nameOf(other.midi)}`,
        seconds: together,
      });
    }
  });
  return found;
}

/** What each bar plays, as text, so two bars can be asked whether they are the same bar. */
function barsAsText(tune: Tune, wanted: (part: string) => boolean): string[] {
  const bars = Array.from({ length: tune.bars }, () => [] as string[]);
  const bar = barSeconds(tune);
  for (const note of tune.notes) {
    const part = tune.parts[note.part];
    if (!wanted(part.name)) continue;
    const at = Math.floor(note.at / bar + 1e-6);
    bars[Math.min(tune.bars - 1, at)].push(`${part.name}@${Math.round(((note.at - at * bar) / bar) * 48)}:${note.midi}`);
  }
  return bars.map((notes) => notes.sort().join(' '));
}

export interface Repeats {
  /** Seconds before the whole band plays the same two bars running again. The loop itself if it never does. */
  readonly band: number;
  /** The same for the parts that carry a tune. */
  readonly tune: number;
  /** Two-bar phrases of the melody that come back unchanged inside one loop. */
  readonly phrases: number;
  /** Bars where the melody says nothing. */
  readonly rests: number;
}

export function repeats(tune: Tune, melody: readonly string[]): Repeats {
  const first = (bars: readonly string[]): { seconds: number; count: number } => {
    let least = Infinity;
    let count = 0;
    for (let a = tune.loopFrom; a + 1 < bars.length; a += 1) {
      for (let b = a + 2; b + 1 < bars.length; b += 1) {
        if (bars[a] === bars[b] && bars[a + 1] === bars[b + 1] && bars[a] !== '' && bars[a + 1] !== '') {
          least = Math.min(least, (b - a) * barSeconds(tune));
          count += 1;
        }
      }
    }
    return { seconds: Math.min(least, loopSeconds(tune)), count };
  };
  const band = first(barsAsText(tune, () => true));
  const lines = barsAsText(tune, (name) => melody.includes(name));
  const phrases = first(lines);
  return { band: band.seconds, tune: phrases.seconds, phrases: phrases.count, rests: lines.filter((bar) => bar === '').length };
}

/**
 * Whether the loop joins: the biggest step between two samples in the tenth of
 * a second round the join, beside the biggest anywhere else, and how the
 * loudness moves across it.
 */
export function join(tune: Tune, state: TuneState = {}): { readonly atJoin: number; readonly elsewhere: number; readonly gapDb: number } {
  // Four seconds either side is plenty of elsewhere, and every tail from before the join is in it.
  const end = tune.bars * barSeconds(tune);
  const mix = mixdown(tune, { passes: 2, state, window: [end - 4, end + 4] });
  const at = Math.round(4 * mix.rate);
  const reach = Math.round(mix.rate * 0.05);
  let atJoin = 0;
  let elsewhere = 0;
  for (let frame = 1; frame < mix.left.length; frame += 1) {
    const step = Math.max(Math.abs(mix.left[frame] - mix.left[frame - 1]), Math.abs(mix.right[frame] - mix.right[frame - 1]));
    if (Math.abs(frame - at) <= reach) atJoin = Math.max(atJoin, step);
    else elsewhere = Math.max(elsewhere, step);
  }
  const rms = (from: number, to: number): number => {
    let sum = 0;
    for (let frame = from; frame < to; frame += 1) sum += mix.left[frame] ** 2 + mix.right[frame] ** 2;
    return Math.sqrt(sum / (to - from));
  };
  const beat = Math.round(mix.rate * tune.secondsPerBeat);
  return { atJoin, elsewhere, gapDb: 20 * Math.log10((rms(at, at + beat) + 1e-9) / (rms(at - beat, at) + 1e-9)) };
}

export function highestNote(tune: Tune, state: TuneState = {}): { readonly note: string; readonly hz: number } {
  const gains = partGains(tune, state);
  const midi = Math.max(...tune.notes.filter((note) => gains[note.part] > 0.05 * 10 ** (tune.db / 20) && sampleFor(tune.parts[note.part].instrument, note.midi).hz > 0).map((note) => note.midi));
  return { note: nameOf(midi), hz: Math.round(midiToHz(midi)) };
}

/** Most notes sounding at once: what the browser has to carry. */
export function mostVoices(tune: Tune, state: TuneState = {}): number {
  const gains = partGains(tune, state);
  const edges: [number, number][] = [];
  for (const note of tune.notes) {
    if (gains[note.part] <= 0) continue;
    const sample = sampleFor(tune.parts[note.part].instrument, note.midi);
    const seconds = sample.loop ? note.seconds + 0.5 : Math.min(note.seconds + 1, sample.data.length / SAMPLE_RATE);
    edges.push([note.at, 1], [note.at + seconds, -1]);
  }
  edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let now = 0;
  let most = 0;
  for (const [, change] of edges) {
    now += change;
    most = Math.max(most, now);
  }
  return most;
}

/** Melody notes held a beat or more a semitone above a note of the chord under them: the ones that sound like a mistake. */
export function sour(tune: Tune, melody: readonly string[]): string[] {
  const bar = barSeconds(tune);
  return tune.notes.flatMap((note) => {
    if (!melody.includes(tune.parts[note.part].name) || note.seconds < tune.secondsPerBeat * 0.85) return [];
    const at = Math.floor(note.at / bar + 1e-6);
    const chords = tune.harmony[at];
    const chord = chords[Math.min(chords.length - 1, Math.floor(((note.at - at * bar) / bar) * chords.length + 1e-6))];
    const place = note.midi % 12;
    if (chord.tones.includes(place)) return [];
    return [`bar ${at + 1} ${nameOf(note.midi)} on ${chord.name}${chord.tones.includes((place + 11) % 12) ? ' SOUR' : ''}`];
  });
}
