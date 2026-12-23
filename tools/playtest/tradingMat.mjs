// THE TRADER's mat (`src/game/ui/TraderPage.ts`): his nine sat on it, whoever the
// cursor is on out in front, across from yours that he would have for it. Fails
// loudly when anybody is off the glass or over the next, when a thing to press is
// under a fingertip on a phone, when the foot does not say who for, when hammering
// on the press gives somebody away, when the trade is not in the save on the
// second, or when yours is not sat where his was after.
//
// `--before` only photographs the same moments in a build from before 23 Dec 2026,
// when it was two platforms over a strip of tiles. `--moves` films one made instead,
// 40ms to a picture on a clock of its own. `--hour=night` has it dark out.
//
//   node tools/playtest/tradingMat.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait|small|landscape] [--home=some|none] [--hour=night] [--before | --moves]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { AFTERNOON, GAME, SAVE_KEY, WHOLE_HARBOUR, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [given = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const device = option('device') ? DEVICES[option('device')] : null;
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
const before = args.includes('--before');
const filming = args.includes('--moves');
mkdirSync(out, { recursive: true });

const url = new URL(given);
url.searchParams.set('testmode', 'pixels');
if (filming) url.searchParams.set('menumotion', '1');
/** How long a cold page or one step may take on a loaded machine, whose watchdog can pause a browser ten seconds at a time. */
const SLOW_MS = 60_000;
const base = `${GAME}.scene.getScene('base')`;
const UP = before ? `document.querySelector('.hub-menu .tr-stage') !== null` : `document.querySelector('.trading-mat [data-seat]') !== null`;
/** Where he is spoken to from: the lawn in front of him. */
const AT = { x: 14, y: 34 };
/** Who is at home, by who is asked for: `some` has one he is after twice over and two that evolve on the way, `none` has nobody for him. */
const AT_HOME = {
  some: [['spearow', 9], ['spearow', 6], ['abra', 11], ['pidgey', 8], ['kadabra', 20], ['graveler', 28]],
  none: [['pidgey', 8], ['rattata', 5]],
}[option('home') ?? 'some'];
const [CHDING, KADABRA] = ['chding', 'back:kadabra'];

