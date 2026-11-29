// A townsperson's bubble never covers a name LOOK shows (the cynic's menu
// teardown, 28 Nov 2026, row 6: "Daylight robbery." over the M of MILLBROOK
// CENTER; `docs/screens/cut-words/`).
//
//   node tools/playtest/lookBubble.mjs <test-mode build dir> <out dir> [--port=N] [--window=WxH] [--before] [--shots]
//
// Serves the build and lands a new save on Mill Square. From the landing and
// eight tiles about it, it holds L so every caption in view is seated, and has
// every townsperson in reach say every one of their lines in turn. For each
// line it reads where the bubble was seated (`SpeechBubble.box`) and every
// caption drawn on the screen (each `WorldLabel`'s window). It fails, with a
// picture, on a bubble over a caption; `--shots` photographs every line, and
// `--before` reports instead of failing.
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { routeTo } from './route.mjs';

const args = process.argv.slice(2);
const [dist, out] = args.filter((arg) => !arg.startsWith('--'));
if (!dist || !out) throw new Error('usage: lookBubble.mjs <test-mode build dir> <out dir> [--port=N] [--window=WxH]');
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [width, height] = (option('window') ?? '1213x869').split('x').map(Number);
mkdirSync(out, { recursive: true });

const BASE = '/escape-from-pallet-town-web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const relative = normalize(path.slice(BASE.length) || 'index.html');
  try {
    const body = await readFile(join(dist, relative));
    response.writeHead(200, { 'content-type': TYPES[extname(relative)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}${BASE}?testmode=pixels`;

const port = option('port');
const window = { width, height };
const browser = port ? attachBrowser(Number(port), { window }) : await launchBrowser({ window });
const faults = [];
let heard = 0;
try {
  const page = await browser.openPage('about:blank');
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 600; i += 1) {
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
  await page.send('Page.navigate', { url });
  await page.waitFor(`document.readyState === 'complete'`);
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url });
  await page.waitFor(`document.readyState === 'complete'`);
  await deploy(page, url, { press, click, until, wait: sleep, starter: 'Bulbasaur', level: 5 });
  await until(sceneIs('world'), 'the world');
  await sleep(1500);
  const WORLD = `${GAME}.scene.getScene('world')`;
  // Whatever the landing says is read first: a bubble is never put up under a dialogue box.
  const clear = async () => {
    for (let k = 0; k < 20 && (await page.evaluate(`${WORLD}.dialogBox.visible || ${WORLD}.trainerPrompt !== undefined`)); k += 1) {
      await press('Space');
      await sleep(500);
    }
  };
  await clear();
  const landing = await page.evaluate(`({ ...${WORLD}.currentTile })`);
  // Around the square: the landing and eight tiles about it, walked to.
  const spots = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [4, 2], [-4, 2], [4, -2], [-4, -2]].map(([dx, dy]) => ({ x: landing.x + dx, y: landing.y + dy }));
  let shot = 0;
  for (const spot of spots) {
    await page.keyUp('KeyL');
    let reached = false;
    for (let attempt = 0; attempt < 6 && !reached; attempt += 1) {
      const keys = await page.evaluate(routeTo(WORLD, spot));
      if (keys === null) break;
      if (keys.length === 0) reached = true;
      for (const key of keys ?? []) {
        await press(key);
        await sleep(250);
      }
      await clear();
    }
    if (!reached) continue;
    const callers = await page.evaluate(`(() => {
      const w = ${WORLD};
      const { x, y } = w.currentTile;
      return w.currentMap.entities
        .filter((e) => e.calls?.length && w.npcSprites.has(e.id))
        .filter((e) => Math.hypot(w.npcSprites.get(e.id).x / 16 - x, w.npcSprites.get(e.id).y / 16 - y) < 9)
        .flatMap((e) => e.calls.map((words) => ({ id: e.id, words })));
    })()`);
    await page.keyDown('KeyL');
    await sleep(600);
    for (const caller of callers) {
      await page.evaluate(`(() => { const w = ${WORLD}; w.villageCall = { saying: { id: ${JSON.stringify(caller.id)}, words: ${JSON.stringify(caller.words)}, leftMs: 2600 }, untilNextMs: 2800, lastId: null }; })()`);
      await sleep(400);
      // Every caption on the screen, read off the labels themselves - where each
      // window was drawn and how big - so a build from before the fix is asked
      // the same question.
      const seen = await page.evaluate(`(() => {
        const w = ${WORLD};
        const captions = w.worldLabels.filter((label) => label.frame.visible).map((label) => {
          const { width, height } = label.request();
          return { x: label.windowX, y: label.windowY, width, height, words: label.caption };
        });
        return { bubble: w.villageBubble?.box ?? null, captions };
      })()`);
      if (!seen.bubble) continue;
      heard += 1;
      const b = seen.bubble;
      const over = seen.captions.filter((c) => b.x < c.x + c.width && c.x < b.x + b.width && b.y < c.y + c.height && c.y < b.y + b.height);
      if (!over.length && args.includes('--shots')) {
        shot += 1;
        writeFileSync(`${out}/${width}x${height}-${spot.x}-${spot.y}-${shot}.png`, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
      }
      if (over.length) {
        console.log(`from ${spot.x},${spot.y}: ${caller.id} "${caller.words}" covers ${over.map((c) => c.words.replace(/\s+/g, ' ')).join(', ')}`);
        faults.push(`${caller.id}'s "${caller.words}" from ${spot.x},${spot.y} covers ${over.map((c) => c.words.replace(/\s+/g, ' ')).join(', ')}`);
        shot += 1;
        writeFileSync(`${out}/${width}x${height}-over-${shot}.png`, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
      }
    }
    console.log(`from ${spot.x},${spot.y}: ${callers.length} lines said`);
  }
  await page.keyUp('KeyL');
} finally {
  await browser.close();
  server.close();
}
if (heard === 0) {
  console.log('lookBubble: nobody in reach said anything');
  process.exitCode = 1;
} else if (faults.length > 0) {
  console.log(faults.join('\n'));
  if (!args.includes('--before')) process.exitCode = 1;
} else {
  console.log(`lookBubble: ${heard} lines said and no bubble covered a name`);
}
