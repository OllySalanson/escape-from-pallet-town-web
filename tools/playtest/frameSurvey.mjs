// How smoothly the game draws, place by place, on a real build at real speed:
// frames a second, the median and 95th-percentile frame, the long tasks, the
// JavaScript heap, and with `--profile` where the time went - for the title,
// the harbour standing and walking, a raid standing and walking, and a wild
// fight. `--cpu=4` slows the page's processor four times over, which is how a
// mid-range phone is played on a laptop (Chromium's own CPU throttling).
//
//   node tools/playtest/frameSurvey.mjs <build url> [--cpu=4] [--seconds=5] [--profile] [--only=title,harbour,raid,fight,switches] [--window=1200x768]
//
// It wants a normal build at real speed, never test mode (test mode hands the
// world 100ms frames): `npx vite build --base=/ --outDir "$SCRATCH/dist"` and
// `npx vite preview --outDir "$SCRATCH/dist" --port "$FREE_PORT" --strictPort`
// (`--minify false` on the build for a profile with the game's own names in it).
// A headless browser here has no GPU, so drawing is the processor's work and the
// absolute numbers are this machine's; set two builds side by side, never a
// build against a number written down.
import { launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/'] = args.filter((arg) => !arg.startsWith('--'));
const cpu = Number(option('cpu') ?? 1);
const seconds = Number(option('seconds') ?? 5);
const profiling = args.includes('--profile');
const only = option('only')?.split(',') ?? ['title', 'harbour', 'raid', 'fight'];
const switches = only.includes('switches');
const [width, height] = option('window')?.split('x').map(Number) ?? [PIXEL_WINDOW.width, PIXEL_WINDOW.height];

const browser = await launchBrowser({ window: { width, height } });
const page = await browser.openPage('about:blank');
await page.send('Page.bringToFront');
await page.send('Performance.enable');
if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });

