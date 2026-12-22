// A fifth move, and which of the four to forget for it (`ui/MoveChooserOverlay.ts`):
// the first there can be, a PIKACHU at Lv 11 with QUICK ATTACK, won in a real
// fight on a raid. Photographs it and plays it by keys on a laptop,
// or by finger on a phone:
//
//   - whatever is pressed on through a fight's lines answers nothing;
//   - looking at a move has the POKéMON throw it;
//   - a press on an old move changes places with the new one, a press on
//     another changes its mind, and only the second press on the same one
//     forgets it;
//   - ESC puts it back, goes back to the new one, and then says no.
//
// `--machine` is a disc read in the raid's own bag instead of a level.
// `--before` only photographs a build from before 22 Dec 2026, a page of rows.
// `--moves` films it instead, 40ms to a picture on a clock of its own: the new
// one shown, an old one shown, the two changed about, and 1, 2, and... poof.
//
//   node tools/playtest/learnAMove.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait|small|landscape] [--machine] [--before | --moves]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = DEVICES[option('device')];
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const machine = args.includes('--machine');
const before = args.includes('--before');
const filming = args.includes('--moves');
mkdirSync(out, { recursive: true });

const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
if (filming) url.searchParams.set('menumotion', '1');
const SLOW_MS = 60_000;
const DISC = 'tm13-ice-beam';
const browser = await launchBrowser({ window: { width, height } });
const page = await browser.openPage('about:blank');
const world = `${GAME}.scene.getScene('world')`;
const battle = `${GAME}.scene.getScene('battle')`;
const ASKS = `Boolean(document.querySelector('[data-forget]'))`;

const press = async (code, settle = 350) => {
  await page.tap(code, 60);
  await sleep(settle);
};
const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: SLOW_MS });
const click = async (text) => {
  await until(
    `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
    `button ${text}`,
  );
  await sleep(350);
};
const tap = async (selector, settle = 450) => {
  const at = await centreOf(page, selector);
  if (!at) throw new Error(`nothing to tap at ${selector}`);
  await touchTap(page, at[0], at[1]);
  await sleep(settle);
};
const byFinger = () => page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
const thumbOnOk = async () => {
  await byFinger();
  await sleep(60);
  if (await centreOf(page, '[data-key="Space"]')) await tap('[data-key="Space"]', 260);
  else await press('Space', 260);
};
let shots = 0;
const shot = async (name) => {
  shots += 1;
  await page.screenshot(`${out}/${String(shots).padStart(filming ? 3 : 2, '0')}-${name}.png`);
};
let failed = false;
const check = (ok, what, detail = '') => {
  failed ||= !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? ` - ${detail}` : ''}`);
};
const who = machine ? 'seel' : 'pikachu';
const moves = () => page.evaluate(`${world}.party.pokemon.find((p) => p.base.id === '${who}').moves.map((m) => m.base.name).join(', ')`);

const LOOK = `(() => {
  const at = (el) => (el?.dataset.forget === undefined ? 'new' : Number(el.dataset.forget));
  const all = [...document.querySelectorAll('.learn-move')];
  return {
    up: all.length === 5,
    looked: at(document.querySelector('.learn-move.is-looked-at')),
    cursor: document.activeElement?.closest('.learn-move') ? at(document.activeElement) : null,
    changed: all.filter((el) => el.classList.contains('is-new') && el.dataset.forget !== undefined).map(at)[0] ?? null,
    names: all.map((el) => el.innerText.trim()),
    foot: document.querySelector('.learn-room .kit-said')?.innerText.replace(/\\s+/g, ' ') ?? '',
    presses: [...document.querySelectorAll('.learn-room [data-hand]')].map((el) => el.dataset.hand).join(','),
  };
})()`;
const look = () => page.evaluate(LOOK);
const spot = (index) => `[data-forget="${index}"]`;

