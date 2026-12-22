// "They're all parrots" (two new players, 22 Dec 2026): "Mind your backs!" and
// "Steady! Steady there!" nine times each in ninety seconds of THE CROSSING.
// Stands there as long and writes down every word called out, a fight in the
// middle or not: nobody may say a thing twice. Then lays the player's own
// things by the shed, on the porter's beat, and counts how long anybody stands
// right beside them.
//
//   node tools/playtest/streetSays.mjs <test-mode build url> <out dir> [--phone=portrait|small]
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const name = args.find((arg) => arg.startsWith('--phone='))?.slice('--phone='.length);
const phone = name ? DEVICES[name] : undefined;
if (!base || !out || (name && !phone)) throw new Error('usage: streetSays.mjs <test-mode build url> <out dir> [--phone=portrait|small]');
mkdirSync(out, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const WORLD = `${GAME}.scene.getScene('world')`;
/** Where the two players stood, and the tile by the shed's door their things lay on. */
const STREET = { x: 138, y: 161 };
const THINGS = { x: 137, y: 156 };
const LISTEN_MS = 90_000;
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  failed += ok ? 0 : 1;
};
const browser = await launchBrowser({ window: phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 600; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((each) => each.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !each.disabled); if (!b) return false; b.click(); return true; })()`,
      `the button ${text}`,
    );
    await wait(350);
  };
  /** One moment on: a fight fought, a box read, or `ms` of the street, with whatever is called out written down. True when it was the street. */
  let fights = 0;
  const heard = [];
  let last = '';
  const live = async (ms) => {
    if (await page.evaluate(`${GAME}.scene.isActive('battle')`)) {
      fights += 1;
      for (let turn = 0; turn < 500 && !(await page.evaluate(sceneIs('world'))); turn += 1) {
        await press('Space');
        await wait(300);
      }
      await until(sceneIs('world'), 'the raid again');
      return false;
    }
    // Nobody calls out, or stands beside anything, on the card a lost raid ends on: that is not a pass.
    if (!(await page.evaluate(sceneIs('world')))) throw new Error('the raid ended before the check did');
    if (await page.evaluate(`Boolean(${WORLD}.dialogBox?.visible || ${WORLD}.cutscene || ${WORLD}.pendingBattle || ${WORLD}.trainerPrompt)`)) {
      await press('Space');
      await wait(200);
      return false;
    }
    await wait(ms);
    const now = await page.evaluate(`(() => { const s = ${WORLD}.villageCall?.saying; return s ? s.id + '|' + s.words : ''; })()`);
    if (now && now !== last) heard.push(now.split('|')[1]);
    last = now;
    return true;
  };
  /** There, or right beside it when somebody is standing on it. */
  const walkTo = async (goal) => {
    for (let i = 0; i < 700; i += 1) {
      // Asked mid-step, the next press goes one tile past.
      if (!(await live(100)) || (await page.evaluate(`Boolean(${WORLD}.targetTile)`))) continue;
      // The next step of the shortest way there, or to as near as can be stood.
      const { key, off } = await page.evaluate(`(() => { const w = ${WORLD}; const goal = ${JSON.stringify(goal)}; const name = (p) => p.x + ',' + p.y;
        const ways = [['ArrowUp', 0, -1], ['ArrowDown', 0, 1], ['ArrowLeft', -1, 0], ['ArrowRight', 1, 0]];
        const far = (p) => Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y);
        const seen = new Map([[name(w.currentTile), null]]); const queue = [w.currentTile]; let end = w.currentTile;
        while (queue.length && far(end)) { const at = queue.shift(); if (far(at) < far(end)) end = at;
          for (const [code, dx, dy] of ways) { const next = { x: at.x + dx, y: at.y + dy }; if (seen.has(name(next)) || w.isBlocked(next)) continue; seen.set(name(next), [code, name(at)]); queue.push(next); } }
        let key = null; for (let at = name(end); seen.get(at); at = seen.get(at)[1]) key = seen.get(at)[0]; return { key, off: far(w.currentTile) }; })()`);
      if (!key && off <= 1) return;
      if (key) await press(key);
    }
    throw new Error(`never got to ${goal.x},${goal.y}: ${await page.evaluate(`JSON.stringify({ at: ${WORLD}.currentTile, box: ${WORLD}.dialogBox?.visible ?? false, scenes: ${GAME}.scene.getScenes(true).map((each) => each.scene.key) })`)}`);
  };
  const picture = async (what) => {
    // Keys put the touch pad away: a finger brings it back for the picture.
    if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await page.screenshot(`${out}/${name ?? 'laptop'}-${what}.png`);
  };

  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await deploy(page, url.href, { press, click, until, wait, paused: true, starter: 'Charmander', missions: 1, raids: 1, level: 30, errands: ['bolthole-key'], owned: [4, 16] });
  await until(sceneIs('world'), 'the raid');
  await wait(1500);
  await walkTo(STREET);

  const onTheWay = heard.length;
  let pictured = false;
  for (let ms = 0; ms < LISTEN_MS; ) {
    if (await live(200)) ms += 200;
    // The third time of the same words, or whatever the street is like by the end.
    if (!pictured && last && heard.filter((words) => words === heard.at(-1)).length === 3) {
      await wait(300);
      await picture('street');
      pictured = true;
    }
  }
  if (!pictured) await picture('street');
  const times = Object.entries(heard.reduce((all, words) => ({ ...all, [words]: (all[words] ?? 0) + 1 }), {})).sort((one, other) => other[1] - one[1]);
  console.log(`  ${onTheWay} heard on the way, then ${LISTEN_MS / 1000} seconds, ${fights} fights: ${times.map(([words, count]) => `${count}x "${words}"`).join(', ')}`);
  check(heard.length > 0 && times.every(([, count]) => count === 1), 'nobody says the same thing twice');

  // Their own things, where they fell, and who stands right beside them.
  const lies = await page.evaluate(`(() => { const w = ${WORLD}; const s = w.runSession; delete (s.trainerBags ??= {})['bag:lost-haul'];
    s.lostHaul = { mapId: w.currentMap.id, position: ${JSON.stringify(THINGS)}, items: [{ itemId: 'potion', quantity: 2 }], pokemon: [] }; w.layLostHaul();
    const bag = w.poisHere().find((each) => each.id === 'bag:lost-haul'); if (bag) w.createPoi(bag); return s.trainerBags['bag:lost-haul']?.position ?? null; })()`);
  if (!lies) throw new Error('their things were never laid');
  // The raid's clock is put back to its start: the listening took most of it.
  await page.evaluate(`${WORLD}.runSession.manager.elapsedMsValue = 0`);
  let beside = 0;
  const watched = 60_000;
  for (let ms = 0; ms < 10_000 + watched; ) {
    if (!(await live(200))) continue;
    ms += 200;
    // Ten seconds for whoever is there to walk off.
    if (ms <= 10_000) continue;
    if (await page.evaluate(`${WORLD}.idleFigures.some((each) => Math.max(Math.abs(each.position.x - ${lies.x}), Math.abs(each.position.y - ${lies.y})) <= 1)`)) beside += 200;
  }
  await picture('things');
  check(beside === 0, `somebody stood right beside their things for ${beside / 1000} of ${watched / 1000} seconds`);
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
