// A new game's YES at THE RAID ARENA's rail, filmed a frame at a time: the
// partner up off the rail at the player (`feel/partnerArrives.ts`), and every box
// Oak hands it over in, until BLUE has gone over the rail.
//
//   node tools/playtest/partnerSendOut.mjs <test-mode build url> <out dir> [--port=N] [--window=1280x720] [--before]
//
// It walks up the runner to the middle ball, asks, and says YES on stepped 60fps
// frames, photographing every third frame for a second and a half from the
// press (`frames/`), then each line Oak and BLUE say (`lines/`), and lays both
// out as `clip.gif` and `strip.png`. It fails unless the hall is the same
// picture either side of YES (no fade to black: the frame after the press has
// light in it), the camera has not moved, the partner is on its way up, and the
// talk box comes up along the foot of the screen, where the question was; and
// then that the first step off the rail puts the pack on and lets the view down
// on its spring. `--before` only films, for a build from before it.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng } from './apng.mjs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) {
  throw new Error('usage: partnerSendOut.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH] [--before]');
}
const before = args.includes('--before');
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
const window = { width, height };
const FRAME_MS = 1000 / 60;
const BASE = `${GAME}.scene.getScene('base')`;
const framesDir = join(out, 'frames');
const linesDir = join(out, 'lines');
mkdirSync(framesDir, { recursive: true });
mkdirSync(linesDir, { recursive: true });

const failures = [];
const check = (holds, what) => {
  console.log(`${holds ? 'PASS' : 'FAIL'}  ${what}`);
  if (!holds) failures.push(what);
};

