import type { InstrumentName } from './instruments';

/**
 * How a tune is written down, and how it becomes notes with times on them.
 *
 * A tune is a list of chords, one entry a bar, and the parts that play over
 * them. A part is either a **line** (a melody, written out note by note) or a
 * **figure** (a pattern that asks the bar's chord for its notes, so it can
 * never play one that is not in it). Everything is text, so a whole tune is a
 * couple of kilobytes and a wrong bar is a test failure rather than a wrong
 * sound: a bar that does not add up is refused by name.
 */

/** Notes the player schedules. Times are in seconds from the top of the tune. */
export interface TuneNote {
  readonly at: number;
  readonly seconds: number;
  readonly midi: number;
  /** 0 to 1. */
  readonly touch: number;
  readonly part: number;
}

export interface TunePart {
  readonly name: string;
  readonly instrument: InstrumentName;
  /** Loudness beside a part at 0, in decibels. */
  readonly db: number;
  /** -1 left to 1 right. */
  readonly pan: number;
  /** How much of it goes to the room, 0 to 1. */
  readonly room: number;
  /** Which of the tune's layers it belongs to; one with none always plays. */
  readonly layer: string | null;
}

/** What the game is doing, 0 to 1 a dial: how much of the town is home, how hard the clock presses. */
export type TuneState = Readonly<Record<string, number>>;

export interface Tune {
  readonly id: string;
  readonly beatsPerBar: number;
  readonly secondsPerBeat: number;
  readonly bars: number;
  /** What brings the whole of it to the loudness music is played at, in decibels: measured, never guessed. */
  readonly db: number;
  /** The bar it goes back to at the end: past the opening flourish, if there is one. */
  readonly loopFrom: number;
  /**
   * Where it comes in when it has played before. A raid is stopped by every
   * fight in it, so it carries on where it was, or a raid with six fights would
   * be its first forty seconds six times. A fight comes in at a different place
   * each time, for the same reason.
   */
  readonly comesBack: 'at the top' | 'where it was' | 'another way in';
  /** The bars it may come in at, from 0, for `another way in`. */
  readonly waysIn: readonly number[];
  /** The chords of each bar, for asking whether a melody sits on them. */
  readonly harmony: readonly (readonly Chord[])[];
  readonly parts: readonly TunePart[];
  readonly notes: readonly TuneNote[];
  /** The gain of each layer, 0 to 1, for what the game is doing now. */
  readonly layers: (state: TuneState) => Readonly<Record<string, number>>;
}

interface PartCommon {
  readonly name: string;
  readonly on: InstrumentName;
  readonly db: number;
  readonly pan?: number;
  readonly room?: number;
  readonly layer?: string;
  /** How much of its written length a note is held for. */
  readonly hold?: number;
  /** Up or down from what is written, in semitones. */
  readonly shift?: number;
}

export interface LinePart extends PartCommon {
  /** Bars between `|`; each note `pitch:beats`, `r` for a rest, `'` after it for short, `!` for a push. */
  readonly line: string;
  /** Which bars of the line to play, when not all of them: `17-32`. */
  readonly bars?: string;
}

export interface FigurePart extends PartCommon {
  /**
   * Patterns by letter, each a bar cut into as many equal steps as it has
   * words. `.` is a rest and `-` holds the last note. For a chord part a digit
   * is that note of the chord, counted up from `floor`, and `135` is three at
   * once. For a bass part `r` is the root, `f` the fifth, `t` the third, `o`
   * the root an octave up and `n` a step towards the next bar's root. For a
   * drum `x` is a hit, `o` a soft one.
   */
  readonly figures: Readonly<Record<string, string>>;
  /** Which figure each bar plays, a letter a bar; spaces are only for reading, `.` is a bar's rest. */
  readonly plan: string;
  /** The lowest note it may use. */
  readonly floor?: string;
}

export type PartSource = LinePart | FigurePart;

export interface TuneSource {
  readonly id: string;
  readonly bpm: number;
  readonly db: number;
  readonly beatsPerBar?: number;
  /** Where the second half of a beat falls: 0.5 is even, 0.62 has a bounce. */
  readonly swing?: number;
  readonly chords: string;
  readonly loopFrom?: number;
  readonly comesBack?: Tune['comesBack'];
  readonly waysIn?: readonly number[];
  readonly parts: readonly PartSource[];
  readonly layers?: (state: TuneState) => Readonly<Record<string, number>>;
}

