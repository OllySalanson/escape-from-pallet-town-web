/**
 * Cuts the front page's trailer, `docs/readme/trailer.webp`: the shots
 * `trailerShots.sh` filmed of the running game, the story's own films drawn
 * straight from `src/game/film/`, a few words over them in the title's letters,
 * and the poster to end on. And takes the page's two still pictures from the
 * same shots.
 *
 *   npx vite-node tools/readme/trailer.mts -- <shots dir> [--strip=<png>] [--write [--quick]]
 *
 * It wants `ffmpeg`, and a minute or two for `--write` (`--quick` is a bigger file
 * sooner). `--strip` lays a picture every half second of it out on one sheet, for
 * an eye that cannot watch it.
 */
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { stillTaken, THINGS_TAKEN } from '../../src/game/base/planetHeist';
import type { FilmPainter, FilmSheet } from '../../src/game/film/film';
import { FILMS } from '../../src/game/film/films';
import { STAMP_PAD, stampedWords, TITLE_LETTERING } from '../../src/game/film/letters';
import { bar, blank, flash, ink, lay, type Picture } from '../../src/game/film/pixels';
import { DEFAULT_RAID_PROGRESS } from '../../src/game/save/SaveManager';
import { bigger, dressed, save, sheet } from '../film/sheets.mts';
import { poster } from './poster.mts';

const run = promisify(execFile);
const WIDTH = 400;
const HEIGHT = 240;
/** `clip.mjs` takes a picture this often. */
const SHOT_MS = 30;
/**
 * How long each of the trailer's stands, unless a cut says. Every one more is
 * more to download, and a screen that scrolls is all new in every one of them.
 */
const FRAME_MS = 90;

interface Cut {
  /** A shot by its name, one of the game's films by its, or the poster. */
  readonly of: string;
  /** Where in it the cut starts, how much of it is used, and how much faster than it was it runs. */
  readonly from: number;
  readonly lasts: number;
  readonly pace?: number;
  readonly every?: number;
  /** Closer in: the corner of what is shown of it, each of its pixels three where the rest have two. */
  readonly close?: { readonly x: number; readonly y: number };
  /** Big words over it, a line under a line, from how far into the cut, and where their middle is down the screen. */
  readonly says?: { readonly lines: readonly string[]; readonly at?: number; readonly y: number };
}

/** The best second or two of each. */
const CUTS: readonly Cut[] = [
  { of: 'film:robbery', from: 5850, lasts: 990 },
  { of: 'film:robbery', from: 9590, lasts: 1350, says: { lines: ['THEY STOLE', 'YOUR TOWN'], at: 90, y: 120 } },
  { of: 'shot:dive', from: 600, lasts: 810, says: { lines: ['SO JUMP IN'], y: 44 } },
  { of: 'shot:dive', from: 2940, lasts: 3240, pace: 1.25, every: 72 },
  { of: 'shot:shipOver', from: 1290, lasts: 1350 },
  { of: 'shot:hunterEyes', from: 840, lasts: 1350, says: { lines: ["DON'T GET CAUGHT"], at: 360, y: 34 } },
  { of: 'shot:legendLands', from: 1380, lasts: 1530 },
  { of: 'shot:chasedOut', from: 2100, lasts: 1080, close: { x: 134, y: 0 }, says: { lines: ['BEAT THE CLOCK'], y: 84 } },
  { of: 'shot:rideHome', from: 1700, lasts: 900 },
  { of: 'film:homecoming', from: 60, lasts: 4060, pace: 1.6, says: { lines: ['WIN IT HOME'], at: 2900, y: 60 } },
  { of: 'film:turn', from: 3560, lasts: 1080 },
  { of: 'film:turn', from: 5540, lasts: 2010, pace: 1.4 },
  { of: 'shot:dock', from: 1700, lasts: 1800 },
  { of: 'poster', from: 0, lasts: 1350 },
];
/** The two pictures under it: a moment of a shot each, one pixel to one of the game's. */
const STILLS = { battle: { of: 'ember', at: 630 }, harbour: { of: 'streetWakes', at: 5520 } } as const;

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const [shots] = args.filter((arg) => !arg.startsWith('--'));
const option = (name: string): string | undefined => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!shots) {
  console.error('usage: trailer.mts <shots dir> [--strip=<png>] [--write [--quick]]');
  process.exit(2);
}

