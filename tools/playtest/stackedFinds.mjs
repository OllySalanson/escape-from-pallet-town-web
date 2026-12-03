// Two of one thing in a search: a beaten trainer's bag whose rare find is a
// pair of Lockpicks, and two Repels lying on one tile with a Potion.
//
//   node tools/playtest/stackedFinds.mjs <test-mode build url> <out dir> [--device=desktop|portrait] [--port=N]
//
// The captain, 3 Dec 2026: "there's often like a repel, a rare find, and then
// another repel right afterwards". A search listed a thing once per unit, so a
// pair found as the prize read LOCKPICK - RARE FIND and then a plain LOCKPICK.
// Now a thing is one row, LOCKPICK x2 - RARE FIND, and its key - or, on a
// phone, its tap - takes both. This lays the bag and the pile on the raid the
// game is playing, through the scene's own session as a fight and the pack
// would have laid them, searches each, takes the row, and prints what the
// panel said and what the pack holds after. `--port` drives a browser somebody
// else started (`attachBrowser`). Build with `VITE_EPTW_TEST_MODE=pixels` and
// serve it under its Pages path; see `docs/screens/stacked-finds/`.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { LOGIC_WINDOW, attachBrowser, launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !outDir) {
  throw new Error('usage: stackedFinds.mjs <test-mode build url> <out dir> [--device=desktop|portrait] [--port=N]');
}
const device = DEVICES[option('device') ?? 'desktop'];
mkdirSync(outDir, { recursive: true });
const WORLD = `${GAME}.scene.getScene('world')`;

const browser = option('port') ? attachBrowser(Number(option('port')), { window: LOGIC_WINDOW }) : await launchBrowser({ window: LOGIC_WINDOW });
const report = {};
try {
  const page = await browser.openPage('about:blank');
  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: base });
  const until = async (expression, what = expression, tries = 600) => {
    for (let guard = 0; guard < tries; guard += 1) {
      if (await page.evaluate(expression)) return;
      await sleep(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    await sleep(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await sleep(350);
  };
  await deploy(page, base, { press, click, until, wait: sleep, starter: 'Charmander', level: '12', stash: ['potion:30', 'poke-ball:5'], pack: ['potion:2'] });
  await until(sceneIs('world'), 'the world');
  await sleep(800);

  const shot = async (name) => {
    await sleep(400);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeScreenshot(join(outDir, `${name}.png`), data);
    console.log(`shot ${join(outDir, `${name}.png`)}`);
  };
  const state = () =>
    page.evaluate(`(() => { const w = ${WORLD}; return { search: w.describeForTest().search ?? null, lockpicks: w.bag.count('lockpick'), repels: w.bag.count('repel') }; })()`);
  const readAway = async () => {
    for (let guard = 0; guard < 12; guard += 1) {
      if (!(await page.evaluate(`${WORLD}.dialogBox.visible`))) return;
      await press('Space');
      await sleep(300);
    }
  };
  /** Takes the row that names `word`: its number key on a keyboard, a tap where it is drawn on a phone. */
  const takeRow = async (word) => {
    const index = await page.evaluate(`${WORLD}.describeForTest().search.rows.findIndex((row) => row.includes(${JSON.stringify(word)}))`);
    if (index < 0) throw new Error(`no row names ${word}`);
    if (device.touch) {
      const point = await page.evaluate(`(() => { const w = ${WORLD}; const p = w.searchPanel; const rect = p.occupied; const t = p.rowTexts[${index}];
        const box = w.game.canvas.getBoundingClientRect(); const sx = box.width / w.scale.width, sy = box.height / w.scale.height;
        return [box.left + (rect.x + rect.width / 2) * sx, box.top + (t.y + t.height / 2) * sy]; })()`);
      await touchTap(page, point[0], point[1], 80);
    } else {
      await press(`Digit${index + 1}`);
    }
    await sleep(500);
  };
  /** A tile beside the player with nothing on it, and the way to it. */
  const freeWay = () =>
    page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile;
      const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      const free = (x, y) => !w.isBlocked({ x, y }) && !w.lootForCurrentMap().some((l) => l.position.x === x && l.position.y === y) && !w.poisHere().some((p) => p.position.x === x && p.position.y === y);
      return Object.keys(dirs).find((name) => free(s.x + dirs[name][0], s.y + dirs[name][1])); })()`);
  const ARROW = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
  /** One step: an arrow on a keyboard, the d-pad's arm on a phone, which keeps the phone in touch play. */
  const step = async (way) => {
    if (device.touch) {
      const pad = await page.evaluate(`(() => { const b = document.querySelector('.tp-dpad').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
      const third = pad.w / 3;
      const at = {
        up: [pad.x + pad.w / 2, pad.y + third / 2],
        down: [pad.x + pad.w / 2, pad.y + pad.h - third / 2],
        left: [pad.x + third / 2, pad.y + pad.h / 2],
        right: [pad.x + pad.w - third / 2, pad.y + pad.h / 2],
      }[way];
      await touchTap(page, at[0], at[1], 120);
    } else {
      await press(ARROW[way], 120);
    }
    await sleep(900);
  };

  await readAway();
  // 1. A ledger man's bag one step away: a Linen Roll, and two Lockpicks as its rare find.
  const bagWay = await freeWay();
  await page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile; const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[${JSON.stringify(bagWay)}];
    (w.runSession.trainerBags ??= {})['bag:stacked-ledger'] = { id: 'bag:stacked-ledger', mapId: w.currentMap.id, position: { x: s.x + d[0], y: s.y + d[1] }, label: "RATES MAN ODD'S LEDGER",
      reward: [{ itemId: 'linen-roll', quantity: 1 }, { itemId: 'lockpick', quantity: 2, find: 'rare' }], best: 'rare' };
    w.rebuildMapInPlace(); })()`);
  await sleep(500);
  await step(bagWay);
  // The whole bag come to light: the lid, a Linen Roll and two Lockpicks.
  await until(`${WORLD}.describeForTest().search?.footer?.some((line) => line.includes('TAKE') || line.includes('TAP'))`, 'the search', 100);
  await sleep(4000);
  report.bagSearched = await state();
  await shot('1-bag-searched');
  await takeRow('LOCKPICK');
  report.bagRowTaken = await state();
  await shot('2-bag-row-taken');
  await step(OPPOSITE[bagWay]);
  await readAway();

  // 2. Two Repels and a Potion lying on one tile beside the player.
  const pileWay = await freeWay();
  await page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile; const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[${JSON.stringify(pileWay)}];
    const at = { x: s.x + d[0], y: s.y + d[1] };
    w.runSession.plan.loot[w.currentMap.id].push(
      { id: 'stacked-repel-a', position: at, itemId: 'repel', quantity: 1 },
      { id: 'stacked-potion', position: at, itemId: 'potion', quantity: 1 },
      { id: 'stacked-repel-b', position: at, itemId: 'repel', quantity: 1 });
    w.rebuildMapInPlace(); })()`);
  await sleep(500);
  await step(pileWay);
  await sleep(600);
  report.pileOpened = await state();
  await shot('3-pile');
  await takeRow('REPEL');
  report.pileRowTaken = await state();
  await shot('4-pile-row-taken');
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
