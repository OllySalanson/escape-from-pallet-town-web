// Photographs TEAM PLANET's flags over THE HARBOUR's cloud, and one coming down
// as a mission's thing lifts its place's cloud (`src/game/base/planetFlags.ts`).
//
//   TZ=Asia/Tokyo node tools/playtest/planetFlags.mjs <pixels build url> <out dir>
//        [--window=1280x720] [--phone] [--each] [--at=0,100,...]
//
// A save home from its first raid with JOY's bag is come back to with CONTINUE;
// OAK's walk and every box are played, on paused and stepped frames, until the
// square's cloud goes, and the frames named by `--at` (ms into its going) are
// kept. `--each` looks at every flag in turn first, by moving the camera: to
// see them seated, not a view a player has. `TZ` picks day or night.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out = 'planet-flags'] = args.filter((arg) => !arg.startsWith('--'));
if (!url) {
  console.error('usage: planetFlags.mjs <pixels build url> <out dir> [--window=1280x720] [--phone] [--each] [--at=0,100,...]');
  process.exit(2);
}
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
const phone = args.includes('--phone');
const marks = (option('at') ?? '0,200,350,450,550,650,750,900,1100,1400,2000').split(',').map(Number);
const FRAME_MS = 50;
const BASE = `${GAME}.scene.getScene('base')`;
mkdirSync(out, { recursive: true });

const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  }
  const address = new URL(url);
  address.searchParams.set('testmode', 'pixels');
  const step = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / FRAME_MS))}, ${FRAME_MS})`);
  const until = async (expression, what, tries = 900) => {
    for (let guard = 0; guard < tries; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(FRAME_MS * 2);
    }
    await shoot('never-saw');
    throw new Error(`never saw ${what}`);
  };
  const shoot = async (name) => {
    // A key takes a phone out of touch play; a touch puts it back, as the phone would show it.
    if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(out, `${name}.png`), Buffer.from(data, 'base64'));
  };
  const press = async () => {
    await page.keyDown('Space');
    await step(FRAME_MS);
    await page.keyUp('Space');
    await step(FRAME_MS);
  };
  const title = async () => {
    await page.send('Page.navigate', { url: address.href });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 90_000 });
    await sleep(300);
  };
  // A new game's own save, then the first raid home with her bag written into it.
  await title();
  await page.tap('Space');
  await page.waitFor(`${BASE}?.choosing === true && ${BASE}.ready`, { what: 'the rail', timeoutMs: 60_000 });
  await page.evaluate(`void ${BASE}.takeStarterForDriver('charmander')`);
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`, { what: 'a game', timeoutMs: 60_000 });
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    Object.assign(save.raidProgress, { cloudEarned: 1, cloudLifted: 0, firstWordsHeard: ['lab'],
      raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } },
      errands: [{ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0 }] });
    save.stash.items['medicine-bag'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await title();
  await page.evaluate(`${GAME}.pauseLoop()`);
  await until(`${GAME}.scene.getScene('title').choice === 'continue'`, 'CONTINUE');
  await step(500);
  await press();
  await until(`${sceneIs('base')} && ${BASE}.ready && !${BASE}.leaving && Boolean(${BASE}.cloud)`, 'the harbour');
  await step(1200);
  await shoot('00-back');
  if (args.includes('--each')) {
    const flags = await page.evaluate(`${BASE}.cloud.flags.flags.map((flag) => ({ bank: flag.bank, x: flag.cloth.x, y: flag.cloth.y }))`);
    for (const flag of flags) {
      await page.evaluate(`(() => { const b = ${BASE}; b.cameras.main.stopFollow(); b.updateCamera = () => undefined; b.cameras.main.centerOn(${flag.x}, ${flag.y}); })()`);
      await step(FRAME_MS);
      await page.evaluate(`void ${BASE}.cameras.main.centerOn(${flag.x}, ${flag.y})`);
      await shoot(`flag-${String(flag.bank).padStart(2, '0')}`);
    }
    console.log(`${flags.length} flags in ${out}`);
  } else {
    // OAK's walk and what is said on it, until the cloud goes.
    let edge = false;
    for (let guard = 0; guard < 900 && !(await page.evaluate(`${BASE}.cloud?.busy === true`)); guard += 1) {
      if (await page.evaluate(`${BASE}.dialogBox.visible`)) {
        for (let typed = 0; typed < 60 && !(await page.evaluate(`${BASE}.dialogBox.isCurrentMessageComplete`)); typed += 1) await step(100);
        if (!edge && (await page.evaluate(`${BASE}.escort?.phase === 'talking' || /MEDICINE BAG/.test(${BASE}.dialogBox.textObject?.text ?? '')`))) {
          edge = true;
          await shoot('01-at-the-edge');
        }
        await press();
      } else {
        await step(100);
      }
    }
    if (!(await page.evaluate(`${BASE}.cloud?.busy === true`))) {
      await shoot('never-saw');
      throw new Error("never saw the square's cloud go");
    }
    let ms = 0;
    for (const mark of marks) {
      for (; ms < mark; ms += FRAME_MS) await step(FRAME_MS);
      await shoot(`at-${String(mark).padStart(5, '0')}`);
    }
    console.log(`${marks.length} pictures in ${out}`);
  }
} finally {
  await browser.close();
}
