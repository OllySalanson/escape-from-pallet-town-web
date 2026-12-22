/**
 * Listens to a film without a browser: says where nothing is heard in it, and
 * writes what is heard, or the film and its sound together. A film's sounds are
 * a list of moments (`film.sounds`), and what cannot be seen in that list is
 * how long each is really heard for: a tone dies away well before its length is
 * up, and a sound on the same channel cuts the one before it.
 *
 *   npx vite-node tools/film/listen.mts -- robbery turn ending
 *   npx vite-node tools/film/listen.mts -- ending --out=out/film --film --told='{"name":"RED"}'
 *
 *   npx vite-node tools/film/listen.mts -- --clip=out/newGame.json --out=out/film
 *
 * `--clip` is a moment of the game itself, filmed by `tools/playtest/feel/clip.mjs`,
 * which writes down every sound it asked for; with `<moment>.mkv` beside it, its
 * pictures packed as `tools/readme/trailerShots.sh` packs them, they go together.
 * `--quiet=500` is the shortest silence worth saying, in ms. `--out` writes
 * `<film>.wav` there, and `--film` a `<film>.mp4` beside it (both want `ffmpeg`).
 * A sound is made here as `AudioManager` makes it, near enough to hear a film by.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { HELD_COMES, HELD_GOES } from '../../src/game/audio/AudioManager';
import { CRY_GAIN, cryPlaybackRate } from '../../src/game/audio/cries';
import { SOUND_EFFECTS, isCryEffect, type SoundEffect, type SoundTone } from '../../src/game/audio/soundEffects';
import type { FilmSound } from '../../src/game/film/film';
import { FILMS } from '../../src/game/film/films';
import { blank } from '../../src/game/film/pixels';
import { DEFAULT_RAID_PROGRESS } from '../../src/game/save/SaveManager';
import { sheet } from './sheets.mts';

const RATE = 44100;
/** The game's own volume, before anybody turns it down. */
const MASTER = 0.55;
/** Under this nobody hears it with the room round them; the cursor's own blip is a good 20 over it. */
const HEARD_DB = -58;
const WINDOW_MS = 20;

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const named = new Map(args.filter((arg) => arg.startsWith('--')).map((arg) => arg.slice(2).split(/=(.*)/s) as [string, string?]));
const wanted = args.filter((arg) => !arg.startsWith('--'));
const quiet = Number(named.get('quiet') ?? 500);
const out = named.get('out');

/** One tone, as `AudioManager.scheduleEffectTone` has it: struck and dying away, or held. */
function addTone(to: Float32Array, tone: SoundTone, from: number, cutAt: number): void {
  let [turns, held, seed] = [0, 0, 0x2f6e2b1];
  const first = Math.round((from + (tone.delay ?? 0)) * RATE);
  for (let frame = 0; frame < tone.duration * RATE && first + frame < to.length; frame += 1) {
    const time = frame / RATE;
    const at = (first + frame) / RATE;
    if (at > cutAt + 0.03) return;
    const hz = tone.slideTo === undefined ? tone.frequency : tone.frequency * (tone.slideTo / tone.frequency) ** (time / tone.duration);
    turns += hz / RATE;
    const turn = turns % 1;
    let value = turn < 0.5 ? 1 : -1;
    if (tone.wave === 'triangle') value = 1 - 4 * Math.abs(turn - 0.5);
    if (tone.wave === 'sawtooth') value = 2 * turn - 1;
    if (tone.wave === 'noise') {
      // A noise keeps the brightness it starts with, whatever it is asked to slide to.
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      held += (1 - Math.exp((-2 * Math.PI * tone.frequency) / RATE)) * (seed / 0x80000000 - held);
      value = held;
    }
    const struck = time < 0.01 ? 1e-4 * (tone.volume / 1e-4) ** (time / 0.01) : tone.volume * (1e-4 / tone.volume) ** ((time - 0.01) / (tone.duration - 0.01));
    const shape = tone.holds ? tone.volume * Math.min(1, time / (tone.duration * HELD_COMES), (tone.duration - time) / (tone.duration * HELD_GOES)) : struck;
    to[first + frame] += value * shape * MASTER * (at > cutAt ? Math.exp(-(at - cutAt) / 0.005) : 1);
  }
}

function addCry(to: Float32Array, species: number, pitch: number, from: number): void {
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', `public/assets/cries/${species}.wav`, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 26 });
  const cry = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
  const speed = cryPlaybackRate(pitch);
  const first = Math.round(from * RATE);
  for (let frame = 0; frame * speed < cry.length && first + frame < to.length; frame += 1) {
    to[first + frame] += cry[Math.floor(frame * speed)] * MASTER * CRY_GAIN;
  }
}

