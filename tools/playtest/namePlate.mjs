// YOUR NAME?, on the plate over the player's own front door
// (`src/game/feel/nameGoesUp.ts`, `BaseScene.askOnThePlate`): a game with no
// name walks up to its house, the view goes in close on the bare plate, and what
// is typed goes up on it a letter at a time. Fails loudly when a button is under
// a thumb's size, when the plate or a button is off the glass or under a phone's
// own keyboard, when it is asked twice, or when what is typed is not what is up.
//
//   node tools/playtest/namePlate.mjs <test-mode build url> <out dir> [--window=1280x720 | --device=portrait|small|landscape] [--hour=14] [--film | --before]
//
// ASH is somebody else's here (`?harbour=local`, which never reaches the live
// project). A headless browser has no keyboard to bring up, so on a phone one is
// stood in for: `window.visualViewport` is told the rows it takes, as a phone's
// own browser is, and a grey block is laid where it would be. `--film` steps the
// game 40ms at a time through SAM going up, for a film of 25 pictures a second.
//
// `--hour` is what the page's clock says: by day unless it is given, and the plate has a lamp on it from dusk.
//
// `--before` only pictures the form an older build brings down as a raid comes home.
//
// OAK's own handover, where a new game is asked, is `oaksTour.mjs --mission=2 --name=SAM`.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, WHOLE_HARBOUR, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [given = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = DEVICES[option('device')];
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const filming = args.includes('--film');
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

const url = new URL(given);
url.searchParams.set('testmode', 'pixels');
url.searchParams.set('harbour', 'local');
const NAME_KEY = 'escape-from-pallet-town.player.name';
const SLOW_MS = 60_000;
const base = `${GAME}.scene.getScene('base')`;
const UP = `Boolean(document.querySelector('.naming-on-the-plate'))`;
/** (Not quite solid: with a solid block over the foot of it, headless Chromium leaves the head of the canvas white.) The rows a phone's keyboard takes, with the strip of words over it: Gboard's and iOS's, held each way. */
const KEYBOARD = phone ? (phone.height > phone.width ? (phone.height < 700 ? 260 : 330) : 200) : 0;
const FAKE_VIEWPORT = `(() => {
  const seen = new EventTarget();
  let keys = 0;
  Object.defineProperties(seen, { offsetTop: { get: () => 0 }, offsetLeft: { get: () => 0 }, width: { get: () => innerWidth }, height: { get: () => innerHeight - keys }, scale: { get: () => 1 } });
  Object.defineProperty(window, 'visualViewport', { get: () => seen });
  window.phoneKeys = (rows) => {
    keys = rows;
    document.querySelector('#phone-keys')?.remove();
    if (rows) {
      const block = document.createElement('div');
      block.id = 'phone-keys';
      block.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:' + rows + 'px;z-index:99999;opacity:0.995;background:#3a3b40 repeating-linear-gradient(0deg,#3a3b40 0 6px,#55575e 6px ' + (rows / 4) + 'px);pointer-events:none';
      document.body.append(block);
    }
    seen.dispatchEvent(new Event('resize'));
  };
})()`;

const browser = await launchBrowser({ window: { width, height } });
/** The hour the harbour's light is for: a page's own clock, put on or back by whole hours. */
const AT_THE_HOUR = `(() => {
  const Real = Date, shift = ((${Number(option('hour') ?? 14)} - new Date().getHours() + 24) % 24) * 3600000;
  window.Date = class extends Real { constructor(...given) { if (given.length) super(...given); else super(Real.now() + shift); } static now() { return Real.now() + shift; } };
})();`;
const page = await browser.openPage('about:blank', { init: `sessionStorage.setItem('eptw-names-local-taken', 'ASH');${AT_THE_HOUR}${phone ? FAKE_VIEWPORT : ''}` });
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
const tap = async (selector, wait = 350) => {
  const at = await centreOf(page, selector);
  if (!at) throw new Error(`nothing to tap at ${selector}`);
  if (phone) await touchTap(page, at[0], at[1]);
  else await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  await sleep(wait);
};
let shots = 0;
const shot = async (name) => {
  shots += 1;
  await page.screenshot(`${out}/${String(shots).padStart(filming ? 3 : 2, '0')}-${name}.png`);
};
const type = async (text) => {
  for (const character of text) {
    const upper = character.toUpperCase();
    const key = { code: `Key${upper}`, key: character, text: character, windowsVirtualKeyCode: upper.charCodeAt(0) };
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', ...key });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
    if (!filming) await sleep(120);
  }
};
const keys = async (rows) => {
  if (!phone) return;
  await page.evaluate(`window.phoneKeys(${rows})`);
  await sleep(900);
};

