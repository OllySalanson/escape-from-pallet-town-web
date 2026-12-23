// Films a go on the console in THE BOLTHOLE, live and with its sound: walks up
// to the machine, plays PALLET BLOCKS, turns its sound off and on (M, or SOUND
// on a phone), leaves the game by QUIT, and walks away. The house's sound and
// the game's are listened to apart, and it exits 1 if both had a tune on at
// once, if the house's did not come back, if the game's sound setting was not
// the house's, or if the score left by QUIT is not on this console's board. A
// phone's own sound button, over the game all the while, is pressed as well.
// Then, on a laptop, it sits down once more with the house muted, and the game
// has to open silent and unmute them both.
//
//   node tools/playtest/consoleFilm.mjs <test-mode build url> <live build url> <out dir> [--phone] [--only-film]
//
// The first page only makes the save. The second is the game as it ships, built
// with `VITE_EPTW_MUSIC=on` while the harbour's own music is switched off
// (`BACKGROUND_MUSIC`, `audio/AudioManager.ts`), or there is nothing to hand
// over. `--phone` plays it on a small phone (375x667), by touch alone. `--only-film` is
// for the build from before, which breaks every one of those promises.
// Writes film.mp4 (needs ffmpeg), pictures along the way and heard.json.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [testUrl, liveUrl, out] = args.filter((arg) => !arg.startsWith('--'));
const phone = args.includes('--phone');
const onlyFilm = args.includes('--only-film');
if (!out) throw new Error('usage: consoleFilm.mjs <test-mode build url> <live build url> <out dir> [--phone] [--only-film]');
mkdirSync(join(out, 'frames'), { recursive: true });

const BASE = `${GAME}.scene.getScene('base')`;
const CONSOLE = `${GAME}.scene.getScene('console')`;
const BOARD_KEY = 'escape-from-pallet-town.console.board.pallet-blocks';
const MUTED_KEY = 'escape-from-pallet-town.muted';
const NAME = 'ASH';
const device = DEVICES.small;
const sharp = phone ? device.deviceScaleFactor : 1;
const window = phone ? { width: device.width, height: device.height } : { width: 1280, height: 720 };

/**
 * Every AudioContext the page makes is one, so one recorder hears them all, and
 * each maker has a way out of its own, so each can be listened to alone.
 */
const EARS = `(() => { const Real = window.AudioContext; let real, mix; const ears = {};
  const begin = () => { if (real) return; real = new Real(); mix = real.createGain(); const out = real.createMediaStreamDestination(); mix.connect(real.destination); mix.connect(out); window.filmStream = out.stream; };
  window.filmEars = ears; window.filmBegin = begin;
  window.AudioContext = function () { begin();
    const who = /pallet-blocks-/.test(new Error().stack) ? 'game' : 'house';
    const way = real.createGain(); const ear = real.createAnalyser(); ear.fftSize = 16384; way.connect(mix); way.connect(ear); ears[who] = ear;
    return new Proxy(real, { get: (o, k) => { if (k === 'destination') return way; if (k === 'close') return () => { way.disconnect(); return Promise.resolve(); }; const v = Reflect.get(o, k, o); return typeof v === 'function' ? v.bind(o) : v; }, set: (o, k, v) => Reflect.set(o, k, v, o) }); };
  window.filmLevels = () => Object.fromEntries(['house', 'game'].map((who) => { if (!ears[who]) return [who, 0]; const d = new Float32Array(16384); ears[who].getFloatTimeDomainData(d); return [who, Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length)]; })); })();`;
/** The game as it ships takes a beta's save away as it loads, unless it has been and marked it (`src/game/save/betaReset.ts`). */
const NOT_FROM_THE_BETA = `for (const mark of ['', '.explorer']) localStorage.setItem('escape-from-pallet-town.reset.guided-missions' + mark, new Date().toISOString());`;
/** Louder than this is a tune: one going out with the room lent is well under it in a second. */
const HEARD = 0.0008;

