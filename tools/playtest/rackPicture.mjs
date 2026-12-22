// A Poke Ball packed at the rack whose picture failed to download: the
// captain's own (25 Nov 2026) - home from a raid, the rack said one Poke Ball
// was in the pack and the pack's squares showed nothing, until he took the
// ball out and put it back.
//
//   node tools/playtest/rackPicture.mjs <test-mode build dir> <out dir> [--drop=poke-ball] [--before]
//
// Serves the build under its Pages path with the named icons refused (a 503
// every time they are asked for, the boot's own fetches included, until the
// rack is open; then served again), plays a save whose last raid's pack held
// one Poke Ball into THE RAID ARENA and opens the rack (YOUR THINGS). The line
// comes back, and with nothing pressed the ball's square must be drawn within a
// few seconds (`retry.png`). Then it takes the ball out and puts it back, the
// captain's own way out (`out-and-back.png`). `--before` reports what a build
// without the fix does rather than failing on it.
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { SAVE_KEY, openHallPanel, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const [dist, out] = args.filter((arg) => !arg.startsWith('--'));
if (!dist || !out) throw new Error('usage: rackPicture.mjs <test-mode build dir> <out dir> [--drop=poke-ball] [--before]');
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const dropped = (option('drop') ?? 'poke-ball').split(',').map((each) => `assets/icons/${each}.png`);
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

const BASE = '/escape-from-pallet-town-web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
/** The line is down for the dropped pictures until the rack is open, then back. */
let lineDown = true;
const refused = [];
const served = [];
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const relative = normalize(path.slice(BASE.length) || 'index.html');
  if (dropped.includes(relative)) {
    (lineDown ? refused : served).push(relative);
    if (lineDown) {
      response.writeHead(503).end();
      return;
    }
  }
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

/** The ball's square in the pack, and whether its picture is drawn. */
const BALL = `(() => {
  const block = document.querySelector('[data-grid="pack"] [data-grid-piece$=":poke-ball"]');
  if (!block) return { inPack: false };
  const image = block.querySelector('img');
  return { inPack: true, drawn: Boolean(image && image.complete && image.naturalWidth > 0), count: document.querySelectorAll('[data-grid="pack"] [data-grid-piece]').length };
})()`;

const window = { width: 1200, height: 768 };
const browser = await launchBrowser({ window });
const faults = [];
try {
  const page = await browser.openPage('about:blank');
  await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 600; i += 1) {
      if (await page.evaluate(expression)) return;
      await sleep(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await sleep(50);
    await page.keyUp(code);
    await sleep(140);
  };
  const shot = async (name) => page.screenshot(`${out}/${name}.png`);

  // A new game with a partner, then the save of a player home from a raid
  // whose pack held one Poke Ball: the rack packs it again (`packLastPack`).
  await page.send('Page.navigate', { url });
  await until(sceneIs('title'), 'the title screen');
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url });
  await until(sceneIs('title'), 'the title screen');
  await press('Space');
  await until(sceneIs('base'), 'the starter picker');
  await until(`window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`, 'the picker to offer Bulbasaur');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the game to write its save');
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.stash.items = { ...save.stash.items, 'poke-ball': 1 };
    for (const id of Object.keys(save.stash.items)) if (/potion/.test(id)) delete save.stash.items[id];
    save.raidProgress.lastPackChosen = { 'poke-ball': 1 };
    save.raidProgress.firstWordsHeard = ['lab', 'loadout', 'check', 'center'];
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await page.send('Page.navigate', { url });
  await until(sceneIs('title'), 'the title screen again');
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await walkIntoBase(page, 'raid-arena', { press, until });
  await openHallPanel(page, 'rack', { press, until });
  await sleep(600);
  const opened = await page.evaluate(BALL);
  await shot('opened');
  console.log(`opened with the line down: ${JSON.stringify(opened)}`);
  if (!opened.inPack) faults.push('the rack did not pack the Poke Ball the last raid carried');

  // The line comes back. Nothing is pressed.
  lineDown = false;
  let drawnAfter = null;
  for (let waited = 0; waited <= 8000; waited += 250) {
    if ((await page.evaluate(BALL)).drawn) {
      drawnAfter = waited;
      break;
    }
    await sleep(250);
  }
  await shot('retry');
  console.log(drawnAfter === null ? 'with the line back, the ball was still not drawn 8s later' : `with the line back, the ball was drawn within ${drawnAfter}ms, nothing pressed`);
  if (drawnAfter === null) faults.push("the Poke Ball's square stayed empty after its picture could be fetched");

  // The captain's way out: the ball out of the pack and back in.
  await page.evaluate(`document.querySelector('[data-grid="pack"] [data-grid-piece$=":poke-ball"]')?.focus()`);
  await press('Backspace');
  await until(`Boolean(document.querySelector('[data-grid="stash"] [data-grid-piece="cargo:poke-ball"]'))`, 'the ball at home');
  await page.evaluate(`document.querySelector('[data-grid="stash"] [data-grid-piece="cargo:poke-ball"]').focus()`);
  await press('Enter');
  await sleep(400);
  const outAndBack = await page.evaluate(BALL);
  await shot('out-and-back');
  console.log(`out and back in: ${JSON.stringify(outAndBack)}`);
  console.log(JSON.stringify({ refused: refused.length, servedAfter: served.length }));
  if (refused.length === 0) faults.push(`the server was never asked for ${dropped.join(', ')}`);
} finally {
  await browser.close();
  server.close();
}
if (faults.length > 0) {
  console.log(faults.join('\n'));
  if (!before) process.exitCode = 1;
} else {
  console.log("the Poke Ball's square is drawn as soon as its picture can be fetched");
}
