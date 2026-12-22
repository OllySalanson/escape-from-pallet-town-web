// The pack opened to make room for something, with what it is in sight: "The
// pack opens on top of the list you are making room for" (a player of many
// hours, 22 Dec 2026).
//
//   node tools/playtest/packOverFinds.mjs <test-mode build url> <out dir> [after|before] [--device=laptop|portrait|small]
//
// It deploys with the pack full, lays a bag of three finds beside the player,
// steps onto it, and is refused the first for room. Then it opens the pack: the
// three have to be on it with the refused one dark, one thing put down has to
// light it, and one press - ENTER, a drag with the mouse, or a tap on a phone -
// has to take it with the pack still open. `before` stops at the pack opened.
// Build with `VITE_EPTW_TEST_MODE=pixels`; see `docs/screens/pack-over-finds/`.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, outDir, side = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const deviceName = args.find((arg) => arg.startsWith('--device='))?.slice(9) ?? 'laptop';
const device = deviceName === 'laptop' ? { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false } : DEVICES[deviceName];
if (!base || !outDir || !device) {
  throw new Error('usage: packOverFinds.mjs <test-mode build url> <out dir> [after|before] [--device=laptop|portrait|small]');
}
mkdirSync(outDir, { recursive: true });
const WORLD = `${GAME}.scene.getScene('world')`;
const BAG = `${GAME}.scene.getScene('bag')`;

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
let failed = false;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${deviceName}: ${what}`);
  failed ||= !ok;
};
try {
  const page = await browser.openPage('about:blank');
  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: base });
  const until = async (expression, what = expression, tries = 900) => {
    for (let guard = 0; guard < tries; guard += 1) {
      if (await page.evaluate(expression)) return;
      await sleep(100);
    }
    await shot('stuck');
    throw new Error(`never saw ${what}`);
  };
  const shot = async (name) => {
    await sleep(500);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeScreenshot(join(outDir, `${deviceName}-${side}-${name}.png`), data);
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
  await deploy(page, base, { press, click, until, wait: sleep, starter: 'Charmander', level: '12', stash: ['potion:30', 'antidote:12', 'poke-ball:12'], pack: ['potion:9', 'antidote:4', 'poke-ball:5'] });
  await until(sceneIs('world'), 'the world');
  await sleep(1000);

  /** The middle of the first thing on the page that matches and is on show. */
  const middleOf = (selector) =>
    page.evaluate(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(selector)})].find((each) => each.offsetParent !== null); const r = e?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height] : null; })()`);
  const tap = async (selector) => {
    const at = await middleOf(selector);
    if (!at) throw new Error(`nothing to tap at ${selector}`);
    await touchTap(page, at[0], at[1], 80);
    await sleep(400);
  };
  // A driver's key takes a phone out of touch play, so a phone is played on its pad.
  const key = async (code) => {
    if (device.touch) await tap(`.touch-pad [data-key="${code}"]`);
    else await press(code);
    await sleep(400);
  };
  for (let guard = 0; guard < 12 && (await page.evaluate(`${WORLD}.dialogBox.visible`)); guard += 1) {
    await key('Space');
  }
  const way = await page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile;
    const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const free = (x, y) => !w.isBlocked({ x, y }) && !w.lootForCurrentMap().some((l) => l.position.x === x && l.position.y === y) && !w.poisHere().some((p) => p.position.x === x && p.position.y === y);
    const name = Object.keys(dirs).find((each) => free(s.x + dirs[each][0], s.y + dirs[each][1])); const d = dirs[name];
    (w.runSession.trainerBags ??= {})['bag:over-finds'] = { id: 'bag:over-finds', mapId: w.currentMap.id, position: { x: s.x + d[0], y: s.y + d[1] }, label: "MEOWTH'S HOARD",
      reward: [{ itemId: 'great-ball', quantity: 2 }, { itemId: 'tm40-aerial-ace', quantity: 1 }, { itemId: 'cable-coil', quantity: 1 }], best: null };
    w.rebuildMapInPlace(); return name; })()`);
  await sleep(500);
  if (device.touch) {
    const pad = await page.evaluate(`(() => { const b = document.querySelector('.tp-dpad').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
    const third = pad.w / 3;
    const at = { ArrowUp: [pad.x + pad.w / 2, pad.y + third / 2], ArrowDown: [pad.x + pad.w / 2, pad.y + pad.h - third / 2], ArrowLeft: [pad.x + third / 2, pad.y + pad.h / 2], ArrowRight: [pad.x + pad.w - third / 2, pad.y + pad.h / 2] }[way];
    await touchTap(page, at[0], at[1], 120);
  } else {
    await press(way, 120);
  }
  await until(`${WORLD}.describeForTest().search?.rows?.length === 3 && !${WORLD}.describeForTest().search.rows.some((row) => /SEARCHING|\\?\\?\\?/.test(row))`, 'all three finds', 300);
  await shot('1-the-list');
  await key('Space');
  await until(`${WORLD}.search?.said !== null`, 'the refusal', 60);
  await shot('2-no-room');

  await key('KeyB');
  await until(sceneIs('bag'), 'the pack');
  await sleep(700);
  await shot('3-the-pack');
  if (side === 'before') {
    process.exitCode = 0;
  } else {
    const tiles = () => page.evaluate(`[...document.querySelectorAll('[data-take]')].map((b) => ({ row: b.dataset.take, dark: b.classList.contains('no-room'), at: (({ left, top, right, bottom, width, height }) => ({ left, top, right, bottom, width, height }))(b.getBoundingClientRect()) }))`);
    const held = (id) => page.evaluate(`${WORLD}.bag.count('${id}')`);
    const opened = await tiles();
    check(opened.length === 3, `the three finds are on the pack (${opened.length})`);
    check(opened[0]?.dark === true, 'the one refused is dark');
    check(opened.every(({ at }) => at.left >= 0 && at.top >= 0 && at.right <= device.width && at.bottom <= device.height), 'all three are on the glass');
    if (device.touch) check(opened.every(({ at }) => at.width >= 43.5 && at.height >= 43.5), `and a fingertip big (${opened.map(({ at }) => `${Math.round(at.width)}x${Math.round(at.height)}`).join(' ')})`);

    const before = await held('potion');
    if (device.touch) {
      // The Potion has the cursor as it opens, so its own DROP ONE is on show.
      await tap('[data-drop="potion"]');
    } else {
      await press('KeyX');
      await sleep(500);
    }
    check((await held('potion')) + (await held('antidote')) + (await held('poke-ball')) === 17 && before === 9, 'one thing is put down');
    const lit = await tiles();
    check(lit.length >= 3 && lit[0]?.dark === false, 'and what it made room for lights up');
    await shot('4-room-made');

    if (device.touch) {
      await tap('[data-take="0"]');
    } else {
      const from = await middleOf('[data-take="0"]');
      const to = await middleOf('.pack-window .px-grid');
      const mouse = (type, x, y) => page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
      await mouse('mousePressed', from[0], from[1]);
      for (let part = 1; part <= 8; part += 1) {
        await mouse('mouseMoved', from[0] + ((to[0] - from[0]) * part) / 8, from[1] + ((to[1] - from[1]) * part) / 8);
        await sleep(30);
      }
      await shot('5-carried');
      await mouse('mouseReleased', to[0], to[1]);
      await sleep(400);
    }
    check((await held('great-ball')) === 1, 'one press takes as many as go in');
    check(await page.evaluate(sceneIs('bag')), 'with the pack still open for the next');
    await shot('6-taken');
    // The last of it by ENTER, or a tap: put enough down, take each, and the pack shuts on the last.
    for (let guard = 0; guard < 40 && (await page.evaluate(sceneIs('bag'))); guard += 1) {
      const next = (await tiles()).find(({ dark, row }) => !dark && Number(row) < 3);
      if (next) {
        if (device.touch) {
          await tap(`[data-take="${next.row}"]`);
        } else {
          await page.evaluate(`document.querySelector('[data-take="${next.row}"]').focus()`);
          await press('Enter');
          await sleep(400);
        }
      } else {
        if (device.touch) {
          // Whichever carried thing is described has its own DROP ONE.
          await tap('[data-drop]');
        } else {
          const item = await page.evaluate(`['potion', 'antidote', 'poke-ball'].find((id) => ${BAG}.bag.count(id) > 0)`);
          await page.evaluate(`document.querySelector('[data-item="${item}"]').focus()`);
          await press('KeyX');
          await sleep(400);
        }
      }
    }
    check((await held('great-ball')) === 2 && (await held('tm40-aerial-ace')) === 1 && (await held('cable-coil')) === 1, 'all three finds are in the pack');
    check(await page.evaluate(sceneIs('world')), 'and the raid goes on by itself');
    await sleep(700);
    await shot('7-back');
  }
  await page.close();
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
