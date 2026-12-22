// A key drawn on the game looks like a button, so a finger on it presses it.
// `[OK] LOOK DOWN` at THE RAID ARENA's rail let the tap through to the floor and
// walked the player away, four times out of four (the new-phone testers, 22 Dec 2026).
//
//   node tools/playtest/labelTaps.mjs <test-mode build url> <out dir> [--device=iphone|small|narrow] [--before]
//
// On an upright phone, by real touches and from a new save: LOOK DOWN at the
// rail (the view over their shoulder opens and nobody walks), BACK on THE POINT's coin telescope,
// "stop" over POKéMON JUMP and "leave" on its card, and the ring a second raid's
// landing is stuck with. It fails if a label does not do what it says; `--before`
// only prints and photographs.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: labelTaps.mjs <test-mode build url> <out dir> [--device=iphone] [--before]');
mkdirSync(out, { recursive: true });
const device = DEVICES[args.find((arg) => arg.startsWith('--device='))?.slice(9) ?? 'iphone'];
const before = args.includes('--before');
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
let bad = 0;
try {
  const page = await browser.openPage('about:blank');
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, 50)`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / 50)));
  const until = async (expression, what, tries = 400) => {
    for (let i = 0; i < tries; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const inScene = (key, expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('${key}'); return ${expression}; })()`);
  const title = async () => {
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const tap = async ([x, y]) => {
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await step(1);
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await step(1);
  };
  /**
   * Where the screen draws one end of the line that says `words`, in CSS pixels, and the words as a player
   * reads them. `ownCamera` for a view drawn by a camera of its own, which stands still, as the telescope's is.
   */
  const label = (key, words, end, ownCamera = false) => inScene(key, `(() => {
    const shown = (o) => o.visible && o.alpha > 0;
    const walk = (o) => (!shown(o) ? [] : o.list ? o.list.flatMap(walk) : typeof o.text === 'string' && o.text.includes(${JSON.stringify(words)}) ? [o] : []);
    const text = b.children.list.flatMap(walk)[0];
    if (!text) return null;
    const box = text.getBounds();
    // A line fixed to the screen is drawn where it stands; one in the world, through the camera.
    const fixed = (o) => o.scrollFactorX === 0 || (o.parentContainer ? fixed(o.parentContainer) : false);
    const cam = b.cameras.main;
    const at = { x: ${end === 'end' ? 'box.right - 5' : 'box.x + 5'}, y: box.centerY };
    if (!${ownCamera} && !fixed(text)) { const o = cam.getWorldPoint(0, 0), u = cam.getWorldPoint(1, 1); at.x = (at.x - o.x) / (u.x - o.x); at.y = (at.y - o.y) / (u.y - o.y); }
    const rect = b.game.canvas.getBoundingClientRect();
    return { said: text.text, css: [rect.left + at.x * rect.width / b.scale.width, rect.top + at.y * rect.height / b.scale.height] }; })()`);
  const say = (ok, line) => {
    if (!ok) bad += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`);
  };
  const shoot = (name) => page.screenshot(`${out}/${name}.png`);
  const quiet = async () => {
    for (let i = 0; i < 60 && (await inScene('base', 'Boolean(b.dialogBox?.visible) || b.boxQuestion !== null')); i += 1) {
      await inScene('base', '(b.boxQuestion !== null ? b.boxQuestion.answer(false) : b.dialogBox.advance(), true)');
      await wait(300);
    }
  };
  const touchPlay = async () => {
    await emulateDevice(page, device);
    await wait(300);
    // The first touch after a key puts the game in touch play: one on the frame's own empty corner.
    await tap([4, 4]);
    await wait(500);
  };
  const missing = (place) => say(false, `${place}: the label is not on the screen to tap`);

  await page.send('Page.navigate', { url: url.href });
  await title();
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'JESS'); })()`);
  await page.send('Page.reload', {});
  await title();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'the partner');
  // THE RAID ARENA's rail: CONTINUE stands a game that has chosen and never jumped at its gate, which
  // is walked through and names no key, so it is met four tiles along.
  // A phone from the start: Phaser listens for a touch only on a page that had one when it opened.
  await emulateDevice(page, device);
  await page.send('Page.reload', {});
  await title();
  await press('Space');
  await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').place.room?.room.id === 'raid-arena' && ${GAME}.scene.getScene('base').ready`, 'the hall');
  // BLUE goes in ahead of a game that has chosen and never jumped. His walk up is a tween, on the wall
  // clock and not the stepped one, so it is given real time; and he is read by the key, for what he does next waits on it.
  for (let i = 0; await inScene('base', 'b.rivalAtTheRail !== null || Boolean(b.dialogBox?.visible)'); i += 1) {
    if (i === 400) throw new Error('BLUE never went in');
    await sleep(50);
    if (await inScene('base', 'Boolean(b.dialogBox?.visible)')) await press('Space');
    else await wait(50);
  }
  await touchPlay();
  await quiet();
  await inScene('base', `(b.walkThen([{ x: b.currentTile.x - 4, y: b.currentTile.y }], 'up', () => undefined), true)`);
  await until(`${GAME}.scene.getScene('base').walkPlan === null && !${GAME}.scene.getScene('base').targetTile`, 'the rail beside the gate');
  await wait(500);
  const rail = await label('base', 'LOOK DOWN', 'end');
  if (!rail) missing('the rail');
  else {
    const stood = await inScene('base', '({ ...b.currentTile })');
    await shoot('rail-ready');
    await tap(rail.css);
    await wait(2500);
    const now = await inScene('base', '({ at: { ...b.currentTile }, down: Boolean(b.edge) })');
    await shoot('rail-tapped');
    say(now.down, `the rail: "${rail.said}" tapped from ${JSON.stringify(stood)} - ${now.down ? 'looking down' : `not looking down, stood at ${JSON.stringify(now.at)}`}`);
  }

  // THE POINT's coin telescope: BACK is on its own bar.
  await inScene('base', `(b.scene.start('base', { savedGame: b.savedGame }), true)`);
  // The harbour is put away on the next frame, not this one: nothing is asked of the old one.
  await wait(200);
  await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').ready && !${GAME}.scene.getScene('base').place.room`, 'the yard');
  await quiet();
  await inScene('base', '(b.lookOutToSea(), true)');
  await until(`${GAME}.scene.getScene('base').seaGlassForDriver?.looking === true`, 'the glass');
  await wait(600);
  const glass = await label('base', 'BACK', 'end', true);
  if (!glass) missing('the coin telescope');
  else {
    await shoot('glass-ready');
    await tap(glass.css);
    await wait(2500);
    const down = await inScene('base', 'b.seaGlassForDriver === null');
    say(down, `the coin telescope: "${glass.said}" tapped - ${down ? 'back on THE POINT' : 'still at the glass'}`);
    if (!down) await press('Escape');
    await wait(2500);
  }

  // POKéMON JUMP: a tap anywhere jumps, and one on "stop" stops.
  await inScene('base', `(b.openGameCorner('jump'), true)`);
  await until(`${GAME}.scene.isActive('game-corner') && ${GAME}.scene.getScene('game-corner').phaseKind === 'ready'`, 'POKéMON JUMP');
  const jumping = () => inScene('game-corner', 'b.sys.isActive() ? b.phaseKind : "gone"');
  for (let i = 0; i < 100 && (await jumping()) === 'ready'; i += 1) await wait(100);
  const stop = await label('game-corner', 'stop', 'end');
  if (!stop) missing('POKéMON JUMP');
  else {
    await shoot('jump-playing');
    await tap(stop.css);
    await wait(300);
    await shoot('jump-tapped');
    const now = await jumping();
    say(now !== 'playing', `POKéMON JUMP: "${stop.said}" tapped - ${now === 'playing' ? 'still jumping' : `stopped (${now})`}`);
  }
  for (let i = 0; i < 300 && (await jumping()) === 'playing'; i += 1) await wait(100);
  await wait(1200);
  if ((await jumping()) === 'result') {
    const leave = await label('game-corner', 'leave', 'end');
    if (!leave) missing("POKéMON JUMP's card");
    else {
      await shoot('jump-card');
      await tap(leave.css);
      await wait(1200);
      const now = await jumping();
      say(now === 'gone', `POKéMON JUMP's card: "${leave.said}" tapped - ${now === 'gone' ? 'back in the room' : `not left (${now})`}`);
    }
  }

  // A second raid's landing, whose ring names the key (`ringNamesItsKey`), for one press.
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  const click = async (text) => {
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  await deploy(page, url.href, { press, click, until, wait, paused: true });
  // The fall is a second long and over before `deploy` is done, so the raid is dropped into once more.
  for (let i = 0; i < 100 && (await inScene('world', 'Boolean(b.arrival || b.dialogBox.visible)')); i += 1) {
    if (await inScene('world', 'b.dialogBox.visible')) await press('Space');
    await wait(100);
  }
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 2, extracted: 1, wiped: 0 } }; delete save.raidProgress.landings;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await inScene('world', '(b.beginArrival(true), true)');
  let ring = null;
  for (let i = 0; i < 60 && !ring && (await inScene('world', 'Boolean(b.arrival)')); i += 1) {
    await step(1);
    ring = (await label('world', 'SPACE', 'start')) ?? (await label('world', '[OK]', 'start'));
  }
  if (!ring) say(false, 'a landing: its ring never named a key');
  else {
    await shoot('landing-ring');
    await tap(ring.css);
    const took = await inScene('world', 'b.arrival ? b.arrival.pressedAtMs !== null : null');
    say(took === true, `a landing: "${ring.said}" tapped - ${took ? 'the press was taken' : 'no press'}`);
  }
  console.log(bad === 0 ? 'labelTaps: every label does what it says' : `labelTaps: ${bad} did not`);
  if (bad > 0 && !before) process.exitCode = 1;
} finally {
  await browser.close();
}
