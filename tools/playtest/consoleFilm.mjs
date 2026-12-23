// Films a go on the console in THE BOLTHOLE, live and with its sound: walks up
// to the machine, plays PALLET BLOCKS, turns its sound off and on (M, or SOUND
// on a phone), leaves the game by QUIT, and walks away. The house's sound and
// the game's are listened to apart, and it exits 1 if both had a tune on at
// once, if the house's did not come back, if the game's sound setting was not
// the house's, or if the score left by QUIT is not on this console's board.
// Then, on a laptop, it sits down once more with the house muted, and the game
// has to open silent and unmute them both.
//
// A phone held upright gives the game its whole screen, and a finger plays it
// there: every other game on its title is opened as well, and the phone is then
// turned on its side and back, which has to bring the pad and take it away.
// One already on its side plays by the pad, and so does the build from before;
// the pad's own sound button, over the game all the while, is pressed too.
//
//   node tools/playtest/consoleFilm.mjs <test-mode build url> <live build url> <out dir> [--phone[=small|tall|narrow-landscape|...]] [--only-film]
//
// The first page only makes the save. The second is the game as it ships, built
// with `VITE_EPTW_MUSIC=on` while the harbour's own music is switched off
// (`BACKGROUND_MUSIC`, `audio/AudioManager.ts`), or there is nothing to hand
// over. `--phone` plays it on a phone of `phone.mjs`'s, the small one if none is
// named (375x667), by touch alone. `--only-film` is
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
const named = args.find((arg) => /^--phone(=|$)/.test(arg));
const phone = named !== undefined;
const onlyFilm = args.includes('--only-film');
if (!out) throw new Error('usage: consoleFilm.mjs <test-mode build url> <live build url> <out dir> [--phone[=<device>]] [--only-film]');
mkdirSync(join(out, 'frames'), { recursive: true });

const BASE = `${GAME}.scene.getScene('base')`;
const CONSOLE = `${GAME}.scene.getScene('console')`;
const BOARD_KEY = 'escape-from-pallet-town.console.board.pallet-blocks';
const MUTED_KEY = 'escape-from-pallet-town.muted';
const NAME = 'ASH';
const device = DEVICES[named?.split('=')[1] ?? 'small'];
if (!device) throw new Error(`no such phone: ${named}`);
/**
 * Where a finger finds things on PALLET BLOCKS' tall screen, in its own pixels
 * (`render/layout.ts`, there): the first lines of the title's menu and of the
 * paused one, PAUSE, MENU once a game is over, and what to tap to start each
 * of the other games as it stands. Each phone has a screen of its own shape,
 * so its own places.
 */
