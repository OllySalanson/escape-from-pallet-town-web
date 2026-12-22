// Presses menu buttons as a player does and measures how each answers
// (`src/game/ui/pressDip.ts`, `src/game/ui/canvasDip.ts`).
//
//   node tools/playtest/pressDip.mjs <test-mode pixels build url> <out dir> [--port=CDP port] [--phone] [--before] [--fight]
//
// A new save in the harbour, its screens opened and pressed by mouse, by key
// and, with --phone (412x915, a real touch), by thumb. It fails unless a
// pressed button goes one game pixel down, comes a pixel proud and rests, all
// inside a fifth of a second; the control a redraw put in its place carries the
// dip on; a greyed button shakes and does not dip; the title's plate and a
// YES/NO box go down and come back. `--fight` goes into a raid instead and
// presses the battle's panel. `--before` only photographs, for a build from
// before there was a dip.
//
// Test mode keeps screens still unless the address asks, so the page is opened
// with `menumotion=1`. Each press is also written as a looping picture,
// `*-clip.png`, at the speed the game plays it: the page's clock is stopped for
// each frame.
import { mkdirSync, writeFileSync } from 'node:fs';
import { animatedPng, decodePng } from './apng.mjs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, deployOptions, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: pressDip.mjs <test-mode pixels build url> <out dir> [--port=N] [--phone] [--before]');
mkdirSync(out, { recursive: true });
const phone = args.includes('--phone');
const before = args.includes('--before');
const fight = args.includes('--fight');
const device = phone ? DEVICES.portrait : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };
const window = { width: device.width, height: device.height };
const when = `${phone ? 'phone' : 'laptop'}-${before ? 'before' : 'after'}`;
const url = `${base}?testmode=pixels&menumotion=1`;
const BASE = `${GAME}.scene.getScene('base')`;
const TITLE = `${GAME}.scene.getScene('title')`;

const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults.push(what);
};

/** Lets the page's own clock be stopped and moved on by hand, so each frame of a press can be photographed. */
const CLOCK = `(() => { const real = performance.now.bind(performance); let held = null, behind = 0;
  performance.now = () => held ?? real() - behind;
  window.__hold = () => { held = performance.now(); };
  window.__skip = (ms) => { held += ms; };
  window.__run = () => { behind = real() - held; held = null; }; })();`;

/** Watches every frame from now on: how far each button stands off its seat, in game pixels. */
const WATCH = `(() => { const seen = []; window.__seen = seen; const start = performance.now(); let on = true; window.__stopWatching = () => { on = false; return JSON.stringify(seen); };
  const look = () => { if (!on) return; const moved = [...document.querySelectorAll('button')].map((b) => ({ b, y: getComputedStyle(b).translate })).filter((each) => each.y !== 'none' && each.y !== '0px');
    const shaking = document.getAnimations().filter((a) => !(a instanceof CSSAnimation) && a.effect?.target?.tagName === 'BUTTON' && a.playState === 'running').length;
    seen.push({ ms: Math.round(performance.now() - start), moved: moved.map(({ b, y }) => ({ says: b.innerText.replace(/\\s+/g, ' ').trim().slice(0, 24) || b.className, y: Math.round(100 * Number.parseFloat(y.split(' ')[1] ?? '0') / (Number.parseFloat(getComputedStyle(b).getPropertyValue('--u')) || 2)) / 100 })), shaking });
    requestAnimationFrame(look); }; requestAnimationFrame(look); })()`;

