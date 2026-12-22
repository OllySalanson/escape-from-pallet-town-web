// A fight's buttons are a fingertip tall on an upright phone, however short.
// At 375x667 a move and a ball were 20 pixels tall over a black gap where the
// raid's keys had stood (the new-phone testers, 22 Dec 2026), and an iPhone with
// its browser's bars up is as short.
//
//   node tools/playtest/fightButtons.mjs <test-mode pixels build url> <out dir> [--size=375x667@2] [--before]
//
// Deploys a new save on a phone, meets a wild Pokemon as the grass has it, and
// measures every button of the commands, the moves and the balls in CSS pixels as
// a finger finds them. A move and a ball are then pressed near the foot of their
// buttons by real touches, the party is opened over the fight and shut, and the
// fight is left. It fails if a button is under 40 pixels, a press misses, the
// d-pad or OK has moved, or the picture is drawn out of its place for a frame as
// the fight opens and shuts; `--before` only prints and photographs.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: fightButtons.mjs <test-mode build url> <out dir> [--size=375x667@2] [--before]');
mkdirSync(out, { recursive: true });
const size = args.find((arg) => arg.startsWith('--size='))?.slice(7) ?? '375x667@2';
const [width, height, deviceScaleFactor] = size.split(/[x@]/).map(Number);
const before = args.includes('--before');
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const LEAST = 40;

