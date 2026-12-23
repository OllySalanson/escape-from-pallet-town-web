// SETTINGS (`ui/SettingsRoomPage.ts`), played the way a player meets it: opened
// from its own button in the harbour, and each thing in it pressed - by the
// arrows and SPACE, or a finger - until it is the other way, and seen to be:
// the sound is really off, the names on the map are really on. Then over the
// title, on a raid and in a fight. Photographs each, and fails loudly when a thing does not
// change what it says it does, or is off the glass, under another or too small
// for a finger.
//
// `--before` only photographs the same moments in a build from before
// 23 Dec 2026, when it was a page of rows. `--moves` films the sound and the
// names going off and on instead, 40ms to a picture on a clock of its own.
//
//   node tools/playtest/settingsRoom.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait|small|landscape] [--before | --moves]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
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
if (filming) url.searchParams.set('menumotion', '1');
/** How long a cold page or one step may take on a loaded machine, whose watchdog can pause a browser ten seconds at a time. */
const SLOW_MS = 60_000;
const base = `${GAME}.scene.getScene('base')`;
const world = `${GAME}.scene.getScene('world')`;
const UP = `document.querySelector('.settings-room .set-thing, #screens .cs-setting') !== null`;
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
const tap = async (selector, wait = 300) => {
  const at = await centreOf(page, selector);
  if (!at) throw new Error(`nothing to tap at ${selector}`);
  await touchTap(page, at[0], at[1]);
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
/** A key pressed makes a phone a keyboard's: a finger makes it a phone again. */
const byFinger = async () => {
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
  await sleep(200);
};
const open = async (wait = 500) => {
  if (phone) await tap('.touch-pad [data-action=settings]', 200);
  else await page.evaluate(`[...document.querySelectorAll('.controls-bar:not([hidden]) .cb-settings, .stage-frame-settings:not([hidden])')].find((each) => each.getBoundingClientRect().width > 0).click()`);
  await until(UP, 'SETTINGS');
  await sleep(wait);
};
const shut = async () => {
  if (phone && !before) await tap('.settings-room [data-close]', 500);
  else await press('Escape', 500);
};

/** What is there, how each is set, which the cursor is on and what the foot says of it. */
const look = () => page.evaluate(`(() => ({
  things: Object.fromEntries([...document.querySelectorAll('.set-thing')].map((el) => [el.dataset.thing, el.getAttribute('aria-checked')])),
  looked: document.querySelector('.set-thing.is-looked-at')?.dataset.thing ?? null,
  says: (document.querySelector('.set-foot')?.innerText ?? '').replace(/\\s+/g, ' ').trim(),
  people: document.querySelectorAll('.settings-room .kit-figure').length,
}))()`);
const stored = (key) => page.evaluate(`localStorage.getItem('escape-from-pallet-town.${key}')`);

/** Everything on the glass, whole, and with room for a fingertip. */
const fits = async (when) => {
  const { faults, letters } = await page.evaluate(`(() => {
    const faults = [];
    const foot = document.querySelector('.settings-room .kit-foot').getBoundingClientRect();
    const inside = (box, name) => { if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) faults.push(name + ' is off the glass'); };
    const tips = [...document.querySelectorAll('.settings-room button')].map((el) => ({ name: el.dataset.thing ?? el.className, box: el.getBoundingClientRect() }));
    for (const { name, box } of tips) {
      inside(box, name);
      if (${Boolean(phone)} && Math.min(box.width, box.height) < 43.5) faults.push(name + ' is ' + Math.round(box.width) + 'x' + Math.round(box.height));
    }
    tips.forEach((a, at) => tips.slice(at + 1).forEach((b) => {
      const [across, down] = [Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left), Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)];
      if (across > 1 && down > 1) faults.push(a.name + ' is over ' + b.name);
    }));
    for (const el of document.querySelectorAll('.settings-room .kit-figure')) if (el.getBoundingClientRect().bottom > foot.top + 12) faults.push('somebody is under the foot');
    const name = document.querySelector('.set-foot > .kit-name');
    const letters = document.createRange();
    letters.selectNodeContents(name);
    if (letters.getBoundingClientRect().right > name.getBoundingClientRect().right + 0.5) faults.push('its name is cut off: ' + name.innerText);
    return { faults, letters: getComputedStyle(name).fontSize };
  })()`);
  check(faults.length === 0, `${when}, all of it is on the glass and whole`, [...faults, `letters ${letters}`].join('; '));
};

/** Puts the cursor on one of them by the arrows alone, or not at all by a finger, which only presses. */
const goTo = async (thing) => {
  const seen = new Set();
  for (let guard = 0; guard < 30 && (await look()).looked !== thing; guard += 1) {
    const at = (await look()).looked;
    for (const way of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      if (seen.has(`${at} ${way}`)) continue;
      seen.add(`${at} ${way}`);
      await press(way, 120);
      break;
    }
  }
  return (await look()).looked === thing;
};
/** One press on a thing, as a hand makes it. */
const change = async (thing) => {
  if (phone) await tap(`[data-thing=${thing}]`);
  else {
    check(await goTo(thing), `the arrows reach ${thing}`);
    await press('Space');
  }
  return look();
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
  // A new game, home from its first raid.
  await reload();
  await page.evaluate(`localStorage.clear()`);
  await reload();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${base}?.takeStarterForDriver?.('charmander') === true`, 'a partner');
  await sleep(1500);
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }; save.raidProgress.firstContractExtracted = true; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await reload();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await sleep(1500);
  await byFinger();

  if (filming) {
    await page.evaluate(HOLD_THE_CLOCK);
    await open(0);
    await run(1600);
    // The sound goes off, and there is nothing to dance to; and on again.
    const thePress = async (key) => { await page.tap(key, 30); };
    await thePress('Space');
    await run(1400);
    await thePress('Space');
    await run(1200);
    await thePress('ArrowLeft');
    await run(400);
    await thePress('Space');
    await run(1000);
    await thePress('Space');
    await run(800);
  } else if (before) {
    await open();
    await shot('settings');
    await page.evaluate(`document.querySelector('[data-sound]').click()`);
    await page.evaluate(`document.querySelector('[data-map-tooltips]').click()`);
    await sleep(300);
    await shot('sound-off-names-on');
    await shut();
  } else {
    await open();
    await shot('settings');
    const first = await look();
    check(first.looked === 'sound' && first.says.startsWith('SOUND') && first.says.endsWith('ON'), 'it opens on the radio, which is on', first.says);
    check(first.people === 2, 'you are there, and so is your partner', `${first.people}`);
    check(JSON.stringify(first.things).includes('"names":"false"'), 'no names over the map until they are asked for', JSON.stringify(first.things));
    await fits('as it opens');
    const quiet = await change('sound');
    check(quiet.things.sound === 'false' && (await stored('muted')) !== null && quiet.says.endsWith('OFF'), 'one press and the sound is off', `${quiet.says}, kept as ${await stored('muted')}`);
    await shot('sound-off');
    const named = await change('names');
    check(named.things.names === 'true' && (await stored('map-tooltips')) === 'on' && named.says === (phone ? 'NAMES ON THE MAP ON' : 'NAMES ON THE MAP SPACE ON'), 'one press and the names are on', named.says);
    await fits('with the longest name along the foot');
    await shot('names-on');
    // The whole of the foot presses whatever the cursor is on.
    if (phone) await tap('[data-press]');
    else await page.evaluate(`document.querySelector('[data-press]').click()`);
    check((await look()).things.names === 'false' && (await stored('map-tooltips')) === 'off', 'and the foot presses it too');
    if (!phone) {
      await press('KeyN');
      check((await look()).things.sound === 'true', 'N is seen to turn the radio on');
      await press('KeyN');
    }
    if ('rumble' in first.things) {
      const still = await change('rumble');
      check(still.things.rumble !== first.things.rumble, 'the one in your hands stops shaking', still.says);
      await change('rumble');
    }
    await change('sound');
    if ('screen' in first.things && !phone) {
      const wide = await change('screen');
      await sleep(600);
      const now = await look();
      check(now.things.screen === 'true', 'the telly fills its glass as the page fills its own', `${wide.says}, then ${now.says}`);
      await shot('full-screen');
      await change('screen');
      await sleep(600);
    }
    await shut();
    check(!(await page.evaluate(UP)) && (await page.evaluate(sceneIs('base'))), 'and it is put away, with the harbour under it');
    // FEEDBACK opens in its place.
    await open();
    if (phone) await tap('[data-thing=feedback]', 800);
    else {
      await goTo('feedback');
      await shot('the-postbox');
      await press('Space', 800);
    }
    check(!(await page.evaluate(UP)) && (await page.evaluate(sceneIs('feedback'))), 'the letter box is FEEDBACK');
  }

  if (!filming) {
    // Over the title, where the game is not yet begun.
    await reload();
    await byFinger();
    await open();
    await shot('title');
    if (!before) await fits('over the title');
    await shut();
    // On a raid, on the grass they are stood on.
    await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
    await page.send('Page.navigate', { url: url.href });
    await deploy(page, url.href, { press: (code) => press(code, 220), click, until, wait: sleep, starter: 'Charmander', level: '14', raids: 3 });
    await until(sceneIs('world'), 'the raid');
    await sleep(1500);
    for (let box = 0; box < 20 && (await page.evaluate(`${world}.dialogBox.visible`)); box += 1) await press('Space', 500);
    await byFinger();
    await open(900);
    const left = await page.evaluate(`${world}.runSession.manager.remainingMs()`);
    await shot('raid');
    if (!before) {
      check((await look()).people === 2, 'on a raid you are there, and so is your partner');
      await fits('on a raid');
      check((await page.evaluate(`${world}.runSession.manager.remainingMs()`)) === left, 'and the raid clock waits', `${left}`);
    }
    await shut();
    // And over a fight, with whoever is in it for you.
    await page.evaluate(`void ${world}.transitionToBattle({ wild: { speciesId: 'caterpie', level: 3 }, teachingBattle: false })`);
    await until(sceneIs('battle'), 'the fight');
    for (let guard = 0; guard < 60 && (await page.evaluate(`${GAME}.scene.getScene('battle').mode`)) !== 'main'; guard += 1) await press('Space', 300);
    await byFinger();
    await open(900);
    await shot('fight');
    if (!before) check((await look()).people === 2, 'and in a fight, whoever is in it for you');
    await shut();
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
