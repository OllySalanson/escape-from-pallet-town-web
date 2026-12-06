// Whether a long session grows: the JavaScript heap, after the browser has
// collected its garbage, read between rounds of the same thing done again and
// again - a wild fight run from, or a raid out, home and jumped again - so
// memory kept by a scene that was left shows as a line that climbs rather than
// one that settles.
//
//   node tools/playtest/heapCycles.mjs <build url> [--rounds=10] [--cycle=fight|raid] [--window=1200x768]
//
// Three switches say what is holding on, after each round:
//   HEAP_SCENE_EVENTS=1  each scene's own event handlers, where there are more
//                        than two of a kind (a handler a screen left behind grows
//                        one a round: how MenuOverlay's DESTROY handler was found)
//   HEAP_LISTENERS=1     the DOM listeners on the page's attached elements
//   HEAP_DOM=1           the detached elements still alive, by the screen they were
//                        part of
//
// Any build will do, test mode included (`?testmode=1` on a dev server, or a
// build with `VITE_EPTW_TEST_MODE`): what is measured is what stays, not how
// fast it draws. It prints the heap, the DOM's node count and the number of
// event listeners after each round, and the growth per round over the last half.
import { launchBrowser, PIXEL_WINDOW, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, jumpIn, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/'] = args.filter((arg) => !arg.startsWith('--'));
const rounds = Number(option('rounds') ?? 10);
// `fight` (a wild fight run from, the default) or `raid` (the raid ended out of
// its first exit, the result read, home to the hall, and the next jump).
const cycle = option('cycle') ?? 'fight';
const [width, height] = option('window')?.split('x').map(Number) ?? [PIXEL_WINDOW.width, PIXEL_WINDOW.height];

const browser = await launchBrowser({ window: { width, height } });
const page = await browser.openPage('about:blank');
await page.send('Page.bringToFront');
await page.send('Performance.enable');

const until = async (expression, label = expression) => {
  for (let i = 0; i < 1200; i += 1) {
    if (await page.evaluate(expression)) return;
    await sleep(100);
  }
  const shot = `${process.env.TMPDIR ?? '/tmp'}/heapCycles-stuck.png`;
  writeScreenshot(shot, (await page.send('Page.captureScreenshot', { format: 'png' })).data);
  const battle = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); return JSON.stringify({ outcome: b?.state?.outcome, presenting: b?.isPresentingCombatEvents, dialog: b?.dialog?.visible, scenes: ${GAME}.scene.getScenes(true).map((s) => s.scene.key) }); })()`);
  throw new Error(`never saw ${label} (${battle}; the screen is ${shot})`);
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

const settled = async () => {
  await page.send('HeapProfiler.collectGarbage');
  await sleep(300);
  await page.send('HeapProfiler.collectGarbage');
  const { metrics } = await page.send('Performance.getMetrics');
  const metric = (name) => metrics.find((m) => m.name === name)?.value ?? 0;
  return { heapMb: metric('JSHeapUsedSize') / 1048576, nodes: metric('Nodes'), listeners: metric('JSEventListeners') };
};

const fight = async () => {
  await page.evaluate(`${GAME}.scene.getScene('world').transitionToBattle({ wild: { speciesId: 'caterpie', level: 6, shiny: false }, teachingBattle: false })`);
  await until(sceneIs('battle'), 'the battle');
  for (let k = 0; k < 300 && (await page.evaluate(sceneIs('battle'))); k += 1) {
    // RUN only once the command panel is up and waiting; Space only to page
    // through a line, or it would choose FIGHT under the panel.
    const step = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); if (b.dialog?.visible) return 'line'; if (b.mode === 'main' && b.commandContainer?.visible && !b.isPresentingCombatEvents) { b.flee(); return 'ran'; } return 'wait'; })()`);
    if (step === 'line') await press('Space');
    await sleep(250);
  }
  await until(sceneIs('world'), 'the world again');
  await sleep(1500);
};

