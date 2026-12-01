// ON AIR (`src/game/world/onAir.ts`), played as a player meets it: a first raid
// with Joy's medicine bag in hand, nobody watching on the way to it, the pit's
// beam coming down as it is picked up and the stands' "Ooooooh!" on the radio,
// the beam settling, following the player, and the stands' GASP as the first
// raid's hunter sees them. Fails on any of it, with a picture of each.
//
//   node tools/playtest/onAir.mjs <test-mode build url> <out dir> [--port=N]
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
const port = args.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
if (!base || !outDir) {
  throw new Error('usage: onAir.mjs <test-mode build url> <out dir> [--port=N]');
}
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const browser = port ? attachBrowser(Number(port), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
const WORLD = `${GAME}.scene.getScene('world')`;
const DESCRIBE = `${GAME}.describe()`;
const page = await browser.openPage('about:blank');
const failures = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
try {
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 400; i += 1) { if (await page.evaluate(expression)) return; await wait(100); }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => { await page.keyDown(code); await wait(60); await page.keyUp(code); };
  const click = async (text) => {
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  const shot = async (name) => { await page.screenshot(`${outDir}/${name}.png`); console.log(`     ${outDir}/${name}.png`); };
  const readThrough = async () => {
    for (let i = 0; i < 60; i += 1) {
      const busy = await page.evaluate(`(() => { const w = ${DESCRIBE}.scene.world; return Boolean(w && (w.dialogue || w.choice || w.busy)); })()`);
      if (!busy) return;
      await press('Space'); await wait(300);
    }
  };
  /** Out of a wild fight by its RUN, as `raid.mjs` leaves one: a starter does not win a raid fighting the reeds. */
  const leaveFight = async () => {
    const seen = new Set();
    for (let i = 0; i < 300 && (await page.evaluate(`${GAME}.scene.isActive('battle')`)); i += 1) {
      const battle = await page.evaluate(`${DESCRIBE}.scene.battle ?? null`);
      if (battle?.mode === 'main') {
        const selected = battle.commands.find((command) => command.startsWith('\u25b6')) ?? '';
        const wanted = battle.commands.some((command) => command.includes('RUN')) ? 'RUN' : 'FIGHT';
        if (!selected.includes(wanted)) {
          const key = seen.has(selected) ? 'ArrowDown' : 'ArrowRight';
          seen.add(selected);
          await press(key);
          await wait(100);
          continue;
        }
        seen.clear();
      }
      await press('Space');
      await wait(300);
    }
    await until(sceneIs('world'), 'the raid again');
    await readThrough();
  };
  const stepTo = async (target) => {
    const plan = await page.evaluate(`(() => {
      const w = ${WORLD}; const from = w.currentTile; const t = ${JSON.stringify(target)};
      const key = (p) => p.x + ',' + p.y; const ways = [['ArrowUp',0,-1],['ArrowDown',0,1],['ArrowLeft',-1,0],['ArrowRight',1,0]];
      const seen = new Map([[key(from), null]]); const queue = [from];
      while (queue.length) { const at = queue.shift();
        if (at.x === t.x && at.y === t.y) { const path = []; let k = key(at); while (seen.get(k)) { const [c, p] = seen.get(k); path.unshift(c); k = p; } return path; }
        for (const [code, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || (w.isBlocked(n) && !(n.x === t.x && n.y === t.y))) continue; seen.set(key(n), [code, key(at)]); queue.push(n); } }
      return null; })()`);
    if (!plan) throw new Error(`no way to ${JSON.stringify(target)}`);
    for (const code of plan) {
      await press(code); await wait(260);
      if (await page.evaluate(`Boolean(${DESCRIBE}.scene.world?.dialogue)`)) { await readThrough(); }
      if (await page.evaluate(`${GAME}.scene.isActive('battle')`)) throw new Error('a fight on the way');
    }
  };
  await page.send('Page.navigate', { url: url.toString() });
  await deploy(page, url.toString(), { press, click, until, wait, paused: true, errands: ['medicine-bag'] });
  await until(sceneIs('world'), 'the raid');
  await wait(1500);
  await readThrough();
  const thing = await page.evaluate(`(() => { const l = ${WORLD}.lootForCurrentMap().find((each) => each.itemId === 'medicine-bag'); return l ? { x: l.position.x, y: l.position.y, itemId: l.itemId } : null; })()`);
  const at = await page.evaluate(`${WORLD}.currentTile`);
  console.log('the bag', JSON.stringify(thing), 'from', JSON.stringify(at));
  check(thing !== null, "Joy's medicine bag lies in the raid");
  check(!(await page.evaluate(`${WORLD}.runSession.onAir === true`)), 'nobody is watching before it is lifted');
  await stepTo(thing);
  await page.evaluate(`${GAME}.stepFrames(3, 100)`);
  check(await page.evaluate(`${WORLD}.runSession.onAir === true`), 'lifting the thing Joy wants puts the raid on air');
  await shot('1-the-beam-comes-down');
  await readThrough();
  await page.evaluate(`${GAME}.stepFrames(4, 100)`);
  check(await page.evaluate(`${WORLD}.standsHeard?.cry === 'ooh'`), 'and the stands go "ooh" on the radio');
  await shot('2-ooh');
  await page.evaluate(`${GAME}.stepFrames(40, 100)`);
  await shot('3-settled');
  for (const code of ['ArrowLeft', 'ArrowLeft', 'ArrowUp']) {
    await press(code); await wait(260);
    if (await page.evaluate(`${GAME}.scene.isActive('battle')`)) await leaveFight();
  }
  await readThrough();
  await shot('4-it-follows');
  // A new save's first raid is chased: the stands see the hunter first. A
  // wild fight on the way is left by its RUN, and the wait goes on.
  for (let i = 0; i < 160 && !(await page.evaluate(`${WORLD}.standsHeard?.cry === 'gasp'`)); i += 1) {
    await wait(500);
    if (await page.evaluate(`${GAME}.scene.isActive('battle')`)) {
      console.log('     a fight first: leaving it');
      await leaveFight();
    }
  }
  const gasp = await page.evaluate(`${WORLD}.standsHeard?.cry === 'gasp'`);
  check(gasp, 'a hunter coming gets a GASP');
  if (gasp) await shot('5-gasp');
} finally {
  await browser.close();
}
if (failures.length) { console.log(`${failures.length} failed`); process.exit(1); }
