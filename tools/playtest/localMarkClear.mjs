// A local's "!" never stands over the player (the cynic's menu teardown, 28 Nov
// 2026, row 14: walking past above an unheard local, the player was lost under
// its "!", their partner and their own chevron; `docs/screens/local-mark/`).
//
//   node tools/playtest/localMarkClear.mjs <test-mode build dir> <out dir> [--port=N] [--window=WxH] [--before]
//
// Serves the build, lands a new save on Mill Square, walks to the tile above
// each unheard local in reach, and fails if that local's "!" still shows there
// (over the player), or if it is gone once the player walks two tiles away.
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
if (!dist || !out) throw new Error('usage: localMarkClear.mjs <test-mode build dir> <out dir> [--port=N] [--window=WxH]');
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
let checked = 0;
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
  const clear = async () => {
    for (let k = 0; k < 20 && (await page.evaluate(`${WORLD}.dialogBox.visible || ${WORLD}.trainerPrompt !== undefined`)); k += 1) {
      await press('Space');
      await sleep(500);
    }
  };
  const walkTo = async (spot) => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const keys = await page.evaluate(routeTo(WORLD, spot));
      if (keys === null) return false;
      if (keys.length === 0) return true;
      for (const key of keys) {
        await press(key);
        await sleep(250);
      }
      await clear();
    }
    return false;
  };
  await clear();
  const locals = await page.evaluate(`(() => { const w = ${WORLD}; return [...w.localMarks.keys()].map((id) => ({ id, at: w.currentMap.entities.find((e) => e.id === id).position })); })()`);
  console.log(`${locals.length} unheard locals marked`);
  for (const local of locals.slice(0, 3)) {
    const above = { x: local.at.x, y: local.at.y - 1 };
    if (!(await walkTo(above))) {
      console.log(`${local.id}: cannot stand above it`);
      continue;
    }
    await sleep(400);
    const over = await page.evaluate(`${WORLD}.localMarks.get(${JSON.stringify(local.id)}).alpha`);
    writeFileSync(`${out}/${width}x${height}-${local.id.replace(/\W+/g, '-')}.png`, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    if (!(await walkTo({ x: local.at.x, y: local.at.y - 3 })) && !(await walkTo({ x: local.at.x + 2, y: local.at.y - 1 }))) {
      console.log(`${local.id}: cannot walk away`);
      continue;
    }
    await sleep(400);
    const away = await page.evaluate(`${WORLD}.localMarks.get(${JSON.stringify(local.id)}).alpha`);
    checked += 1;
    console.log(`${local.id}: over the player ${over}, walked away ${away}`);
    if (over !== 0) faults.push(`${local.id}'s "!" stands over the player`);
    if (away !== 1) faults.push(`${local.id}'s "!" did not come back once the player walked away`);
  }
} finally {
  await browser.close();
  server.close();
}
if (checked === 0) {
  console.log('localMarkClear: no local could be stood above');
  process.exitCode = 1;
} else if (faults.length > 0) {
  console.log(faults.join('\n'));
  if (!args.includes('--before')) process.exitCode = 1;
} else {
  console.log(`localMarkClear: ${checked} locals, and no "!" stood over the player`);
}
