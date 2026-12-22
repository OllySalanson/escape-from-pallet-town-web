// The arrow that shows the way to THE RAID ARENA (`BaseScene.theWayOnWhenFree`,
// `base/wayMark.ts`), followed from the end of MISSION 3's telling to the rail by
// somebody who has lost a raid, on a test-mode build and stepped frames:
//
//   node tools/playtest/arrowToTheRail.mjs <url> <out dir> [--device=laptop|portrait|small] [--before]
//
// Pictures: beside OAK as he says it is his; ten seconds later, wandered back to
// the fountain; the foot of FOSSIL AVENUE's red carpet; and inside the hall's
// door. Nothing says where to go but the arrow, so it fails with none up at any of
// them, or with the edge arrow under a fortieth of the picture across. `--before`
// walks the same way and asks nothing.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { followTheWay } from './followTheWay.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
const name = args.find((arg) => arg.startsWith('--device='))?.slice('--device='.length) ?? 'laptop';
const device = name === 'laptop' ? { width: 1280, height: 720 } : DEVICES[name];
const before = args.includes('--before');
if (!url || !out || !device) throw new Error('usage: arrowToTheRail.mjs <url> <out dir> [--device=laptop|portrait|small] [--before]');
mkdirSync(out, { recursive: true });

const FRAME_MS = 1000 / 30;
/** Beside OAK at his lab's cloud, HARBOUR SQUARE's fountain, the carpet's foot and THE RAID ARENA's doorstep. */
const BESIDE_OAK = { x: 15, y: 36 };
const FOUNTAIN = { x: 32, y: 40, face: 'left' };
const CARPET = { x: 28, y: 32, face: 'up' };
const DOORSTEP = { x: 28, y: 17, face: 'up' };
/** Two missions home and a raid lost on the way, and OAK's parcel said. */
const PROGRESS = {
  cloudEarned: 2,
  cloudLifted: 2,
  raidRecord: { 'greystone-vale': { deployed: 3, extracted: 2, wiped: 1 } },
  errands: [
    { id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 0 },
    { id: 'bolthole-key', status: 'completed', found: 1, lossesHeard: 0 },
    { id: 'oaks-parcel', status: 'started', found: 0, lossesHeard: 0, told: true },
  ],
};

let failures = 0;
const check = (ok, what) => {
  if (before) return;
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${what}`);
  failures += ok ? 0 : 1;
};

const browser = await launchBrowser({ window: device });
try {
  const page = await browser.openPage('about:blank');
  if (name !== 'laptop') await emulateDevice(page, device);
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const ready = `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`;
  const until = async (expression, what) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await step(3);
    }
    throw new Error(`never saw ${what}`);
  };
  const title = async () => {
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000, what: 'the title' });
    await sleep(600);
  };
  await page.send('Page.navigate', { url });
  await title();
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await sleep(1000);
  await title();
  await page.tap('Space', 60);
  await page.waitFor(`${GAME}.scene.getScene('base')?.choosing === true && ${ready}`, { timeoutMs: 60_000, what: 'the rail' });
  await base(`b.takeStarterForDriver('squirtle')`);
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null && ${ready}`, { timeoutMs: 60_000, what: 'a game' });
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); Object.assign(save.raidProgress, ${JSON.stringify(PROGRESS)}); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await page.send('Page.reload', {});
  await sleep(1000);
  await title();
  await page.tap('Space', 60);
  await page.waitFor(ready, { timeoutMs: 60_000, what: 'the harbour' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await base(`void b.scene.start('base', { at: ${JSON.stringify(BESIDE_OAK)}, facing: 'left' })`);
  await step(4);
  await until(`${ready} && !${GAME}.scene.getScene('base').dialogBox.visible`, 'the street by the lab');

  /** What of the arrow is on the screen: the one at its edge, the one on the floor, the runner's, or nothing; and how much of the picture's width the edge one is. */
  const arrow = () =>
    base(`(() => { const m = b.yardWayMark, view = b.cameras.main; const lit = (b.runnerWayMarks?.images ?? []).some((image) => image.visible);
      return { shown: m?.edge.visible ? 'edge' : m && b.place.room === null ? 'floor' : lit ? 'runner' : null, across: m?.edge.visible ? Math.max(m.edge.displayWidth, m.edge.displayHeight) / view.width : null, at: b.currentTile }; })()`);
  const shot = async (called, where) => {
    // A floor arrow blinks: the picture is of it lit.
    for (let frame = 0; frame < 30 && (await base('Boolean(b.yardWayMark && !b.yardWayMark.edge.visible && !b.yardWayMark.floor.visible)')); frame += 1) await step();
    await page.screenshot(join(out, `${name}-${called}.png`));
    const now = await arrow();
    console.log(`${name} ${called}: ${JSON.stringify(now)}`);
    check(now.shown !== null, `${where}, an arrow is up`);
    if (now.shown === 'edge') check(now.across >= 1 / 40, `and it is ${Math.round(now.across * 100)}% of the picture`);
  };
  let frames = 0;
  const follow = (goal) => followTheWay(page, { base, advance: async () => { frames += 1; await step(); }, goal });
  await step(30);
  await shot('1-told', 'MISSION 3 told');
  await follow(FOUNTAIN);
  await step(300);
  await shot('2-fountain', 'ten seconds later at the fountain');
  await follow(CARPET);
  await step(6);
  await shot('3-carpet', "at the carpet's foot");
  const walkFrom = frames;
  const { ended } = await follow(before ? DOORSTEP : null);
  if (ended === 'there') {
    await page.keyDown('ArrowUp');
    await until(`${GAME}.scene.getScene('base').leaving === true || Boolean(${GAME}.scene.getScene('base').arena)`, 'the door');
    await page.keyUp('ArrowUp');
  }
  await until(`${ready} && Boolean(${GAME}.scene.getScene('base').arena)`, 'the hall');
  await step(20);
  console.log(`from the carpet's foot to the hall: ${((frames - walkFrom) * FRAME_MS / 1000).toFixed(1)} s`);
  await shot('4-hall', "inside the hall's door");
} finally {
  await browser.close();
}
process.exit(failures > 0 ? 1 : 0);
