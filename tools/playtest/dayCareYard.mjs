// THE DAY-CARE's yard (`src/game/ui/DayCarePage.ts`): everybody at home up to
// his fence, one looked at, one who has fainted turned down, and one sent over
// it to his own two. Fails loudly when anybody is off the glass or over the
// next, when a thing to press is under a fingertip on a phone, when the foot
// does not say what they get for staying, when the save has not got them the
// moment they are pressed, or when he does not say so in the yard after.
//
// `--before` only photographs the same moments in a build from before
// 23 Dec 2026, when it was a strip of tiles under his pen. `--moves` films
// somebody going over instead, 40ms to a picture on a clock of its own.
//
//   node tools/playtest/dayCareYard.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait|small|landscape] [--home=N] [--before | --moves]
//
// `dayCare.mjs` is the rules, spoken to on foot; this is the screen.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { DAY_CARE_KEEPER, GAME, SAVE_KEY, WHOLE_HARBOUR, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [given = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const device = option('device') ? DEVICES[option('device')] : null;
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
const home = Number(option('home') ?? 7);
const before = args.includes('--before');
const filming = args.includes('--moves');
mkdirSync(out, { recursive: true });

const url = new URL(given);
url.searchParams.set('testmode', 'pixels');
if (filming) url.searchParams.set('menumotion', '1');
/** How long a cold page or one step may take on a loaded machine, whose watchdog can pause a browser ten seconds at a time. */
const SLOW_MS = 60_000;
const base = `${GAME}.scene.getScene('base')`;
const UP = before ? `document.querySelector('.dc-layout .dc-tile') !== null` : `document.querySelector('.day-care [data-mon]') !== null`;
/** Some of the small and the wide, the winged and the one that is always too big. */
const KEPT = [
  ['pidgey', 8], ['charmander', 11], ['rattata', 5, 0], ['eevee', 14], ['magikarp', 6], ['onix', 13], ['zubat', 9],
  ['meowth', 10], ['oddish', 7], ['geodude', 12], ['snorlax', 30], ['caterpie', 4], ['gyarados', 22], ['jigglypuff', 9],
  ['psyduck', 15], ['growlithe', 16], ['poliwag', 9], ['abra', 11], ['machop', 12], ['bellsprout', 8], ['tentacool', 10], ['ponyta', 18],
];