/** What there is of it: what is up on the plate, what the box says, and where everything is on the glass. */
const LOOK = `(() => {
  const b = ${base};
  const box = (el) => { const r = el?.getBoundingClientRect(); return r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null; };
  const camera = b.cameras.main, canvas = box(b.game.canvas), pixel = canvas.width / b.scale.width;
  const door = b.namePlate?.doorway;
  // The board as it is drawn now, off the camera itself.
  const at = door && { x: (door.x - 1) * 16 + 2, y: (door.y - 3) * 16 + 36, width: 76, height: 14 };
  const left = at && canvas.left + ((at.x - camera.midPoint.x) * camera.zoom + b.scale.width / 2) * pixel;
  const top = at && canvas.top + ((at.y - camera.midPoint.y) * camera.zoom + b.scale.height / 2) * pixel;
  return {
    up: ${UP}, plate: b.namePlate?.name.name ?? null, zoom: camera.zoom, look: Boolean(b.plateLook), tile: b.currentTile,
    said: document.querySelector('[data-name-line]')?.textContent ?? null,
    beside: Boolean(document.querySelector('.plate-box.is-beside')), hour: new Date().getHours(),
    line: box(document.querySelector('[data-name-field]')), box: box(document.querySelector('[data-plate-box]')),
    later: box(document.querySelector('[data-name-away]')), ok: box(document.querySelector('[data-name-ok]')),
    board: at && { left, top, right: left + at.width * camera.zoom * pixel, bottom: top + at.height * camera.zoom * pixel },
    letters: 8 * camera.zoom * pixel, seen: window.visualViewport.height, own: localStorage.getItem('${NAME_KEY}'),
  };
})()`;
const look = () => page.evaluate(LOOK);
const settled = async () => {
  await until(`(() => { const b = ${base}; return b.plateLook?.close?.share === 1; })()`, 'the view in close');
  await sleep(500);
};

const fits = async (when) => {
  const now = await look();
  const faults = [];
  for (const [what, r] of Object.entries({ plate: now.board, box: now.box, LATER: now.later, OK: now.ok })) {
    if (!r || r.left < -0.5 || r.top < -0.5 || r.right > width + 0.5 || r.bottom > now.seen + 0.5) faults.push(`${what} is off the glass ${JSON.stringify(r)}`);
  }
  if (now.beside) {
    // A phone on its side: a button either side of the plate, and no box.
    if (now.later.right > now.board.left || now.ok.left < now.board.right) faults.push('a button is over the plate');
  } else if (now.board.bottom > now.box.top) faults.push('the box is over the plate');
  if (Math.abs(now.board.left - now.line.left) > 2 || Math.abs(now.board.top - now.line.top) > 2) faults.push(`the line it is typed in is not over the plate ${JSON.stringify([now.board, now.line])}`);
  for (const what of ['later', 'ok']) {
    if (phone && Math.min(now[what].width, now[what].height) < 44) faults.push(`${what} is ${now[what].width}x${now[what].height}`);
  }
  check(faults.length === 0, `${when}, the plate and both buttons are on the glass and a thumb's size`, faults.join('; ') || `letters ${Math.round(now.letters)}px, OK ${Math.round(now.ok.width)}x${Math.round(now.ok.height)}`);
};

