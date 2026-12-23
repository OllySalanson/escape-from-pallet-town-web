// THE CONSOLE (`ui/ConsoleRoomPage.ts`), played the way a player meets it: sat
// down at in their own room, the telly pressed and a game played, their name
// written on the sheet. Photographs each, and fails loudly when something is
// off the glass, cut off, under another or too small for a finger, when a press
// does not do what the foot says it does, or when the way out is not a way out.
//
// `--before` only photographs the same moments in a build from before
// 23 Dec 2026, when it was a page of rows. `--moves` films the telly coming on,
// a few pieces, the sheet and the way in, 40ms to a picture on a clock of its own.
//
//   node tools/playtest/consoleRoom.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait|small|narrow|landscape] [--starter=charmander] [--before | --moves]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [given = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = DEVICES[option('device')];
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const before = args.includes('--before');
const filming = args.includes('--moves');
const starter = option('starter') ?? 'charmander';
mkdirSync(out, { recursive: true });

const url = new URL(given);
url.searchParams.set('testmode', 'pixels');
// The telly plays: nothing on a screen moves in test mode without it.
url.searchParams.set('menumotion', '1');
/** How long a cold page or one step may take on a loaded machine. */
const SLOW_MS = 60_000;
const base = `${GAME}.scene.getScene('base')`;
const consoleScene = `${GAME}.scene.getScene('console')`;
const NAME_KEY = 'escape-from-pallet-town.player.name';
const TOWN = [['RED', 48210], ['BROCK', 31540], ['MISTY', 27800], ['JESSIE', 19960], ['SAM', 12340], ['LANCE', 9120], ['ERIKA', 7480], ['BILL', 5010], ['KOGA', 2200], ['GARY', 900]];
/** Ten letters each and the most points a board takes: these are whole. */
const LONG = ['MAXIMILIAN', 'SUPER SCOT', 'BLOCKSTAR9', 'CHARMANDER', 'NIGHTHAWKS', "MR. O'NEIL", 'KIMBERLEY!', 'POLIWHIRLS', 'WIGGLYTUFF', 'HITMONCHAN'].map((name, at) => [name, 99_999_999 - at]);
/** And nobody's name, whose end may go but whose score may not. */
const WIDEST = TOWN.map((_row, at) => ['WWWWWWWWWW', 99_999_999 - at]);
const browser = await launchBrowser({ window: { width, height } });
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
const tap = async (selector, wait = 400) => {
  const at = await centreOf(page, selector);
  if (!at) throw new Error(`nothing to tap at ${selector}`);
  await touchTap(page, at[0], at[1]);
  await sleep(wait);
};
let shots = 0;
const shot = async (name) => {
  shots += 1;
  await page.screenshot(`${out}/${String(shots).padStart(filming ? 3 : 2, '0')}-${name}.png`);
};
const reload = async () => {
  await page.send('Page.navigate', { url: url.href });
  await until(sceneIs('title'), 'the title');
  await sleep(800);
};
/** A key pressed makes a phone a keyboard's: a finger makes it a phone again. */
const byFinger = async () => {
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
  await sleep(200);
};
const UP = `document.querySelector('#screens [data-play=pallet-blocks]') !== null`;
/** Sat down at, as facing it and pressing OK does (`BaseScene.openGames`). */
const sitDown = async (wait = 1600) => {
  await page.evaluate(`${base}.openGames()`);
  await until(UP, 'the telly');
  await sleep(wait);
};
const upstairs = async () => {
  await reload();
  await press('Space');
  await until(`${sceneIs('base')} && ${base}.ready`, 'the harbour');
  await page.evaluate(`void ${base}.scene.restart({ room: 'bolthole-upstairs', stairsFrom: 'bolthole', throughDoor: true })`);
  await until(`${sceneIs('base')} && ${base}.ready && ${base}.room?.id === 'bolthole-upstairs'`, 'upstairs in THE BOLTHOLE');
  await sleep(1200);
  await byFinger();
};
/** Pallet Town's own board, which a driver's page never reaches. */
const town = async (rows, mine) => {
  await page.evaluate(`${consoleScene}.showBoard({ id: 'pallet-blocks', name: 'PALLET BLOCKS' }, { where: 'pallet-town', entries: ${JSON.stringify(rows)}.map(([name, score]) => ({ name, score, mine: name === ${JSON.stringify(mine ?? null)} })) })`);
  await sleep(300);
};
const saysFoot = () => page.evaluate(`(document.querySelector('.console-room .set-foot')?.innerText ?? '').replace(/\\s+/g, ' ').trim()`);

