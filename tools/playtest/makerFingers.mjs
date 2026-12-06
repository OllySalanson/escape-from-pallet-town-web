// The map maker by touch, on a phone held upright: one finger draws, two
// move the map without drawing, and a pinch zooms (`maker/twoFingers.ts`).
// A phone has no middle button and no Space bar, so before this a finger
// could move a big map only by its overview.
//
//   node tools/playtest/makerFingers.mjs <url> [--device=narrow] [--shots=dir]
//
// Prints PASS or FAIL per case and exits non-zero on any FAIL.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const shots = option('shots');
const device = DEVICES[option('device') ?? 'narrow'];
const STORE = 'escape-from-pallet-town.maker.v1';
const SIZE = 96;

function bigMap() {
  const sample = JSON.parse(readFileSync(new URL('../../src/maps/sample/sample-lane.json', import.meta.url), 'utf8'));
  const ground = Array.from({ length: SIZE }, (_, y) =>
    Array.from({ length: SIZE }, (_, x) => sample.ground[y % sample.height][x % sample.width]).join(''),
  );
  const buildings = [];
  for (let oy = 0; oy + sample.height <= SIZE; oy += sample.height) {
    for (let ox = 0; ox + sample.width <= SIZE; ox += sample.width) {
      buildings.push(...sample.buildings.map((b) => ({ ...b, x: b.x + ox, y: b.y + oy })));
    }
  }
  return { ...sample, id: 'big', name: 'Big', width: SIZE, height: SIZE, ground, buildings };
}

