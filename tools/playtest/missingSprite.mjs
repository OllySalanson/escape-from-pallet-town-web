// A fight whose foe's picture never downloaded: the captain's LORELEI fight
// (1 Dec 2026), where SHELLDER's front picture was Phaser's black square with
// a green line across it, because one of the 302 battle pictures the game
// fetches as it boots had failed, and nothing ever asked for it again.
//
//   node tools/playtest/missingSprite.mjs <test-mode build dir> <out dir> [--drop=front/90] [--before]
//
// Serves the build under its Pages path with the named picture refused
// (`--drop`, as many as wanted, comma-separated; a 503 every time it is asked
// for until the fight has been on screen for two and a half seconds, then
// served, so the fight's own first ask fails too), deploys a new save with a
// WARTORTLE at level 17, has LORELEI's hunter catch it, and photographs the
// fight's opening as `fight.png`. Then it asks the battle what each Pokémon on
// the field is drawn from, and fails if any is Phaser's missing-texture square
// or a blank once the picture could be fetched - unless `--before` is given,
// which reports what a build without the fix does instead.
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [dist, out] = args.filter((arg) => !arg.startsWith('--'));
if (!dist || !out) throw new Error('usage: missingSprite.mjs <test-mode build dir> <out dir> [--drop=front/90] [--before]');
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const dropped = (option('drop') ?? 'front/90').split(',').map((each) => `assets/pokemon/${each}.png`);
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

const BASE = '/escape-from-pallet-town-web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
/** The line is down for the dropped pictures until the fight is on screen, then back. */
let lineDown = true;
const refused = [];
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const relative = normalize(path.slice(BASE.length) || 'index.html');
  if (lineDown && dropped.includes(relative)) {
    refused.push(relative);
    response.writeHead(503).end();
    return;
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

const BATTLE = `${GAME}.scene.getScene('battle')`;
/** What each Pokémon on the field is drawn from, and whether that texture is a real one. */
const DRAWN = `(() => {
  const b = ${BATTLE};
  return [...b.sprites].map(([slot, sprite]) => ({
    slot,
    pokemon: b.displayed.get(slot)?.base.name,
    texture: sprite.texture.key,
    visible: sprite.visible,
  }));
})()`;

const window = { width: 1280, height: 800 };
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
  await deploy(page, url, { press, click, until, wait: sleep, starter: 'Squirtle', team: ['wartortle:17'], lead: 'Wartortle' });
  await until(sceneIs('world'), 'the world');
  // LORELEI's hunter, stood beside the player, catches them: the fight the
  // captain was in, SHELLDER against the WARTORTLE.
  await page.evaluate(`(() => {
    const w = ${GAME}.scene.getScene('world');
    const party = w.party.pokemon;
    const at = party.findIndex((p) => p.base.name === 'WARTORTLE');
    if (at > 0) party.unshift(...party.splice(at, 1));
    const pack = w.hunterPackHere();
    const hunter = pack.hunters[0];
    const t = w.currentTile;
    const beside = [[0,-1],[1,0],[-1,0],[0,1]].find(([dx, dy]) => w.collisionData[t.y + dy]?.[t.x + dx] === false);
    hunter.rivalId = 'lorelei';
    hunter.position = { x: t.x + beside[0], y: t.y + beside[1] };
    w.catchByPack(pack, hunter);
  })()`);
  for (let k = 0; k < 40 && !(await page.evaluate(sceneIs('battle'))); k += 1) {
    await press('Space');
    await sleep(400);
  }
  await until(sceneIs('battle'), 'the battle');
  // The entrance slides in, and the line comes back for the fight to ask again.
  await sleep(2500);
  lineDown = false;
  await sleep(4500);
  writeFileSync(`${out}/fight.png`, Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  const drawn = await page.evaluate(DRAWN);
  console.log(JSON.stringify({ refused, drawn }));
  for (const each of drawn) {
    if (each.texture === '__MISSING' || each.texture === '__DEFAULT') {
      faults.push(`${each.slot}: ${each.pokemon} is drawn from ${each.texture}, its picture never fetched again`);
    }
  }
  if (refused.length === 0) faults.push(`the server was never asked for ${dropped.join(', ')}`);
} finally {
  await browser.close();
  server.close();
}
if (faults.length > 0) {
  console.log(faults.join('\n'));
  if (!before) process.exitCode = 1;
} else {
  console.log('every Pokémon on the field is drawn from its own picture');
}
