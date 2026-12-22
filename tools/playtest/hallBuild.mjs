// NEW GAME to the hall, at real speed: how long a new player looks at nothing
// between pressing NEW GAME on the title and the hall's first frame.
//
//   node tools/playtest/hallBuild.mjs <production build url> <out dir> [--runs=5] [--title-ms=3000] [--profile] [--clip] [--window=1280x720]
//
// Run it against a production build (`npx vite build`, served as it is
// published), never test mode: test mode steps the loop and draws with the
// Canvas renderer, and this is about the real loop and WebGL. Each run starts
// a fresh game in a fresh tab - storage cleared, the page loaded twice so the
// beta reset's mark is down - waits `--title-ms` on the title as a reader
// does, then presses Enter on NEW GAME and times, in the page, by
// `performance.now()`:
//
//   key      the press
//   title    the title scene gone, for the opening film, which is skipped at once
//   base     the hall's scene running
//   ready    the hall built (`BaseScene.ready`, the end of its create): its first frame
//
// and the longest frame in the two seconds after the hall is up. It also
// records the screen as the browser draws it (`Page.startScreencast`), which
// sends a frame only when something on the screen has changed, so the longest
// gap between two of them from the press until a second after the hall is up
// is the longest the screen stood still: a game busy building its next scene
// draws nothing, but a layer the browser's compositor moves goes on moving
// (`src/game/ui/cloudPass.ts`). `--clip` keeps the first run's frames, with
// their times, as `<out>/clip/` (PNGs, to be looked at pixel by pixel) and a
// `clip.webm` made of them. `--profile`
// takes a CPU profile from the press to the hall, and prints the functions that
// took most of it, by their own time and with what they called; a profile is
// only readable on a build made with `--minify false`. Everything goes to
// `<out>/hall-build.json`.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs, skipTheFilm } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out = 'hall-build'] = args.filter((arg) => !arg.startsWith('--'));
if (!url) {
  throw new Error('usage: hallBuild.mjs <production build url> <out dir> [--runs=5] [--title-ms=3000] [--profile] [--window=WxH]');
}
mkdirSync(out, { recursive: true });
const runs = Number(option('runs') ?? 5);
const titleMs = Number(option('title-ms') ?? 3000);
const profile = args.includes('--profile');
const clip = args.includes('--clip');
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);

/** Marks every moment of the hand-over on the page's own clock, and every frame after it. */
const WATCH = `(() => {
  const marks = (window.__hallMarks = { frames: [] });
  document.addEventListener('keydown', (event) => { if (event.key === 'Enter' && marks.key === undefined) marks.key = performance.now(); }, true);
  const game = ${GAME};
  let last = performance.now();
  const tick = () => {
    const now = performance.now();
    if (marks.key !== undefined) {
      if (marks.title === undefined && !game.scene.isActive('title')) marks.title = now;
      if (marks.base === undefined && game.scene.isActive('base')) marks.base = now;
      if (marks.ready === undefined && game.scene.getScene('base')?.ready) marks.ready = now;
      if (marks.ready !== undefined && now - marks.ready < 2000) marks.frames.push(Math.round(now - last));
    }
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})()`;

