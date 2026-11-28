// How long a Pokemon just caught takes to appear in the raid's PACK.
//
// The captain, 28 Nov 2026: he caught a Doduo, pressed B, and its squares in
// the PACK stood empty for three or four seconds before the Doduo came in
// beside the Antidote and the Radio valve - "whenever he first gets something".
// So this serves a build as Pages does, deploys into the vale, starts a wild
// fight the way the grass does (`WorldScene.transitionToBattle`), throws balls
// until the catch lands, reads the fight away and taps B at once. From the tap
// it reads, for every picture the pack puts on screen, when it was put there
// and when it was drawn, photographs the pack at the tap and after, and fails
// if the catch's squares were empty as it opened, or (on a normal connection)
// if any picture took longer than `--budget` ms.
//
//   node tools/playtest/caughtPicture.mjs <test-mode build dir> [--species=doduo] [--shiny] [--latency=80] [--slow=ms] [--stale] [--pressure] [--plain] [--cpu=1] [--budget=100] [--shot=dir]
//
// `--shiny --slow=6000` is a picture the page does not hold on a connection
// that takes six seconds: the case where only the stand-in keeps the squares
// from being empty.
//
// The build is a test-mode build under the Pages base:
//   VITE_EPTW_TEST_MODE=1 npx vite build --outDir <build dir>
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [dist] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
let latency = Number(option('latency') ?? 80);
// `--slow=ms` is the round trip from the moment the catch is made: a slow
// connection, or one busy with something else, without making boot take minutes.
const slow = option('slow');
const cpu = Number(option('cpu') ?? 1);
const budget = Number(option('budget') ?? 100);
const species = option('species') ?? 'doduo';
const shiny = args.includes('--shiny');
// Past Pages' ten minutes every file has to be asked about again.
const stale = args.includes('--stale');
// What a long session does to a page: the browser, short of memory or with the
// tab in the background, purges what it was holding. `--pressure` asks for that
// purge just before the pack opens.
const pressure = args.includes('--pressure');
// `--cold` is a browser that no longer holds the catch's picture, which this
// Chromium never lets go of on its own (every other flag here was tried and it
// still drew at once): the pack is handed the sprite under a URL the page has
// never loaded, so it has to come over the connection (`--slow`).
const cold = args.includes('--cold');
const shots = option('shot');
if (!dist) throw new Error('caughtPicture: name a test-mode build directory');
if (shots) mkdirSync(shots, { recursive: true });

