/**
 * Cuts the front page's trailer, `docs/readme/trailer.webp`: the shots
 * `trailerShots.sh` filmed of the running game, the story's own films drawn
 * straight from `src/game/film/`, a few words over them in the title's letters,
 * and the poster to end on.
 *
 *   npx vite-node tools/readme/trailer.mts -- <shots dir> [--strip=<png>] [--to=<webp>]
 *
 * It wants `ffmpeg`. `--strip` lays a picture every half second of it out on one
 * sheet, for an eye that cannot watch it.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FilmPainter } from '../../src/game/film/film';
import { FILMS } from '../../src/game/film/films';
import { STAMP_PAD, stampedWords, TITLE_LETTERING } from '../../src/game/film/letters';
import { bar, blank, flash, ink, lay, layTurned, type Picture } from '../../src/game/film/pixels';
import { DEFAULT_RAID_PROGRESS } from '../../src/game/save/SaveManager';
import { bigger, save, sheet } from '../film/sheets.mts';
import { poster } from './poster.mts';

const WIDTH = 400;
const HEIGHT = 240;
/** A picture every 60ms: every other one of a shot's. */
const FRAME_MS = 60;
const SHOT_MS = 30;

interface Cut {
  /** A shot by its name, one of the game's films by its, or the poster. */
  readonly of: string;
  /** Where in it the cut starts, how much of it is used, and how much faster than it was it runs. */
  readonly from: number;
  readonly lasts: number;
  readonly pace?: number;
  /** Big words over it, a line under a line, from how far into the cut, and where their middle is down the screen. */
  readonly says?: { readonly lines: readonly string[]; readonly at?: number; readonly y: number };
}

/** The best two seconds of each. */
const CUTS: readonly Cut[] = [
  { of: 'film:robbery', from: 5850, lasts: 1500 },
  { of: 'film:robbery', from: 9360, lasts: 1500, says: { lines: ['THEY STOLE', 'YOUR TOWN'], at: 180, y: 120 } },
  { of: 'shot:dive', from: 600, lasts: 1020, says: { lines: ['SO JUMP IN'], y: 44 } },
  { of: 'shot:dive', from: 2940, lasts: 3300 },
  { of: 'shot:chase', from: 1500, lasts: 1920, says: { lines: ['DON\'T GET CAUGHT'], at: 120, y: 60 } },
  { of: 'shot:chasedOut', from: 2100, lasts: 1980, says: { lines: ['BEAT THE CLOCK'], at: 120, y: 60 } },
  { of: 'shot:rideHome', from: 900, lasts: 1980 },
  { of: 'film:homecoming', from: 60, lasts: 4260, pace: 1.2, says: { lines: ['WIN IT HOME'], at: 2900, y: 60 } },
  { of: 'poster', from: 0, lasts: 1500 },
];

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const [shots] = args.filter((arg) => !arg.startsWith('--'));
const option = (name: string): string | undefined => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!shots) {
  console.error('usage: trailer.mts <shots dir> [--strip=<png>] [--to=<webp>]');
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
/** One picture of a film, painted from its start so whatever it gets ready on the way is ready. */
function filmAt(name: string, ms: number): Picture {
  let paint = painters.get(name);
  if (!paint) {
    paint = FILMS[name as keyof typeof FILMS].open({ width: WIDTH, height: HEIGHT, sheet }, { bank: 1, progress: DEFAULT_RAID_PROGRESS } as never);
    painters.set(name, paint);
    for (let at = 0; at < ms; at += FRAME_MS) paint(blank(WIDTH, HEIGHT), at);
  }
  const picture = blank(WIDTH, HEIGHT);
  paint(picture, ms);
  return picture;
}

const end = poster({ width: WIDTH, height: HEIGHT, radius: 72, ship: { x: 212, y: 142 }, nameY: 12, hill: { x: 40, y: 204 }, roofs: 24 });
const WHITE = ink('#fffaf0');

function frameOf({ of, from, pace = 1, says }: Cut, ms: number): Picture {
  const [kind, name] = of.split(':');
  const at = from + ms * pace;
  const picture = kind === 'shot' ? shotAt(name, at) : kind === 'film' ? filmAt(name, at) : { ...end, data: end.data.slice() };
  if (kind === 'poster') flash(picture, WHITE, Math.max(0, 0.9 - ms / 260));
  if (says && ms * pace >= (says.at ?? 0)) {
    const since = ms - (says.at ?? 0) / pace;
    const words = says.lines.map((line) => stampedWords(line, 50, TITLE_LETTERING));
    const tall = words[0].height - STAMP_PAD;
    words.forEach((word, index) => {
      const y = Math.round(says.y + (index - words.length / 2) * tall);
      // Twice its size for one picture, and then down hard: never drawn at a size between.
      if (since < FRAME_MS) layTurned(picture, word, WIDTH / 2, y + word.height / 2, 2, 0);
      else lay(picture, word, Math.round((WIDTH - word.width) / 2), y + (since < FRAME_MS * 2 ? 2 : 0));
    });
  }
  return picture;
}

const frames = CUTS.flatMap((cut) => Array.from({ length: Math.round(cut.lasts / (cut.pace ?? 1) / FRAME_MS) }, (_frame, index) => frameOf(cut, index * FRAME_MS)));
console.log(`${frames.length} pictures, ${((frames.length * FRAME_MS) / 1000).toFixed(1)}s`);

const strip = option('strip');
if (strip) {
  const each = Math.round(480 / FRAME_MS);
  const picked = frames.filter((_frame, index) => index % each === 0);
  const columns = 6;
  const all = blank(columns * (WIDTH + 4), Math.ceil(picked.length / columns) * (HEIGHT + 4));
  bar(all, 0, 0, all.width, all.height, ink('#000000'));
  picked.forEach((picture, index) => lay(all, picture, (index % columns) * (WIDTH + 4), Math.floor(index / columns) * (HEIGHT + 4)));
  save(strip, all);
}

const to = option('to');
if (to) {
  // Two pixels to one of the game's, which is what the page shows it at: a browser that made it bigger itself would blur it.
  const kept = option('frames');
  const folder = kept ?? mkdtempSync(join(tmpdir(), 'trailer-'));
  frames.forEach((picture, index) => save(join(folder, `${String(index).padStart(4, '0')}.png`), bigger(picture, 2)));
  ffmpeg(['-framerate', String(1000 / FRAME_MS), '-i', join(folder, '%04d.png'), '-c:v', 'libwebp_anim', '-lossless', '1', '-compression_level', '6', '-loop', '0', to]);
  rmSync(folder, { recursive: true });
}