const ffmpeg = (more: readonly string[], input?: Buffer): Buffer => execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', ...more].filter((arg) => !(input && arg === '-nostdin')), { input, maxBuffer: 2 ** 31 - 1 });
const filmed = new Map<string, Buffer>();
/** One picture of a shot. */
function shotAt(name: string, ms: number): Picture {
  const raw = filmed.get(name) ?? ffmpeg(['-i', join(shots, `${name}.mkv`), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']);
  filmed.set(name, raw);
  const size = WIDTH * HEIGHT * 4;
  const at = Math.min(raw.length / size - 1, Math.round(ms / SHOT_MS));
  const picture = blank(WIDTH, HEIGHT);
  new Uint8Array(picture.data.buffer).set(raw.subarray(at * size, (at + 1) * size));
  return picture;
}

const painters = new Map<string, FilmPainter>();
/** What each film is told of the save it is showing, and what the player has on: the same as in every shot. */
const TOLD = {
  robbery: {},
  homecoming: { bank: 1, progress: DEFAULT_RAID_PROGRESS },
  turn: { stillTaken: THINGS_TAKEN.filter((thing) => stillTaken(thing, 7)).map(({ icon }) => icon), home: 7, player: 'red', name: null },
} as const;
const RED = dressed({ head: 'red-cap', top: 'red-vest', legs: 'denim-jeans', body: null });
const filmSheet = (wanted: FilmSheet): Picture => (wanted.kind === 'player' ? RED : sheet(wanted));
/** One picture of a film, painted from its start so whatever it gets ready on the way is ready. */
function filmAt(name: keyof typeof TOLD, ms: number): Picture {
  let paint = painters.get(name);
  if (!paint) {
    paint = FILMS[name].open({ width: WIDTH, height: HEIGHT, sheet: filmSheet }, TOLD[name] as never);
    painters.set(name, paint);
    for (let at = 0; at < ms; at += FRAME_MS) paint(blank(WIDTH, HEIGHT), at);
  }
  const picture = blank(WIDTH, HEIGHT);
  paint(picture, ms);
  return picture;
}

const end = poster({ width: WIDTH, height: HEIGHT, radius: 72, ship: { x: 212, y: 142 }, nameY: 12, hill: { x: 40, y: 204 }, roofs: 24 });
const WHITE = ink('#fffaf0');

/** FireRed's colours are all in steps of eight. What is laid over them is put back on those steps, which nobody can see and is a fifth less to download. */
const stepped = (picture: Picture): Picture => {
  for (let at = 0; at < picture.data.length; at += 1) picture.data[at] = (picture.data[at] & 0xfff8f8f8) >>> 0;
  return picture;
};

/** A picture of a cut at the size it is shown: 800 across, its words always two pixels to one. */
function frameOf({ of, from, pace = 1, every = FRAME_MS, close, says }: Cut, ms: number): Picture {
  const [kind, name] = of.split(':');
  const at = from + ms * pace;
  const small = kind === 'shot' ? shotAt(name, at) : kind === 'film' ? filmAt(name as keyof typeof TOLD, at) : { ...end, data: end.data.slice() };
  if (kind === 'poster') flash(small, WHITE, Math.max(0, 0.9 - ms / 260));
  const shown = blank(WIDTH * 2, HEIGHT * 2);
  if (close) {
    const part = blank(Math.ceil((WIDTH * 2) / 3), (HEIGHT * 2) / 3);
    lay(part, small, 0, 0, { cut: { ...close, width: Math.min(part.width, WIDTH - close.x), height: part.height } });
    lay(shown, bigger(part, 3), 0, 0);
  } else {
    lay(shown, bigger(small, 2), 0, 0);
  }
  stepped(shown);
  if (says && ms * pace >= (says.at ?? 0)) {
    const since = ms - (says.at ?? 0) / pace;
    const words = says.lines.map((line) => stampedWords(line, 50, TITLE_LETTERING));
    const tall = words[0].height - STAMP_PAD;
    words.forEach((word, index) => {
      const y = Math.round(says.y + (index - words.length / 2) * tall);
      // Twice its size for one picture, and then down hard: never drawn at a size between.
      const size = since < every ? 4 : 2;
      const big = bigger(word, size);
      lay(shown, big, Math.round(WIDTH - big.width / 2), Math.round(y * 2 + word.height - big.height / 2) + (since >= every && since < every * 2 ? 4 : 0));
    });
  }
  return shown;
}

const cuts = CUTS.map((cut) => {
  const every = cut.every ?? FRAME_MS;
  return { of: cut.of, every, pictures: Array.from({ length: Math.round(cut.lasts / (cut.pace ?? 1) / every) }, (_frame, index) => frameOf(cut, index * every)) };
});
const frames = cuts.flatMap(({ every, pictures }) => pictures.map((picture) => ({ picture, every })));
const lasts = frames.reduce((sum, { every }) => sum + every, 0);
console.log(`${frames.length} pictures, ${(lasts / 1000).toFixed(1)}s`);

const strip = option('strip');
if (strip) {
  const picked: Picture[] = [];
  let next = 0;
  let now = 0;
  for (const { picture, every } of frames) {
    if (now >= next) {
      picked.push(picture);
      next += 500;
    }
    now += every;
  }
  const columns = 6;
  const all = blank(columns * (WIDTH * 2 + 8), Math.ceil(picked.length / columns) * (HEIGHT * 2 + 8));
  bar(all, 0, 0, all.width, all.height, ink('#000000'));
  picked.forEach((picture, index) => lay(all, picture, (index % columns) * (WIDTH * 2 + 8), Math.floor(index / columns) * (HEIGHT * 2 + 8)));
  save(strip, all);
}

/** The pieces of a WebP file: what each is called, and its bytes with their eight of heading. */
function* piecesOf(file: Buffer): Generator<{ readonly name: string; readonly bytes: Buffer }> {
  for (let at = 12; at < file.length; ) {
    const size = file.readUInt32LE(at + 4);
    const next = at + 8 + size + (size % 2);
    yield { name: file.toString('latin1', at, at + 4), bytes: file.subarray(at, next) };
    at = next;
  }
}

/** Films of one size as one, each beginning where the last stopped. A film's first picture is a whole one, so nothing of the last shows through. */
function joined(files: readonly Buffer[]): Buffer {
  const all = files.map((file) => [...piecesOf(file)]);
  const heading = all[0].filter(({ name }) => name === 'VP8X' || name === 'ANIM').map(({ bytes }) => Buffer.from(bytes));
  for (const { bytes } of all.flat().filter(({ name }) => name === 'VP8X')) heading[0][8] |= bytes[8];
  const body = Buffer.concat([...heading, ...all.flat().filter(({ name }) => name === 'ANMF').map(({ bytes }) => bytes)]);
  const riff = Buffer.alloc(12, 'RIFF....WEBP', 'latin1');
  riff.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([riff, body]);
}

if (args.includes('--write')) {
  if (!args.includes('--quick')) for (const [name, { of, at }] of Object.entries(STILLS)) save(`docs/readme/${name}.png`, stepped(shotAt(of, at)));
  const folder = mkdtempSync(join(tmpdir(), 'trailer-'));
  const packed: Buffer[] = [];
  // Without a loss: on pixels this size that is both smaller and sharper. Three at a time, the longest wait in it.
  const waiting = cuts.map((cut, index) => ({ ...cut, index }));
  const pack = async (): Promise<void> => {
    for (let cut = waiting.shift(); cut; cut = waiting.shift()) {
      const { of, every, pictures, index } = cut;
      pictures.forEach((picture, at) => save(join(folder, `${index}-${String(at).padStart(3, '0')}.png`), picture));
      const file = join(folder, `${index}.webp`);
      const hard = args.includes('--quick') ? ['-compression_level', '3', '-quality', '60'] : ['-compression_level', '5', '-quality', '90'];
      await run('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-framerate', `1000/${every}`, '-i', join(folder, `${index}-%03d.png`), '-c:v', 'libwebp_anim', '-lossless', '1', ...hard, '-loop', '0', file]);
      packed[index] = readFileSync(file);
      console.log(`${String(index).padStart(2)} ${of}: ${pictures.length} pictures, ${Math.round(packed[index].length / 1024)} KB`);
    }
  };
  await Promise.all([pack(), pack(), pack()]);
  rmSync(folder, { recursive: true });
  const trailer = joined(packed);
  writeFileSync(option('to') ?? 'docs/readme/trailer.webp', trailer);
  console.log(`${(trailer.length / 1024 / 1024).toFixed(2)} MB`);
}
