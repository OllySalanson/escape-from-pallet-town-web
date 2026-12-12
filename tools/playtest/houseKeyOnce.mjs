// THE BOLTHOLE's one key, drawn once (`BaseScene.firstLookRoundTheHouse`):
// a new game walks into the house and finds `[H] DECORATE` alone drawn along
// the foot on the mat and off it, walks out, walks back in, and finds it on the
// controls bar alone. Photographs each step. Run with EXPECT_DRAWN=1 to fail
// loudly when that is not so.
//
//   node tools/playtest/houseKeyOnce.mjs <url> <out dir> [--window=1280x720] [--phone]
//
// `--phone` plays a phone held upright (`phone.mjs`'s `portrait`), with a tap
// on the player before each picture so the touch pad is up and the line says
// the pad's words; there the tray's DECORATE key is the showing and nothing
// is drawn.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = args.includes('--phone');
const device = DEVICES.portrait;
const [width, height] = phone ? [device.width, device.height] : (option('window') ?? '1280x720').split('x').map(Number);
mkdirSync(out, { recursive: true });

const BASE = `${GAME}.scene.getScene('base')`;
const state = () =>
  `(() => { const b = ${BASE}; const live = b && b.sys.isActive() && b.ready && !b.leaving;
    return { live: !!live, room: live && b.room ? b.room.id : null, tile: live ? b.currentTile : null,
      said: live ? b.momentLine : null, drawn: live ? b.hintShown : null,
      dialog: live && b.dialogBox.visible ? b.dialogBox.textObject.text : null }; })()`;

const firstStep = (goals) => `(() => { const b = ${BASE}; if (!b.sys.isActive() || !b.ready || b.leaving || b.targetTile) return null;
  const goals = ${JSON.stringify(goals)}; const c = b.collision, H = c.length, W = c[0].length, s = b.currentTile, idx = (x, y) => y * W + x;
  const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
  if (at(s.x, s.y)) return 'here';
  const prev = new Map([[idx(s.x, s.y), null]]); const q = [[s.x, s.y]]; let found = null;
  while (q.length) { const [x, y] = q.shift(); if (at(x, y)) { found = [x, y]; break; }
    for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(idx(nx, ny)) || (!at(nx, ny) && b.isBlocked({ x: nx, y: ny }))) continue;
      prev.set(idx(nx, ny), [x, y, k]); q.push([nx, ny]); } }
  if (!found) return 'unreachable';
  let cur = found, key = null; for (;;) { const p = prev.get(idx(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; } return key; })()`;

/** Where on the page the player stands, for a finger. */
const playerOnPage = `(() => { const b = ${BASE}; const cam = b.cameras.main; const r = b.game.canvas.getBoundingClientRect();
  const sx = r.width / b.scale.width, sy = r.height / b.scale.height, t = b.currentTile;
  return [r.left + ((t.x * 16 + 8 - cam.worldView.x) * cam.zoom) * sx, r.top + ((t.y * 16 + 8 - cam.worldView.y) * cam.zoom) * sy]; })()`;

const fail = (message) => {
  throw new Error(message);
};

const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage(null);
  if (phone) await emulateDevice(page, device);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  const press = async (code) => {
    await page.tap(code);
    await sleep(220);
  };
  const now = () => page.evaluate(state());
  const settle = async (what, test) => {
    await page.waitFor(`(() => { const s = ${state()}; return s.live && (${test}); })()`, { what, timeoutMs: 60_000 });
    await sleep(500);
    return now();
  };
  const walkTo = async (goals, done) => {
    for (let guard = 0; guard < 160; guard += 1) {
      if (await done()) return;
      const key = await page.evaluate(firstStep(goals));
      if (key === 'here') return;
      if (key === 'unreachable') fail(`nothing reaches ${JSON.stringify(goals)} from ${JSON.stringify(await now())}`);
      if (key) await press(key);
      else await sleep(150);
    }
    fail(`gave up walking to ${JSON.stringify(goals)}`);
  };
  const shot = async (name) => {
    if (phone) {
      // A key press takes a phone out of touch play: a finger on the player puts the pad back.
      const [x, y] = await page.evaluate(playerOnPage);
      await touchTap(page, x, y);
      await sleep(600);
    }
    await page.screenshot(`${out}/${name}.png`);
    const s = await now();
    console.log(`${name}: said ${JSON.stringify(s.said)}, drawn ${JSON.stringify(s.drawn)}`);
    return s;
  };

  // A new game, with a name already given so the house lets the player in.
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await press('Space');
  await page.waitFor(sceneIs('base'), { timeoutMs: 60_000 });
  await page.waitFor(`${BASE}?.takeStarterForDriver?.("bulbasaur") === true`, { timeoutMs: 60_000 });
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  await page.evaluate(`localStorage.setItem('escape-from-pallet-town.player.name', 'OLLY')`);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await press('Space');
  await page.waitFor(sceneIs('base'), { timeoutMs: 60_000 });
  await settle('the yard', 's.room === null');

  const enter = async () => {
    const door = await page.evaluate(`${BASE}.doors.find((d) => d.id === 'bolthole')`);
    await walkTo(door.tiles, async () => (await now()).room === 'bolthole');
    return settle('inside THE BOLTHOLE', "s.room === 'bolthole'");
  };

  await enter();
  const onMat = await shot('1-first-visit-on-the-mat');
  await press('ArrowUp');
  await settle('off the mat', 's.tile && s.tile.y < 8');
  const offMat = await shot('2-first-visit-off-the-mat');
  const firstDrawn = [onMat, offMat].map((s) => s.drawn ?? '');
  console.log(`first visit drawn: ${JSON.stringify(firstDrawn)}`);

  await press('ArrowDown');
  await press('ArrowDown');
  await settle('back in the yard', 's.room === null');
  await enter();
  await press('ArrowUp');
  await settle('off the mat again', 's.tile && s.tile.y < 8');
  const again = await shot('3-second-visit');
  console.log(`second visit drawn: ${JSON.stringify(again.drawn)}`);
  // The house's key alone on a first visit, and nothing after; on a phone the
  // tray's DECORATE key is the showing, so nothing is drawn at all.
  if (process.env.EXPECT_DRAWN === '1') {
    const first = phone ? '' : '[H] DECORATE';
    if (!firstDrawn.every((line) => line === first)) fail(`the first visit drew ${JSON.stringify(firstDrawn)}, not ${JSON.stringify(first)}`);
    if ((again.drawn ?? '') !== '') fail(`the second visit still draws ${JSON.stringify(again.drawn)}`);
  }
} finally {
  await browser.close();
}
