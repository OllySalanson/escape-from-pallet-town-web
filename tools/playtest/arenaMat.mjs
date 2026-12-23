// THE BATTLE ARENA's counter (`src/game/ui/arenaMat.ts`): the hall's own mat,
// today's regulars along the wall with the BLACK BELT among them, whoever is
// looked at a step out from the rest with theirs across from yours; and the room
// where who goes is chosen. Fails loudly when anybody is off the glass or over
// the next, when a thing to press is under a fingertip on a phone, when looking
// at somebody does not bring theirs, when a BLACK BELT fights before three in a
// row, when whoever hurried the RECEPTIONIST is thrown into a bout, when a
// fourth can go, or when FIGHT is not with who is stood there.
//
// `--before` only photographs the same moments in a build from before 23 Dec
// 2026, when it was a sheet of rows at the side. `--moves` films it instead,
// 40ms to a picture on a clock of its own. `--run=3` has the BLACK BELT keen.
//
//   node tools/playtest/arenaMat.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait|small|landscape] [--run=0|1|2|3] [--before | --moves]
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
const run = Number(option('run') ?? 2);
mkdirSync(out, { recursive: true });

const url = new URL(given);
url.searchParams.set('testmode', 'pixels');
if (filming) url.searchParams.set('menumotion', '1');
/** How long a cold page or one step may take on a loaded machine, whose watchdog can pause a browser ten seconds at a time. */
const SLOW_MS = 60_000;
const base = `${GAME}.scene.getScene('base')`;
const counter = `${GAME}.scene.getScene('dojo-counter')`;
const ROOM = '.dojo-counter';
/** Whoever is at home, one of them no arena lets in. */
const AT_HOME = [['spearow', 14], ['nidoran-m', 17], ['geodude', 12], ['pidgeotto', 24], ['mewtwo', 70], ['abra', 16], ['onix', 21], ['jigglypuff', 9]];

