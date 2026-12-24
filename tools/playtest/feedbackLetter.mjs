// FEEDBACK (`feedback/feedbackPanel.ts`), written the way a player writes it: a
// letter about what has just happened, with the game's picture clipped to it,
// something said on to the tape, the receipt read, and PIDGEY off with it.
// Photographs each, and fails loudly when something is off the glass, cut off,
// under another or too small for a finger, or when a press does not do what it
// says. What is sent goes nowhere: the way to the lab is a stand-in's. The whole
// promise of FEEDBACK - the pause, the pack, the microphone - is `feedbackShots.mjs`'s.
//
// `--before` only photographs the same moments in a build from before
// 23 Dec 2026, when it was a form. `--moves` films a letter written and sent,
// 40ms to a picture on a clock of its own.
//
//   node tools/playtest/feedbackLetter.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait|small|narrow|landscape] [--raid] [--before | --moves]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { HOLD_THE_CLOCK } from './heldClock.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [given = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = DEVICES[option('device')];
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const before = args.includes('--before');
const filming = args.includes('--moves');
mkdirSync(out, { recursive: true });

const url = new URL(given);
url.searchParams.set('testmode', 'pixels');
// PIDGEY flies: nothing on a screen moves in test mode without it.
url.searchParams.set('menumotion', '1');
/** How long a cold page or one step may take on a loaded machine. */
const SLOW_MS = 60_000;
const STORY = 'A MACHOP walked straight through the wall by the pond and looked as surprised as I was.';
const base = `${GAME}.scene.getScene('base')`;
const feedback = `${GAME}.scene.getScene('feedback')`;
// A microphone that is always allowed, and beeps.
const browser = await launchBrowser({ window: { width, height }, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const page = await browser.openPage('about:blank');
let failed = false;
const check = (ok, what, detail = '') => {
  failed ||= !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? ` - ${detail}` : ''}`);
};
const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: SLOW_MS });
const press = async (code, wait = 300) => {
  await page.tap(code, 60);
  await sleep(wait);
};
const click = async (label) => {
  await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(${JSON.stringify(label)})); b?.click(); return b !== undefined; })()`, `a button labelled ${label}`);
  await sleep(250);
};
/** A finger on a phone and the pointer anywhere else, on whatever is there to press. */
const tap = async (selector, wait = 400) => {
  if (!phone) {
    await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  } else {
    const at = await centreOf(page, selector);
    if (!at) throw new Error(`nothing to tap at ${selector}`);
    await touchTap(page, at[0], at[1]);
  }
  await sleep(wait);
};
let shots = 0;
const shot = async (name) => {
  shots += 1;
  await page.screenshot(`${out}/${String(shots).padStart(filming ? 3 : 2, '0')}-${name}.png`);
};
const run = async (ms) => {
  for (let at = 0; at < ms; at += 40) {
    await page.evaluate('window.__step(40)');
    await shot('film');
  }
};
/** A key pressed makes a phone a keyboard's: a finger makes it a phone again. */
const byFinger = async () => {
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
  await sleep(200);
};
const UP = `document.querySelector('#feedback-text') !== null`;
const SHUT = `!${GAME}.scene.isActive('feedback') && !document.querySelector('.feedback-panel')`;
const open = async (picture = true) => {
  await tap(phone ? '[data-action=feedback]' : '.feedback-tab', 200);
  await until(UP, 'the letter');
  if (picture) await until(`!!document.querySelector('.feedback-thumb')`, 'the picture of the moment');
  await sleep(500);
};
/** Whatever is sent comes to this, and none of it leaves the page. */
const comesTo = (outcome) =>
  page.evaluate(`(() => { ${feedback}.request = { ...${feedback}.request, courier: { dispatch: async () => ${JSON.stringify(outcome)}, flush: async () => undefined, holds: async () => true } }; })()`);
const write = (text) => page.send('Input.insertText', { text });
const focusOn = () => page.evaluate(`[...document.activeElement.attributes].map((a) => a.name).filter((n) => /^data-|^id$/.test(n)).join(' ')`);