const reload = async (change = '') => {
  if (change) await page.evaluate(change);
  await page.send('Page.navigate', { url: url.href });
  await until(sceneIs('title'), 'the title');
  await press('Space');
  await until(`${sceneIs('base')} && ${base}.ready`, 'the harbour');
  await sleep(1200);
};
/** On foot to their own doorstep, or as far as being asked. */
const upToTheDoor = async () => {
  const goal = await page.evaluate(`(() => { const door = ${base}.namePlate.doorway; return { x: door.x, y: door.y + 1 }; })()`);
  for (let guard = 0; guard < 220; guard += 1) {
    const now = await page.evaluate(`(() => { const b = ${base}; if (b.namePrompt || b.plateLook) return 'asked'; if (b.targetTile || !b.ready) return null;
      const goal = ${JSON.stringify(goal)}, start = b.currentTile, key = (t) => t.x + ',' + t.y;
      if (key(start) === key(goal)) return 'there';
      const from = new Map([[key(start), null]]), queue = [start];
      while (queue.length) { const at = queue.shift(); if (key(at) === key(goal)) break;
        for (const [dx, dy, press] of [[0, -1, 'ArrowUp'], [0, 1, 'ArrowDown'], [-1, 0, 'ArrowLeft'], [1, 0, 'ArrowRight']]) {
          const next = { x: at.x + dx, y: at.y + dy };
          if (from.has(key(next)) || b.isBlocked(next)) continue;
          from.set(key(next), { at, press }); queue.push(next); } }
      let step = from.get(key(goal)), first = null; while (step) { first = step.press; step = from.get(key(step.at)); }
      return first ?? 'no way'; })()`);
    if (now === 'asked' || now === 'there') return now;
    if (now === 'no way') throw new Error('nothing reaches their own front door');
    if (now) await page.tap(now, 60);
    await sleep(170);
  }
  throw new Error('never got to the front door');
};

