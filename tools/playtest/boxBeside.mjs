// "The BOLTHOLE KEY's right there" (two new players, 22 Dec 2026). The MEOWTH
// comes from the far side of the box it sits on, so beating it leaves the
// player two along and one down from the box, and OK, pressed at nothing, did
// nothing for twelve seconds. Walks up from the landing as anybody would, beats
// it and presses OK as they did, with no other key: the box has to open.
//
// --on runs from the MEOWTH every time until the player stands on the box
// itself, and beats it there: OK pressed on the thing underfoot did nothing at
// all until they stepped off and back (22 Dec 2026).
//
//   node tools/playtest/boxBeside.mjs <test-mode build url> <out dir> [--phone=portrait|small] [--on]
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const name = args.find((arg) => arg.startsWith('--phone='))?.slice('--phone='.length);
const standOnIt = args.includes('--on');
const phone = name ? DEVICES[name] : undefined;
if (!base || !out || (name && !phone)) throw new Error('usage: boxBeside.mjs <test-mode build url> <out dir> [--phone=portrait|small] [--on]');
mkdirSync(out, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const WORLD = `${GAME}.scene.getScene('world')`;
const browser = await launchBrowser({ window: phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  let clock = 0;
  const wait = (ms) => {
    const frames = Math.max(1, Math.ceil(ms / 100));
    clock += frames * 100;
    return page.evaluate(`${GAME}.stepFrames(${frames})`);
  };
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
  const busy = () => page.evaluate(`Boolean(${WORLD}.dialogBox?.visible || ${WORLD}.cutscene || ${WORLD}.pendingBattle)`);
  const quiet = async () => {
    for (let i = 0; i < 80 && (await busy()); i += 1) {
      await press('Space');
      await wait(300);
    }
  };
  const picture = async (what) => {
    // Keys put the touch pad away: a finger brings it back for the picture.
    if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await page.screenshot(`${out}/${standOnIt ? 'on-' : ''}${name ?? 'laptop'}-${what}.png`);
  };

  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await deploy(page, url.href, { press, click, until, wait, paused: true, starter: 'Charmander', missions: 1, raids: 1, level: 16, errands: ['bolthole-key'], owned: [4, 16] });
  await until(sceneIs('world'), 'the raid');
  await wait(1500);
  await quiet();
  const box = await page.evaluate(`(() => { const each = ${WORLD}.guardsHere().find((guard) => guard.species === 'meowth'); const poi = each && ${WORLD}.poisHere().find((one) => one.id === each.guards.poiId); return poi ? { id: poi.id, ...poi.position } : null; })()`);
  if (!box) throw new Error('no MEOWTH sits on a box this raid');

  let fought = 0;
  for (let i = 0; i < 500 && (await page.evaluate(`${WORLD}.guardsHere().some((guard) => guard.species === 'meowth')`)); i += 1) {
    if (await page.evaluate(`${GAME}.scene.isActive('battle')`)) {
      fought += 1;
      const at = await page.evaluate(`${WORLD}.currentTile`);
      const run = standOnIt && fought < 40 && (at.x !== box.x || at.y !== box.y);
      for (let turn = 0; turn < 400 && (await page.evaluate(`${GAME}.scene.isActive('battle')`)); turn += 1) {
        // The row that says RUN is chosen where the commands are up; anything else is OK.
        if (run) await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); const seen = b.state && b.describeForTest(); const row = seen?.mode === 'main' ? seen.commands.findIndex((each) => /RUN/.test(each)) : -1; if (row >= 0) b.selectedCommand = row; })()`);
        await press('Space');
        await wait(300);
      }
      await until(sceneIs('world'), 'the raid again');
      await wait(500);
    } else if (await busy()) {
      await press('Space');
      await wait(200);
    } else {
      // The next step of the shortest way to the box, or as near as can be stood.
      const key = await page.evaluate(`(() => { const w = ${WORLD}; const goal = ${JSON.stringify(box)}; const name = (p) => p.x + ',' + p.y;
        const ways = [['ArrowUp', 0, -1], ['ArrowDown', 0, 1], ['ArrowLeft', -1, 0], ['ArrowRight', 1, 0]];
        const seen = new Map([[name(w.currentTile), null]]); const queue = [w.currentTile]; let end = w.currentTile; let near = Infinity;
        while (queue.length) { const at = queue.shift(); const off = Math.abs(at.x - goal.x) + Math.abs(at.y - goal.y); if (off < near) { near = off; end = at; } if (off === 0) break;
          for (const [code, dx, dy] of ways) { const next = { x: at.x + dx, y: at.y + dy }; if (seen.has(name(next)) || w.isBlocked(next)) continue; seen.set(name(next), [code, name(at)]); queue.push(next); } }
        let first = null; for (let at = name(end); seen.get(at); at = seen.get(at)[1]) first = seen.get(at)[0]; return first; })()`);
      if (key) await press(key);
      await wait(160);
    }
  }
  if (!fought) throw new Error('never met the MEOWTH');
  await until(`Boolean(${WORLD}.dialogBox?.visible)`, 'what is said once it is beaten');
  await wait(1500);
  await picture('it-is-right-there');
  await quiet();
  const stood = await page.evaluate(`({ ...${WORLD}.currentTile, facing: ${WORLD}.facing })`);
  if (standOnIt && (stood.x !== box.x || stood.y !== box.y)) throw new Error('never stood on the box');
  console.log(`  stood ${stood.x - box.x} along and ${stood.y - box.y} down from the box, facing ${stood.facing}`);

  const where = standOnIt ? 'they stood on' : 'beside them';
  const from = clock;
  let took = null;
  for (let i = 0; i < 24 && took === null; i += 1) {
    await press('Space');
    await wait(400);
    if (await page.evaluate(`${WORLD}.search?.poi?.id === '${box.id}' || ${WORLD}.activatedPoiIds.has('${box.id}')`)) took = clock - from;
  }
  await wait(600);
  await picture('after-ok');
  console.log(took === null ? `FAIL OK never opened the box ${where}, in twelve seconds` : `ok   OK opened the box ${where} in ${took} ms`);
  process.exitCode = took === null ? 1 : 0;
} finally {
  await browser.close();
}