/** Everything on the glass, with room for a fingertip, its words whole and no smaller than FULL REPORT's. */
const FITS = `(() => {
  const faults = [];
  const boxOf = (el) => el.getBoundingClientRect();
  for (const el of document.querySelectorAll('.learn-move, .learn-move > span, .learn-room [data-hand], .learn-who, .learn-room .kit-said')) {
    const box = boxOf(el);
    const name = el.className || el.textContent;
    if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) faults.push(name + ' is off the glass');
    if (${Boolean(phone)} && el.matches('button') && Math.min(box.width, box.height) < 43.5) faults.push(name + ' is ' + Math.round(box.width) + 'x' + Math.round(box.height));
  }
  for (const el of document.querySelectorAll('.learn-room .kit-does, .learn-room .kit-name')) {
    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) faults.push('cut off: ' + el.innerText);
  }
  const presses = [...document.querySelectorAll('.learn-room [data-hand]')].map(boxOf);
  if (presses.some((a, at) => presses.slice(at + 1).some((b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5))) faults.push('one button is over another');
  return { faults, letters: getComputedStyle(document.querySelector('.learn-room .kit-does')).fontSize };
})()`;
const fits = async (when) => {
  const { faults, letters } = await page.evaluate(FITS);
  check(faults.length === 0, `${when}, all of it is on the glass and whole`, [...faults, `letters ${letters}`].join('; '));
};

/** Looks at one of them: a finger's tap, or the arrows till the cursor is there. */
const lookAt = async (index) => {
  if (phone) {
    await tap(index === 'new' ? '[data-incoming]' : spot(index));
    return;
  }
  // Up to the new one from anywhere, and from there.
  for (const key of ['ArrowUp', 'ArrowUp', ...{ new: [], 0: ['ArrowLeft'], 1: ['ArrowRight'], 2: ['ArrowLeft', 'ArrowDown'], 3: ['ArrowRight', 'ArrowDown'] }[index]]) {
    await press(key, 300);
  }
};
/** The big button along the foot, by finger or by key. */
const big = async (deed) => (phone ? tap(`[data-hand="${deed}"]`, 600) : press('Enter', 600));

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

async function film() {
  const STEP_MS = 40;
  const run = async (ms) => {
    for (let at = 0; at < ms; at += STEP_MS) {
      await page.evaluate(`window.__step(${STEP_MS})`);
      await shot('film');
    }
  };
  const go = async (key, selector) => {
    if (phone) await tap(selector, 60);
    else await press(key, 60);
  };
  await page.evaluate(HOLD_THE_CLOCK);
  await run(1200);
  await go('ArrowLeft', spot(0));
  await run(1200);
  if (!phone) await press('ArrowRight', 60);
  await go('ArrowRight', spot(1));
  await run(1000);
  await go('Enter', '[data-hand="swap"]');
  await run(1200);
  await go('Enter', '[data-hand="forget"]');
  await run(1200);
}

/** The question as it is now, all the way to the answer. */
async function answer() {
  const had = await moves();
  let now = await look();
  check(now.up && now.looked === 'new', 'it opens on the new one, with the four round them', now.foot);
  check(now.presses === 'decline', 'and the one button there is the no', now.presses);
  await fits('as it opens');

  if (!phone) {
    // Hurrying past the lines of the fight, and then as slowly as anybody reads: neither is an answer.
    for (const [presses, apart] of [[8, 120], [4, 700]]) {
      for (let index = 0; index < presses; index += 1) await press('Space', apart);
      now = await look();
      check(now.up && now.changed === null && (await moves()) === had, `${presses} presses ${apart}ms apart answer nothing`, now.foot);
    }
    const seen = [];
    for (const key of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) {
      await press(key, 260);
      seen.push((await look()).looked);
    }
    check(seen.join(' ') === '0 2 3 1 new', 'the arrows go round them the way they point', seen.join(' '));
  }
  for (const index of [0, 1, 2, 3]) {
    await lookAt(index);
    now = await look();
    check(now.looked === index && now.presses === 'swap', `move ${index} is looked at, and may be swapped`, now.foot);
    await fits(`looking at ${now.names[index]}`);
  }
  await lookAt(1);
  await shot('looks-at-an-old-one');
  await big('swap');
  now = await look();
  check(now.changed === 1 && now.presses === 'forget,back' && (await moves()) === had, 'the first press only changes the two about', now.foot);
  await fits('with two changed about');
  await shot('changed-about');

  await lookAt(2);
  now = await look();
  check(now.changed === null && now.looked === 2, 'looking at another puts them back');
  if (phone) {
    await tap(spot(2));
    now = await look();
    check(now.changed === 2, 'a second tap on one swaps it');
    await tap(spot(2));
    check((await look()).changed === null && (await moves()) === had, 'and a third puts it back: a tap never forgets');
    await lookAt(1);
    await big('swap');
  } else {
    await big('swap');
    await press('Escape', 500);
    now = await look();
    check(now.changed === null && now.looked === 2 && now.up, 'ESC puts them back');
    await press('Escape', 500);
    now = await look();
    check(now.looked === 'new' && now.up, 'and ESC again goes back to the new one', now.foot);
    await lookAt(1);
    await big('swap');
  }
  now = await look();
  check(now.changed === 1, 'changed about again', now.foot);
  await big('forget');
  await until(`!(${ASKS})`, 'the question to go');
  await sleep(700);
  await shot('forgotten');
  const has = await moves();
  const [wanted, gone] = machine ? ['Ice Beam', had.split(', ')[1]] : ['Quick Attack', had.split(', ')[1]];
  check(has.includes(wanted) && !has.includes(gone), `${gone} is forgotten for ${wanted}, in its own place`, has);
  check(has.split(', ')[1] === wanted, 'and the other three are where they were', has);
}