const until = async (expression, what = expression) => {
  for (let i = 0; i < 1200; i += 1) {
    if (await page.evaluate(expression)) return;
    await sleep(100);
  }
  throw new Error(`never saw ${what}`);
};
const press = async (code) => {
  await page.keyDown(code);
  await sleep(60);
  await page.keyUp(code);
};
const click = async (text) => {
  await until(
    `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
    `button "${text}"`,
  );
  await sleep(350);
};

const heapMb = async () => {
  const { metrics } = await page.send('Performance.getMetrics');
  return metrics.find((m) => m.name === 'JSHeapUsedSize').value / 1048576;
};

/** Self time by function over a profile, the heaviest first. */
const selfTimes = (profile) => {
  const byId = new Map(profile.nodes.map((node) => [node.id, node]));
  const self = new Map();
  profile.samples.forEach((id, index) => {
    const frame = byId.get(id).callFrame;
    const key = `${frame.functionName || '(anonymous)'} ${frame.url.split('/').pop()}:${frame.lineNumber + 1}`;
    self.set(key, (self.get(key) ?? 0) + (profile.timeDeltas[index] ?? 0) / 1000);
  });
  const total = [...self.values()].reduce((sum, ms) => sum + ms, 0);
  // And with what each called, for the game's own functions: where a slow update spends it.
  const parent = new Map();
  for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id);
  const inclusive = new Map();
  profile.samples.forEach((id, index) => {
    const seen = new Set();
    for (let at = id; at !== undefined; at = parent.get(at)) {
      const frame = byId.get(at).callFrame;
      if (!/gameScenes|index-/.test(frame.url) || !frame.functionName) continue;
      const key = `${frame.functionName} ${frame.url.split('/').pop()}:${frame.lineNumber + 1}`;
      if (seen.has(key)) continue;
      seen.add(key);
      inclusive.set(key, (inclusive.get(key) ?? 0) + (profile.timeDeltas[index] ?? 0) / 1000);
    }
  });
  const rows = (list) => list.map(([key, ms]) => `    ${((ms / total) * 100).toFixed(1).padStart(5)}%  ${key}`).join('\n');
  return `  self\n${rows([...self].sort((a, b) => b[1] - a[1]).slice(0, 12))}\n  with callees\n${rows([...inclusive].sort((a, b) => b[1] - a[1]).slice(0, 25))}`;
};

/** Every frame's length over `seconds`, read off requestAnimationFrame, with the long tasks between. */
const measure = async (where, during = async () => sleep(seconds * 1000)) => {
  await page.evaluate(`(() => {
    const s = (window.__survey = { frames: [], long: [], update: [], render: [], on: true }); let last = null;
    // The game's own work a frame, apart from waiting: its scenes' update and their drawing.
    const scenes = ${GAME}.scene;
    for (const [name, into] of [['update', s.update], ['render', s.render]]) {
      const own = Object.getPrototypeOf(scenes)[name];
      scenes[name] = function (...a) { const t = performance.now(); const r = own.apply(this, a); if (s.on) into.push(performance.now() - t); return r; };
    }
    try { s.observer = new PerformanceObserver((list) => { for (const e of list.getEntries()) s.long.push(e.duration); }); s.observer.observe({ type: 'longtask' }); } catch {}
    const tick = (now) => { if (last !== null) s.frames.push(now - last); last = now; if (s.on) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  })()`);
  if (profiling) {
    await page.send('Profiler.enable');
    await page.send('Profiler.setSamplingInterval', { interval: 500 });
    await page.send('Profiler.start');
  }
  await during();
  const { frames, long, update, render } = await page.evaluate(`(() => { const s = window.__survey; s.on = false; s.observer?.disconnect(); delete ${GAME}.scene.update; delete ${GAME}.scene.render; return s; })()`);
  const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
  const profile = profiling ? (await page.send('Profiler.stop')).profile : null;
  const sorted = [...frames].sort((a, b) => a - b);
  const at = (share) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0;
  const total = frames.reduce((sum, ms) => sum + ms, 0);
  const longMs = long.reduce((sum, ms) => sum + ms, 0);
  console.log(
    `${where.padEnd(22)} ${((frames.length / total) * 1000).toFixed(1).padStart(5)} fps  median ${at(0.5).toFixed(1).padStart(5)} ms  p95 ${at(0.95).toFixed(1).padStart(5)} ms  max ${(sorted.at(-1) ?? 0).toFixed(0).padStart(4)} ms  update ${median(update).toFixed(2).padStart(5)} ms  render ${median(render).toFixed(2).padStart(5)} ms  long tasks ${String(long.length).padStart(3)} (${longMs.toFixed(0)} ms)  heap ${(await heapMb()).toFixed(0)} MB`,
  );
  if (profile) console.log(selfTimes(profile));
};

const walk = (keys) => async () => {
  const end = Date.now() + seconds * 1000;
  for (let i = 0; Date.now() < end; i += 1) {
    const key = keys[i % keys.length];
    await page.keyDown(key);
    await sleep(900);
    await page.keyUp(key);
  }
};

try {
  console.log(`frameSurvey ${url} cpu x${cpu} window ${width}x${height}`);
  await page.send('Page.navigate', { url });
  await page.waitFor(`document.readyState === 'complete'`, { timeoutMs: 60_000 });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  const navigated = Date.now();
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 120_000 });
  console.log(`title up after ${((Date.now() - navigated) / 1000).toFixed(1)} s`);
  console.log(`renderer ${await page.evaluate(`${GAME}.renderer.type === 2 ? 'WebGL' : 'Canvas'`)}`);
  await sleep(1500);
  if (only.includes('title')) await measure('title');
  if (only.includes('harbour')) {
    await press('Space');
    const base = `${GAME}.scene.getScene('base')`;
    await until(`${sceneIs('base')} && ${base}?.takeStarterForDriver?.("charmander") === true`, 'the starter table');
    await until(`${sceneIs('base')} && ${base}.ready && !${base}.leaving`, 'the harbour');
    await sleep(2000);
    await measure('harbour, still');
    await measure('harbour, walking', walk(['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']));
    await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
    await page.send('Page.navigate', { url });
  }
  if (only.includes('raid') || only.includes('fight') || switches) {
    await deploy(page, url, { press, click, until, wait: sleep, ...(switches ? { level: 50 } : {}) });
    await until(sceneIs('world'), 'the world');
    await sleep(3000);
    // An expression run in the raid before it is measured: a count to read, or a cause taken away to test it.
    const experiment = option('experiment');
    if (experiment) console.log(`experiment: ${JSON.stringify(await page.evaluate(experiment))}`);
    if (only.includes('raid')) {
      await measure('raid, still');
      await measure('raid, walking', walk(['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']));
    }
    if (switches) {
      // Each change of screen measured from the press to a second after it,
      // where the longest frame is the stutter a player sees.
      const settle = (ms) => async () => sleep(ms);
      for (const [key, name] of [['KeyB', 'bag'], ['KeyP', 'party'], ['KeyM', 'map'], ['KeyO', 'wireless']]) {
        await measure(`open ${name}`, async () => { await press(key); await sleep(1500); });
        await measure(`close ${name}`, async () => { await press('Escape'); await sleep(1500); });
        await sleep(500);
      }
      await measure('into a fight', async () => {
        await page.evaluate(`${GAME}.scene.getScene('world').transitionToBattle({ wild: { speciesId: 'caterpie', level: 6, shiny: false }, teachingBattle: false })`);
        await until(sceneIs('battle'), 'the battle');
        await sleep(2500);
      });
      await measure('out of a fight', async () => {
        for (let k = 0; k < 200 && (await page.evaluate(sceneIs('battle'))); k += 1) {
          const step = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); if (b.dialog?.visible) return 'line'; if (b.mode === 'main' && b.commandContainer?.visible && !b.isPresentingCombatEvents) { b.flee(); return 'ran'; } return 'wait'; })()`);
          if (step === 'line') await press('Space');
          await sleep(200);
        }
        await settle(1500)();
      });
    }
    if (only.includes('fight')) {
      await page.evaluate(`${GAME}.scene.getScene('world').transitionToBattle({ wild: { speciesId: 'caterpie', level: 6, shiny: false }, teachingBattle: false })`);
      await until(sceneIs('battle'), 'the battle');
      await sleep(4000);
      await measure('fight');
    }
  }
} finally {
  await browser.close();
}