const browser = await launchBrowser({ window: { width, height } });
// In the afternoon, whenever it is played, unless it is the night that is wanted.
const page = await browser.openPage('about:blank', { init: option('hour') === 'night' ? AFTERNOON.replace('(14 -', '(23 -') : AFTERNOON });
if (device) await emulateDevice(page, device);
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
  const [x, y] = await centreOf(page, selector);
  await touchTap(page, x, y);
  await sleep(wait);
};
let shots = 0;
const shot = async (name) => {
  shots += 1;
  await page.screenshot(`${out}/${String(shots).padStart(filming ? 3 : 2, '0')}-${name}.png`);
};
const load = async () => {
  await page.send('Page.navigate', { url: url.href });
  await until(sceneIs('title'), 'the title');
  await sleep(800);
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
};
const open = async (wait = 700) => {
  if (device) {
    // Fingers and not keys from here: a key pressed on a phone's page takes it out of touch play.
    await page.evaluate(`(window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })), true)`);
    await sleep(300);
  }
  await page.evaluate(before ? `(${base}.openHub({ savedGame: ${base}.savedGame, view: 'trades', at: { ...${base}.currentTile } }), true)` : `(${base}.openTrader(), true)`);
  await until(UP, 'his mat');
  await sleep(wait);
};
const foot = () => page.evaluate(`(document.querySelector('.trading-mat .kit-foot')?.innerText ?? '').replace(/\\s+/g, ' ').trim()`);
/** Who is at home in the save, and the trades it has made. */
const saved = () => page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); return { kinds: save.stash.pokemon.map((each) => each.pokemon.speciesId), made: save.raidProgress.tradesMade ?? [] }; })()`);
const lookAt = async (id) => {
  if (device) await tap(`.trading-mat [data-seat="${id}"]`);
  else await page.evaluate(`(document.querySelector('.trading-mat [data-seat="${id}"]').focus(), true)`);
  await sleep(300);
  return foot();
};

const fits = async (when) => {
  const faults = await page.evaluate(`(() => {
    const faults = [];
    const of = (el) => el.getBoundingClientRect();
    const said = (el) => el.dataset.seat ?? el.dataset.mine ?? (el.innerText.replace(/\\s+/g, ' ').trim() || el.className);
    const shown = [...document.querySelectorAll('.trading-mat :is(button, .kit-said)')].filter((el) => of(el).width > 0);
    for (const el of shown) { const box = of(el); if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) faults.push(said(el) + ' is off the glass'); }
    const buttons = shown.filter((el) => el.tagName === 'BUTTON' && !el.matches('.is-waiting'));
    buttons.forEach((a, at) => buttons.slice(at + 1).forEach((b) => {
      const [m, n] = [of(a), of(b)];
      if (Math.min(m.right, n.right) - Math.max(m.left, n.left) > 1 && Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 1) faults.push(said(a) + ' is over ' + said(b));
    }));
    if (${Boolean(device)}) for (const el of buttons) { const box = of(el); if (Math.min(box.width, box.height) < 43.5) faults.push(said(el) + ' is ' + Math.round(box.width) + 'x' + Math.round(box.height)); }
    for (const el of document.querySelectorAll('.trading-mat :is(.kit-press > span, .kit-name, .kit-does)')) if (el.scrollWidth > el.clientWidth + 1) faults.push(el.innerText + ' is cut off');
    return faults;
  })()`);
  check(faults.length === 0, `${when}, all of it is on the glass, whole and big enough`, faults.join('; '));
};

/** The page's clock in our hands: the game's own, and what the browser moves by itself. */
const HOLD_THE_CLOCK = `(() => {
  const test = window.__escapeFromPalletTownGame__;
  test.pauseLoop();
  window.__step = (ms) => {
    test.stepFrames(1, ms);
    for (const each of document.getAnimations()) {
      if (each.playState !== 'paused') { each.pause(); each.currentTime ??= 0; }
      const { endTime } = each.effect.getComputedTiming();
      const next = Number(each.currentTime) + ms;
      if (next >= endTime) each.finish();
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
  await load();
  await until(`${base}?.takeStarterForDriver?.('squirtle') === true`, 'a partner');
  await sleep(1500);
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    ${JSON.stringify(AT_HOME)}.forEach(([speciesId, level], at) => save.stash.pokemon.push({ id: speciesId + '-' + at, pokemon: { speciesId, level, currentHp: 999, xp: undefined, moves: ['Tackle'], primaryStatus: null } }));
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress); save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 3, extracted: 3, wiped: 0 } }; save.raidProgress.firstContractExtracted = true;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await load();
  const stand = async () => {
    await page.evaluate(`(${base}.scene.start('base', { savedGame: ${base}.savedGame, at: ${JSON.stringify(AT)}, facing: 'up' }), true)`);
    await sleep(1000);
    await until(`${sceneIs('base')} && ${base}.ready && ${base}.currentTile.x === ${AT.x} && ${base}.currentTile.y === ${AT.y}`, 'the lawn in front of him');
    await sleep(4500);
  };
  await stand();

  if (before) {
    await open();
    await shot('mat');
    await page.evaluate(`(document.querySelector('.hub-menu .tr-go')?.click(), true)`);
    await sleep(600);
    await shot('asks');
  } else if (filming) {
    await page.evaluate(HOLD_THE_CLOCK);
    await open(0);
    await run(900);
    for (const code of ['ArrowRight', 'ArrowRight', 'ArrowRight']) {
      await page.tap(code, 30);
      await run(440);
    }
    await run(300);
    await page.tap('Enter', 30);
    await run(1100);
    await page.tap('Enter', 30);
    // Shut by itself, and the trade seen out on the lawn.
    await run(4200);
    check(shots > 150, 'it was filmed', `${shots} pictures`);
  } else {
    await open();
    await shot('mat');
    await fits('as it opens');
    const seats = await page.evaluate(`document.querySelectorAll('.trading-mat [data-seat]').length`);
    const opens = await foot();
    if (option('home') === 'none') {
      check(seats === 9, 'his nine are on the mat', String(seats));
      check(/Wants an? [A-Z]+\./.test(opens) && !/TRADE/i.test(opens), 'he says what he wants, and there is nothing to press', opens);
      if (!device) {
        await press('Enter');
        check((await saved()).made.length === 0 && (await page.evaluate(UP)), 'and ENTER trades nobody');
      }
    } else {
      check(seats === 11, 'his nine are on the mat, and one for each of yours that evolves on the way', String(seats));
      check(/For your [A-Z]+, Lv \d+/.test(opens) && /TRADE/i.test(opens), 'it opens on one you have somebody for, with the one press', opens);
      const says = await lookAt(CHDING);
      check(says.includes("CH'DING") && says.includes('For your SPEAROW, Lv 9.'), "CH'DING comes forward for your highest SPEAROW", says);
      check((await page.evaluate(`document.querySelectorAll('.trading-mat .mat-yours').length`)) === 2, 'and your other one is behind it');
      await shot('chding');
      await fits("with CH'DING out in front");
      if (device) await tap('.trading-mat [data-mine="spearow-1"]');
      else {
        for (let row = 0; row < 3 && !(await foot()).includes('Lv 6'); row += 1) await press('ArrowDown');
      }
      check((await foot()).includes('Lv 6'), 'the other can be the one that goes', await foot());
      await lookAt(KADABRA);
      await shot('kadabra');
      check((await foot()).includes('Comes back an ALAKAZAM.'), 'one that evolves on the way comes back as what it will be', await foot());
      const jynx = await lookAt('zynx');
      check(jynx.includes('Wants a POLIWHIRL.'), 'one you have nobody for says who it is waiting for', jynx);
      await shot('wants');
      await lookAt(CHDING);
      const go = async (wait) => (device ? tap('.trading-mat [data-hand="act"]', wait) : press('Enter', wait));
      await go(400);
      await shot('nose-to-nose');
      await fits('nose to nose');
      check((await foot()).includes('SPEAROW stays with him.'), 'one press and they are nose to nose, and it says who stays', await foot());
      if (device) await tap('.trading-mat [data-hand="keep"]');
      else await press('Escape');
      check((await saved()).made.length === 0 && (await page.evaluate(UP)) && /For your SPEAROW/.test(await foot()), 'it can be kept, and nothing has changed');
      // Pressed again and again, quicker than anybody reads: nobody is given away.
      for (let at = 0; at < 6; at += 1) await go(120);
      check((await saved()).made.length === 0, 'hammering on it trades nobody');
      await sleep(900);
      await go(0);
      await sleep(200);
      const after = await saved();
      check(after.made.join() === 'chding' && after.kinds.includes('farfetchd') && after.kinds.filter((kind) => kind === 'spearow').length === 1, 'pressed once more, the trade is made and in the save', JSON.stringify(after));
      await until(`!(${UP}) && ${base}?.ready && ${base}.dialogBox.visible`, 'his words, on the lawn');
      await sleep(1500);
      await shot('traded');
      for (let guard = 0; guard < 8 && (await page.evaluate(`${base}.dialogBox.visible`)); guard += 1) await press('Space', 500);
      await stand();
      await open();
      const settled = await lookAt(CHDING);
      check(settled.includes("You got CH'DING for it."), 'after, yours sits where his was', settled);
      await shot('settled');
      await fits('with yours sat there');
    }
  }
} finally {
  await page.close();
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