const browser = await launchBrowser({ window: { width, height } });
const results = [];
try {
  for (let run = 0; run < runs; run += 1) {
    const page = await browser.openPage('about:blank');
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
    await page.evaluate('localStorage.clear()');
    // Twice: the first load after a clear writes the beta reset's mark.
    for (let load = 0; load < 2; load += 1) {
      await page.send('Page.reload', {});
      await sleep(500);
      await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
    }
    await sleep(titleMs);
    await page.evaluate(WATCH);
    await sleep(200);
    if (profile) {
      await page.send('Profiler.enable');
      await page.send('Profiler.setSamplingInterval', { interval: 200 });
      await page.send('Profiler.start');
    }
    // Every change on the screen from a little before the press, on the browser's own clock.
    const frames = [];
    page.on('Page.screencastFrame', (params) => {
      frames.push({ at: params.metadata.timestamp * 1000, data: params.data });
      void page.send('Page.screencastFrameAck', { sessionId: params.sessionId }).catch(() => undefined);
    });
    // A clip is looked at pixel by pixel, so its frames are PNGs; a timing run takes lighter ones.
    const keeping = clip && run === 0;
    await page.send('Page.startScreencast', keeping ? { format: 'png', everyNthFrame: 1 } : { format: 'jpeg', quality: 80, everyNthFrame: 1 });
    await sleep(300);
    const pressedAt = Date.now();
    await page.tap('Enter');
    // Skipped as soon as it will take a key: what is timed is the wait for the hall, not the film.
    await skipTheFilm(page);
    await page.waitFor(`Boolean(window.__hallMarks.ready)`, { what: 'the hall', timeoutMs: 60_000 });
    await sleep(2200);
    await page.send('Page.stopScreencast');
    const marks = await page.evaluate('window.__hallMarks');
    // A frame's time is the browser's wall clock, which on one machine is node's: the
    // press is when node pressed. (Were it ever another clock, it is put on node's by
    // taking the first frame as the screencast's start.)
    const sameClock = frames.length === 0 || Math.abs(frames[0].at - pressedAt) < 60_000;
    const press = sameClock ? pressedAt : pressedAt + (frames[0].at - (pressedAt - 300));
    const hallUp = press + (marks.ready - marks.key);
    const watched = frames.filter((frame) => frame.at >= press - 50 && frame.at <= hallUp + 1000);
    let still = 0;
    for (let index = 1; index < watched.length; index += 1) {
      still = Math.max(still, watched[index].at - watched[index - 1].at);
    }
    const result = {
      run,
      title: Math.round(marks.title - marks.key),
      base: Math.round(marks.base - marks.key),
      ready: Math.round(marks.ready - marks.key),
      longestFrameAfter: Math.max(...marks.frames),
      screenFrames: watched.length,
      longestStillMs: Math.round(still),
    };
    if (keeping) {
      keepClip(`${out}/clip`, watched, press);
    }
    if (profile) {
      const { profile: cpu } = await page.send('Profiler.stop');
      writeFileSync(`${out}/profile-${run}.cpuprofile`, JSON.stringify(cpu));
      result.top = summarise(cpu);
    }
    results.push(result);
    console.log(`run ${run}: title gone ${result.title}ms, hall running ${result.base}ms, hall up ${result.ready}ms, longest frame after ${result.longestFrameAfter}ms; screen changed ${result.screenFrames} times, longest still ${result.longestStillMs}ms`);
    if (result.top) {
      console.log('  most time, own and with what it called (ms):');
      for (const row of result.top) console.log(`    ${String(row.self).padStart(6)} ${String(row.total).padStart(6)}  ${row.name}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
const median = (key) => [...results].map((each) => each[key]).sort((a, b) => a - b)[results.length >> 1];
const summary = {
  runs: results.length,
  titleMs,
  medianHallUpMs: median('ready'),
  medianHallRunningMs: median('base'),
  medianLongestFrameAfterMs: median('longestFrameAfter'),
  medianLongestStillMs: median('longestStillMs'),
};
console.log(JSON.stringify(summary, null, 1));
writeFileSync(`${out}/hall-build.json`, JSON.stringify({ summary, results }, null, 1));

/**
 * The frames as pictures named by their milliseconds from the press, and a video
 * of them that holds each for as long as the screen did.
 */
function keepClip(dir, frames, press) {
  mkdirSync(dir, { recursive: true });
  const list = [];
  frames.forEach((frame, index) => {
    const name = `${String(index).padStart(4, '0')}-${String(Math.round(frame.at - press)).padStart(5, '0')}ms.png`;
    writeFileSync(`${dir}/${name}`, Buffer.from(frame.data, 'base64'));
    const next = frames[index + 1];
    list.push(`file '${name}'`, `duration ${((next ? next.at - frame.at : 500) / 1000).toFixed(3)}`);
  });
  if (frames.length > 0) {
    list.push(`file '${list[list.length - 2].slice(6, -1)}'`);
  }
  writeFileSync(`${dir}/frames.txt`, `${list.join('\n')}\n`);
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/frames.txt`, '-vsync', 'vfr', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', `${dir}/../clip.webm`]);
  if (made.status !== 0) {
    console.log(`  (no clip.webm: ${String(made.stderr).trim() || 'ffmpeg is not here'})`);
  }
}

/** The functions a profile spent most on: by their own time, with their whole time beside it. */
function summarise(cpu) {
  const byId = new Map(cpu.nodes.map((node) => [node.id, node]));
  const self = new Map();
  const interval = new Map();
  for (let i = 0; i < cpu.samples.length; i += 1) {
    interval.set(cpu.samples[i], (interval.get(cpu.samples[i]) ?? 0) + (cpu.timeDeltas[i] ?? 0) / 1000);
  }
  const name = (node) => {
    const { functionName, url: script, lineNumber } = node.callFrame;
    return `${functionName || '(anonymous)'} ${script.split('/').pop()}:${lineNumber + 1}`;
  };
  const totals = new Map();
  const subtree = new Map();
  const totalOf = (node) => {
    if (subtree.has(node.id)) return subtree.get(node.id);
    let sum = interval.get(node.id) ?? 0;
    for (const child of node.children ?? []) sum += totalOf(byId.get(child));
    subtree.set(node.id, sum);
    return sum;
  };
  for (const node of cpu.nodes) {
    const key = name(node);
    self.set(key, (self.get(key) ?? 0) + (interval.get(node.id) ?? 0));
    // The largest single call of it, so a recursive one is not counted twice over.
    totals.set(key, Math.max(totals.get(key) ?? 0, totalOf(node)));
  }
  return [...self.entries()]
    .filter(([key]) => !key.startsWith('(idle)') && !key.startsWith('(program)'))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([key, own]) => ({ name: key, self: Math.round(own), total: Math.round(totals.get(key)) }));
}