const BASE = '/escape-from-pallet-town-web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };
const pictures = [];
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  await sleep(latency);
  if (!path.startsWith(BASE)) {
    response.writeHead(404).end();
    return;
  }
  const relative = normalize(path.slice(BASE.length) || 'index.html');
  if (extname(relative) === '.png') pictures.push({ file: relative, at: Date.now() });
  try {
    const body = await readFile(join(dist, relative));
    response.writeHead(200, { 'content-type': TYPES[extname(relative)] ?? 'application/octet-stream', 'cache-control': stale ? 'no-cache' : 'max-age=600' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
// `--plain` is the real-speed pass: no test mode, the game's own frame rate.
const url = `http://127.0.0.1:${server.address().port}${BASE}${args.includes('--plain') ? '' : '?testmode=pixels'}`;

/** Every picture put in the menu layer from now on: when it was put there and when it was drawn. */
const WATCH = `(() => {
  const seen = [];
  const since = performance.now();
  performance.setResourceTimingBufferSize(100000);
  const note = (img) => {
    if (seen.some((each) => each.img === img)) return;
    const entry = { img, src: img.getAttribute('src'), cargo: Boolean(img.closest('.is-cargo')), at: performance.now(), drawn: img.complete && img.naturalWidth > 0 ? performance.now() : null };
    seen.push(entry);
    if (entry.drawn === null) img.addEventListener('load', () => { entry.drawn = performance.now(); }, { once: true });
  };
  const scan = (node) => {
    if (node.nodeType !== 1) return;
    if (node.tagName === 'IMG') note(node);
    node.querySelectorAll?.('img').forEach(note);
  };
  new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach(scan)))
    .observe(document.querySelector('#screens'), { childList: true, subtree: true });
  window.__caughtPicture = {
    done: () => JSON.stringify({
      seen: seen.map((each) => ({ src: each.src, cargo: each.cargo, lateMs: each.drawn === null ? null : Math.round(each.drawn - each.at) })),
      requested: performance.getEntriesByType('resource').filter((entry) => entry.startTime >= since && entry.name.endsWith('.png')).map((entry) => entry.name.split('assets/').pop() + ' +' + Math.round(entry.startTime - since) + 'ms took ' + Math.round(entry.duration) + 'ms ' + entry.transferSize + 'B'),
    }),
  };
})()`;

const browser = await launchBrowser({ window: { width: 1280, height: 800 } });
let failed = false;
try {
  const page = await browser.openPage(url);
  const until = async (expression, what = expression, tries = 600) => {
    for (let i = 0; i < tries; i += 1) {
      if (await page.evaluate(expression).catch(() => false)) return;
      await sleep(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    await sleep(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await sleep(350);
  };
  await deploy(page, url, { press, click, until, wait: sleep, stash: ['poke-ball:20', 'antidote:1'], pack: ['poke-ball:5', 'antidote:1'] });
  await until(sceneIs('world'), 'the world');
  for (let guard = 0; guard < 10 && (await page.evaluate(`${GAME}.scene.getScene('world').dialogBox.visible`)); guard += 1) {
    await press('Space');
    await sleep(300);
  }
  if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });

  const BATTLE = `${GAME}.scene.getScene('battle')`;
  await page.evaluate(`${GAME}.scene.getScene('world').transitionToBattle({ wild: { speciesId: ${JSON.stringify(species)}, level: 2, shiny: ${shiny} }, teachingBattle: false })`);
  await until(sceneIs('battle'), 'the battle');
  // Worn down to its last point first, as a player does before throwing, so
  // the first ball almost always holds.
  await until(`${BATTLE}?.state?.enemy !== undefined`, 'the wild one');
  await page.evaluate(`(() => { const b = ${BATTLE}; b.state = { ...b.state, enemy: { ...b.state.enemy, currentHp: 1 } }; })()`);
  // Throws until the ball holds, reading every line the way a player does.
  for (let guard = 0; guard < 200; guard += 1) {
    if (await page.evaluate(sceneIs('world'))) break;
    const mode = await page.evaluate(`${BATTLE}?.mode`).catch(() => null);
    if (process.env.CAUGHT_DEBUG) console.log(guard, mode, await page.evaluate(`JSON.stringify([${BATTLE}?.state?.outcome, ${BATTLE}?.dialog?.textObject?.text, (${BATTLE}?.commandTexts ?? []).map((t) => t.text)])`).catch(() => ''));
    if (mode === 'main' && (await page.evaluate(`${BATTLE}.state.outcome`)) === 'active') {
      await page.evaluate(`(() => { const b = ${BATTLE}; const t = b.commandTexts.find((t) => t.text.includes('BALL')); t.emit('pointerdown'); })()`);
      await sleep(400);
      if ((await page.evaluate(`${BATTLE}.mode`)) === 'balls') await press('Enter');
    } else {
      await press('Space');
    }
    await sleep(350);
  }
  await until(sceneIs('world'), 'the world after the catch');
  const caught = await page.evaluate(`JSON.stringify((${GAME}.scene.getScene('world').runSession?.manager.snapshot().caughtPokemon ?? []).map((p) => p.base.name))`);
  console.log('carried home:', caught);
  for (let guard = 0; guard < 10 && (await page.evaluate(`${GAME}.scene.getScene('world').dialogBox.visible`)); guard += 1) {
    await press('Space');
    await sleep(300);
  }

  if (cold) {
    await page.evaluate(`(() => { const bag = ${GAME}.scene.getScene('world').bag; const layout = bag.layout.bind(bag);
      bag.layout = () => { const packed = layout(); return { ...packed, cargo: packed.cargo.map((piece) => ({ ...piece, art: piece.art + '?cold' })) }; }; })()`);
  }
  if (slow !== undefined) latency = Number(slow);
  if (pressure) {
    await page.send('Memory.simulatePressureNotification', { level: 'critical' });
    await sleep(500);
  }
  // The pack, opened straight away.
  await page.evaluate(WATCH);
  const asked = pictures.length;
  const tappedAt = Date.now();
  await press('KeyB');
  await until(`Boolean(document.querySelector('#screens .px-grid'))`, 'the pack');
  const packAt = Date.now();
  // What the catch's squares show as the pack opens: its sprite, its stand-in, or nothing.
  const squares = JSON.parse(await page.evaluate(`JSON.stringify([...document.querySelectorAll('#screens .px-grid-block.is-cargo')].map((block) => { const img = block.querySelector('img'); return { sprite: Boolean(img && img.complete && img.naturalWidth > 0), standIn: block.classList.contains('is-drawing') }; }))`));
  if (shots) await page.screenshot(`${shots}/pack-first-frame.png`);
  await until(`Boolean(document.querySelector('#screens .px-grid-block.is-cargo'))`, 'the pack with the catch in it');
  const cargoAt = Date.now();
  console.log(`pack drawn ${packAt - tappedAt}ms after B, the catch in it ${cargoAt - tappedAt}ms after B`);
  if (shots) await page.screenshot(`${shots}/pack-at-open.png`);
  await sleep(4000);
  if (shots) await page.screenshot(`${shots}/pack-settled.png`);
  const { seen, requested } = JSON.parse(await page.evaluate('window.__caughtPicture.done()'));
  const fetched = pictures.slice(asked).map((each) => `${each.file} +${each.at - tappedAt}ms`);
  const late = seen.filter((each) => each.lateMs === null || each.lateMs > budget);
  console.log(JSON.stringify({ pictures: seen.length, cargo: seen.filter((each) => each.cargo), late, fetchedAfterTap: fetched, requested }, null, 1));
  const empty = squares.filter((square) => !square.sprite && !square.standIn);
  console.log('the catch as the pack opened:', JSON.stringify(squares));
  // An empty square is the failure; a stand-in while a slow sprite comes is not.
  failed = empty.length > 0 || seen.filter((each) => each.cargo).length === 0 || (slow === undefined && late.length > 0);
} finally {
  await browser.close();
  server.close();
}
if (failed) {
  console.error('caughtPicture: the catch stood in empty squares, a picture was late, or the catch was not in the pack');
  process.exit(1);
}