const raid = async () => {
  await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); w.extractThrough(w.extractionPointsForCurrentMap()[0]); })()`);
  for (let k = 0; k < 300 && !(await page.evaluate(`!${sceneIs('world')} && ${sceneIs('base')}`)); k += 1) {
    await page.evaluate(`(() => { const b = document.querySelector('[data-continue]'); if (b) b.click(); })()`);
    await press('Space');
    await sleep(300);
  }
  await until(sceneIs('base'), 'the hall again');
  await sleep(1500);
  await jumpIn(page, { press, until, wait: sleep });
  await sleep(3000);
};

try {
  await page.send('Page.navigate', { url });
  await page.waitFor(`document.readyState === 'complete'`, { timeoutMs: 60_000 });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  // A partner too quick for a Caterpie, so every RUN gets away (FireRed's rule).
  await deploy(page, url, { press, click, until, wait: sleep, level: 50 });
  await until(sceneIs('world'), 'the world');
  await sleep(3000);
  const seen = [];
  const report = (label, at) => {
    seen.push(at);
    console.log(`${label.padEnd(10)} heap ${at.heapMb.toFixed(1).padStart(6)} MB  nodes ${String(at.nodes).padStart(6)}  listeners ${String(at.listeners).padStart(5)}`);
  };
  report('start', await settled());
  for (let round = 1; round <= rounds; round += 1) {
    await (cycle === 'raid' ? raid() : fight());
    report(`round ${round}`, await settled());
    if (process.env.HEAP_SCENE_EVENTS) {
      console.log(await page.evaluate(`JSON.stringify(Object.fromEntries(${GAME}.scene.scenes.map((s) => [s.scene.key, Object.fromEntries(s.sys.events.eventNames().map((n) => [n, s.sys.events.listenerCount(n)]).filter(([, c]) => c > 2))]).filter(([, e]) => Object.keys(e).length)))`));
    }
    if (process.env.HEAP_LISTENERS) {
      const { result } = await page.send('Runtime.evaluate', {
        includeCommandLineAPI: true,
        returnByValue: true,
        expression: `(() => { const out = {}; const count = (name, target) => { for (const [type, list] of Object.entries(getEventListeners(target))) out[name + ' ' + type] = list.length; }; count('window', window); count('document', document); count('body', document.body); for (const el of document.querySelectorAll('*')) { const l = getEventListeners(el); const n = Object.values(l).reduce((a, b) => a + b.length, 0); if (n) { const key = 'el ' + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '.' + String(el.className).split(' ')[0]; out[key] = (out[key] ?? 0) + n; } } return out; })()`,
      });
      console.log(JSON.stringify(result.value));
    }
    if (process.env.HEAP_DOM) {
      const { result: proto } = await page.send('Runtime.evaluate', { expression: 'HTMLElement.prototype' });
      const { objects } = await page.send('Runtime.queryObjects', { prototypeObjectId: proto.objectId });
      const { result } = await page.send('Runtime.callFunctionOn', {
        objectId: objects.objectId,
        returnByValue: true,
        functionDeclaration: `function () { const roots = {}; for (const el of this) { try { if (el.isConnected) continue; } catch { continue; } let r = el; while (r.parentElement) r = r.parentElement; const key = r.tagName.toLowerCase() + '.' + String(r.className).split(' ').join('.') + ' ' + (r.innerText || r.textContent || '').replace(/\\s+/g, ' ').slice(0, 20); roots[key] = (roots[key] ?? 0) + 1; } return Object.entries(roots).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, n]) => n + ' ' + k).join('\\n'); }`,
      });
      console.log(result.value ?? JSON.stringify(result).slice(0, 400));
    }
  }
  const half = seen.slice(Math.floor(seen.length / 2));
  const perRound = (half.at(-1).heapMb - half[0].heapMb) / Math.max(1, half.length - 1);
  console.log(`growth over the last ${half.length - 1} rounds: ${perRound.toFixed(2)} MB a round`);
} finally {
  await browser.close();
}
