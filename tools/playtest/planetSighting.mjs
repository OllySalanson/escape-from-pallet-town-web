// Walks one of the ladder's first missions up to its thing, and photographs TEAM
// PLANET seeing the player, dropping it and running (`src/game/world/planetSightings.ts`).
//
//   TZ=Asia/Tokyo node tools/playtest/planetSighting.mjs <pixels build url> <out dir>
//        [--mission=1] [--window=1280x720 | --phone=portrait|small] [--at=0,100,...] [--before] [--seed=7]
//        [--by] [--hunted[=lorelei]] [--landing=greystone-vale-stepping-stones]
//
// The raid is walked the compass's own way, on paused and stepped frames, and
// anything said on the way is read. The clock starts at the frame they see the
// player, and the player goes on walking at them all through it, as nobody
// stops for them. `--before` is for a build without them: the same walk, its
// pictures taken from six tiles off. Fails if they are caught, if the walk is
// stopped by it, or if the thing cannot be picked up afterwards. `--seed` lays
// the same raid every time, so a before and an after are of the same place.
// `--by` is mission 3's chase: the clock starts as they first run by with the
// parcel, and the raid is then walked on to them over it, saying each time they
// run by. With `--before` its pictures are of the same walk, ten steps in.
// `--landing` is which way in. `--hunted` has a hunter come up behind the player as
// they come on the screen, so it is the hunter they run from: the walk stands still
// for it, and the clock starts as the hunter turns round.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { deploy, GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out = 'planet-sighting'] = args.filter((arg) => !arg.startsWith('--'));
if (!url) {
  console.error('usage: planetSighting.mjs <pixels build url> <out dir> [--mission=1] [--window=WxH | --phone=portrait|small] [--at=0,100,...] [--before] [--seed=7] [--by] [--landing=ID]');
  process.exit(2);
}
const mission = Number(option('mission') ?? '1');
const before = args.includes('--before');
const by = args.includes('--by');
const hunted = args.includes('--hunted') ? 'lorelei' : option('hunted');
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const marks = (option('at') ?? '0,120,260,360,480,700,900,1100,1400,1800,2400').split(',').map(Number);
const FRAME_MS = 1000 / 60;
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
mkdirSync(out, { recursive: true });

