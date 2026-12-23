// A brand new save from the title screen to the moment the first raid is the
// player's, played the way somebody who does not read plays it: SPACE on anything
// that asks, the key that goes where they can see they want to go, and nothing else.
//
//   node tools/playtest/firstRaid.mjs <url> <out-dir> [--port=N] [--window=1200x768 [--dpr=1.25] | --phone=portrait|iphone|small|narrow|landscape [--dpr=1] [--touch]] [--shots] [--reel=<ms>] [--catch [--ko | --miss] [--try-the-ride] [--greedy] [--late] [--home [--again]] [--full-pack]] [--live]
//
// --phone plays it in a phone's shoes (`phone.mjs`), still by keys; each picture is
// taken in touch play, as the phone shows it, with the touch pad up. --touch, with
// --phone, plays it by thumb instead: every press is a real touch (CDP's touch
// events) on the pad's own button for it - the d-pad's arm, OK, BACK, a letter's
// chip - held as long as the key would be. A press the pad has no button for at
// that moment is said (PAD: ...), counted, and made as a key, so the run goes on. --home goes
// on from the result into the hall: the PIDGEY out into the cloud and JOY in behind
// it (`base/pidgeyFindsJoy.ts`), every line read and pictured, until the player is
// their own again - and on a build from before 22 Dec 2026, Oak's tour after the
// first mission: out of Joy's Center by its mat once she is done, on with Oak to
// the POLICEMAN, and back with him to the Raid Arena and in. --again goes on
// from there to the second raid: up the runner to the fence (through the
// Arena's door first, on a build that leaves them outside), SPACE on whatever asks and the
// key the rim card's keys line names, every box and screen read and pictured,
// until the second raid is the player's.
//
// With --catch it plays on through the first raid as a newcomer follows the chip:
// walks up to the Pidgey Oak names, fights it under half HP and throws a ball (or,
// with --ko, knocks it out and goes to the second; with --miss, throws every ball at
// it at full HP, each breaking free, and runs), then walks out by the ride that
// comes for it, to the result card. MISSION 1 is all of that raid since 22 Dec 2026
// (`hub/pidgeyMission.ts`): the flags below are for a raid out for a thing too, as a
// build from before it plays, or the raid after (`raid.mjs <url> --missions=0
// --raids=1 --errands=medicine-bag`). There it fetches Joy's MEDICINE BAG the
// compass turns to (the ride home waits for it) first. With --greedy it
// goes for the raid's stake once the bag is in the pack and the ride called -
// the one a new save's first raid lays a few steps past the bag - and says
// whether a hunter is after it by the time it has the money. With --late it never
// gets to the bag: once the catch is read through it runs the raid's clock on to
// a minute left and stands there, so Oak calls the ride in without the thing and
// says to follow the compass, and it is pictured with the compass turned to the
// ride; then it walks out by that ride, the bag left lying. With --wireless, once
// the bag's lines are read, it calls Oak (O) as one fresh player of 15 Dec did,
// pictures his set beside the compass and says what it said of the way home,
// and puts it away (O). While Oak calls the ride in, the view's glance out to it
// and back (`WorldScene.glanceAtTheRide`) is pictured along its way.
//
// --film films it to be watched, and heard: thirty pictures a second of it in `<out>/reel`,
// played by somebody who reads each box, with everything the game asked of the sound in
// `<out>/soundtrack.json` for `tools/music/soundtrack.mjs` to play again. Give the address
// `?films` as well, or a stepped game leaves its films out.
//
// It presses real keys into the real scene on stepped 60fps frames, so the seconds
// it reports are game seconds, with a quarter of a second of a person's reaction
// charged before each press. --live plays the same walk at real speed on a plain
// build (`npx vite build`, no test mode), nothing paused or stepped: the game runs
// on its own clock while the driver reads it and presses, so its seconds are the
// wall clock's, roughly - the one real-speed pass, for how it plays on the glass. Every line is what happened: the time, the presses so
// far, and what changed on the screen. At the end it prints the barriers in order and
// the totals, and writes them to `<out>/first-raid.json`. Run it on a test-mode build
// (`tools/playtest/README.md`). Exit code 1 is a raid never reached.
import { mkdirSync, writeFileSync } from 'node:fs';
import { PIXEL_WINDOW, attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, atTheEdge, edgeShows, sceneIs } from './deploy.mjs';
import { WAY_TILE, followTheWay } from './followTheWay.mjs';
import { watchTheOpening } from './openBoard.mjs';
import { pageKeepsStep, tweensKeepStep, WRITE_DOWN_THE_SOUND } from './feel/steppedPage.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:5173/', out = 'first-raid-shots'] = args.filter((arg) => !arg.startsWith('--'));
mkdirSync(out, { recursive: true });
// --dpr=1 draws the same CSS layout at a seventh of the pixels, for a loaded machine.
const phone = option('phone') && DEVICES[option('phone')] ? { ...DEVICES[option('phone')], ...(option('dpr') ? { deviceScaleFactor: Number(option('dpr')) } : {}) } : undefined;
if (option('phone') && !phone) {
  throw new Error(`unknown phone ${option('phone')}`);
}
const [windowWidth, windowHeight] = phone ? [phone.width, phone.height] : (option('window') ?? `${PIXEL_WINDOW.width}x${PIXEL_WINDOW.height}`).split('x').map(Number);
const window = { width: windowWidth, height: windowHeight };
const goHome = args.includes('--home');
const fullPack = args.includes('--full-pack');
const shots = args.includes('--shots');
const playCatch = args.includes('--catch');
const knockOut = args.includes('--ko');
// --miss: every ball thrown at the Pidgey breaks free, all three, and then RUN - the
// ball-first newcomer of the 12 Dec bug hunt (F2), one in three of whom misses so.
const missEvery = args.includes('--miss');
// Walks to the ride first, while it waits for the mission's thing, and steps on it.
const tryTheRide = args.includes('--try-the-ride');
const greedy = args.includes('--greedy');
const late = args.includes('--late');
const wireless = args.includes('--wireless');
const live = args.includes('--live');
const touch = args.includes('--touch');
if (touch && !phone) {
  throw new Error('--touch plays by thumb on a phone: give --phone too');
}
// After --home, on again as the same newcomer to the second raid's landing.
const again = args.includes('--again');
// --seed=7 deals the first raid that seed (the hub draws it with `crypto.getRandomValues`), to play one raid before and after a change.
const seed = option('seed');
// --reel=500 keeps a picture every 500ms of it, whatever is happening, in `<out>/reel`: the whole way in to look
// through for a moment that has nothing in it. Each line printed gives its own second, so a picture's number finds it.
const film = args.includes('--film');
const reelMs = Number(option('reel') ?? (film ? 1000 / 30 : 0));
if (reelMs) {
  mkdirSync(`${out}/reel`, { recursive: true });
}
const address = url;
const FRAME_MS = 1000 / 60;
const REACTION_MS = 250;
/** Frames stood on one tile with no step under way before a held run is taken to have stopped short. */
const STALL_FRAMES = 20;
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
let failed = false;
try {
  const page = await browser.openPage('about:blank');
  if (phone) {
    await emulateDevice(page, phone);
  } else if (option('dpr')) {
    // A laptop's window on a screen of that ratio - 1.25 is Windows' 125% - held for the whole run, as a real screen's is.
    await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: Number(option('dpr')), mobile: false });
  }
  await page.send('Page.navigate', { url: address });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
  await page.evaluate(`localStorage.clear()`);
  await page.send('Page.navigate', { url: address });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
  if (seed !== undefined) {
    await page.evaluate(`(() => { const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (into) => { if (into instanceof Uint32Array && into.length === 1) { into[0] = ${Number(seed)} >>> 0; return into; } return real(into); }; })()`);
  }
  if (!live) {
    await page.evaluate(`${GAME}.pauseLoop()`);
  }
  if (film) {
    await page.evaluate(tweensKeepStep(FRAME_MS));
    await page.evaluate(pageKeepsStep(FRAME_MS));
    await page.evaluate(WRITE_DOWN_THE_SOUND);
  }

  let clockMs = 0;
  let presses = 0;
  let shotNumber = 0;
  const log = [];
  let stageStart = { clockMs: 0, presses: 0 };
  const stages = [];
  const step = async (count) => {
    clockMs += count * FRAME_MS;
    await (live ? new Promise((done) => setTimeout(done, count * FRAME_MS)) : page.evaluate(film ? `window.__step(${count})` : `${GAME}.stepFrames(${count}, ${FRAME_MS})`));
  };
  let reeled = 0;
  const frames = async (count) => {
    for (let left = count; left > 0; ) {
      const next = reelMs ? Math.min(left, Math.max(1, Math.ceil((reeled * reelMs - clockMs) / FRAME_MS - 1e-3))) : left;
      await step(next);
      left -= next;
      if (reelMs && clockMs >= reeled * reelMs - 1e-3) {
        await page.screenshot(`${out}/reel/${String(reeled).padStart(5, '0')}.${film ? 'jpg' : 'png'}`);
        reeled += 1;
      }
    }
  };
  const wait = (ms) => frames(Math.max(1, Math.round(ms / FRAME_MS)));
  const stamp = () => `${(clockMs / 1000).toFixed(1).padStart(6)}s ${String(presses).padStart(3)} presses`;
  const say = (what) => {
    log.push({ seconds: Number((clockMs / 1000).toFixed(1)), presses, what });
    console.log(`${stamp()}  ${what}`);
  };
  const shot = async (name) => {
    if (shots) {
      // A key press takes a phone out of touch play; a touch puts it back, as the phone would show it.
      if (phone) {
        await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
        await frames(2);
      }
      shotNumber += 1;
      await page.screenshot(`${out}/${String(shotNumber).padStart(2, '0')}-${name}.png`);
    }
  };
  // The pad's button for a key, where a thumb would press it: an arm of the d-pad a
  // third of its width out from the middle, or the middle of OK, BACK or a chip.
  const padPoint = (code) =>
    page.evaluate(`((code) => {
      const shown = (node) => { if (!node) return null; const r = node.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r : null; };
      if (code.startsWith('Arrow')) {
        const r = shown(document.querySelector('.touch-pad .tp-dpad'));
        if (!r) return null;
        const [dx, dy] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[code];
        return { x: r.left + r.width / 2 + (dx * r.width) / 3, y: r.top + r.height / 2 + (dy * r.height) / 3 };
      }
      const r = [...document.querySelectorAll('.touch-pad [data-key="' + code + '"]')].map(shown).find(Boolean);
      return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
    })(${JSON.stringify(code)})`);
  const padMissing = [];
  let touching = null;
  const keyDown = async (code) => {
    if (!touch) return page.keyDown(code);
    const at = await padPoint(code);
    if (!at) {
      padMissing.push(code);
      say(`PAD: no button for ${code} here - pressed as a key`);
      touching = { key: code };
      return page.keyDown(code);
    }
    touching = { at };
    return page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
  };
  const keyUp = async (code) => {
    const was = touching;
    touching = null;
    if (!touch || was?.key) return page.keyUp(code);
    return page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  /** A named stretch of the way in, with what it cost. */
  const stage = (name) => {
    stages.push({
      name,
      seconds: Number(((clockMs - stageStart.clockMs) / 1000).toFixed(1)),
      presses: presses - stageStart.presses,
    });
    stageStart = { clockMs, presses };
    say(`-- ${name}`);
  };
  /** In a film, a box is read before it is pressed on: once it has all been said, for as long as it is long. */
  const read = async () => {
    const box = () => page.evaluate(`(() => {
      const up = ${GAME}.scene.scenes.find((each) => each.sys.isActive() && each.dialogBox?.visible === true)?.dialogBox;
      return up ? { typing: up.isCurrentMessageComplete === false, said: up.textObject?.text?.length ?? 0 } : null;
    })()`);
    for (let guard = 0; guard < 80 && (await box())?.typing; guard += 1) {
      await wait(50);
    }
    await wait(Math.min(1300, 450 + 14 * ((await box())?.said ?? 0)));
  };
  const tap = async (code) => {
    await (film && code === 'Space' ? read() : wait(REACTION_MS));
    presses += 1;
    await keyDown(code);
    await frames(2);
    await keyUp(code);
    await frames(2);
  };
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  const active = (key) => page.evaluate(sceneIs(key));
  const boxUp = () => base(`b.sys.isActive() && b.dialogBox?.visible === true`);
  const boxLine = () => base(`b.dialogBox?.textObject?.text ?? ''`);
  /** The question in the box, whole: a question is its own prompt, not the dialogue's typing. */
  const questionLine = () => base(`(b.boxQuestion?.prompt.questionLines ?? []).join(' ')`);

  /** Presses through whatever the room's box is saying, as somebody who is not reading it does. */
  const mash = async (why) => {
    let boxes = 0;
    let lastLine = null;
    for (let guard = 0; guard < 80 && (await boxUp()); guard += 1) {
      if (await base(`Boolean(b.boxQuestion)`)) {
        return boxes;
      }
      const line = await boxLine();
      if (line.slice(0, 12) !== lastLine?.slice(0, 12)) {
        boxes += 1;
        lastLine = line;
        // What is said in the hall and at the rail, each box read and pictured whole once it has typed out.
        const read = why === 'The hall' || why === 'The rail';
        if (read) {
          for (let typing = 0; typing < 40 && (await base(`b.dialogBox?.isCurrentMessageComplete === false`)); typing += 1) {
            await wait(50);
          }
          await shot(why === 'The hall' ? 'the-hall-says' : 'the-rail-says');
        }
        say(`${why} says: ${(read ? await boxLine() : line).replaceAll('\n', ' ')}`);
      }
      await tap('Space');
    }
    return boxes;
  };

  /**
   * A ride called while out of sight is on its way until the player sees it
   * come in (`RunSession.ridesComing`): the frame the list empties, mid-walk,
   * it is said and pictured, and pictured again 36 frames on, once it has
   * rolled in out of the cloud - so a run shows the ride arriving in view.
   * Called once a walked frame, it adds no frame of its own.
   */
  let ridesComing = 0;
  let framesSinceSeen = null;
  const rideSeen = async (coming) => {
    if (ridesComing > 0 && coming < ridesComing) {
      say('the ride comes in, in sight');
      await shot('the-ride-comes-in');
      framesSinceSeen = 0;
    } else if (framesSinceSeen !== null && (framesSinceSeen += 1) >= 36) {
      await shot('the-ride-is-in');
      framesSinceSeen = null;
    }
    ridesComing = coming;
  };

  /**
   * A walk from where the player stands to the first of some tiles, a held key
   * to a straight run. A run that stops short - the goal is the tile a figure or
   * a thing stands on, met from beside it, or somebody walked into the way -
   * ends once the player has stood on one tile for `STALL_FRAMES` with no step
   * under way, and the walk is planned again from there. Held to the end of a
   * 2000-frame guard instead, every catch cost about 33 seconds of nothing.
   */
  const walk = async (goalsExpression, what, on = base, replans = 2) => {
    // The shortest walk with straight runs in it, as a person walks: steps to the
    // nearest goal from every tile, then down them the way already faced first.
    // A plain breadth-first route turned on nearly every other tile across open
    // ground, and stood the reaction at each corner - a walk no player makes,
    // and one the lift's hunter caught (round 4 of the first-session critic).
    const route = await on(`(() => { const goals = ${goalsExpression};
      const c = b.collision ?? b.collisionData, H = c.length, W = c[0].length, s = b.currentTile, id = (x, y) => y * W + x;
      const dist = new Map(); const queue = [];
      for (const g of goals) { if (!dist.has(id(g.x, g.y))) { dist.set(id(g.x, g.y), 0); queue.push([g.x, g.y]); } }
      for (let head = 0; head < queue.length && !dist.has(id(s.x, s.y)); head += 1) { const [x, y] = queue[head];
        for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist.has(id(nx, ny))) continue;
          if (!(nx === s.x && ny === s.y) && b.isBlocked({ x: nx, y: ny })) continue;
          dist.set(id(nx, ny), dist.get(id(x, y)) + 1); queue.push([nx, ny]); } }
      if (!dist.has(id(s.x, s.y))) return null;
      const ways = Math.abs(goals[0].x - s.x) > Math.abs(goals[0].y - s.y) ? [[-1,0,'left'],[1,0,'right'],[0,-1,'up'],[0,1,'down']] : [[0,-1,'up'],[0,1,'down'],[-1,0,'left'],[1,0,'right']];
      const steps = []; let x = s.x, y = s.y;
      while (dist.get(id(x, y)) > 0) { const here = dist.get(id(x, y));
        const faced = ways.find((way) => way[2] === steps.at(-1));
        const [dx, dy, k] = [...(faced ? [faced] : []), ...ways].find(([wx, wy]) => dist.get(id(x + wx, y + wy)) === here - 1);
        steps.push(k); x += dx; y += dy; }
      return steps; })()`);
    if (!route) {
      // The world is let move on before the walk is given up, so a caller that plans
      // again finds it changed. A hunter caught the player in a pocket with one way
      // out, stood in it, and his line was still to come: planned again at once,
      // forty walks went by in no game time at all, the line never came up to be
      // read, and the raid "never ended" (1366x768 at 125%, 10 Dec 2026).
      await wait(300);
      throw new Error(`nothing walks to ${what}`);
    }
    const runs = [];
    for (const step of route) {
      if (runs.at(-1)?.direction === step) {
        runs.at(-1).tiles += 1;
      } else {
        runs.push({ direction: step, tiles: 1 });
      }
    }
    say(`walks to ${what}: ${route.length} tiles, ${runs.length} key${runs.length === 1 ? '' : 's'}`);
    for (const run of runs) {
      await wait(REACTION_MS);
      presses += 1;
      const from = await on(`({ ...b.currentTile })`);
      await keyDown(KEY[run.direction]);
      let stalled = false;
      let gone = false;
      let still = 0;
      let last = `${from.x},${from.y}`;
      for (let guard = 0; guard < 2000; guard += 1) {
        await frames(1);
        const at = await on(`({ ...b.currentTile, moving: Boolean(b.targetTile), gone: !b.sys.isActive() || b.leaving === true || Boolean(b.dialogBox?.visible), coming: b.runSession?.ridesComing?.length ?? 0 })`);
        await rideSeen(at.coming);
        const walked = Math.abs(at.x - from.x) + Math.abs(at.y - from.y);
        if (at.gone || walked >= run.tiles || (walked === run.tiles - 1 && at.moving)) {
          gone = at.gone;
          break;
        }
        const here = `${at.x},${at.y}`;
        still = here === last && !at.moving ? still + 1 : 0;
        last = here;
        if (still >= STALL_FRAMES) {
          stalled = true;
          break;
        }
      }
      await keyUp(KEY[run.direction]);
      for (let guard = 0; guard < 40 && (await on(`Boolean(b.targetTile) && b.sys.isActive()`)); guard += 1) {
        await frames(1);
      }
      if (gone) {
        return;
      }
      if (stalled) {
        const arrived = await on(`(() => { const goals = ${goalsExpression}; return goals.some((g) => g.x === b.currentTile.x && g.y === b.currentTile.y); })()`);
        if (!arrived && replans > 0) {
          await walk(goalsExpression, what, on, replans - 1);
        }
        return;
      }
    }
  };

  const settleInto = async (key, what) => {
    for (let guard = 0; guard < 900 && !(await active(key)); guard += 1) {
      await wait(100);
    }
    if (!(await active(key))) {
      throw new Error(`never reached ${what}`);
    }
  };

  await shot('title');
  say('the title');
  if (film) {
    // Looked at a moment, touched - and it is that first press a browser lets the music be heard after - and listened to.
    await wait(1200);
    await page.evaluate('window.__pressed()');
    await tap('ArrowDown');
    await tap('ArrowUp');
    await wait(9000);
  }
  await tap('Space');
  await settleInto('base', 'the rail');
  // A new game's first look comes down from over the pit to the rail (`base/hallOpening.ts`):
  // watched, as a newcomer watches it, rather than pressed through.
  for (let guard = 0; guard < 30 && (await base(`b.opening !== null`)); guard += 1) {
    await wait(100);
  }
  await wait(600);
  stage('Title to the rail');
  await shot('rail');
  await mash('Oak');
  const hereTile = await base(`({ ...b.currentTile, choosing: b.choosing })`);
  say(`stands at ${hereTile.x},${hereTile.y}`);
  // The ball in front of them, as anybody walks straight up the runner to the rail.
  await tap('ArrowUp');
  await wait(300);
  for (let guard = 0; guard < 8 && (await base(`b.currentTile.y > 53`)); guard += 1) {
    await tap('ArrowUp');
    await wait(300);
  }
  await shot('at-the-ball');
  await tap('Space');
  await wait(400);
  await shot('asked');
  for (let guard = 0; guard < 12 && !(await base(`Boolean(b.boxQuestion)`)); guard += 1) {
    await wait(100);
  }
  say(`asked: ${(await questionLine()) || (await boxLine())}`);
  for (let guard = 0; guard < 12 && !(await base(`Boolean(b.boxQuestion)`)); guard += 1) {
    await tap('Space');
    await wait(300);
  }
  // Somebody who does not read presses on. If that was NOT NOW they are back where
  // they started, and try again, this time across to the other answer.
  await tap('Space');
  await wait(300);
  if (await base(`b.choosing === true && !b.leaving`)) {
    say('that press said NOT NOW, so back round, and across to YES');
    await tap('Space');
    await wait(300);
    await tap('ArrowLeft');
    await tap('Space');
  }
  await wait(500);
  for (let guard = 0; guard < 300 && !(await base(`b.sys.isActive() && b.ready`)); guard += 1) {
    await wait(100);
  }
  await wait(400);
  stage('Choosing a partner');
  await shot('chosen');
  await mash('Oak');
  // BLUE comes up for his ball, has his say and vaults the rail (`rivalAtTheRail`
  // while he is about, on tweens that keep the wall clock), and Oak answers him.
  for (let guard = 0; guard < 600 && (await base(`Boolean(b.rivalAtTheRail) || (b.dialogBox?.visible === true && !b.boxQuestion)`)); guard += 1) {
    if (await boxUp()) {
      await mash('The hall');
    } else {
      await wait(100);
    }
  }
  stage('Oak after the choice');
  await shot('oak-done');

  // A new game chooses its partner at the rail, so it is in the hall already:
  // no lab door, no yard and no Arena door between the choice and the jump.
  for (let guard = 0; guard < 40 && !(await base(`b.sys.isActive() && b.ready && !b.leaving`)); guard += 1) {
    await wait(100);
  }

  // Up the runner, and press at whatever stops them at the fence.
  await walk(`b.arenaRim.filter((tile) => tile.x === b.currentTile.x)`, 'the fence, straight ahead');
  await wait(200);
  stage('Up to the rail');
  await shot('at-the-rail');
  await tap('Space');
  const jumping = `Boolean(${GAME}.scene.getScene('base')?.jump)`;
  if (!(await page.evaluate(jumping))) {
    // Whoever speaks at the rail first - BLUE vaulting over ahead of them, then
    // Oak - says it in boxes with a beat between, so the box goes down and up
    // again: press through each, and SPACE at the fence again once nobody is
    // speaking, until they are at the edge with JUMP up, or jumping.
    for (let guard = 0; guard < 60 && !(await page.evaluate(jumping)) && !(await page.evaluate(atTheEdge)); guard += 1) {
      if (await base(`Boolean(b.boxQuestion)`)) {
        // The partner's "Is BULBASAUR your choice?" can come, on a slow phone,
        // after the driver is already at the fence.
        say(`asked first: ${await questionLine()}`);
        await wait(600);
        await tap('Space');
      } else if (await boxUp()) {
        await mash('The rail');
      } else if (await base(`b.sys.isActive() && b.ready && !b.leaving && !b.edge`)) {
        await tap('Space');
        await wait(200);
      } else {
        await wait(50);
      }
    }
    if (await page.evaluate(atTheEdge)) {
      // Everybody up on the sill beside them, and a look at it before the press.
      await wait(600);
      await shot('looking-down');
      say(`at the edge: ${await page.evaluate(`JSON.stringify(${edgeShows})`)}`);
      await tap('Space');
    }
  }
  stage('Looking down');
  // Everything from here is the game's own, and nobody has to do anything.
  const jumpShots = new Set();
  const seen = new Set();
  for (let guard = 0; guard < 900 && !(await active('world')); guard += 1) {
    await wait(50);
    const moment = await base(`b.jump ? (b.jump.breath ? 'breath' : b.jump.dive?.diving ? 'dive' : b.jump.elapsedMs < 640 ? 'hop' : 'fall') : 'none'`);
    if (!seen.has(moment)) {
      seen.add(moment);
      say(`the jump: ${moment}`);
    }
    const key = `${moment}-${Math.floor(clockMs / 400)}`;
    if (shots && !jumpShots.has(key) && jumpShots.size < 14) {
      jumpShots.add(key);
      await shot(`jump-${moment}`);
    }
  }
  stage('The jump');
  for (let guard = 0; guard < 300 && (await page.evaluate(`Boolean(${GAME}.scene.getScene('world')?.arrival)`)); guard += 1) {
    await wait(50);
    if (shots && guard % 8 === 0) {
      await shot('landing');
    }
  }
  stage('The landing');
  await shot('landed');
  const world = (expression) => page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); return ${expression}; })()`);
  for (let guard = 0; guard < 60 && (await world(`w.dialogBox?.visible === true`)); guard += 1) {
    say(`the raid says: ${String(await world(`w.dialogBox?.textObject?.text ?? ''`)).replaceAll('\n', ' ')}`);
    await tap('Space');
  }
  await wait(300);
  await shot('the-raid-is-yours');
  stage('The raid opens');
  // What this raid laid to be greedy for: a run --greedy is not dealt one can be stopped here and started again.
  say(`the stake: ${await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('world'); const at = (b.runSession?.plan?.loot[b.currentMap.id] ?? []).find((piece) => piece.id === b.currentMap.id + '/stake'); return at ? at.quantity + ' ' + at.itemId + ' at ' + at.position.x + ',' + at.position.y : 'none'; })()`)}`);
  if (playCatch) {
    const inWorld = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('world'); return ${expression}; })()`);
    const fightView = () => page.evaluate(`${GAME}.scene.getScene('battle').describeForTest()`);
    /** Moves the battle cursor onto the first command that starts with `prefix`, and presses it. */
    const choose = async (prefix) => {
      for (let guard = 0; guard < 40; guard += 1) {
        const view = await fightView();
        const index = (view.commands ?? []).findIndex((command) => command.startsWith(prefix));
        if (index < 0) {
          return false;
        }
        if (view.cursor === index) {
          await tap('Space');
          return true;
        }
        // A snake through the commands: right, right, down, left, left, up
        // visits every one of a two-by-two and of the three-by-two with HEAL,
        // where right, down, left, up only went round the four under BALL.
        await tap(['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowUp'][guard % 6]);
      }
      throw new Error(`the cursor never reached ${prefix}`);
    };
    /** A fight played to its end: the Pidgey Oak named is caught (or knocked out), anything else wild is run from. */
    const fight = async (target) => {
      let lastLine = '';
      let stalled = 0;
      let toldToThrow = false;
      let movesShown = false;
      for (let guard = 0; guard < 600 && (await active('battle')); guard += 1) {
        const view = await fightView();
        if (view.message && view.message.text !== lastLine) {
          lastLine = view.message.text;
          stalled = 0;
          toldToThrow ||= lastLine.includes('BALL it now!');
          say(`the fight says: ${lastLine}`);
          if (target && /Weaken it with FIGHT|^(OAK: )?Hurt\?|BALL it now!/.test(lastLine)) {
            // The teaching fight's lessons, once each line has typed out.
            await wait(1200);
            await shot('lesson');
          }
          if (view.trainer && /warming up/.test(lastLine)) {
            // BLUE beaten, in his own name as the rest of what he says (`trainerBeatenLine`).
            await wait(1200);
            await shot('the-hunter-beaten');
          }
        } else if ((stalled += 1) > 40) {
          throw new Error(`the fight stopped moving: ${JSON.stringify(view)}`);
        }
        if (view.busy || !view.foe) {
          await wait(200);
        } else if (view.mode === 'nickname') {
          await tap('ArrowDown');
          await tap('Space');
        } else if (view.mode === 'naming') {
          await tap('Escape');
        } else if (view.mode === 'party') {
          await tap('ArrowRight');
          await tap('Space');
        } else if (!(view.commands?.length > 0) || !['main', 'moves', 'balls'].includes(view.mode)) {
          // A line being read (mode 'events'), whatever command labels are still drawn under it.
          await tap('Space');
        } else if (view.mode === 'main') {
          // A newcomer throws when the fight says to, or once the foe's bar is under half -
          // never at a trainer's Pokémon: BLUE can catch up mid-catch at forty seconds, and the
          // driver threw at his Eevee until the fight stood still (the first-missions hunt, 6 Dec 2026).
          const catchNow = target && !view.trainer && !knockOut && view.foe.hp > 0 && (toldToThrow || view.foe.hp <= view.foe.maxHp / 2);
          if (target && missEvery) {
            // Thrown at full HP, straight away, until there is none left.
            const ballsLeft = await page.evaluate(`${GAME}.scene.getScene('battle').bag.count('poke-ball')`);
            await choose(ballsLeft > 0 ? 'BALL' : 'RUN');
          } else if (catchNow) {
            await shot('ball-now');
            await choose('BALL');
          } else if (target || view.trainer) {
            await choose('FIGHT');
          } else if (!(await choose('RUN'))) {
            await choose('FIGHT');
          }
        } else if (view.mode === 'balls' && target && missEvery) {
          // The ball is thrown on this press, and every one of its shakes rolled high, so it
          // breaks free; only for the press, as Phaser's own drawing reads the same dice.
          await page.evaluate(`(Math.trueRandom ??= Math.random, Math.random = () => 0.99, true)`);
          await tap('Space');
          await page.evaluate(`(Math.random = Math.trueRandom, true)`);
        } else if (view.mode === 'moves') {
          if (target && !movesShown) {
            movesShown = true;
            await shot('the-moves');
          }
          const move = view.moves.find((each) => each.power > 0 && each.pp > 0) ?? view.moves[0];
          await choose(move.name.toUpperCase().slice(0, 6));
        } else {
          await tap('Space');
        }
      }
      for (let guard = 0; guard < 300 && !(await active('world')) && !(await active('extraction')); guard += 1) {
        await wait(100);
      }
      await wait(400);
    };
    /** Whatever the raid is saying, read through. */
    // A picture of what the raid says waits for the whole line, or it shows a box still typing its first letter.
    const lineShot = async (name) => {
      for (let guard = 0; shots && guard < 80 && (await inWorld(`b.dialogBox?.visible === true && !b.dialogBox.isCurrentMessageComplete`)); guard += 1) {
        await wait(50);
      }
      await shot(name);
    };
    const readOn = async () => {
      for (let guard = 0; guard < 60 && (await inWorld(`b.sys.isActive() && b.dialogBox?.visible === true`)); guard += 1) {
        const line = String(await inWorld(`b.dialogBox?.textObject?.text ?? ''`)).replaceAll('\n', ' ');
        say(`the raid says: ${line}`);
        // The hunter's words as he catches up are pictured, whole.
        if (/^BLUE: "/.test(line)) {
          await lineShot('the-hunter-says');
        }
        // Oak calling the ride in, once the mission's thing is in the pack,
        // and the view's glance out to it and back while he says so.
        // The box cannot be pressed on until the view is home, so the glance is
        // pictured as it goes, the line typing under it, before the whole line is.
        if (/^OAK: (Leave it|.*(coming to|here at|on its way))/.test(line)) {
          for (let guard = 0; guard < 12 && (await inWorld(`b.rideGlance != null`)); guard += 1) {
            await shot('the-ride-glance');
            await wait(400);
          }
          await lineShot('oak-calls-the-ride');
        }
        // Oak taking the catch to JOY, and JOY ringing in to give her bag, each on the caller's plate.
        if (/^OAK: Caught it! Let's get/.test(line)) {
          await lineShot('oak-takes-it-to-joy');
        }
        // --miss: no catch, and Oak's word before JOY rings in all the same.
        if (/^OAK: (Out of BALLS|No catch)/.test(line)) {
          await lineShot('oak-no-catch');
        }
        if (/^JOY: /.test(line)) {
          await lineShot('joy-on-the-line');
        }
        await tap('Space');
      }
    };
    const chip = () => inWorld(`b.wayCache?.cue ?? null`);
    const pidgeys = () => inWorld(`b.currentMap.entities.filter((e) => e.pokemon && !b.wasMet(e) && b.entityHeldTiles(e).some((t) => Math.abs(t.x - b.currentTile.x) + Math.abs(t.y - b.currentTile.y) < 24)).map((e) => e.id + '@' + b.entityHeldTiles(e)[0].x + ',' + b.entityHeldTiles(e)[0].y)`).catch(() => null);
    say(`the chip: ${await chip()}; wild figures standing: ${JSON.stringify(await pidgeys())}`);
    stageStart = { clockMs, presses };
    for (let attempt = 0; attempt < 8; attempt += 1) {
      if (await active('battle')) {
        await fight(false);
        await readOn();
        continue;
      }
      const target = await inWorld(`(() => { const f = b.firstCatchFigure(); return f ? { id: f.id, at: b.entityHeldTiles(f)[0] } : null; })()`);
      if (!target) {
        break;
      }
      const beside = `[[0,1],[0,-1],[1,0],[-1,0]].map(([dx, dy]) => ({ x: ${target.at.x} + dx, y: ${target.at.y} + dy }))`;
      await walk(beside, `the Pidgey at ${target.at.x},${target.at.y}`, inWorld);
      await readOn();
      if (await active('battle')) {
        continue;
      }
      const here = await inWorld(`({ ...b.currentTile })`);
      const face = here.x < target.at.x ? 'ArrowRight' : here.x > target.at.x ? 'ArrowLeft' : here.y < target.at.y ? 'ArrowDown' : 'ArrowUp';
      await tap(face);
      await tap('Space');
      await readOn();
      for (let guard = 0; guard < 60 && !(await active('battle')); guard += 1) {
        await wait(100);
      }
      if (await active('battle')) {
        await fight(true);
        // Oak's word on the way back from the catch, before it is read through.
        if (await inWorld(`b.dialogBox?.visible === true`)) {
          await lineShot('oak-after-the-catch');
        }
        await readOn();
        await shot('after-the-fight');
        say(`the chip: ${await chip()}; wild figures standing: ${JSON.stringify(await pidgeys())}`);
      }
    }
    let triedTheRide = false;
    let grabbed = false;
    stage('The catch');
    await shot('after-the-catch');
    // --late: the clock run on to a minute and a second left with the bag still lying out there.
    if (late) {
      await readOn();
      // Joy's ribbon gone first: a minute of walking about would have seen it off.
      for (let guard = 0; guard < 60 && (await inWorld(`b.missionStamp != null`)); guard += 1) {
        await wait(100);
      }
      const left = await inWorld(`b.runSession.manager.remainingMs()`);
      await inWorld(`(b.runSession.manager.tick(${Math.max(0, left - 61_000)}), true)`);
      say(`ran the clock on to ${Math.round((await inWorld(`b.runSession.manager.remainingMs()`)) / 1000)}s left`);
      for (let guard = 0; guard < 60 && !(await inWorld(`b.dialogBox?.visible === true`)); guard += 1) {
        await wait(100);
      }
      await readOn();
      say(`the chip at the minute: ${await chip()}`);
      await wait(600);
      await shot('compass-at-the-minute');
    }
    // A walk is cut short by whatever the raid says on the way - a find, a pack too full - so it is tried again.
    for (let attempt = 0; attempt < 40 && !(await active('extraction')); attempt += 1) {
      if (await active('battle')) {
        await fight(false);
      }
      await readOn();
      // A raid out for the ladder's guided mission waits for its thing before any ride comes (`missionRideHeld`).
      const thing = await inWorld(`(() => { const p = b.runSession?.plan?.guidedMission; if (!p || b.runSession.missionRideCalled) return null; const at = Object.values(b.runSession.plan.loot).flat().find((piece) => piece.id === 'errand-' + p.errandId); return at && !b.collectedLootIds.has(at.id) ? at.position : null; })()`).catch(() => null);
      if (thing && tryTheRide && !triedTheRide) {
        await shot('compass-to-the-mission');
        const ride = await inWorld(`(() => { const t = b.currentTile; return [...b.runSession.plan.extractionPoints].filter((p) => p.mapId === b.currentMap.id).sort((p, q) => Math.abs(p.position.x - t.x) + Math.abs(p.position.y - t.y) - Math.abs(q.position.x - t.x) - Math.abs(q.position.y - t.y))[0]?.position ?? null; })()`);
        const near = { x: ride.x + 3, y: ride.y };
        await walk(`[${JSON.stringify(near)}]`, `the road by the waiting ride`, inWorld).catch((error) => say(String(error.message)));
        if (await inWorld(`b.currentTile.x === ${near.x} && b.currentTile.y === ${near.y} && !b.dialogBox.visible`)) {
          await wait(800);
          await shot('the-ride-from-the-road');
        }
        await walk(`[${JSON.stringify(ride)}]`, `the waiting ride at ${ride.x},${ride.y}`, inWorld).catch((error) => say(String(error.message)));
        // A hunter can stop the walk short: it is tried again once the fight is done.
        const there = await inWorld(`b.currentTile.x === ${ride.x} && b.currentTile.y === ${ride.y}`);
        if (!there) {
          await readOn();
          continue;
        }
        triedTheRide = true;
        await wait(1500);
        await shot('the-ride-waits');
        await readOn();
        await shot('the-ride-still-waits');
        continue;
      }
      if (thing) {
        // --full-pack: the pack filled with Potions before the walk to the thing, as a newcomer who took everything fills it.
        if (fullPack) {
          say(`filled the pack: ${await inWorld(`(() => { let n = 0; while (b.bag.add('potion', 1)) n += 1; return n; })()`)} Potions`);
        }
        await walk(`[${JSON.stringify(thing)}]`, `the mission's thing at ${thing.x},${thing.y}`, inWorld).catch((error) => say(String(error.message)));
        await lineShot('the-mission-said');
        await readOn();
        await shot('compass-home');
        if (wireless) {
          await tap('KeyO');
          for (let guard = 0; guard < 40 && !(await inWorld(`b.describeForTest().wireless !== null`)); guard += 1) {
            await wait(100);
          }
          await wait(900);
          // It opens on whatever matters most - a hunter close by - so it is tuned along to the way home.
          for (let guard = 0; guard < 8 && (await inWorld(`b.describeForTest().wireless?.tuned`)) !== 'home'; guard += 1) {
            await tap('ArrowLeft');
            await wait(300);
          }
          await wait(600);
          const set = await inWorld(`b.describeForTest().wireless`);
          // The needle is one of the compass's sixteen points, 0 north and 4 east.
          const needle = await inWorld(`b.describeForTest().raid?.way?.needle ?? null`);
          const points = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
          say(`Oak's wireless, tuned to ${set?.tuned ?? '?'}: "${set?.says ?? ''}"; the needle under the clock points ${needle === null ? '?' : points[needle]}`);
          await shot('oaks-wireless-home');
          await tap('KeyO');
          for (let guard = 0; guard < 40 && (await inWorld(`b.describeForTest().wireless !== null`)); guard += 1) {
            await wait(100);
          }
        }
        stage('The mission');
        await shot('the-mission-found');
        continue;
      }
      // --greedy: the stake, once the thing is in the pack and its ride called.
      const stake =
        greedy && !grabbed
          ? await inWorld(`(() => { if (!b.runSession.missionRideCalled) return null; const at = (b.runSession.plan.loot[b.currentMap.id] ?? []).find((piece) => piece.id === b.currentMap.id + '/stake'); return at && !b.collectedLootIds.has(at.id) ? at.position : null; })()`).catch(() => null)
          : null;
      if (stake) {
        await shot('the-stake-glints');
        say(`goes for the stake at ${stake.x},${stake.y}: ${JSON.stringify(await inWorld(`({ from: { ...b.currentTile }, hunted: b.hunterPackHere()?.lead(b.currentTile) !== undefined })`))}`);
        await walk(`[${JSON.stringify(stake)}]`, `the stake at ${stake.x},${stake.y}`, inWorld).catch((error) => say(String(error.message)));
        if (await inWorld(`b.collectedLootIds.has(b.currentMap.id + '/stake')`)) {
          grabbed = true;
          say(`took the stake; a hunter after the player: ${await inWorld(`(() => { const h = b.hunterPackHere()?.lead(b.currentTile); return h ? h.position.x + ',' + h.position.y + ' ' + h.mode : 'none'; })()`)}`);
          await lineShot('the-stake-taken');
        }
        await readOn();
        continue;
      }
      const exit = await inWorld(`b.nearestExitCue()?.position ?? null`).catch(() => null);
      if (!exit) {
        await wait(300);
        continue;
      }
      await walk(`[${JSON.stringify(exit)}]`, `the way out at ${exit.x},${exit.y}`, inWorld).catch((error) => say(String(error.message)));
      // Got there, the raid is ending; stopped short by somebody in the way, the
      // walk goes on at once, as a person's would - stood three seconds waiting
      // for an ending that was not coming, BLUE caught the player in the plaza.
      const there = await inWorld(`b.currentTile.x === ${exit.x} && b.currentTile.y === ${exit.y}`).catch(() => true);
      for (let guard = 0; there && guard < 30 && !(await active('extraction')); guard += 1) {
        await wait(100);
      }
    }
    for (let guard = 0; guard < 300 && !(await active('extraction')); guard += 1) {
      await wait(100);
    }
    await wait(1500);
    if (!(await active('extraction'))) {
      await shot('never-out');
      throw new Error('the raid never ended');
    }
    stage('Out');
    // The raid's rides are behind it: the harbour has none on their way, and
    // its nothing is no ride coming into sight.
    ridesComing = 0;
    framesSinceSeen = null;
    const resultWords = async () =>
      (await page.evaluate(`document.querySelector('[aria-label="Raid result"]')?.innerText ?? ''`)).replace(/\s+/g, ' ').trim();
    await shot('the-result');
    say(`the result: ${(await resultWords()).slice(0, 400)}`);
    // The haul stows, and then the next thing comes up on its card, if there is
    // one (home with a mission's thing there is none: the walk after is next):
    // pictured once it is all there.
    for (
      let guard = 0;
      guard < 300 &&
      (await page.evaluate(`(() => {
        const stage = document.querySelector('[data-moment-stage]');
        const card = document.querySelector('[data-next-card]');
        const shown = (node) => node === null || getComputedStyle(node).opacity === '1';
        return (stage !== null && !stage.classList.contains('is-stowed')) || !shown(card);
      })()`));
      guard += 1
    ) {
      await wait(100);
    }
    say(`the stage: ${await page.evaluate(`document.querySelector('[data-moment-stage]')?.className ?? 'none'`)}`);
    await wait(300);
    await shot('the-result-settled');
    say(`the next card: ${(await page.evaluate(`document.querySelector('[data-next-card]')?.innerText ?? 'none'`)).replace(/\s+/g, ' ')}`);
    if (film) {
      await wait(4500);
    }
    // L opens the full report: every word on it, as a newcomer reads it.
    await tap('KeyL');
    await wait(800);
    await shot('the-report');
    say(`the report: ${await resultWords()}`);
    if (goHome) {
      // Home: the result is left as a newcomer leaves it, and whatever the harbour says is read and pictured.
      await tap('Space');
      // Pressed again only if the result is still up and not already on its way
      // out - a second press while it fades lands on whatever comes next - and,
      // on a phone, with OK, the pad's one way to say yes.
      for (let guard = 0; guard < 120 && !(await active('base')); guard += 1) {
        await wait(300);
        const stillUp = await page.evaluate(
          `(() => { const x = ${GAME}.scene.getScene('extraction'); return Boolean(x?.sys.isActive() && !x.leaving && document.querySelector('[data-continue]:not([disabled])')); })()`,
        );
        if (stillUp && !(await active('base'))) {
          await tap(touch ? 'Space' : 'Enter');
        }
      }
      // The pit rolls the cloud back off what the mission home opened.
      const opened = await watchTheOpening(page, { wait, shot, prefix: 'crossing-opens' });
      if (opened) {
        say(`home, the cloud rolls back: ${opened.waiting ? `${opened.waiting}${opened.pinShown ? ' comes out from under it on its spot' : ' NEVER CAME OUT'}` : 'nothing waits in it'}; ${opened.board ? `A BOARD SAYS ${opened.board}` : 'no words over it'}`);
      }
      stageStart = { clockMs, presses };
      let lastLine = '';
      let lastBeat = '';
      let quiet = 0;
      let outside = false;
      let stamped = false;
      let heard = false;
      // The pit plays the raid back first, with nothing said: quiet counts only once the tour has begun.
      for (let guard = 0; guard < 3000 && !(quiet >= 80 && (heard || outside)); guard += 1) {
        const at = await base(`b.ready ? { line: b.dialogBox?.visible ? b.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' ') : '', escort: b.escort?.phase ?? null, room: b.place.room?.room?.id ?? null, stamp: Boolean(b.missionStamp), question: Boolean(b.boxQuestion), naming: Boolean(b.namePrompt), walk: b.walkingWithOak?.() ? 'with Oak' : b.toJoysDoor ? 'to the door' : b.followingIn ? 'after Joy' : b.joysBagWaits ? 'up to her counter' : b.atJoysCounter ? 'at her counter' : null, way: ${WAY_TILE} } : null`).catch(() => null);
        if (!at) {
          await wait(100);
          continue;
        }
        // A plain build asks a nameless save's name on the plate over its own front
        // door, as the key turns in it (`BaseScene.askOnThePlate`; test mode has
        // nobody to ask): read and pictured, and put off with LATER, which sends nothing.
        if (at.naming) {
          await wait(800);
          await shot('home-your-name');
          say(`home asks: ${(await page.evaluate(`(() => { const screen = document.querySelector('.naming-screen, .plate-box'); return (screen?.closest('.pixel-ui') ?? screen)?.innerText ?? ''; })()`)).replace(/\s+/g, ' ').trim()}`);
          await wait(REACTION_MS);
          presses += 1;
          await page.evaluate(`document.querySelector('[data-name-away]')?.click()`);
          await wait(400);
          quiet = 0;
          continue;
        }
        // Joy has seen to them and nobody is speaking: out of her door as a
        // player goes, down to her mat and through it, to Oak waiting outside.
        // Ended here instead, every run stopped at her counter and never played
        // his walk on to the next mission's keeper.
        if (at.room === 'pokemon-centre' && !at.line && !at.escort && !at.walk && !at.question && quiet > 10) {
          await shot('home-joy-done');
          // With Oak waiting outside, the floor arrow lies on her mat, pointing out (`BaseScene.showTheWayOutToOak`).
          const wayOut = await base(`b.yardWayMark ? { ...b.yardWayMark.spot, face: b.yardWayMark.face } : null`).catch(() => null);
          say(`Joy is done; the way out ${wayOut ? `is shown on her mat (${wayOut.x},${wayOut.y}, pointing ${wayOut.face})` : 'is not shown'}`);
          say('walks out of Joy\'s Center, down to her mat');
          await wait(REACTION_MS);
          presses += 1;
          await keyDown('ArrowDown');
          for (let guard = 0; guard < 200 && (await base(`b.place.room?.room?.id ?? null`)) === 'pokemon-centre'; guard += 1) {
            await frames(3);
          }
          await keyUp('ArrowDown');
          quiet = 0;
          continue;
        }
        // Each beat of the walk home, on the game clock: the escort's phase, the walk in to Joy, the room.
        const beat = `${at.escort ?? '-'} / ${at.walk ?? '-'} / ${at.room ?? 'outside'}`;
        if (beat !== lastBeat) {
          lastBeat = beat;
          say(`home beat: ${beat}`);
        }
        // Oak has set off for a keeper or THE BOLTHOLE's door, Joy has said
        // "Come with me!" and gone in ahead, or is at her counter for her bag:
        // there on the player's own feet, where the floor arrow points
        // (`followTheWay.mjs`), as nobody walks them anywhere any more.
        if ((at.walk === 'with Oak' || at.walk === 'after Joy' || at.walk === 'up to her counter') && !at.line && !at.question) {
          const inside = at.walk === 'up to her counter';
          // A few frames on, as a player looks up from the box (on the frame it
          // closed the arrow had not been put on her doorstep yet), or once the
          // room has faded in.
          await frames(inside ? 24 : 6);
          await shot(at.walk === 'with Oak' ? 'home-with-oak' : at.walk === 'after Joy' ? 'home-after-joy' : 'home-up-to-her-counter');
          say(`${at.walk === 'with Oak' ? 'walks with Oak' : at.walk === 'after Joy' ? 'follows Joy in' : "walks up to Joy's counter"}, the floor arrow ${at.way ? `on (${at.way.x},${at.way.y})` : 'not down'}`);
          const { ended, keys } = await followTheWay(page, { base, advance: () => frames(1), react: () => wait(REACTION_MS) });
          presses += keys;
          say(`... ${ended}, ${keys} key${keys === 1 ? '' : 's'}`);
          quiet = 0;
          continue;
        }
        quiet = at.line || at.escort || at.stamp ? 0 : quiet + 1;
        if (!outside && at.room === null) {
          outside = true;
          stage('Home to the harbour');
          await wait(600);
          await shot('home-outside');
        }
        if (at.stamp && !stamped) {
          stamped = true;
          await wait(400);
          await shot('home-the-ribbon');
        }
        if (at.line && at.line !== lastLine) {
          await wait(1500);
          lastLine = (await base(`b.dialogBox?.textObject?.text ?? ''`)).replace(/\s*\n\s*/g, ' ') || at.line;
          heard = true;
          say(`home says: ${lastLine}`);
          await shot('home-said');
          await tap('Space');
          continue;
        }
        await wait(100);
      }
      stage('Oak\'s tour');
      await wait(1000);
      await shot('home-their-own-again');
      if (again) {
        // The second raid, as the same newcomer: back in the Arena - Oak walks
        // them there from the POLICEMAN ("To the rail!", the captain's
        // homecoming, 10 Dec 2026), else through its door on their own - up the
        // runner to the fence, SPACE on whatever asks, every box and every new
        // screen read and pictured, and over.
        if (!(await base(`b.room?.id === 'raid-arena'`))) {
          await walk(`b.doors.find((door) => door.id === 'raid-arena').tiles`, 'the Raid Arena\'s door');
        }
        for (let guard = 0; guard < 40 && !(await base(`b.sys.isActive() && b.ready && !b.leaving && b.room?.id === 'raid-arena'`)); guard += 1) {
          if (await base(`b.sys.isActive() && b.ready && !b.leaving && !b.room && !b.targetTile`)) {
            await tap('ArrowUp');
          }
          await wait(300);
        }
        await wait(600);
        stage('Back to the Arena');
        await shot('again-the-hall');
        await mash('The hall');
        await walk(`b.arenaRim.filter((tile) => tile.x === b.currentTile.x)`, 'the fence, straight ahead');
        await wait(200);
        stage('Up to the rail again');
        await shot('again-at-the-rail');
        await tap('Space');
        let lastEdge = '';
        for (let guard = 0; guard < 120 && !(await active('world')) && !(await page.evaluate(jumping)); guard += 1) {
          await wait(400);
          if (await page.evaluate(atTheEdge)) {
            const edge = await page.evaluate(`JSON.stringify(${edgeShows})`);
            if (edge !== lastEdge) {
              lastEdge = edge;
              await wait(600);
              await shot('again-at-the-edge');
              say(`at the edge: ${edge}`);
            }
            await tap('Space');
          } else if (await boxUp()) {
            await mash('The rail');
          } else if (await base(`Boolean(b.boxQuestion)`)) {
            await wait(600);
            await shot('again-asked');
            say(`asked: ${await questionLine()}`);
            await tap('Space');
          } else if (await base(`b.sys.isActive() && b.ready && !b.leaving && !b.edge`)) {
            await tap('Space');
          }
        }
        stage('The second look down');
        for (let guard = 0; guard < 900 && !(await active('world')); guard += 1) {
          await wait(50);
        }
        for (let guard = 0; guard < 300 && (await page.evaluate(`Boolean(${GAME}.scene.getScene('world')?.arrival)`)); guard += 1) {
          await wait(50);
        }
        stage('The second jump');
        await shot('again-landed');
        for (let guard = 0; guard < 60 && (await page.evaluate(`${GAME}.scene.getScene('world').dialogBox?.visible === true`)); guard += 1) {
          await wait(1200);
          say(`the second raid says: ${String(await page.evaluate(`${GAME}.scene.getScene('world').dialogBox?.textObject?.text ?? ''`)).replaceAll('\n', ' ')}`);
          await shot('again-said');
          await tap('Space');
        }
        await wait(300);
        await shot('again-the-raid-is-yours');
        stage('The second raid opens');
      }
    }
  }
  const total = { seconds: Number((clockMs / 1000).toFixed(1)), presses };
  console.log('\nBarriers, in order:');
  for (const each of stages) {
    console.log(`  ${each.name.padEnd(38)} ${String(each.seconds).padStart(6)}s  ${String(each.presses).padStart(3)} presses`);
  }
  console.log(`  ${'Title to walking in the raid'.padEnd(38)} ${String(total.seconds).padStart(6)}s  ${String(total.presses).padStart(3)} presses`);
  const fromTheChoice = stages.filter((each) => !['Title to the rail', 'Choosing a partner', 'Oak after the choice'].includes(each.name));
  console.log(`  ${'The partner to walking in the raid'.padEnd(38)} ${fromTheChoice.reduce((sum, each) => sum + each.seconds, 0).toFixed(1).padStart(6)}s  ${String(fromTheChoice.reduce((sum, each) => sum + each.presses, 0)).padStart(3)} presses`);
  if (touch) {
    console.log(padMissing.length === 0 ? '  Every press was a touch on the pad.' : `  The pad had no button for ${padMissing.length} press${padMissing.length === 1 ? '' : 'es'}: ${[...new Set(padMissing)].join(', ')}`);
  }
  if (film) {
    await wait(2500);
    writeFileSync(`${out}/soundtrack.json`, JSON.stringify({ ms: Math.round(clockMs), fps: 1000 / reelMs, asked: await page.evaluate('window.__soundtrack') }));
  }
  writeFileSync(`${out}/first-raid.json`, JSON.stringify({ total, stages, log, ...(touch ? { padMissing } : {}) }, null, 2));
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
