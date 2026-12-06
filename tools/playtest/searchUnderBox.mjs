// A search open when somebody speaks: mission 1's VILLAGE PUMP was open when
// BLUE came round the corner, and on a 390x844 iPhone his line's box was laid
// over the search panel with the panel's right edge still showing past it -
// "K] ALL" and "VE", a box sticking out of a box (the phone hunt, 6 Dec 2026).
//
//   node tools/playtest/searchUnderBox.mjs <test-mode build url> <out dir> [--device=iphone|portrait|narrow|landscape|desktop] [--port=N]
//
// It deploys a new raid, lays a beaten trainer's bag beside the player, walks
// onto it to search it, then has a line said in the dialogue box, as a
// hunter's arrival does, and photographs both. It fails if any of the search
// panel is drawn while the box is up and the two overlap, and if the panel is
// not back in its seat, unmoved, once the line is read. Build with
// `VITE_EPTW_TEST_MODE=pixels`; see `docs/screens/search-under-box/`.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { LOGIC_WINDOW, attachBrowser, launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !outDir) {
  throw new Error('usage: searchUnderBox.mjs <test-mode build url> <out dir> [--device=iphone|portrait|narrow|landscape|desktop] [--port=N]');
}
const device = DEVICES[option('device') ?? 'iphone'];
if (!device) {
  throw new Error(`unknown device ${option('device')}`);
}
mkdirSync(outDir, { recursive: true });
const WORLD = `${GAME}.scene.getScene('world')`;

const browser = option('port') ? attachBrowser(Number(option('port')), { window: LOGIC_WINDOW }) : await launchBrowser({ window: LOGIC_WINDOW });
let failed = false;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  failed ||= !ok;
};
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
  /** OK on the pad on a phone, which keeps it in touch play; SPACE on a keyboard. */
  const ok = async () => {
    if (device.touch) {
      const at = await page.evaluate(`(() => { const b = [...document.querySelectorAll('.tp-button, button')].find((each) => each.innerText.trim() === 'OK').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
      await touchTap(page, at[0], at[1], 80);
    } else {
      await press('Space');
    }
    await sleep(300);
  };
  const readAway = async () => {
    for (let guard = 0; guard < 12; guard += 1) {
      if (!(await page.evaluate(`${WORLD}.dialogBox.visible`))) return;
      await ok();
    }
  };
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
      await press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[way], 120);
    }
    await sleep(900);
  };
  /** The panel as drawn, and the box over it: whether any of the panel is on screen, and where both stand. */
  const layout = () =>
    page.evaluate(`(() => { const w = ${WORLD}; const p = w.searchPanel;
      return { panel: p.occupied, frameShown: p.frame.visible, rowsShown: p.rowTexts.some((t) => t.line?.container.visible),
        box: w.dialogBox.visible ? (({ x, y, width, height }) => ({ x, y, width, height }))(w.dialogBox.getBounds()) : null }; })()`);
  const overlapping = (a, b) => Boolean(a && b) && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  await readAway();
  const way = await page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile;
    const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const free = (x, y) => !w.isBlocked({ x, y }) && !w.lootForCurrentMap().some((l) => l.position.x === x && l.position.y === y) && !w.poisHere().some((p) => p.position.x === x && p.position.y === y);
    return Object.keys(dirs).find((name) => free(s.x + dirs[name][0], s.y + dirs[name][1])); })()`);
  await page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile; const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[${JSON.stringify(way)}];
    (w.runSession.trainerBags ??= {})['bag:under-box'] = { id: 'bag:under-box', mapId: w.currentMap.id, position: { x: s.x + d[0], y: s.y + d[1] }, label: 'VILLAGE PUMP',
      reward: [{ itemId: 'potion', quantity: 2 }], best: null };
    w.rebuildMapInPlace(); })()`);
  await sleep(500);
  await step(way);
  await until(`${WORLD}.describeForTest().search?.footer?.some((line) => line.includes('TAKE') || line.includes('TAP'))`, 'the search', 100);
  await sleep(4000);
  const before = await layout();
  console.log('search open:', JSON.stringify(before));
  await shot('1-search-open');

  await page.evaluate(`${WORLD}.dialogBox.showMessages(['BLUE: "Whatever you found, loser, it\\'s mine!"'])`);
  await sleep(1500);
  const under = await layout();
  console.log('a line said:', JSON.stringify(under));
  await shot('2-a-line-said');
  const drawn = under.frameShown || under.rowsShown;
  check(overlapping(before.panel, under.box), 'the line\'s box stands over the search\'s seat (or there is nothing to judge)');
  check(!drawn, 'no part of the search is drawn beside the box while the line is up');

  await readAway();
  await sleep(600);
  const after = await layout();
  console.log('line read:', JSON.stringify(after));
  await shot('3-line-read');
  check(after.frameShown && JSON.stringify(after.panel) === JSON.stringify(before.panel), 'the search is back in its own seat once the line is read');
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