const SPOTS = {
  small: { wide: 150, title: 86, paused: 140, back: [131, 8], menu: [119, 204], 'A-TYPE': [[29, 96]], 'B-TYPE': [[21, 96], [102, 96]], '2 PLAYER': [[20, 94], [87, 94], [32, 163]] },
  tall: { wide: 135, title: 100, paused: 157, back: [116, 8], menu: [104, 221], 'A-TYPE': [[21, 96]], 'B-TYPE': [[13, 96], [94, 96]], '2 PLAYER': [[13, 94], [80, 94], [25, 163]] },
};
const spots = SPOTS[named?.split('=')[1] ?? 'small'];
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
  if (phone) await emulateDevice(page, device);
  else await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: sharp, mobile: false });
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
  // A page posing as a phone is filmed through a small window, its bottom cut
  // off. The game has long since taken it for one: the same size is enough now.
  if (phone) await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: sharp, mobile: false });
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
    // The house's tune has quiet moments longer than that, so it is waited for.
    const patience = Date.now() + 6000;
    for (const until = Date.now() + forMs; Date.now() < until || (want === 'house' && most.house <= HEARD && Date.now() < patience); ) {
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

  /** Whether the game has the whole phone, or sits on the stage with the pad round it. */
  const hasTheWholePhone = async () => phone && !(await page.evaluate(`document.querySelector('.console-game').classList.contains('is-on-stage')`));
  /** A finger on the game's own picture, whose places are in the game's own pixels. */
  const finger = {
    async at(x, y) {
      const box = await page.evaluate(`(() => { const { left, top, width } = document.querySelector('.console-game canvas').getBoundingClientRect(); return { left, top, width }; })()`);
      return [box.left + ((x + 0.5) * box.width) / spots.wide, box.top + ((y + 0.5) * box.width) / spots.wide];
    },
    async tap([x, y]) {
      await touchTap(page, ...(await finger.at(x, y)), 45);
    },
    /** From one place to another, in `ms` by its own account, however slow the browser is to take it: a flick is a quick one. */
    async drag(dx, dy, ms) {
      const [middleX, middleY] = await finger.at(spots.wide / 2, spots.paused);
      const [x, y] = [middleX - dx / 2, middleY - dy / 2];
      const steps = Math.max(2, Math.round(ms / 16));
      const began = Date.now();
      const touch = (type, share) => page.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx * share, y: y + dy * share }], timestamp: (began + ms * share) / 1000 });
      await touch('touchStart', 0);
      for (let i = 1; i <= steps; i += 1) {
        await sleep(ms / steps);
        await touch('touchMove', i / steps);
      }
      await touch('touchEnd', 1);
    },
    /** So many squares across: a finger goes a square's own width for each, or 22 where that is less. */
    async slide(squares) {
      const [from] = await finger.at(0, 0);
      const [to] = await finger.at(8, 0);
      if (squares) await finger.drag((squares + Math.sign(squares) * 0.25) * Math.max(22, to - from), 0, 60 + 40 * Math.abs(squares));
    },
    turn: () => finger.tap([spots.wide * 0.8, spots.paused]),
    flick: () => finger.drag(0, 110, 90),
    title: (line) => finger.tap([67, spots.title + line * 13]),
    /** PAUSE, and then QUIT, the third of its lines. */
    async quit() {
      await finger.tap(spots.back);
      await sleep(900);
      await finger.tap([spots.wide / 2 + 11, spots.paused + 24]);
      await sleep(1600);
    },
  };
  /** Plays a few pieces: how many squares across, and whether turned first. */
  const byFinger = async (moves) => {
    for (const [across, turned] of moves) {
      if (turned) await finger.turn();
      await sleep(90);
      await finger.slide(across);
      await sleep(90);
      await finger.flick();
      await sleep(260);
    }
  };

  await sleep(700);
  await sitDown();
  await listen('at the GAMES menu', 'house', { afterMs: 300 });
  await start();
  await listen("on the game's title", 'game');
  await page.screenshot(join(out, '1-title.png'));
  const wholePhone = await hasTheWholePhone();
  if (phone && !onlyFilm && wholePhone !== device.height > device.width) faults.push(wholePhone ? 'the game covers the pad on a phone on its side' : 'the game has only a strip of an upright phone');
  if (wholePhone) {
    if (!spots) throw new Error(`nobody has said where a finger finds things on ${named}`);
    // SOUND, the fifth line: GAME and LEVEL and MUSIC come between it and PLAY.
    await muteAndBack('SOUND', () => finger.title(4));
    await finger.title(0);
    await sleep(1500);
    await byFinger([[-4], [3], [0, true], [-2]]);
    await listen('playing', 'game', { afterMs: 0 });
    await byFinger([[4, true], [2], [-4], [1, true]]);
    await page.screenshot(join(out, '2-playing.png'));
    await finger.quit();
  } else {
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
  }
  await page.screenshot(join(out, '4-quit.png'));
  const board = await page.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(BOARD_KEY)}) ?? '[]')`);
  console.log(`this console's board: ${JSON.stringify(board)}`);
  if (!board.some((entry) => entry.name === NAME && entry.score > 0)) faults.push('the score left by QUIT is on no board');
  if (wholePhone) {
    await finger.tap(spots.menu);
    await sleep(900);
    for (const game of ['A-TYPE', 'B-TYPE', '2 PLAYER']) {
      const file = game.replaceAll(/\W+/g, '-').toLowerCase();
      await finger.title(1);
      await sleep(500);
      await finger.title(0);
      await sleep(1000);
      await page.screenshot(join(out, `7-${file}.png`));
      for (const spot of spots[game]) {
        await finger.tap(spot);
        await sleep(700);
      }
      await sleep(900);
      await byFinger([[-3], [3], [0, true]]);
      await page.screenshot(join(out, `7-${file}-playing.png`));
      await finger.quit();
      // Over a score there is a MENU to go back by; without one this is the title, and nothing is there.
      await finger.tap(spots.menu);
      await sleep(700);
    }
    // Round to MARATHON again, whose title has a LEVEL and so EXIT on its sixth line.
    await finger.title(1);
    await sleep(500);
    await finger.title(5);
  } else {
    await press('Escape');
    await sleep(1300);
    // The build from before is on its title already, and this one step away from it.
    if (await page.evaluate(`${GAME}.scene.isActive('console')`)) await press('Escape');
  }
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

  if (!onlyFilm && wholePhone) {
    // The phone turned on its side in the middle of a game, and back.
    await sitDown();
    await start();
    await sleep(900);
    await finger.title(0);
    await sleep(1500);
    await byFinger([[-3], [3]]);
    const turn = async (width, height) => {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: sharp, mobile: false });
      await sleep(1200);
    };
    await turn(device.height, device.width);
    const lap = await page.evaluate(`(() => { const of = (s) => { const b = document.querySelector(s)?.getBoundingClientRect(); return b && [b.left, b.top, b.width, b.height].map(Math.round).join(); }; return { game: of('.console-game'), stage: of('#app > canvas') }; })()`);
    if ((await hasTheWholePhone()) || lap.game !== lap.stage) faults.push(`turned on its side, the game is at ${lap.game} and the stage at ${lap.stage}`);
    await press('ArrowLeft');
    await press('Space');
    await page.screenshot(join(out, '6-on-its-side.png'));
    await turn(device.width, device.height);
    if (!(await hasTheWholePhone())) faults.push('turned back upright, the game has only a strip of the phone');
    await byFinger([[2]]);
    await page.screenshot(join(out, '6-upright-again.png'));
  }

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
