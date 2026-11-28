// Photographs the frame round the game (`display/stageFrame.ts`) with each of
// the harbour's own screens open over it - YOUR THINGS (B), YOUR TEAM (P), THE
// MAP (M), THE POKéDEX (X) and the pause menu (Escape) - at the window sizes a
// player brings, so a screen that dims more than the game it is opened over
// shows at once (the captain, 28 Nov 2026: the pattern round the game went
// black whenever a menu came up).
//
//   node tools/playtest/menuSurround.mjs <test-mode build url> <out dir> [--sizes=WxH[@dpr],...] [--keys=KeyB,...]
//
// It takes the partner on the title's table and stands in the harbour yard,
// then opens and closes each screen at every size, on a paused loop it steps,
// so it wants a test-mode build (`?testmode=pixels`; `tools/playtest/README.md`,
// "Memory").
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const SIZES = (option('sizes') ?? '1920x1080,1280x800,640x480,844x390@3')
  .split(',')
  .map((each) => {
    const [, width, height, ratio] = /^(\d+)x(\d+)(?:@(\d+(?:\.\d+)?))?$/.exec(each) ?? [];
    if (!width) throw new Error(`menuSurround: not a size: ${each}`);
    return { width: Number(width), height: Number(height), ratio: Number(ratio ?? 1) };
  });
const KEYS = (option('keys') ?? 'KeyB,KeyP,KeyM,KeyX,Escape').split(',');
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const browser = await launchBrowser({ window: { width: SIZES[0].width, height: SIZES[0].height } });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), 60000);
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), 60000);
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    await page.screenshot(`${out}/stuck.png`);
    throw new Error(`menuSurround: never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const settle = async () => {
    // A resized WebGL canvas is cleared until it draws again, and a headless
    // compositor can lag the stepped frame: step, let it paint, step again.
    await wait(300);
    await new Promise((resolve) => setTimeout(resolve, 400));
    await wait(100);
  };
  const resize = async ({ width, height, ratio }) => {
    const mobile = ratio > 1 && Math.min(width, height) < 500;
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: ratio, mobile });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    await settle();
  };
  const menuUp = `Boolean(document.querySelector('#screens > .menu-overlay'))`;

  const BASE = `${GAME}.scene.getScene('base')`;
  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${BASE}?.takeStarterForDriver?.("squirtle") === true`);
  await wait(300);
  await until(`${sceneIs('base')} && ${BASE}.ready`, 'the harbour');
  await wait(600);
  for (const size of SIZES) {
    await resize(size);
    const label = `${size.width}x${size.height}${size.ratio > 1 ? `@${size.ratio}` : ''}`;
    await page.screenshot(`${out}/yard-${label}.png`);
    for (const key of KEYS) {
      await press(key);
      await until(menuUp, `a screen from ${key}`);
      await settle();
      const file = `${out}/${key.replace(/^Key/, '').toLowerCase()}-${label}.png`;
      await page.screenshot(file);
      console.log(file);
      for (let tries = 0; tries < 5 && (await page.evaluate(menuUp)); tries += 1) {
        await press('Escape');
        await wait(300);
      }
      await until(`!${menuUp}`, `the screen from ${key} closed`);
      await wait(200);
    }
  }
} finally {
  await browser.close();
}