const STEPS: Readonly<Record<string, number>> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** `c4` is 60, `bb3` is 58, `f#5` is 78. */
export function pitchToMidi(pitch: string): number {
  const match = /^([a-g])([#b]?)(-?\d)$/.exec(pitch);
  if (!match) {
    throw new Error(`Not a pitch: ${pitch}`);
  }
  const bend = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  return 12 * (Number(match[3]) + 1) + STEPS[match[1]] + bend;
}

const QUALITIES: Readonly<Record<string, readonly number[]>> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '5': [0, 7],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  add9: [0, 2, 4, 7],
  madd9: [0, 2, 3, 7],
  sus4: [0, 5, 7],
  sus2: [0, 2, 7],
  '7sus4': [0, 5, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim: [0, 3, 6],
};

export interface Chord {
  readonly name: string;
  readonly root: number;
  readonly bass: number;
  /** Pitch classes, 0 to 11. */
  readonly tones: readonly number[];
}

export function parseChord(name: string): Chord {
  const match = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(name);
  const shape = match ? QUALITIES[match[3]] : undefined;
  if (!match || !shape) {
    throw new Error(`Not a chord: ${name}`);
  }
  const place = (letter: string, bend: string): number => (STEPS[letter.toLowerCase()] + (bend === '#' ? 1 : bend === 'b' ? -1 : 0) + 12) % 12;
  const root = place(match[1], match[2]);
  return {
    name,
    root,
    bass: match[4] ? place(match[4], match[5] ?? '') : root,
    tones: shape.map((step) => (root + step) % 12),
  };
}

export function chordsByBar(chords: string): readonly (readonly Chord[])[] {
  return chords
    .split('|')
    .map((bar) => bar.trim())
    .filter((bar) => bar !== '')
    .map((bar) => bar.split(/\s+/).map(parseChord));
}

interface WrittenNote {
  readonly beat: number;
  readonly beats: number;
  readonly midi: number;
  readonly touch: number;
}

/** How hard a note is leant on for where it falls: the first beat most, between beats least. */
const lean = (beatInBar: number, beatsPerBar: number): number => {
  if (beatInBar === 0) return 1;
  if (beatInBar === beatsPerBar / 2) return 0.93;
  return Number.isInteger(beatInBar) ? 0.88 : 0.8;
};

function barsWanted(range: string | undefined, bars: number): (bar: number) => boolean {
  if (range === undefined) return () => true;
  const spans = range.split(',').map((span) => {
    const [from, to = from] = span.split('-').map(Number);
    return [from - 1, to - 1] as const;
  });
  return (bar) => bar < bars && spans.some(([from, to]) => bar >= from && bar <= to);
}

function readLine(source: LinePart, bars: number, beatsPerBar: number): WrittenNote[] {
  const written = source.line
    .split('|')
    .map((bar) => bar.trim())
    .filter((bar) => bar !== '');
  if (written.length !== bars) {
    throw new Error(`${source.name}: ${written.length} bars written, ${bars} in the tune`);
  }
  const wanted = barsWanted(source.bars, bars);
  const notes: WrittenNote[] = [];
  written.forEach((bar, index) => {
    let beat = 0;
    for (const word of bar.split(/\s+/)) {
      const match = /^([a-g][#b]?-?\d|r)(['!]*):(\d*\.?\d+)$/.exec(word);
      if (!match) {
        throw new Error(`${source.name} bar ${index + 1}: cannot read ${word}`);
      }
      const beats = Number(match[3]);
      if (match[1] !== 'r' && wanted(index)) {
        const short = match[2].includes("'");
        const push = match[2].includes('!');
        notes.push({
          beat: index * beatsPerBar + beat,
          beats: beats * (short ? 0.5 : (source.hold ?? 0.94)),
          midi: pitchToMidi(match[1]) + (source.shift ?? 0),
          touch: Math.min(1, lean(beat, beatsPerBar) * (push ? 1.15 : 1)),
        });
      }
      beat += beats;
    }
    if (Math.abs(beat - beatsPerBar) > 1e-6) {
      throw new Error(`${source.name} bar ${index + 1}: ${beat} beats, not ${beatsPerBar}`);
    }
  });
  return notes;
}

/** The chord's own notes from `floor` up, as many as are asked for. */
function chordFrom(chord: Chord, floor: number, count: number): number[] {
  const notes: number[] = [];
  for (let midi = floor; notes.length < count; midi += 1) {
    if (chord.tones.includes(midi % 12)) {
      notes.push(midi);
    }
  }
  return notes;
}

const placeAbove = (tone: number, floor: number): number => floor + ((tone - (floor % 12) + 12) % 12);

function bassNote(word: string, chord: Chord, next: Chord, floor: number): number {
  const root = placeAbove(chord.bass, floor);
  if (word === 'r') return root;
  if (word === 'o') return root + 12;
  const fifth = chord.tones.find((tone) => [6, 7].includes((tone - chord.root + 12) % 12)) ?? chord.root;
  const third = chord.tones.find((tone) => [3, 4, 5].includes((tone - chord.root + 12) % 12)) ?? fifth;
  if (word === 'f') return placeAbove(fifth, root);
  if (word === 't') return placeAbove(third, root);
  if (word === 'n') {
    // One semitone off where it is going: a note of this chord if either side is one, else the side it is already on.
    const target = placeAbove(next.bass, floor);
    if (target !== root) {
      const inChord = [target - 1, target + 1].find((midi) => chord.tones.includes(midi % 12));
      if (inChord !== undefined) return inChord;
    }
    return target > root ? target - 1 : target === root ? root : target + 1;
  }
  throw new Error(`Not a bass step: ${word}`);
}

const isDrum = (on: InstrumentName): boolean => ['kick', 'tom', 'brush', 'shaker', 'wood', 'wash', 'thud'].includes(on);
const isBass = (on: InstrumentName, figure: string): boolean => /[rfton]/.test(figure) && !isDrum(on);

function readFigures(source: FigurePart, chords: readonly (readonly Chord[])[], beatsPerBar: number): WrittenNote[] {
  const plan = source.plan.replace(/\s+/g, '');
  if (plan.length !== chords.length) {
    throw new Error(`${source.name}: a plan of ${plan.length} bars, ${chords.length} in the tune`);
  }
  const floor = pitchToMidi(source.floor ?? 'c4') + (source.shift ?? 0);
  const notes: WrittenNote[] = [];
  [...plan].forEach((letter, bar) => {
    if (letter === '.') return;
    const figure = source.figures[letter];
    if (figure === undefined) {
      throw new Error(`${source.name} bar ${bar + 1}: no figure ${letter}`);
    }
    const words = figure.trim().split(/\s+/);
    const step = beatsPerBar / words.length;
    const bass = isBass(source.on, figure);
    words.forEach((word, index) => {
      if (word === '.' || word === '-') return;
      let steps = 1;
      while (words[index + steps] === '-') steps += 1;
      const inBar = index * step;
      const chordsNow = chords[bar];
      const share = Math.floor((inBar / beatsPerBar) * chordsNow.length + 1e-9);
      const chord = chordsNow[share];
      const next = chordsNow[share + 1] ?? chords[(bar + 1) % chords.length][0];
      const beat = bar * beatsPerBar + inBar;
      const beats = steps * step * (source.hold ?? 0.9);
      const touch = lean(inBar, beatsPerBar);
      if (isDrum(source.on)) {
        notes.push({ beat, beats, midi: 60, touch: word === 'o' ? touch * 0.5 : touch });
      } else if (bass) {
        notes.push({ beat, beats, midi: bassNote(word, chord, next, floor), touch });
      } else {
        const wanted = [...word].map(Number);
        const ladder = chordFrom(chord, floor, Math.max(...wanted));
        wanted.forEach((place) => notes.push({ beat, beats, midi: ladder[place - 1], touch }));
      }
    });
  });
  return notes;
}

/** A hair early or late, a hair softer or harder: a band rather than a clock. The same every time. */
function humanTouch(part: number, index: number): { late: number; soft: number } {
  let hash = Math.imul(part * 73856093 + index * 19349663 + 0x9e37, 0x45d9f3b);
  hash = (hash ^ (hash >>> 15)) >>> 0;
  return { late: ((hash % 1000) / 1000) * 0.012, soft: 0.92 + (((hash >>> 10) % 1000) / 1000) * 0.08 };
}

export function writeTune(source: TuneSource): Tune {
  const beatsPerBar = source.beatsPerBar ?? 4;
  const chords = chordsByBar(source.chords);
  const secondsPerBeat = 60 / source.bpm;
  const swing = source.swing ?? 0.5;
  // Moves everything between two beats together, so a short note stays short and nothing overlaps.
  const swung = (beat: number): number => {
    const whole = Math.floor(beat + 1e-9);
    const rest = beat - whole;
    return whole + (rest < 0.5 ? rest * 2 * swing : swing + (rest - 0.5) * 2 * (1 - swing));
  };
  const notes: TuneNote[] = [];
  source.parts.forEach((part, index) => {
    const written = 'line' in part ? readLine(part, chords.length, beatsPerBar) : readFigures(part, chords, beatsPerBar);
    written.forEach((note, place) => {
      const human = humanTouch(index, place);
      const from = swung(note.beat) * secondsPerBeat;
      const to = swung(note.beat + note.beats) * secondsPerBeat;
      notes.push({ at: from + human.late, seconds: Math.max(0.03, to - from), midi: note.midi, touch: note.touch * human.soft, part: index });
    });
  });
  notes.sort((a, b) => a.at - b.at);
  return {
    id: source.id,
    beatsPerBar,
    secondsPerBeat,
    bars: chords.length,
    db: source.db,
    loopFrom: source.loopFrom ?? 0,
    comesBack: source.comesBack ?? 'at the top',
    waysIn: source.waysIn ?? [0],
    harmony: chords,
    parts: source.parts.map((part) => ({
      name: part.name,
      instrument: part.on,
      db: part.db,
      pan: part.pan ?? 0,
      room: part.room ?? 0.2,
      layer: part.layer ?? null,
    })),
    notes,
    layers: source.layers ?? (() => ({})),
  };
}

export const barSeconds = (tune: Tune): number => tune.beatsPerBar * tune.secondsPerBeat;
export const tuneSeconds = (tune: Tune): number => tune.bars * barSeconds(tune);
export const loopSeconds = (tune: Tune): number => (tune.bars - tune.loopFrom) * barSeconds(tune);

/** The gain of every part, in order, for what the game is doing now. */
export function partGains(tune: Tune, state: TuneState): number[] {
  const layers = tune.layers(state);
  return tune.parts.map((part) => 10 ** ((part.db + tune.db) / 20) * (part.layer === null ? 1 : (layers[part.layer] ?? 0)));
}
