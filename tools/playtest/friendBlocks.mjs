// RAID WITH A FRIEND (`ui/FriendRoomPage.ts`), played by the two it is for: SAM
// at a laptop walks up to the board and makes a room, waits in it with their
// own Pokemon to play with, and JO, on a phone, types the code and runs in. Two
// tabs of one browser on the local stand-in (`?harbour=local`), so not one
// message reaches the live project, and a save each, as two people have.
//
// Fails loudly when a room says that nobody is in it, when its big button is not
// LET'S GO (what one press of it does is `friendOk.mjs`'s), when a wrong code stays in the way of the right one, when
// a hop is not seen on the other screen, when LET'S GO does not come to the rail,
// when somebody who has jumped leaves no hole behind them, or when anything is
// off the glass, cut off or too small for a finger. Photographs each.
//
// `--before` photographs the same moments in a build from before 23 Dec 2026,
// when it was a page of rows. `--moves` films the two screens side by side
// instead, 40ms to a picture on a clock of its own.
//
//   node tools/playtest/friendBlocks.mjs <test-mode build url> <out dir>
//     [--window=WxH] [--device=portrait|small|landscape] [--names=SAM,JO] [--before | --moves]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { FRIEND_ROOM_CODE, FRIEND_ROOM_UP, GAME, SAVE_KEY, WHOLE_HARBOUR, goOver, openFriendRoom, sceneIs, walkIntoBase } from './deploy.mjs';
import { nameTab } from './friendTabs.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [given = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const device = DEVICES[option('device') ?? 'small'];
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
const [samsName, josName] = (option('names') ?? 'SAM,JO').split(',');
const before = args.includes('--before');
const filming = args.includes('--moves');
mkdirSync(out, { recursive: true });

