/**
 * The band: every instrument the music is played on, made out of arithmetic.
 *
 * There are no recordings to ship. Each instrument is a short sample worked
 * out once, the way a handheld console kept a handful of small samples and
 * played them at different speeds for different notes. Nothing here needs a
 * browser, so a tune can be mixed and measured without one.
 *
 * Every tone is a sum of sines with its top harmonics turned down, never a raw
 * square: the old themes were raw squares, and they are what Olly found
 * "pretty annoying" (19 Sep 2026).
 */

/** Nothing here has anything to say above about 9kHz, so half the browser's own rate is half the memory. */
export const SAMPLE_RATE = 24000;

export type InstrumentName =
  | 'pocketLead'
  | 'pocketPluck'
  | 'pocketBass'
  | 'pocketBell'
  | 'ocarina'
  | 'flute'
  | 'reed'
  | 'horn'
  | 'strings'
  | 'cello'
  | 'harp'
  | 'pizz'
  | 'bassPluck'
  | 'celesta'
  | 'marimba'
  | 'hollow'
  | 'kick'
  | 'tom'
  | 'brush'
  | 'shaker'
  | 'wood'
  | 'wash'
  | 'thud';

export interface Sample {
  readonly data: Float32Array;
  /** The pitch it was worked out at, in Hz. Nothing for a drum, which has one pitch. */
  readonly hz: number;
  /** Seconds. A held instrument goes round between these for as long as the note lasts. */
  readonly loop?: readonly [number, number];
}

export interface Instrument {
  /** Seconds from silence to full. Never nothing: a sound that starts at once is a click. */
  readonly attack: number;
  /** Time constant of the fall after the note ends, in seconds. */
  readonly release: number;
  readonly drum?: boolean;
  /** Works out the sample for this pitch. */
  readonly make: (midi: number) => Sample;
}

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** One sample serves four semitones, so no note is played more than two away from its own. */
const ZONE = 4;
export const sampleMidi = (midi: number): number => Math.round(midi / ZONE) * ZONE;

/** The same noise every time, so the rustle that is measured is the rustle that plays. */
export function noiseSource(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return state / 0x80000000;
  };
}

/**
 * How loud a sample is to the ear, by the weighting broadcast loudness uses
 * (ITU-R BS.1770: a shelf up above 2kHz, a cut below 60Hz). Every sample is
 * brought to one loudness by it, so a part's level in a score means the same
 * thing on a bass as on a bell.
 */
export function earRms(data: Float32Array, from: number, to: number): number {
  // The standard's own two filters, worked out for this sample rate.
  const shelf = biquadShelf(1681.97, 3.9998, 0.7072);
  const cut = biquadHighPass(38.135, 0.5003);
  let sum = 0;
  for (let index = from; index < to; index += 1) {
    const value = cut(shelf(data[index]));
    sum += value * value;
  }
  return Math.sqrt(sum / Math.max(1, to - from));
}

type Filter = (value: number) => number;