try {
  if (phone) await emulateDevice(page, phone);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await deploy(page, url.href, {
    press: (code) => press(code, 220),
    click,
    until,
    wait: sleep,
    starter: 'Charmander',
    level: '12',
    team: machine ? ['seel:24'] : ['pikachu:10'],
    ...(machine ? {} : { lead: 'pikachu' }),
    stash: ['potion:2', ...(machine ? [`${DISC}:1`] : [])],
    pack: ['potion:2', ...(machine ? [`${DISC}:1`] : [])],
  });
  await until(sceneIs('world'), 'the raid');
  await sleep(1500);
  for (let box = 0; box < 20 && (await page.evaluate(`${world}.dialogBox.visible`)); box += 1) await press('Space', 500);
  console.log(`knows: ${await moves()}`);
  if (phone) await byFinger();

  if (machine) {
    await press('KeyB');
    await until(`document.querySelectorAll('.menu-overlay').length > 0`, 'the bag');
    await page.evaluate(`document.querySelector('[data-item=${JSON.stringify(DISC)}]').click()`);
    await until(`Boolean(document.querySelector('[data-pupil]'))`, 'who to teach');
    await sleep(300);
    await page.evaluate(`[...document.querySelectorAll('[data-pupil]')].find((b) => /seel/i.test(b.innerText)).click()`);
    if (phone) await byFinger();
    await sleep(700);
    await page.evaluate(`document.querySelector('[data-teach]').click()`);
  } else {
    // A fight away from the next level, and the fight.
    // PIKACHU's level is the cube of itself in experience, as most of Kanto's is.
    await page.evaluate(`${world}.party.pokemon[0].experience = 11 ** 3 - 2`);
    await page.evaluate(`void ${world}.transitionToBattle({ wild: { speciesId: 'caterpie', level: 3 }, teachingBattle: false })`);
    await until(sceneIs('battle'), 'the fight');
    for (let guard = 0; guard < 160 && !(await page.evaluate(ASKS)); guard += 1) {
      const at = await page.evaluate(`(() => { const b = ${battle}; return { mode: b.mode, selected: b.commandTexts?.[b.selectedCommand]?.text ?? '' }; })()`);
      if (at.mode === 'main' && !at.selected.includes('FIGHT')) await press(guard % 2 ? 'ArrowLeft' : 'ArrowUp', 200);
      // On a phone the lines are gone past with a thumb on OK, as its own player does.
      else if (phone && at.mode !== 'main' && at.mode !== 'moves') await thumbOnOk();
      else await press('Space', 260);
    }
  }
  await until(ASKS, 'which move to forget');
  // Past the beat it takes no press in, and whatever arrived has.
  await sleep(1000);
  await shot('asks');
  if (before) {
    await page.evaluate(`document.querySelector('[data-forget="1"]').click()`);
    await sleep(400);
    await shot('marked');
    await page.evaluate(`document.querySelector('[data-forget-confirm]').click()`);
    await sleep(600);
    await shot('after');
  } else if (filming) {
    await film();
  } else {
    await answer();
  }
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