const url = new URL(given);
url.searchParams.set('testmode', 'pixels');
url.searchParams.set('harbour', 'local');
if (filming) url.searchParams.set('menumotion', '1');
/** How long a cold page or one step may take on a loaded machine, whose watchdog can pause a browser ten seconds at a time. */
const SLOW_MS = 60_000;
const base = `${GAME}.scene.getScene('base')`;
const JO_LOOKS = { head: 'hiker-hat', top: 'plain-tee', legs: 'plain-trousers', body: 'hiker-gear' };
let failed = false;
const check = (ok, what, detail = '') => {
  failed ||= !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? ` - ${detail}` : ''}`);
};
let shots = 0;
const shot = async (tab, name) => {
  shots += 1;
  await tab.page.screenshot(`${out}/${String(shots).padStart(2, '0')}-${name}.png`);
};

/** A save each: everything the game stores goes under the tab's own name, so the two are two people and not one in two windows. */
const ownSave = (name) => `(() => {
  const mine = (key) => (String(key).startsWith('escape-from-pallet-town.') ? '${name}/' + key : key);
  for (const each of ['getItem', 'setItem', 'removeItem']) {
    const was = Storage.prototype[each];
    Storage.prototype[each] = function (key, ...rest) { return was.call(this, this === window.localStorage ? mine(key) : key, ...rest); };
  }
})();${nameTab(name)}`;

const browser = await launchBrowser({ window: { width, height } });
const until = (tab, expression, what) => tab.page.waitFor(expression, { what: `${tab.name}: ${what}`, timeoutMs: SLOW_MS });
const press = async (tab, code, wait = 250) => {
  await tab.page.tap(code, 60);
  await sleep(wait);
};
/** Fingers and not keys from here: a key pressed on a phone's page takes it out of touch play. */
const byHand = async (tab) => {
  await tab.page.evaluate(`(window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })), true)`);
  await sleep(300);
};
const tap = async (tab, selector, wait = 300) => {
  const at = await centreOf(tab.page, selector);
  if (!at) throw new Error(`${tab.name}: nothing to tap at ${selector}`);
  await touchTap(tab.page, at[0], at[1]);
  await sleep(wait);
};
const types = async (tab, text) => {
  for (const letter of text) {
    if (tab.phone) {
      await tab.page.send('Input.insertText', { text: letter.toLowerCase() });
    } else {
      await tab.page.tap(`Key${letter}`, 30);
    }
    await sleep(90);
  }
};

const tabs = [];
/** Somebody with a game of their own, stood in THE RAID ARENA's hall. */
async function comesToTheHall(name, starter, looks, phone) {
  const page = await browser.openPage('about:blank', { init: ownSave(name) });
  const tab = { name, page, phone };
  tabs.push(tab);
  // Neither tab is behind the other: the one that is not looked at plays on.
  await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  if (phone) await emulateDevice(page, device);
  const load = async () => {
    await page.send('Page.navigate', { url: url.href });
    await until(tab, sceneIs('title'), 'the title');
    await sleep(800);
    await press(tab, 'Space');
    await until(tab, sceneIs('base'), 'the harbour');
  };
  await load();
  await until(tab, `${base}?.takeStarterForDriver?.('${starter}') === true`, 'a partner');
  await sleep(1500);
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 6, extracted: 6, wiped: 0 } }; save.raidProgress.firstContractExtracted = true;
    ${looks ? `save.raidProgress.look = ${JSON.stringify(looks)}; save.raidProgress.wardrobe = ['hiker-hat', 'hiker-gear'];` : ''}
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await load();
  await sleep(2500);
  await walkIntoBase(page, 'raid-arena', { hallOnly: true, press: (code) => press(tab, code, 60) });
  await sleep(600);
  return tab;
}

/** Opens it from the board: SAM on foot and by SPACE, JO by the same press once their hands are back on the glass. */
async function opens(tab) {
  if (before) {
    if (tab.phone) await byHand(tab);
    await tab.page.evaluate(`(${base}.openHub({ savedGame: ${base}.savedGame, view: 'friend', from: 'raid-arena', at: { ...${base}.currentTile } }), true)`);
    await until(tab, `document.querySelector('.friend-layout') !== null`, 'the page');
  } else if (tab.phone) {
    await byHand(tab);
    await tab.page.evaluate(`(${base}.askAtTheFriendBoard(), true)`);
    await until(tab, FRIEND_ROOM_UP, 'the friend room');
  } else {
    await openFriendRoom(tab.page, { press: (code) => press(tab, code, 60) });
  }
  await sleep(filming ? 0 : 600);
}

/** What a screen has on it: the letters, who is where, what the buttons are and what is said. */
const LOOK = `(() => {
  const plain = (el) => (el?.innerText ?? '').replace(/\\s+/g, ' ').trim();
  const box = (el) => { const { left, top, right, bottom } = el.getBoundingClientRect(); return { left, top, right, bottom }; };
  const blocks = [...document.querySelectorAll('.friend-room .friend-block')].map((el) => ({ letter: plain(el.querySelector('b')), box: box(el) }));
  const on = (el) => { const { left, right, bottom } = box(el); return blocks.findIndex(({ box: b }) => (left + right) / 2 > b.left && (left + right) / 2 < b.right && bottom > b.top && bottom < b.bottom); };
  const part = (who, name) => [...document.querySelectorAll('[data-on-blocks] [data-part="' + name + '"]')].find((el) => el.dataset.who === who);
  return {
    up: blocks.length > 0,
    code: blocks.map(({ letter }) => letter).join(''),
    people: [...document.querySelectorAll('.friend-room .friend-name')].map((el) => {
      const [one, other] = [part(el.dataset.who, 'one'), part(el.dataset.who, 'other')];
      return { name: plain(el), you: el.classList.contains('is-you'), on: one ? on(one) : null, partner: other ? on(other) : null };
    }),
    inFront: [...document.querySelectorAll('[data-in-front]')].some((el) => !el.hidden),
    presses: [...document.querySelectorAll('.friend-room .kit-press')].map((el) => ({ word: plain(el.querySelector('span')), quiet: el.classList.contains('is-quiet') })),
    said: plain(document.querySelector('.friend-room .kit-said')),
    all: plain(document.querySelector('.friend-room')),
  };
})()`;
const look = (tab) => tab.page.evaluate(LOOK);
const sees = async (tab, what, test) => {
  const started = Date.now();
  for (;;) {
    const now = await look(tab);
    if (test(now)) {
      check(true, what);
      return now;
    }
    if (Date.now() - started > 15_000) {
      check(false, what, JSON.stringify(now));
      return now;
    }
    await sleep(80);
  }
};
const big = (now) => now.presses.filter(({ quiet }) => !quiet).map(({ word }) => word).join();
const who = (now, name) => now.people.find((each) => each.name === name);

/** Everything on the glass, whole, nobody's name over anybody else's, and room for a fingertip. */
const fits = async (tab, when) => {
  const faults = await tab.page.evaluate(`(() => {
    const faults = [];
    const of = (el) => el.getBoundingClientRect();
    const inside = (box, name) => { if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) faults.push(name + ' is off the glass'); };
    for (const el of document.querySelectorAll('.friend-room :is(button, .friend-name, .kit-said, .kit-figure)')) if (of(el).width > 0) inside(of(el), el.className + ' ' + el.innerText);
    const foot = of(document.querySelector('.friend-room .kit-foot'));
    for (const el of document.querySelectorAll('.friend-room .friend-block > b')) {
      if (!el.innerText.trim()) continue;
      // The letter itself and not its line, which is taller than the block: a line is as tall as the
      // face's own rise and fall, and a capital stands on where the two meet.
      const line = document.createRange(); line.selectNodeContents(el.querySelector('i') ?? el);
      const [round, block] = [line.getBoundingClientRect(), of(el.parentElement)];
      const drawn = document.createElement('canvas').getContext('2d');
      const style = getComputedStyle(line.startContainer);
      drawn.font = style.fontSize + ' ' + style.fontFamily;
      const face = drawn.measureText(el.innerText);
      const by = round.height / (face.fontBoundingBoxAscent + face.fontBoundingBoxDescent);
      const bottom = round.top + face.fontBoundingBoxAscent * by;
      const said = { left: round.left, right: round.right, width: round.width, top: bottom - face.actualBoundingBoxAscent * by, bottom };
      if (said.width && (said.left < block.left || said.right > block.right || said.top < block.top || said.bottom > block.bottom + 1)) faults.push(el.innerText + ' is over the edge of its block: ' + JSON.stringify([said, block].map(({ left, top, right, bottom }) => [left, top, right, bottom].map(Math.round))));
      if (said.width && Math.abs(said.left + said.right - block.left - block.right) > 8) faults.push(el.innerText + ' is not in the middle of its block');
    }
    const names = [...document.querySelectorAll('.friend-room .friend-name')];
    names.forEach((a, at) => names.slice(at + 1).forEach((b) => {
      const [m, n] = [of(a), of(b)];
      if (Math.min(m.right, n.right) - Math.max(m.left, n.left) > 1 && Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 1) faults.push(a.innerText + ' is over ' + b.innerText);
    }));
    for (const el of document.querySelectorAll('.friend-room .kit-press > span')) if (el.scrollWidth > el.clientWidth + 1) faults.push(el.innerText + ' is cut off');
    if (${Boolean(tab.phone)}) for (const el of document.querySelectorAll('.friend-room button')) { const box = of(el); if (Math.min(box.width, box.height) < 43.5) faults.push((el.innerText || el.className) + ' is ' + Math.round(box.width) + 'x' + Math.round(box.height)); }
    return faults;
  })()`);
  check(faults.length === 0, `${when}, all of it is on ${tab.name}'s glass, whole and big enough`, faults.join('; '));
};