/** Everything on the glass, whole, and with room for a fingertip. */
const fits = async (when, { shorten = false } = {}) => {
  const { faults, unit } = await page.evaluate(`(() => {
    const faults = [];
    const root = document.querySelector('.console-room');
    const say = (el) => el.className.split(' ').at(-1) || el.tagName;
    const pressed = [...root.querySelectorAll('button, input')].map((el) => ({ el, name: say(el), box: el.getBoundingClientRect() }));
    for (const { name, box } of pressed) {
      if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) faults.push(name + ' is off the glass');
      if (${Boolean(phone)} && Math.min(box.width, box.height) < 43.5 && name !== 'px-field') faults.push(name + ' is ' + Math.round(box.width) + 'x' + Math.round(box.height));
    }
    pressed.forEach((a, at) => pressed.slice(at + 1).forEach((b) => {
      const [across, down] = [Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left), Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)];
      if (across > 1 && down > 1) faults.push(a.name + ' is over ' + b.name);
    }));
    // Every word inside the paper, or whatever else it is written on.
    const words = [...root.querySelectorAll('.console-sheet h2, .console-sheet li > b, .console-sheet p, .console-sheet button, .set-foot')];
    for (const el of words) {
      const within = (el.closest('.console-sheet') ?? el).getBoundingClientRect();
      const text = document.createRange();
      text.selectNodeContents(el);
      const said = text.getBoundingClientRect();
      if (said.width > 0 && (said.left < within.left - 0.5 || said.right > within.right + 0.5 || said.bottom > within.bottom + 1)) faults.push('"' + el.innerText.replace(/\\s+/g, ' ').slice(0, 40) + '" is cut off');
    }
    const names = [...root.querySelectorAll('.console-sheet li > span')];
    if (!${shorten}) names.filter((el) => el.scrollWidth > el.clientWidth + 1).forEach((el) => faults.push(el.innerText + ' is shortened'));
    const rows = [...root.querySelectorAll('.console-sheet li > *, .sheet-you > *')].map((el) => { if (names.includes(el)) return el.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); });
    rows.forEach((a, at) => rows.slice(at + 1).forEach((b) => {
      if (a.width && b.width && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > a.height * 0.45) faults.push('two words are over each other');
    }));
    return { faults: [...new Set(faults)], unit: getComputedStyle(root).getPropertyValue('--px') };
  })()`);
  check(faults.length === 0, `${when}, all of it is on the glass and whole`, [...faults, `a pixel is ${unit}`].join('; '));
};

/** The page's clock in our hands: what is drawn by it and what the browser moves by itself, both on by as much. */
const HOLD_THE_CLOCK = `(() => {
  let at = performance.now();
  performance.now = () => at;
  const beats = [];
  window.setInterval = (run, every) => { beats.push({ run, every, next: at + every }); return -beats.length; };
  const clear = window.clearInterval.bind(window);
  window.clearInterval = (id) => { if (id < 0) beats[-id - 1].run = () => undefined; else clear(id); };
  window.__step = (ms) => {
    at += ms;
    for (const beat of beats) while (beat.next <= at) { beat.next += beat.every; beat.run(); }
    for (const each of document.getAnimations()) {
      if (each.playState !== 'paused') { each.pause(); each.currentTime ??= 0; }
      const ends = each.effect.getComputedTiming().endTime;
      const next = Number(each.currentTime) + ms;
      if (next >= ends) each.finish();
      else each.currentTime = next;
    }
    return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
  };
})()`;
const run = async (ms) => {
  for (let at = 0; at < ms; at += 40) {
    await page.evaluate('window.__step(40)');
    await shot('film');
  }
};