/** Everything on the glass, whole, and with room for a fingertip. */
const fits = async (when) => {
  const { faults, unit } = await page.evaluate(`(() => {
    const faults = [];
    const root = document.querySelector('.feedback-panel');
    const frame = root.getBoundingClientRect();
    const say = (el) => (el.innerText || el.className).replace(/\\s+/g, ' ').trim().slice(0, 30);
    const shown = (el) => el.offsetParent !== null && getComputedStyle(el).visibility === 'visible';
    const receipt = root.querySelector('[data-all]:not([hidden])');
    const pressed = [...root.querySelectorAll('button, textarea')].filter((el) => shown(el) && !el.closest('[data-all]')).map((el) => ({ el, name: say(el), box: el.getBoundingClientRect() }));
    for (const { el, name, box } of pressed) {
      if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) faults.push(name + ' is off the glass');
      if (box.left < frame.left - 0.5 || box.right > frame.right + 0.5 || box.bottom > frame.bottom + 0.5) faults.push(name + ' is off the desk');
      if (${Boolean(phone)} && Math.min(box.width, box.height) < 43.5) faults.push(name + ' is ' + Math.round(box.width) + 'x' + Math.round(box.height));
      if (el.scrollWidth > el.clientWidth + 1 && el.matches('.kit-press')) faults.push(name + ' is wider than itself');
    }
    // The picture lies on the corner of the paper, over nothing that is pressed.
    pressed.forEach((a, at) => pressed.slice(at + 1).forEach((b) => {
      const [across, down] = [Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left), Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)];
      if (across > 1 && down > 1) faults.push(a.name + ' is over ' + b.name);
    }));
    const said = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
    const words = [...root.querySelectorAll('.letter-paused, .letter-ask, .letter-question, .kit-press > span, .letter-receipt > span, .feedback-voice > small, .feedback-on-air, .feedback-voice-time, .letter-paper > h2, .letter-paper > p, .feedback-tag, .px-help')].filter(shown);
    for (const el of words) {
      const box = said(el);
      const within = (el.closest('.kit-press, .letter-paper, .feedback-voice, .px-help') ?? root).getBoundingClientRect();
      if (box.width && (box.left < within.left - 0.5 || box.right > within.right + 0.5 || box.top < within.top - 0.5 || box.bottom > within.bottom + 0.5)) faults.push('"' + say(el) + '" is cut off');
    }
    const ask = root.querySelector('.letter-ask');
    const snap = root.querySelector('.letter-snap');
    if (ask && snap && Math.min(said(ask).right, snap.getBoundingClientRect().right) - Math.max(said(ask).left, snap.getBoundingClientRect().left) > 1 && said(ask).top < snap.getBoundingClientRect().bottom) faults.push('the question is under the picture');
    // The strip along the foot has room for whatever any of them says there.
    const strip = root.querySelector('.px-help');
    const line = strip.querySelector('[data-help-text]');
    const now = line.textContent;
    for (const el of [strip, ...root.querySelectorAll('[data-help]')].filter(shown)) {
      line.textContent = el.dataset.help ?? line.dataset.helpDefault;
      if (said(line).bottom > strip.getBoundingClientRect().bottom + 0.5) faults.push('the strip has no room for "' + line.textContent + '"');
    }
    line.textContent = now;
    // Run out, the receipt is clear of the way out, of what puts it away and of the strip.
    for (const each of receipt ? ['.kit-close', '.letter-foot', '.px-help'] : []) {
      const [a, b] = [receipt.getBoundingClientRect(), root.querySelector(each).getBoundingClientRect()];
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) faults.push('the receipt is over ' + each);
    }
    const box = root.querySelector('textarea');
    if (box && !receipt && box.getBoundingClientRect().height < parseFloat(getComputedStyle(root).getPropertyValue('--px')) * 24 - 1) faults.push('there is not room for two lines');
    return { faults: [...new Set(faults)], unit: getComputedStyle(root).getPropertyValue('--px') + (root.dataset.layout ? ', ' + root.dataset.layout : '') + (root.hasAttribute('data-wide') ? ' wide' : '') };
  })()`);
  check(faults.length === 0, `${when}, all of it is on the glass and whole`, [...faults, `a pixel is ${unit}`].join('; '));
};

