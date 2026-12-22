import { INSTRUMENTS, midiToHz, ROOM_SECONDS, roomEcho, sampleMidi, SAMPLE_RATE, type InstrumentName, type Sample } from '../../src/game/audio/music/instruments';
import { barSeconds, partGains, type Tune, type TuneState } from '../../src/game/audio/music/score';

/**
 * Plays a tune into numbers, with the sums the browser does: the same samples
 * at the same speeds, the same attack and fall, the same pan law and the same
 * room. `listenCheck` in `tools/music/README.md` is how the two were compared.
 */

export interface Mix {
  readonly rate: number;
  readonly left: Float32Array;
  readonly right: Float32Array;
}

const samples = new Map<string, Sample>();
export function sampleFor(name: InstrumentName, midi: number): Sample {
  const zone = INSTRUMENTS[name].drum ? 0 : sampleMidi(midi);
  const key = `${name}:${zone}`;
  let sample = samples.get(key);
  if (!sample) {
    sample = INSTRUMENTS[name].make(zone);
    samples.set(key, sample);
  }
  return sample;
}

export interface MixOptions {
  readonly rate?: number;
  /** Times round the loop, after the opening. */
  readonly passes?: number;
  readonly state?: TuneState;
  /** Only this part, for its own loudness. */
  readonly only?: string;
  readonly tailSeconds?: number;
  readonly level?: number;
  /** Leaves the room out: a part's own loudness does not need it, and it is most of the work. */
  readonly dry?: boolean;
  /** Only this stretch, in seconds from the top. */
  readonly window?: readonly [number, number];
}

/** Every note of so many times round, with the second time and after starting at `loopFrom`. */
export function* playing(tune: Tune, passes: number): Generator<{ readonly at: number; readonly index: number }> {
  const bar = barSeconds(tune);
  const start = tune.loopFrom * bar;
  const loop = (tune.bars - tune.loopFrom) * bar;
  for (let pass = 0; pass < passes; pass += 1) {
    for (let index = 0; index < tune.notes.length; index += 1) {
      const note = tune.notes[index];
      if (pass > 0 && note.at < start - 1e-6) continue;
      yield { at: note.at + pass * loop, index };
    }
  }
}