function biquad(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Filter {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

function biquadShelf(hz: number, db: number, q: number, rate = SAMPLE_RATE): Filter {
  const k = Math.tan((Math.PI * hz) / rate);
  const vh = 10 ** (db / 20);
  const vb = vh ** 0.4996667741545416;
  const a0 = 1 + k / q + k * k;
  return biquad(vh + (vb * k) / q + k * k, 2 * (k * k - vh), vh - (vb * k) / q + k * k, a0, 2 * (k * k - 1), 1 - k / q + k * k);
}

function biquadHighPass(hz: number, q: number, rate = SAMPLE_RATE): Filter {
  const k = Math.tan((Math.PI * hz) / rate);
  const a0 = 1 + k / q + k * k;
  return biquad(a0, -2 * a0, a0, a0, 2 * (k * k - 1), 1 - k / q + k * k);
}

/** The two filters of the loudness standard at any rate, for the measuring tool. */
export const loudnessFilters = (rate: number): Filter => {
  const shelf = biquadShelf(1681.97, 3.9998, 0.7072, rate);
  const cut = biquadHighPass(38.135, 0.5003, rate);
  return (value) => cut(shelf(value));
};

function lowPass(data: Float32Array, hz: number): void {
  const share = 1 - Math.exp((-2 * Math.PI * hz) / SAMPLE_RATE);
  let held = 0;
  for (let index = 0; index < data.length; index += 1) {
    held += share * (data[index] - held);
    data[index] = held;
  }
}

function highPass(data: Float32Array, hz: number): void {
  const share = 1 - Math.exp((-2 * Math.PI * hz) / SAMPLE_RATE);
  let held = 0;
  for (let index = 0; index < data.length; index += 1) {
    held += share * (data[index] - held);
    data[index] -= held;
  }
}

/** Brings a sample to the one loudness every sample is at, and lets its last moment down gently. */
function finished(data: Float32Array, hz: number, options: { loop?: readonly [number, number]; heard?: number } = {}): Sample {
  const heard = Math.min(data.length, Math.round((options.heard ?? 0.35) * SAMPLE_RATE));
  const from = options.loop ? Math.round(options.loop[0] * SAMPLE_RATE) : 0;
  const to = options.loop ? Math.round(options.loop[1] * SAMPLE_RATE) : heard;
  const scale = 0.1 / Math.max(1e-6, earRms(data, from, to));
  for (let index = 0; index < data.length; index += 1) {
    data[index] *= scale;
  }
  if (!options.loop) {
    const tail = Math.min(data.length, Math.round(0.04 * SAMPLE_RATE));
    for (let index = 0; index < tail; index += 1) {
      data[data.length - 1 - index] *= index / tail;
    }
  }
  return { data, hz, ...(options.loop ? { loop: options.loop } : {}) };
}

interface Partial {
  /** Times the note's own pitch. */
  readonly ratio: number;
  readonly level: number;
  /** Seconds to fall to about a third. */
  readonly fall: number;
}

/** A struck or plucked thing: partials that each die away at their own pace. */
function struck(midi: number, seconds: number, partials: readonly Partial[], options: { knock?: number; heard?: number } = {}): Sample {
  const hz = midiToHz(midi);
  const data = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  for (const partial of partials) {
    const pitch = hz * partial.ratio;
    // Nothing near the top of what the sample can hold, where it would fold back as a whistle.
    if (pitch > SAMPLE_RATE * 0.4) {
      continue;
    }
    const turn = (2 * Math.PI * pitch) / SAMPLE_RATE;
    const keep = Math.exp(-1 / (partial.fall * SAMPLE_RATE));
    const cos = Math.cos(turn) * keep;
    const sin = Math.sin(turn) * keep;
    let x = partial.level;
    let y = 0;
    for (let index = 0; index < data.length; index += 1) {
      data[index] += y;
      const next = x * cos - y * sin;
      y = x * sin + y * cos;
      x = next;
    }
  }
  if (options.knock) {
    const noise = noiseSource(0x51ed + midi);
    const length = Math.round(0.02 * SAMPLE_RATE);
    let held = 0;
    for (let index = 0; index < length; index += 1) {
      held += 0.25 * (noise() - held);
      data[index] += held * options.knock * (1 - index / length) ** 2;
    }
  }
  return finished(data, hz, { heard: options.heard });
}

/** A plucked string: which harmonics sound is where it is plucked, and the high ones go first. */
function plucked(midi: number, seconds: number, options: { place: number; harmonics: number; slope: number; ring: number; damp: number; knock?: number }): Sample {
  const partials: Partial[] = [];
  for (let k = 1; k <= options.harmonics; k += 1) {
    const level = Math.abs(Math.sin(Math.PI * k * options.place)) / k ** options.slope;
    partials.push({ ratio: k * Math.sqrt(1 + 0.00012 * k * k), level, fall: options.ring / (1 + options.damp * (k - 1)) });
  }
  return struck(midi, seconds, partials, { knock: options.knock });
}

/** One turn of a tone that holds: the level of each harmonic, from the first. */
function turnOf(levels: readonly number[]): Float32Array {
  const size = 2048;
  const wave = new Float32Array(size + 1);
  levels.forEach((level, k) => {
    for (let index = 0; index <= size; index += 1) {
      // Each harmonic starts from its own place, or they all peak together.
      wave[index] += level * Math.sin((2 * Math.PI * (k + 1) * index) / size + k * k * 0.7);
    }
  });
  return wave;
}

const readTurn = (wave: Float32Array, turns: number): number => {
  const place = (turns - Math.floor(turns)) * (wave.length - 1);
  const at = Math.floor(place);
  return wave[at] + (wave[at + 1] - wave[at]) * (place - at);
};

/**
 * A tone that holds for as long as it is asked to. It goes round a loop that
 * is a whole number of turns of everything in it - the pitch, the wobble, the
 * voices beside it - so the join cannot be heard because there is not one.
 */
function held(
  midi: number,
  harmonicsAt: (hz: number) => readonly number[],
  options: { wobble?: number; voices?: readonly number[]; breath?: number; loopSeconds?: number; swell?: number } = {},
): Sample {
  const seconds = options.loopSeconds ?? 1;
  const lead = 0.4;
  const hz = Math.round(midiToHz(midi) * seconds) / seconds;
  const wave = turnOf(harmonicsAt(hz).filter((_, k) => (k + 1) * hz < SAMPLE_RATE * 0.4));
  const total = Math.round((lead + seconds) * SAMPLE_RATE);
  const loopLength = Math.round(seconds * SAMPLE_RATE);
  const data = new Float32Array(total);
  const voices = options.voices ?? [0];
  // Five wobbles a second, as a player's own breath does, and only once the note has settled.
  const wobbleHz = 5;
  const wobbleTurns = ((options.wobble ?? 0) / 100) * 0.0595 * (hz / (2 * Math.PI * wobbleHz));
  for (let index = 0; index < total; index += 1) {
    const time = index / SAMPLE_RATE;
    const settled = Math.min(1, Math.max(0, (time - 0.12) / (lead - 0.12)));
    const wobble = wobbleTurns * settled * Math.sin(2 * Math.PI * wobbleHz * time);
    let value = 0;
    voices.forEach((apart, voice) => {
      value += readTurn(wave, (hz + apart / seconds) * time + wobble + voice * 0.37);
    });
    data[index] = value;
  }
  if (options.breath) {
    const noise = noiseSource(0x2f6e + midi);
    const air = new Float32Array(loopLength * 2);
    for (let index = 0; index < loopLength; index += 1) {
      air[index] = noise();
      air[index + loopLength] = air[index];
    }
    lowPass(air, Math.min(6000, hz * 3));
    highPass(air, hz * 1.2);
    for (let index = 0; index < total; index += 1) {
      data[index] += air[loopLength + (index % loopLength)] * options.breath;
    }
  }
  if (options.swell) {
    for (let index = 0; index < total; index += 1) {
      const time = index / SAMPLE_RATE;
      data[index] *= 1 + options.swell * Math.sin((2 * Math.PI * time) / seconds);
    }
  }
  return finished(data, hz, { loop: [lead, lead + seconds] });
}

/** A pulse with its corners rubbed off: the handheld's own voice, heard through a cushion. */
const softPulse = (width: number, dullAbove: number) => (hz: number): number[] =>
  Array.from({ length: 14 }, (_, index) => {
    const k = index + 1;
    return (Math.sin(Math.PI * k * width) / k) / (1 + ((k * hz) / dullAbove) ** 2);
  });

const softSaw = (dullAbove: number, count = 18) => (hz: number): number[] =>
  Array.from({ length: count }, (_, index) => 1 / (index + 1) / (1 + (((index + 1) * hz) / dullAbove) ** 2));

/** A thing of noise or a falling thump: one sample, whatever note is written. */
function drum(seconds: number, paint: (data: Float32Array, noise: () => number) => void, heard = 0.12): Sample {
  const data = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  paint(data, noiseSource(0x7a31));
  return finished(data, 0, { heard });
}

function thump(data: Float32Array, from: number, to: number, drop: number, fall: number): void {
  let turns = 0;
  for (let index = 0; index < data.length; index += 1) {
    const time = index / SAMPLE_RATE;
    turns += (to + (from - to) * Math.exp(-time / drop)) / SAMPLE_RATE;
    data[index] += Math.sin(2 * Math.PI * turns) * Math.exp(-time / fall) * Math.min(1, time / 0.002);
  }
}

export const INSTRUMENTS: Readonly<Record<InstrumentName, Instrument>> = {
  // The handheld's band: soft pulses, a round bass, a glassy bell.
  pocketLead: { attack: 0.012, release: 0.05, make: (midi) => held(midi, softPulse(0.42, 2700), { wobble: 14 }) },
  pocketPluck: {
    attack: 0.004,
    release: 0.05,
    make: (midi) =>
      struck(
        midi,
        0.9,
        [1, 2, 3, 4, 5, 6].map((k) => ({ ratio: k, level: Math.abs(Math.sin(Math.PI * k * 0.3)) / k ** 1.05, fall: 0.34 / (1 + 0.4 * (k - 1)) })),
      ),
  },
  pocketBass: {
    attack: 0.006,
    release: 0.05,
    make: (midi) =>
      struck(
        midi,
        1.3,
        [1, 2, 3, 4, 5].map((k) => ({ ratio: k, level: [1, 0.5, 0.36, 0.12, 0.09][k - 1], fall: 0.7 / (1 + 0.35 * (k - 1)) })),
      ),
  },
  pocketBell: {
    attack: 0.003,
    release: 0.35,
    make: (midi) =>
      struck(midi, 1.6, [
        { ratio: 1, level: 1, fall: 0.6 },
        { ratio: 2, level: 0.32, fall: 0.34 },
        { ratio: 4, level: 0.1, fall: 0.14 },
      ]),
  },

  // The softer band: breath, strings and bells.
  ocarina: { attack: 0.045, release: 0.09, make: (midi) => held(midi, () => [1, 0.16, 0.13, 0.05, 0.025], { wobble: 11, breath: 0.06 }) },
  flute: { attack: 0.055, release: 0.1, make: (midi) => held(midi, () => [1, 0.42, 0.24, 0.1, 0.05, 0.02], { wobble: 13, breath: 0.07 }) },
  reed: {
    attack: 0.02,
    release: 0.05,
    make: (midi) => held(midi, () => [1, 0.3, 0.7, 0.26, 0.42, 0.16, 0.22, 0.09, 0.1, 0.04], { wobble: 7 }),
  },
  horn: {
    attack: 0.07,
    release: 0.12,
    make: (midi) => held(midi, (hz) => softSaw(900, 12)(hz), { wobble: 5 }),
  },
  strings: {
    attack: 0.22,
    release: 0.3,
    make: (midi) => held(midi, softSaw(2300), { voices: [-1, 0, 1], loopSeconds: 2, swell: 0.08 }),
  },
  cello: {
    attack: 0.09,
    release: 0.14,
    make: (midi) => held(midi, softSaw(1300, 14), { voices: [0, 1], loopSeconds: 2, wobble: 9 }),
  },
  harp: { attack: 0.003, release: 0.4, make: (midi) => plucked(midi, 2, { place: 0.31, harmonics: 12, slope: 1.2, ring: 0.85, damp: 0.36, knock: 0.05 }) },
  pizz: { attack: 0.003, release: 0.12, make: (midi) => plucked(midi, 0.7, { place: 0.22, harmonics: 11, slope: 1.2, ring: 0.16, damp: 0.22, knock: 0.14 }) },
  bassPluck: { attack: 0.005, release: 0.09, make: (midi) => plucked(midi, 1.5, { place: 0.27, harmonics: 8, slope: 1.35, ring: 0.6, damp: 0.5, knock: 0.06 }) },
  celesta: {
    attack: 0.003,
    release: 0.5,
    make: (midi) =>
      struck(midi, 2, [
        { ratio: 1, level: 1, fall: 0.75 },
        { ratio: 2.002, level: 0.16, fall: 0.5 },
        { ratio: 3.98, level: 0.2, fall: 0.2 },
        { ratio: 6.2, level: 0.03, fall: 0.06 },
      ]),
  },
  marimba: {
    attack: 0.003,
    release: 0.2,
    make: (midi) =>
      struck(midi, 0.8, [
        { ratio: 1, level: 1, fall: 0.2 },
        { ratio: 3.93, level: 0.16, fall: 0.06 },
        { ratio: 9.2, level: 0.03, fall: 0.02 },
      ]),
  },
  /** Wind across the top of a bottle: the cloud's own note. */
  hollow: {
    attack: 0.7,
    release: 0.7,
    make: (midi) => held(midi, () => [1, 0.08, 0.12, 0.02], { voices: [-1, 0, 1], breath: 0.22, loopSeconds: 2, swell: 0.18 }),
  },

  kick: { attack: 0.001, release: 0.06, drum: true, make: () => drum(0.32, (data) => thump(data, 120, 52, 0.03, 0.09)) },
  tom: { attack: 0.001, release: 0.1, drum: true, make: () => drum(0.5, (data) => thump(data, 150, 92, 0.05, 0.14)) },
  thud: { attack: 0.002, release: 0.1, drum: true, make: () => drum(0.45, (data) => { thump(data, 82, 58, 0.04, 0.12); lowPass(data, 400); }) },
  brush: {
    attack: 0.004,
    release: 0.05,
    drum: true,
    make: () =>
      drum(0.26, (data, noise) => {
        for (let index = 0; index < data.length; index += 1) {
          const time = index / SAMPLE_RATE;
          data[index] = noise() * Math.exp(-time / 0.055) * Math.min(1, time / 0.004);
        }
        lowPass(data, 3200);
        highPass(data, 500);
      }),
  },
  shaker: {
    attack: 0.006,
    release: 0.03,
    drum: true,
    make: () =>
      drum(
        0.12,
        (data, noise) => {
          for (let index = 0; index < data.length; index += 1) {
            const time = index / SAMPLE_RATE;
            data[index] = noise() * Math.exp(-time / 0.026) * Math.min(1, time / 0.01);
          }
          lowPass(data, 5200);
          highPass(data, 2400);
        },
        0.07,
      ),
  },
  wood: {
    attack: 0.001,
    release: 0.05,
    drum: true,
    make: () =>
      drum(
        0.16,
        (data) => {
          for (let index = 0; index < data.length; index += 1) {
            const time = index / SAMPLE_RATE;
            data[index] = Math.sin(2 * Math.PI * 620 * time) * Math.exp(-time / 0.022) + 0.4 * Math.sin(2 * Math.PI * 1010 * time) * Math.exp(-time / 0.012);
          }
        },
        0.07,
      ),
  },
  /** The sea on the quay: it comes in and it goes out. */
  wash: {
    attack: 0.4,
    release: 0.5,
    drum: true,
    make: () =>
      drum(
        3,
        (data, noise) => {
          for (let index = 0; index < data.length; index += 1) {
            const time = index / data.length;
            data[index] = noise() * Math.sin(Math.PI * time ** 0.6) ** 2;
          }
          lowPass(data, 1400);
          lowPass(data, 2600);
          highPass(data, 260);
        },
        3,
      ),
  },
};

/** The room the band plays in: a soft tail, the same shape at whatever rate the browser runs. */
export const ROOM_SECONDS = 1.3;
export function roomEcho(rate: number, side: 0 | 1): Float32Array {
  const data = new Float32Array(Math.round(ROOM_SECONDS * rate));
  const noise = noiseSource(side === 0 ? 0x1b0d : 0x6c33);
  const start = Math.round(0.014 * rate);
  let first = 0;
  let second = 0;
  for (let index = start; index < data.length; index += 1) {
    const time = (index - start) / rate;
    // The room gets duller as it dies away, as a real one does.
    const share = 1 - Math.exp((-2 * Math.PI * (3400 * Math.exp(-time / 0.5) + 500)) / rate);
    first += share * (noise() - first);
    second += share * (first - second);
    data[index] = second * Math.exp(-time / 0.27) * Math.min(1, time / 0.008);
  }
  // As loud as what goes into it, over the notes music is made of: a third of an octave at a time, 200Hz to 2kHz.
  let power = 0;
  const bands = 11;
  for (let band = 0; band < bands; band += 1) {
    const turn = (2 * Math.PI * 200 * 2 ** (band / 3)) / rate;
    const twice = 2 * Math.cos(turn);
    let one = 0;
    let two = 0;
    for (let index = 0; index < data.length; index += 1) {
      const next = data[index] + twice * one - two;
      two = one;
      one = next;
    }
    power += (one * one + two * two - twice * one * two) / bands;
  }
  const scale = 1 / Math.sqrt(power);
  for (let index = 0; index < data.length; index += 1) {
    data[index] *= scale;
  }
  return data;
}
