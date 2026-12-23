// HELP (`ui/HelpRoomPage.ts`), played the way a player meets it: opened from the
// ? in the harbour, and every key that is stood up on its floor pressed on the
// real keyboard, then by a mouse. Fails loudly when your partner is not on the
// key that was pressed, when what sat on it is not on their head, when the foot
// has not the word the bar under the game has for it, when a walking key does
// not walk you, or when anything is off the glass or cut off. Then over the
// title, on a raid and in a fight, where other keys are up. Photographs each.
//
// `--before` only photographs the same moments in a build from before
// 23 Dec 2026, when it was cards of every key there is. `--moves` films a tune
// being played on it instead, 40ms to a picture on a clock of its own.
//
//   node tools/playtest/helpRoom.mjs <test-mode build url> <out dir>
//     [--window=WxH] [--before | --moves]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [given = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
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
const world = `${GAME}.scene.getScene('world')`;
const UP = `document.querySelector('.help-room .help-key, #screens .cs-keys') !== null`;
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
const click = async (text) => {
  await until(
    `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
    `button ${text}`,
  );
  await sleep(350);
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
const open = async (wait = 500) => {
  await page.evaluate(`[...document.querySelectorAll('.controls-bar:not([hidden]) .cb-help, .stage-frame-help:not([hidden])')].find((each) => each.getBoundingClientRect().width > 0).click()`);
  await until(UP, 'HELP');
  await sleep(wait);
};
const shut = () => press('Escape', 500);

/** Which keys are up, who is where, and what the foot says. */
const look = () => page.evaluate(`(() => {
  const box = (el) => { const { left, top, right, bottom } = el.getBoundingClientRect(); return { left, top, right, bottom }; };
  const [you, partner, down] = ['.kit-you', '.kit-partner', '.help-key.is-down'].map((each) => document.querySelector('.help-room ' + each));
  return {
    live: [...document.querySelectorAll('.help-key.is-live')].map((el) => el.dataset.floor),
    down: down?.dataset.floor ?? null,
    held: [...document.querySelectorAll('.help-thing.is-held')].map((el) => el.dataset.sits),
    sits: [...document.querySelectorAll('.help-thing')].map((el) => el.dataset.sits),
    says: (document.querySelector('.help-room .kit-foot')?.innerText ?? '').replace(/\\s+/g, ' ').trim(),
    you: you && box(you), partner: partner && box(partner), key: down && box(down),
  };
})()`);

/** Everything on the glass, whole, and nobody over the keys who is not on one. */
const fits = async (when) => {
  const { faults, letters } = await page.evaluate(`(() => {
    const faults = [];
    for (const el of document.querySelectorAll('.help-room :is(button, .help-thing, .kit-figure)')) {
      const box = el.getBoundingClientRect();
      if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) faults.push((el.dataset.floor ?? el.dataset.sits ?? el.className) + ' is off the glass');
    }
    for (const el of document.querySelectorAll('.help-key > b')) {
      const letters = document.createRange();
      letters.selectNodeContents(el);
      const [said, key] = [letters.getBoundingClientRect(), el.parentElement.getBoundingClientRect()];
      if (said.width && (said.left < key.left || said.right > key.right || said.top < key.top || said.bottom > key.bottom)) faults.push(el.innerText + ' is over the edge of its key');
      if (said.width && Math.abs((said.left + said.right - key.left - key.right) / 2) > 3) faults.push(el.innerText + ' is not in the middle of its key');
    }
    return { faults, letters: getComputedStyle(document.querySelector('.help-key > b')).fontSize };
  })()`);
  check(faults.length === 0, `${when}, all of it is on the glass and whole`, [...faults, `letters ${letters}`].join('; '));
};
/** Somebody's feet are on a key. */
const stoodOn = ({ partner, key }) => {
  const across = (partner.left + partner.right) / 2;
  return across > key.left && across < key.right && partner.bottom > key.top && partner.bottom < key.bottom + (key.bottom - key.top) / 2;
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
  // A new game, home from its first raid.
  await reload();
  await page.evaluate(`localStorage.clear()`);
  await reload();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${base}?.takeStarterForDriver?.('squirtle') === true`, 'a partner');
  await sleep(1500);
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }; save.raidProgress.firstContractExtracted = true; save.raidProgress.pokedexOwned = [7, 16]; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await reload();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  // Past the sign that says where they are.
  await sleep(4500);

  if (filming) {
    await page.evaluate(HOLD_THE_CLOCK);
    await open(0);
    await run(900);
    for (const [code, ms] of [['KeyB', 700], ['KeyP', 600], ['KeyM', 600], ['ArrowRight', 280], ['ArrowRight', 280], ['ArrowLeft', 280], ['ArrowLeft', 400], ['KeyZ', 260], ['KeyC', 260], ['KeyB', 260], ['KeyM', 260], ['KeyA', 260], ['KeyD', 260], ['KeyG', 260], ['Space', 900]]) {
      await page.tap(code, 30);
      await run(ms);
    }
    check(shots > 100, 'it was filmed', `${shots} pictures`);
  } else {
    await open();
    await shot('help');
    if (!before) {
      const first = await look();
      const bar = await page.evaluate(`${base}.touchShortcuts().map(({ code, label }) => [code, label])`);
      check(first.says === '' && first.down === null, 'it opens with nothing pressed and nothing said', first.says);
      check(bar.length > 3 && bar.every(([code]) => first.live.includes(code) && first.sits.includes(code)), 'every key the yard answers is up, with what it opens sat on it', bar.map(([, label]) => label).join());
      check(!first.live.includes('KeyJ') && !first.live.includes('KeyG'), 'and the ones that do nothing here lie flat', `${first.live.length} up`);
      await fits('as it opens');
      for (const [code, label] of bar) {
        await press(code, 120);
        const now = await look();
        check(now.down === code && stoodOn(now) && now.held.join() === code && now.says.endsWith(label === 'DEX' ? 'POKÉDEX' : label), `${code.slice(3)} is ${label}, on somebody's head`, now.says);
      }
      await shot('one-pressed');
      await fits('with the last of them pressed');
      const stood = (await look()).you.left;
      await press('ArrowRight', 120);
      const right = await look();
      check(right.you.left > stood && right.says === 'ARROWS WALK', 'an arrow walks you along', `${stood} to ${right.you.left}`);
      await press('KeyA', 120);
      check(Math.abs((await look()).you.left - stood) < 1, 'and A walks you back');
      for (let step = 0; step < 14; step += 1) await press('ArrowLeft', 30);
      await fits('walked as far as there is to go');
      await press('KeyJ', 120);
      const dead = await look();
      check(dead.down === 'KeyJ' && stoodOn(dead) && dead.says === '', 'a key that does nothing here is still jumped on, and nothing is said of it');
      await press('Space', 120);
      await shot('space');
      check((await look()).says === 'SPACE TALK, OPEN, CHOOSE', 'SPACE says what it is for', (await look()).says);
      // A mouse says the word for a key it is on, and presses it.
      const at = await page.evaluate(`(() => { const { left, top, width, height } = document.querySelector('[data-floor=KeyB]').getBoundingClientRect(); return [left + width / 2, top + height / 2]; })()`);
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1] });
      await sleep(300);
      const over = await look();
      check(over.says === 'B BAG' && over.down === 'Space', 'a mouse over a key is told what it is', over.says);
      for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
      await sleep(200);
      check((await look()).down === 'KeyB', 'and a click presses it');
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
      // Spelt out, their name is answered.
      for (const letter of 'SQUIRTLE') await press(`Key${letter}`, 40);
      check((await look()).down === 'KeyE', 'a whole name can be spelt out as fast as it is typed');
    }
    await shut();
    check(!(await page.evaluate(UP)) && (await page.evaluate(sceneIs('base'))), 'ESC puts it away, with the harbour under it');
    // Over the title, where the game is not yet begun.
    await reload();
    await open();
    await shot('title');
    if (!before) {
      check(!(await look()).live.includes('KeyB'), 'over the title there is no bag to open');
      await fits('over the title');
    }
    await shut();
    // On a raid, on the grass they are stood on.
    await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
    await page.send('Page.navigate', { url: url.href });
    await deploy(page, url.href, { press: (code) => press(code, 220), click, until, wait: sleep, starter: 'Squirtle', level: '14', raids: 3 });
    await until(sceneIs('world'), 'the raid');
    await sleep(1500);
    for (let box = 0; box < 20 && (await page.evaluate(`${world}.dialogBox.visible`)); box += 1) await press('Space', 500);
    await open(900);
    await shot('raid');
    if (!before) {
      await press('KeyO', 150);
      const raid = await look();
      check(raid.says === 'O OAK' && !raid.live.includes('KeyX'), 'on a raid O is OAK, and there is no POKéDEX', raid.says);
      await shot('raid-oak');
    }
    await shut();
    // And over a fight, whose own keys are few.
    await page.evaluate(`void ${world}.transitionToBattle({ wild: { speciesId: 'caterpie', level: 3 }, teachingBattle: false })`);
    await until(sceneIs('battle'), 'the fight');
    for (let guard = 0; guard < 60 && (await page.evaluate(`${GAME}.scene.getScene('battle').mode`)) !== 'main'; guard += 1) await press('Space', 300);
    await open(900);
    await shot('fight');
    if (!before) {
      const fight = await look();
      check(!fight.live.includes('KeyO') && fight.live.includes('Space'), 'in a fight the raid\'s keys lie flat', fight.live.join());
      await fits('in a fight');
    }
    await shut();
  }
} catch (error) {
  failed = true;
  console.log('FAIL', error);
  await shot('failed').catch(() => undefined);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