const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
try {
  const page = await browser.openPage('about:blank', { init: CLOCK });
  if (phone) await emulateDevice(page, device);
  const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: 60_000 });
  const shot = (name) => page.screenshot(`${out}/${when}-${name}.png`);
  const watched = async (press, ms = 420) => {
    await page.evaluate(WATCH);
    await press();
    await sleep(ms);
    return JSON.parse(await page.evaluate('window.__stopWatching()'));
  };
  /** One frame of a clip: what is inside `clip` (CSS pixels), and how long it stands. */
  const frame = async (clip, holdMs) => {
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } });
    return { picture: decodePng(Buffer.from(data, 'base64')), holdMs };
  };
  const film = (name, frames) =>
    writeFileSync(`${out}/${when}-${name}-clip.png`, animatedPng(frames.map((each) => each.picture), frames.map((each) => each.holdMs)));
  /** A box of the page round what is pressed, whole pixels, inside the window. */
  const round = ([x, y], w, h) => ({ x: Math.max(0, Math.min(window.width - w, Math.round(x - w / 2))), y: Math.max(0, Math.min(window.height - h, Math.round(y - h / 2))), width: w, height: h });
  const mouse = (type, [x, y]) =>
    page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
  const touch = (type, at) => page.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  const down = (at) => (phone ? touch('touchStart', at) : mouse('mousePressed', at));
  const up = (at) => (phone ? touch('touchEnd') : mouse('mouseReleased', at));
  /** What a press drew: where the button stood on each frame it was off its seat, and for how long. */
  const reading = (frames) => {
    const off = frames.filter((frame) => frame.moved.length > 0);
    return { path: [...new Set(off.map((frame) => frame.moved[0].y))], says: [...new Set(off.map((frame) => frame.moved[0].says))], ms: off.length ? off.at(-1).ms - off[0].ms : 0, rested: frames.at(-1)?.moved.length === 0, shaking: frames.some((frame) => frame.shaking > 0) };
  };
  const dips = (name, frames, { long = false } = {}) => {
    const read = reading(frames);
    check(read.path[0] === 1 && read.path.slice(1).every((y) => y === -1) && read.rested && (long || read.ms <= 200), `${name}: ${read.says.join(' / ') || 'nothing moved'} went ${read.path.join(', then ')} px and ${read.rested ? 'rested' : 'did not rest'} in ${read.ms} ms`);
  };

  // --- a fight's panel, stepped -------------------------------------------------
  const battlePanel = async () => {
    const BATTLE = `${GAME}.scene.getScene('battle')`;
    const WORLD = `${GAME}.scene.getScene('world')`;
    const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
    const stepUntil = async (expression, what = expression) => {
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
      await stepUntil(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
      await wait(350);
    };
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title');
    await page.evaluate('localStorage.clear()');
    await page.send('Page.reload', {});
    await deploy(page, url, { press, click, until: stepUntil, wait, paused: true, ...deployOptions(args), raids: '2' });
    await stepUntil(sceneIs('world'), 'the raid');
    await page.evaluate(`void ${WORLD}.transitionToBattle({ wild: { speciesId: 'pidgey', level: 2 }, teachingBattle: false })`);
    await stepUntil(sceneIs('battle'), 'the fight');
    for (let i = 0; i < 200 && (await page.evaluate(`${BATTLE}.mode`)) !== 'main'; i += 1) {
      await press('Space');
      await wait(200);
    }
    await wait(1500);
    await shot('fight-0-rest');
    const seat = `${BATTLE}.commandContainer.y`;
    const seats = [await page.evaluate(seat)];
    await page.keyDown('Space');
    const panel = phone ? { x: 0, y: 200, width: 412, height: 420 } : { x: 160, y: 440, width: 960, height: 280 };
    const fightFilm = [await frame(panel, 900)];
    for (let step = 0; step < 8; step += 1) {
      await page.evaluate(`${GAME}.stepFrames(1, 16)`);
      seats.push(await page.evaluate(seat));
      fightFilm.push(await frame(panel, step === 7 ? 900 : 17));
      if (step === 1) await shot('fight-1-pressed');
    }
    film('fight', fightFilm);
    await page.keyUp('Space');
    check(seats[0] === 0 && Math.max(...seats) === 1 && seats.at(-1) === 0, `the battle's panel, FIGHT pressed, stood at ${seats.join(' ')} px and now lists ${await page.evaluate(`${BATTLE}.mode`)}`);
    await shot('fight-2-after');
  };

  const menus = async () => {
    // --- the title's plates, stepped --------------------------------------------
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title');
    await page.evaluate('localStorage.clear()');
    await page.send('Page.reload', {});
    await until(sceneIs('title'), 'the title');
    await page.tap('Space');
    await until(sceneIs('base'), 'the harbour');
    await until(`${BASE}?.takeStarterForDriver?.("squirtle") === true`, 'Squirtle off the table');
    await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      Object.assign(save.stash.items, { 'poke-ball': 6, 'great-ball': 2, potion: 5, 'mooring-rope': 2, 'lamp-oil': 2, money: 640 });
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title with a save');
    await sleep(300);
    await page.evaluate(`${GAME}.pauseLoop()`);
    // The chosen plate's own graphics: `plates` is a map from the choice to what is drawn of it.
    const plate = () => page.evaluate(`${TITLE}.plates?.get(${TITLE}.choice)?.things[0]?.y ?? null`);
    await page.evaluate(`${GAME}.stepFrames(2, 16)`);
    await shot('title-0-rest');
    const seats = [await plate()];
    const titleClip = phone ? { x: 0, y: 150, width: 412, height: 330 } : { x: 320, y: 250, width: 640, height: 350 };
    const titleFilm = [await frame(titleClip, 900)];
    await page.tap('Space');
    for (let step = 0; step < 8; step += 1) {
      await page.evaluate(`${GAME}.stepFrames(1, 16)`);
      seats.push(await plate());
      titleFilm.push(await frame(titleClip, step === 7 ? 500 : 17));
      if (step === 1) await shot('title-1-pressed');
    }
    film('title', titleFilm);
    check(seats[0] === 0 && Math.max(...seats) === 2 && seats.at(-1) === 0, `the title's plate stood at ${seats.join(' ')}`);
    await page.evaluate(`${GAME}.resumeLoop()`);
    await until(`${sceneIs('base')} && ${BASE}.ready`, 'the harbour');
    await sleep(600);

    // --- a page's buttons ---------------------------------------------------------
    await page.evaluate(`${BASE}.openThings(undefined, true)`);
    await until(`document.querySelector('#screens [data-chest-tab="pokemon"]') !== null`, 'the chest');
    await sleep(500);
    const tab = '#screens [data-chest-tab="pokemon"]';
    // Held under a pointer, for the picture, then let go.
    await shot('chest-0-rest');
    const tabAt = await centreOf(page, tab);
    if (!phone) await mouse('mouseMoved', tabAt);
    const held = await watched(async () => {
      await down(tabAt);
      await sleep(140);
      await shot('chest-1-held');
      await up(tabAt);
    });
    dips(phone ? 'THE CHEST tab under a thumb' : 'THE CHEST tab under the mouse', held, { long: true });
    await until(`document.querySelector('#screens .chest-mon-grid') !== null`, 'the POKéMON tab');
    await sleep(400);
    // A key, back to the first screen: that one leaves with its tab still down.
    await page.evaluate(`document.querySelector('#screens [data-chest-tab="things"]')?.focus()`);
    dips('the other tab by SPACE, its screen leaving', await watched(() => page.tap('Space')));
    await until(`document.querySelectorAll('#screens [data-pocket-tab]').length > 1`, 'the THINGS tab');
    await sleep(300);
    // A pocket draws its whole screen again, so what pops up is not what was pressed.
    const pocket = '#screens [data-pocket-tab]:nth-of-type(2)';
    const all = '#screens [data-pocket-tab]:nth-of-type(1)';
    await page.evaluate(`window.__was = document.querySelector('${pocket}'); window.__was.focus()`);
    dips('a pocket by SPACE, drawn again', await watched(() => page.tap('Space')));
    check(await page.evaluate(`!window.__was.isConnected`), 'and the pocket that came back up is a new button');
    await page.evaluate(`document.querySelector('${all}').click()`);
    await sleep(400);
    // The same press again, a frame at a time.
    const tabClip = round(await centreOf(page, pocket), phone ? 412 : 640, phone ? 120 : 200);
    await page.evaluate(`document.querySelector('${pocket}').focus()`);
    const settle = () => page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
    const tabFilm = [await frame(tabClip, 900)];
    await page.evaluate('window.__hold()');
    await page.tap('Space');
    for (const [skip, holdMs] of [[0, 70], [75, 50], [60, 900]]) {
      await page.evaluate(`window.__skip(${skip})`);
      await settle();
      tabFilm.push(await frame(tabClip, holdMs));
    }
    await page.evaluate('window.__run()');
    film('tab', tabFilm);
    await sleep(200);
    // A button that would do nothing says so: shaken, and never dipped. The
    // key on the thing's card, greyed and pressed in one go: the card redraws itself.
    const refused = reading(await watched(() => page.evaluate(`(() => { const grey = [...document.querySelectorAll('#screens [data-hand]')].find((b) => b.offsetParent !== null); grey.setAttribute('aria-disabled', 'true'); grey.click(); })()`)));
    check(refused.shaking && refused.path.length === 0, `a greyed button ${refused.shaking ? 'shook no' : 'did nothing'}${refused.path.length > 0 ? ' and dipped' : ''}`);
    await page.evaluate(`document.querySelector('#screens .px-close, #screens [data-close]')?.focus()`);
    const closing = reading(await watched(() => page.tap('Enter')));
    check(closing.path[0] === 1, `CLOSE by ENTER went ${closing.path.join(', then ')} px as its screen left`);
    await until(`document.querySelectorAll('#screens > .menu-overlay').length === 0`, 'the chest shut');

    // --- a question in the game, stepped -------------------------------------------
    await page.evaluate(`${GAME}.pauseLoop()`);
    await page.evaluate(`${BASE}.askInBox('Shall I heal SQUIRTLE?', () => {})`);
    await page.evaluate(`${GAME}.stepFrames(8, 100)`);
    await shot('question-0-rest');
    const askClip = phone ? { x: 0, y: 250, width: 412, height: 330 } : { x: 420, y: 380, width: 720, height: 340 };
    const askFilm = [await frame(askClip, 900)];
    await page.evaluate(`window.__asked = ${BASE}.boxQuestion.prompt; window.__asked.confirm(); void 0`);
    const box = [];
    for (let step = 0; step < 7; step += 1) {
      await page.evaluate(`${GAME}.stepFrames(1, 16)`);
      askFilm.push(await frame(askClip, step === 6 ? 700 : 17));
      box.push(await page.evaluate(`window.__asked.active ? window.__asked.y - ${BASE}.dialogBox.y : null`));
      if (step === 1) await shot('question-1-pressed');
    }
    film('question', askFilm);
    check(box[0] === 1 && box.at(-1) === null, `the YES/NO box stood ${box.join(' ')} px off its seat, then was gone`);
    await page.evaluate(`${GAME}.resumeLoop()`);

  };

  await (fight ? battlePanel() : menus());
  console.log(`(${when}: pictures in ${out})`);
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.log(`pressDip: ${faults.length} faults`);
  process.exit(1);
}
console.log('pressDip: every check passed');
