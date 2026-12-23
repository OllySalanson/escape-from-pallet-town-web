// SEND A LINK, both ends of it (`src/game/raidRoom/friendLink.ts`), on the pretend line.
//
//   node tools/playtest/friendLink.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small] [--film]
//
// SAM, on a laptop, has a room and sends the link. JO, on a phone and new to the
// game, opens it and plays as anybody new does: OAK says who is waiting, the great
// doors stay shut until the first two missions are home, and SAM watches the missions
// go by. Then JO walks up to the board with SAM's hand over it, and is in the room.
//
// Two tabs of one browser with a save each, as `friendLanding.mjs` has them, and not
// one message to the live project. The missions themselves are not played here: JO's
// save is moved on between scenes, as it would be by bringing the thing home.
//
// It fails if either is not told what the other's game knows, if JO is asked for a
// code, or if anything but a mission and a room goes down the line. `--film` keeps
// every frame of both screens, and `cuts.json` says which scene each belongs to.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, WHOLE_HARBOUR, openFriendRoom, sceneIs, walkIntoBase } from './deploy.mjs';
import { nameTab, page as harbour } from './friendTabs.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: friendLink.mjs <pixels test-mode build url> <out dir> [--jo=portrait] [--film]');
const phone = args.find((arg) => arg.startsWith('--jo='))?.slice(5) ?? 'portrait';
const film = args.includes('--film');
mkdirSync(out, { recursive: true });

const FRAME_MS = 50;
const LAPTOP = { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };
const B = `${GAME}.scene.getScene('base')`;
const NOON = `(() => { const Real = Date; const at = new Real(); at.setHours(12, 0, 0, 0); const shift = at.getTime() - Real.now();
  window.Date = class extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + shift); else super(...a); } static now() { return Real.now() + shift; } }; })();`;
const ownSave = (name) => `(() => { const mine = (key) => (String(key).startsWith('escape-from-pallet-town') ? '${name}/' + key : key);
  for (const each of ['getItem', 'setItem', 'removeItem']) { const was = Storage.prototype[each]; Storage.prototype[each] = function (key, ...rest) { return was.call(this, mine(key), ...rest); }; } })();`;
/** What was copied, and every word either game puts on the link's line. */
const LISTEN = `(() => { window.__copied = null; window.__words = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (text) => { window.__copied = text; return Promise.resolve(); } } });
  Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  const post = BroadcastChannel.prototype.postMessage; BroadcastChannel.prototype.postMessage = function (data) { if (this.name.startsWith('eptw-link')) window.__words.push(JSON.stringify(data)); return post.call(this, data); }; })();`;

