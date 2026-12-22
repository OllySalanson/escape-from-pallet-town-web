// Out of THE BOLTHOLE with the house had, Oak at his lab's cloud with the
// parcel not yet said (`BaseScene.theWayOnWhenFree`), met on a test-mode build
// and stepped frames:
//
//   node tools/playtest/wayOnKeeper.mjs <url> <out-dir> [--window=1280x720] [--phone=portrait] [--expect=keeper|arena]
//
// 1. Free in the yard: where the way mark stands, and a picture.
// 2. Followed, as a person follows it: a picture where it led.
// 3. SPACE there, and every box read: where the way mark stands now.
//
// `--expect=keeper` (this change) holds the mark before Oak until he has had
// his word, then at THE RAID ARENA's door; `--expect=arena` (before it) is the
// door throughout. Exit code 1 is a claim that did not hold.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { followTheWay, WAY_TILE } from './followTheWay.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const sized = option('window')?.split('x').map(Number);
const window = sized ? { width: sized[0], height: sized[1] } : PIXEL_WINDOW;
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const expecting = option('expect') ?? 'keeper';
const GAME = 'window.__escapeFromPalletTownGame__';
const SAVE = 'escape-from-pallet-town.save.v1';
const failures = [];
const expectThat = (holds, what) => {
  console.log(`${holds ? 'ok  ' : 'FAIL'} ${what}`);
  if (!holds) failures.push(what);
};
mkdirSync(out, { recursive: true });

const base = (page, expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
const step = (page, frames, frameMs = 100) => page.evaluate(`${GAME}.stepFrames(${frames}, ${frameMs})`);
const ahead = (tile) => ({ up: { x: tile.x, y: tile.y - 1 }, down: { x: tile.x, y: tile.y + 1 }, left: { x: tile.x - 1, y: tile.y }, right: { x: tile.x + 1, y: tile.y } })[tile.face];

/** Home from the second raid with the house had: Joy's and the POLICEMAN's done, Oak's parcel given and not yet said. */
const PATCH = {
  cloudEarned: 2,
  cloudLifted: 2,
  raidRecord: { 'greystone-vale': { deployed: 2, extracted: 2, wiped: 0 } },
  errands: [
    { id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 0 },
    { id: 'bolthole-key', status: 'completed', found: 1, lossesHeard: 0 },
    { id: 'oaks-parcel', status: 'started', found: 0, lossesHeard: 0, told: true },
  ],
};

async function space(page) {
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await step(page, 2);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await step(page, 4);
}

const browser = await launchBrowser({ window });
try {
  const page = await browser.openPage(url);
  if (phone) await emulateDevice(page, phone);
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.getScene('base')?.choosing === true && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the rail' });
  await page.evaluate(`${GAME}.scene.getScene('base').takeStarterForDriver('charmander')`);
  await page.waitFor(`localStorage.getItem('${SAVE}') !== null && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'a game' });
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE}')); Object.assign(save.raidProgress, ${JSON.stringify(PATCH)}); localStorage.setItem('${SAVE}', JSON.stringify(save)); })()`);
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the harbour' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await step(page, 8);

  const shore = await base(page, 'b.shoreKeeper?.mission.shore ?? null');
  let mark = await base(page, WAY_TILE);
  console.log(`Oak at ${JSON.stringify(shore)}, way mark ${JSON.stringify(mark)}`);
  await page.screenshot(join(out, '01-free.png'));
  const atOak = mark && shore && JSON.stringify(ahead(mark)) === JSON.stringify(shore);
  expectThat(expecting === 'keeper' ? atOak : !atOak, `free in the yard, the way mark ${expecting === 'keeper' ? 'stands before Oak' : 'is not before Oak'}`);

  // Followed to a few steps short, where the floor arrow is on the screen, and then the rest of the way.
  const follow = (goal) => followTheWay(page, { base: (expression) => base(page, expression), advance: () => step(page, 1), goal });
  if (mark) {
    await follow({ x: mark.x + 3, y: mark.y, face: mark.face });
    await step(page, 6);
    // The floor arrow blinks as an exit mat's does: the picture is taken while it is shown.
    for (let frame = 0; frame < 10 && !(await base(page, 'b.yardWayMark?.floor.visible ?? true')); frame += 1) await step(page, 1, 60);
    console.log(`a few steps short: floor arrow drawn ${await base(page, 'b.yardWayMark?.floor.visible ?? null')}, edge ${await base(page, 'b.yardWayMark?.edge.visible ?? null')}`);
    await page.screenshot(join(out, '01b-near.png'));
  }
  const { ended } = await follow(null);
  await step(page, 6);
  console.log(`followed the way: ${ended}, at ${JSON.stringify(await base(page, 'b.currentTile'))}`);
  await page.screenshot(join(out, '02-followed.png'));

  if (expecting === 'keeper') {
    await space(page);
    for (let box = 0; box < 12 && (await base(page, 'b.dialogBox.visible || Boolean(b.missionStamp)')); box += 1) {
      await page.screenshot(join(out, `03-told-${box}.png`));
      await space(page);
      await step(page, 20);
    }
    await step(page, 10);
    mark = await base(page, WAY_TILE);
    console.log(`told, way mark ${JSON.stringify(mark)}`);
    expectThat(mark && JSON.stringify(ahead(mark)) !== JSON.stringify(shore), 'once Oak has said it, the way mark goes on from him');
    await page.screenshot(join(out, '04-after-told.png'));
  }
} finally {
  await browser.close();
}
process.exit(failures.length > 0 ? 1 : 0);
