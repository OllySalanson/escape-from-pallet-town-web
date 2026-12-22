// Plays a film in the real game, at real speed, and says how it ran: the length
// of every frame, how long the film took to paint one, and a picture of each
// moment asked for. `--cpu=4` holds the processor to a quarter, which is a weak
// phone. It opens the title and shows the film from there, so it needs a build
// or a dev server and nothing else (`docs/agents/films.md`).
//
//   node tools/film/play.mjs http://127.0.0.1:4738/ out/film --film=robbery --at=700,2600
//   node tools/film/play.mjs http://127.0.0.1:4738/ out/film --window=412x915 --cpu=4 --still --skip=1500
//
// `--still` asks for less movement, as a player's own settings do. `--skip=ms`
// presses a key that far in and says how long the film took to go. `--told=` is
// what the film is told, as JSON. `--new-game` presses NEW GAME instead of
// starting the film itself, and goes on to the hall: how long the press took to
// be answered, and how long the hall took to come after the film. `--profile`
// keeps a CPU profile of the film beside the pictures, and `--log` prints what
// every frame cost.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, writeScreenshot } from '../playtest/browser.mjs';

const [url, out, ...rest] = process.argv.slice(2);
const args = Object.fromEntries(rest.map((arg) => arg.replace(/^--/, '').split(/=(.*)/s).slice(0, 2)).map(([name, value]) => [name, value ?? true]));
const film = args.film ?? 'robbery';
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
  const until = async (expression, what, limit = 60_000, every = 40) => {
    const started = Date.now();
    while (!(await page.evaluate(expression).catch(() => false))) {
      if (Date.now() - started > limit) throw new Error(`waited ${limit}ms for ${what}`);
      await sleep(every);
    }
  };
  // The film is in the later part of the game's script, so its real scene has to have come.
  await until(`${GAME}?.scene.isActive('title') && typeof ${GAME}.scene.getScene('film')?.describeForTest === 'function'`, 'the title, and the film player');
  await sleep(1500);
  if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  // What the title itself manages here, to hold the film's own rate up against.
  const titleRate = await page.evaluate(`new Promise((done) => { const game = ${GAME}; const from = performance.now(); let drawn = 0; const count = () => { drawn += 1; if (performance.now() - from > 1500) { game.events.off('postrender', count); done(Math.round((drawn * 1000) / (performance.now() - from))); } }; game.events.on('postrender', count); })`);
  if (args.profile) {
    await page.send('Profiler.enable');
    await page.send('Profiler.setSamplingInterval', { interval: 500 });
    await page.send('Profiler.start');
  }
  await page.evaluate(`(() => {
    const game = ${GAME};
    const run = (window.__film = { painted: [], began: null, over: null, skipped: null, hall: null });
    const shown = game.scene.getScene('film');
    // Every frame the film paints: how far in it was, when it was put up, and what it cost.
    const show = shown.show;
    shown.show = function () {
      const from = performance.now();
      show.call(this);
      run.painted.push([this.describeForTest().ms, from, performance.now() - from]);
    };
    const handOn = shown.handOn;
    shown.handOn = function () {
      run.over ??= performance.now();
      handOn.call(this);
    };
    const title = game.scene.getScene('title');
    window.__startFilm = () => {
      run.began = performance.now();
      if (${args['new-game'] === true}) return;
      title.scene.launch('film', { film: ${JSON.stringify(film)}, told: ${args.told ?? 'undefined'}, then: (scene) => { scene.scene.stop(); title.scene.setVisible(true); } });
      title.scene.setVisible(false);
    };
    if (${args['new-game'] === true}) {
      window.addEventListener('keydown', () => window.__startFilm(), { once: true, capture: true });
      const wait = () => { if (game.scene.isActive('base') && game.scene.getScene('base').ready) run.hall = performance.now(); else setTimeout(wait, 5); };
      wait();
    } else window.__startFilm();
  })()`);
  if (args['new-game']) await page.tap('Enter');
  const at = `(${GAME}.scene.isActive('film') ? ${GAME}.scene.getScene('film').describeForTest().ms : -1)`;
  await until(`window.__film.painted.length > 0`, 'the film');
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
  // Asked seldom, because asking costs the page a little of the time being measured.
  await until('window.__film.over !== null', 'the end of it', 60_000, 500);
  if (args.profile) {
    const { profile } = await page.send('Profiler.stop');
    writeFileSync(join(out, `${name}.cpuprofile`), JSON.stringify(profile));
  }
  if (args['new-game']) {
    await until('window.__film.hall !== null', 'the hall', 60_000, 200);
    await sleep(700);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeScreenshot(join(out, `${name}-after.png`), data);
  }
  await sleep(100);
  const run = await page.evaluate('window.__film');
  const [first] = run.painted;
  const of = (values, share) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * share))].toFixed(1);
  const costs = run.painted.map(([, , cost]) => cost);
  const gaps = run.painted.slice(1).map(([ms, when], index) => ({ ms, gap: when - run.painted[index][1] }));
  const longest = gaps.reduce((worst, each) => (each.gap > worst.gap ? each : worst), { ms: 0, gap: 0 });
  const dearest = run.painted.reduce((worst, each) => (each[2] > worst[2] ? each : worst));
  console.log(
    [
      `${name} cpu/${cpu}: first picture ${Math.round(first[1] + first[2] - run.began)}ms after it was asked for, over ${Math.round(run.over - first[1])}ms after that`,
      `${(((run.painted.length - 1) * 1000) / Math.max(1, run.painted.at(-1)[1] - first[1])).toFixed(0)} frames a second, where the title before it drew ${titleRate}`,
      `a frame painted in ${of(costs, 0.5)}ms, nine in ten under ${of(costs, 0.9)}ms, dearest ${dearest[2].toFixed(1)}ms at ${dearest[0]}ms`,
      ...(gaps.length > 0 ? [`longest without a new one ${longest.gap.toFixed(0)}ms at ${longest.ms}ms`] : []),
      ...(run.skipped === null ? [] : [`gone ${run.skipped.toFixed(1)}ms after a key`]),
      ...(run.hall === null ? [] : [`the hall ${Math.round(run.hall - run.over)}ms after the film`]),
    ].join('; '),
  );
  if (args.log) console.log(run.painted.map(([ms, , cost]) => `${ms}:${cost.toFixed(0)}`).join(' '));
} finally {
  await browser.close();
}
