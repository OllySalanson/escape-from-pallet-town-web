// Picking things up on a phone: a beaten trainer's bag searched by touch,
// stepped off and back on to, and a pile on one tile - a Great Ball the full
// pack refused, and the Poke Ball put down to make room for it.
//
//   node tools/playtest/pickUp.mjs <test-mode build url> <out dir> [--device=portrait|landscape|small]
//
// The captain, 1 Dec 2026: the search's numbered rows could not be pressed on a
// phone, a bag stepped off and back on to offered nothing, and a pile picked
// itself up under the wrong picture. Everything after the deploy is touch: the
// d-pad is tapped to walk, OK and the rows are tapped where they are drawn.
// What a raid would take a fight to make - a trainer's bag, a Great Ball where
// the player stands, a pack filled to its last square - is laid on the raid the
// game is playing, through the scene's own session, as the fight and the pack
// would have laid it. Build with `VITE_EPTW_TEST_MODE=pixels` and serve it
// under its Pages path (`tools/playtest/README.md`); see `docs/screens/pick-up/`.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { LOGIC_WINDOW, launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !outDir) {
  throw new Error('usage: pickUp.mjs <test-mode build url> <out dir> [--device=portrait]');
}
const device = DEVICES[option('device') ?? 'portrait'];
mkdirSync(outDir, { recursive: true });
const WORLD = `${GAME}.scene.getScene('world')`;

const browser = await launchBrowser({ window: LOGIC_WINDOW });
const report = {};
try {
  const page = await browser.openPage('about:blank');
  // A phone from the first page, title and harbour included: a page made a
  // phone part-way through is not laid out as one that loaded on one.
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
  await deploy(page, base, { press, click, until, wait: sleep, starter: 'Charmander', level: '12', stash: ['potion:30', 'poke-ball:5'], pack: ['potion:4', 'poke-ball:1'] });
  await until(sceneIs('world'), 'the world');
  await sleep(800);

  // From here on it is played by touch.
  const shot = async (name) => {
    await sleep(400);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeScreenshot(join(outDir, `${name}.png`), data);
    console.log(`shot ${join(outDir, `${name}.png`)}`);
  };
  const centre = async (selector) =>
    page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
  const ok = async () => {
    const box = await centre('.tp-ok');
    await touchTap(page, box.x + box.w / 2, box.y + box.h / 2, 80);
    await sleep(300);
  };
  /** One step by the d-pad: a tap on the arm that points that way. */
  const step = async (direction) => {
    const pad = await centre('.tp-dpad');
    const third = pad.w / 3;
    const at = {
      up: [pad.x + pad.w / 2, pad.y + third / 2],
      down: [pad.x + pad.w / 2, pad.y + pad.h - third / 2],
      left: [pad.x + third / 2, pad.y + pad.h / 2],
      right: [pad.x + pad.w - third / 2, pad.y + pad.h / 2],
    }[direction];
    await touchTap(page, at[0], at[1], 120);
    await sleep(700);
  };
  const readAway = async () => {
    for (let guard = 0; guard < 12; guard += 1) {
      if (!(await page.evaluate(`${WORLD}.dialogBox.visible`))) return;
      await ok();
    }
  };
  const state = () =>
    page.evaluate(`(() => { const w = ${WORLD}; return { tile: w.currentTile, search: w.describeForTest().search ?? null, box: w.dialogBox.visible ? w.dialogBox.textObject.text : null, greatBalls: w.bag.count('great-ball'), pokeBalls: w.bag.count('poke-ball') }; })()`);
  /** Taps the search panel's row that names `word`, where the panel draws it. */
  const tapRow = async (word) => {
    const point = await page.evaluate(`(() => { const w = ${WORLD}; const p = w.searchPanel; const rect = p.occupied; if (!rect) return null;
      const index = w.describeForTest().search.rows.findIndex((row) => row.includes(${JSON.stringify(word)}));
      const texts = p.rowTexts; if (index < 0 || !texts[index]) return null; const t = texts[index];
      const box = w.game.canvas.getBoundingClientRect(); const sx = box.width / w.scale.width, sy = box.height / w.scale.height;
      return [box.left + (rect.x + rect.width / 2) * sx, box.top + (t.y + t.height / 2) * sy]; })()`);
    if (!point) throw new Error(`no row names ${word}`);
    await touchTap(page, point[0], point[1], 80);
    await sleep(500);
  };

  await readAway();
  // Two ways off the tile the player stands on, both open for two tiles, and
  // nothing on them: the bag goes one way, the Great Ball the other.
  const ways = await page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile;
    const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const free = (x, y) => !w.isBlocked({ x, y }) && !w.lootForCurrentMap().some((l) => l.position.x === x && l.position.y === y) && !w.poisHere().some((p) => p.position.x === x && p.position.y === y);
    return Object.entries(dirs).filter(([, [dx, dy]]) => free(s.x + dx, s.y + dy) && free(s.x + 2 * dx, s.y + 2 * dy)).map(([name]) => name); })()`);
  if (ways.length < 2) throw new Error(`only ${ways.length} open ways from the landing`);
  const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const [bagWay] = ways;
  const pileWay = ways.find((way) => way !== bagWay && way !== opposite[bagWay]) ?? ways[1];

  // 1. A beaten trainer's bag, one step away, searched by touch.
  await page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile; const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[${JSON.stringify(bagWay)}];
    (w.runSession.trainerBags ??= {})['bag:pick-up-hiker'] = { id: 'bag:pick-up-hiker', mapId: w.currentMap.id, position: { x: s.x + d[0], y: s.y + d[1] }, label: "HIKER'S BAG",
      reward: [{ itemId: 'great-ball', quantity: 1 }, { itemId: 'super-potion', quantity: 1 }, { itemId: 'antidote', quantity: 1 }], best: 'basic' };
    w.rebuildMapInPlace(); })()`);
  await sleep(500);
  await step(bagWay);
  await sleep(2500);
  report.bagOpened = await state();
  await shot('1-bag-searched');
  await tapRow('GREAT BALL');
  report.bagRowTapped = await state();
  await shot('2-row-tapped');

  // 2. Off the bag and back on to it.
  await step(opposite[bagWay]);
  report.offTheBag = await state();
  await step(bagWay);
  await sleep(1000);
  report.backOnTheBag = await state();
  await shot('3-back-on-the-bag');
  await step(opposite[bagWay]);
  await readAway();

  // 3. A Great Ball one step the other way, and a pack with no room left for it.
  await page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile; const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[${JSON.stringify(pileWay)}];
    w.runSession.plan.loot[w.currentMap.id].push({ id: 'pick-up-great-ball', position: { x: s.x + d[0], y: s.y + d[1] }, itemId: 'great-ball', quantity: 1 });
    while (w.bag.add('potion', 1)) {}
    w.rebuildMapInPlace(); })()`);
  await sleep(500);
  await step(pileWay);
  await sleep(600);
  report.refused = await state();
  await shot('4-no-room');
  await readAway();
  // Room made the way the pack makes it: the Poke Ball out of the pack and on
  // to the ground where the player stands (`WorldScene.putDownHere`).
  await page.evaluate(`(() => { const w = ${WORLD}; w.bag.remove('poke-ball', 1); w.putDownHere('poke-ball', 1); })()`);
  await sleep(1000);
  report.pileUnderfoot = await state();
  await shot('5-pile-underfoot');
  if (report.pileUnderfoot.search) {
    await tapRow('GREAT BALL');
  } else {
    // Before: OK takes what is underfoot.
    await ok();
  }
  report.pileTaken = await state();
  await shot('6-pile-taken');
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
