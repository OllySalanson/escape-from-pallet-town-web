// LOOK pressed where nothing has a name. The button went down and the screen
// stayed as it was, so it read as one that does not work (the new-phone testers,
// 22 Dec 2026): now it says there is nothing to name.
//
//   node tools/playtest/lookAnswer.mjs <test-mode pixels build url> <out dir> [--device=small|iphone|...] [--before]
//
// On a phone, in the harbour and then in a raid: the player is stood on the
// nearest open ground with no named thing on the screen, the pad's LOOK is
// tapped by a finger, and the answer is read, photographed, and gone again when
// the glance is over. Then the same tap beside something with a name, which
// must bring up the name and nothing else. `--before` only prints and photographs.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: lookAnswer.mjs <test-mode build url> <out dir> [--device=small] [--before]');
mkdirSync(out, { recursive: true });
const device = DEVICES[args.find((arg) => arg.startsWith('--device='))?.slice(9) ?? 'small'];
const before = args.includes('--before');
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const ANSWER = 'NOTHING TO NAME HERE';

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
let bad = 0;
try {
  const page = await browser.openPage('about:blank');
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, 50)`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / 50)));
  const until = async (expression, what) => {
    for (let i = 0; i < 900; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const click = async (text) => {
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  const touch = async ([x, y]) => {
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await step(1);
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await step(1);
  };
  const title = async () => {
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  const say = (ok, line) => {
    if (!ok) bad += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`);
  };
  /** What the map and the answer say, as anybody could read it this frame. */
  const read = (key) => page.evaluate(`(() => { const s = ${GAME}.scene.getScene('${key}');
    const up = (label) => label?.made?.label.visible === true && label.made.label.active !== false;
    return { names: s.worldLabels.filter(up).map((label) => label.caption.split('\\n')[0]), answer: up(s.lookAnswer?.label) ? s.lookAnswer.label.caption : null }; })()`);
  /** Stands the player on the nearest open ground with something named on the screen, or with nothing, away from the spots already tried. */
  const stand = (key, named, tried = []) => page.evaluate(`(() => { const s = ${GAME}.scene.getScene('${key}'); const view = s.cameras.main.worldView; const from = s.currentTile;
    const blocked = s.collisionData ?? null; const width = blocked?.[0].length ?? s.place.width, height = blocked?.length ?? s.place.height;
    const open = (x, y) => (blocked ? blocked[y]?.[x] === false : !s.isBlocked({ x, y }) && !s.underCloud({ x, y }));
    const things = s.worldLabels.map((label) => label.subject);
    const seen = (x, y, margin) => { const left = Math.max(0, Math.min(width * 16 - view.width, x * 16 + 8 - view.width / 2)) - margin, top = Math.max(0, Math.min(height * 16 - view.height, y * 16 + 8 - view.height / 2)) - margin;
      return things.some((r) => r.x < left + view.width + 2 * margin && r.x + r.width > left && r.y < top + view.height + 2 * margin && r.y + r.height > top); };
    const near = (x, y) => things.some((r) => Math.abs(r.x + r.width / 2 - x * 16 - 8) + Math.abs(r.y + r.height / 2 - y * 16 - 8) < 64);
    let best = null;
    for (let y = 1; y < height - 1; y += 1) for (let x = 1; x < width - 1; x += 1) {
      const far = Math.abs(x - from.x) + Math.abs(y - from.y);
      if ((!best || far < best.far) && !${JSON.stringify(tried)}.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 4) && open(x, y) && open(x, y + 1) && (${named} ? near(x, y) : !seen(x, y, 24))) best = { x, y, far };
    }
    if (!best) return null;
    s.currentTile = { x: best.x, y: best.y }; s.targetTile = null;
    const off = s.player.y - Math.round(s.player.y / 16) * 16;
    s.setPlayerPosition(best.x * 16, best.y * 16 + off);
    return [best.x, best.y]; })()`);
  /** What has a name in the view as it really is: THE RAID ARENA's hall leans its camera, so a spot picked by a view centred on it can be wrong. */
  const namedInView = (key) => page.evaluate(`(() => { const s = ${GAME}.scene.getScene('${key}'); const view = s.cameras.main.worldView;
    return s.worldLabels.some(({ subject: r }) => r.x < view.right && r.x + r.width > view.x && r.y < view.bottom && r.y + r.height > view.y); })()`);
  /** Stands the player where nothing in the view has a name, once the camera has come to rest there. */
  const standWithNothingNamed = async (key) => {
    const tried = [];
    for (;;) {
      const at = await stand(key, false, tried);
      if (!at) return null;
      await wait(1000);
      if (!(await namedInView(key))) return at;
      tried.push(at);
    }
  };
  const look = async () => {
    await sleep(450);
    const at = await page.evaluate(`(() => { const b = document.querySelector('.tp-chip[data-key="KeyL"]')?.getBoundingClientRect(); return b ? [b.x + b.width / 2, b.y + b.height / 2] : null; })()`);
    if (!at) throw new Error('the pad has no LOOK');
    await touch(at);
    await step(2);
  };
  const play = async (key, where) => {
    const bare = await standWithNothingNamed(key);
    if (!bare) throw new Error(`${where}: every bit of open ground has a name on the screen`);
    await look();
    const said = await read(key);
    await page.screenshot(`${out}/${where}-nothing.png`);
    say(said.names.length === 0 && said.answer === ANSWER, `${where}, nothing named at ${bare}: LOOK says ${said.answer ?? 'nothing at all'}${said.names.length ? ` with ${said.names.join(', ')}` : ''}`);
    await wait(1500);
    const after = await read(key);
    say(after.answer === null, `${where}: ${after.answer === null ? 'gone when the glance is over' : 'still up after it'}`);

    const beside = await stand(key, true);
    await wait(400);
    await look();
    const named = await read(key);
    await page.screenshot(`${out}/${where}-named.png`);
    say(named.names.length > 0 && named.answer === null, `${where}, beside something at ${beside}: LOOK names ${named.names.join(', ') || 'nothing'}${named.answer ? ` and says ${named.answer}` : ''}`);
    await wait(1500);
  };

  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: url.href });
  await title();
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await title();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'the partner');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  // A harbour come home to: every bank of the cloud up, its one party over and nobody waiting to talk.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
    p.raidRecord = { 'greystone-vale': { deployed: 5, extracted: 5, wiped: 0 } }; p.firstContractExtracted = true;
    p.cloudEarned = ${MISSION_LADDER.length}; p.cloudLifted = ${MISSION_LADDER.length};
    p.errands = ${JSON.stringify(MISSION_LADDER)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }));
    p.keysLearned = ['decorate', 'rail']; p.firstWordsHeard = [...(p.firstWordsHeard ?? []), 'harbourAwake']; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await page.send('Page.reload', {});
  await title();
  await press('Space');
  await until(sceneIs('base'), 'the harbour again');
  for (let i = 0; i < 60 && (await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return Boolean(b.dialogBox?.visible || b.escort || b.boxQuestion); })()`)); i += 1) {
    await press('Space');
    await wait(200);
  }
  await touch(await centreOf(page, '.tp-ok') ?? [4, 4]);
  await wait(400);
  await play('base', 'harbour');

  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await deploy(page, url.href, { press, click, until, wait, paused: true });
  for (let i = 0; i < 60 && (await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); return Boolean(w.arrival || w.cutscene || w.dialogBox?.visible); })()`)); i += 1) {
    await press('Space');
    await wait(200);
  }
  await touch([4, 4]);
  await wait(300);
  await play('world', 'raid');
  console.log(bad === 0 ? 'lookAnswer: LOOK always answers' : `lookAnswer: ${bad} not right`);
} finally {
  await browser.close();
}
if (bad > 0 && !before) process.exitCode = 1;
