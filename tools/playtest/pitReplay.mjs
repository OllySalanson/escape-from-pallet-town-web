// The pit plays the last raid back (`world/raidMemory.ts` `replayAt`, the
// portal in `base/arenaPortalView.ts`), played as a new player meets it: a
// first raid walked a little way with the team on 1 HP, caught by the first
// raid's hunter where it stood, and home to THE RAID ARENA with Oak still at
// the rail. Oak's words on arriving come first and the replay waits under
// them; then the portal goes down to the walk, comes into focus on the place,
// draws the walk and the hunter's run after it, each figure walking its own;
// SKIP is up from the moment a key would cut it; Oak says who it was, BLUE
// climbs out of the pit, reads the walk like homework and goes back over the
// rail. Fails on any of it, with a picture of each. With --before it plays the
// same raid and only photographs coming home, for a build from before the
// replay (`docs/screens/pit-replay/`).
//
//   node tools/playtest/pitReplay.mjs <test-mode build url> <out dir> [--port=N] [--before]
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
const port = args.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
const before = args.includes('--before');
if (!base || !outDir) {
  throw new Error('usage: pitReplay.mjs <test-mode build url> <out dir> [--port=N] [--before]');
}
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const browser = port ? attachBrowser(Number(port), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
const WORLD = `${GAME}.scene.getScene('world')`;
const HALL = `${GAME}.scene.getScene('base')`;
const DESCRIBE = `${GAME}.describe()`;
/** How far the first raid walks before it stands and waits to be caught, in steps. */
const WALK_STEPS = 14;
const page = await browser.openPage('about:blank');
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
try {
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 400; i += 1) {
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
  const shot = async (name) => {
    await page.screenshot(`${outDir}/${name}.png`);
    console.log(`     ${outDir}/${name}.png`);
  };
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress`);
  const readThrough = async () => {
    for (let i = 0; i < 60; i += 1) {
      const busy = await page.evaluate(`(() => { const w = ${DESCRIBE}.scene.world; return Boolean(w && (w.dialogue || w.choice || w.busy)); })()`);
      if (!busy) return;
      await press('Space');
      await wait(300);
    }
  };
  /** The arrows from where the player stands to the first tile this many steps away over the scene's own collision. */
  const walkAway = () =>
    page.evaluate(`(() => {
      const w = ${WORLD}; const from = w.currentTile;
      const key = (p) => p.x + ',' + p.y; const ways = [['ArrowUp',0,-1],['ArrowDown',0,1],['ArrowLeft',-1,0],['ArrowRight',1,0]];
      const seen = new Map([[key(from), null]]); let frontier = [from];
      for (let reach = 0; reach < ${WALK_STEPS} && frontier.length; reach += 1) {
        const next = [];
        for (const at of frontier) for (const [code, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || w.isBlocked(n)) continue; seen.set(key(n), [code, key(at)]); next.push(n); }
        frontier = next;
      }
      const far = frontier[0]; if (!far) return [];
      const path = []; let k = key(far); while (seen.get(k)) { const [c, p] = seen.get(k); path.unshift(c); k = p; } return path; })()`);

  // --- 1. A first raid: a little way out, then caught -----------------------
  await page.send('Page.navigate', { url: url.toString() });
  // A new player: nothing left on this origin from a run before.
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await deploy(page, url.toString(), { press, click, until, wait, paused: true, hp: 1 });
  await until(sceneIs('world'), 'the raid');
  await wait(1500);
  await readThrough();
  for (const code of await walkAway()) {
    await press(code);
    await wait(260);
    await readThrough();
  }
  // Standing there, the first raid's hunter comes for the team on 1 HP.
  const resultUp = `Boolean(document.querySelector('[data-continue]'))`;
  for (let i = 0; i < 300 && !(await page.evaluate(resultUp)); i += 1) {
    // Held to 1 HP through the fight: a mashed one at full health is won as often as not, and this raid is to be lost.
    await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); const s = b?.sys.isActive() ? b.state : null; if (s?.player?.currentHp > 1) b.state = { ...s, player: { ...s.player, currentHp: 1 } }; })()`);
    await press('Space');
    await wait(i < 40 ? 2000 : 400);
  }
  if (!(await page.evaluate(resultUp))) {
    await shot('0-not-over');
  }
  check(await page.evaluate(resultUp), 'the raid is lost, and the result is up');
  const memory = (await saved()).raidMemory;
  console.log('     walk:', JSON.stringify(memory?.trail));
  console.log('     chase:', JSON.stringify(memory?.chase));
  if (!before) {
    check((memory?.trail?.times?.length ?? 0) > 0, 'the walk is kept with when each of it was walked');
    check((memory?.chase?.times?.length ?? 0) > 0, 'and the hunter after the player beside it');
  }

  // --- 2. Home: words first, then the replay --------------------------------
  // Oak's lab still under the harbour's cloud, as on a first raid home, so he is at the rail.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.cloudLifted = 0; save.raidProgress.cloudEarned = 1; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  if (before) {
    // The card takes no press while it arrives, so a click then is one that never was.
    await until(`document.querySelector('[data-continue]')?.disabled === false`, 'the way back');
    await page.evaluate(`document.querySelector('[data-continue]').click()`);
  } else {
    // Left as the veteran hunt left it (2 Dec 2026): the full report with L,
    // out with ESC, and ENTER pressed in the hall at once. That ENTER cut the
    // first replay short and opened the jump card under Oak's words: the first
    // one a save is to have talked over lets a press by for as long as a film does.
    await wait(2000);
    await press('KeyL');
    await wait(800);
    await press('Escape');
  }
  await until(`${GAME}.scene.isActive('base') && ${HALL}.ready`, 'the hall');
  await wait(1500);
  if (before) {
    await shot('before-1-words');
    for (let i = 0; i < 6 && (await page.evaluate(`${HALL}.dialogBox.visible`)); i += 1) {
      await press('Space');
      await wait(400);
    }
    for (const [ms, name] of [[1500, 'before-2-the-cloud'], [4000, 'before-3-the-hall']]) {
      await wait(ms);
      await shot(name);
    }
  } else {
    const replayAt = `(${HALL}.replay ? Math.round(${HALL}.replay.elapsedMs) : null)`;
    const arriving = await page.evaluate(`({ box: ${HALL}.dialogBox.visible ? ${HALL}.dialogBox.textObject.text : '', replay: ${replayAt} })`);
    check(arriving.replay !== null, 'the pit has the raid to play back');
    if (arriving.box) {
      await shot('1-words-first');
      await wait(1500);
      check((await page.evaluate(replayAt)) === arriving.replay, 'and it waits while the words said on arriving are read');
      await press('Space');
      await wait(300);
    }
    // ENTER, as soon as nothing is being said: the first replay plays on.
    await press('Enter');
    await wait(300);
    check((await page.evaluate(replayAt)) !== null, 'an ENTER pressed as it starts does not cut the first replay short');
    check(!(await page.evaluate(`Boolean(${HALL}.arenaPanel)`)), 'and opens no card over the homecoming');
    // Pictures by how far into the walk it is: after the cloud, if it lifted, and the way down.
    const walkAt = `(${HALL}.replay ? Math.round(${HALL}.replay.elapsedMs - ${HALL}.replay.downAtMs - 700) : null)`;
    const shots = [[-350, '2-going-down'], [150, '3-in-focus'], [1500, '4-the-walk'], [4000, '5-the-red-one'], [4900, '6-caught']];
    let taken = 0;
    for (let i = 0; i < 300; i += 1) {
      const ms = await page.evaluate(walkAt);
      if (ms === null && taken > 0) break;
      if (ms !== null && taken < shots.length && ms >= shots[taken][0]) {
        if (shots[taken][1] === '5-the-red-one') {
          const walking = await page.evaluate(`(() => { const w = ${HALL}.portal?.walkers; return w ? [w.player, w.chaser].map((f) => (f?.visible ? f.texture.key : null)) : null; })()`);
          check(walking?.every(Boolean), `the player's own figure walks the gold line and the hunter's the red one (${JSON.stringify(walking)})`);
          check(await page.evaluate(`${HALL}.hintShown === '[ESC] SKIP'`), 'and [ESC] SKIP is up: a key cuts the first one too');
        }
        await shot(shots[taken][1]);
        taken += 1;
      }
      await wait(100);
    }
    check(taken === shots.length, 'the pit plays the raid back, going down to it, the walk and the red one after it');

    // --- 3. Talked over, once: Oak, then BLUE out of the pit ------------------
    // At real speed: BLUE's climb is tweened, and a tween hardly moves on a stepped frame.
    await page.evaluate(`${GAME}.resumeLoop()`);
    const box = () => page.evaluate(`${HALL}.dialogBox.visible ? ${HALL}.dialogBox.textObject.text : ''`);
    const blueUp = () => page.evaluate(`Boolean(${HALL}.rivalAtTheRail)`);
    const said = [];
    /** Whether the portal was still down on the walk while each line was up. */
    const portalDown = [];
    for (let i = 0; i < 60 && said.length < 2; i += 1) {
      const text = await box();
      if (!text || said.includes(text)) {
        await sleep(250);
        continue;
      }
      await sleep(2200);
      said.push(await box());
      portalDown.push(await page.evaluate(`Boolean(${HALL}.portal?.open)`));
      await shot(`${6 + said.length * 2 - 1}-said`);
      // A plain tap: a stepped press would put the loop to sleep under BLUE's climb.
      await page.tap('Space');
      await page.evaluate(`${GAME}.resumeLoop()`);
      await sleep(300);
      if (await blueUp()) {
        await shot(`${6 + said.length * 2}-blue-over-the-rail`);
      }
    }
    await sleep(1500);
    await shot('11-gone');
    console.log('     said:', JSON.stringify(said));
    check(/^OAK: ".+ (was right behind you|caught up, and lost)!"$/.test(said[0] ?? ''), 'Oak says who it was');
    check(portalDown[0] === true, 'with the portal still down on the walk and the red line in it');
    check(/^BLUE: ".+\. Predictable\."$/.test(said[1] ?? ''), 'and BLUE climbs out of the pit and reads the walk like homework');
    check(!(await blueUp()), 'and goes back over the rail');
    check((await saved()).firstWordsHeard?.includes('replay'), 'and the save has heard it, so it is said once');
  }
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
