// THE HARBOUR under the portal's cloud (`src/game/base/harbourCloud.ts`), met
// the way a player meets it, on a test-mode build and stepped frames:
//
//   node tools/playtest/harbourCloud.mjs <url> <out-dir> [--port=N]
//
// 1. A save from before the cloud came in has earned none of it: it arrives on
//    FOSSIL AVENUE with only the colosseum and the avenue standing out of it.
// 2. Down the avenue and into the cloud: a bump, a "?" once, and no step taken.
// 3. One raid come home from: the first breath - the river up the avenue and
//    down into the pit, the square left grey and still, and the flash at the
//    first step on it.
// 4. Two: THE DOCKS go the same way, with no grey to wait on.
// 5. THE RAID ARENA's hall while his lab is under the cloud: Oak waits at the
//    rail and reads his board out from there.
//
// Every stage checks what it claims and writes a picture. Exit code 1 is a
// claim that did not hold.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const port = process.argv.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
const GAME = 'window.__escapeFromPalletTownGame__';
const SAVE = 'escape-from-pallet-town.save.v1';
const failures = [];
const expectThat = (holds, what) => {
  console.log(`${holds ? 'ok  ' : 'FAIL'} ${what}`);
  if (!holds) failures.push(what);
};
mkdirSync(out, { recursive: true });

const base = (page, expression) =>
  page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
const step = (page, frames, frameMs = 100) => page.evaluate(`${GAME}.stepFrames(${frames}, ${frameMs})`);
const where = (page) =>
  base(page, `({ room: b.room?.id ?? null, tile: b.currentTile, facing: b.facing, open: b.cloudOpen, reading: b.dialogBox.visible, line: b.dialogBox.textObject?.text ?? '', busy: b.cloud?.busy ?? false, frozen: b.cloud?.frozen ?? false, sign: b.placeSign?.shown ?? null })`);

/** Into the harbour from the title, on a save patched by `patch`, with the loop paused there. */
async function arrive(page, patch) {
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE}')); const p = save.raidProgress; delete p.cloudEarned; delete p.cloudLifted; Object.assign(p, ${JSON.stringify(patch)}); localStorage.setItem('${SAVE}', JSON.stringify(save)); })()`);
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the harbour' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await step(page, 3);
}

/** A key held for one tile's walk, on stepped frames. */
async function walk(page, key, tiles) {
  for (let tile = 0; tile < tiles; tile += 1) {
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }[key] });
    await step(page, 2);
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }[key] });
    await step(page, 2);
  }
}

const browser = port ? attachBrowser(Number(port), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
try {
  const page = await browser.openPage(url);
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.getScene('base')?.choosing === true && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the rail' });
  await page.evaluate(`${GAME}.scene.getScene('base').takeStarterForDriver('charmander')`);
  await page.waitFor(`localStorage.getItem('${SAVE}') !== null && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'a game' });

  // --- 1. A town under cloud ---------------------------------------------
  await arrive(page, {});
  let at = await where(page);
  expectThat(at.room === null && at.open === 0 && at.tile.y < 36, `a save with no cloud earned arrives on the avenue with every bank shut (${JSON.stringify(at)})`);
  await page.screenshot(join(out, '01-under-the-cloud.png'));

  // --- 2. Into the cloud ---------------------------------------------------
  await walk(page, 'ArrowDown', 35 - at.tile.y);
  at = await where(page);
  await page.screenshot(join(out, '02-the-avenue-foot.png'));
  await walk(page, 'ArrowDown', 1);
  const bumped = await where(page);
  await page.screenshot(join(out, '03-into-the-cloud.png'));
  expectThat(bumped.tile.y === at.tile.y && bumped.tile.y === 35, `the cloud is not walked into (${JSON.stringify(bumped)})`);

  // --- 3. The first breath -------------------------------------------------
  await arrive(page, { cloudEarned: 1 });
  at = await where(page);
  const saved = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE}')).raidProgress.cloudLifted`);
  expectThat(saved === 1 && at.open === 0, `the breath is written down before it is shown (${saved}, ${JSON.stringify(at)})`);
  await step(page, 15);
  await page.screenshot(join(out, '04-the-breath.png'));
  await step(page, 12);
  await page.screenshot(join(out, '05-the-river.png'));
  await step(page, 40);
  at = await where(page);
  expectThat(at.open === 1 && at.frozen, `the square is open and stands grey until somebody steps on it (${JSON.stringify(at)})`);
  await walk(page, 'ArrowDown', 34 - at.tile.y);
  await page.screenshot(join(out, '06-the-grey-square.png'));
  await walk(page, 'ArrowDown', 2);
  await step(page, 3);
  await page.screenshot(join(out, '07-the-flash.png'));
  await step(page, 25);
  at = await where(page);
  expectThat(!at.frozen && !at.busy, `the first step on it sets the flash off, and the place wakes (${JSON.stringify(at)})`);
  await page.screenshot(join(out, '08-harbour-square.png'));

  // --- 4. The second breath ----------------------------------------------
  await arrive(page, { cloudEarned: 2, cloudLifted: 1 });
  await step(page, 20);
  await page.screenshot(join(out, '09-the-docks-go.png'));
  await step(page, 60);
  at = await where(page);
  expectThat(at.open === 2 && !at.frozen && !at.busy, `THE DOCKS wake with no grey to wait on (${JSON.stringify(at)})`);

  // --- 5. Oak at the rail ---------------------------------------------------
  // The Arena's trailer has been seen, or it would play on the first way in after a raid.
  await arrive(page, { cloudEarned: 1, cloudLifted: 1, arenaIntroSeen: true, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } } });
  at = await where(page);
  await walk(page, 'ArrowUp', at.tile.y - 17);
  await walk(page, 'ArrowUp', 1);
  await page.evaluate(`${GAME}.resumeLoop()`);
  await page.waitFor(`${GAME}.scene.getScene('base').room?.id === 'raid-arena' && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the hall' });
  await sleep(1500);
  await page.evaluate(`${GAME}.pauseLoop()`);
  await base(page, `b.walkThen([{ x: 36, y: 53 }], 'right', () => undefined)`);
  await step(page, 80);
  await page.tap('Space');
  // Long enough for the box to type the whole line out.
  await step(page, 40);
  at = await where(page);
  expectThat(at.reading && /under\s+the\s+cloud/.test(at.line), `Oak waits at the rail while his lab is under the cloud, and says so (${JSON.stringify(at)})`);
  await page.screenshot(join(out, '10-oak-at-the-rail.png'));
  await page.evaluate(`${GAME}.resumeLoop()`);
  await page.close();
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.error(`${failures.length} failed`);
  process.exit(1);
}
console.log('the town lies under the cloud, and wakes a bank at a time');
