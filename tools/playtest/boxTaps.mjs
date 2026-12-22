// Tapping through what somebody says ends there: the tap just past the last box
// is not a walk. Jess tapped twice to shut a box and walked off (the new-phone
// testers, 22 Dec 2026).
//
//   node tools/playtest/boxTaps.mjs <test-mode pixels build url> <out dir> [--device=iphone|iphone-landscape|small|...] [--before]
//
// By a finger alone, in THE GREAT LIBRARY, at a question in OAK's lab and in a
// raid's POKéMON CENTER: reads somebody to the end on one spot of open floor,
// taps that spot once more at the same pace and wants the player where they
// were; then taps the same spot a moment later and wants them walking to it.
// `--before` only prints and photographs.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const device = DEVICES[option('device') ?? 'iphone'];
if (!base || !out || !device) throw new Error('usage: boxTaps.mjs <test-mode pixels build url> <out dir> [--device=iphone] [--before]');
mkdirSync(out, { recursive: true });
const before = args.includes('--before');
const FRAME_MS = 50;
/** From one tap of the run to the next: somebody who only wants the words gone. */
const PACE_MS = 250;
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
let bad = 0;
/** What was on the screen when it could go no further, once there is a screen. */
let stopped = async () => undefined;
try {
  const page = await browser.openPage('about:blank');
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what, tries = 500) => {
    for (let i = 0; i < tries; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const scene = (key, expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('${key}'); return ${expression}; })()`);
  const title = async () => {
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  /** A finger down on one frame and up on the next: 100ms of the game's clock. */
  const tap = async ([x, y]) => {
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await step(1);
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await step(1);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const shoot = async (name) => {
    await step(1);
    await page.screenshot(`${out}/${name}.png`);
  };
  const say = (ok, line) => {
    if (!ok) bad += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`);
  };
  /** Where the screen draws the middle of a tile, in CSS pixels. */
  const cssOf = (key, tile) =>
    scene(key, `(() => { const cam = b.cameras.main; const rect = b.game.canvas.getBoundingClientRect();
      const at = (x, y) => { const p = cam.getWorldPoint(x, y); return { x: p.x, y: p.y }; };
      const o = at(0, 0), ux = at(1, 0).x - o.x, vy = at(0, 1).y - o.y;
      return [rect.left + ((${tile.x} * 16 + 8 - o.x) / ux) * rect.width / b.scale.width, rect.top + ((${tile.y} * 16 + 8 - o.y) / vy) * rect.height / b.scale.height]; })()`);
  const standing = (key) => scene(key, `({ ...b.currentTile })`);
  const talking = (key) => scene(key, `Boolean(b.dialogBox?.visible || b.boxQuestion)`);
  const still = async (key) => {
    for (let i = 0; i < 100 && (await scene(key, `Boolean(b.walkPlan || b.tappedWalk || b.targetTile)`)); i += 1) await wait(100);
    await wait(400);
  };
  const same = (a, b) => a.x === b.x && a.y === b.y;
  /** Everything the place says unasked, read by keys, and the game put back in a finger's hands. */
  const quiet = async (key) => {
    await wait(1200);
    for (let i = 0; i < 60 && (await talking(key)); i += 1) await press((await scene(key, `Boolean(b.boxQuestion)`)) ? 'Escape' : 'Space');
    await emulateDevice(page, device);
    // The first touch after a key puts the game back in touch play: one on the pad's own empty corner.
    await tap([4, 4]);
    await wait(500);
  };
  /** Open floor two or so tiles from the player, where a thumb would come down. */
  const floorBeside = (key) =>
    scene(key, `(() => { const { x, y } = b.currentTile; const near = [[2, 1], [2, 0], [-2, 1], [-2, 0], [0, 2], [2, -1], [1, 2], [-1, 2], [3, 0]]
      .map(([dx, dy]) => ({ x: x + dx, y: y + dy })); return near.find((tile) => !b.isBlocked(tile)) ?? null; })()`);

  /** Reads whoever is talking to the end on one spot, once more for luck, and then means it. */
  const readThrough = async (key, name) => {
    await shoot(`${name}-reading`);
    const floor = await floorBeside(key);
    const at = await cssOf(key, floor);
    let taps = 0;
    while ((await talking(key)) && taps < 40) {
      await tap(at);
      taps += 1;
      if (await talking(key)) await wait(PACE_MS - 100);
    }
    const from = await standing(key);
    await wait(PACE_MS - 100);
    await tap(at);
    await shoot(`${name}-one-tap-more`);
    await still(key);
    await shoot(`${name}-after`);
    const to = await standing(key);
    say(same(from, to) && !(await talking(key)), `${name}: ${taps} taps shut the box, and one more on the same spot ${same(from, to) ? 'left them where they were' : `walked them from ${JSON.stringify(from)} to ${JSON.stringify(to)}`}`);
    await wait(1000);
    const goal = same(await standing(key), floor) ? await floorBeside(key) : floor;
    await tap(await cssOf(key, goal));
    await still(key);
    say(same(await standing(key), goal), `${name}: a tap there a moment later walks to ${JSON.stringify(goal)}`);
  };

  const roomOpen = (id) => `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready && ${GAME}.scene.getScene('base').place.room?.room.id === '${id}'`;
  const enter = async (id, at) => {
    await scene('base', `(b.scene.start('base', { savedGame: b.savedGame, room: '${id}', ${at ? `at: ${JSON.stringify(at)}, facing: 'up'` : 'throughDoor: true'} }), true)`);
    await until(roomOpen(id), id);
    await quiet('base');
  };

  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: url.href });
  await title();
  stopped = () => page.screenshot(`${out}/stopped.png`);
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'JESS'); })()`);
  await page.send('Page.reload', {});
  await title();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'the partner');
  await wait(500);
  // Two raids in, so the hall's first lesson is over, with a fossil for OAK's machine to ask about.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 2, extracted: 2, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.stash.items['helix-fossil'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await page.send('Page.navigate', { url: 'about:blank' });
  await page.send('Page.navigate', { url: url.href });
  await title();
  await press('Space');
  await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`, 'the harbour, continued');

  // The golden book on its plinth, which has a few lines to read.
  await enter('great-library');
  await tap(await cssOf('base', await scene('base', `b.place.room.things.map((thing) => thing.tiles[0]).find((tile) => tile.x === 7 && tile.y === 6) ?? b.place.room.things[0].tiles[0]`)));
  await still('base');
  await readThrough('base', 'library');

  // NOT NOW leaves nothing on the screen, and neither the tap nor the one after it asks for the ground under it.
  // Stood near the machine: on a small phone it is off the top of the picture from the mat.
  await enter('oaks-lab', { x: 4, y: 7 });
  const machine = await scene('base', `b.place.room.things.find((thing) => thing.does === 'fossil').tiles[0]`);
  await tap(await cssOf('base', machine));
  await still('base');
  for (let i = 0; i < 40 && (await scene('base', `b.dialogBox.visible && !b.boxQuestion`)); i += 1) {
    await tap(await cssOf('base', machine));
    await wait(600);
  }
  const notNow = await scene('base', `(() => { const rects = b.boxQuestion?.prompt.rects; if (!rects) return null; const r = rects[rects.length - 1]; const c = b.game.canvas.getBoundingClientRect();
    return [c.left + (r.x + r.width / 2) * c.width / b.scale.width, c.top + (r.y + r.height / 2) * c.height / b.scale.height]; })()`);
  if (!notNow) throw new Error('the fossil machine asked nothing');
  await wait(900);
  await shoot('question');
  const asked = await standing('base');
  await scene('base', `(() => { window.__heard = []; const was = b.walkToGround.bind(b); b.walkToGround = (tile) => { window.__heard.push(tile); return was(tile); }; return true; })()`);
  await tap(notNow);
  await shoot('question-not-now');
  await wait(PACE_MS - 100);
  await tap(notNow);
  await still('base');
  await shoot('question-after');
  const heard = await page.evaluate('window.__heard');
  say(heard.length === 0 && same(asked, await standing('base')), `question: two taps on NOT NOW ${heard.length === 0 ? 'asked nothing of the floor' : `asked the floor under it for a walk ${heard.length} times`}, stood at ${JSON.stringify(await standing('base'))} from ${JSON.stringify(asked)}`);

  // A raid: whoever is waiting in MILLBROOK's POKéMON CENTER.
  await page.send('Emulation.clearDeviceMetricsOverride', {});
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  const click = async (text) => {
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  await deploy(page, url.href, { press, click, until, wait, paused: true, raids: '3' });
  await until(sceneIs('world'), 'the raid');
  await quiet('world');
  const area = 'millbrook-millbrook-center';
  await scene('world', `(b.warp(b.currentMap.warps.find((warp) => { const { rect } = b.currentMap.areas.find((each) => each.id === '${area}'); const { x, y } = warp.destination;
    return !warp.secondary && x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height; })), true)`);
  await until(`(() => { const b = ${GAME}.scene.getScene('world'); return !b.isWarping && b.currentArea()?.id === '${area}'; })()`, 'the Center from inside');
  await quiet('world');
  const waiting = await scene('world', `b.currentMap.entities.find((one) => { const { rect } = b.currentArea(); const { x, y } = one.position; return one.kind === 'npc' && x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height; }).position`);
  await tap(await cssOf('world', waiting));
  await still('world');
  if (!(await talking('world'))) throw new Error('nobody in the Center said anything');
  await readThrough('world', 'raid');
} catch (error) {
  await stopped().catch(() => undefined);
  throw error;
} finally {
  await browser.close();
}
console.log(bad === 0 ? 'boxTaps: tapping through what is said ends there' : `boxTaps: ${bad} faults`);
if (bad > 0 && !before) process.exit(1);
