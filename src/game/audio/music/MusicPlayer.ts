import { INSTRUMENTS, midiToHz, roomEcho, sampleMidi, SAMPLE_RATE, type InstrumentName, type Sample } from './instruments';
import { makeSamplesHere, type SampleMaker } from './sampleMaker';
import { barSeconds, partGains, type Tune, type TuneState } from './score';

/**
 * Plays tunes (`score.ts`) through Web Audio, on the band in `instruments.ts`.
 *
 * A tune is never a recording that goes round: each note is handed to the
 * browser a moment before it is due, so the end of a tune rings on over its
 * own beginning and there is no join to hear. Each part has a gain of its own,
 * so a layer comes in or drops out while the band carries on, and a change of
 * tune waits for the bar line of the one that is playing.
 */

/** How far ahead notes are handed over, and how often. The first must cover a slow frame or two. */
export const LOOK_AHEAD_S = 0.8;
const PUMP_MS = 200;
/** How quickly a layer comes and goes: about two seconds from nothing to all of it. */
export const LAYER_FADE_S = 0.6;
/** How quickly the old tune gets out of the way once its bar is done. */
export const CHANGE_FADE_S = 0.12;
/** And where the new one cuts in part way through a bar, over the front of it: a little longer, so it goes and is not chopped. */
export const CUT_IN_FADE_S = 0.2;
/** A start asked for now is scheduled this far ahead, so its first note is whole. */
const LEAD_S = 0.06;

export interface PlayTuneOptions {
  readonly state?: TuneState;
  /** `bar` waits for the bar line of what is playing; `now` cuts in, for a moment that cannot wait. */
  readonly when?: 'bar' | 'now';
  /** Forget where it had got to and come in at the top. */
  readonly fromTheTop?: boolean;
}

/** A sample handed to the browser. Its own numbers are let go, or every one would be held twice. */
interface ReadySample extends Pick<Sample, 'hz' | 'loop'> {
  readonly buffer: AudioBuffer;
}

interface Scheduled {
  readonly at: number;
  readonly source: AudioBufferSourceNode;
}

interface PartNodes {
  readonly gain: GainNode;
  readonly pan: StereoPannerNode;
  readonly send: GainNode;
}

interface Voice {
  readonly tune: Tune;
  readonly bus: GainNode;
  /** Made the first time a part is heard: the harbour has twenty, and a new game hears three. */
  readonly parts: (PartNodes | undefined)[];
  /** What each part's gain is heading for. */
  targets: number[];
  /** Context time of the top of the tune, as if it had been playing since its first bar. */
  origin: number;
  next: number;
  readonly startsAt: number;
  /** The bar it came in at. */
  readonly cameInAt: number;
  endsAt: number | null;
  /** How quickly it goes once it has ended. */
  fade: number;
  readonly sounding: Set<Scheduled>;
}

export class MusicPlayer {
  private readonly context: BaseAudioContext;
  private readonly out: AudioNode;
  private readonly roomIn: GainNode;
  private readonly makeSample: SampleMaker;
  private readonly samples = new Map<string, ReadySample>();
  /** Samples being made, so two tunes that share one make it once. */
  private readonly making = new Map<string, Promise<void>>();
  private readonly voices = new Set<Voice>();
  private current: Voice | null = null;
  private wanted: { readonly tune: Tune; state: TuneState } | null = null;
  /** Counts what has been asked for, so a tune that took a while to get ready knows if it is still wanted. */
  private asked = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** The bar each tune had got to, for the ones that carry on where they left off. */
  private readonly places = new Map<string, number>();

  public constructor(context: BaseAudioContext, out: AudioNode, makeSample: SampleMaker = makeSamplesHere()) {
    this.context = context;
    this.out = out;
    this.makeSample = makeSample;
    this.roomIn = context.createGain();
    const room = context.createConvolver();
    // Its loudness is already worked out, the same way the measuring tool does it.
    room.normalize = false;
    const echo = context.createBuffer(2, Math.round(1.3 * context.sampleRate), context.sampleRate);
    echo.getChannelData(0).set(roomEcho(context.sampleRate, 0).subarray(0, echo.length));
    echo.getChannelData(1).set(roomEcho(context.sampleRate, 1).subarray(0, echo.length));
    room.buffer = echo;
    this.roomIn.connect(room).connect(out);
  }

  /** The tune that is playing or about to, by id. */
  public get playing(): string | null {
    return this.wanted?.tune.id ?? null;
  }

  /** Which bar is sounding, from 1, for a tool or a test to ask. */
  public get bar(): number | null {
    const voice = this.current;
    if (!voice || this.context.currentTime < voice.startsAt) return null;
    return Math.floor(this.placeOf(voice, this.context.currentTime) / barSeconds(voice.tune)) + 1;
  }