/** Both pages' clocks in our hands: the game's own, and what the browser moves by itself. */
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
let frame = 0;

try {
  const sam = await comesToTheHall(samsName, 'charmander', undefined, false);
  const jo = await comesToTheHall(josName, 'squirtle', JO_LOOKS, true);

  if (before) {
    await opens(sam);
    await shot(sam, 'sam-no-room');
    await sam.page.evaluate(`document.querySelector('[data-room-map]').click()`);
    const code = await sam.page.waitFor(`document.querySelector('[data-room-code]')?.textContent.trim() || null`, { what: 'the code', timeoutMs: SLOW_MS });
    await sleep(500);
    await shot(sam, 'sam-waits');
    await opens(jo);
    await shot(jo, 'jo-no-room');
    await jo.page.evaluate(`document.querySelector('[data-room-form] .px-field').focus()`);
    await jo.page.send('Input.insertText', { text: code });
    await jo.page.evaluate(`document.querySelector('[data-room-form]').requestSubmit()`);
    await until(jo, `document.querySelector('[data-room-friend]')?.textContent.includes('${samsName}')`, 'in the room');
    await sleep(500);
    await shot(jo, 'jo-is-in');
    await shot(sam, 'sam-is-joined');
  } else if (filming) {
    await opens(jo);
    await opens(sam);
    await sam.page.evaluate(HOLD_THE_CLOCK);
    await jo.page.evaluate(HOLD_THE_CLOCK);
    const run = async (ms) => {
      for (let at = 0; at < ms; at += 40) {
        frame += 1;
        await Promise.all([sam, jo].map(async (tab) => {
          await tab.page.evaluate('window.__step(40)');
          await tab.page.screenshot(`${out}/${tab === sam ? 'sam' : 'jo'}-${String(frame).padStart(4, '0')}.png`);
        }));
      }
    };
    /** Goes where their own Pokemon went, once it has looked round. */
    const follows = async (hops) => {
      for (let hop = 0; hop < hops; hop += 1) {
        const { people } = await look(sam);
        const { on, partner } = people.find(({ you }) => you);
        if (partner === on) return;
        await sam.page.tap(partner > on ? 'ArrowRight' : 'ArrowLeft', 30);
        await run(240);
      }
    };
    await run(500);
    await sam.page.tap('Space', 30);
    await run(1700);
    const { code } = await look(sam);
    await run(700);
    await follows(3);
    await run(1900);
    await tap(jo, '.friend-line', 100);
    for (const letter of code) {
      await jo.page.send('Input.insertText', { text: letter });
      await run(200);
    }
    await run(2300);
    for (const block of [2, 3, 2, 3]) {
      await tap(jo, `[data-block="${block}"]`, 40);
      await run(160);
      await sam.page.tap('Space', 30);
      await run(120);
    }
    await run(700);
    await tap(jo, '[data-hand="go"]', 40);
    await run(1200);
    check(frame > 150, 'it was filmed', `${frame} pictures of each`);
  } else {
    // SAM, at the board.
    await opens(sam);
    let now = await look(sam);
    check(now.up && now.code === '' && now.inFront && big(now) === 'MAKE A ROOM', 'the board opens straight on to four empty blocks, SAM in front of them', JSON.stringify(now));
    await fits(sam, 'as it opens');
    await shot(sam, 'sam-no-room');
    await press(sam, 'Space', 300);
    const code = await sam.page.waitFor(FRIEND_ROOM_CODE, { what: 'a room', timeoutMs: SLOW_MS });
    now = await sees(sam, 'SPACE makes a room: four letters, and SAM up on the first', (one) => who(one, samsName)?.on === 0);
    check(/^[B-Z]{4}$/.test(code) && !now.inFront, 'nobody is left on the ground', code);
    check(!/nobody|yet|waiting/i.test(now.all), 'SAM is not told that nobody is in', now.all);
    await fits(sam, 'with a room');
    await shot(sam, 'sam-waits');
    check(big(now) === "LET'S GO" && now.presses.at(-1).word === 'LEAVE', 'alone in it, SAM’s big button is LET’S GO already', JSON.stringify(now.presses));
    await press(sam, 'Space');
    now = await look(sam);
    check(now.code === code && who(now, samsName)?.on === 0, 'SPACE hops where you are, and throws nobody out');

    // Something to do meanwhile: whoever is with SAM goes off along the blocks, and further each time.
    const follow = async () => {
      const off = await sees(sam, 'SAM’s own goes off along the blocks and looks round', (one) => who(one, samsName).partner !== who(one, samsName).on);
      const me = who(off, samsName);
      await press(sam, me.partner > me.on ? 'ArrowRight' : 'ArrowLeft', 200);
      return look(sam);
    };
    await sleep(900);
    await shot(sam, 'sam-plays');
    now = await follow();
    check(who(now, samsName).partner === who(now, samsName).on, 'followed, they are together again', JSON.stringify(who(now, samsName)));

    // JO, on a phone.
    await opens(jo);
    now = await look(jo);
    check(now.code === '' && big(now) === 'MAKE A ROOM', 'JO has four empty blocks', JSON.stringify(now));
    await fits(jo, 'as it opens');
    await shot(jo, 'jo-no-room');
    await tap(jo, '.friend-line', 200);
    await types(jo, code.slice(0, 2));
    now = await look(jo);
    check(now.code === code.slice(0, 2), 'the letters JO types are on the blocks', now.code);
    await shot(jo, 'jo-types');
    const wrong = [...'BCDF'].find((letter) => letter !== code[2]);
    await types(jo, wrong + wrong);
    now = await sees(jo, 'a wrong code is said, and falls off the blocks', (one) => one.said !== '' && one.code === '');
    await fits(jo, 'told no');
    await shot(jo, 'jo-wrong-code');
    await tap(jo, '.friend-line', 200);
    await types(jo, code);
    now = await sees(jo, 'the right one is in at the first try, and SAM is stood there', (one) => one.code === code && who(one, samsName) && who(one, josName)?.on >= 0 && who(one, josName)?.on !== who(one, samsName).on);
    check(big(now) === "LET'S GO" && now.presses.some(({ word, quiet }) => word === 'LEAVE' && quiet), 'and the big button is LET’S GO', JSON.stringify(now.presses));
    now = await sees(sam, 'SAM sees JO come, with JO’s own Pokémon', (one) => who(one, josName)?.on >= 0 && who(one, josName).partner === who(one, josName).on);
    check(who(now, samsName).partner === who(now, samsName).on, 'and SAM’s own is back at SAM’s side');
    check(await sam.page.evaluate(`${base}.player.alpha === 0`), 'SAM is on the block, and not stood at the board as well');
    check(big(now) === "LET'S GO", 'SAM’s big button is LET’S GO as well');
    await sleep(900);
    await fits(sam, 'with JO in');
    await fits(jo, 'with SAM in');
    await shot(sam, 'sam-jo-is-in');
    await shot(jo, 'jo-is-in');

    // A hop is seen from the other side, and nobody lands on anybody.
    const free = [3, 2, 1, 0].find((block) => !now.people.some(({ on }) => on === block));
    await tap(jo, `[data-block="${free}"]`);
    await sees(sam, 'JO hops to another block and SAM sees it', (one) => who(one, josName)?.on === free);
    await tap(jo, `[data-block="${who(await look(jo), samsName).on}"]`);
    now = await look(jo);
    check(who(now, josName).on === free, 'JO cannot land on SAM');

    // LET'S GO, by a finger and by ENTER: up to the rail and over their own shoulder.
    await tap(jo, '[data-hand="go"]', 300);
    await until(jo, `!(${FRIEND_ROOM_UP}) && Boolean(${base}.edge)`, 'LET’S GO, to the rail');
    check(true, 'LET’S GO walks JO to the rail');
    await press(sam, 'Enter', 300);
    await until(sam, `!(${FRIEND_ROOM_UP}) && Boolean(${base}.edge)`, 'ENTER, to the rail');
    check(true, 'and ENTER walks SAM there');
    await shot(sam, 'sam-at-the-rail');

    // JO jumps; SAM thinks again and looks in.
    await goOver(jo.page, { press: (code_) => press(jo, code_, 60) });
    await until(jo, sceneIs('world'), 'the raid');
    await press(sam, 'Escape', 600);
    await opens(sam);
    now = await sees(sam, 'JO has jumped: a name over an open block, and nobody on it', (one) => who(one, josName)?.on === null);
    check(big(now) === "LET'S GO", 'and the way after JO is the big button');
    await sleep(600);
    await fits(sam, 'with JO gone ahead');
    await shot(sam, 'sam-jo-has-jumped');
    await press(sam, 'Backspace', 500);
    check(!(await look(sam)).up, 'BACKSPACE only shuts it');
    await opens(sam);
    now = await look(sam);
    check(now.code === code, 'and the room is still there', now.code);
    await press(sam, 'Delete', 500);
    now = await look(sam);
    check(now.up && now.code === '' && now.inFront, 'DEL leaves it, and there are four empty blocks', JSON.stringify(now));
  }
} catch (error) {
  failed = true;
  console.log(`FAIL ${error.message}`);
  for (const { name, page } of tabs) await page.screenshot(`${out}/stopped-${name}.png`).catch(() => undefined);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
