// Lays two filmed moments side by side as one loop at real speed: before on the
// left, after on the right, as a GIF a pull request shows and a WebM a page plays.
//
//   node tools/playtest/feel/loop.mjs <out without extension> <before frames dir> <after frames dir> [...] [--from=ms] [--to=ms] [--width=600] [--crop=w:h:x:y] [--hold=ms] [--strip=8]
//
// `--strip=8` also writes that many pictures of the last clip in a row, for an eye
// that cannot watch a film.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);
const [out, ...dirs] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!out || dirs.length === 0) {
  console.error('usage: loop.mjs <out> <frames dir> [<frames dir> ...]');
  process.exit(2);
}
/** `clip.mjs` takes a picture every two steps of 15ms. */
const PICTURE_MS = 30;
const from = Math.floor(Number(option('from', 0)) / PICTURE_MS);
const longest = Math.max(...dirs.map((dir) => readdirSync(dir).filter((file) => file.endsWith('.png')).length));
const to = Math.min(longest, Math.ceil(Number(option('to', longest * PICTURE_MS)) / PICTURE_MS));
const width = option('width', '600');
const crop = option('crop');
const hold = Number(option('hold', 400)) / 1000;
mkdirSync(dirname(out), { recursive: true });
const ffmpeg = (more) => {
  const { status } = spawnSync('nice', ['-n', '15', 'ffmpeg', '-y', '-loglevel', 'error', ...more], { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
const inputs = dirs.flatMap((dir) => ['-framerate', '100/3', '-start_number', String(from), '-i', join(dir, '%05d.png')]);
const each = dirs.map((_, index) => `[${index}:v]trim=end_frame=${to - from},${crop ? `crop=${crop},` : ''}scale=${width}:-2:flags=neighbor,tpad=stop_mode=clone:stop_duration=${hold}[s${index}]`);
const row = dirs.length === 1 ? '[s0]null[v]' : `${dirs.map((_, index) => (index < dirs.length - 1 ? `[s${index}]pad=iw+8:ih:0:0:color=0x2a2326[p${index}]` : `[s${index}]null[p${index}]`)).join(';')};${dirs.map((_, index) => `[p${index}]`).join('')}hstack=inputs=${dirs.length}[v]`;
const graph = `${each.join(';')};${row}`;
ffmpeg([...inputs, '-filter_complex', `${graph};[v]split[a][b];[a]palettegen=max_colors=200:stats_mode=diff[p];[b][p]paletteuse=dither=none`, '-loop', '0', `${out}.gif`]);
ffmpeg([...inputs, '-filter_complex', graph, '-map', '[v]', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '30', '-pix_fmt', 'yuv420p', `${out}.webm`]);
const strip = Number(option('strip', 0));
if (strip > 0) {
  const step = Math.max(1, Math.floor((to - from) / strip));
  ffmpeg(['-framerate', '100/3', '-start_number', String(from), '-i', join(dirs.at(-1), '%05d.png'), '-vf', `trim=end_frame=${to - from},select='not(mod(n,${step}))',${crop ? `crop=${crop},` : ''}scale=${Math.round(Number(width) * 0.6)}:-2:flags=neighbor,tile=4x${Math.ceil(strip / 4)}`, '-frames:v', '1', `${out}-strip.png`]);
}
