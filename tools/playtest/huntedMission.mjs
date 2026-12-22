#!/usr/bin/env node
// A guided mission played from a save at THE RAID ARENA's rim as a cautious
// newcomer plays it: down into the raid it deals, after the compass, running
// from every wild fight, until a hunter leads after the player - where it says
// what the compass points at, how far the thing is and how far the hunter, and
// takes a picture. With --on it goes on playing to the end of the raid and
// says whether the thing came home.
//
// Mission 6 (BILL's OLD AMBER, PINE HOLLOW) is the case it was made for: run
// from three wild fights in Tanglewood, the patch's hunter heard them and the
// compass turned for the way out four steps short of the amber, with the
// hunter 69 off (the missions phone test, 10 Dec 2026). Played on a paused
// loop, stepped, and dealt by --seed from the moment the harbour opens, so a
// build before a change and one after it play the same raid frame for frame
// until the change shows.
//
//   node tools/playtest/huntedMission.mjs <test-mode build url> <out.png> --save=<save.json> [--seed=6] [--device=iphone [--dpr=1]] [--on] [--got] [--nearer | --lifted]
//
// --nearer waits for the picture until that hunter is as near as the thing, or
// nearer: where the compass turned for home until 22 Dec 2026.
// --lifted (with a picture named -alone, eight steps on, where nobody has come yet)
// waits for the hunter who heard the thing picked up instead: one step
// at a time once it is in the pack, and the picture as they come.
// --got takes a picture, named -got, on the first step with the thing in the pack: which way out the compass turns to.
// --device is one of phone.mjs's DEVICES; without it the window is 1280x720.
// --dpr=1 draws the phone's layout at one pixel to the point, to look for a
// seed at a ninth of the cost before taking the picture at the phone's own.
import { readFileSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { createHands } from './ai-player/game.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
const savePath = option('save');
const device = option('device') ? DEVICES[option('device')] : null;
if (!url || !out || !savePath || (option('device') && !device)) {
  throw new Error('usage: huntedMission.mjs <test-mode build url> <out.png> --save=<save.json> [--seed=N] [--device=iphone|...] [--on] [--got] [--nearer | --lifted]');
}
const seed = Number(option('seed') ?? 6);
const save = readFileSync(savePath, 'utf8');
JSON.parse(save);

// raid.mjs's `--seed`: every Math.random and crypto.getRandomValues the page asks for, from one stream.
const SEEDED = (n) => `(() => {
  let a = ${Number(n)} >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = next;
  crypto.getRandomValues = (array) => { for (let i = 0; i < array.length; i += 1) array[i] = Math.floor(next() * 2 ** 32); return array; };
})()`;

/** Where the raid stands: the compass, the mission's thing, the hunter after the player. */
const STANDING = `(() => {
  const world = ${GAME}.scene.getScene('world');
  if (!world || !world.scene.isActive() || !world.runSession) return null;
  const way = world.raidWay();
  const here = world.currentTile;
  const thing = world.guidedMissionWhere();
  const got = world.carryingTheMissionThing();
  const toThing = thing && !got ? (world.wayField(thing)[here.y]?.[here.x] ?? -1) : null;
  return {
    tile: { ...here },
    hunted: world.isHunted(),
    hunterSteps: world.hunterStepsAway(),
    hunterAt: world.hunterPackHere?.()?.lead(here)?.position ?? null,
    thing: thing ? { ...thing } : null,
    got,
    toThing,
    cue: way.cue ?? null,
    out: way.mark?.out === true,
    exit: (() => { const exit = world.nearestExitCue(); return exit ? { label: exit.label, x: exit.position.x, y: exit.position.y } : null; })(),
    left: Math.round(world.runSession.manager.remainingMs() / 1000),
  };
})()`;

const browser = await launchBrowser({ window: device ? { width: device.width, height: device.height } : { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (device) {
    // --dpr=1 lays the phone out the same at a ninth of an iPhone's pixels, to look for a seed cheaply.
    await emulateDevice(page, option('dpr') ? { ...device, deviceScaleFactor: Number(option('dpr')) } : device);
  }
  page.on?.('Runtime.exceptionThrown', ({ exceptionDetails }) => console.log(`page error: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`));
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(save)})`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  // From here on the game moves only when stepped, so it is dealt the same on every build.
  await page.evaluate(`${GAME}.pauseLoop()`);
  await page.evaluate(SEEDED(seed));

  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 300; guard += 1) {
      if (await page.evaluate(expression)) {
        return;
      }
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    await wait(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  await deploy(page, url, { press, click, until, wait, paused: true, carryOn: true });

  const hands = createHands(page);
  const say = (s) =>
    `at ${s.tile.x},${s.tile.y} with ${s.left}s left: compass ${s.out ? 'OUT' : 'on the thing'} (${s.cue ?? 'no words'}), ` +
    `the thing ${s.got ? 'in the pack' : s.toThing === null ? 'nowhere' : `${s.toThing} steps off at ${s.thing?.x},${s.thing?.y}`}, ` +
    `the hunter ${s.hunterSteps === null ? 'after nobody' : `${s.hunterSteps} steps off${s.hunterAt ? ` at ${s.hunterAt.x},${s.hunterAt.y}` : ''}`}, ` +
    `the way out ${s.exit ? `${s.exit.label} at ${s.exit.x},${s.exit.y}` : 'none'}`;
  let pictured = false;
  let last = null;
  let carried = 0;
  const picture = async (to) => {
    if (device) {
      // Keys put the touch pad away; a touch on bare pad brings it back for the picture.
      const bare = { x: Math.round(device.width / 2), y: Math.round(device.height * 0.79) };
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [bare] });
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await hands.step(4);
    }
    await page.screenshot(to);
    console.log(`picture: ${to}`);
  };
  for (let round = 0; round < 120; round += 1) {
    const standing = await page.evaluate(STANDING);
    if (standing) {
      last = standing;
      const nearer = standing.toThing !== null && standing.toThing >= 0 && standing.hunterSteps !== null && standing.hunterSteps <= standing.toThing;
      const waitedFor = flag('lifted') ? standing.got : nearer || !flag('nearer');
      if (standing.hunted && !pictured && waitedFor) {
        console.log(`HUNTED ${say(standing)}`);
        await picture(out);
        pictured = true;
        if (!flag('on')) {
          break;
        }
      }
    }
    const screen = await hands.look();
    if (screen.scenes.includes('battle')) {
      await hands.fight('run');
    } else if (screen.menu) {
      console.log(`the raid ended: ${screen.menu.heading ?? screen.menu.text.slice(0, 80)}`);
      break;
    } else if (hands.interruption(screen)?.startsWith('a search')) {
      // What is left in the bag the thing was in is left there.
      await hands.press('Escape');
    } else if (hands.interruption(screen)) {
      await hands.readThrough();
    } else {
      // Eight steps on with the thing, and nobody has come: what the raid was before anybody heard.
      carried += last?.got ? 1 : 0;
      if (flag('got') && carried === 1) {
        await picture(out.replace(/\.png$/, '-got.png'));
        console.log(`GOT ${say(last)}`);
      }
      if (flag('lifted') && carried === 9 && !pictured) {
        await picture(out.replace(/\.png$/, '-alone.png'));
      }
      // Four steps at a time, as a player glances at the compass on the way.
      const walk = await hands.walkTo({ label: 'way' }, { maxSteps: flag('lifted') && last?.got ? 1 : 4 });
      if (!walk.ok && !walk.steps) {
        console.log(`stood still: ${walk.note}`);
        await hands.step(5);
      }
    }
  }
  if (!pictured) {
    const stopped = hands.interruption(await hands.look());
    if (stopped) console.log(`left on: ${stopped}`);
    console.log(`no hunter led after the player${last ? `; last ${say(last)}` : ''}`);
  }
  if (last) {
    console.log(`the thing ${last.got ? 'was got' : 'was not got'}`);
  }
} finally {
  await browser.close();
  await sleep(100);
}