export function mixdown(tune: Tune, options: MixOptions = {}): Mix {
  const rate = options.rate ?? 44100;
  const passes = options.passes ?? 1;
  const bar = barSeconds(tune);
  const length = tune.bars * bar + (passes - 1) * (tune.bars - tune.loopFrom) * bar + (options.tailSeconds ?? 0);
  const [windowFrom, windowTo] = options.window ?? [0, length];
  const total = Math.ceil((windowTo - windowFrom) * rate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const send = new Float32Array(total);
  const gains = partGains(tune, options.state ?? {});
  const level = options.level ?? 1;

  for (const { at: written, index } of playing(tune, passes)) {
    const note = tune.notes[index];
    const at = written - windowFrom;
    if (at > windowTo - windowFrom || at + note.seconds + 6 < 0) continue;
    const part = tune.parts[note.part];
    if (options.only !== undefined && options.only !== part.name) continue;
    const gain = gains[note.part] * note.touch * level;
    if (gain < 1e-6) continue;
    const instrument = INSTRUMENTS[part.instrument];
    const sample = sampleFor(part.instrument, note.midi);
    const speed = ((instrument.drum ? 1 : midiToHz(note.midi) / sample.hz) * SAMPLE_RATE) / rate;
    const angle = ((part.pan + 1) / 2) * (Math.PI / 2);
    const toLeft = Math.cos(angle) * gain;
    const toRight = Math.sin(angle) * gain;
    const toRoom = part.room * gain;
    const loopFrom = sample.loop ? sample.loop[0] * SAMPLE_RATE : 0;
    const loopTo = sample.loop ? sample.loop[1] * SAMPLE_RATE : 0;
    const first = Math.round(at * rate);
    const heldFor = Math.max(note.seconds, instrument.attack);
    const last = Math.min(total, Math.round((at + heldFor + instrument.release * 7) * rate));
    let place = 0;
    let begin = first;
    if (first < 0) {
      // Already sounding when the stretch begins: pick it up where it has got to.
      begin = 0;
      place = -first * speed;
      if (sample.loop && place >= loopTo) place = loopFrom + ((place - loopFrom) % (loopTo - loopFrom));
    }
    for (let frame = begin; frame < last; frame += 1) {
      if (sample.loop && place >= loopTo) place -= loopTo - loopFrom;
      const whole = Math.floor(place);
      if (whole >= sample.data.length - 1) {
        if (!sample.loop) break;
      }
      const here = sample.data[whole] ?? 0;
      const after = sample.data[whole + 1] ?? sample.data[Math.round(loopFrom)] ?? 0;
      const time = (frame - first) / rate;
      const shape = time < instrument.attack ? time / instrument.attack : time < heldFor ? 1 : Math.exp(-(time - heldFor) / instrument.release);
      const value = (here + (after - here) * (place - whole)) * shape;
      left[frame] += value * toLeft;
      right[frame] += value * toRight;
      send[frame] += value * toRoom;
      place += speed;
    }
  }
  if (options.dry) return { rate, left, right };
  convolveInto(left, send, roomEcho(rate, 0));
  convolveInto(right, send, roomEcho(rate, 1));
  return { rate, left, right };
}

/** Adds the room: `out += dry * echo`, a block at a time through an FFT. */
function convolveInto(out: Float32Array, dry: Float32Array, echo: Float32Array): void {
  let size = 1;
  while (size < echo.length * 2) size *= 2;
  size *= 2;
  const block = size - echo.length;
  const echoRe = new Float64Array(size);
  const echoIm = new Float64Array(size);
  echoRe.set(echo);
  fft(echoRe, echoIm);
  for (let start = 0; start < dry.length; start += block) {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    re.set(dry.subarray(start, Math.min(dry.length, start + block)));
    fft(re, im);
    for (let k = 0; k < size; k += 1) {
      const real = re[k] * echoRe[k] - im[k] * echoIm[k];
      // Conjugated on the way in, so the same transform brings it back.
      im[k] = -(re[k] * echoIm[k] + im[k] * echoRe[k]);
      re[k] = real;
    }
    fft(re, im);
    const end = Math.min(out.length - start, size);
    for (let k = 0; k < end; k += 1) out[start + k] += re[k] / size;
  }
}

const turns = new Map<number, { readonly cos: Float64Array; readonly sin: Float64Array }>();
function turnsFor(size: number): { readonly cos: Float64Array; readonly sin: Float64Array } {
  let made = turns.get(size);
  if (!made) {
    made = {
      cos: Float64Array.from({ length: size / 2 }, (_, k) => Math.cos((-2 * Math.PI * k) / size)),
      sin: Float64Array.from({ length: size / 2 }, (_, k) => Math.sin((-2 * Math.PI * k) / size)),
    };
    turns.set(size, made);
  }
  return made;
}

export function fft(re: Float64Array, im: Float64Array): void {
  const size = re.length;
  for (let i = 1, j = 0; i < size; i += 1) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let span = 2; span <= size; span *= 2) {
    const half = span / 2;
    const { cos, sin } = turnsFor(span);
    for (let from = 0; from < size; from += span) {
      for (let k = 0; k < half; k += 1) {
        const a = from + k;
        const b = a + half;
        const real = re[b] * cos[k] - im[b] * sin[k];
        const imag = re[b] * sin[k] + im[b] * cos[k];
        re[b] = re[a] - real;
        im[b] = im[a] - imag;
        re[a] += real;
        im[a] += imag;
      }
    }
  }
}

export function wavOf(mix: Mix): Buffer {
  const frames = mix.left.length;
  const bytes = Buffer.alloc(44 + frames * 4);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(36 + frames * 4, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(mix.rate, 24);
  bytes.writeUInt32LE(mix.rate * 4, 28);
  bytes.writeUInt16LE(4, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(frames * 4, 40);
  for (let frame = 0; frame < frames; frame += 1) {
    bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix.left[frame])) * 32767), 44 + frame * 4);
    bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix.right[frame])) * 32767), 46 + frame * 4);
  }
  return bytes;
}

export { ROOM_SECONDS };
