// Nobody at THE HARBOUR's cloud is cut in half by it (`src/game/base/harbourCloud.ts`'s
// `cutByCloud`). The veteran hunt of 2 Dec 2026 found "half a Rattata and half a
// Pokémon poke out of the cloud's edge": a Pokémon wider than its tile beside a
// shut bank lost a slice to it, and a regular's partner trailed out of a bank
// the regular had walked through.
//
// For a town with each count of banks lifted, on the real save the cloud's pull
// request kept (`src/game/save/realSave.newcomer.fixture.json`), it steps the
// harbour while the regulars and its people walk, and every frame asks each
// figure drawn: standing out of the cloud, is its picture over a shut bank and
// under the cloud? Standing in a shut bank, does its picture reach out of it?
// Either is a figure cut in half. And is anybody drawn over somebody standing in
// front of them, their pictures over each other? A figure lifted over the cloud
// alone was: BROCK, at his workshop's door, stood on the player's hair as he took
// his crate (the phone hunt, 10 Dec 2026). So with each count it also stands the
// player on the tile before the keeper waiting at the shore, as a hand-over does.
// A picture is written of the first of each, and of the first figure drawn whole
// over the cloud's edge instead.
//
//   node tools/playtest/cloudEdge.mjs <test-mode build url> <out dir> [--port=N] [--frames=400] [--device=iphone|...]
//
// `--device` is a `phone.mjs` device, emulated, so the pictures are what that
// phone shows - held upright, the harbour drawn twice over (`harbourZoom.ts`).
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const option = (name) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const port = option('port');
const frames = Number(option('frames') ?? 400);
const device = option('device') ? DEVICES[option('device')] : null;
if (!url || !out || (option('device') && !device)) {
  throw new Error('usage: cloudEdge.mjs <test-mode build url> <out dir> [--port=N] [--frames=400] [--device=iphone|...]');
}
const windowSize = device ? { width: device.width, height: device.height } : PIXEL_WINDOW;
const GAME = 'window.__escapeFromPalletTownGame__';
const SAVE = 'escape-from-pallet-town.save.v1';
const FIXTURE = JSON.parse(
  readFileSync(
    new URL('../../src/game/save/realSave.newcomer.fixture.json', import.meta.url),
    'utf8',
  ),
);
// The figures' band (`src/game/world/depths.ts`): under the cloud, which is at 2.64.
const FIGURES = 2;
const CANOPY = 2.5;
const failures = [];
const expectThat = (holds, what) => {
  console.log(`${holds ? 'ok  ' : 'FAIL'} ${what}`);
  if (!holds) failures.push(what);
};
mkdirSync(out, { recursive: true });

/** Every figure cut by the cloud this frame, as the page sees it. */
const CUT = `(() => {
  const b = ${GAME}.scene.getScene('base');
  if (b.place.room || b.cloud?.busy) return [];
  const shut = (x, y) => b.underCloud({ x, y });
  const cut = [];
  for (const o of b.children.list) {
    // Drawn over the cloud is whole; only the figures' band is under it.
    if (!o.visible || o.alpha === 0 || !(o.type === 'Sprite' || o.type === 'Image')) continue;
    if (!(o.depth >= ${FIGURES} && o.depth < ${CANOPY})) continue;
    const left = o.x - o.displayOriginX * Math.abs(o.scaleX);
    const top = o.y - o.displayOriginY * Math.abs(o.scaleY);
    const width = o.displayWidth, height = o.displayHeight;
    const stand = { x: Math.floor((left + width / 2) / 16), y: Math.round((o.depth - ${FIGURES}) * 1000) };
    let overCloud = false, overOpen = false;
    for (let y = Math.floor(top / 16); y <= Math.floor((top + height - 1) / 16); y += 1)
      for (let x = Math.floor(left / 16); x <= Math.floor((left + width - 1) / 16); x += 1)
        if (shut(x, y)) overCloud = true; else overOpen = true;
    const what = (o.texture?.key ?? '?') + ' at ' + stand.x + ',' + stand.y;
    if (shut(stand.x, stand.y) ? overOpen : overCloud) cut.push((shut(stand.x, stand.y) ? 'poking out of a shut bank: ' : 'cut by the bank beside it: ') + what);
  }
  return cut;
})()`;

/** Every figure drawn over somebody standing in front of them this frame, their pictures over each other. */
const OUT_OF_ORDER = `(() => {
  const b = ${GAME}.scene.getScene('base');
  if (b.place.room || b.cloud?.busy) return [];
  const lifted = b.wholeAtTheCloud ?? new Map();
  const figures = [];
  for (const o of b.children.list) {
    if (!o.visible || o.alpha === 0 || !(o.type === 'Sprite' || o.type === 'Image')) continue;
    // Where it sorts among the figures, lifted over the cloud or not.
    const was = lifted.get(o)?.was ?? o.depth;
    if (!(was >= ${FIGURES} && was < ${CANOPY})) continue;
    const left = o.x - o.displayOriginX * Math.abs(o.scaleX);
    const top = o.y - o.displayOriginY * Math.abs(o.scaleY);
    const width = o.displayWidth, height = o.displayHeight;
    const stand = { x: Math.floor((left + width / 2) / 16), y: Math.round((was - ${FIGURES}) * 1000) };
    // Buried in a shut bank, it is not seen to be drawn under anybody.
    if (b.underCloud(stand)) continue;
    figures.push({ was, drawn: o.depth, left, top, width, height, what: (o.texture?.key ?? '?') + ' at ' + stand.x + ',' + stand.y });
  }
  const wrong = [];
  for (const behind of figures)
    for (const front of figures)
      if (behind.was < front.was && behind.drawn > front.drawn &&
          behind.left < front.left + front.width && front.left < behind.left + behind.width &&
          behind.top < front.top + front.height && front.top < behind.top + behind.height)
        wrong.push(behind.what + ' over ' + front.what);
  return wrong;
})()`;

