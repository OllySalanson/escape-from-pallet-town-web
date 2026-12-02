// A fight played by mouse, the way the fresh-player playtest (2 Dec 2026)
// played it: a wild fight in a raid, the pointer moved on to RUN as the
// commands come up, and one click. Before the fix the click landed inside the
// commands' arming (`RELEASE_ARMING_MS`), RUN lit gold and nothing happened.
// Also checks the arming still holds for a pointer that was resting on RUN as
// they came up, which is a click meant for the line before, and for the second
// click of a double click on BALL, which lands on the ball list the first opened.
//
//   node tools/playtest/battleClick.mjs <test-mode build url> <out dir> [--port=N] [--before]
//
// Stepped, with real mouse events through CDP. With --before it photographs
// and prints what happened without asserting, for a build from before the fix.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, deploy, deployOptions, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: battleClick.mjs <test-mode build url> <out dir> [--port=N] [--before]');
mkdirSync(out, { recursive: true });
const before = args.includes('--before');
const when = before ? 'before' : 'after';
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const window = { width: 1280, height: 800 };
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
const world = `${GAME}.scene.getScene('world')`;
const battle = `${GAME}.scene.getScene('battle')`;
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};

try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 900; i += 1) {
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
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  await deploy(page, url.href, { press, click, until, wait, paused: true, ...deployOptions(args), raids: option('raids', '2') });
  await until(sceneIs('world'), 'the raid');
  for (let i = 0; i < 12 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) {
    await press('Space');
    await wait(250);
  }

  /** Where a command's middle is on the page, through the battle camera (it is scrolled to centre the fight). */
  const rowAt = (label) =>
    page.evaluate(`(() => {
      const b = ${battle}; const c = ${GAME}.canvas.getBoundingClientRect(); const k = c.width / b.scale.width;
      const run = b.commandTexts.find((t) => t.text.includes(${JSON.stringify(label)})); const r = run.getBounds(); const cam = b.cameras.main;
      return { x: c.left + (r.x + r.width / 2 - cam.scrollX) * k, y: c.top + (r.y + r.height / 2 - cam.scrollY) * k };
    })()`);
  const mouse = (type, at) =>
    page.send('Input.dispatchMouseEvent', {
      type, x: at.x, y: at.y, button: type === 'mouseMoved' ? 'none' : 'left',
      buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1,
    });
  /** A wild fight, read on until its commands are up; how long ago they came up. */
  const commandsUp = async (species) => {
    await page.evaluate(`void ${world}.transitionToBattle({ wild: { speciesId: ${JSON.stringify(species)}, level: 2 }, teachingBattle: false })`);
    await until(`${GAME}.scene.isActive('battle')`, 'the fight');
    for (let i = 0; i < 80 && !(await page.evaluate(`${battle}.mode === 'main' && ${battle}.commandTexts.some((t) => t.text.includes('RUN'))`)); i += 1) {
      await page.evaluate(`${GAME}.stepFrames(1, 100)`);
      if (await page.evaluate(`${battle}.mode !== 'main' && ${battle}.dialog?.isCurrentMessageComplete`)) await press('Space');
    }
    return page.evaluate(`${battle}.time.now - ${battle}.commandsBackAt`);
  };
  const fightOn = () => page.evaluate(`${GAME}.scene.isActive('battle') && ${battle}.mode === 'main'`);

  // 1. Aimed: the pointer goes on to RUN as the commands come up, and clicks.
  await commandsUp('pidgey');
  // The rows are hit-tested from the frame after they are first drawn.
  await page.evaluate(`${GAME}.stepFrames(1, 50)`);
  const at = await rowAt('RUN');
  await mouse('mouseMoved', { x: at.x - 200, y: at.y });
  await mouse('mouseMoved', at);
  await page.evaluate(`${GAME}.stepFrames(1, 50)`);
  const since = await page.evaluate(`${battle}.time.now - ${battle}.commandsBackAt`);
  await mouse('mousePressed', at);
  await mouse('mouseReleased', at);
  await page.evaluate(`${GAME}.stepFrames(2, 100)`);
  const ran = !(await fightOn());
  const line = await page.evaluate(`${GAME}.scene.isActive('battle') ? ${battle}.dialog?.textObject?.text ?? '' : ''`);
  console.log(`clicked RUN ${Math.round(since)}ms after the commands came up: ${ran ? `ran ("${line}")` : 'nothing happened'}`);
  await page.screenshot(`${out}/${when}-one-click-on-run.png`);
  if (!before) check(ran, 'one aimed click on RUN runs, even inside the arming');

  // 2. Resting: the pointer is already on RUN as the next fight's commands come up.
  for (let i = 0; i < 60 && (await page.evaluate(`${GAME}.scene.isActive('battle')`)); i += 1) {
    await press('Space');
    await wait(300);
  }
  await until(`${GAME}.scene.isActive('world') && !${world}.isWarping`, 'back in the raid');
  await commandsUp('rattata');
  await page.evaluate(`${GAME}.stepFrames(1, 50)`);
  const resting = await rowAt('RUN');
  await mouse('mousePressed', resting);
  await mouse('mouseReleased', resting);
  await page.evaluate(`${GAME}.stepFrames(1, 100)`);
  if (!before) check(await fightOn(), 'a click from a pointer resting there as they came up is still held off');

  // 3. A double click on BALL, long after the commands came up: the first opens
  // the ball list under the pointer, and the second must not throw from it.
  await page.evaluate(`${GAME}.stepFrames(6, 100)`);
  const ball = await rowAt('BALL');
  await mouse('mouseMoved', { x: ball.x, y: ball.y - 30 });
  await mouse('mouseMoved', ball);
  await page.evaluate(`${GAME}.stepFrames(1, 50)`);
  for (const type of ['mousePressed', 'mouseReleased']) await mouse(type, ball);
  await page.evaluate(`${GAME}.stepFrames(2, 50)`);
  for (const type of ['mousePressed', 'mouseReleased']) await mouse(type, ball);
  await page.evaluate(`${GAME}.stepFrames(2, 50)`);
  const after = await page.evaluate(`JSON.stringify({ mode: ${battle}.mode, balls: ${battle}.commandTexts.map((t) => t.text) })`);
  console.log(`double click on BALL: ${after}`);
  if (!before) check(JSON.parse(after).mode === 'balls', 'a double click on BALL opens the ball list and throws nothing');
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.error(`${failures.length} claim(s) did not hold`);
  process.exit(1);
}
