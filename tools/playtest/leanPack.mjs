// A pack the default packed lean stays lean: the bug hunt of 12 Dec 2026, F1.
// A newcomer came home with one Poke Ball and one Potion, Oak handed over five
// Poke Balls, and the next raid still went down with one of each, because the
// rack had saved the default's capped counts as if the player had chosen them.
//
//   node tools/playtest/leanPack.mjs <test-mode build dir> <out dir> [--before] [--save=<file>] [--port=<CDP port>]
//
// Serves the build under its Pages path, starts a new game, empties the chest
// down to one Poke Ball and one Potion, opens THE RAID ARENA's rack (YOUR
// THINGS) and jumps in with it untouched, which writes the pack to the save. Then
// the chest is given six of each, as Oak's parcel does, and the rack is opened
// again (`refilled.png`): it must pack the default again - three Poke Balls
// and the medicine share - not one and one. `--before` reports what a build
// without the fix does rather than failing on it.
//
// `--save=<file>` plays a real save instead (a save's JSON, or a page's
// storage holding one): the old-saves bug hunt of 15 Dec 2026, F1, was a save
// written before the 12 Dec fix, whose pack was remembered whole, default and
// all, and so stayed lean for good. CONTINUE, the rack as the save opens it
// (`old-save.png`), over the rim with it untouched, and home again to the chest
// the save had (`old-save-again.png`): both racks must pack the default's
// Poke Balls. `--port` drives a browser already running (`fm-browser.sh`'s)
// rather than launching one.
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { SAVE_KEY, jumpIn, openHallPanel, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [dist, out] = args.filter((arg) => !arg.startsWith('--'));
if (!dist || !out) throw new Error('usage: leanPack.mjs <test-mode build dir> <out dir> [--before] [--save=<file>] [--port=<CDP port>]');
const before = args.includes('--before');
const savePath = option('save');
/** The real save `--save` names, as the game stores it. */
const realSave = savePath
  ? (() => {
      const stored = JSON.parse(readFileSync(savePath, 'utf8'));
      return SAVE_KEY in stored ? JSON.parse(stored[SAVE_KEY]) : stored;
    })()
  : null;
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
/** The pack the save keeps for the next loadout, under the name it is kept by now and the one a save before 12 Dec 2026 kept it by. */
const LAST_PACK = `(() => { const progress = JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress; return JSON.stringify({ lastPackChosen: progress.lastPackChosen, lastPack: progress.lastPack }); })()`;
/** What the raid out now went down with. */
const WENT_DOWN_WITH = `JSON.stringify(JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidInFlight?.items ?? null)`;

const window = { width: 1280, height: 720 };
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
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
  /** Home from the raid just jumped into: it is forgotten rather than played, as only the save's pack is in question. */
  const forgetTheRaid = async (body) => {
    await page.send('Page.navigate', { url: 'about:blank' });
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title screen');
    await page.evaluate(`(() => { for (const key of Object.keys(localStorage)) if (key !== '${SAVE_KEY}') localStorage.removeItem(key); })()`);
    await editSave(`delete save.raidInFlight; delete save.raidProgress.raidInFlight; ${body}`);
  };
  /** A fault unless the rack packed the default's Poke Balls, as many as the chest holds up to three. */
  const packedTheBalls = (packed, chest, where) => {
    const wanted = Math.min(3, chest['poke-ball'] ?? 0);
    if ((packed?.['poke-ball'] ?? 0) < wanted) faults.push(`${where}: the rack packed ${packed?.['poke-ball'] ?? 0} Poke Balls with ${chest['poke-ball']} in the chest`);
  };

  /** The real save, opened on this build as its player would: CONTINUE. */
  const oldSave = async () => {
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title screen');
    await page.evaluate(`(() => { localStorage.clear(); localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(JSON.stringify(realSave))}); })()`);
    const chest = realSave.stash.items;
    console.log(`the save's chest holds ${JSON.stringify(chest)}; its pack was kept as ${JSON.stringify({ lastPackChosen: realSave.raidProgress.lastPackChosen, lastPack: realSave.raidProgress.lastPack })}`);
    await intoTheRack();
    const opened = await page.evaluate(PACKED);
    await page.screenshot(`${out}/old-save.png`);
    console.log(`the rack packed ${JSON.stringify(opened)}`);
    packedTheBalls(opened, chest, 'opened');
    await jumpIn(page, { press, until });
    console.log(`the raid went down with ${await page.evaluate(WENT_DOWN_WITH)}; the save keeps ${await page.evaluate(LAST_PACK)}`);

    // Home again to the chest the save had, and the rack once more.
    await forgetTheRaid(`save.stash.items = ${JSON.stringify(chest)}`);
    await intoTheRack();
    const again = await page.evaluate(PACKED);
    await page.screenshot(`${out}/old-save-again.png`);
    console.log(`next time the rack packed ${JSON.stringify(again)}`);
    packedTheBalls(again, chest, 'the raid after');
  };

  /** A new game with a partner, its chest down to one Poke Ball and one Potion. */
  const leanChest = async () => {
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
      delete save.raidProgress.lastPackChosen; delete save.raidProgress.lastPack; delete save.raidProgress.packLeftOut; delete save.raidProgress.packFilled;
      save.raidProgress.firstWordsHeard = ['lab', 'loadout', 'check', 'center']`);

    // The lean raid: the rack untouched, and over the rim, which is where the
    // pack is written as the player left it (`HubScene`'s deploy).
    await intoTheRack();
    const lean = await page.evaluate(PACKED);
    await page.screenshot(`${out}/lean.png`);
    await jumpIn(page, { press, until });
    const saved = await page.evaluate(LAST_PACK);
    console.log(`lean chest packed ${JSON.stringify(lean)}; the save keeps ${saved}`);

    // Home, and Oak's parcel: six of each in the chest now.
    await forgetTheRaid(`save.stash.items['poke-ball'] = 6; save.stash.items.potion = 6`);
    await intoTheRack();
    const refilled = await page.evaluate(PACKED);
    await page.screenshot(`${out}/refilled.png`);
    console.log(`six-and-six chest packed ${JSON.stringify(refilled)}`);
    if ((refilled?.['poke-ball'] ?? 0) < 3) faults.push(`the rack packed ${refilled?.['poke-ball'] ?? 0} Poke Balls with six in the chest`);
    if ((refilled?.potion ?? 0) <= 1) faults.push(`the rack packed ${refilled?.potion ?? 0} Potions with six in the chest`);
  };

  await (realSave ? oldSave() : leanChest());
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