const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
  await page.evaluate(`localStorage.clear()`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  const frames = (count) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const tap = async (code) => {
    await frames(15);
    await page.keyDown(code);
    await frames(2);
    await page.keyUp(code);
    await frames(2);
  };
  const base = () => page.evaluate(`(() => { const all = ${GAME}.describe(); return all.scene?.base ?? null; })()`);
  const view = () => page.evaluate(`(() => { const c = ${BASE}.cameras.main; return { x: Math.round(c.scrollX), y: Math.round(c.scrollY) }; })()`);
  const until = async (test, what, limit = 600) => {
    for (let guard = 0; guard < limit; guard += 1) {
      if (await test()) return;
      await frames(6);
    }
    throw new Error(`never saw ${what}`);
  };

  await tap('Space');
  await until(async () => page.evaluate(sceneIs('base')), 'the hall');
  // Oak's opening words, read through.
  await until(async () => {
    const here = await base();
    if (here?.dialogue) await tap('Space');
    return here && !here.dialogue && !here.busy;
  }, 'Oak done talking');
  // Up the runner to the middle ball.
  for (let step = 0; step < 3; step += 1) {
    await tap('ArrowUp');
    await frames(20);
  }
  await tap('Space');
  await until(async () => {
    const here = await base();
    if (here?.dialogue && !here.dialogue.complete) await tap('Space');
    return here?.choice !== null && here?.choice !== undefined;
  }, 'the question');
  // Past the press that asked: the question takes no key for a moment.
  await frames(40);
  const asked = await view();
  await page.screenshot(join(out, '00-asked.png'));
  const shots = [join(out, '00-asked.png')];
  await page.keyDown('Space');
  await frames(1);
  await page.keyUp('Space');
  let lit = null;
  for (let index = 1; index <= 30; index += 1) {
    await frames(3);
    const path = join(framesDir, `${String(index).padStart(2, '0')}.png`);
    await page.screenshot(path);
    shots.push(path);
    if (lit === null) {
      // The middle of the screen, the hall's floor: black only under a fade.
      const picture = decodePng(readFileSync(path));
      let sum = 0;
      let count = 0;
      for (let y = Math.floor(picture.height * 0.3); y < picture.height * 0.7; y += 7) {
        for (let x = Math.floor(picture.width * 0.3); x < picture.width * 0.7; x += 7) {
          const at = (y * picture.width + x) * 4;
          sum += picture.pixels[at] + picture.pixels[at + 1] + picture.pixels[at + 2];
          count += 1;
        }
      }
      lit = sum / count / 3;
    }
  }
  const after = await view();
  const here = await base();
  if (!before) {
    check(lit > 20, `the frame after YES is the hall, not black (mean ${lit?.toFixed(1)})`);
    check(asked.x === after.x && asked.y === after.y, `the camera stays where it was (${JSON.stringify(asked)} then ${JSON.stringify(after)})`);
    check(await page.evaluate(`Boolean(${BASE}.arrival ?? ${BASE}.partner)`), 'the partner has leapt up at the player');
  }
  // Every box Oak and BLUE say, until the hall is the player's.
  let line = 0;
  let boxTop = null;
  for (let guard = 0; guard < 400; guard += 1) {
    const now = await base();
    if (now?.dialogue?.complete) {
      line += 1;
      const path = join(linesDir, `${String(line).padStart(2, '0')}.png`);
      await page.screenshot(path);
      console.log(`  line ${line}: ${now.dialogue.text}`);
      if (boxTop === null) boxTop = await page.evaluate(`${BASE}.dialogBox.y`);
      await tap('Space');
      continue;
    }
    if (now && !now.dialogue && !now.busy && !(await page.evaluate(`${BASE}.rivalAtTheRail !== null`)) && line > 0) break;
    await frames(6);
  }
  if (!before) {
    const screenHeight = await page.evaluate(`${BASE}.scale.height`);
    check(boxTop !== null && boxTop > screenHeight / 2, `the first box comes up along the foot (top at ${boxTop} of ${screenHeight})`);
  }
  // The first step off the rail: the pack goes on with the turn, and the view
  // lifted for the box comes back down on its spring, never in a jump.
  const steps = [];
  await page.evaluate(`${BASE}.player.texture.key`).then((key) => steps.push({ texture: key }));
  await page.keyDown('ArrowDown');
  for (let frame = 0; frame < 90; frame += 1) {
    await frames(1);
    if (frame === 3) await page.keyUp('ArrowDown');
    const at = await view();
    steps.push(at);
    if (frame === 8) await page.screenshot(join(out, 'first-step.png'));
  }
  const settled = steps.slice(1);
  const moves = settled.slice(1).map((at, index) => Math.abs(at.y - settled[index].y) + Math.abs(at.x - settled[index].x));
  const dressed = await page.evaluate(`${BASE}.player.texture.key`);
  console.log(`  first step: texture ${steps[0].texture} then ${dressed}; camera y ${settled[0].y} to ${settled.at(-1).y}, largest move in a frame ${Math.max(...moves)}px`);
  if (!before) {
    check(dressed !== steps[0].texture, 'the pack goes on with the first step');
    check(Math.max(...moves) <= 6, `the view comes back down on its spring (largest move in a frame ${Math.max(...moves)}px)`);
  }
  // The press and the second after it, as one picture and one clip.
  const strip = [shots[0], ...[2, 5, 8, 11, 14, 17, 22].map((index) => shots[index])].filter(Boolean);
  spawnSync(
    'ffmpeg',
    [
      '-y', '-loglevel', 'error',
      ...strip.flatMap((path) => ['-i', path]),
      '-filter_complex',
      `${strip.map((_, index) => `[${index}]crop=iw*0.6:ih*0.64:iw*0.2:ih*0.25[s${index}]`).join(';')};${strip.map((_, index) => `[s${index}]`).join('')}xstack=inputs=${strip.length}:layout=${strip
        .map((_, index) => `${index % 4 === 0 ? '0' : Array.from({ length: index % 4 }, () => 'w0').join('+')}_${index < 4 ? '0' : 'h0'}`)
        .join('|')}`,
      join(out, 'strip.png'),
    ],
    { stdio: 'inherit' },
  );
  spawnSync(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-framerate', '20', '-i', join(framesDir, '%02d.png'), '-vf', 'crop=iw*0.6:ih*0.64:iw*0.2:ih*0.25,split[a][b];[a]palettegen[p];[b][p]paletteuse', join(out, 'clip.gif')],
    { stdio: 'inherit' },
  );
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