  /**
   * Plays a tune, from the bar line. Asked for the tune that is already
   * playing, it only takes the new state. Resolves with when it starts, in
   * context seconds, or null if something else was asked for first.
   */
  public async play(tune: Tune, options: PlayTuneOptions = {}): Promise<number | null> {
    const state = options.state ?? {};
    if (this.wanted?.tune.id === tune.id) {
      this.setState(state);
      return this.current?.startsAt ?? null;
    }
    this.asked += 1;
    const asked = this.asked;
    this.wanted = { tune, state };
    await this.prepare(tune, state);
    if (this.asked !== asked) {
      return null;
    }
    const startsAt = this.changeOver(options.when ?? 'bar');
    if (options.fromTheTop) {
      this.places.delete(tune.id);
    }
    this.begin(tune, this.wanted.state, startsAt);
    // The parts that are silent for now are worked out while the rest plays.
    void this.prepare(tune, null);
    return startsAt;
  }

  /** Moves the dials: how much of the town is home, how hard the clock presses. */
  public setState(state: TuneState): void {
    if (this.wanted) {
      this.wanted.state = state;
    }
    const voice = this.current;
    if (!voice || voice.tune.id !== this.wanted?.tune.id) {
      return;
    }
    const now = this.context.currentTime;
    partGains(voice.tune, state).forEach((gain, index) => {
      if (gain === voice.targets[index]) return;
      const level = this.partOf(voice, index).gain.gain;
      level.cancelScheduledValues(now);
      level.setTargetAtTime(gain, now, LAYER_FADE_S);
    });
    voice.targets = partGains(voice.tune, state);
  }

  /** Lets the music go over about `seconds`. */
  public stop(seconds = 0.6): void {
    this.asked += 1;
    this.wanted = null;
    const voice = this.current;
    if (voice) {
      this.end(voice, this.context.currentTime, seconds / 4);
      this.current = null;
    }
  }