const browser = await launchBrowser({ window: { width, height } });
const page = await browser.openPage('about:blank', { init: AFTERNOON });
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
const tap = async (selector, wait = 500) => {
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
const inTheHall = async () => {
  await page.evaluate(`(${base}.scene.start('base', { savedGame: ${base}.savedGame, at: { x: 5, y: 6 }, facing: 'up', room: 'battle-arena' }), true)`);
  await sleep(1000);
  await until(`${sceneIs('base')} && ${base}.ready && !${base}.leaving`, 'the hall');
  await sleep(1500);
  if (device) {
    // Fingers and not keys from here: a key pressed on a phone's page takes it out of touch play.
    await page.evaluate(`(window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })), true)`);
    await sleep(300);
  }
};
const open = async (wait = 900) => {
  await page.evaluate(`(${base}.openDojoCounter(), true)`);
  await until(`document.querySelector('${ROOM} [data-mode]') !== null`, 'the counter');
  await sleep(wait);
};
const state = () => page.evaluate(`${counter}.counterState`);
const foot = () => page.evaluate(`(document.querySelector('${ROOM} .kit-foot')?.innerText ?? '').replace(/\\s+/g, ' ').trim()`);
const foes = () => page.evaluate(`[...document.querySelectorAll('${ROOM} [data-opponent]')].map((each) => each.dataset.opponent)`);
const theirs = () => page.evaluate(`[...document.querySelectorAll('${ROOM} [data-theirs-stand] .px-portrait')].map((each) => each.style.backgroundImage || each.querySelector('img')?.src || each.outerHTML).join('|')`);
/** Looked at, by the pointer or a finger. */
const lookAt = async (selector) => {
  if (device) await tap(selector);
  else await page.evaluate(`(document.querySelector(${JSON.stringify(selector)}).focus(), true)`);
  await sleep(500);
  return foot();
};
const does = async (deed, key) => (device ? tap(`${ROOM} [data-hand="${deed}"]`, 700) : press(key, 700));

const fits = async (when) => {
  const faults = await page.evaluate(`(() => {
    const faults = [];
    const of = (el) => el.getBoundingClientRect();
    const said = (el) => el.dataset.opponent ?? el.dataset.mon ?? el.dataset.mode ?? (el.innerText.replace(/\\s+/g, ' ').trim() || el.className);
    const shown = [...document.querySelectorAll('${ROOM} :is(button, .kit-said, .arena-big, .arena-figure)')].filter((el) => of(el).width > 0);
    for (const el of shown) { const box = of(el); if (box.left < -8 || box.top < -0.5 || box.right > innerWidth + 8 || box.bottom > innerHeight + 0.5) faults.push(said(el) + ' is off the glass'); }
    const buttons = shown.filter((el) => el.tagName === 'BUTTON');
    buttons.forEach((a, at) => buttons.slice(at + 1).forEach((b) => {
      const [m, n] = [of(a), of(b)];
      if (Math.min(m.right, n.right) - Math.max(m.left, n.left) > 1 && Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 1) faults.push(said(a) + ' is over ' + said(b));
    }));
    if (${Boolean(device)}) for (const el of buttons) { const box = of(el); if (Math.min(box.width, box.height) < 43.5) faults.push(said(el) + ' is ' + Math.round(box.width) + 'x' + Math.round(box.height)); }
    for (const el of document.querySelectorAll('${ROOM} :is(.kit-press > span, .kit-name, .kit-does)')) if (el.scrollWidth > el.clientWidth + 1) faults.push(el.innerText + ' is cut off');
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
const roll = async (ms) => {
  for (let at = 0; at < ms; at += 40) {
    await page.evaluate('window.__step(40)');
    await shot('film');
  }
};

try {
  await load();
  await until(`${base}?.takeStarterForDriver?.('charmander') === true`, 'a partner');
  await sleep(1500);
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    ${JSON.stringify(AT_HOME)}.forEach(([speciesId, level], at) => save.stash.pokemon.push({ id: speciesId + '-' + at, pokemon: { speciesId, level, currentHp: 999, xp: undefined, moves: ['Tackle'], primaryStatus: null } }));
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress); save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 3, extracted: 3, wiped: 0 } }; save.raidProgress.firstContractExtracted = true;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await load();
  // Who is in today is the day's own, so the run is over the first of them, read off the wall.
  await open();
  const today = before ? [] : (await foes()).filter((id) => id.startsWith('bot:'));
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const run = ${JSON.stringify(today.length > 0 ? today : ['bot:karpking', 'bot:xkitx', 'bot:oz-hikes'])}.slice(0, ${run});
    save.raidProgress.dojo = { wins: run.length, losses: 0, beaten: run, streak: run }; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await load();
  await inTheHall();

  if (before) {
    await open();
    await shot('counter');
    await page.evaluate(`(document.querySelector('${ROOM} [data-mode="class"]').click(), true)`);
    await sleep(600);
    await shot('class');
    await page.evaluate(`(document.querySelector('${ROOM} [data-opponent]:not([aria-disabled])').click(), true)`);
    await sleep(600);
    await shot('who-goes');
  } else if (filming) {
    await page.evaluate(HOLD_THE_CLOCK);
    await page.evaluate(`(${base}.openDojoCounter(), true)`);
    // The clock is held, so the counter opens only as it is stepped.
    await until(`window.__step(40).then(() => document.querySelector('${ROOM} [data-mode]') !== null)`, 'the counter');
    await roll(900);
    for (const code of ['ArrowRight', 'ArrowRight', 'ArrowLeft']) {
      await page.tap(code, 30);
      await roll(560);
    }
    await page.tap('KeyT', 30);
    await roll(700);
    await page.tap('Enter', 30);
    await roll(600);
    // Past MEWTWO, who may not go, to the next of them: across they come, and with three in it is back to the mat.
    for (const wait of [200, 360]) {
      await page.tap('ArrowRight', 30);
      await roll(wait);
    }
    await page.tap('Enter', 30);
    await roll(2600);
    check(shots > 120, 'it was filmed', `${shots} pictures`);
  } else {
    await open();
    await shot('mat');
    await fits('as it opens');
    const all = await foes();
    const opens = await state();
    check(all.length === today.length + 1 && all.filter((id) => id.startsWith('belt:')).length === 1, 'everybody in today is along the wall, and the BLACK BELT', all.join(', '));
    check(opens.mode === 'class' && opens.opponent !== null && (run >= 3 ? opens.opponent.startsWith('belt:') : !today.slice(0, run).includes(opens.opponent)), 'it opens on somebody whose bout would count', opens.opponent);
    check(opens.team.length === 3 && !opens.team.some((id) => id.startsWith('mewtwo')), 'with three of yours who may go', opens.team.join(', '));
    check((await page.evaluate(`document.querySelectorAll('${ROOM} .arena-one > .arena-won').length`)) === Math.min(run, 3), 'a gold square over each one beaten this run');
    check((await page.evaluate(`document.querySelectorAll('${ROOM} [data-theirs-stand] .arena-big:not(.is-landing)').length`)) === 3, 'and all three of theirs down on the mat');

    const other = today.find((id) => id !== opens.opponent && !today.slice(0, run).includes(id));
    const was = await theirs();
    const says = await lookAt(`${ROOM} [data-opponent="${other}"]`);
    check((await state()).opponent === other && (await theirs()) !== was, 'whoever is looked at steps out, and theirs come out of their balls', says);
    check((await page.evaluate(`document.querySelector('${ROOM} .arena-one.is-looked-at')?.dataset.opponent`)) === other, 'they and nobody else');
    await shot('another');
    if (run > 0) check(/Beaten this run/.test(await lookAt(`${ROOM} [data-opponent="${today[0]}"]`)), 'somebody beaten already says so', await foot());
    const belt = await lookAt(`${ROOM} [data-opponent^="belt:"]`);
    if (run < 3) {
      check(/Three in a row first/.test(belt), 'the BLACK BELT wants three in a row', belt);
      await does('fight', 'Enter');
      check(await page.evaluate(sceneIs('dojo-counter')), 'and will not be fought before');
    } else {
      check(!/Three in a row/.test(belt) && (await page.evaluate(`document.querySelector('${ROOM} [data-hand="fight"]').getAttribute('aria-disabled')`)) !== 'true', 'the BLACK BELT will have you', belt);
    }
    await shot('belt');
    await fits('with the BLACK BELT out');

    // What hangs over them.
    if (!device) {
      const cup = await lookAt(`${ROOM} [data-mode="cup"]`);
      check(/CUP/.test(cup) && /Look/i.test(cup), "the cup's board says what it is", cup);
      await shot('the-cup-board');
      await press('Enter', 600);
      check((await state()).mode === 'cup', 'ENTER is its page');
      await press('Escape', 600);
      check((await state()).mode === 'class' && (await page.evaluate(`document.activeElement?.dataset.mode`)) === 'cup', 'and ESC is back at it on the wall');
    } else {
      await tap(`${ROOM} [data-mode="rental"]`, 700);
      check((await state()).mode === 'rental', 'the balls on their rack are pressed for their page');
      await tap(`${ROOM} [data-step-back]`, 700);
      check((await state()).mode === 'class', 'and there is a way back to the mat');
    }

    // Who goes.
    if (device) await tap(`${ROOM} [data-pick-team]`, 700);
    else await press('KeyT', 700);
    const picking = await state();
    check(picking.picking && picking.team.length === 3, 'yours pressed is the room where who goes is chosen', picking.team.join(', '));
    await shot('who-goes');
    await fits('where who goes is chosen');
    const home = await page.evaluate(`[...document.querySelectorAll('${ROOM} [data-mon]:not(.is-no)')].map((each) => each.dataset.mon).filter((id) => !${JSON.stringify(picking.team)}.includes(id))`);
    await lookAt(`${ROOM} [data-mon="${home[0]}"]`);
    await does('act', 'Enter');
    check((await state()).team.length === 3 && /Only three can go/.test(await foot()), 'a fourth is told there are three', await foot());
    if (await page.evaluate(`document.querySelector('${ROOM} [data-mon="mewtwo-4"]') !== null`)) {
      check(/\bis-no\b/.test(await page.evaluate(`document.querySelector('${ROOM} [data-mon="mewtwo-4"]').className`)), 'MEWTWO is in the shade', await lookAt(`${ROOM} [data-mon="mewtwo-4"]`));
    }
    await lookAt(`${ROOM} [data-mon="${picking.team[2]}"]`);
    await does('first', 'KeyL');
    check((await state()).team[0] === picking.team[2], 'the third can go out first', (await state()).team.join(', '));
    await does('act', 'Enter');
    check((await state()).team.length === 2 && (await state()).picking, 'and be left out');
    await shot('one-left-out');
    await lookAt(`${ROOM} [data-mon="${home[0]}"]`);
    await does('act', 'Enter');
    await sleep(900);
    const chosen = await state();
    check(!chosen.picking && chosen.team.includes(home[0]), 'three in their rings, and the mat is back by itself', chosen.team.join(', '));
    await shot('back-on-the-mat');
    await fits('with the new three on it');

    // Whoever is still hurrying the RECEPTIONIST through her words is not in a bout for it.
    if (device) await tap(`${ROOM} [data-close]`, 700);
    else await press('Escape', 700);
    check(!(await page.evaluate(sceneIs('dojo-counter'))), 'it shuts in one press');
    if (!device) {
      await page.evaluate(`(${base}.openDojoCounter(), true)`);
      await until(`document.querySelector('${ROOM} [data-opponent]') !== null`, 'the mat again');
      await page.tap('Space', 20);
      await page.tap('Space', 20);
      check(await page.evaluate(sceneIs('dojo-counter')), 'two presses as it opens fight nobody');
      await sleep(900);
    } else await open();
    const again = await state();
    check(again.team.join() === chosen.team.join(), 'the same three are ready', again.team.join(', '));
    await does('fight', 'Enter');
    await until(sceneIs('battle'), 'the bout');
    const bout = await page.evaluate(`(() => { const s = ${GAME}.scene.getScene('battle'); return { against: s.exhibition?.dojo, first: s.party.pokemon[0].base.id, theirs: s.trainer.party.length }; })()`);
    check(bout.against === again.opponent && bout.theirs === 3 && again.team[0].startsWith(bout.first), 'one press is a bout with whoever is stood there', JSON.stringify(bout));
    await sleep(2500);
    await shot('the-bout');
  }
} catch (error) {
  failed = true;
  console.log(`FAIL ${error.stack}`);
  await shot('stuck').catch(() => undefined);
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