const browser = await launchBrowser({ window: { width, height } });
let bad = 0;
try {
  const page = await browser.openPage('about:blank');
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, 50)`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / 50)));
  // The pad looks at the keys five times a second by the real clock, whatever the game's does.
  const padSettles = () => sleep(450);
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
    await step(2);
  };
  const say = (ok, line) => {
    if (!ok) bad += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`);
  };
  const shoot = (name) => page.screenshot(`${out}/${name}.png`);
  const BATTLE = `${GAME}.scene.getScene('battle')`;
  const mode = () => page.evaluate(`${BATTLE}.mode`);
  /** Every button on the panel, as a finger finds it: its words and its box in CSS pixels. */
  const buttons = () => page.evaluate(`(() => { const b = ${BATTLE}; const cam = b.cameras.main; const rect = b.game.canvas.getBoundingClientRect();
    const o = cam.getWorldPoint(0, 0), u = cam.getWorldPoint(1, 1); const kx = rect.width / b.scale.width, ky = rect.height / b.scale.height;
    const css = (box) => ({ x: rect.left + (box.x - o.x) / (u.x - o.x) * kx, y: rect.top + (box.y - o.y) / (u.y - o.y) * ky, width: box.width / (u.x - o.x) * kx, height: box.height / (u.y - o.y) * ky });
    // The touch areas are in the panel's own container, not among the scene's children.
    const inside = (list) => list.flatMap((each) => [each, ...inside(each.list ?? [])]);
    const live = inside(b.children.list).filter((each) => each.input?.enabled && each.visible);
    return b.commandTexts.map((text) => { const words = text.getBounds(); const middle = { x: words.x + 4, y: words.centerY };
      const over = live.map((each) => each.getBounds()).filter((box) => box.contains(middle.x, middle.y)).sort((one, other) => other.height - one.height)[0] ?? words;
      return { said: text.text.trim(), ...css(over) }; }); })()`);
  const thumbs = () => page.evaluate(`(() => { const box = (at) => { const r = document.querySelector(at)?.getBoundingClientRect(); return r ? [r.x, r.y, r.width, r.height].map(Math.round).join(',') : 'gone'; }; return { dpad: box('.tp-dpad'), ok: box('.tp-ok'), back: box('.tp-back') }; })()`);
  const game = () => page.evaluate(`(() => { const r = ${GAME}.canvas.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); })()`);
  /** How far the picture is drawn from the box it is laid out in, whenever that was not at all. */
  const adrift = [];
  const watchPicture = async () => {
    const off = await page.evaluate(`(() => { const canvas = ${GAME}.canvas.getBoundingClientRect(), box = document.getElementById('app').getBoundingClientRect(); return [canvas.x - box.x, canvas.y - box.y].map(Math.round); })()`);
    if (off.some((by) => by !== 0)) adrift.push(off.join(','));
  };
  const measure = async (what) => {
    const all = await buttons();
    const least = Math.min(...all.map((button) => button.height));
    say(least >= LEAST - 0.5, `${what}: ${all.map((button) => button.said).join(', ')} - ${least.toFixed(1)} pixels tall`);
    return all;
  };
  const foot = (button) => [button.x + button.width / 2, button.y + button.height - 3];
  const toCommands = async () => {
    for (let i = 0; i < 120 && (await mode()) !== 'main'; i += 1) {
      await press('Space');
      await wait(250);
    }
    if ((await mode()) !== 'main') throw new Error('never reached the commands');
    await wait(600);
  };

  await emulateDevice(page, { width, height, deviceScaleFactor, mobile: true, touch: true });
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  const pack = ['potion:2', 'poke-ball:3', 'great-ball:2'];
  await deploy(page, url.href, { press, click, until, wait, paused: true, starter: 'Squirtle', level: 8, stash: pack, pack });
  for (let i = 0; i < 60 && (await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); return Boolean(w.arrival || w.cutscene || w.dialogBox?.visible); })()`)); i += 1) {
    await press('Space');
    await wait(200);
  }
  await touch([4, 4]);
  await wait(300);
  await padSettles();
  await wait(100);
  const raidThumbs = await thumbs();
  const raidGame = await game();
  await shoot('raid');

  await page.evaluate(`(${GAME}.scene.getScene('world').transitionToBattle({ wild: { speciesId: 'meowth', level: 3, shiny: false }, teachingBattle: false }), true)`);
  // Every tenth of a second as it opens, so a picture that jumps is seen to.
  for (let i = 0; i < 24; i += 1) {
    await step(2);
    await sleep(60);
    await watchPicture();
    await shoot(`opening-${String(i).padStart(2, '0')}`);
  }
  say(adrift.length === 0, `the picture as the fight opens: ${adrift.length === 0 ? 'in its place in every frame' : `${adrift.length} of 24 frames off it, by ${adrift[0]}`}`);
  adrift.length = 0;
  await until(sceneIs('battle'), 'the fight');
  await toCommands();
  await padSettles();
  await wait(100);
  const fightThumbs = await thumbs();
  console.log(`the game is ${raidGame} in the raid and ${await game()} in the fight`);
  say(JSON.stringify(fightThumbs) === JSON.stringify(raidThumbs), `the thumbs: d-pad ${fightThumbs.dpad}, OK ${fightThumbs.ok}${JSON.stringify(fightThumbs) === JSON.stringify(raidThumbs) ? ', where they stood in the raid' : `, and stood at ${JSON.stringify(raidThumbs)}`}`);
  const commands = await measure('the commands');
  await shoot('commands');

  await touch(foot(commands.find((button) => /FIGHT/i.test(button.said))));
  await wait(400);
  say((await mode()) === 'moves', `FIGHT pressed near its foot: ${await mode()}`);
  const moves = await measure('the moves');
  await shoot('moves');
  await touch(foot(moves[1] ?? moves[0]));
  await wait(200);
  say((await mode()) !== 'moves', `${(moves[1] ?? moves[0]).said} pressed near its foot: ${(await mode()) !== 'moves' ? 'used' : 'nothing'}`);
  await toCommands();

  // The party over the fight, and back: the fight is as it was.
  const fightGame = await game();
  await touch(foot((await buttons()).find((button) => /POK|TEAM|SWITCH/i.test(button.said))));
  await wait(500);
  await padSettles();
  await wait(100);
  await shoot('party');
  await press('Escape');
  await wait(500);
  await padSettles();
  await wait(100);
  say((await game()) === fightGame, `the fight after the party: ${await game()}, was ${fightGame}`);
  await toCommands();

  await touch(foot((await buttons()).find((button) => /BALL/i.test(button.said))));
  await wait(400);
  const balls = await measure('the balls');
  await shoot('balls');
  const wasBalls = await page.evaluate(`${BATTLE}.bag.count('great-ball')`);
  const great = balls.find((button) => /GREAT/i.test(button.said));
  if (great) {
    await touch(foot(great));
    await wait(300);
    const now = await page.evaluate(`${BATTLE}.bag.count('great-ball')`);
    say(now === wasBalls - 1, `GREAT BALL pressed near its foot: ${now === wasBalls - 1 ? 'thrown' : 'not thrown'}`);
  } else say(false, `no GREAT BALL among ${balls.map((button) => button.said).join(', ')}`);

  // Out of the fight, however it ends, and the raid has its keys and its size again.
  for (let i = 0; i < 400 && !(await page.evaluate(sceneIs('world'))); i += 1) {
    const now = await mode();
    if (now === 'main') {
      const run = (await buttons()).find((button) => /RUN/i.test(button.said));
      await touch(foot(run));
    } else await press(i % 3 === 2 ? 'Escape' : 'Space');
    await wait(250);
  }
  for (let i = 0; i < 15; i += 1) {
    await step(2);
    await sleep(60);
    await watchPicture();
  }
  say(adrift.length === 0, `the picture as the raid comes back: ${adrift.length === 0 ? 'in its place in every frame' : `${adrift.length} of 15 frames off it, by ${adrift[0]}`}`);
  await padSettles();
  await wait(100);
  await shoot('raid-again');
  say((await game()) === raidGame, `the raid again: ${await game()}, was ${raidGame}`);
  console.log(bad === 0 ? `fightButtons: every button at ${size} is a fingertip's` : `fightButtons: ${bad} at ${size} ${bad === 1 ? 'is' : 'are'} not right`);
} finally {
  await browser.close();
}
if (bad > 0 && !before) process.exitCode = 1;
