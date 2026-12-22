// Another player's name plate and the player's own quick phrase in THE HARBOUR,
// as a phone held upright sees them (the harbour drawn twice over,
// `src/game/base/harbourZoom.ts`) or a desk window does: so a plate and a
// bubble can be judged against the captions beside them. CONTINUE on the save,
// the player stood on a tile, then SAY and the first phrase - by finger on the
// pad on a phone, by the keys at a desk - and a picture of the screen. The
// regulars about are logged with their plates' places and scale.
//
//   node tools/playtest/platesAndPhrase.mjs <url> <out.png> --save=file.json
//        [--device=iphone|small|...] [--at=x:y]
//
// <url> is a test-mode build (`?testmode=pixels` is added). Map tooltips are on,
// so the names are up without the look held.
import { readFileSync } from 'node:fs';
import { launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const [url, out, ...flags] = process.argv.slice(2);
const flag = (name) => flags.find((each) => each.startsWith(`--${name}=`))?.slice(name.length + 3);
const saveFile = flag('save');
if (!url || !out || !saveFile) {
  throw new Error('usage: platesAndPhrase.mjs <url> <out.png> --save=file.json [--device=iphone] [--at=x:y]');
}
// With no --device, a 1280x720 desk window: the size a pull request's pictures are.
const device = flag('device') ? DEVICES[flag('device')] : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };
if (!device) {
  throw new Error(`no device ${flag('device')}: ${Object.keys(DEVICES).join(', ')}`);
}
const standAt = flag('at');
const save = JSON.parse(readFileSync(saveFile, 'utf8'));
const base = `${GAME}.scene.getScene('base')`;
const at = standAt ? { x: Number(standAt.split(':')[0]), y: Number(standAt.split(':')[1]) } : null;

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
try {
  const page = await browser.openPage(null, { save, init: `localStorage.setItem('escape-from-pallet-town.map-tooltips', 'on');` });
  if (device.touch) await emulateDevice(page, device);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000 });
  await page.evaluate(`(() => { const t = ${GAME}.scene.getScene('title'); t.choice = 'continue'; t.chooseSelected(); })()`);
  await page.waitFor(`${sceneIs('base')} && ${base}.ready`, { timeoutMs: 90_000, what: 'the harbour after CONTINUE' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  if (at) {
    await page.evaluate(`(() => { const b = ${base}; b.scene.restart({ savedGame: b.savedGame, at: ${JSON.stringify(at)} }); })()`);
    await page.evaluate(`${GAME}.stepFrames(3, 100)`);
    await page.waitFor(`${base}.ready`, { timeoutMs: 60_000, what: 'the harbour again' });
  }
  await page.evaluate(`${GAME}.stepFrames(30, 100)`);
  // SAY, then the first phrase.
  if (device.touch) {
    const say = await page.evaluate(`(() => { const e = [...document.querySelectorAll('.tp-chip')].find((c) => c.textContent.trim() === 'SAY'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    if (!say) throw new Error('no SAY on the pad');
    await touchTap(page, say[0], say[1]);
  } else {
    await page.tap('KeyT');
  }
  await page.evaluate(`${GAME}.stepFrames(4, 100)`);
  await sleep(400);
  if (device.touch) {
    await page.evaluate(`${GAME}.stepFrames(2, 100)`);
    const ok = await page.evaluate(`(() => { const r = document.querySelector('.tp-ok')?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; })()`);
    if (!ok) throw new Error('no OK on the pad');
    await touchTap(page, ok[0], ok[1]);
  } else {
    await page.tap('Space');
  }
  await page.evaluate(`${GAME}.stepFrames(6, 100)`);
  await sleep(600);
  const state = await page.evaluate(`(() => { const b = ${base}; const c = b.cameras.main; const own = b.ownBubble; return { player: b.currentTile, zoom: c.zoom, said: own?.text?.text ?? null, ownScale: own?.text?.scaleX ?? null, plates: [...(b.harbourFigures?.drawn?.values() ?? [])].filter((d) => d.name.visible).map((d) => ({ name: d.name.text, x: Math.round(d.name.x), y: Math.round(d.name.y), scale: d.name.scaleX })) }; })()`);
  console.log(JSON.stringify(state));
  const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
  writeScreenshot(out, data);
} finally {
  await browser.close();
}
