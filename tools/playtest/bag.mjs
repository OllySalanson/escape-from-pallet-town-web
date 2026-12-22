// BAG in THE RAID ARENA's kit room: the pack hung open, the chest under it, and
// one press to put a thing in or back (`src/game/scenes/ThingsScene.ts`).
//
//   node tools/playtest/bag.mjs <test-mode build url> <out-dir> [after|before]
//        [--at=third,twentieth,rich] [--sizes=1280x720,portrait,small] [--flight]
//
// `--at` is the save it is stood at with (`hallScreens.mjs`), `rich` being one
// with more in the chest than it shows at once. `--sizes` is a window, or a
// phone of `phone.mjs`, which is then played by touch alone. `--flight` films a
// thing going in, a picture a frame; the build is asked with ?menumotion for
// it. `before` photographs what the rack opened on an older build, and holds
// nothing.
//
// It opens it, and then: everything a finger can press is a fingertip big and
// on the screen; nothing on it is cut off; the cursor starts on something that
// can go in, with where it would lie drawn pale in the bag; one press puts it
// there, writes it down and moves nothing else; the next press on it in the bag
// brings it back to its own place; the arrows never leave the things; a full
// bag says so and changes nothing; the chest turns its pages; another pack is
// put on with one press; TEAM and RESCUE are a press away; what was packed is
// there after a reload; and what never leaves home is in THE CHEST and not at
// the bag. Exits 1 on any failure, with a picture of each step.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { FINGERTIP, SAVES, standInTheHall } from './hallScreens.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'bag-shots', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const stages = (option('at') ?? 'third,twentieth,rich').split(',');
const sizes = (option('sizes') ?? '1280x720,portrait,small').split(',');
const flight = args.includes('--flight');
mkdirSync(out, { recursive: true });

const CHESTS = {
  third: { potion: 4, 'poke-ball': 8, antidote: 2, 'oran-berry': 3, satchel: 1 },
  twentieth: {
    potion: 7, 'super-potion': 3, 'poke-ball': 16, 'great-ball': 4, antidote: 3, 'oran-berry': 5, 'cheri-berry': 2, repel: 2,
    'tm28-dig': 1, 'fire-stone': 1, leftovers: 1, charcoal: 1, satchel: 1, 'raid-pack': 1, 'cable-coil': 2, 'linen-roll': 3, 'old-rod': 1,
  },
  rich: {
    potion: 20, 'super-potion': 9, 'poke-ball': 30, 'great-ball': 12, antidote: 5, 'oran-berry': 9, 'sitrus-berry': 4, 'pecha-berry': 2,
    'cheri-berry': 2, 'rawst-berry': 2, 'chesto-berry': 1, 'aspear-berry': 1, repel: 4, lockpick: 2, pickaxe: 1, 'old-rod': 1, 'good-rod': 1,
    'tm09-bullet-seed': 1, 'tm13-ice-beam': 1, 'tm28-dig': 2, 'tm39-rock-tomb': 1, 'fire-stone': 1, 'water-stone': 1, 'moon-stone': 2,
    leftovers: 1, 'focus-band': 1, 'quick-claw': 1, charcoal: 1, 'raid-pack': 1, 'hauler-frame': 1,
  },
};

const faults = [];
const browser = await launchBrowser({ window: { width: 1280, height: 720 } });
try {
  for (const stage of stages) {
    for (const size of sizes) {
      await play(stage, size).catch((error) => {
        console.log(`FAIL ${stage}-${size}: ${error.message}`);
        faults.push(`${stage}-${size}: ${error.message}`);
      });
    }
  }
} finally {
  await browser.close();
}
console.log(faults.length === 0 ? 'all as it should be' : `${faults.length} faults:\n${faults.join('\n')}`);
process.exitCode = faults.length === 0 || before ? 0 : 1;

