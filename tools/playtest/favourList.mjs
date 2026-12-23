// FAVOURS (`ui/FavourRoomOverlay.ts`), played the way a player meets it: a new
// save's yard does not name the key and nobody has asked anything of it; home
// from its first raid with JOY'S MEDICINE BAG to find, the yard names
// [O] FAVOURS until it has been used, and O has JOY come up to you with her bag
// over her head. Then a save with everybody helped but the yard's own two, and
// one with a favour in every state. Photographs each, reads each of them by the
// arrows (or a finger, on a phone), and fails loudly when somebody is off the
// glass, under somebody else, cut off or not what they promise.
//
// `--before` only photographs the same saves in a build from before
// 22 Dec 2026, when it was a page of rows. `--moves` films them coming up round
// you instead, 40ms to a picture on a clock of its own.
//
//   node tools/playtest/favourList.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait|small|landscape] [--before | --moves]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, WHOLE_HARBOUR, sceneIs } from './deploy.mjs';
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
const UP = `Boolean(document.querySelector('.favour-room, .favour-menu'))`;
const browser = await launchBrowser({ window: { width, height } });
const page = await browser.openPage('about:blank');
let failed = false;
const check = (ok, what, detail = '') => {
  failed ||= !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? ` - ${detail}` : ''}`);
};
const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: SLOW_MS });
const press = async (code, wait = 350) => {
  await page.tap(code, 60);
  await sleep(wait);
};
const tap = async (selector, wait = 350) => {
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
const hint = () => page.evaluate(`${base}.momentLine ?? ''`);
const reload = async () => {
  await page.send('Page.navigate', { url: url.href });
  await until(sceneIs('title'), 'the title');
};
const intoTheHarbour = async () => {
  await reload();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await sleep(1500);
  // A key pressed makes a phone a keyboard's: a finger makes it a phone again.
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
  await sleep(200);
};
const open = async () => {
  arrows = new Map();
  if (phone) {
    const chip = await centreOf(page, '[data-key="KeyO"]');
    if (chip) await tap('[data-key="KeyO"]', 200);
    else await page.evaluate(`(${base}.openFavours(), true)`);
  } else {
    await press('KeyO', 200);
  }
  await until(UP, 'FAVOURS');
  await sleep(filming ? 0 : 500);
};
const shut = async () => {
  if (phone && !before) await tap('.favour-room [data-close]', 400);
  else await press('KeyO', 500);
};
/** Writes the raid's progress into the save as this says, and comes home to it. */
const save = async (change) => {
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress; ${change}; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await intoTheHarbour();
};

/** Who is there, what is over them, who is looked at, and what the foot says of them. */
const LOOK = `(() => {
  const plain = (el) => (el?.innerText ?? '').replace(/\\s+/g, ' ').trim();
  const standing = (el) => [...el.classList].find((name) => /^is-(home|in-hand|ask|ask-later|done)$/.test(name))?.slice(3);
  return {
    people: [...document.querySelectorAll('.favour-one')].map((el) => ({ id: el.dataset.favour, standing: standing(el) })),
    looked: document.querySelector('.favour-one.is-looked-at')?.dataset.favour ?? null,
    cursor: document.activeElement?.dataset?.favour ?? null,
    name: plain(document.querySelector('.favour-room .mission-ribbon-name') ?? document.querySelector('.favour-room .kit-name')),
    does: plain(document.querySelector('.favour-room .kit-does')),
    pin: plain(document.querySelector('.favour-room .px-pin')),
    squares: document.querySelectorAll('.favour-room .px-footprint > i').length,
    gives: [...document.querySelectorAll('.favour-gives > span')].map(plain).join(' + '),
  };
})()`;
const look = () => page.evaluate(LOOK);

/** Everything on the glass, whole, and with room for a fingertip. */
const FITS = `(() => {
  const faults = [];
  const inside = (box, name) => { if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) faults.push(name + ' is off the glass'); };
  const foot = document.querySelector('.favour-room .kit-foot').getBoundingClientRect();
  for (const el of document.querySelectorAll('.favour-figure, .favour-bubble, .favour-mark, .is-looked-at > .favour-held')) {
    const box = el.getBoundingClientRect();
    inside(box, el.className);
    if (box.bottom > foot.top + 12) faults.push(el.className + ' is under the foot');
  }
  const tips = [...document.querySelectorAll('.favour-room button')].map((el) => ({ el, box: el.getBoundingClientRect() }));
  for (const { el, box } of tips) {
    inside(box, el.dataset.favour ?? 'the X');
    if (${Boolean(phone)} && Math.min(box.width, box.height) < 43.5) faults.push((el.dataset.favour ?? 'the X') + ' is ' + Math.round(box.width) + 'x' + Math.round(box.height));
  }
  tips.forEach((a, at) => tips.slice(at + 1).forEach((b) => {
    const [across, down] = [Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left), Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)];
    if (across > 1 && down > 1) faults.push((a.el.dataset.favour ?? 'the X') + ' is over ' + (b.el.dataset.favour ?? 'the X'));
  }));
  const said = document.querySelector('.favour-room .kit-said').getBoundingClientRect();
  // What is seen of each, letters and pictures, inside the frame of the box it is in.
  const unit = parseFloat(getComputedStyle(document.querySelector('.favour-room .kit-does')).fontSize) / 12.5;
  for (const [each, of] of [['.kit-does', '.kit-said'], ['.kit-name > b', '.kit-said'], ['.mission-ribbon-name', '.kit-said'], ['.favour-gives > span', '.favour-gives'], ['.favour-gives img', '.favour-gives'], ['.favour-gives > small', '.favour-gives']]) {
    for (const el of document.querySelectorAll('.favour-room ' + each)) {
      const letters = document.createRange();
      letters.selectNodeContents(el);
      // Two short lines are their own box: their letters are measured with air over and under them.
      const box = el.matches('img, small') ? el.getBoundingClientRect() : letters.getBoundingClientRect();
      const frame = el.closest(of).getBoundingClientRect();
      const name = (el.innerText || el.closest('span')?.innerText || each).replace(/\\s+/g, ' ').trim();
      if (el.matches('.kit-does') && el.scrollHeight > el.clientHeight + 3) faults.push('cut off: ' + name);
      if (box.bottom > frame.bottom - unit * 2 + 0.5 || box.right > frame.right - unit * 2 + 0.5 || box.left < frame.left + unit * 2 - 0.5) faults.push('over its frame (' + each + '): ' + name);
    }
  }
  const does = document.querySelector('.favour-room .kit-does').getBoundingClientRect();
  if (does.bottom > said.bottom + 0.5) faults.push('its line runs out of the foot');
  return { faults, letters: getComputedStyle(document.querySelector('.favour-room .kit-does')).fontSize };
})()`;
const fits = async (when) => {
  const { faults, letters } = await page.evaluate(FITS);
  check(faults.length === 0, `${when}, all of it is on the glass and whole`, [...faults, `letters ${letters}`].join('; '));
};

const WAYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
/** Where each arrow has been seen to go from whoever is looked at, for the people there now. */
let arrows = new Map();
/** Looks at one of them: a finger's tap, or the arrows till the cursor is there. */
const lookAt = async (id) => {
  if (phone) {
    await tap(`[data-favour="${id}"]`, 300);
    return (await look()).looked === id;
  }
  // By the arrows alone, pressed as a hand presses them: what each press did is kept, and the shortest way over
  // what is known so far is walked to whoever has a way nobody has pressed yet.
  for (let at = (await look()).looked, guard = 0; at !== id && guard < 200; guard += 1) {
    const paths = new Map([[at, []]]);
    let untried = null;
    for (const [from, path] of paths) {
      const fresh = WAYS.find((each) => arrows.get(`${from} ${each}`) === undefined);
      untried ??= fresh ? [...path, fresh] : null;
      for (const each of WAYS) {
        const next = arrows.get(`${from} ${each}`);
        if (next && !paths.has(next)) paths.set(next, [...path, each]);
      }
    }
    const way = paths.get(id) ?? untried;
    if (!way) return false;
    for (const each of way) {
      await press(each, 80);
      const next = (await look()).looked;
      arrows.set(`${at} ${each}`, next);
      at = next;
    }
  }
  return (await look()).looked === id;
};

const EVERY_MISSION_HOME = `save.raidProgress = ${WHOLE_HARBOUR}(p); const q = save.raidProgress;
  q.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } }; q.standingContractsBanked = 1;
  q.defeatedBosses = [...(q.defeatedBosses ?? []), 'vale-gym-koga']`;
const IN_EVERY_STATE = `p.errands = [...p.errands.filter((each) => !['oaks-parcel', 'medicine-bag'].includes(each.id)),
    { id: 'oaks-parcel', status: 'started', found: 0, lossesHeard: 0, told: true },
    { id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 1, told: true },
    { id: 'ships-log', status: 'started', found: 0, lossesHeard: 0, told: true }];
  save.stash.items['medicine-bag'] = 1`;

/** The page's clock in our hands: what is drawn by it and what the browser moves by itself, both on by as much. */
const HOLD_THE_CLOCK = `(() => {
  let at = performance.now();
  performance.now = () => at;
  window.__step = (ms) => {
    at += ms;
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
  // A new game.
  await reload();
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await reload();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${base}?.takeStarterForDriver?.('bulbasaur') === true`, 'a partner');
  await until(sceneIs('base'), 'the harbour');
  await sleep(1500);
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);

  if (!filming) {
    if (!phone && !before) check(!(await hint()).includes('[O] FAVOURS'), 'a new save’s yard does not name the key yet', await hint());
    await open();
    await shot('nobody-yet');
    if (!before) {
      const now = await look();
      check(now.people.length === 0 && now.does === 'Nobody has a favour to ask yet.', 'and nobody has asked anything of it', now.does);
      await fits('with nobody there');
    }
    await shut();
  }

  // Home from its first raid without her bag: the first mission is in hand. Opening it is what teaches the key.
  await save(`p.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }; p.firstContractExtracted = true;
    p.errands = [{ id: 'medicine-bag', status: 'started', found: 0, lossesHeard: 0, told: true }];
    p.keysLearned = (p.keysLearned ?? []).filter((key) => key !== 'favours')`);
  /** Steps about until the yard's own line is up, clear of the partner at heel, whose name is the line while it is faced. */
  const stepAbout = async () => {
    for (const step of ['ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight']) {
      if ((await hint()).includes('[O] FAVOURS')) return;
      await press(step, 400);
    }
  };
  if (!phone && !before && !filming) {
    await stepAbout();
    check((await hint()).includes('[O] FAVOURS'), 'home from its first raid, the yard names the key', await hint());
  }
  if (!filming) {
    await open();
    await shot('the-first');
    if (!before) {
      const now = await look();
      check(now.people.length === 1 && now.people[0].standing === 'in-hand' && now.looked === 'medicine-bag' && now.cursor === 'medicine-bag', 'JOY is there, and nobody else', JSON.stringify(now));
      check(now.pin === 'MILLBROOK' && now.squares === 2 && now.gives === 'LEFTOVERS', 'it shows where her bag lies, the squares it takes, and what she gives', `${now.pin}, ${now.squares}, ${now.gives}`);
      await fits('with JOY there');
    }
    await shut();
    check(!(await page.evaluate(UP)), phone ? 'the X puts it away' : 'O puts it away');
    if (!phone && !before) {
      await stepAbout();
      check(!(await hint()).includes('[O] FAVOURS'), 'and the yard stops naming the key once it has been used', await hint());
    }
  }

  // Every mission home, the cloud gone and Koga beaten: the favours left are the yard's own two.
  await save(EVERY_MISSION_HOME);
  if (!filming) {
    await open();
    await shot('two-want-a-word');
    if (!before) {
      let now = await look();
      const asking = now.people.filter((one) => one.standing !== 'done');
      check(asking.map((one) => `${one.id} ${one.standing}`).join() === 'ships-log ask,gold-teeth ask', 'the captain and the Warden want a word', JSON.stringify(asking));
      check(now.people.length > 10, 'with everybody already helped round them', `${now.people.length} in all`);
      check(/Wants a word/.test(now.does) && now.pin.length > 0 && !/LOG|TEETH/i.test(now.name + now.does), 'and it never names a favour nobody has asked yet', `${now.name}: ${now.does}`);
      await fits('with everybody there');
      const faults = [];
      for (const { id } of now.people) {
        if (!(await lookAt(id))) faults.push(`${id} is not to be looked at`);
        now = await look();
        const { faults: cut } = await page.evaluate(FITS);
        faults.push(...cut.map((fault) => `${id}: ${fault}`));
      }
      check(faults.length === 0, `every one of them is looked at by ${phone ? 'finger' : 'the arrows'}, and said whole`, faults.join('; '));
      await lookAt('bolthole-key');
      now = await look();
      check(now.does === 'THE POLICEMAN has it back.' && now.gives === 'THE BOLTHOLE', 'somebody helped has their thing back, and what they gave is there', `${now.does} ${now.gives}`);
      await shot('somebody-helped');
      // One that comes with money: what else they gave is in its usual place.
      await lookAt('library-book');
      await shot('money-as-well');
    }
    await shut();
  }

  // A favour in every state: one to hand over, two still out there, and the rest done.
  await save(IN_EVERY_STATE);
  if (filming) {
    await page.evaluate(HOLD_THE_CLOCK);
    await open();
    await run(1400);
    const next = async (id, key) => (phone ? tap(`[data-favour="${id}"]`, 40) : press(key, 40));
    await next('oaks-parcel', 'ArrowRight');
    await run(700);
    await next('ships-log', 'ArrowRight');
    await run(700);
    await next('bolthole-key', 'ArrowRight');
    await run(700);
  } else {
    await open();
    await shot('every-state');
    if (!before) {
      let now = await look();
      check(now.people.slice(0, 3).map((one) => `${one.id} ${one.standing}`).join() === 'medicine-bag home,oaks-parcel in-hand,ships-log in-hand', 'whoever you have something for is first, then who is waiting', JSON.stringify(now.people.slice(0, 4)));
      check(now.looked === 'medicine-bag' && now.does.startsWith('You have it!') && /POK.MON CENTER/.test(now.pin), 'and it says you have it, and where she is', now.does);
      await fits('with a favour in every state');
      await lookAt('oaks-parcel');
      now = await look();
      check(now.pin === 'HIGH MOOR' && now.squares > 0 && now.gives === '5 POKé BALLS', 'one in hand says where it lies', `${now.pin}, ${now.squares}, ${now.gives}`);
      await shot('one-in-hand');
    }
    if (phone) await shut();
    else await press('Escape', 600);
    check(!(await page.evaluate(UP)) && (await page.evaluate(sceneIs('base'))), `${phone ? 'the X' : 'ESC'} puts it away, back in the harbour`);
  }
} finally {
  await page.close();
  await browser.close();
}
if (failed) process.exit(1);