const results = [];
const report = (name, passed, detail) => {
  results.push(passed);
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? ` - ${detail}` : ''}`);
};

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
try {
  const page = await browser.openPage('about:blank');
  await emulateDevice(page, device);
  const { send, evaluate } = page;
  const shot = async (name) => {
    if (shots) {
      await page.screenshot(join(shots, `${name}.png`));
    }
  };
  await send('Page.navigate', { url });
  await page.waitFor(`Boolean(window.__escapeFromPalletTownGame__?.scene?.getScene('title')?.sys?.isActive())`, { timeoutMs: 60_000 });
  const store = { drafts: [{ key: 'draft-big', file: bigMap(), updatedAt: 1 }], current: 'draft-big' };
  await evaluate(`(() => {
    localStorage.setItem('${STORE}', ${JSON.stringify(JSON.stringify(store))});
    window.__errors = [];
    window.addEventListener('error', (event) => window.__errors.push(String(event.message)));
    window.__escapeFromPalletTownGame__.scene.getScene('title').scene.start('mapmaker');
  })()`);
  await page.waitFor(`document.querySelector('.map-maker canvas[data-map]')?.width === ${SIZE * 16}`, { timeoutMs: 10_000 });
  await sleep(1_000);

  const scene = `window.__escapeFromPalletTownGame__.scene.getScene('mapmaker')`;
  const view = () => evaluate(`(() => { const v = document.querySelector('[data-viewport]'); const b = v.getBoundingClientRect(); return { left: v.scrollLeft, top: v.scrollTop, x: b.left, y: b.top, width: v.clientWidth, height: v.clientHeight }; })()`);
  const edits = () => evaluate(`${scene}.history.canUndo`);
  const zoom = () => evaluate(`${scene}.zoom`);
  const touch = (type, points) =>
    send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ x: p.x, y: p.y, id: p.id ?? id })) });
  /** Fingers moved together from `from` by `by`, in steps, as a hand moves. */
  const glide = async (fingers, dx, dy, steps = 8) => {
    for (let step = 1; step <= steps; step += 1) {
      await touch('touchMove', fingers.map((f) => ({ ...f, x: f.x + (dx * step) / steps, y: f.y + (dy * step) / steps })));
      await sleep(30);
    }
  };

  // The map starts in its middle, so it can be moved every way.
  await evaluate(`(() => { const v = document.querySelector('[data-viewport]'); v.scrollLeft = (v.scrollWidth - v.clientWidth) / 2; v.scrollTop = (v.scrollHeight - v.clientHeight) / 2; })()`);
  await sleep(300);
  let box = await view();
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await shot('1-before');

  // One finger still draws.
  const pen = { x: centre.x - 30, y: centre.y, id: 0 };
  await touch('touchStart', [pen]);
  await glide([pen], 40, 0);
  await touch('touchEnd', []);
  await sleep(300);
  report('one finger draws, as before', await edits());
  await evaluate(`${scene}.undo()`);
  await sleep(300);
  report('and the stroke can be taken back', !(await edits()));

  // Two fingers move the map and draw nothing: the first lands and starts a stroke, as a hand does.
  box = await view();
  const a = { x: centre.x - 30, y: centre.y, id: 0 };
  const b = { x: centre.x + 30, y: centre.y, id: 1 };
  await touch('touchStart', [a]);
  await touch('touchMove', [{ ...a, x: a.x + 6 }]);
  await sleep(40);
  await touch('touchStart', [{ ...a, x: a.x + 6 }, b]);
  await glide([{ ...a, x: a.x + 6 }, b], -60, -80);
  await touch('touchEnd', []);
  await sleep(300);
  let moved = await view();
  report('two fingers move the map the way they go', Math.abs(moved.left - box.left - 60) <= 4 && Math.abs(moved.top - box.top - 80) <= 4, `scroll ${box.left},${box.top} -> ${moved.left},${moved.top}`);
  report('and draw nothing, not even where the first finger landed', !(await edits()));
  await shot('2-moved-by-two-fingers');

  // A pinch to about twice as wide zooms a step in, to about half a step out.
  const zoomBefore = await zoom();
  // Every finger starts inside the map's window, which a phone keeps narrow.
  await touch('touchStart', [{ x: centre.x - 20, y: centre.y, id: 0 }, { x: centre.x + 20, y: centre.y, id: 1 }]);
  for (let step = 1; step <= 8; step += 1) {
    await touch('touchMove', [{ x: centre.x - 20 - step * 3, y: centre.y, id: 0 }, { x: centre.x + 20 + step * 3, y: centre.y, id: 1 }]);
    await sleep(30);
  }
  await touch('touchEnd', []);
  await sleep(400);
  report('a pinch out zooms a step in', (await zoom()) === zoomBefore * 2, `${zoomBefore} -> ${await zoom()}`);
  await shot('3-pinched-closer');
  const zoomIn = await zoom();
  await touch('touchStart', [{ x: centre.x - 40, y: centre.y, id: 0 }, { x: centre.x + 40, y: centre.y, id: 1 }]);
  for (let step = 1; step <= 8; step += 1) {
    await touch('touchMove', [{ x: centre.x - 40 + step * 2.25, y: centre.y, id: 0 }, { x: centre.x + 40 - step * 2.25, y: centre.y, id: 1 }]);
    await sleep(30);
  }
  await touch('touchEnd', []);
  await sleep(400);
  report('a pinch in zooms a step out', (await zoom()) === zoomIn / 2, `${zoomIn} -> ${await zoom()}`);
  report('and a pinch draws nothing either', !(await edits()));

  // Two fingers lifted one at a time: the one left on the glass draws nothing until it lifts.
  await touch('touchStart', [{ ...a }, { ...b }]);
  await touch('touchEnd', [{ ...a }]);
  await glide([{ ...a }], 40, 0);
  await touch('touchEnd', []);
  await sleep(300);
  report('the finger left after a two-finger move draws nothing', !(await edits()));

  // And a stroke after it all draws again, from the top of the window to the bottom, across what is there.
  const top = { x: centre.x, y: box.y + 6, id: 0 };
  await touch('touchStart', [top]);
  await glide([top], 0, box.height - 12);
  await touch('touchEnd', []);
  await sleep(300);
  report('a finger after that draws again', await edits());

  const errors = await evaluate('window.__errors');
  report('nothing threw', errors.length === 0, errors.join('; '));
} finally {
  await browser.close();
}
process.exit(results.every(Boolean) ? 0 : 1);