const browser = await launchBrowser({ window: { width, height } });
const failures = [];
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  const frames = (count) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => frames(Math.max(1, Math.round(ms / FRAME_MS)));
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 600; guard += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const world = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('world'); return ${expression}; })()`);
  const shoot = async (name) => {
    if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await page.screenshot(join(out, `${name}.png`));
  };
  const address = new URL(url);
  address.searchParams.set('testmode', 'pixels');
  if (option('seed')) {
    // A raid's seed is one 32-bit number out of the browser (`HubScene.startRun`).
    await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `{ const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (into) => { real(into); if (into instanceof Uint32Array && into.length === 1) into[0] = ${Number(option('seed'))}; return into; }; }`,
    });
  }
  await page.send('Page.navigate', { url: address.href });
  await deploy(page, address.href, { press, click, until, wait, paused: true, missions: mission - 1, raids: mission - 1, level: 9, ...(option('landing') ? { insertion: option('landing') } : {}) });
  await until(`${sceneIs('world')} && !${GAME}.scene.getScene('world').arrival`, 'the raid');
  const goal = await world(`(() => { const at = b.guidedMissionWhere(); return at ? { x: at.x, y: at.y } : null; })()`);
  if (!goal) throw new Error('the raid is out for nothing');

  let held = null;
  const hold = async (way) => {
    if (held === way) return;
    if (held) await page.keyUp(KEY[held]);
    held = way;
    if (way) await page.keyDown(KEY[way]);
  };
  /** One look at the raid: which way next, and whether they have seen the player. */
  const look = () =>
    world(`(() => {
      if (!b.sys.isActive()) return { fight: true };
      const field = b.wayField(${JSON.stringify(goal)}), at = b.currentTile;
      const ways = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]
        .map(([way, dx, dy]) => ({ way, tile: { x: at.x + dx, y: at.y + dy }, cost: field[at.y + dy]?.[at.x + dx] ?? -1 }))
        .filter((each) => each.cost >= 0 && !b.isBlocked(each.tile)).sort((p, q) => p.cost - q.cost);
      return { at: { x: at.x, y: at.y }, away: Math.hypot(at.x - ${goal.x}, at.y - ${goal.y}), way: ways[0]?.way ?? null,
        box: b.dialogBox.visible ? b.dialogBox.shownText : null, there: Boolean(b.planet), seen: b.planet?.seen === true, by: b.planetPass?.view.seen === true, times: b.runSession.planetPassed?.length ?? 0, steps: b.runSession.stepsTaken ?? 0,
        clock: b.runSession.manager.snapshot().remainingMs }; })()`);
  const readOn = async () => {
    await hold(null);
    for (let guard = 0; guard < 20 && (await world('b.dialogBox.visible')); guard += 1) {
      for (let typing = 0; typing < 40 && (await world('b.dialogBox.isCurrentMessageComplete === false')); typing += 1) await wait(50);
      console.log(`the raid says: ${await world('b.dialogBox.shownText')}`);
      await press('Space');
      await wait(100);
    }
  };
  let now = await look();
  let shown = false;
  const trail = [];
  for (let guard = 0; guard < 4000 && !(before && by ? now.steps >= 10 : before ? now.away <= 6 : by ? now.by : now.seen); guard += 1) {
    if (now.fight) throw new Error('a fight began on the way: run it again');
    if (now.box) await readOn();
    else await hold(now.way);
    if (!shown && !by && now.away <= 9 && (before || now.there)) {
      shown = true;
      await shoot('coming');
    }
    if (hunted && !before && now.there && now.away <= 9) break;
    if (now.at && (trail.at(-1)?.x !== now.at.x || trail.at(-1)?.y !== now.at.y)) trail.push(now.at);
    await frames(3);
    now = await look();
    if (now.away === 0) throw new Error('walked on to the thing, and nobody ever saw the player');
  }
  if (hunted && !before) {
    await hold(null);
    await wait(400);
    // Up the way the player came, four steps behind them, and nobody else about.
    const back = trail.at(-4);
    const facing = Math.abs(now.at.x - back.x) >= Math.abs(now.at.y - back.y) ? (now.at.x > back.x ? 'right' : 'left') : now.at.y > back.y ? 'down' : 'up';
    await world(`(() => {
      const pack = b.hunterPackHere(), hunter = pack.hunters[0];
      pack.hunters.splice(1); pack.cameOut = true; b.lookedUpMs = -1e6;
      Object.assign(hunter, { rivalId: ${JSON.stringify(hunted)}, mode: 'patrol', position: ${JSON.stringify(back)}, facing: ${JSON.stringify(facing)}, timerMs: 0, from: undefined }); b.drawHunterPack(); return 1; })()`);
  }
  console.log(`seen from ${now.away.toFixed(1)} tiles off, at ${now.at.x},${now.at.y}; the thing is at ${goal.x},${goal.y}`);
  let ms = 0;
  let stops = 0;
  const from = now.clock;
  for (const mark of marks) {
    for (; ms < mark - FRAME_MS / 2; ms += FRAME_MS * 2) {
      now = await look();
      if (now.fight) break;
      if (now.box) stops += 1;
      await hold(now.away > 0 && !now.box ? now.way : null);
      await frames(2);
    }
    await shoot(`at-${String(mark).padStart(5, '0')}`);
  }
  await hold(null);
  console.log(`${Math.round(from - now.clock)}ms of the raid's clock over ${Math.round(ms)}ms, ${now.away.toFixed(1)} tiles off at the end${now.box ? `; the raid says: ${now.box}` : ''}`);
  // In less than this nobody has had time to walk up to it.
  if (by && !before) {
    // On to them over it: every time they run by, how long for, and that they are still met at the end.
    let was = now;
    for (let guard = 0; guard < 6000 && !now.seen; guard += 1) {
      if (now.fight) throw new Error('a fight began on the way: run it again');
      if (now.box) await readOn();
      else await hold(now.way);
      await frames(2);
      was = now;
      now = await look();
      if (now.by && !was.by) {
        console.log(`they run by again ${now.away.toFixed(1)} tiles off it, ${Math.round((from - now.clock) / 1000)}s on`);
        await wait(700);
        await shoot('again');
      }
      if (now.away === 0) break;
    }
    await hold(null);
    console.log(`they ran by ${now.times} time${now.times === 1 ? '' : 's'}, and were ${now.seen ? '' : 'NOT '}met over it ${Math.round((from - now.clock) / 1000)}s on from the first`);
    if (!now.seen) failures.push('they were not met over the thing afterwards');
    await wait(700);
    await shoot('over-it');
  }
  if (!before && !by && !hunted && marks.at(-1) >= 2000 && now.away > 3 && stops === 0) failures.push(`the walk was stopped ${now.away.toFixed(1)} tiles short`);
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
