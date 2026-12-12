// The raid pack's keys line, measured where players met it: a first raid with
// two Potions packed and the MEDICINE BAG (which stands two squares tall, so
// turns) taken as a find. It photographs the pack with the cursor on a Potion,
// on the bag in the pack, and with the bag picked up, and says for each whether
// the keys line is whole or cut (`.px-keys` is `text-overflow: ellipsis`).
//
//   node tools/playtest/packKeysFit.mjs <test-mode build url> [out dir] [--window=WxH] [--device=narrow] [--prefix=name]
//
// `--device=` is one of `phone.mjs`'s phones: the pack is then pointed at by
// real touches, so the touch pad is up and its tray shows the keys the line names.
//
// Four of five players at 1280x720 read "ESC ..." on it (12 Dec 2026).
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1];
const [base, outDir = 'docs/screens/pack-keys-fit'] = args.filter((arg) => !arg.startsWith('--'));
if (!base) {
  throw new Error('usage: packKeysFit.mjs <url> [out dir] [--window=WxH] [--prefix=name]');
}
const size = /^(\d+)x(\d+)$/.exec(option('window') ?? '1280x720');
const device = option('device') ? DEVICES[option('device')] : undefined;
if (option('device') && !device) throw new Error(`no device ${option('device')}`);
const window = device ? { width: device.width, height: device.height } : { width: Number(size[1]), height: Number(size[2]) };
const prefix = option('prefix') ?? 'shot';
const url = new URL(base);
if (!url.searchParams.has('testmode')) url.searchParams.set('testmode', 'pixels');
mkdirSync(outDir, { recursive: true });

const browser = await launchBrowser({ window });
const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) faults.push(what);
};
try {
  const page = await browser.openPage('about:blank');
  if (device) await emulateDevice(page, device);
  await page.send('Page.navigate', { url: url.href });
  const wait = sleep;
  await wait(1500);
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: url.href });
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 600; guard += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    if (holdMs > 0) await wait(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const world = `${GAME}.scene.getScene('world')`;
  await deploy(page, url.href, { press, click, until, wait, stash: ['potion:4'], pack: ['potion:2'] });
  await until(sceneIs('world'), 'the world');
  for (let guard = 0; guard < 12; guard += 1) {
    if (!(await page.evaluate(`${world}.dialogBox.visible`))) break;
    await press('Space');
    await wait(250);
  }
  check((await page.evaluate(`${world}.bag.takeFind('medicine-bag')`)) !== 'refused', 'the MEDICINE BAG went into the pack');
  await press('KeyB');
  await until(`Boolean(document.querySelector('.bag-menu'))`, 'the pack');
  await wait(400);

  const measure = async (name) => {
    await wait(300);
    const line = await page.evaluate(
      `(() => { const k = document.querySelector('.px-keys'); return { words: k.dataset.keys, cut: k.scrollWidth > k.clientWidth, needs: k.scrollWidth, has: k.clientWidth }; })()`,
    );
    if (device) {
      const tray = await page.evaluate(`[...document.querySelectorAll('.touch-pad .tp-chip:not(.is-spare)')].map((b) => b.innerText.trim()).filter(Boolean).join(' ')`);
      console.log(`  pad: ${tray}`);
    }
    check(!line.cut, `${name}: "${line.words}" is whole (${line.needs}px in ${line.has}px)`);
    const path = `${outDir}/${prefix}-${name}.png`;
    await page.screenshot(path);
    console.log(`  ${path}`);
  };
  // On a phone a tap is a look first: it puts the cursor on the thing.
  const point = async (selector) => {
    if (device) {
      const [x, y] = await centreOf(page, selector);
      await touchTap(page, x, y);
    } else {
      await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
    }
  };
  // The cursor opens on the Potion, a tap on the thing under the cursor uses
  // it, and a tap on a piece in the squares picks it up: a phone looks at the
  // CARRIED tiles of a Poké Ball and then of the bag.
  if (device) {
    await point('[data-item="poke-ball"]');
    await measure('on-ball');
    await point('[data-item="medicine-bag"]');
    await measure('on-bag');
  } else {
    await point('[data-item="potion"]');
    await measure('on-potion');
    await point('[data-grid="pack"] [data-grid-piece*="medicine-bag"]');
    await measure('on-bag');
    await press('Enter');
    await wait(300);
    await measure('bag-in-hand');
  }
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.log(`${faults.length} fault(s)`);
  process.exitCode = 1;
}
