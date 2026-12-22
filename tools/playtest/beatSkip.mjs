// The key that cuts a watched beat short, drawn while it can (`BaseScene.showBeatSkip`):
// coming home to the cloud lifting and the raid played back. Two of five fresh
// players watched beats with ESC working and nothing on screen saying so
// (usability test, 12 Dec 2026). Plays a first raid a little way out and caught, as
// `pitReplay.mjs` does, and home with the first replay already talked over, so the
// one played is a key's to cut. A picture of each, and with --phone the same on an
// upright phone in touch play, where the key is the pad's BACK. With --first the
// save has watched none yet: a press as it starts is let by, SKIP comes up, and one
// press ends it (a tired player pressed SPACE at that one forty times, the
// non-gamer playtest, 22 Dec 2026). With --before it takes the same pictures and
// checks nothing, for a build from before the change.
//
//   node tools/playtest/beatSkip.mjs <test-mode build url> <out dir> [--port=N] [--phone] [--first] [--before]
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
const port = args.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
const before = args.includes('--before');
const first = args.includes('--first');
const phone = args.includes('--phone') ? { ...DEVICES.portrait, deviceScaleFactor: 2 } : null;
if (!base || !outDir) {
  throw new Error('usage: beatSkip.mjs <test-mode build url> <out dir> [--port=N] [--phone] [--first] [--before]');
}
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const window = phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 };
const browser = port ? attachBrowser(Number(port), { window }) : await launchBrowser({ window });
const HALL = `${GAME}.scene.getScene('base')`;
const WORLD = `${GAME}.scene.getScene('world')`;
const SKIP = `(${HALL}?.hintShown ?? '')`;
const failures = [];
const check = (ok, what) => {
  if (before) return;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
const page = await browser.openPage('about:blank');
try {
  if (phone) {
    await emulateDevice(page, phone);
  }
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
  // A key press takes a phone out of touch play; a finger's pointer put back on the page (not the canvas) brings it back for the picture.
  const shot = async (name) => {
    if (phone) {
      await page.evaluate(`document.body.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }))`);
      await wait(100);
    }
    await page.screenshot(`${outDir}/${name}.png`);
    console.log(`     ${outDir}/${name}.png`);
  };
  const readThrough = async () => {
    for (let i = 0; i < 60; i += 1) {
      const busy = await page.evaluate(`(() => { const w = ${GAME}.describe().scene.world; return Boolean(w && (w.dialogue || w.choice || w.busy)); })()`);
      if (!busy) return;
      await press('Space');
      await wait(300);
    }
  };
  const walkAway = () =>
    page.evaluate(`(() => {
      const w = ${WORLD}; const from = w.currentTile;
      const key = (p) => p.x + ',' + p.y; const ways = [['ArrowUp',0,-1],['ArrowDown',0,1],['ArrowLeft',-1,0],['ArrowRight',1,0]];
      const seen = new Map([[key(from), null]]); let frontier = [from];
      for (let reach = 0; reach < 14 && frontier.length; reach += 1) {
        const next = [];
        for (const at of frontier) for (const [code, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || w.isBlocked(n)) continue; seen.set(key(n), [code, key(at)]); next.push(n); }
        frontier = next;
      }
      const far = frontier[0]; if (!far) return [];
      const path = []; let k = key(far); while (seen.get(k)) { const [c, p] = seen.get(k); path.unshift(c); k = p; } return path; })()`);

  await page.send('Page.navigate', { url: url.toString() });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  // --- 1. A first raid: a little way out, then caught ------------------------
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
  const resultUp = `Boolean(document.querySelector('[data-continue]'))`;
  for (let i = 0; i < 300 && !(await page.evaluate(resultUp)); i += 1) {
    // Held to 1 HP through the fight: a mashed one at full health is won as often as not, and this raid is to be lost.
    await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); const s = b?.sys.isActive() ? b.state : null; if (s?.player?.currentHp > 1) b.state = { ...s, player: { ...s.player, currentHp: 1 } }; })()`);
    await press('Space');
    await wait(i < 40 ? 2000 : 400);
  }
  if (!(await page.evaluate(resultUp))) {
    await shot('0-not-over');
    throw new Error('the raid never ended');
  }

  // --- 2. Home: the first replay already talked over, unless --first asks for that one --
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress; p.firstWordsHeard = [...new Set([...(p.firstWordsHeard ?? []), ...(${first} ? [] : ['replay'])])]; p.cloudLifted = 0; p.cloudEarned = 1; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  // The card takes no press while it arrives, so a click then is one that never was.
  await until(`document.querySelector('[data-continue]')?.disabled === false`, 'the way back');
  await page.evaluate(`document.querySelector('[data-continue]').click()`);
  await until(`${GAME}.scene.isActive('base') && ${HALL}.ready`, 'the hall');
  await wait(1500);
  for (let i = 0; i < 8 && (await page.evaluate(`${HALL}.dialogBox.visible`)); i += 1) {
    await press('Space');
    await wait(400);
  }
  if (first) {
    // The press still in the hand as it starts, let by with no SKIP up to promise otherwise.
    const starting = await page.evaluate(SKIP);
    await press('Space');
    await wait(200);
    check(await page.evaluate(`Boolean(${HALL}.replay)`), 'a press as it starts does not cut a first replay');
    check(starting !== '[ESC] SKIP', 'and SKIP is not up until one would');
  }
  const walkAt = `(${HALL}.replay ? Math.round(${HALL}.replay.elapsedMs - ${HALL}.replay.downAtMs - 700) : null)`;
  for (let i = 0; i < 200 && ((await page.evaluate(walkAt)) ?? -1) < 1500; i += 1) {
    if ((await page.evaluate(walkAt)) === null && !(await page.evaluate(`Boolean(${HALL}.fogLift)`))) break;
    await wait(100);
  }
  await shot('1-the-replay');
  check(await page.evaluate(`Boolean(${HALL}.replay) && ${SKIP} === '[ESC] SKIP'`), 'the replay draws [ESC] SKIP');
  await press(first ? 'Space' : 'Escape');
  await wait(300);
  check(await page.evaluate(`!${HALL}.replay && ${SKIP} !== '[ESC] SKIP'`), `${first ? 'one SPACE' : 'ESC'} cuts it, and SKIP goes with it`);
  await shot('2-cut');
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
