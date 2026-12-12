// A pack the default packed lean stays lean: the bug hunt of 12 Dec 2026, F1.
// A newcomer came home with one Poke Ball and one Potion, Oak handed over five
// Poke Balls, and the next raid still went down with one of each, because the
// rack had saved the default's capped counts as if the player had chosen them.
//
//   node tools/playtest/leanPack.mjs <test-mode build dir> <out dir> [--before]
//
// Serves the build under its Pages path, starts a new game, empties the chest
// down to one Poke Ball and one Potion, opens THE RAID ARENA's rack (YOUR
// THINGS) and jumps in with it untouched, which writes the pack to the save. Then
// the chest is given six of each, as Oak's parcel does, and the rack is opened
// again (`refilled.png`): it must pack the default again - three Poke Balls
// and the medicine share - not one and one. `--before` reports what a build
// without the fix does rather than failing on it.
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { SAVE_KEY, jumpIn, openHallPanel, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const [dist, out] = args.filter((arg) => !arg.startsWith('--'));
if (!dist || !out) throw new Error('usage: leanPack.mjs <test-mode build dir> <out dir> [--before]');
const before = args.includes('--before');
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

/** What the rack packed, by kind, read off the flow it is showing. */
const PACKED = `(() => window.__escapeFromPalletTownGame__.scene.getScene('things').flow?.packedContents ?? null)()`;
const LAST_PACK = `JSON.stringify(JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.lastPack ?? null)`;

const window = { width: 1280, height: 720 };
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
  const intoTheRack = async () => {
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title screen');
    await press('Space');
    await until(sceneIs('base'), 'the harbour');
    await walkIntoBase(page, 'raid-arena', { press, until });
    await openHallPanel(page, 'rack', { press, until });
    await sleep(600);
  };
  const editSave = (body) =>
    page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); ${body}; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);

  // A new game with a partner, its chest down to one Poke Ball and one Potion.
  await page.send('Page.navigate', { url });
  await until(sceneIs('title'), 'the title screen');
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url });
  await until(sceneIs('title'), 'the title screen');
  await press('Space');
  await until(sceneIs('base'), 'the starter picker');
  await until(`window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`, 'the picker to offer Charmander');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the game to write its save');
  await editSave(`for (const id of Object.keys(save.stash.items)) if (/potion|ball/.test(id)) delete save.stash.items[id];
    save.stash.items['poke-ball'] = 1; save.stash.items.potion = 1;
    delete save.raidProgress.lastPack; delete save.raidProgress.packLeftOut;
    save.raidProgress.firstWordsHeard = ['lab', 'loadout', 'check', 'center']`);

  // The lean raid: the rack untouched, and over the rim, which is where the
  // pack is written as the player left it (`HubScene`'s deploy).
  await intoTheRack();
  const lean = await page.evaluate(PACKED);
  await page.screenshot(`${out}/lean.png`);
  await jumpIn(page, { press, until });
  const saved = await page.evaluate(LAST_PACK);
  console.log(`lean chest packed ${JSON.stringify(lean)}; the save keeps ${saved}`);

  // Home, and Oak's parcel: six of each in the chest now. The raid is simply
  // forgotten rather than played - only the save's pack is in question.
  await page.send('Page.navigate', { url: 'about:blank' });
  await page.send('Page.navigate', { url });
  await until(sceneIs('title'), 'the title screen');
  await page.evaluate(`(() => { for (const key of Object.keys(localStorage)) if (key !== '${SAVE_KEY}') localStorage.removeItem(key); })()`);
  await editSave(`delete save.raidInFlight; delete save.raidProgress.raidInFlight; save.stash.items['poke-ball'] = 6; save.stash.items.potion = 6`);
  await intoTheRack();
  const refilled = await page.evaluate(PACKED);
  await page.screenshot(`${out}/refilled.png`);
  console.log(`six-and-six chest packed ${JSON.stringify(refilled)}`);
  if ((refilled?.['poke-ball'] ?? 0) < 3) faults.push(`the rack packed ${refilled?.['poke-ball'] ?? 0} Poke Balls with six in the chest`);
  if ((refilled?.potion ?? 0) <= 1) faults.push(`the rack packed ${refilled?.potion ?? 0} Potions with six in the chest`);
} finally {
  await browser.close();
  server.close();
}
if (faults.length > 0) {
  console.log(faults.join('\n'));
  if (!before) process.exitCode = 1;
} else {
  console.log('the default tops the pack back up once the chest has more again');
}
