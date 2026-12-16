// A standing Pokemon run from, played the way the captain met it (16 Dec 2026:
// "I just fought the Onix in the caves and I had to run away and it
// disappeared"): deploy into Greystone Vale, stand beside THE SLEEPER, B3F's
// Onix, press SPACE, RUN, and watch what it does after (`world/fledPursuit.ts`).
// It should stay, follow slowly as the player walks off, give up and go home,
// and SPACE beside it again should be the fight again.
//
//   node tools/playtest/fledStanding.mjs <url> <out dir> [--real] [--before]
//
// <url> is a test-mode build for a screenshot session (`README.md`, "Memory").
// --before reports what it sees without failing, for a picture of `main`.
import { mkdirSync } from 'node:fs';
import { launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !outDir) throw new Error('usage: fledStanding.mjs <url> <out dir> [--real] [--before]');
mkdirSync(outDir, { recursive: true });
const real = args.includes('--real');
const before = args.includes('--before');
const url = new URL(base);
if (!real) url.searchParams.set('testmode', 'pixels');

const browser = await launchBrowser({ window: PIXEL_WINDOW });
const WORLD = `${GAME}.scene.getScene('world')`;
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};

let SLEEPER = null;
const page = await browser.openPage('about:blank');
if (real) await page.send('Page.bringToFront');
try {
  const wait = (ms) =>
    real
      ? new Promise((resolve) => setTimeout(resolve, ms))
      : page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 300; i += 1) {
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
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const dialog = async () => {
    for (let i = 0; i < 40; i += 1) {
      const line = await page.evaluate(
        `(() => { const box = ${WORLD}.dialogBox; if (!box.visible) return { text: null }; return { text: box.textObject.text, done: box.isCurrentMessageComplete }; })()`,
      );
      if (line.text === null || line.done) return line.text;
      await wait(100);
    }
    throw new Error('a line never finished typing');
  };
  const clearDialog = async () => {
    for (let i = 0; i < 20 && (await dialog()) !== null; i += 1) {
      await press('Space');
      await wait(300);
    }
  };
  const tile = () => page.evaluate(`({ ...${WORLD}.currentTile })`);
  const battle = () => page.evaluate(`${GAME}.describe().scene.battle ?? null`);

  /** Steps, a key at a time, along the shortest walk to `to` that keeps off every tile `avoid` names. */
  const walkTo = async (to, avoid = []) => {
    const path = await page.evaluate(`(() => { const w = ${WORLD}; const c = w.collisionData, H = c.length, W = c[0].length;
      const avoid = new Set(${JSON.stringify(avoid.map((t) => `${t.x},${t.y}`))});
      const sides = [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']];
      const s = w.currentTile, id = (x, y) => y * W + x; const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]];
      while (queue.length) { const [x, y] = queue.shift();
        if (x === ${to.x} && y === ${to.y}) { const path = []; let cur = [x, y]; for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; path.unshift(p[2]); cur = [p[0], p[1]]; } return path; }
        for (const [dx, dy, k] of sides) { const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || avoid.has(nx + ',' + ny) || w.isBlocked({ x: nx, y: ny })) continue;
          prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
      return null; })()`);
    if (!path) throw new Error(`no walk to ${to.x},${to.y}`);
    for (const key of path) await step(key);
  };
  /** One step, fighting through anything the grass throws up on the way. */
  const step = async (key) => {
    // A tap, not a hold: a key held across a stepped frame walks on a tile.
    await page.keyDown(key);
    await page.keyUp(key);
    await wait(300);
    if (await page.evaluate(`Boolean(${WORLD}.cutscene) || ${WORLD}.pendingWildBattle !== undefined`)) return;
    await clearDialog();
    if (await page.evaluate(sceneIs('battle'))) await fightOut();
  };
  const fightOut = async () => {
    for (let i = 0; i < 400 && (await page.evaluate(sceneIs('battle'))); i += 1) {
      if (await page.evaluate(`Boolean(document.querySelector('.move-chooser, [data-move-chooser]'))`)) await press('Escape');
      else await press('Space');
      await wait(300);
    }
    console.log(JSON.stringify(await page.evaluate(`(() => { const d = ${GAME}.describe(); return { scenes: d.scenes, busy: d.busy, battle: d.scene.battle, menu: d.menu && d.menu.title }; })()`)));
    await until(sceneIs('world'), 'the world after a fight');
    await wait(600);
    await clearDialog();
  };
  /** Into the fight its cry queued, through its line. */
  const intoTheFight = async () => {
    for (let i = 0; i < 20 && !(await page.evaluate(sceneIs('battle'))); i += 1) {
      await press('Space');
      await wait(300);
    }
    await until(sceneIs('battle'), 'the Onix’s fight');
    for (let i = 0; i < 60; i += 1) {
      const view = await battle();
      if (view?.commands?.length > 0 && view.mode === 'main') return;
      if (view?.message?.complete) await press('Space');
      await wait(300);
    }
    throw new Error(`never saw the command menu: ${JSON.stringify(await battle())}`);
  };
  /** Moves the battle cursor onto the command starting `label` and presses it. */
  const pick = async (label) => {
    const target = (await battle()).commands.findIndex((text) => text.toUpperCase().startsWith(label.toUpperCase()));
    if (target < 0) throw new Error(`no ${label} in ${JSON.stringify((await battle()).commands)}`);
    for (const key of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown']) {
      if ((await battle())?.cursor === target) break;
      await press(key);
      await wait(150);
    }
    await wait(500);
    await press('Space');
    await wait(400);
  };
  /** RUN until it works: the menu says the odds ("RUN 46%"), and a failed try is a turn. */
  const runAway = async () => {
    for (let attempt = 0; attempt < 30 && (await page.evaluate(sceneIs('battle'))); attempt += 1) {
      const view = await battle();
      if (view?.mode === 'main' && view.commands?.length > 0) await pick('RUN');
      else {
        await press('Space');
        await wait(300);
      }
    }
    await until(sceneIs('world'), 'the world after running');
    await wait(600);
    await clearDialog();
  };

  const putPlayer = (tile, facing) =>
    page.evaluate(`(() => { const w = ${WORLD}; const t = ${JSON.stringify(tile)};
      const dy = w.player.y - w.currentTile.y * 16; w.targetTile = null; w.currentTile = { ...t };
      w.setPlayerPosition(t.x * 16, t.y * 16 + dy); w.facing = ${JSON.stringify(facing)}; w.partner?.tuckIn?.(); w.cameras.main.centerOn(w.player.x + 8, w.player.y + 16); })()`);
  /** Where the Sleeper's figure stands now, or null when it is not on the map. */
  const onix = () =>
    page.evaluate(`(() => { const w = ${WORLD}; const e = w.currentMap.entities.find((each) => each.id === ${JSON.stringify(SLEEPER?.id ?? '')});
      if (!e || w.wasMet(e)) return null; const f = w.idleFigureOf(e.id); return { ...(f ? f.position : e.position), phase: f?.pursuit?.phase ?? null }; })()`);

  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(`document.readyState === 'complete'`);
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(`document.readyState === 'complete'`);
  await deploy(page, url.href, { press, click, until, wait, paused: !real, insertion: 'greystone-vale-stepping-stones', starter: 'Squirtle', level: 12, pack: ['potion:0'] });
  await until(sceneIs('world'), 'the raid');
  await wait(600);
  await clearDialog();
  SLEEPER = await page.evaluate(`(() => { const e = ${WORLD}.currentMap.entities.find((each) => each.pokemon === 'onix' && each.wildLevel === 12 && !each.guards); return e ? { id: e.id, x: e.position.x, y: e.position.y } : null; })()`);
  if (!SLEEPER) throw new Error('no Sleeper on the map');
  const home = { x: SLEEPER.x, y: SLEEPER.y };
  // Beside it on the west, facing it.
  const beside = { x: home.x - 1, y: home.y };
  await putPlayer(beside, 'right');
  await wait(600);
  await page.screenshot(`${outDir}/1-beside-the-sleeper.png`);
  await press('Space');
  await wait(300);
  check(await page.evaluate(`${WORLD}.pendingWildBattle?.speciesId === 'onix'`), 'SPACE at the Sleeper brings on its fight');
  await intoTheFight();
  await page.screenshot(`${outDir}/2-the-fight.png`);
  await runAway();
  await wait(300);
  const back = await onix();
  await page.screenshot(`${outDir}/3-after-running.png`);
  check(back !== null, `run from, it is still there (${JSON.stringify(back)})`);
  if (back) {
    // Walk west, a tile at a time, three tiles off, and watch it follow.
    const trail = [];
    for (const [index, key] of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft'].entries()) {
      await step(key);
      trail.push(await onix());
      if (index === 2) await page.screenshot(`${outDir}/4-walked-off.png`);
    }
    for (let i = 0; i < 6; i += 1) {
      await wait(500);
      trail.push(await onix());
    }
    await page.screenshot(`${outDir}/5-it-follows.png`);
    const furthest = Math.max(...trail.filter(Boolean).map((at) => Math.abs(at.x - home.x) + Math.abs(at.y - home.y)));
    check(furthest > 0, `it follows the player off its spot (trail ${JSON.stringify(trail.map((at) => at && [at.x, at.y]))})`);
    const player = await tile();
    check(trail.every((at) => at && Math.abs(at.x - player.x) + Math.abs(at.y - player.y) >= 1), 'it never stands on the player');
    for (let i = 0; i < 30 && (await onix())?.phase !== null; i += 1) await wait(500);
    const settled = await onix();
    await page.screenshot(`${outDir}/6-gone-home.png`);
    check(settled && settled.x === home.x && settled.y === home.y && settled.phase === null, `it gives up and goes home (${JSON.stringify(settled)})`);
    // Back beside it, SPACE is the fight again.
    await putPlayer(beside, 'right');
    await wait(300);
    await press('Space');
    await wait(300);
    check(await page.evaluate(`${WORLD}.pendingWildBattle?.speciesId === 'onix'`), 'SPACE at it again brings on the fight again');
  }
} finally {
  await page.close();
  await browser.close();
}
if (failures.length > 0) {
  console.error(`${failures.length} check(s) failed`);
  process.exit(before ? 0 : 1);
}
console.log('a standing Pokemon run from, played end to end');
