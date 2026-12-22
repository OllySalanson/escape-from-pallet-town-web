// Photographs a new game's first seconds in THE RAID ARENA's hall, a moment at a
// time: TEAM PLANET's ship going down the pit and the pair of them over the rail
// after it (`src/game/base/planetHeist.ts`).
//
//   TZ=Asia/Tokyo node tools/playtest/planetHeist.mjs <pixels build url> <out dir> [--window=1280x720] [--phone] [--at=0,200,...]
//
// The loop is paused and stepped a 60fps frame at a time, so a picture is the
// frame named whatever the machine is doing. `--phone` plays it by touch at twice
// the pixels. The sky is the player's clock's: `TZ` picks day or night.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out = 'planet-heist'] = args.filter((arg) => !arg.startsWith('--'));
if (!url) {
  console.error('usage: planetHeist.mjs <pixels build url> <out dir> [--window=1280x720] [--phone] [--at=0,200,...]');
  process.exit(2);
}
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
const phone = args.includes('--phone');
const marks = (option('at') ?? '0,200,500,800,1000,1300,1600,1900,2200,2500,3000').split(',').map(Number);
const FRAME_MS = 1000 / 60;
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
  await page.send('Page.navigate', { url: address.href });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 60000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (ms, frame = FRAME_MS) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / frame))}, ${frame})`);
  await step(1200);
  if (phone) {
    // The pad's own OK, wherever this window puts it.
    const at = await page.evaluate(`(() => { const ok = document.querySelector('.tp-ok').getBoundingClientRect();
      return { x: ok.x + ok.width / 2, y: ok.y + ok.height / 2 }; })()`);
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await step(100);
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.tap('Space', 0);
  }
  const until = async (expression, what) => {
    for (let guard = 0; guard < 200; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(FRAME_MS);
    }
    throw new Error(`never saw ${what}`);
  };
  const looked = `(${GAME}.scene.getScene('base')?.opening?.elapsedMs ?? 0)`;
  await until(`${sceneIs('base')} && ${looked} > 0`, 'the first look');
  let ms = await page.evaluate(looked);
  for (const mark of marks) {
    for (; ms < mark - FRAME_MS / 2; ms += FRAME_MS) {
      await step(FRAME_MS);
    }
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(out, `${String(mark).padStart(5, '0')}.png`), Buffer.from(data, 'base64'));
  }
  console.log(`${marks.length} pictures in ${out}`);
} finally {
  await browser.close();
}