/** What a film sounds like, start to end, with each sound cut by the next on its channel (`AudioManager.cutVoicesFor`). */
function listenTo(sounds: readonly FilmSound[], lengthMs: number): Float32Array {
  const heard = new Float32Array(Math.ceil((lengthMs / 1000) * RATE));
  const channelOf = ({ effect }: FilmSound): string => (SOUND_EFFECTS[effect] as SoundEffect).channel;
  sounds.forEach((sound, index) => {
    const effect: SoundEffect = SOUND_EFFECTS[sound.effect];
    if (isCryEffect(effect)) {
      addCry(heard, sound.species!, effect.cryPitch, sound.atMs / 1000);
      return;
    }
    const cutter = sounds.slice(index + 1).find((next) => channelOf(next) === effect.channel || channelOf(next) === 'fanfare' || (effect.channel === 'ui' && channelOf(next) !== 'ui'));
    effect.tones.forEach((tone) => addTone(heard, tone, sound.atMs / 1000, cutter ? cutter.atMs / 1000 : Infinity));
  });
  return heard;
}

/** How loud each fiftieth of a second is, with the bottom taken off it as a phone's speaker does. */
function loudness(heard: Float32Array): readonly number[] {
  const step = Math.round((RATE * WINDOW_MS) / 1000);
  const keep = Math.exp((-2 * Math.PI * 180) / RATE);
  const [before, after] = [[0, 0], [0, 0]];
  const levels: number[] = [];
  let sum = 0;
  heard.forEach((sample, frame) => {
    let value = sample;
    for (const pole of [0, 1]) {
      after[pole] = keep * (after[pole] + value - before[pole]);
      before[pole] = value;
      value = after[pole];
    }
    sum += value * value;
    if ((frame + 1) % step === 0) {
      levels.push(10 * Math.log10(Math.max(1e-12, sum / step)));
      sum = 0;
    }
  });
  return levels;
}

function writeWav(file: string, heard: Float32Array): void {
  const bytes = Buffer.alloc(44 + heard.length * 2);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(36 + heard.length * 2, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(RATE, 24);
  bytes.writeUInt32LE(RATE * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(heard.length * 2, 40);
  heard.forEach((value, index) => bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), 44 + index * 2));
  writeFileSync(file, bytes);
}

async function writeFilm(id: keyof typeof FILMS, file: string, wav: string): Promise<void> {
  const [width, height, rate] = [400, 240, 30];
  const told = named.has('told') ? { progress: DEFAULT_RAID_PROGRESS, ...JSON.parse(named.get('told')!) } : undefined;
  const paint = FILMS[id].open({ width, height, sheet }, told as never);
  const encoder = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(rate), '-i', '-', '-i', wav, '-vf', 'scale=1200:720:flags=neighbor,format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-tune', 'animation', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve) => encoder.on('close', resolve));
  for (let frame = 0; (frame * 1000) / rate < FILMS[id].lengthMs; frame += 1) {
    const screen = blank(width, height);
    paint(screen, (frame * 1000) / rate);
    if (!encoder.stdin.write(Buffer.from(screen.data.buffer))) await new Promise((resolve) => encoder.stdin.once('drain', resolve));
  }
  encoder.stdin.end();
  await done;
}

interface Listened {
  readonly id: string;
  readonly lengthMs: number;
  readonly sounds: readonly FilmSound[];
  readonly write: (file: string, wav: string) => Promise<void> | void;
}

function clipFrom(file: string): Listened {
  const { moment, ms, sounds } = JSON.parse(readFileSync(file, 'utf8')) as { moment: string; ms: number; sounds: FilmSound[] };
  const pictures = file.replace(/json$/, 'mkv');
  return {
    id: moment,
    lengthMs: ms,
    sounds,
    write: (to, wav) => {
      if (existsSync(pictures)) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', pictures, '-i', wav, '-vf', 'scale=1200:720:flags=neighbor,format=yuv420p', '-c:v', 'libx264', '-crf', '22', '-tune', 'animation', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', to]);
    },
  };
}

const films = (wanted.length > 0 ? wanted : Object.keys(FILMS)) as (keyof typeof FILMS)[];
const listened: readonly Listened[] = named.has('clip')
  ? [clipFrom(named.get('clip')!)]
  : films.map((id) => ({ id, lengthMs: FILMS[id].lengthMs, sounds: FILMS[id].sounds, write: (to, wav) => writeFilm(id, to, wav) }));

for (const { id, lengthMs, sounds, write } of listened) {
  const heard = listenTo(sounds, lengthMs);
  const levels = loudness(heard);
  const silent = levels.filter((level) => level < HEARD_DB).length * WINDOW_MS;
  console.log(`\n${id}: ${(lengthMs / 1000).toFixed(1)}s, ${sounds.length} sounds, nothing heard for ${(silent / 1000).toFixed(1)}s of it`);
  let from = 0;
  levels.concat(0).forEach((level, index) => {
    if (level < HEARD_DB) return;
    if ((index - from) * WINDOW_MS >= quiet) {
      const last = [...sounds].reverse().find(({ atMs }) => atMs <= from * WINDOW_MS);
      console.log(`  ${from * WINDOW_MS} to ${index * WINDOW_MS}ms: ${(index - from) * WINDOW_MS}ms of nothing${last ? `, after ${last.effect} at ${last.atMs}` : ''}`);
    }
    from = index + 1;
  });
  if (out) {
    mkdirSync(out, { recursive: true });
    writeWav(`${out}/${id}.wav`, heard);
    if (named.has('film')) await write(`${out}/${id}.mp4`, `${out}/${id}.wav`);
  }
}
