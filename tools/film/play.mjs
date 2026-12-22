// Plays a film in the real game, at real speed, and says how it ran: the length
// of every frame, how long the film took to paint one, and a picture of each
// moment asked for. `--cpu=4` holds the processor to a quarter, which is a weak
// phone. It opens the title and shows the film from there, so it needs a build
// or a dev server and nothing else (`docs/agents/films.md`).
//
//   node tools/film/play.mjs http://127.0.0.1:4738/ out/film --film=ship --at=700,2600
//   node tools/film/play.mjs http://127.0.0.1:4738/ out/film --window=412x915 --cpu=4 --still --skip=1500
//
// `--still` asks for less movement, as a player's own settings do. `--skip=ms`
// presses a key that far in and says how long the film took to go. `--told=` is
// what the film is told, as JSON.
import { join } from 'node:path';
import { launchBrowser, writeScreenshot } from '../playtest/browser.mjs';

const [url, out, ...rest] = process.argv.slice(2);
const args = Object.fromEntries(rest.map((arg) => arg.replace(/^--/, '').split(/=(.*)/s).slice(0, 2)).map(([name, value]) => [name, value ?? true]));
const film = args.film ?? 'ship';
const [width, height] = (args.window ?? '1280x720').split('x').map(Number);
const cpu = Number(args.cpu ?? 1);
const shots = args.at ? String(args.at).split(',').map(Number) : [];
const name = `${film}-${width}x${height}${args.still ? '-still' : ''}`;
const GAME = 'window.__escapeFromPalletTownGame__';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage(url);
  if (args.still) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const until = async (expression, what, limit = 60_000) => {
    const started = Date.now();
    while (!(await page.evaluate(expression).catch(() => false))) {
      if (Date.now() - started > limit) throw new Error(`waited ${limit}ms for ${what}`);
      await sleep(40);
    }
  };
  // The film is in the later part of the game's script, so its real scene has to have come.
  await until(`${GAME}?.scene.isActive('title') && typeof ${GAME}.scene.getScene('film')?.describeForTest === 'function'`, 'the title, and the film player');
  await sleep(1500);
  if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.evaluate(`(() => {
    const game = ${GAME};
    const run = (window.__film = { frames: [], over: null, paint: 0, skipped: null });
    game.events.on('poststep', (_time, delta) => { if (run.over === null) run.frames.push(delta); });
    const title = game.scene.getScene('title');
    const started = performance.now();
    title.scene.launch('film', { film: ${JSON.stringify(film)}, told: ${args.told ?? 'undefined'}, then: () => { run.over = performance.now() - started; title.scene.setVisible(true); } });
    title.scene.setVisible(false);
  })()`);
  const at = `(${GAME}.scene.isActive('film') ? ${GAME}.scene.getScene('film').describeForTest().ms : -1)`;
  await until(`${at} >= 0`, 'the film');
  for (const ms of args.still ? [0] : shots) {
    await until(`window.__film.over !== null || ${at} >= ${ms}`, `${ms}ms in`);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeScreenshot(join(out, `${name}-${ms}.png`), data);
  }
  if (args.skip) {
    await until(`${at} >= ${args.skip}`, 'the moment to skip');
    await page.evaluate(`window.addEventListener('keydown', () => { const pressed = performance.now(); const wait = () => (window.__film.over !== null ? (window.__film.skipped = performance.now() - pressed) : setTimeout(wait, 1)); wait(); }, { once: true, capture: true })`);
    await page.tap('KeyQ');
  }
  const paints = [];
  while ((await page.evaluate('window.__film.over')) === null) {
    paints.push(await page.evaluate(`${GAME}.scene.isActive('film') ? ${GAME}.scene.getScene('film').describeForTest().paintMs : 0`));
    await sleep(120);
  }
  await sleep(100);
  const run = await page.evaluate('window.__film');
  const frames = run.frames.slice(2).sort((a, b) => a - b);
  const part = (share) => (frames[Math.floor(frames.length * share)] ?? 0).toFixed(1);
  const paint = Math.max(...paints, 0);
  console.log(`${name} cpu/${cpu}: over in ${Math.round(run.over)}ms; ${frames.length} frames, middle ${part(0.5)}ms, nine in ten under ${part(0.9)}ms, longest ${part(0.999)}ms; painting at most ${paint}ms a frame, smoothed${run.skipped === null ? '' : `; gone ${run.skipped.toFixed(1)}ms after a key`}; then the title is ${await page.evaluate(`${GAME}.scene.isActive('film') ? 'still under the film' : 'back'`)}`);
} finally {
  await browser.close();
}