try {
  if (phone) await emulateDevice(page, phone);
  // The lab is out of reach the way it is for a player with no internet.
  await page.send('Network.enable');
  await page.send('Network.setBlockedURLs', { urls: ['*supabase.co*', '*challenges.cloudflare.com*'] });
  await page.send('Page.navigate', { url: url.href });
  await until(sceneIs('title'), 'the title');
  await sleep(800);
  await page.evaluate(`Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true }); true`);
  if (args.includes('--raid')) {
    const pressed = [];
    await deploy(page, url.href, { press: (code) => { pressed.push(code); return press(code, 150); }, click, until }).catch(async (error) => {
      const at = await page.evaluate(`(() => { const b = ${base}; return JSON.stringify({ room: b.room?.id, tile: b.currentTile, target: b.targetTile, ready: b.ready, leaving: b.leaving, box: b.dialogBox?.visible, question: Boolean(b.boxQuestion), edge: Boolean(b.edge), stays: b.staysInTheHall?.(), scenes: ${GAME}.scene.getScenes(true).map((each) => each.scene.key) }); })()`);
      throw new Error(`${error.message}; pressed ${pressed.length}, the last ${pressed.slice(-12).join(' ')}; ${at}`);
    });
    for (let guard = 0; guard < 8 && (await page.evaluate(`${GAME}.scene.getScene('world').dialogBox?.visible`)); guard += 1) await press('Space');
    await page.evaluate(`Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false, configurable: true }); true`);
  } else {
    await press('Space');
    await until(sceneIs('base'), 'the harbour');
    await until(`${base}?.takeStarterForDriver?.('charmander') === true`, 'a partner');
    await until(`${base}.ready`, 'the harbour to stand still');
  }
  await sleep(1500);
  await byFinger();
  if (filming) {
    await page.evaluate(HOLD_THE_CLOCK);
    await open();
    await comesTo('sent');
    await run(600);
    for (const letter of STORY) {
      await write(letter);
      await page.evaluate('window.__step(40)');
      await shot('film');
    }
    await run(500);
    await page.evaluate(`document.querySelector('[data-send]').focus()`);
    await run(400);
    await page.evaluate(`document.querySelector('[data-send]').click()`);
    // The page's own clock is held, and sending is not: a picture either way.
    for (let still = 0; still < 60; still += 1) await run(40);
    check(shots > 100, 'it was filmed', `${shots} pictures`);
  } else if (before) {
    await open();
    await write(STORY);
    await sleep(300);
    await shot('written');
    await tap('[data-talk]', 1600);
    await shot('on-air');
    await tap('[data-talk]', 600);
    await shot('taped');
    await tap('[data-see-all]', 400);
    await shot('every-line');
    await comesTo('sent');
    await tap('[data-send]', 200);
    await until(`!!document.querySelector('.feedback-tag')`, 'the tag');
    await sleep(300);
    await shot('sent');
  } else {
    await open();
    await shot('opened');
    await fits('as it opens');
    check((await focusOn()) === 'id', 'you can write at once', await focusOn());
    await write(STORY);
    await sleep(300);
    await shot('written');
    await fits('written');
    // What goes with it, and what does not.
    await tap('[data-picture]');
    await tap('[data-save]');
    check((await page.evaluate(`['picture','save'].map((it) => document.querySelector('[data-' + it + ']').getAttribute('aria-pressed')).join()`)) === 'false,false', 'the picture and the save can both be left out');
    await shot('left-out');
    await fits('with both left out');
    await tap('[data-picture]');
    await tap('[data-save]');
    // Said instead.
    if (phone) await tap('[data-talk]', 1600);
    else {
      await page.evaluate(`document.querySelector('#feedback-text').focus()`);
      await press('Tab');
      check((await focusOn()).includes('data-talk'), 'TAB from the letter is the tape', await focusOn());
      await press('Enter', 1600);
    }
    check(await page.evaluate(`!!document.querySelector('.feedback-voice.is-recording')`), 'one press and it is recording');
    await shot('on-air');
    await fits('on air');
    await tap('[data-talk]', 600);
    await until(`!!document.querySelector('[data-play]')`, 'something on the tape');
    await shot('taped');
    await fits('with something on the tape');
    // Every line that goes.
    await tap('[data-see-all]', 700);
    await shot('every-line');
    await fits('with the receipt run out');
    check(await page.evaluate(`(() => { const all = document.querySelector('[data-all]'); return !all.hidden && all.querySelectorAll('.feedback-line').length > 4; })()`), 'the receipt lists every line');
    if (!phone) {
      await press('ArrowUp');
      check(await page.evaluate(`document.activeElement.classList.contains('feedback-line')`), 'and the arrows read it');
      await press('Escape', 400);
      check(await page.evaluate(`${UP} && document.querySelector('[data-all]').hidden`), 'ESC puts the receipt away, and the letter stays');
    } else await tap('[data-see-all]', 400);
    // Thrown away, or not.
    await tap('[data-close]');
    check((await focusOn()).includes('data-keep'), 'the way out asks first, with the cursor on the safe answer', await focusOn());
    await shot('scrap');
    await fits('asked whether to scrap it');
    await tap('[data-keep]');
    check((await page.evaluate(`document.querySelector('#feedback-text').value`)) === STORY, 'and every word is still there');
    // Off it goes.
    await comesTo('sent');
    await tap('[data-send]', 0);
    await until(`!!document.querySelector('.letter-flier') || !!document.querySelector('.feedback-tag')`, 'PIDGEY');
    await sleep(180);
    await shot('off-it-goes');
    await until(`!!document.querySelector('.feedback-tag')`, 'the tag');
    await until(`!document.querySelector('.letter-flier')`, 'PIDGEY out of sight');
    await shot('sent');
    await fits('sent');
    await byFinger();
    if (phone) await tap('[data-close]', 700);
    else await press('Escape', 700);
    check(await page.evaluate(SHUT), 'and the game is back');
    // The three it can come to besides, and the longest of them.
    for (const [outcome, name] of [['queued', 'kept'], ['held', 'letterbox-full'], ['refused', 'return-to-sender'], ['check-failed', 'bot-check']]) {
      await open();
      await comesTo(outcome);
      await write('And it did it again.');
      await tap('[data-send]', 300);
      await until(`!!document.querySelector('.feedback-tag')`, 'the tag');
      await sleep(300);
      check(await page.evaluate(`!document.querySelector('.letter-flier') && !!document.querySelector('.letter-pidgey.is-holding')`), `${name}: PIDGEY is still here, holding it`);
      await shot(name);
      await fits(name);
      await tap('[data-close]', 700);
      check(await page.evaluate(SHUT), `${name}: and the X is the way back`);
    }
    // Nothing to send: it says so, and waits.
    await open();
    await tap('[data-send]');
    check(await page.evaluate(`${UP} && /Dead air/.test(document.querySelector('.px-help').innerText)`), 'an empty letter is not sent');
    await shot('nothing-to-send');
    await fits('told so');
  }
} catch (error) {
  failed = true;
  console.log('FAIL', error);
  await shot('failed').catch(() => undefined);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
