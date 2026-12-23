// A mission said as a person says it and shown as a picture shows it (the
// captain, 1 Dec 2026, as a new player: "my mind wandered and I've forgotten
// what to do ... just a one-liner if you speak to Oak again", and of the
// favours list's "In Millbrook, Greystone Vale, two squares of your pack":
// "It's just not very human, is it?"). On a test-mode build, stepped: a new
// game handed CHARMANDER, Joy's MEDICINE BAG given as it is; back in through
// THE RAID ARENA's door to Oak at the rail, spoken to again; and the favours
// list opened with O. Writes a picture of each and prints what Oak said; with
// --before it only takes the pictures, for a build from before the change.
//
//   node tools/playtest/missionWords.mjs <test-mode build url> <out dir> [--port=N] [--before]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const port = args.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
const before = args.includes('--before');
if (!base || !out) {
  throw new Error('usage: missionWords.mjs <test-mode build url> <out dir> [--port=N] [--before]');
}
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
mkdirSync(out, { recursive: true });
const GAME = 'window.__escapeFromPalletTownGame__';
const SAVE = 'escape-from-pallet-town.save.v1';
const failures = [];
const check = (holds, what) => {
  console.log(`${holds ? 'ok  ' : 'FAIL'} ${what}`);
  if (!holds) failures.push(what);
};
const inBase = (page, expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
const step = (page, frames) => page.evaluate(`${GAME}.stepFrames(${frames}, 100)`);
const said = (page) => inBase(page, `b.dialogBox.visible ? b.dialogBox.textObject.text : ''`);

/** A key held for one tile's walk, on stepped frames. */
async function walk(page, key, tiles) {
  const code = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }[key];
  for (let tile = 0; tile < tiles; tile += 1) {
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
    await step(page, 2);
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
    await step(page, 2);
  }
}

const browser = port ? attachBrowser(Number(port), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
try {
  const page = await browser.openPage(url.toString());
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.getScene('base')?.choosing === true && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the rail' });
  await page.evaluate(`${GAME}.scene.getScene('base').takeStarterForDriver('charmander')`);
  await page.waitFor(`localStorage.getItem('${SAVE}') !== null && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'a game' });

  // --- Oak at the rail, spoken to again --------------------------------------
  // The driver's partner comes with the harbour's cloud gone, and a town with no
  // cloud has no missions to give: put the cloud back, and JOY's bag asked for,
  // as a game home from its first raid with a PIDGEY has it.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE}')); delete save.raidProgress.cloudEarned; delete save.raidProgress.cloudLifted; save.raidProgress.errands = [{ id: 'medicine-bag', status: 'started', found: 0, lossesHeard: 0, told: true }]; save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }; localStorage.setItem('${SAVE}', JSON.stringify(save)); })()`);
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the harbour' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await step(page, 3);
  const errands = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE}')).raidProgress.errands ?? []`);
  check(errands.some((each) => each.id === 'medicine-bag' && each.status === 'started'), "the game has Joy's MEDICINE BAG in hand");
  const outside = await inBase(page, 'b.currentTile');
  await walk(page, 'ArrowUp', outside.y - 17);
  await walk(page, 'ArrowUp', 1);
  await page.evaluate(`${GAME}.resumeLoop()`);
  await page.waitFor(
    `(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && [b.room?.id, b.place?.room?.id, b.place?.room?.room?.id].includes('raid-arena'); })()`,
    { timeoutMs: 60_000, what: 'the hall' },
  );
  await sleep(1500);
  await page.evaluate(`${GAME}.pauseLoop()`);
  // Up to him from below: the rail itself asks a new game to jump in.
  await inBase(page, `b.walkThen([{ x: 37, y: 54 }], 'up', () => undefined)`);
  await step(page, 120);
  await page.tap('Space');
  await step(page, 40);
  const oak = await said(page);
  console.log('     Oak says:', JSON.stringify(oak));
  await page.screenshot(join(out, before ? 'before-oak-again.png' : 'after-oak-again.png'));
  if (!before) {
    check(oak === 'OAK: "JOY\'s MEDICINE BAG - last seen in MILLBROOK. Bring it home, would you?"', 'Oak, spoken to again, reminds them what and where in one line');
  }
  for (let box = 0; box < 4 && (await said(page)); box += 1) {
    await page.tap('Space');
    await step(page, 20);
  }

  // --- FAVOURS --------------------------------------------------------------
  await page.evaluate(`${GAME}.resumeLoop()`);
  await page.tap('KeyO');
  await page.waitFor(`Boolean(document.querySelector('.favour-room, .favour-list'))`, { timeoutMs: 30_000, what: 'FAVOURS' });
  await sleep(1200);
  await page.screenshot(join(out, before ? 'before-favours.png' : 'after-favours.png'));
  const text = await page.evaluate(`document.querySelector('.favour-room .kit-foot, .favour-list').innerText`);
  console.log('     its foot says:', JSON.stringify(text.replace(/\s+/g, ' ').slice(0, 300)));
  if (!before) {
    check(!/squares? of your pack/.test(text) && !/Greystone Vale/i.test(text), 'it says neither the map nor the squares in words');
    check(await page.evaluate(`Boolean(document.querySelector('.favour-room .px-pin')) && Boolean(document.querySelector('.favour-room .px-footprint'))`), 'it shows the place on its pin and the squares as squares');
  }
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