const browser = await launchBrowser({ window: { width, height } });
// By day, whenever it is played: at night the yard he talks in is dark.
const AFTERNOON = `(() => {
  const Real = Date, shift = ((14 - new Date().getHours() + 24) % 24) * 3600000;
  globalThis.Date = class extends Real {
    constructor(...given) { if (given.length) super(...given); else super(Real.now() + shift); }
    static now() { return Real.now() + shift; }
  };
})()`;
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
  await page.evaluate(before ? `(${base}.openHub({ savedGame: ${base}.savedGame, view: 'daycare', at: { ...${base}.currentTile } }), true)` : `(${base}.openDayCare(), true)`);
  await until(UP, "the Day-Care's yard");
  await sleep(wait);
};
const foot = () => page.evaluate(`(document.querySelector('.day-care .kit-foot')?.innerText ?? '').replace(/\\s+/g, ' ').trim()`);
const inCare = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).stash.dayCare?.id ?? null`);

const fits = async (when) => {
  const faults = await page.evaluate(`(() => {
    const faults = [];
    const of = (el) => el.getBoundingClientRect();
    const said = (el) => el.dataset.mon ?? (el.innerText.replace(/\\s+/g, ' ').trim() || el.className);
    const shown = [...document.querySelectorAll('.day-care :is(button, .kit-said)')].filter((el) => of(el).width > 0);
    for (const el of shown) { const box = of(el); if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) faults.push(said(el) + ' is off the glass'); }
    const buttons = shown.filter((el) => el.tagName === 'BUTTON');
    buttons.forEach((a, at) => buttons.slice(at + 1).forEach((b) => {
      const [m, n] = [of(a), of(b)];
      if (Math.min(m.right, n.right) - Math.max(m.left, n.left) > 1 && Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 1) faults.push(said(a) + ' is over ' + said(b));
    }));
    if (${Boolean(device)}) for (const el of buttons) { const box = of(el); if (Math.min(box.width, box.height) < 43.5) faults.push(said(el) + ' is ' + Math.round(box.width) + 'x' + Math.round(box.height)); }
    for (const el of document.querySelectorAll('.day-care :is(.kit-press > span, .kit-name, .kit-does)')) if (el.scrollWidth > el.clientWidth + 1) faults.push(el.innerText + ' is cut off');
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
    for (const [speciesId, level, currentHp = 999] of ${JSON.stringify(KEPT.slice(0, Math.max(1, home - 1)))}) save.stash.pokemon.push({ id: speciesId + '-9', pokemon: { speciesId, level, currentHp, xp: undefined, moves: ['Tackle'], primaryStatus: null } });
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress); save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 3, extracted: 3, wiped: 0 } }; save.raidProgress.firstContractExtracted = true;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await load();
  // In front of him, and past the sign that says where they are.
  await page.evaluate(`(${base}.scene.start('base', { savedGame: ${base}.savedGame, at: { x: ${DAY_CARE_KEEPER.x - 1}, y: ${DAY_CARE_KEEPER.y} }, facing: 'right' }), true)`);
  await sleep(1000);
  await until(`${sceneIs('base')} && ${base}.ready && ${base}.currentTile.x === ${DAY_CARE_KEEPER.x - 1}`, 'the lawn by his pen');
  await sleep(4500);

  if (before) {
    await open();
    await shot('yard');
    const second = await page.evaluate(`(() => { const tiles = [...document.querySelectorAll('.dc-tile')]; (tiles.find((each) => each.getAttribute('aria-disabled')) ?? tiles[1]).focus(); return true; })()`);
    await sleep(600);
    if (second) await shot('fainted');
  } else if (filming) {
    await page.evaluate(HOLD_THE_CLOCK);
    await open(0);
    await run(700);
    for (const code of ['ArrowRight', 'ArrowRight']) {
      await page.tap(code, 30);
      await run(360);
    }
    await page.tap('Enter', 30);
    await run(2300);
    // Shut by itself, and his words in the yard with them behind him.
    await run(3000);
    check(shots > 140, 'it was filmed', `${shots} pictures`);
  } else {
    await open();
    await shot('yard');
    await fits('as it opens');
    const opens = await foot();
    check(/Lv \d+ after 2 raids/.test(opens), 'the foot says the level they will be, and how soon', opens);
    check(device !== null || /ENTER HOP IN/i.test(opens), 'and the one press there is', opens);
    const many = await page.evaluate(`document.querySelectorAll('.day-care [data-mon]').length`);
    const more = await page.evaluate(`document.querySelector('.day-care [data-lawn-page]') !== null`);
    check(more ? many < home : many === home, 'everybody at home is at the fence, or there is an arrow on to the rest', `${many} of ${home}`);
    if (more) {
      if (device) await tap('.day-care [data-lawn-page]');
      else await page.evaluate(`(document.querySelector('.day-care [data-lawn-page]').click(), true)`);
      await sleep(500);
      await shot('the-rest');
      await fits('with the rest of them up');
      for (let page_ = 0; page_ < 4 && !(await page.evaluate(`document.querySelector('.day-care [data-mon="pidgey-9"]') !== null`)); page_ += 1) await page.evaluate(`(document.querySelector('.day-care [data-lawn-page]').click(), true)`);
      await sleep(400);
    }
    if (await page.evaluate(`document.querySelector('.day-care [data-mon="rattata-9"]') !== null`)) {
      if (device) await tap('.day-care [data-mon="rattata-9"]');
      else await page.evaluate(`(document.querySelector('.day-care [data-mon="rattata-9"]').focus(), true)`);
      await sleep(300);
      const says = await foot();
      check(says.includes('NURSE JOY can help'), 'one who has fainted is not taken, and it is said who can help', says);
      if (device) await tap('.day-care [data-hand]');
      else await press('Enter');
      await sleep(300);
      await shot('fainted');
      check((await inCare()) === null, 'and pressing it all the same leaves nobody');
      await fits('with a no in the foot');
    }
    if (device) await tap('.day-care [data-mon="pidgey-9"]');
    else await page.evaluate(`(document.querySelector('.day-care [data-mon="pidgey-9"]').focus(), true)`);
    await sleep(300);
    if (device) await tap('.day-care [data-hand]', 0);
    else await press('Enter', 0);
    check((await inCare()) === 'pidgey-9', 'one press and they are with him, in the save before they have landed');
    await sleep(500);
    await shot('with-his-two');
    const seen = await page.evaluate(`(() => { const inside = document.querySelector('.day-care [data-in-the-pen] .px-portrait'); return Boolean(inside) && getComputedStyle(inside).visibility === 'visible'; })()`);
    check(seen, 'and stood in the pen with his own two');
    await until(`!(${UP}) && ${base}?.ready && ${base}.dialogBox.visible`, 'his words, in the yard');
    await until(`${base}.dialogBox.isCurrentMessageComplete`, 'his line');
    await sleep(500);
    await shot('left');
    const said = await page.evaluate(`${base}.dialogBox.textObject.text.replace(/\\s+/g, ' ')`);
    check(said.includes('look after your PIDGEY'), 'and he says so, back in the yard', said);
  }
} finally {
  await page.close();
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
