#!/usr/bin/env node
// Caught by a hunter and asked for something (src/game/world/handItOver.ts):
// down into a raid from a save at THE RAID ARENA's rim, a few steps along the
// way, a hunter sent for the player, and the player stands and lets them come.
// It reads their line, takes a picture of the question, and answers it with one
// press: BACK hands the thing over, and the picture is of it on its way across
// and of the hunter running off with it; with --fight it is OK, and the fight.
// Exits 1 if the thing is not one fewer, or the hunter does not leave, or - with
// --fight - anything at all has gone. --home then goes out by the nearest way
// out and opens FULL REPORT, which must say it was handed over.
//
//   node tools/playtest/handItOver.mjs <pixels test-mode build url> <out dir> <name> --save=<save.json> [--seed=N] [--device=portrait|small] [--fight|--home]
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { createHands } from './ai-player/game.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const fights = args.includes('--fight');
const goesHome = args.includes('--home');
const [url, out, name] = args.filter((arg) => !arg.startsWith('--'));
const device = option('device') ? DEVICES[option('device')] : null;
if (!url || !out || !name || !option('save') || (option('device') && !device)) {
  throw new Error('usage: handItOver.mjs <pixels test-mode build url> <out dir> <name> --save=<save.json> [--seed=N] [--device=portrait|small] [--fight|--home]');
}
mkdirSync(out, { recursive: true });
const save = readFileSync(option('save'), 'utf8');
const SEEDED = (n) => `(() => { let a = ${Number(n)} >>> 0; const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; Math.random = next;
  crypto.getRandomValues = (array) => { for (let i = 0; i < array.length; i += 1) array[i] = Math.floor(next() * 2 ** 32); return array; }; })()`;
const WORLD = `${GAME}.scene.getScene('world')`;

const browser = await launchBrowser({ window: device ? { width: device.width, height: device.height } : { width: 1280, height: 720 } });
let failed = false;
try {
  const page = await browser.openPage('about:blank');
  if (device) await emulateDevice(page, device);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(save)})`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await page.evaluate(SEEDED(option('seed') ?? 6));
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 300; guard += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, holdMs = 60) => { await page.keyDown(code); await wait(holdMs); await page.keyUp(code); };
  const click = async (text) => {
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  await deploy(page, url, { press, click, until, wait, paused: true, carryOn: true });
  const hands = createHands(page);
  const picture = async (what) => {
    if (device) {
      // Keys put the touch pad away; a touch on bare pad brings it back for the picture.
      const bare = { x: Math.round(device.width / 2), y: Math.round(device.height * 0.79) };
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [bare] });
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await hands.step(1);
    }
    await page.screenshot(join(out, `${name}-${what}.png`));
  };
  // Out of the landing and a few steps along the way, reading and running from whatever comes.
  for (let round = 0, walked = 0; round < 40; round += 1) {
    const screen = await hands.look();
    if (screen.scenes.includes('battle')) await hands.fight('run');
    else if (hands.interruption(screen)) await hands.readThrough();
    else if (walked >= 8) break;
    else walked += (await hands.walkTo({ label: 'way' }, { maxSteps: 4 })).steps ?? 0;
  }
  // Two more POTIONs than the walk left, so there is one to ask for whoever is hurt.
  await page.evaluate(`${WORLD}.bag.add('potion', 2); ${WORLD}.runSession.manager.registerFoundItem('potion', 2)`);
  await page.evaluate(`${WORLD}.sendHunterForPlayer()`);
  const field = () => page.evaluate(`(() => { const w = ${WORLD}; const p = w.hunterPackHere(); const h = p?.hunters.find((each) => each.id === (window.__asker ?? p.engagedId));
    return { bag: w.bag.toJSON(), choice: w.trainerPrompt ? { asks: w.trainerPrompt.question.join(' '), options: w.trainerPrompt.optionLabels } : null, said: w.dialogBox.visible, engaged: p?.engagedId ?? null, mode: h?.mode ?? null, off: h ? Math.abs(h.position.x - w.currentTile.x) + Math.abs(h.position.y - w.currentTile.y) : null }; })()`);
  let now = await field();
  for (let guard = 0; guard < 400 && !now.choice; guard += 1) {
    if ((await hands.look()).scenes.includes('battle')) {
      // What every catch was before 22 Dec 2026.
      await hands.step(40);
      await picture('fought');
      throw new Error(`fought without being asked, with ${JSON.stringify(now.bag)}`);
    }
    if (now.engaged) await page.evaluate(`window.__asker = ${JSON.stringify(now.engaged)}`);
    if (now.said) await press('Space');
    else await wait(100);
    now = await field();
  }
  if (!now.choice) throw new Error('nobody asked for anything');
  const before = now.bag;
  console.log(`asked: ${now.choice.asks} ${now.choice.options.join(' / ')}`);
  await hands.step(7);
  await picture('asked');
  await press(fights ? 'Space' : 'Escape', 60);
  if (fights) {
    await until(sceneIs('battle'), 'the fight');
    const after = (await field()).bag;
    failed = JSON.stringify(after) !== JSON.stringify(before);
    console.log(failed ? `FAIL: the pack changed: ${JSON.stringify(before)} to ${JSON.stringify(after)}` : 'PASS: fought for it, and the pack is as it was');
  } else {
    await hands.step(1);
    await picture('across');
    let ran = 0;
    for (; ran < 60; ran += 1) {
      now = await field();
      if (now.off >= 5) break;
      await hands.step(1);
    }
    await picture('off');
    for (let guard = 0; guard < 60 && now.mode !== 'beaten'; guard += 1) { await hands.step(1); now = await field(); }
    const gone = Object.entries(before).filter(([id, count]) => (now.bag[id] ?? 0) !== count).map(([id, count]) => `${id} ${count} to ${now.bag[id] ?? 0}`);
    failed = gone.length !== 1 || now.mode !== 'beaten' || (await hands.look()).scenes.includes('battle');
    console.log(`${failed ? 'FAIL' : 'PASS'}: ${gone.join(', ') || 'nothing went'}; the hunter is ${now.mode}`);
    if (goesHome) {
      await page.evaluate(`${WORLD}.extractThrough(${WORLD}.extractionPointsForCurrentMap()[0])`);
      await until(`${sceneIs('extraction')} && Boolean(document.querySelector('#screens [data-full-report]')) && document.querySelector('#screens [data-continue]')?.disabled === false`, 'the raid over');
      await wait(1500);
      await press('KeyL');
      await until(`Boolean(document.querySelector('#screens .kit-said'))`, 'FULL REPORT');
      await hands.step(4);
      await picture('home');
      const said = await page.evaluate(`document.querySelector('#screens .kit-said').textContent`);
      const wrong = !/handed over/.test(said);
      failed ||= wrong;
      console.log(`${wrong ? 'FAIL' : 'PASS'}: FULL REPORT says "${said}"`);
    }
  }
} finally {
  await browser.close();
  await sleep(100);
}
process.exit(failed ? 1 : 0);