const browser = port
  ? attachBrowser(Number(port), { window: windowSize })
  : await launchBrowser({ window: windowSize });
try {
  const page = await browser.openPage(url);
  if (device) {
    await emulateDevice(page, device);
  }
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  for (const lifted of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const save = structuredClone(FIXTURE);
    save.raidProgress.cloudEarned = lifted;
    save.raidProgress.cloudLifted = lifted;
    await page.evaluate(
      `localStorage.clear(); localStorage.setItem('${SAVE}', ${JSON.stringify(JSON.stringify(save))})`,
    );
    await page.send('Page.reload', {});
    await page.waitFor(`${GAME}?.scene.isActive('title')`, {
      timeoutMs: 60_000,
      what: 'the title',
    });
    await sleep(600);
    await page.tap('Space');
    await page.waitFor(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, {
      timeoutMs: 60_000,
      what: 'the harbour',
    });
    await page.evaluate(`${GAME}.pauseLoop()`);
    const seen = new Set();
    const outOfOrder = new Set();
    let pictured = false;
    let pictureWhole = true;
    for (let frame = 0; frame < frames; frame += 1) {
      await page.evaluate(`${GAME}.stepFrames(1, 100)`);
      const cut = await page.evaluate(CUT);
      // And the first figure drawn whole over the cloud's edge, to show it.
      const whole = pictureWhole
        ? await page.evaluate(
            `(() => { const b = ${GAME}.scene.getScene('base'); const [o] = [...(b.wholeAtTheCloud?.keys() ?? [])]; return o ? { x: o.x, y: o.y } : null; })()`,
          )
        : null;
      if (whole) {
        await page.evaluate(
          `(() => { const c = ${GAME}.scene.getScene('base').cameras.main; c.stopFollow(); c.centerOn(${whole.x}, ${whole.y}); })()`,
        );
        await page.evaluate(`${GAME}.stepFrames(1, 100)`);
        await page.screenshot(join(out, `whole-${lifted}-banks-open.png`));
        await page.evaluate(
          `(() => { const b = ${GAME}.scene.getScene('base'); b.cameras.main.startFollow(b.player); })()`,
        );
        pictureWhole = false;
      }
      for (const each of cut) {
        if (!pictured) {
          const at = /at (\d+),(\d+)$/.exec(each);
          await page.evaluate(
            `(() => { const c = ${GAME}.scene.getScene('base').cameras.main; c.stopFollow(); c.centerOn(${at[1]} * 16 + 8, ${at[2]} * 16); })()`,
          );
          await page.evaluate(`${GAME}.stepFrames(1, 100)`);
          await page.screenshot(join(out, `cut-${lifted}-banks-open.png`));
          pictured = true;
        }
        seen.add(each.replace(/ at .*$/, '') + ' ' + each.replace(/^.* at /, '@'));
      }
      for (const each of await page.evaluate(OUT_OF_ORDER)) outOfOrder.add(each);
    }
    expectThat(
      seen.size === 0,
      `${lifted} banks open: nobody cut by the cloud over ${frames} frames${seen.size ? ` (${[...seen].slice(0, 4).join('; ')})` : ''}`,
    );
    // The player on the tile before the keeper at the shore, as the hand-over stands them.
    const before = await page.evaluate(
      `(() => { const b = ${GAME}.scene.getScene('base'); const k = b.shoreKeeper; if (!k) return null; const at = { x: k.mission.shore.x, y: k.mission.shore.y + 1 }; if (b.isBlocked(at)) return null; b.scene.restart({ savedGame: b.savedGame, at }); return at; })()`,
    );
    if (before) {
      await page.evaluate(`${GAME}.stepFrames(3, 100)`);
      await page.waitFor(`${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the harbour again' });
      for (let frame = 0; frame < 20; frame += 1) {
        await page.evaluate(`${GAME}.stepFrames(1, 100)`);
        for (const each of await page.evaluate(OUT_OF_ORDER)) outOfOrder.add(each);
      }
      await page.screenshot(join(out, `handover-${lifted}-banks-open.png`));
    }
    expectThat(
      outOfOrder.size === 0,
      `${lifted} banks open: nobody drawn over somebody in front of them, the player before the keeper at ${before ? `${before.x},${before.y}` : 'nowhere'} included${outOfOrder.size ? ` (${[...outOfOrder].slice(0, 4).join('; ')})` : ''}`,
    );
  }
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
