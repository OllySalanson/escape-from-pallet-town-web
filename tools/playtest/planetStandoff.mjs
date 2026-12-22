// Plays a mission TEAM PLANET stand in the way on (`src/game/world/planetStandoff.ts`),
// and photographs it: the two of them and MEOWTH over the thing, the fight, and
// the pair of them leaving orbit (`planetLaunch.ts`).
//
//   TZ=Asia/Tokyo node tools/playtest/planetStandoff.mjs <pixels build url> <out dir>
//        [--mission=4] [--way=fight|lose|round|speak|reload|late] [--seed=7] [--level=5]
//        [--window=1280x720 | --phone=portrait|small] [--at=0,200,...] [--before] [--logic] [--live]
//
// The raid is walked round whatever stands in the way, on paused and stepped
// frames, with real keys. `fight` walks into their look, beats them with the first move each
// turn, and photographs the return at each of `--at`, in milliseconds; then the
// thing is picked up. `lose` is beaten by them instead, and says where the raid
// went. `round` goes behind their backs and takes the thing: they must run and
// not fight. `speak` walks up from the side and talks, says NOT NOW, and is let
// go. `reload` closes the page in the middle of the pair going up and opens it
// again: the raid must come back beaten, with nobody going up twice. `late` has
// the clock run out while they talk: the fight goes on and the thing can still
// be had. `--before`
// is for a build without them: the same walk, a picture six tiles off. `--seed`
// lays the same raid every time. `--logic` takes no pictures and draws nothing in
// colour, for asking only whether it works, on any test-mode build. `--live` lets
// the pair go up at real speed, and says what each frame of it costs to draw.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { deploy, GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out = 'planet-standoff'] = args.filter((arg) => !arg.startsWith('--'));
if (!url) {
  console.error('usage: planetStandoff.mjs <pixels build url> <out dir> [--mission=4] [--way=fight|lose|round|speak|reload|late] [--seed=7] [--level=5] [--window=WxH | --phone=portrait|small] [--at=0,200,...] [--before]');
  process.exit(2);
}
const mission = Number(option('mission') ?? '4');
const way = option('way') ?? 'fight';
const level = Number(option('level') ?? '5');
const before = args.includes('--before');
const logic = args.includes('--logic');
const live = args.includes('--live');
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const marks = (option('at') ?? '0,300,700,1100,1400,1600,1750,2000,2300,2500,3000,3700,4400').split(',').map(Number);
const FRAME_MS = 1000 / 60;
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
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
  const battle = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); return ${expression}; })()`);
  const shoot = async (name) => {
    if (logic) return;
    if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await page.screenshot(join(out, `${name}.png`));
  };
  const address = new URL(url);
  address.searchParams.set('testmode', logic ? '1' : 'pixels');
  if (option('seed')) {
    // A raid's seed is one 32-bit number out of the browser (`HubScene.startRun`).
    await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `{ const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (into) => { real(into); if (into instanceof Uint32Array && into.length === 1) into[0] = ${Number(option('seed'))}; return into; }; }`,
    });
  }
  await page.send('Page.navigate', { url: address.href });
  await deploy(page, address.href, { press, click, until, wait, paused: true, missions: mission - 1, raids: mission - 1, level });
  await until(`${sceneIs('world')} && !${GAME}.scene.getScene('world').arrival`, 'the raid');
  const goal = await world(`(() => { const at = b.guidedMissionWhere(); return at ? { x: at.x, y: at.y } : null; })()`);
  if (!goal) throw new Error('the raid is out for nothing');
  const pair = await world(`(() => { const at = b.trainersForCurrentMap().find((each) => each.trainer.id.startsWith('planet-'));
    return at ? { id: at.trainer.id, stands: [at.position, at.alongside.position], facing: at.facing } : null; })()`);
  console.log(`the thing is at ${goal.x},${goal.y}; ${pair ? `they stand at ${pair.stands.map((each) => `${each.x},${each.y}`).join(' and ')} looking ${pair.facing}` : 'nobody stands in the way'}`);
  if (!pair && !before) throw new Error('nobody stands in the way on this seed: try another');

  let held = null;
  const hold = async (next) => {
    if (held === next) return;
    if (held) await page.keyUp(KEY[held]);
    held = next;
    if (next) await page.keyDown(KEY[next]);
  };
  /**
   * One look at the raid, and the next step towards `to` as somebody with eyes
   * takes it: round whatever stands in the way, round the tall grass while there
   * is another way, and never over `keepOff`. The walk is worked out once and
   * kept until something is stood in it.
   */
  const look = (to, keepOff = []) =>
    world(`(() => {
      if (!b.sys.isActive()) return { fight: true };
      const at = b.currentTile, key = (x, y) => x + ',' + y;
      const seen = { at: { x: at.x, y: at.y }, away: Math.hypot(at.x - ${to.x}, at.y - ${to.y}), box: b.dialogBox.visible ? b.dialogBox.shownText : null, scene: Boolean(b.cutscene), theirs: b.pendingTrainerBattle?.trainer.id.startsWith('planet-') === true, ran: b.runSession.planetSeen === true, clock: b.runSession.manager.snapshot().remainingMs };
      if (at.x === ${to.x} && at.y === ${to.y}) return { ...seen, way: null };
      const steps = ${JSON.stringify(STEP)};
      const shut = (x, y) => b.collisionData[y]?.[x] !== false || b.isBlocked({ x, y });
      const known = window.standoffWalk?.to === '${to.x},${to.y}' ? window.standoffWalk.ways : null;
      const next = known?.get(key(at.x, at.y));
      if (next && !shut(at.x + steps[next][0], at.y + steps[next][1])) return { ...seen, way: next };
      // Grown from where it is going, dearest last, so every tile of it knows its own next step.
      const off = new Set(${JSON.stringify(keepOff)}), ways = new Map([['${to.x},${to.y}', null]]), done = new Set(), rings = [[[${to.x}, ${to.y}]]];
      for (let cost = 0; cost < rings.length; cost += 1) {
        for (const [x, y] of rings[cost] ?? []) {
          if (done.has(key(x, y))) continue;
          done.add(key(x, y));
          const price = b.currentMap.tallGrass?.[y]?.[x] ? 12 : 1;
          for (const [name, [dx, dy]] of Object.entries(steps)) {
            const from = [x - dx, y - dy], id = key(...from);
            if (done.has(id) || off.has(id) || (shut(...from) && !(from[0] === at.x && from[1] === at.y))) continue;
            const best = ways.get(id + '$') ?? Infinity;
            if (cost + price >= best) continue;
            ways.set(id + '$', cost + price);
            ways.set(id, name);
            (rings[cost + price] ??= []).push(from);
          }
        }
      }
      window.standoffWalk = { to: '${to.x},${to.y}', ways };
      const way = ways.get(key(at.x, at.y)) ?? null;
      return { ...seen, way, stuck: way === null };
    })()`);
  const readOn = async () => {
    await hold(null);
    for (let guard = 0; guard < 20 && (await page.evaluate(`${sceneIs('world')} && ${GAME}.scene.getScene('world').dialogBox.visible`)); guard += 1) {
      for (let typing = 0; typing < 40 && (await world('b.dialogBox.isCurrentMessageComplete === false')); typing += 1) await wait(50);
      console.log(`the raid says: ${await world('b.dialogBox.shownText')}`);
      await press('Space');
      await wait(100);
    }
  };
  /** Fights with the first move, or until nothing is left standing, reading everything on the way. */
  const fight = async (lose, theirs = true) => {
    await hold(null);
    await until(`${sceneIs('battle')} && Boolean(${GAME}.scene.getScene('battle').state)`, 'the fight');
    await wait(900);
    if (theirs) await shoot('fight-1-challenge');
    else console.log('somebody else on the way fights the player');
    let said = '';
    let beaten = false;
    let shown = !theirs;
    for (let guard = 0; guard < 900 && (await page.evaluate(sceneIs('battle'))); guard += 1) {
      const now = await battle(`({ mode: b.mode, text: b.dialog.visible ? b.dialog.shownText ?? '' : '', whole: b.dialog.isCurrentMessageComplete !== false, outcome: b.state.outcome })`);
      if (now.whole && now.text && now.text !== said) {
        said = now.text;
        console.log(`  ${said.replaceAll('\n', ' ')}`);
      }
      if (now.mode === 'main' && !shown) {
        shown = true;
        await shoot('fight-2-meowth');
      }
      if (!beaten && now.outcome === 'victory' && /only MEOWTH/.test(now.text)) {
        beaten = true;
        await wait(900);
        await shoot('fight-3-beaten');
      }
      // One HP left, and a MEOWTH there is no getting through, until it is over.
      if (lose && now.mode === 'main') await battle('(b.state = { ...b.state, player: { ...b.state.player, currentHp: Math.min(1, b.state.player.currentHp) }, enemy: { ...b.state.enemy, currentHp: b.state.enemy.pokemon.maxHp } }) && true');
      await press('Space');
      await wait(110);
    }
    if (!theirs) {
      await until(sceneIs('world'), 'the raid again');
      await wait(400);
    }
  };

  // Up to them: to the far end of her look, which is as near as anybody gets unseen.
  const infront = pair && { x: pair.stands[0].x + STEP[pair.facing][0] * 3, y: pair.stands[0].y + STEP[pair.facing][1] * 3 };
  if (before) {
    let now = await look(goal);
    for (let guard = 0; guard < 4000 && !(now.away <= 6); guard += 1) {
      if (now.fight) await fight(false, false);
      if (now.box) await readOn();
      else await hold(now.fight ? null : now.way);
      await frames(3);
      if (now.stuck) throw new Error('there is no way to the thing');
      now = await look(goal);
    }
    await hold(null);
    await wait(300);
    await shoot('coming');
  } else if (way === 'round' || way === 'speak') {
    const looks = pair.stands.flatMap(({ x, y }) => [1, 2, 3].map((far) => `${x + STEP[pair.facing][0] * far},${y + STEP[pair.facing][1] * far}`));
    const [dx, dy] = STEP[pair.facing];
    // Beside whichever of them has open ground at their elbow; or the thing itself.
    const elbows = pair.stands.flatMap(({ x, y }) => [{ x: x + dy, y: y + dx }, { x: x - dy, y: y - dx }, { x: x - dx, y: y - dy }]);
    const open = await world(`${JSON.stringify(elbows)}.filter((tile) => !b.isBlocked(tile))`);
    const to = way === 'round' ? goal : open[0];
    if (way === 'speak') looks.push(`${goal.x},${goal.y}`);
    let now = await look(to, looks);
    let shown = false;
    for (let guard = 0; guard < 4000 && now.away !== 0; guard += 1) {
      if (now.fight) {
        await fight(false, false);
        now = await look(to, looks);
        continue;
      }
      if (now.stuck) throw new Error(way === 'speak' ? 'nobody can get to their elbows on this seed but over the thing: try another' : 'there is no way round them');
      if (now.box) await readOn();
      else await hold(now.way);
      if (!shown && now.away <= 4) {
        shown = true;
        await shoot('going-round');
      }
      await frames(3);
      now = await look(to, looks);
    }
    await hold(null);
    await wait(200);
    if (way === 'round') {
      await readOn();
      for (const mark of [100, 500, 900, 1400]) {
        await wait(400);
        await shoot(`run-${mark}`);
      }
      const after = await look(goal);
      if (after.fight || !after.ran) failures.push('the thing was taken from behind them and they did not run');
      await wait(4000);
      if (await world(`b.trainersForCurrentMap().some((each) => each.trainer.id === ${JSON.stringify(pair.id)}) || Boolean(b.planetCat)`)) failures.push('somebody of theirs is still there');
      console.log(`taken from behind their backs: ${JSON.stringify(await world('[...b.collectedLootIds]'))}`);
    } else {
      const at = now.at;
      const them = pair.stands.find((each) => Math.abs(each.x - at.x) + Math.abs(each.y - at.y) === 1);
      await press(KEY[Object.keys(STEP).find((name) => at.x + STEP[name][0] === them.x && at.y + STEP[name][1] === them.y)]);
      await wait(200);
      await press('Space');
      await wait(900);
      await shoot('spoken-to');
      if (!(await world('Boolean(b.trainerPrompt)'))) failures.push('speaking to them asked nothing');
      await press('ArrowDown');
      await wait(150);
      await press('Space');
      await wait(600);
      if ((await look(goal)).fight) failures.push('NOT NOW was answered with a fight');
      console.log('spoken to, and left alone');
    }
  } else {
    let now = await look(infront);
    let shown = false;
    let caught = false;
    for (let guard = 0; guard < 4000 && !(now.fight && caught); guard += 1) {
      if (now.fight) {
        await fight(false, false);
        now = await look(infront);
        continue;
      }
      if (now.scene && !caught && now.theirs) {
        caught = true;
        await hold(null);
        await shoot('seen');
        await wait(700);
        await shoot('walk-up');
        if (way === 'late') await world('(b.runSession.manager.elapsedMsValue = b.runSession.manager.durationMs - 400) && true');
      }
      if (now.box) {
        await wait(700);
        if (caught) await shoot(`says-${guard}`);
        await readOn();
      } else await hold(caught ? null : now.way);
      if (!shown && now.away <= 3) {
        shown = true;
        await shoot('coming');
      }
      if (now.stuck && !now.scene) throw new Error('there is no way to them');
      await frames(3);
      now = await look(infront);
    }
    if (!caught) throw new Error(`they never saw the player: ${JSON.stringify(now)}, ${JSON.stringify(await world('b.describeForTest?.()')).slice(0, 1500)}`);
    if (way === 'late') {
      const { clock, enraged } = await battle('({ clock: b.runSession.manager.snapshot().remainingMs, enraged: b.runSession.manager.isEnraged })');
      console.log(`the fight began with ${Math.round(clock)}ms on the clock${enraged ? ', and the raid already out of time' : ''}`);
    }
    await fight(way === 'lose');
    if (way === 'lose') {
      await wait(1500);
      await shoot('lost');
      console.log(`beaten by them, and on: ${await page.evaluate(`${GAME}.scene.getScenes(true).map((scene) => scene.sys.settings.key).join(', ')`)}`);
    } else {
      await until(`${sceneIs('world')} && Boolean(${GAME}.scene.getScene('world').planetLaunch)`, 'the pair going up');
      if (live) {
        // As a player's own machine plays it, nothing stepped: how long it takes, and what drawing it costs.
        const run = await page.evaluate(`new Promise((done) => {
          const b = ${GAME}.scene.getScene('world'), show = b.planetLaunch, real = show.update.bind(show), costs = [], gaps = [];
          show.update = (...all) => { const from = performance.now(); real(...all); costs.push(performance.now() - from); };
          const began = performance.now();
          let last = began;
          const each = (now) => {
            gaps.push(now - last);
            last = now;
            if (show.playing && now - began < 20000) requestAnimationFrame(each);
            else { ${GAME}.pauseLoop(); costs.sort((a, c) => a - c); gaps.sort((a, c) => a - c); done({ tookMs: Math.round(now - began), over: !show.playing, frames: gaps.length, usualGapMs: +gaps[gaps.length >> 1].toFixed(1), usualCostMs: +costs[costs.length >> 1].toFixed(2), dearestCostMs: +costs.at(-1).toFixed(2) }); }
          };
          ${GAME}.resumeLoop();
          requestAnimationFrame(each);
        })`);
        console.log(`at real speed: ${JSON.stringify(run)}`);
        if (!run.over) failures.push('they never finished going at real speed');
      }
      let ms = 0;
      const from = (await look(goal)).clock;
      for (const mark of marks) {
        if (way === 'reload' && mark > 1000) break;
        await wait(Math.max(FRAME_MS, mark - ms));
        ms = mark;
        await shoot(`up-${String(mark).padStart(5, '0')}`);
      }
      if (way === 'reload') {
        await page.send('Page.navigate', { url: 'about:blank' });
        await page.send('Page.navigate', { url: address.href });
        await new Promise((resolve) => setTimeout(resolve, 6000));
        await page.evaluate(`${GAME}.pauseLoop?.()`);
        for (let guard = 0; guard < 80 && !(await page.evaluate(sceneIs('world'))); guard += 1) {
          await press('Space');
          await wait(300);
        }
        await until(`${sceneIs('world')} && !${GAME}.scene.getScene('world').arrival`, 'the raid again');
        await wait(600);
        await shoot('reloaded');
        const back = await world(`({ launch: Boolean(b.planetLaunch), stood: b.trainersForCurrentMap().some((each) => each.trainer.id === ${JSON.stringify(pair.id)}) })`);
        if (back.launch) failures.push('they went up again after a reload');
        if (back.stood) failures.push('they stood back up after a reload');
      } else {
        const now = await look(goal);
        console.log(`${Math.round(from - now.clock)}ms of the raid's clock over the ${ms}ms they took to go`);
      }
      // And the thing is the player's.
      let now = await look(goal);
      for (let guard = 0; guard < 600 && now.away !== 0; guard += 1) {
        if (now.fight) throw new Error('a fight began on the way to the thing');
        if (now.stuck) throw new Error('there is no way to the thing');
        if (now.box) await readOn();
        else await hold(now.way);
        await frames(3);
        now = await look(goal);
      }
      await hold(null);
      await wait(300);
      await shoot('had');
      await readOn();
      const had = await world('[...b.collectedLootIds]');
      if (!had.some((id) => id.startsWith('errand-'))) failures.push('they were beaten and the thing cannot be picked up');
      console.log(`picked up: ${had.join(', ')}`);
    }
  }
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