// A film is as sharp as the browser's own screen, whatever screen the page is told it has.
const browser = await launchBrowser({ window, args: phone ? [`--force-device-scale-factor=${sharp}`] : [] });
const faults = [];
const heard = [];
let page;
try {
  const maker = await browser.openPage(`${testUrl}?testmode=pixels`);
  await maker.waitFor(sceneIs('title'), { timeoutMs: 90_000 });
  await maker.tap('Space');
  await maker.waitFor(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, { timeoutMs: 90_000, what: 'a partner to start with' });
  await maker.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  const save = JSON.parse(await maker.evaluate(`localStorage.getItem('${SAVE_KEY}')`));
  await maker.close?.();

  page = await browser.openPage(null, { save, init: `${NOT_FROM_THE_BETA}${EARS}` });
  if (phone) {
    // What is filmed is the tab's window, which opens at its own size: it has to
    // hold the whole phone, and the film is cut to the phone out of its corner.
    // Its bounds are in the screen's own dots.
    const { windowId } = await page.send('Browser.getWindowForTarget');
    await page.send('Browser.setWindowBounds', { windowId, bounds: { width: 600 * sharp, height: (window.height + 200) * sharp } });
    await emulateDevice(page, device);
  } else {
    await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
  }
  await page.send('Page.navigate', { url: liveUrl });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000 });
  await page.evaluate(`localStorage.setItem('escape-from-pallet-town.player.name', '${NAME}')`);

  /** Where on the pad each key is: a button's middle, or that far along an arm of the d-pad. */
  const onThePad = async (code) => {
    const arm = { ArrowLeft: [-0.36, 0], ArrowRight: [0.36, 0], ArrowUp: [0, -0.36], ArrowDown: [0, 0.36] }[code];
    const selector = arm ? '.touch-pad .tp-dpad' : code === 'Sound' ? '.touch-pad [data-action="sound"]' : `.touch-pad .tp-button[data-key="${code}"]`;
    const spot = await page.evaluate(`(() => { const box = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return box && [box.left + box.width * ${0.5 + (arm?.[0] ?? 0)}, box.top + box.height * ${0.5 + (arm?.[1] ?? 0)}]; })()`);
    if (!spot) throw new Error(`no ${code} on the pad`);
    return spot;
  };
  const press = async (code, holdMs = 60) => (phone ? touchTap(page, ...(await onThePad(code)), holdMs) : page.tap(code, holdMs));
  await press('Space');
  await page.waitFor(`${sceneIs('base')} && ${BASE}.ready`, { timeoutMs: 90_000, what: 'the harbour' }).catch(async () => {
    await page.evaluate(`(() => { const t = ${GAME}.scene.getScene('title'); t.choice = 'continue'; t.chooseSelected(); })()`);
    await page.waitFor(`${sceneIs('base')} && ${BASE}.ready`, { timeoutMs: 90_000, what: 'the harbour after CONTINUE' });
  });
  await page.evaluate(`void ${BASE}.scene.restart({ room: 'bolthole-upstairs', stairsFrom: 'bolthole', throughDoor: true })`);
  await page.waitFor(`${sceneIs('base')} && ${BASE}.ready && ${BASE}.room?.id === 'bolthole-upstairs'`, { timeoutMs: 90_000, what: 'upstairs in THE BOLTHOLE' });
  const levels = () => page.evaluate('window.filmLevels()');
  const houseTune = async (what) => {
    for (let i = 0; i < 60; i += 1) {
      if ((await levels()).house > HEARD) return;
      await sleep(500);
    }
    faults.push(`the house's tune was never heard: ${what}`);
  };
  await houseTune('before sitting down');

  // The film: what the page shows, as it shows it, and everything it sounds.
  const frames = [];
  page.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push({ at: metadata.timestamp, data });
    void page.send('Page.screencastFrameAck', { sessionId });
  });
  const soundFrom = await page.evaluate(`new Promise((started) => { window.filmParts = []; const r = window.filmRecorder = new MediaRecorder(window.filmStream, { mimeType: 'audio/webm;codecs=opus' });
    r.ondataavailable = (e) => window.filmParts.push(e.data); r.onstart = () => started(Date.now() / 1000); r.start(); })`);
  await page.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 });
  const from = Date.now();

  /** Listens for a while, and says who was heard; `want` is who should be. */
  const listen = async (what, want, { forMs = 1200, afterMs = 900 } = {}) => {
    await sleep(afterMs);
    const most = { house: 0, game: 0 };
    for (const until = Date.now() + forMs; Date.now() < until; ) {
      const now = await levels();
      for (const who of ['house', 'game']) most[who] = Math.max(most[who], now[who]);
      await sleep(120);
    }
    const on = ['house', 'game'].filter((who) => most[who] > HEARD).join(' and ') || 'nobody';
    heard.push({ at: ((Date.now() - from) / 1000).toFixed(1), what, on, want, ...most });
    console.log(`${on === want ? 'ok   ' : 'FAULT'} ${what}: ${on} heard (house ${most.house.toFixed(4)}, game ${most.game.toFixed(4)})`);
    if (on !== want) faults.push(`${what}: ${on} heard, not ${want}`);
  };

  const tile = () => page.evaluate(`(() => { const b = ${BASE}; return b.targetTile ? null : b.currentTile; })()`);
  /** The first step of the shortest way to a tile beside `goals`, or 'here'. */
  const step = (goals) => page.evaluate(`(() => { const b = ${BASE}; if (b.targetTile) return null; const goals = ${JSON.stringify(goals)}; const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
    const c = b.collision, H = c.length, W = c[0].length, s = b.currentTile; if (at(s.x, s.y)) return 'here'; const seen = new Map([[s.y * W + s.x, null]]); const q = [[s.x, s.y, null]];
    while (q.length) { const [x, y, first] = q.shift(); if (at(x, y)) return first;
      for (const [dx, dy, k] of [[-1,0,'ArrowLeft'],[1,0,'ArrowRight'],[0,-1,'ArrowUp'],[0,1,'ArrowDown']]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(ny * W + nx) || b.isBlocked({ x: nx, y: ny })) continue; seen.set(ny * W + nx, 1); q.push([nx, ny, first ?? k]); } }
    return 'nowhere'; })()`);
  const walkTo = async (goals) => {
    for (let guard = 0; guard < 80; guard += 1) {
      const key = await step(goals);
      if (key === 'here') return;
      if (key === 'nowhere') throw new Error(`nothing reaches ${JSON.stringify(goals)}`);
      if (key) await press(key, 90);
      await sleep(70);
    }
    throw new Error(`gave up walking to ${JSON.stringify(goals)}`);
  };
  const machine = await page.evaluate(`${BASE}.place.room.things.find((thing) => thing.opens === 'games').tiles`);
  const beside = machine.flatMap(({ x, y }) => [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }]).filter(({ x, y }) => !machine.some((t) => t.x === x && t.y === y));
  const sitDown = async () => {
    await walkTo(beside);
    const stood = await tile();
    const facing = machine.find((t) => Math.abs(t.x - stood.x) + Math.abs(t.y - stood.y) === 1);
    await press(facing.x < stood.x ? 'ArrowLeft' : facing.x > stood.x ? 'ArrowRight' : 'ArrowUp', 60);
    await sleep(350);
    await press('Space');
    await page.waitFor(`${GAME}.scene.isActive('console') && /PALLET BLOCKS/.test(document.querySelector('#screens')?.innerText ?? '')`, { what: 'the GAMES menu' });
  };
  const start = async () => {
    await press(phone ? 'Space' : 'Enter');
    await page.waitFor(`${CONSOLE}.session.playing !== undefined && document.querySelector('.console-game canvas') !== null`, { what: 'PALLET BLOCKS' });
  };

  /** The sound turned off in the game and on again, which is the house's own mute. */
  const muteAndBack = async (name, change) => {
    await change();
    await listen(`off by ${name}`, 'nobody', { afterMs: 700, forMs: 700 });
    if ((await page.evaluate(`localStorage.getItem('${MUTED_KEY}')`)) !== 'true') faults.push(`${name} did not mute the house`);
    if (phone && !(await page.evaluate(`document.querySelector('.touch-pad [data-action="sound"]').classList.contains('is-off')`))) faults.push(`${name}: the phone's sound button still says on`);
    await page.screenshot(join(out, `3-off-by-${name.replaceAll(/\W+/g, '-').toLowerCase()}.png`));
    await change();
    await listen(`on again by ${name}`, 'game', { afterMs: 400, forMs: 800 });
  };

  await sleep(700);
  await sitDown();
  await listen('at the GAMES menu', 'house', { afterMs: 300 });
  await start();
  await listen("on the game's title", 'game');
  await page.screenshot(join(out, '1-title.png'));
  if (phone) {
    // No M on a phone: SOUND, two lines up from EXIT round the end of the menu.
    for (const key of ['ArrowUp', 'ArrowUp']) {
      await press(key);
      await sleep(250);
    }
    await muteAndBack('SOUND', () => press('Space'));
    for (const key of ['ArrowDown', 'ArrowDown']) {
      await press(key);
      await sleep(250);
    }
  }
  await press('Space');
  await sleep(1500);
  for (const [i, across] of [-4, 3, 0, -2, 4, 2, -4, 1].entries()) {
    for (let n = Math.abs(across); n > 0; n -= 1) {
      await press(across < 0 ? 'ArrowLeft' : 'ArrowRight', 35);
      await sleep(60);
    }
    await press('Space', 40);
    await sleep(180);
    if (i === 3) await listen('playing', 'game', { afterMs: 0 });
  }
  await page.screenshot(join(out, '2-playing.png'));
  // The town's own button, over the game: it turns the game off with the town, and shows it.
  if (phone) await muteAndBack("the phone's sound button", () => press('Sound'));
  if (!phone) await muteAndBack('M', () => page.tap('KeyM'));
  await press('Escape');
  await sleep(700);
  await press('ArrowUp');
  await sleep(500);
  await press('Space');
  await sleep(2200);
  await page.screenshot(join(out, '4-quit.png'));
  const board = await page.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(BOARD_KEY)}) ?? '[]')`);
  console.log(`this console's board: ${JSON.stringify(board)}`);
  if (!board.some((entry) => entry.name === NAME && entry.score > 0)) faults.push('the score left by QUIT is on no board');
  await press('Escape');
  await sleep(1300);
  // The build from before is on its title already, and this one step away from it.
  if (await page.evaluate(`${GAME}.scene.isActive('console')`)) await press('Escape');
  await page.waitFor(`!${GAME}.scene.isActive('console')`, { what: 'the house again' });
  await walkTo([{ x: 12, y: 5 }, { x: 11, y: 5 }, { x: 11, y: 6 }]);
  await listen('walking away', 'house', { afterMs: 1500 });
  await page.screenshot(join(out, '5-away.png'));

  await page.send('Page.stopScreencast');
  const sound = await page.evaluate(`new Promise((done) => { const r = window.filmRecorder; r.onstop = async () => { const b = new Uint8Array(await new Blob(window.filmParts).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); done(btoa(s)); }; r.stop(); })`);
  writeFileSync(join(out, 'sound.webm'), Buffer.from(sound, 'base64'));
  const list = frames.map(({ at, data }, i) => {
    const name = `frames/${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(join(out, name), Buffer.from(data, 'base64'));
    return `file '${name}'\nduration ${Math.max(0.001, (frames[i + 1]?.at ?? at + 0.1) - at).toFixed(4)}`;
  });
  writeFileSync(join(out, 'frames.txt'), `${list.join('\n')}\n`);
  const seconds = frames.at(-1).at - frames[0].at;
  console.log(`${frames.length} pictures in ${seconds.toFixed(1)}s`);
  const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'frames.txt', '-itsoffset', (soundFrom - frames[0].at).toFixed(3), '-i', 'sound.webm',
    '-vf', `fps=30,crop=min(iw\\,${window.width * sharp}):min(ih\\,${window.height * sharp}):0:0,crop=trunc(iw/2)*2:trunc(ih/2)*2:0:0`, '-c:v', 'libx264', '-crf', '25', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-shortest', '-movflags', '+faststart', 'film.mp4'], { cwd: out, encoding: 'utf8' });
  if (made.status !== 0) throw new Error(`ffmpeg: ${made.stderr}`);
  const size = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', 'film.mp4'], { cwd: out, encoding: 'utf8' }).stdout.trim();
  console.log(`film.mp4 is ${size}`);
  if (size !== `${window.width * sharp}x${window.height * sharp}`) faults.push(`the film is ${size}, which is not the whole screen`);
  for (const spent of ['frames', 'frames.txt', 'sound.webm']) rmSync(join(out, spent), { recursive: true });

  if (!onlyFilm && !phone) {
    // Sat down at with the house muted: the game opens so, and M in it is the house's too (N, in the house).
    await page.tap('KeyN');
    await sleep(900);
    await sitDown();
    await start();
    await listen('sat down with the house muted', 'nobody');
    await page.screenshot(join(out, '6-opened-muted.png'));
    await page.tap('KeyM');
    await listen('M pressed in the game', 'game');
    await press('Escape');
    await page.waitFor(`!${GAME}.scene.isActive('console')`, { what: 'the house again' });
    await listen('back in the house', 'house', { afterMs: 1500 });
  }
} catch (error) {
  // What it was looking at when it gave up.
  await page?.screenshot(join(out, 'gave-up.png')).catch(() => {});
  console.log(await page?.evaluate(`JSON.stringify({ scenes: ${GAME}.scene.getScenes(true).map((s) => s.scene.key), room: ${BASE}?.room?.id, ready: ${BASE}?.ready, screens: document.querySelector('#screens')?.innerText })`).catch(String));
  throw error;
} finally {
  writeFileSync(join(out, 'heard.json'), `${JSON.stringify({ heard, faults }, null, 2)}\n`);
  await browser.close();
}
console.log(faults.length ? `FAULTS:\n${faults.join('\n')}` : 'every promise kept');
process.exit(faults.length > 0 && !onlyFilm ? 1 : 0);