  /** Hands over every note due before `until`. The timer calls it; a test or an offline render may instead. */
  public pump(until = this.context.currentTime + LOOK_AHEAD_S): void {
    const now = this.context.currentTime;
    for (const voice of [...this.voices]) {
      if (voice.endsAt !== null && now > voice.endsAt + 2) {
        this.forget(voice);
        continue;
      }
      this.schedule(voice, now, voice.endsAt === null ? until : Math.min(until, voice.endsAt - 0.02));
    }
    if (this.voices.size === 0 && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private schedule(voice: Voice, now: number, until: number): void {
    const { tune } = voice;
    const notes = tune.notes;
    const loop = (tune.bars - tune.loopFrom) * barSeconds(tune);
    const top = tune.loopFrom * barSeconds(tune);
    for (;;) {
      if (voice.next >= notes.length) {
        // Round again: everything from here is one loop later than it is written.
        voice.origin += loop;
        voice.next = notes.findIndex((note) => note.at >= top - 1e-6);
        if (voice.next < 0) return;
      }
      const note = notes[voice.next];
      const at = voice.origin + note.at;
      if (at >= until) return;
      voice.next += 1;
      // Late by more than a hair, after the page was held up: leave it out rather than play a heap of them.
      if (at < now - 0.03 || at < voice.startsAt - 0.02) continue;
      this.sound(voice, note.part, note.midi, note.touch, Math.max(at, now), note.seconds);
    }
  }

  private sound(voice: Voice, partIndex: number, midi: number, touch: number, at: number, seconds: number): void {
    const part = voice.tune.parts[partIndex];
    const ready = this.samples.get(sampleKey(part.instrument, midi));
    // A part nobody can hear costs nothing. It is let back in from the next notes on.
    if (!ready || (voice.targets[partIndex] < 1e-4 && (voice.parts[partIndex]?.gain.gain.value ?? 0) < 1e-4)) {
      return;
    }
    const instrument = INSTRUMENTS[part.instrument];
    const source = this.context.createBufferSource();
    source.buffer = ready.buffer;
    // Set outright: as a timed change it only takes hold at the browser's next block, and the note starts on the wrong pitch.
    source.playbackRate.value = instrument.drum ? 1 : midiToHz(midi) / ready.hz;
    if (ready.loop) {
      source.loop = true;
      [source.loopStart, source.loopEnd] = ready.loop;
    }
    const shape = this.context.createGain();
    const heldFor = Math.max(seconds, instrument.attack);
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(touch, at + instrument.attack);
    shape.gain.setTargetAtTime(0, at + heldFor, instrument.release);
    source.connect(shape).connect(this.partOf(voice, partIndex).gain);
    const scheduled: Scheduled = { at, source };
    voice.sounding.add(scheduled);
    source.onended = () => {
      voice.sounding.delete(scheduled);
      shape.disconnect();
    };
    source.start(at);
    source.stop(at + heldFor + instrument.release * 7);
  }

  private begin(tune: Tune, state: TuneState, startsAt: number): void {
    const bus = this.context.createGain();
    bus.connect(this.out);
    const targets = partGains(tune, state);
    const bar = this.openingBar(tune);
    const offset = bar * barSeconds(tune);
    const voice: Voice = {
      tune,
      bus,
      parts: [],
      targets,
      origin: startsAt - offset,
      next: Math.max(0, tune.notes.findIndex((note) => note.at >= offset - 1e-6)),
      startsAt,
      cameInAt: bar,
      endsAt: null,
      fade: CHANGE_FADE_S,
      sounding: new Set(),
    };
    this.voices.add(voice);
    this.current = voice;
    this.pump();
    this.timer ??= setInterval(() => this.pump(), PUMP_MS);
  }

  private partOf(voice: Voice, index: number): PartNodes {
    const been = voice.parts[index];
    if (been) return been;
    const part = voice.tune.parts[index];
    const gain = this.context.createGain();
    // Where the dials had it: already up for a part whose first note comes late, at nothing for one being let in.
    gain.gain.value = voice.targets[index];
    if (voice.endsAt !== null) gain.gain.setTargetAtTime(0, voice.endsAt, voice.fade);
    const pan = this.context.createStereoPanner();
    pan.pan.value = part.pan;
    gain.connect(pan).connect(voice.bus);
    const send = this.context.createGain();
    send.gain.value = part.room;
    gain.connect(send).connect(this.roomIn);
    const made = { gain, pan, send };
    voice.parts[index] = made;
    return made;
  }

  /** Where a tune comes in: the top, where it had got to, or the next of its ways in. */
  private openingBar(tune: Tune): number {
    const been = this.places.get(tune.id);
    if (been === undefined) return 0;
    if (tune.comesBack === 'where it was') return been;
    if (tune.comesBack === 'another way in') {
      const ways = tune.waysIn;
      return ways[(ways.indexOf(been) + 1) % ways.length];
    }
    return 0;
  }

  /** Ends what is playing at the right moment, and says when the next thing may start. */
  private changeOver(when: 'bar' | 'now'): number {
    const now = this.context.currentTime;
    const voice = this.current;
    if (!voice) {
      return now + LEAD_S;
    }
    let at = now + LEAD_S;
    if (when === 'bar' && at > voice.startsAt) {
      const bar = barSeconds(voice.tune);
      at = voice.startsAt + Math.ceil((at - voice.startsAt) / bar) * bar;
    }
    this.end(voice, at, when === 'now' ? CUT_IN_FADE_S : CHANGE_FADE_S);
    return at;
  }

  private end(voice: Voice, at: number, fade: number): void {
    voice.endsAt = at;
    voice.fade = fade;
    const place = this.placeOf(voice, at);
    const bar = Math.round(place / barSeconds(voice.tune));
    this.places.set(
      voice.tune.id,
      voice.tune.comesBack === 'where it was' ? (bar >= voice.tune.bars ? voice.tune.loopFrom : Math.max(0, bar - (bar % 4))) : voice.cameInAt,
    );
    for (const note of voice.sounding) {
      // Handed over already, and due after the end: it is taken back unheard.
      if (note.at >= at - 0.02) {
        note.source.stop();
      }
    }
    for (const part of voice.parts) {
      if (!part) continue;
      // The parts and not the bus, so what each sends to the room goes with it and the room rings on.
      part.gain.gain.cancelScheduledValues(at);
      part.gain.gain.setTargetAtTime(0, at, fade);
    }
  }

  /** Seconds from the top of the tune to what is sounding at `at`. */
  private placeOf(voice: Voice, at: number): number {
    const loop = (voice.tune.bars - voice.tune.loopFrom) * barSeconds(voice.tune);
    let place = at - voice.origin;
    // The next time round may have been handed over already, with this one still sounding.
    while (place < 0) place += loop;
    return place;
  }

  private forget(voice: Voice): void {
    this.voices.delete(voice);
    for (const part of voice.parts) {
      part?.gain.disconnect();
      part?.pan.disconnect();
      part?.send.disconnect();
    }
    voice.bus.disconnect();
  }

  /** Works out the samples a tune needs: only the parts that can be heard, if a state is given. */
  public async prepare(tune: Tune, state: TuneState | null): Promise<void> {
    const gains = state === null ? null : partGains(tune, state);
    const making = new Set<Promise<void>>();
    for (const note of tune.notes) {
      if (gains !== null && gains[note.part] <= 0) continue;
      const name = tune.parts[note.part].instrument;
      const key = sampleKey(name, note.midi);
      if (this.samples.has(key)) continue;
      let sample = this.making.get(key);
      if (!sample) {
        sample = this.makeSample(name, INSTRUMENTS[name].drum ? 0 : sampleMidi(note.midi)).then((made) => this.keep(key, made));
        this.making.set(key, sample);
      }
      making.add(sample);
    }
    await Promise.all(making);
  }

  private keep(key: string, sample: Sample): void {
    const buffer = this.context.createBuffer(1, sample.data.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(sample.data);
    this.samples.set(key, { buffer, hz: sample.hz, loop: sample.loop });
    this.making.delete(key);
  }

  /** Bytes of samples held, for saying what the music costs. */
  public get sampleBytes(): number {
    let bytes = 0;
    for (const { buffer } of this.samples.values()) bytes += buffer.length * 4;
    return bytes;
  }
}

const sampleKey = (name: InstrumentName, midi: number): string => `${name}:${INSTRUMENTS[name].drum ? 0 : sampleMidi(midi)}`;
