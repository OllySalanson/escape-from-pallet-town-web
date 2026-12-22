/**
 * Draws any moments of any of the game's films straight to pictures: no
 * browser, no build, a few seconds. A film is worked out from the time alone
 * (`src/game/film/film.ts`), so what this draws is what a player sees.
 *
 *   npx vite-node tools/film/frames.mts -- robbery --at=0,600,1200,2400 --out=out/film
 *   npx vite-node tools/film/frames.mts -- robbery --size=360x464 --every=200 --columns=6
 *
 * `--size` is in the game's own pixels: 400x240 is a laptop (the default),
 * 360x464 a tall phone, 374x282 a short one and 320x240 the smallest there is.
 * Writes one picture of them all, `<film>-<size>.png`, `--zoom` times over, and
 * says how long a frame took, on this machine. `--loop=20` writes the whole film
 * as a moving picture of that many frames a second instead, `<film>-<size>.gif`
 * (it wants `ffmpeg`), which is what a pull request shows. `--told='{"bank":4}'`
 * tells it about a save other than a new one.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readPng, writePng } from '../tileset/tileSheet.mjs';
import { FILMS } from '../../src/game/film/films';
import type { FilmSheet } from '../../src/game/film/film';
import { blank, ink, lay, type Picture } from '../../src/game/film/pixels';
import { DEFAULT_RAID_PROGRESS } from '../../src/game/save/SaveManager';
import { TILE_SOURCES } from '../../src/game/world/tileset/sheets';

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const named = new Map(args.filter((arg) => arg.startsWith('--')).map((arg) => arg.slice(2).split('=') as [string, string?]));
const id = args.find((arg) => !arg.startsWith('--')) ?? 'robbery';
const film = FILMS[id as keyof typeof FILMS];
if (!film) {
  throw new Error(`No film called '${id}': ${Object.keys(FILMS).join(', ')}`);
}
const [width, height] = (named.get('size') ?? '400x240').split('x').map(Number);
const out = named.get('out') ?? 'out/film';
const zoom = Number(named.get('zoom') ?? 1);
const loop = Number(named.get('loop') ?? 0);
const every = loop > 0 ? 1000 / loop : Number(named.get('every') ?? 0);
const from = Number(named.get('from') ?? 0);
const to = Number(named.get('to') ?? film.lengthMs);
const times = every > 0 ? Array.from({ length: Math.floor((to - from) / every) + 1 }, (_at, index) => Math.round(from + index * every)) : (named.get('at') ?? '0').split(',').map(Number);
const columns = loop > 0 ? 1 : Number(named.get('columns') ?? Math.min(4, times.length));

const FILES: Record<Exclude<FilmSheet['kind'], 'tiles'>, (sheet: never) => string> = {
  // Whatever a player has on is made while the game runs: here they are in what everybody starts in.
  player: () => 'character.png',
  icon: ({ name }: { name: string }) => `icons/${name}.png`,
  person: ({ design }: { design: string }) => `characters/${design}.png`,
  follower: ({ species }: { species: string }) => `followers/${species}.png`,
};
const read = new Map<string, Picture>();
function sheet(wanted: FilmSheet): Picture {
  const path = wanted.kind === 'tiles' ? TILE_SOURCES.find(({ textureKey }) => textureKey === wanted.textureKey)!.imagePath : `assets/${FILES[wanted.kind](wanted as never)}`;
  const known = read.get(path);
  if (known) return known;
  const { width: w, height: h, data } = readPng(`public/${path}`) as { width: number; height: number; data: Uint8Array };
  const picture = blank(w, h);
  const bytes = new Uint8Array(picture.data.buffer);
  for (let at = 0; at < w * h; at += 1) {
    if (data[at * 4 + 3] >= 128) {
      bytes.set(data.subarray(at * 4, at * 4 + 3), at * 4);
      bytes[at * 4 + 3] = 255;
    }
  }
  read.set(path, picture);
  return picture;
}

function save(path: string, picture: Picture, times: number): void {
  const big = blank(picture.width * times, picture.height * times);
  for (let y = 0; y < big.height; y += 1) {
    for (let x = 0; x < big.width; x += 1) {
      big.data[y * big.width + x] = picture.data[Math.floor(y / times) * picture.width + Math.floor(x / times)];
    }
  }
  writePng(path, { width: big.width, height: big.height, data: Buffer.from(big.data.buffer) });
}

const opened = performance.now();
const told = named.has('told') ? { progress: DEFAULT_RAID_PROGRESS, ...JSON.parse(named.get('told')!) } : undefined;
const paint = film.open({ width, height, sheet }, told as never);
const ready = performance.now() - opened;
mkdirSync(out, { recursive: true });
const gap = 4;
const board = loop > 0 ? null : blank(columns * (width + gap) - gap, Math.ceil(times.length / columns) * (height + gap) - gap, ink('#ffffff'));
const frames = loop > 0 ? mkdtempSync(join(tmpdir(), 'film-')) : '';
let painting = 0;
let slowest = 0;
times.forEach((ms, index) => {
  const screen = blank(width, height, ink('#000000'));
  const started = performance.now();
  paint(screen, ms);
  const took = performance.now() - started;
  painting += took;
  slowest = Math.max(slowest, index === 0 ? 0 : took);
  if (board) lay(board, screen, (index % columns) * (width + gap), Math.floor(index / columns) * (height + gap));
  else save(join(frames, `${String(index).padStart(4, '0')}.png`), screen, 1);
});
const file = `${out}/${id}-${width}x${height}.${loop > 0 ? 'gif' : 'png'}`;
if (board) save(file, board, zoom);
else {
  const picture = `scale=${width * zoom}:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=160:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(loop), '-i', join(frames, '%04d.png'), '-vf', picture, '-loop', '0', file]);
}
console.log(`${file}: ${times.length} frames, ready in ${ready.toFixed(0)}ms, ${(painting / times.length).toFixed(1)}ms a frame, slowest ${slowest.toFixed(1)}ms`);