async function play(stage, size) {
  const asked = flight ? `${url}${url.includes('?') ? '&' : '?'}menumotion` : url;
  const hall = await standInTheHall(browser, { url: asked, out, stage: SAVES[stage] ? stage : 'twentieth', size, faults, items: CHESTS[stage], name: stage });
  const { page, phone, frames, wait, shot, until, key, check, press, toTheStation } = hall;
  // A driver's key takes a phone out of touch play, and a finger on the pad's own BAG puts it back.
  const openIt = async () => {
    if (!phone) {
      await key('KeyB');
      return;
    }
    const chipAt = () => page.evaluate(`(() => { const el = [...document.querySelectorAll('.touch-pad [data-key="KeyB"]')].find((each) => each.offsetParent !== null); const r = el?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
    // The pad lays itself out again as a screen gives the phone back: pressed once it has come to rest.
    let chip = null;
    for (let still = 0, guard = 0; still < 3 && guard < 40; guard += 1) {
      const now = await chipAt();
      still = now && String(now) === String(chip) ? still + 1 : 0;
      chip = now;
      await page.evaluate('new Promise((done) => setTimeout(done, 80))');
      await frames(1);
    }
    if (!chip) throw new Error('no BAG on the pad');
    await press(...chip);
    await frames(3);
  };
  await openIt();
  if (before) {
    await until(sceneIs('things'), 'the old screen');
    await wait(900);
    await shot('2-opened');
    return;
  }
  const settled = `Boolean(document.querySelector('.bag-room .bag-chest .px-grid-block'))`;
  await until(settled, 'BAG');
  await page.evaluate('new Promise((done) => setTimeout(done, 450))');
  await wait(300);
  await shot('2-opened');

  /** What is on the screen, read off the glass. */
  const seen = () =>
    page.evaluate(`(() => {
      const root = document.querySelector('.is-bag');
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; };
      const things = (owner) => [...root.querySelectorAll('[data-grid-owner="' + owner + '"][data-grid-piece]')].map((el) => ({ key: el.dataset.gridPiece, ...box(el), gone: el.classList.contains('is-gone'), safe: el.classList.contains('is-safe'), count: el.querySelector('b')?.textContent ?? '' }));
      return {
        chest: things('stash'), bag: things('pack'),
        focus: document.activeElement?.dataset?.gridPiece ?? document.activeElement?.className ?? null,
        name: root.querySelector('.bag-name')?.textContent ?? null,
        does: root.querySelector('.bag-does')?.textContent ?? null,
        press: [...root.querySelectorAll('.bag-press')].map((el) => ({ deed: el.dataset.hand ?? null, says: el.textContent.trim(), ...box(el) })),
        pale: [...root.querySelectorAll('.bag-pale')].map(box),
        presses: [...root.querySelectorAll('button')].map((el) => ({ on: el.className + ' ' + (el.dataset.gridPiece ?? ''), ...box(el) })),
        cut: [...root.querySelectorAll('.bag-sign, .bag-board span, .bag-press span, .bag-name')].filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0).map((el) => el.textContent),
        does2: (() => { const el = root.querySelector('.bag-does'); return el ? el.scrollHeight - el.clientHeight : 0; })(),
        more: Boolean(root.querySelector('[data-chest-page]')),
        wide: innerWidth, high: innerHeight,
      };
    })()`);
  const kept = () => page.evaluate(`(() => { const p = JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress; return JSON.stringify({ pack: [p.lastPackChosen, p.packLeftOut, p.packFilled], worn: p.packWorn ?? null }); })()`);
  const middle = ({ x, y, wide, tall }) => [x + wide / 2, y + tall / 2];
  const fits = (at, when) => {
    const off = at.presses.filter(({ x, y, wide, tall }) => x < -1 || y < -1 || x + wide > at.wide + 1 || y + tall > at.high + 1);
    check(off.length === 0, `${when}: everything to press is on the screen${off.length ? `: not ${off.map(({ on }) => on)}` : ''}`);
    check(at.cut.length === 0, `${when}: no word is cut off${at.cut.length ? `: ${at.cut}` : ''}`);
    check(at.does2 <= 1, `${when}: what it does is all there (${at.does})`);
    if (phone) {
      const small = at.presses.filter(({ wide, tall }) => Math.min(wide, tall) < FINGERTIP - 0.5);
      check(small.length === 0, `${when}: and a fingertip big${small.length ? `: not ${small.map(({ on, wide, tall }) => `${on} ${Math.round(wide)}x${Math.round(tall)}`)}` : ''}`);
    }
  };
  /** One press on a thing: on it and then its button with a finger, and the arrows and ENTER at a keyboard. */
  const pressOn = async (thing, deed) => {
    if (phone) {
      await press(...middle(thing));
      const button = (await seen()).press.find((each) => each.deed === deed);
      if (!button) return false;
      await press(...middle(button));
    } else {
      await page.evaluate(`document.querySelector('[data-grid-piece="${thing.key}"]')?.focus()`);
      await key('Enter');
    }
    await page.evaluate('new Promise((done) => setTimeout(done, 380))');
    await frames(2);
    return true;
  };

  let now = await seen();
  console.log(`     ${now.chest.length} in the chest, ${now.bag.length} in the bag; ${now.name}: ${now.does} [${now.press.map(({ says }) => says)}]`);
  fits(now, 'opened');
  check(now.focus?.startsWith('cargo:') === true && !now.chest.find(({ key: at }) => at === now.focus)?.gone, `the cursor starts on something that can go in (${now.focus})`);

  // One in, and nothing else moves.
  const item = now.chest.find((each) => each.key === 'cargo:poke-ball');
  if (flight) {
    await page.evaluate(`document.querySelector('[data-grid-piece="cargo:poke-ball"]')?.focus()`);
    await frames(1);
    await page.screenshot(`${out}/${stage}-${size}-flight-00.png`);
    // The flight is the page's own clock: it is stopped and set to each step.
    await page.keyDown('Enter');
    await page.evaluate(`document.getAnimations().forEach((each) => each.pause())`);
    for (let at = 1; at <= 9; at += 1) {
      await page.evaluate(`document.getAnimations().forEach((each) => { if (each.effect?.target?.classList?.contains('bag-flying')) each.currentTime = ${at} * 26; })`);
      await page.screenshot(`${out}/${stage}-${size}-flight-0${at}.png`);
    }
    await page.evaluate(`document.getAnimations().forEach((each) => { try { each.finish(); } catch { each.play(); } })`);
    await page.keyUp('Enter');
    return;
  }
  const was = now;
  const wasKept = await kept();
  await page.evaluate(`document.querySelector('[data-grid-piece="cargo:poke-ball"]')?.focus()`);
  await frames(2);
  now = await seen();
  check(now.pale.length === 1, 'where it would lie is drawn pale in the bag');
  const landing = now.pale[0];
  await shot('3-chosen');
  await pressOn(item, 'pack');
  await shot('4-put-in');
  now = await seen();
  const added = now.bag.filter((each) => !was.bag.some((one) => one.key === each.key));
  check(added.length === 1 && landing && Math.abs(added[0].x - landing.x) < 2 && Math.abs(added[0].y - landing.y) < 2, `it lies where it was shown (${added.map(({ key: at }) => at)})`);
  check(was.bag.every((each) => now.bag.some((one) => one.key === each.key && one.x === each.x && one.y === each.y)), 'nothing already in moved');
  check(was.chest.every((each) => now.chest.some((one) => one.key === each.key && one.x === each.x && one.y === each.y)), 'and nor did the chest');
  check((await kept()) !== wasKept, 'and it is written down');
  // And back.
  const back = added[0] ?? now.bag[0];
  await pressOn(back, 'out');
  await shot('5-put-back');
  now = await seen();
  check(now.bag.length === was.bag.length && now.chest.find(({ key: at }) => at === item.key)?.count === item.count, 'the next press puts it back in its place');

  if (!phone) {
    // Round every arrow: the cursor stays on the things.
    let strayed = null;
    for (const code of ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowDown']) {
      await key(code);
      const { focus } = await seen();
      if (!/^(cargo|item):/.test(focus ?? '') && !/bag-more/.test(focus ?? '')) strayed ??= `${code} to ${focus}`;
    }
    check(strayed === null, `the arrows never leave the things${strayed ? `: ${strayed}` : ''}`);
  }

  // Another pack, on with one press.
  const packs = (await seen()).chest.filter((each) => !each.gone && /^cargo:(satchel|raid-pack|ranger-pack|hauler-frame)$/.test(each.key));
  const other = packs[0];
  if (other) {
    await pressOn(other, 'pack');
    await shot('6-another-pack');
    now = await seen();
    fits(now, 'another pack on');
    check(now.chest.find(({ key: at }) => at === other.key)?.gone === true && (await kept()).includes(`"worn":"${other.key.slice(6)}"`), `another pack is put on with one press (${other.key.slice(6)})`);
  } else if (!now.more) {
    check(false, `there is another pack to put on (${(await seen()).chest.map(({ key: at }) => at)})`);
  }

  // Filled to the brim.
  const fill = ['cargo:potion', 'cargo:super-potion', 'cargo:poke-ball', 'cargo:great-ball', 'cargo:oran-berry', 'cargo:antidote'];
  let full = false;
  for (let turn = 0; turn < 40 && !full; turn += 1) {
    const at = await seen();
    const next = fill.map((each) => at.chest.find((one) => one.key === each && !one.gone)).find(Boolean);
    if (!next) break;
    await pressOn(next, 'pack');
    const after = await seen();
    full = after.press.some(({ says }) => /BAG FULL/i.test(says));
  }
  await shot('7-full');
  now = await seen();
  fits(now, 'full');
  if (full) {
    const held = now.bag.length;
    if (!phone) {
      await key('Enter');
      await frames(4);
    }
    check((await seen()).bag.length === held, 'a full bag says so and changes nothing');
  } else {
    console.log('     (it all went in)');
  }

  if (now.more) {
    const first = now.chest.map(({ key: at }) => at).join();
    const arrow = now.presses.find(({ on }) => on.startsWith('bag-more'));
    await press(...middle(arrow));
    await frames(2);
    await shot('8-the-next-page');
    now = await seen();
    fits(now, 'the next page');
    check(now.chest.map(({ key: at }) => at).join() !== first, 'the chest turns its page');
  }

  // Over to the other two.
  const packed = (await seen()).bag.map(({ key: at }) => at).join();
  const board = async (selector) => press(...middle(await page.evaluate(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; })()`)));
  await board('[data-team-open]');
  await until(sceneIs('chest-pokemon'), 'TEAM');
  await wait(300);
  if (phone) await board('[data-close]');
  else await key('Escape');
  await until(`!${sceneIs('chest-pokemon')}`, 'the hall again');
  await wait(300);
  await openIt();
  await until(settled, 'BAG again');
  await board('[data-rescue-open]');
  await until(`Boolean(${GAME}.scene.getScene('base').rescue?.describeForTest()?.ready)`, 'RESCUE');
  await wait(300);
  await shot('9-rescue');
  check(true, 'TEAM and RESCUE are a press away');

  await toTheStation();
  await openIt();
  await until(settled, 'BAG after a reload');
  now = await seen();
  check(now.bag.map(({ key: at }) => at).join() === packed, 'and what was packed is there after a reload');

  // What never leaves home is at THE CHEST alone.
  const stays = Object.keys(CHESTS[stage]).filter((itemId) => ['cable-coil', 'linen-roll'].includes(itemId));
  check(!now.chest.some(({ key: at }) => stays.includes(at.slice(6))), 'nothing that stays home is at the bag');
  if (stays.length > 0) {
    await page.evaluate(`(${GAME}.scene.getScene('things').close(), 0)`);
    await until(`!${sceneIs('things')}`, 'the hall');
    await wait(300);
    await page.evaluate(`(${GAME}.scene.getScene('base').openThings(true), 0)`);
    await until(settled, 'THE CHEST');
    await wait(300);
    while (!(await seen()).chest.some(({ key: at }) => at === `cargo:${stays[0]}`)) {
      await press(...middle((await seen()).presses.find(({ on }) => on.startsWith('bag-more'))));
      await frames(2);
    }
    const home = (await seen()).chest.find(({ key: at }) => at === `cargo:${stays[0]}`);
    if (phone) await press(...middle(home));
    else await page.evaluate(`document.querySelector('[data-grid-piece="${home.key}"]').focus()`);
    await frames(2);
    await shot('10-the-chest-at-home');
    now = await seen();
    fits(now, 'the chest at home');
    check(now.press.length === 0 && Boolean(now.does), `what stays home says where it is used, and has no press (${now.name}: ${now.does})`);
  }
}