try {
  if (phone) await emulateDevice(page, phone);
  await reload();
  await page.evaluate('localStorage.clear()');
  await reload();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${base}?.takeStarterForDriver?.('${starter}') === true`, 'a partner');
  await sleep(1500);
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await upstairs();

  if (filming) {
    await page.evaluate(`localStorage.setItem('${NAME_KEY}', 'SAM')`);
    await page.evaluate(HOLD_THE_CLOCK);
    // The clock is held, so nothing moves while this console's own board is asked for and answers.
    await sitDown(1500);
    await town(TOWN, 'SAM');
    await run(5200);
    await page.tap('ArrowRight', 30);
    await run(700);
    await page.tap('ArrowLeft', 30);
    await run(500);
    await page.tap('Space', 30);
    await run(360);
    await sleep(1500);
    for (let still = 0; still < 20; still += 1) await shot('film');
  } else if (before) {
    await sitDown();
    await shot('first-time');
    await page.evaluate(`document.querySelector('[data-name]').click()`);
    await sleep(500);
    await shot('writing-a-name');
    await page.evaluate(`localStorage.setItem('${NAME_KEY}', 'SAM')`);
    await upstairs();
    await sitDown();
    await town(TOWN, 'SAM');
    await shot('the-board');
  } else {
    await sitDown();
    await shot('first-time');
    check((await saysFoot()) === (phone ? 'PALLET BLOCKS PLAY' : 'PALLET BLOCKS SPACE PLAY'), 'it opens on the telly, and says what a press does', await saysFoot());
    check((await page.evaluate(`document.querySelectorAll('.console-room .kit-figure').length`)) === 2, 'you are there, and so is your partner');
    check(/This console only/i.test(await page.evaluate(`document.querySelector('.console-sheet').innerText`)), "with Pallet Town not answering, the sheet says it is this console's own");
    await fits('as it opens');
    const one = await page.evaluate(`document.querySelector('.console-telly > canvas').toDataURL()`);
    await sleep(700);
    check((await page.evaluate(`document.querySelector('.console-telly > canvas').toDataURL()`)) !== one, 'the telly is playing to itself');
    // Who you are: the sheet, and a clean slip over it.
    if (phone) await tap('.sheet-press');
    else {
      await press('ArrowRight');
      check((await saysFoot()) === 'WHO ARE YOU? SPACE WRITE IT', 'the arrows reach the last line of the sheet', await saysFoot());
      await shot('the-last-line');
      await press('Space', 500);
    }
    await shot('writing-a-name');
    await fits('writing a name');
    check(await page.evaluate(`document.activeElement?.matches('.sheet-slip .px-field')`), 'the line is ready to be typed on');
    await page.send('Input.insertText', { text: '$' });
    await press('Enter', 500);
    check(await page.evaluate(`document.querySelector('.sheet-slip p.is-said') !== null`), 'nothing typed is not a name, and the slip says so', await page.evaluate(`document.querySelector('.sheet-slip p')?.innerText`));
    await fits('told so');
    await shot('told-so');
    await press('Escape', 500);
    check(await page.evaluate(`${UP} && !document.querySelector('.sheet-slip')`), 'ESC puts the slip away and leaves you at the telly');
    await byFinger();
    if (phone) await tap('.sheet-press');
    else await press('KeyN', 500);
    await page.send('Input.insertText', { text: 'sam' });
    check((await page.evaluate(`document.querySelector('.sheet-slip .px-field').value`)) === 'SAM', 'a name is in capitals as it is typed');
    await press('Enter', 700);
    const kept = await page.evaluate(`localStorage.getItem('${NAME_KEY}')`);
    const said = await page.evaluate(`document.querySelector('.sheet-slip p.is-said')?.innerText ?? ''`);
    check(kept === 'SAM' || /answering/.test(said), 'and is kept, or Pallet Town is not there to ask', kept ?? said);
    // With a name, on a full board, and with the longest there can be.
    await page.evaluate(`localStorage.setItem('${NAME_KEY}', 'SAM')`);
    await upstairs();
    await sitDown();
    await town(TOWN, 'SAM');
    await shot('the-board');
    await fits('with a full board');
    await town(LONG, 'MAXIMILIAN');
    await fits('with ten letters and the most points there are');
    await shot('long-names');
    await town(WIDEST, 'WWWWWWWWWW');
    await fits('with ten of the widest letter', { shorten: true });
    await shot('the-widest');
    await town(TOWN, 'SAM');
    if (!phone) {
      await press('ArrowRight');
      check((await saysFoot()) === 'YOU ARE SAM SPACE CHANGE IT', 'the last line is SAM now', await saysFoot());
      await shot('you-are-sam');
      await press('ArrowLeft');
    }
    // In through the glass, a game, and home.
    if (phone) await tap('.console-telly', 0);
    else await press('Space', 0);
    await until(`${consoleScene}.session.playing !== undefined && document.querySelector('.console-game canvas') !== null`, 'PALLET BLOCKS');
    await sleep(1500);
    check(!(await page.evaluate(UP)), 'one press and the game is on, with nothing left over it');
    await shot('playing');
    if (!phone) {
      await press('Escape', 1200);
      check(await page.evaluate(`!${GAME}.scene.isActive('console') && ${base}.ready && !${GAME}.scene.isPaused('base')`), 'and ESC on its title is the way back to your room');
      await sitDown(700);
      await press('Escape', 700);
      check(await page.evaluate(`!${GAME}.scene.isActive('console') && !document.querySelector('.console-room')`), 'ESC at the telly is the way back too');
    } else {
      await page.evaluate(`${consoleScene}.close()`);
      await sleep(900);
      await sitDown(700);
      await tap('.console-room [data-close]', 900);
      check(await page.evaluate(`!${GAME}.scene.isActive('console') && !document.querySelector('.console-room')`), 'the X is the way back');
      check(await page.evaluate(`document.querySelector('.touch-pad')?.getBoundingClientRect().width > 0`), 'and the pad is there again');
    }
  }
  if (filming) check(shots > 100, 'it was filmed', `${shots} pictures`);
} catch (error) {
  failed = true;
  console.log('FAIL', error);
  await shot('failed').catch(() => undefined);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