try {
  if (phone) await emulateDevice(page, phone);
  await page.send('Page.navigate', { url: url.href });
  await until(sceneIs('title'), 'the title');
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.evaluate(`localStorage.removeItem('${NAME_KEY}')`);
  await page.send('Page.navigate', { url: url.href });
  await until(sceneIs('title'), 'the title');
  await press('Space');
  await until(sceneIs('base'), 'the hall');
  await until(`${base}?.takeStarterForDriver?.('charmander') === true`, 'a starter');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  if (before) {
    await page.evaluate(`localStorage.setItem('${NAME_KEY}', 'RED')`);
    await reload();
    await page.evaluate(`(() => { localStorage.removeItem('${NAME_KEY}'); const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      delete save.raidProgress.nameLaterAt; save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } };
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
      const b = ${base}; b.scene.start('base', { savedGame: b.savedGame, arrival: 'raid', room: 'raid-arena' }); return true; })()`);
    await until(`Boolean(${base}.namePrompt)`, 'YOUR NAME?, as it was');
    await sleep(600);
    await shot('before');
    throw Object.assign(new Error('pictured'), { filmed: true });
  }
  const wholeHarbour = `(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress); const p = save.raidProgress; delete p.nameLaterAt;
    // Home from many a raid with its regular gym beaten, so CONTINUE is out in the yard and nobody is owed a word.
    p.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } }; p.standingContractsBanked = 1; p.defeatedBosses = [...(p.defeatedBosses ?? []), 'vale-gym-koga']; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); return true; })()`;
  await reload(wholeHarbour);
  check(!(await look()).up, 'nobody is asked at CONTINUE, nor out in the yard');

  await upToTheDoor();
  await until(UP, 'YOUR NAME?');
  if (filming) {
    await page.evaluate(`${GAME}.pauseLoop()`);
    const frames = async (count, name = 'film') => {
      for (let at = 0; at < count; at += 1) {
        await page.evaluate(`${GAME}.stepFrames(1, 40)`);
        await shot(name);
      }
    };
    await sleep(400);
    await frames(24);
    for (const letter of 'SAN') {
      await type(letter);
      await frames(8);
    }
    await page.tap('Backspace', 20);
    await frames(10);
    await type('M');
    await frames(16);
    await page.tap('Enter', 20);
    await sleep(300);
    await frames(52);
    throw Object.assign(new Error('filmed'), { filmed: true });
  }
  await settled();
  await fits('asked');
  await shot('bare');
  await tap('.plate-asks');
  check(await page.evaluate(`document.activeElement?.dataset.nameField !== undefined`), 'a tap anywhere is a tap on the line');
  await keys(KEYBOARD);
  if (phone) await fits("with the phone's own keyboard up");
  await type('ash');
  await until(`document.querySelector('[data-name-line]')?.textContent === 'Taken!'`, 'ASH to be somebody else');
  await sleep(500);
  check((await look()).plate === 'ASH', 'what is typed is what is up, in capitals', (await look()).plate);
  await shot('somebody-has-that-one');
  await tap('[data-name-ok]', 500);
  check((await look()).up && (await look()).own === null, 'and it cannot be had');
  for (let at = 0; at < 3; at += 1) await press('Backspace', 120);
  await type('mist');
  await sleep(700);
  check((await look()).plate === 'MIST' && (await look()).said === 'Everyone sees it.', 'a free one is let be', JSON.stringify([(await look()).plate, (await look()).said]));
  await fits('part way');
  await shot('part-way');
  await type('y');
  await sleep(500);
  await tap('[data-name-ok]', 0);
  await until(`!${UP}`, 'OK');
  await keys(0);
  await shot('it-is-up');
  await until(`!${base}.plateLook`, 'the view back');
  await sleep(400);
  const after = await look();
  check(after.own === 'MISTY' && after.plate === 'MISTY', 'it is theirs, and up', JSON.stringify([after.own, after.plate]));
  await shot('the-yard-again');
  await reload();
  check((await look()).plate === 'MISTY', 'and still up another day');
  await upToTheDoor();
  await sleep(600);
  check(!(await look()).up, 'and never asked again');

  // LATER, once, and the door is where they can do it any time.
  await reload(`localStorage.removeItem('${NAME_KEY}')`);
  await upToTheDoor();
  await until(UP, 'YOUR NAME? again, with no name');
  await settled();
  await type('m');
  await tap('[data-name-away]');
  await until(`!${base}.plateLook`, 'the view back');
  check((await look()).plate === '', 'LATER is one press, and leaves the plate bare');
  await shot('later');
  await press('ArrowDown', 400);
  check((await upToTheDoor()) === 'there', 'and they are not asked again at the door');
  await reload();
  check((await upToTheDoor()) === 'there', 'nor another day');
  if (phone) {
    // The keys walked them here, and a page played by keys has its pad put away: the first finger brings it back and is no more than that.
    await touchTap(page, 4, 4);
    await sleep(600);
    const plate = (await look()).board;
    await touchTap(page, (plate.left + plate.right) / 2, (plate.top + plate.bottom) / 2);
  } else {
    await page.evaluate(`(() => { const b = ${base}; b.facing = 'up'; return true; })()`);
    await sleep(300);
    check(/YOUR NAME/.test(await page.evaluate(`${base}.momentLine ?? ''`)), 'stood at the door, the key says so', await page.evaluate(`${base}.momentLine ?? ''`));
    await press('Space');
  }
  await until(UP, 'YOUR NAME?, asked for');
  check(true, phone ? 'a finger on the plate asks for it' : 'SPACE at the door asks for it');
  await settled();
  await press('Escape', 500);
  check(!(await look()).up, 'ESC is LATER');
} catch (error) {
  if (!error.filmed) {
    failed = true;
    console.log(`FAIL ${error.message} ${JSON.stringify(await look().catch(() => null))}`);
    await page.screenshot(`${out}/where-it-stopped.png`).catch(() => undefined);
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