const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : 'FAULT'} ${what}`);
  if (!ok) faults.push(what);
};

const browser = await launchBrowser({ window: { width: LAPTOP.width, height: LAPTOP.height } });
try {
  const tabFor = async (name, device, named) => {
    const tab = await browser.openPage('about:blank', { init: `${NOON}${ownSave(name)}${LISTEN}${named ? nameTab(name) : ''}` });
    await emulateDevice(tab, device);
    await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    const front = () => tab.send('Page.bringToFront');
    const step = (count, ms = 100) => tab.evaluate(`${GAME}.stepFrames(${count}, ${ms})`);
    const wait = async (ms) => {
      await step(Math.max(1, Math.ceil(ms / 100)));
      await sleep(15);
    };
    const press = async (code) => {
      await tab.keyDown(code);
      await step(1);
      await tab.keyUp(code);
      await step(1);
    };
    const until = async (expression, what = expression) => {
      for (let guard = 0; guard < 600; guard += 1) {
        const value = await tab.evaluate(expression);
        if (value) return value;
        await wait(100);
      }
      throw new Error(`${name} never saw ${what}`);
    };
    const title = async () => {
      await tab.waitFor(`${GAME} && ${sceneIs('title')}`, { timeoutMs: 60_000, what: `${name}'s title` });
      await tab.evaluate(`${GAME}.pauseLoop()`);
      await wait(1000);
    };
    const go = async (address) => {
      await tab.send('Page.navigate', { url: 'about:blank' });
      await sleep(400);
      await tab.send('Page.navigate', { url: address });
      await title();
    };
    /** The save as it is once these are home, and the page opened again on it: through CONTINUE into this room. */
    const saveIs = (change) => tab.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress; (${change})(p, save); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); return 1; })()`);
    const starter = async (which) => {
      await until(`${B}?.takeStarterForDriver?.(${JSON.stringify(which)}) === true`, 'the starters');
      await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
    };
    return { name, tab, front, step, wait, press, until, title, go, saveIs, starter };
  };
  const linked = `${harbour(url)}&link=on`;
  const carryOn = async (who) => {
    await who.front();
    // CONTINUE, which opens a game in the hall, at the rail.
    await who.tab.evaluate(`(() => { ${GAME}.scene.getScene('title').scene.start('base', { continued: true }); return 1; })()`);
    await who.until(`${sceneIs('base')} && ${B}.ready`, 'the game carried on');
  };

  // SAM, every mission home, in a room of their own.
  const sam = await tabFor('SAM', LAPTOP, true);
  await sam.front();
  await sam.go(linked);
  await sam.press('Space');
  await sam.until(sceneIs('base'), 'a new game');
  await sam.starter('charmander');
  await sam.saveIs(`(p, save) => { save.raidProgress = Object.assign((${WHOLE_HARBOUR})(p), { firstContractExtracted: true, pokedexOwned: [16], raidRecord: { 'greystone-vale': { deployed: 4, extracted: 4, wiped: 0 } } }); }`);
  await sam.go(linked);
  await carryOn(sam);
  await walkIntoBase(sam.tab, 'raid-arena', { hallOnly: true, press: sam.press, until: sam.until, wait: sam.wait });
  await openFriendRoom(sam.tab, { press: sam.press, settle: sam.wait });
  await sam.until(`(() => { const b = document.querySelector('[data-room-map]'); if (!b) return false; b.click(); return true; })()`, 'a map to make a room on');
  const code = await sam.until(`document.querySelector('[data-room-code]')?.textContent.trim() || null`, 'the code');
  await sam.wait(600);
  const jo = await tabFor('JO', DEVICES[phone], false);

  // From here on both games go a frame at a time each, and both screens are kept.
  let frame = 0;
  const cuts = [];
  let joIsOn = false;
  let rolling = true;
  const roll = async (ms, until = null) => {
    for (let at = 0; at < ms; at += FRAME_MS) {
      for (const who of [sam, jo]) {
        if (who === jo && !joIsOn) continue;
        await who.step(1, FRAME_MS);
      }
      await sleep(10);
      if (film && rolling) {
        const number = String(frame).padStart(4, '0');
        await sam.front();
        await sam.tab.screenshot(`${out}/film-sam-${number}.jpg`);
        await jo.front();
        await jo.tab.screenshot(`${out}/film-jo-${number}.jpg`);
      }
      if (rolling) frame += 1;
      if (until && (await until())) return true;
    }
    return until === null;
  };
  const scene = (what) => {
    cuts.push({ from: frame, what });
    console.log(`${(frame * FRAME_MS / 1000).toFixed(1)} s  ${what}`);
  };
  const picture = async (name) => {
    for (const who of [sam, jo]) {
      await who.front();
      await who.tab.screenshot(`${out}/${name}-${who.name.toLowerCase()}.png`);
    }
  };
  const tap = async (who, code_) => {
    await who.front();
    await who.tab.keyDown(code_);
    await roll(FRAME_MS * 2);
    await who.tab.keyUp(code_);
  };
  const way = () => sam.tab.evaluate(`[...(document.querySelectorAll('.friend-way-who, .friend-way .mission-ribbon-number, .friend-way .mission-ribbon-name'))].map((each) => each.textContent.trim()).join(' ')`);
  const saying = () => jo.tab.evaluate(`(() => { const box = ${B}?.dialogBox; return box?.visible && box.isCurrentMessageComplete ? box.textObject.text.replace(/\\s*\\n\\s*/g, ' ') : ''; })()`);
  const samSees = (what) => roll(6000, async () => (await way()).includes(what));
  const joHears = (what) => roll(12_000, async () => (await saying()).includes(what));

  scene('SAM is in a room. JO has never played.');
  await roll(1200);
  await sam.front();
  await sam.tab.evaluate(`document.querySelector('[data-room-link]').click()`);
  await roll(1600);
  const link = await sam.tab.evaluate('window.__copied');
  check(/#friend=[A-Za-z0-9_-]{22}\.SAM$/.test(link ?? ''), `SAM has a link to send: ${link}`);
  check(!(link ?? '').includes(code), "the room's letters are not in it");
  await picture('1-link-sent');

  await jo.front();
  await jo.go(link);
  joIsOn = true;
  scene('JO opens the link.');
  check((await jo.tab.evaluate('location.hash')) === '', 'and it is out of the address bar once it is read');
  await roll(1200);
  await tap(jo, 'Space');
  check(await joHears("SAM's waiting for you!"), "OAK says SAM is waiting, first of all");
  await roll(1200);
  check((await way()) === 'YOUR FRIEND MISSION 1 A PIDGEY', `SAM sees JO on MISSION 1: "${await way()}"`);
  await picture('2-oak-says-sam-is-waiting');
  await tap(jo, 'Space');
  await roll(1800);

  // A partner chosen, and off to find SAM.
  await jo.starter('squirtle');
  const partOne = `(p) => { Object.assign(p, { cloudEarned: 0, cloudLifted: 0, errands: [], pokedexOwned: [], raidRecord: {} }); }`;
  await jo.saveIs(partOne);
  await jo.go(linked);
  await carryOn(jo);
  await jo.wait(600);
  /** Sends them walking: to the hall's mat, or up to the board. */
  const walk = (to) => jo.tab.evaluate(`(() => { const b = ${B}; const key = (p) => p.x + ',' + p.y; const board = b.place.room.things.find((thing) => thing.opens === 'friend').tiles[0];
    const goals = ${to === 'mat' ? '[b.place.room.room.mat]' : "[[0, 1], [0, -1], [-1, 0], [1, 0]].map(([x, y]) => ({ x: board.x + x, y: board.y + y }))"}.map(key);
    const ways = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]; const seen = new Map([[key(b.currentTile), null]]); const queue = [b.currentTile];
    while (queue.length) { const at = queue.shift(); if (goals.includes(key(at))) { const steps = []; for (let k = key(at); seen.get(k); k = seen.get(k)[1]) steps.unshift(seen.get(k)[0]);
        b.walkPlan = { steps, then: () => undefined }; return [[0, -1, 'ArrowUp'], [0, 1, 'ArrowDown'], [-1, 0, 'ArrowLeft'], [1, 0, 'ArrowRight']].find(([x, y]) => at.x + x === board.x && at.y + y === board.y)?.[2] ?? 'on'; }
      for (const [way, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || n.x < 0 || n.y < 0 || (b.isBlocked(n) && !goals.includes(key(n)))) continue; seen.set(key(n), [way, key(at)]); queue.push(n); } }
    return null; })()`);
  /** Reads whatever is said, and walks whenever nobody is talking, until this is. */
  const readingOn = (heard, walking) => {
    let read = 0;
    return async () => {
      const line = await saying();
      if (line.includes(heard)) return true;
      read = line ? read + 1 : 0;
      if (read > 16) {
        read = 0;
        await jo.tab.tap('Space', 0);
      }
      if (walking && !(await jo.tab.evaluate(`Boolean(${B}.dialogBox.visible || ${B}.walkPlan || ${B}.targetTile || ${B}.escort || ${B}.upTheHall)`))) await walk('mat');
      return false;
    };
  };
  // BLUE takes his ball and OAK says what it is all for, as they do for everybody.
  rolling = false;
  await roll(16_000, readingOn('We need a PIDGEY!', false));
  await roll(1000);
  await jo.press('Space');
  await jo.wait(500);
  rolling = true;
  scene('JO sets off to find SAM.');
  check(await roll(14_000, readingOn('SAM can wait! The PIDGEY first!', true)), 'OAK says SAM can wait, and what comes first');
  await roll(1400);
  await picture('3-sam-can-wait');

  // MISSION 1 home, and JOY has asked for her bag.
  const partTwo = `(p) => { Object.assign(p, { pokedexOwned: [16], raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }, errands: [{ id: 'medicine-bag', status: 'started', found: 0, lossesHeard: 0, told: true }] }); }`;
  await jo.saveIs(partTwo);
  await jo.go(linked);
  await carryOn(jo);
  await jo.wait(600);
  scene('MISSION 1 is home.');
  check(await samSees('MISSION 2'), `SAM sees JO on MISSION 2: "${await way()}"`);
  await roll(2000);
  await picture('4-mission-2');

  // And MISSION 2: the doors are open now.
  const partThree = `(p) => { Object.assign(p, { cloudEarned: 1, cloudLifted: 1, errands: [{ id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 0, told: true }, { id: 'bolthole-key', status: 'started', found: 0, lossesHeard: 0, told: true }] }); }`;
  await jo.saveIs(partThree);
  await jo.go(linked);
  await carryOn(jo);
  await jo.wait(300);
  await walkIntoBase(jo.tab, 'raid-arena', { hallOnly: true, press: jo.press, until: jo.until, wait: jo.wait });
  scene('MISSION 2 is home, and the doors are open.');
  check(await samSees('MISSION 3'), `SAM sees JO on MISSION 3: "${await way()}"`);
  const facing = await walk('board');
  check(facing !== null, 'there is a way to the board');
  await roll(6000, async () => await jo.tab.evaluate(`!${B}.walkPlan && !${B}.targetTile`));
  await roll(1200);
  check(await jo.tab.evaluate(`${B}.friendWaits?.shown?.name === 'SAM'`), "SAM's name and hand are over the board");
  await picture('5-sam-over-the-board');
  if (facing && facing !== 'on') await tap(jo, facing);
  await tap(jo, 'Space');
  await roll(3000, async () => await jo.tab.evaluate(`Boolean(document.querySelector('[data-name-field]'))`));
  check(await jo.tab.evaluate(`Boolean(document.querySelector('[data-name-field]'))`), 'JO is asked for a name, and not for a code');
  await roll(600);
  for (const letters of ['J', 'JO']) {
    await jo.tab.evaluate(`(() => { const field = document.querySelector('[data-name-field]'); field.value = '${letters}'; field.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await roll(300);
  }
  await roll(900);
  await jo.tab.evaluate(`document.querySelector('[data-name-ok]').click()`);
  const inTheRoom = await roll(8000, async () => (await jo.tab.evaluate(`document.querySelector('[data-room-friend]')?.textContent ?? ''`)).includes('SAM'));
  check(inTheRoom, 'JO is in the room with SAM');
  const met = await roll(4000, async () => (await sam.tab.evaluate(`document.querySelector('[data-room-friend]')?.textContent ?? ''`)).includes('JO'));
  check(met, 'and SAM sees them come in, by name');
  scene('In.');
  await roll(2500);
  await picture('6-in-the-room');
  check((await way()) === '', 'nobody is on their way any more');

  const words = new Set([...(await sam.tab.evaluate('window.__words')), ...(await jo.tab.evaluate('window.__words'))]);
  check([...words].every((word) => /^\{"mission":\d+\}$|^\{"room":("[A-Z]{4}"|null)\}$/.test(word)), `nothing else went down the line: ${[...words].join(' ')}`);
  writeFileSync(`${out}/cuts.json`, `${JSON.stringify({ frameMs: FRAME_MS, frames: frame, cuts }, null, 2)}\n`);
} catch (error) {
  console.log(`FAULT ${error.stack}`);
  faults.push(error.message);
} finally {
  await browser.close();
}
if (faults.length > 0) process.exitCode = 1;
