// Photographs THE RAID ARENA's pit from the rail with more and more of what TEAM
// PLANET took brought home: one thing the fewer on their ship's ring each time,
// and no ship at all once it is all back (`src/game/base/planetHeist.ts`).
//
//   TZ=Asia/Tokyo node tools/playtest/planetRing.mjs <pixels build url> <out dir>
//        [--home=0,1,2,3,4,13,14] [--window=1280x720 | --phone=portrait|small]
//
// Each picture is a save with that many of the ladder's missions home and their
// cloud watched away, the player stood at the rail where the runner ends. `TZ`
// picks day or night.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out = 'planet-ring'] = args.filter((arg) => !arg.startsWith('--'));
if (!url) {
  console.error('usage: planetRing.mjs <pixels build url> <out dir> [--home=0,1,2,3,4,13,14] [--window=WxH | --phone=portrait|small]');
  process.exit(2);
}
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const homes = (option('home') ?? '0,1,2,3,4,13,14').split(',').map(Number);
const FRAME_MS = 50;
const BASE = `${GAME}.scene.getScene('base')`;
/** The errands of the ladder in its order, as far as a picture here asks. */
const LADDER = ['medicine-bag', 'bolthole-key', 'oaks-parcel', 'brocks-crate'];
/** The rail at the top of the hall's runner (`RUNNER_AT_THE_RAIL`). */
const AT_THE_RAIL = { x: 35, y: 53 };
mkdirSync(out, { recursive: true });

const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  const address = new URL(url);
  address.searchParams.set('testmode', 'pixels');
  const title = async () => {
    await page.send('Page.navigate', { url: address.href });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 90_000 });
  };
  const step = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / FRAME_MS))}, ${FRAME_MS})`);
  await title();
  await page.tap('Space');
  await page.waitFor(`${BASE}?.choosing === true && ${BASE}.ready`, { what: 'the rail', timeoutMs: 60_000 });
  await page.evaluate(`void ${BASE}.takeStarterForDriver('charmander')`);
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`, { what: 'a game', timeoutMs: 60_000 });
  for (const home of homes) {
    await page.evaluate(`(() => {
      const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      Object.assign(save.raidProgress, { cloudEarned: ${home}, cloudLifted: ${home}, firstWordsHeard: ['lab', 'freeToExplore'],
        raidRecord: { 'greystone-vale': { deployed: ${home}, extracted: ${home}, wiped: 0 } },
        errands: ${JSON.stringify(LADDER.slice(0, home).map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 0 })))} });
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    })()`);
    await title();
    await page.evaluate(`${GAME}.pauseLoop()`);
    await page.evaluate(`(() => { const title = ${GAME}.scene.getScene('title'); title.scene.start('base', { room: 'raid-arena', at: ${JSON.stringify(AT_THE_RAIL)}, facing: 'up' }); })()`);
    for (let guard = 0; !(await page.evaluate(`${sceneIs('base')} && ${BASE}.ready && ${BASE}.place.room?.room?.id === 'raid-arena'`)); guard += 1) {
      if (guard > 400) throw new Error('never saw the hall');
      await step(FRAME_MS * 2);
    }
    await step(1500);
    // Whatever is said at the rail is read, so the pit is what is looked at.
    for (let box = 0; box < 6 && (await page.evaluate(`${BASE}.dialogBox.visible`)); box += 1) {
      await step(4000);
      await page.keyDown('Space');
      await step(FRAME_MS);
      await page.keyUp('Space');
      await step(600);
    }
    if (phone) await page.evaluate(`void window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await page.screenshot(join(out, `home-${String(home).padStart(2, '0')}.png`));
  }
  console.log(`${homes.length} pictures in ${out}`);
} finally {
  await browser.close();
}
