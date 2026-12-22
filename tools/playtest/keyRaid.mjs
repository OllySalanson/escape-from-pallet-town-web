// The ladder's second mission, THE BOLTHOLE KEY, played as a newcomer plays it:
// a save with Joy's bag home lands at THE HERON HIDE in THE CROSSING (the
// one way in the rim offers it, `Errand.landsAt`), hears Oak's word, follows the
// compass to MEOWTH'S HOARD, fights the MEOWTH sat on it,
// searches the hoard, takes the key (which calls the ride home), takes what else
// the MEOWTH had, and walks out by the way the compass points.
//
//   node tools/playtest/keyRaid.mjs <test-mode build url> <out-dir> [--port=N [--stay]] [--phone=portrait|narrow|small|landscape | --window=WxH] [--lose | --flee] [--live] [--carry-on] [--all]
//
// --all takes the hoard with SPACE (ALL) rather than the key alone with 1, as
// three of five first-hour players did (usability test, 12 Dec 2026): it checks
// the whole hoard is in the pack before the key's box and Oak's call are said,
// and that the hoard is spent rather than opening again.
//
// --carry-on plays mission 2 on the save already in the browser - mission 1 as
// `firstRaid.mjs --catch --home` left it, in the same browser (`--port=N` on both)
// and on the same origin - rather than on one it writes, so the level, team, pack
// and the raid BLUE reads at home are the ones a newcomer arrives with.
//
// --stay (with --port) leaves its tab in the hall once the key is home and the
// pit has rolled the cloud back, printing `stayed in tab <id>`, so
// `oaksTour.mjs --mission=2 --port=N --tab=<id>` plays the second homecoming on
// the same page, as a player goes on from it.
//
// Every frame is stepped at 60fps, with a quarter of a second of a person's
// reaction before each press, so the seconds it reports are game seconds. Every
// line is what happened; pictures are numbered in order. It checks, and exits 1
// on any failure: the rim offers THE HERON HIDE alone and the raid lands there; Oak's word on landing is one box naming the key, the MEOWTH and the compass; the compass goes
// to the hoard; the hoard's caption names the key; the MEOWTH comes at the
// player; the key is first in the search, and taking it Oak calls the ride in a box after it; the hoard opens again
// on one or two pieces of furniture; a hunter comes after the key on the way
// out, pictured and measured after each straight run (`the-way-out`); and the
// raid ends home with the key.
//
// --lose goes down with the key instead, as a newcomer who never heals does:
// with it in the pack the team is put on 1 HP, and the player stands by the
// hoard until the raid is lost. It checks that the key waits where the player
// fell, and nothing they were packed with. Then, with the team seen to, the
// next raid: the save gives the haul up, the raid is still out for the key and
// the compass goes to the bag where the player fell, the hoard does not hold it
// a second time, and taking it back out of the bag calls the ride home
// (`run/lostHaul.ts`; `guidedMission.test.ts` holds the plan to it).
import { mkdirSync, writeFileSync } from 'node:fs';
import { PIXEL_WINDOW, attachBrowser, launchBrowser } from './browser.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';
import { GAME, SAVE_KEY, deploy, jumpIn, sceneIs, walkIntoBase } from './deploy.mjs';
import { watchOpenBoard } from './openBoard.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'key-raid-shots'] = args.filter((arg) => !arg.startsWith('--'));
mkdirSync(out, { recursive: true });
const FRAME_MS = 1000 / 60;
const REACTION_MS = 250;
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const lose = args.includes('--lose');
// --flee runs from a hunter once, as a newcomer does: with the key in the pack
// the player stands reading until the hunter it sent walks into them, presses
// FLEE, and goes home. It checks that what the command says, what goes off the
// raid clock and what falls off the clock on the map are one number, and says
// how much of the clock was left at the gate (`run/fleePenalty.ts`).
//
// --live plays the same raid at real speed on a plain build (`npx vite build`,
// no test mode): nothing paused or stepped, as firstRaid.mjs --live does, so
// its seconds are the wall clock's, roughly. A plain build is the live project;
// the save it seeds has no name, so it only watches the harbour.
const live = args.includes('--live');
const carryOn = args.includes('--carry-on');
const stay = args.includes('--stay');
const takeAll = args.includes('--all');
const flee = args.includes('--flee');
if (stay && !option('port')) {
  throw new Error('--stay leaves its tab open for another driver, so it wants --port=N');
}
const HAUL_BAG = 'bag:lost-haul';
const KEEPSAKES = ['PIKA CUSHION', 'FIRE CUSHION', 'WATER CUSHION', 'TROPICAL PLANT', 'PRETTY FLOWERS'];

// --phone plays it in a phone's shoes (`phone.mjs`), still by keys, each picture taken in touch play with the pad up.
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
// --window=1280x720 plays it in a window of that size rather than the drivers' usual one.
const windowSize = option('window')?.split('x').map(Number);
const viewport = phone ? { width: phone.width, height: phone.height } : windowSize ? { width: windowSize[0], height: windowSize[1] } : PIXEL_WINDOW;
const browser = option('port') ? attachBrowser(Number(option('port')), { window: viewport }) : await launchBrowser({ window: viewport });
const failures = [];
let stayedIn = null;
const check = (ok, what) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
  if (!ok) failures.push(what);
};
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  let clockMs = 0;
  let shotNumber = 0;
  const log = [];
  const frames = async (count) => {
    clockMs += count * FRAME_MS;
    await (live ? new Promise((done) => setTimeout(done, count * FRAME_MS)) : page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`));
  };
  const wait = (ms) => frames(Math.max(1, Math.round(ms / FRAME_MS)));
  const say = (what) => {
    log.push({ seconds: Number((clockMs / 1000).toFixed(1)), what });
    console.log(`${(clockMs / 1000).toFixed(1).padStart(6)}s  ${what}`);
  };
  const shot = async (name) => {
    // A key press takes a phone out of touch play; a touch puts it back, as the phone would show it.
    if (phone) {
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await frames(2);
    }
    shotNumber += 1;
    await page.screenshot(`${out}/${String(shotNumber).padStart(2, '0')}-${name}.png`);
  };
  const tap = async (code) => {
    await wait(REACTION_MS);
    await page.keyDown(code);
    await frames(2);
    await page.keyUp(code);
    await frames(2);
  };
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 600; guard += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const active = (key) => page.evaluate(sceneIs(key));
  const world = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('world'); return ${expression}; })()`);
  const boxLine = async () => String(await world(`b.dialogBox?.visible ? (b.dialogBox.textObject?.text ?? '') : ''`)).replace(/\s+/g, ' ').trim();

  /** Reads whatever the raid is saying, a box at a time, and returns the lines. */
  const readOn = async () => {
    const lines = [];
    for (let guard = 0; guard < 60 && (await world(`b.sys.isActive() && b.dialogBox?.visible === true`)); guard += 1) {
      await wait(900);
      // A long line is still typing at 900ms, and read then it was cut short.
      for (let typing = 0; typing < 40 && (await world(`b.dialogBox?.isCurrentMessageComplete === false`)); typing += 1) {
        await wait(50);
      }
      const line = await boxLine();
      if (line && line !== lines.at(-1)) {
        lines.push(line);
        say(`the raid says: ${line}`);
      }
      await tap('Space');
    }
    return lines;
  };

  /** A walk to the first of some tiles: a breadth-first route, a held key to each straight run. */
  const walk = async (goals, what) => {
    const route = await world(`(() => { const goals = ${JSON.stringify(goals)};
      const c = b.collisionData, H = c.length, W = c[0].length, s = b.currentTile, id = (x, y) => y * W + x;
      const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
      const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = null;
      while (queue.length) { const [x, y] = queue.shift(); if (at(x, y)) { found = [x, y]; break; }
        for (const [dx, dy, k] of [[0,-1,'up'],[0,1,'down'],[-1,0,'left'],[1,0,'right']]) { const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny))) continue;
          if (!at(nx, ny) && b.isBlocked({ x: nx, y: ny })) continue;
          prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
      if (!found) return null; const steps = []; let cur = found;
      for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; steps.unshift(p[2]); cur = [p[0], p[1]]; }
      return steps; })()`);
    if (!route) {
      throw new Error(`nothing walks to ${what}`);
    }
    const runs = [];
    for (const step of route) {
      if (runs.at(-1)?.direction === step) runs.at(-1).tiles += 1;
      else runs.push({ direction: step, tiles: 1 });
    }
    say(`walks to ${what}: ${route.length} tiles`);
    for (const run of runs) {
      await wait(REACTION_MS);
      const from = await world(`({ ...b.currentTile })`);
      await page.keyDown(KEY[run.direction]);
      let stopped = false;
      for (let guard = 0; guard < 2000; guard += 1) {
        await frames(1);
        const at = await world(`({ ...b.currentTile, moving: Boolean(b.targetTile), gone: !b.sys.isActive() || Boolean(b.cutscene) || Boolean(b.dialogBox?.visible) || Boolean(b.search) })`);
        const walked = Math.abs(at.x - from.x) + Math.abs(at.y - from.y);
        if (at.gone) stopped = true;
        if (at.gone || walked >= run.tiles || (walked === run.tiles - 1 && at.moving)) break;
      }
      await page.keyUp(KEY[run.direction]);
      for (let guard = 0; guard < 40 && (await world(`Boolean(b.targetTile) && b.sys.isActive()`)); guard += 1) {
        await frames(1);
      }
      if (what.startsWith('the way out') && !stopped && (await active('world'))) {
        const chase = await world(`(() => { const p = b.hunterPackHere?.(); const t = b.currentTile; const h = p?.lead(t);
          return h ? { who: h.rivalId, mode: h.mode, gap: Math.abs(h.position.x - t.x) + Math.abs(h.position.y - t.y) } : { who: null }; })()`).catch(() => null);
        say(`on the way out: ${JSON.stringify(chase)}`);
        if (chase?.who) {
          chasedBy = chase.who;
          closest = Math.min(closest, chase.gap);
        }
        await shot('the-way-out');
      }
      if (stopped) {
        return false;
      }
    }
    return true;
  };

  const fightView = () => page.evaluate(`${GAME}.scene.getScene('battle').describeForTest()`);
  const choose = async (prefix) => {
    for (let guard = 0; guard < 40; guard += 1) {
      const view = await fightView();
      const index = (view.commands ?? []).findIndex((command) => command.startsWith(prefix));
      if (index < 0) return false;
      if (view.cursor === index) {
        await tap('Space');
        return true;
      }
      // A snake visits every command of the three-by-two menu with HEAL.
      await tap(['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowUp'][guard % 6]);
    }
    throw new Error(`the cursor never reached ${prefix}`);
  };
  const clockLeft = () => page.evaluate(`${GAME}.scene.getScene('world').runSession?.manager.remainingMs() ?? null`);
  const asClock = (ms) => `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, '0')}`;
  // --flee: what the one escape said it cost, and what it took.
  let fled = null;
  /** Out of the hunter's fight by FLEE, and back on the map as its price falls off the clock. */
  const runFromTheHunter = async (view) => {
    const label = view.commands.find((command) => command.startsWith('FLEE'));
    const before = await clockLeft();
    await shot('flee-says');
    await choose('FLEE');
    for (let guard = 0; guard < 300 && !(await active('world')); guard += 1) await wait(50);
    fled = { label, foe: view.foe.name, before, after: await clockLeft(), chip: null };
    for (let guard = 0; guard < 80 && !fled.chip; guard += 1) {
      await frames(2);
      fled.chip = await world(`b.clockKnock?.atMs != null && b.time.now - b.clockKnock.atMs > 150 ? b.clockBlow(b.clockKnocked(b.runSession.manager.remainingMs(), false))?.price?.words ?? null : null`);
    }
    await shot('flee-off-the-clock');
  };
  let meowthFought = false;
  let heals = 0;
  // Who came after the key on the way out, and how close they got, read after each straight run.
  let chasedBy = null;
  let closest = Infinity;
  /** A fight to its end: the MEOWTH is fought; anything else is run from. */
  const fight = async () => {
    let lastLine = '';
    let foe = null;
    for (let guard = 0; guard < 800 && (await active('battle')); guard += 1) {
      const view = await fightView();
      foe ??= view.foe?.name ?? null;
      if (view.message && view.message.text !== lastLine) {
        lastLine = view.message.text;
        say(`the fight says: ${lastLine}`);
      }
      const meowth = /MEOWTH/i.test(view.foe?.name ?? '');
      meowthFought ||= meowth;
      if (view.busy || !view.foe) await wait(200);
      else if (view.mode === 'nickname') {
        await tap('ArrowDown');
        await tap('Space');
      } else if (view.mode === 'naming') await tap('Escape');
      else if (view.mode === 'party') {
        await tap('ArrowRight');
        await tap('Space');
      } else if (!(view.commands?.length > 0) || !['main', 'moves'].includes(view.mode)) await tap('Space');
      else if (view.mode === 'main') {
        // Worn down to a third, a POTION, as Oak taught on the first raid: HEAL is one press.
        // Never healing, the run lost to LORELEI on the way out about one time in two (phone tester, 9 Dec 2026).
        // --lose means to lose, on 1 HP, and never heals.
        const hurt = !lose && !(flee && view.trainer && !fled) && view.yours && view.yours.hp * 3 <= view.yours.maxHp && heals < 3 && (view.commands ?? []).some((command) => /^(HEAL|ITEM)/.test(command));
        if (hurt) {
          heals += 1;
          say(`heals ${view.yours.name} at ${view.yours.hp}/${view.yours.maxHp} HP`);
          // A trainer's fight - a hunter's - has no HEAL: ITEM, then the POTION,
          // on the one fighting, where its list opens (`BattleScene.selectItem`).
          // Asked for HEAL alone, the driver never healed in LORELEI's fight and lost it.
          if (!(await choose('HEAL')) && (await choose('ITEM'))) {
            await wait(300);
            if (await choose('POTION')) {
              await wait(300);
              await tap('Space');
            } else {
              await tap('Escape');
            }
          }
        } else if (flee && view.trainer && !fled) {
          await runFromTheHunter(view);
        } else if (meowth || view.trainer) await choose('FIGHT');
        else if (!(await choose('RUN'))) await choose('FIGHT');
      } else if (view.mode === 'moves') {
        const move = view.moves.find((each) => each.power > 0 && each.pp > 0) ?? view.moves[0];
        await choose(move.name.toUpperCase().slice(0, 6));
      } else await tap('Space');
    }
    for (let guard = 0; guard < 300 && !(await active('world')) && !(await active('extraction')); guard += 1) {
      await wait(100);
    }
    await wait(400);
    return foe;
  };

  await page.send('Page.navigate', { url });
  // At the rim, before the jump: the one way into the vale it offers, and a
  // picture of it (`00-`, so the raid's own pictures keep their numbers).
  const atTheRim = async (expression, what) => {
    if (what === 'the button that jumps') {
      const ways = await page.evaluate(
        `${GAME}.scene.getScene('hub').offeredWays.filter(([, way]) => way.mapId === 'greystone-vale').map(([id]) => id)`,
      );
      say(`the rim offers: ${ways.join(', ')}`);
      check(ways.length === 1 && ways[0] === 'greystone-vale-stepping-stones', 'the rim offers one way into the vale, THE HERON HIDE');
      await wait(800);
      await page.screenshot(`${out}/00-the-rim.png`);
    }
    return until(expression, what);
  };
  await deploy(page, url, {
    press,
    click,
    until: atTheRim,
    wait,
    paused: !live,
    // --carry-on plays on from the save already in this browser, as the player
    // left it after mission 1: no save is written for it. A written one has a
    // team of one, never the PIDGEY mission 1 caught, and a fresh-eyes judge
    // took that for the game (the first-session critic's rounds 4 and 5).
    ...(carryOn
      ? { carryOn: true }
      : {
          missions: 1,
          raids: 1,
          level: 7,
          errands: ['bolthole-key'],
          // Mission 1 as a newcomer plays it catches the square's PIDGEY. Without
          // it the save still owes the first catch, and mission 2 lands on Oak
          // teaching that rather than on his word about the key
          // (`owesTheFirstCatch`, 6 Dec 2026).
          owned: [16],
        }),
  });
  await until(sceneIs('world'), 'the raid');
  for (let guard = 0; guard < 200 && (await world(`Boolean(b.arrival)`)); guard += 1) {
    await wait(100);
  }
  // Oak's first word, typed out, on the square.
  await wait(1800);
  await shot('landed');
  // What the raid went down with, so --lose can tell what it found from what it was packed with.
  const packed = await world(`JSON.parse(JSON.stringify(b.bag))`);
  const plan = await world(`({ mission: b.runSession.plan.guidedMission, finds: b.runSession.plan.cacheFinds, clouded: b.runSession.plan.clouded })`);
  say(`the plan: ${JSON.stringify(plan)}`);
  check(plan.mission?.errandId === 'bolthole-key' && Boolean(plan.mission.cache), 'the raid is out for THE BOLTHOLE KEY, kept in a landmark');
  check(JSON.stringify(plan.clouded) === JSON.stringify(['cloud-the-vale']), 'THE CROSSING is open and the rest of the vale under cloud');
  const landing = await readOn();
  const fell = await world(`b.runSession.plan.insertion.id`);
  check(fell === 'greystone-vale-stepping-stones', `the raid lands at THE HERON HIDE, beside the hoard (${fell})`);
  check(landing.length === 1 && /key/.test(landing[0]) && /MEOWTH/.test(landing[0]) && /compass/.test(landing[0]), "Oak's word on landing is one box: the key, the MEOWTH and the compass");
  await wait(300);
  await shot('oaks-word-read');
  const hoard = await world(`(() => { const poi = b.currentMap.pois.find((p) => p.id === b.runSession.plan.guidedMission.cache); return poi ? { label: poi.label, at: poi.position } : null; })()`);
  say(`the hoard: ${JSON.stringify(hoard)}`);
  const cue = await world(`b.wayCache?.cue ?? null`);
  say(`the compass: ${cue}`);
  check(String(cue).startsWith('BOLTHOLE KEY'), 'the compass goes to the key');
  const mark = await world(`b.raidWay?.()?.mark ?? b.wayCache?.mark ?? null`).catch(() => null);
  say(`the compass mark: ${JSON.stringify(mark)}`);

  // Up the lane to within sight of the hoard, three steps off its MEOWTH: the
  // caption names what it sits on.
  const guard = await world(`b.currentMap.entities.find((e) => e.guards?.poiId === b.runSession.plan.guidedMission.cache)?.position ?? null`);
  const near = await world(`(() => { const g = ${JSON.stringify(guard)}; const tiles = [];
    for (let dy = -3; dy <= 3; dy += 1) for (let dx = -3; dx <= 3; dx += 1) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== 3) continue;
      const t = { x: g.x + dx, y: g.y + dy }; if (!b.isBlocked(t)) tiles.push(t); }
    return tiles; })()`);
  let there = false;
  for (let attempt = 0; attempt < 8 && !there; attempt += 1) {
    if (await active('battle')) {
      say(`a fight on the way: ${await fight()}`);
      await readOn();
      continue;
    }
    await walk(near, `three steps off the MEOWTH at ${guard.x},${guard.y}`).catch((error) => say(String(error.message)));
    await readOn();
    there = await world(`Math.max(Math.abs(b.currentTile.x - ${guard.x}), Math.abs(b.currentTile.y - ${guard.y})) === 3`);
  }
  await wait(1500);
  await shot('the-hoard-from-the-lane');
  const caption = String(await world(`(() => { const poi = b.currentMap.pois.find((p) => p.id === b.runSession.plan.guidedMission.cache); return b.poiCaption(poi, false); })()`)).replace(/\s+/g, ' ');
  say(`the hoard's caption: ${caption}`);
  check(/HAS THE BOLTHOLE KEY/.test(caption), "the hoard's caption says the MEOWTH has THE BOLTHOLE KEY");

  // On to the hoard: the step into the MEOWTH's reach brings it on.
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (await active('battle')) {
      say(`fought: ${await fight()}`);
      // Back from the fight, the world says what the MEOWTH has left open.
      for (let guard = 0; guard < 30 && !(await world(`b.sys.isActive() && b.dialogBox?.visible === true`)); guard += 1) {
        await wait(100);
      }
      await wait(1500);
      await shot('the-hoard-open');
      await readOn();
      continue;
    }
    const opened = await world(`Boolean(b.search)`);
    if (opened) break;
    await walk([hoard.at], `MEOWTH'S HOARD at ${hoard.at.x},${hoard.at.y}`).catch((error) => say(String(error.message)));
    if (!(await active('battle')) && (await world(`b.cutscene !== null && b.cutscene !== undefined`))) {
      await shot('the-meowth-comes');
    }
    for (let guard = 0; guard < 40 && !(await active('battle')) && (await world(`Boolean(b.cutscene)`)); guard += 1) {
      await wait(100);
    }
    await readOn();
    for (let guard = 0; guard < 60 && !(await active('battle')) && !(await world(`Boolean(b.search)`)); guard += 1) {
      await wait(100);
    }
  }
  check(meowthFought, 'the MEOWTH came at the player and was fought');
  await until(`${GAME}.scene.getScene('world').search !== null`, 'the hoard searched');
  await wait(2500);
  await shot('the-hoard-searched');
  const pieces = await world(`b.search.pieces.map((p) => p.itemId)`);
  say(`the hoard holds: ${pieces.join(', ')}`);
  check(pieces[0] === 'bolthole-key', 'the key comes to light first');
  await tap(takeAll ? 'Space' : 'Digit1');
  // The find is its box, and Oak calling the ride is his own, read after it.
  // Read once the line has typed out: read as it typed, it was "You found the
  // BOLTHOLE KEY", short of its "!". The words and whether they are all there
  // are read in one go: asked one after the other, at real speed (--live) the
  // line finished between the two, and the short words were kept as whole.
  const typedLine = async () => {
    const at = await world(`({ text: b.dialogBox?.visible ? (b.dialogBox.textObject?.text ?? '') : '', whole: b.dialogBox?.isCurrentMessageComplete === true })`);
    return { text: String(at.text).replace(/\s+/g, ' ').trim(), whole: at.whole };
  };
  let found = '';
  for (let guard = 0; guard < 40; guard += 1) {
    await wait(100);
    const line = await typedLine();
    found = line.text;
    if (/BOLTHOLE KEY/.test(found) && line.whole) break;
  }
  say(`taking it: ${found}`);
  if (takeAll) {
    const taken = await world(`b.currentMap.pois.some((p) => p.id === b.runSession.plan.guidedMission.cache) ? (b.runSession.cachesSearched?.[b.runSession.plan.guidedMission.cache]?.taken.length ?? 0) : -1`);
    check(taken === -1 || taken === pieces.length, `SPACE ALL took the whole hoard before the key's box (${taken === -1 ? 'hoard spent' : `${taken} of ${pieces.length}`})`);
  }
  await wait(800);
  await shot('the-key-found');
  await tap('Space');
  let called = '';
  for (let guard = 0; guard < 40; guard += 1) {
    await wait(100);
    const line = await typedLine();
    called = line.text;
    if (/^OAK: /.test(called) && line.whole) break;
  }
  say(`then: ${called}`);
  check(found === 'You found the BOLTHOLE KEY!' && /^OAK: The [a-z]+'s coming to [A-Z' ]+!$/.test(called), 'taking the key says so, and Oak calls the ride in a box of his own');
  await wait(800);
  await shot('oak-calls-the-ride');
  await readOn();
  check(await world(`b.runSession.missionRideCalled === true`), 'the ride home is called');
  // With --all nothing is left to open again, and a player stood still is
  // what the hunter the key sends catches up with (`LIFT_CHASE_HEAD_START_MS`).
  if (!takeAll) {
    for (let guard = 0; guard < 40 && !(await world(`Boolean(b.search)`)); guard += 1) {
      await wait(100);
    }
    await wait(2500);
  }
  await shot('the-rest-of-the-hoard');
  const rows = await world(`b.search ? b.searchView(b.search).rows.map((r) => r.label ?? r.name ?? JSON.stringify(r)) : []`).catch(() => []);
  say(`the hoard again: ${JSON.stringify(rows)}`);
  const furniture = rows.filter((row) => KEEPSAKES.some((name) => String(row).toUpperCase().includes(name)));
  if (takeAll) {
    check(rows.length === 0, `the hoard is spent, and does not open again (${rows.length} rows)`);
  } else {
    check(furniture.length >= 1 && furniture.length <= 2, `the hoard opens again on one or two pieces of furniture (${furniture.length})`);
    await tap('Space');
    await wait(3000);
  }
  await readOn();
  const bag = await world(`JSON.stringify(b.bag)`);
  say(`the pack: ${JSON.stringify(bag)}`);
  const cueHome = await world(`b.wayCache?.cue ?? null`);
  say(`the compass now: ${cueHome}`);

  if (lose) {
    // --lose: the key in the pack and the team on 1 HP, the player stands by
    // the hoard until the raid is lost - to a hunter who comes to them, or to
    // the clock's own at 0:00. A fight can be over between one look and the next.
    await world(`(() => { for (const pokemon of b.party.pokemon) pokemon.currentHp = 1; return true; })()`);
    const carried = await world(`JSON.parse(JSON.stringify(b.bag))`);
    const fellAt = await world(`({ ...b.currentTile })`);
    const resultUp = `Boolean(document.querySelector('[data-continue]'))`;
    for (let guard = 0; guard < 120 && !(await page.evaluate(resultUp)); guard += 1) {
      if (await active('battle')) {
        say(`fought, on 1 HP: ${await fight()}`);
        continue;
      }
      if (await world(`b.sys.isActive() && b.dialogBox?.visible === true`)) {
        await readOn();
        continue;
      }
      await wait(5000);
    }
    // A defeat holds each of its beats for a key.
    for (let guard = 0; guard < 40 && !(await page.evaluate(resultUp)); guard += 1) {
      await tap('Space');
      await wait(500);
    }
    await wait(1000);
    await shot('lost-with-the-key');
    const lostResult = (await page.evaluate(`document.querySelector('[aria-label="Raid result"]')?.innerText ?? ''`)).replace(/\s+/g, ' ').trim();
    say(`the result: ${lostResult.slice(0, 300)}`);
    check(await page.evaluate(resultUp), 'the raid is lost with the key in the pack, and the result is up');
    const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress`);
    const haul = (await saved()).lostHaul;
    say(`the haul: ${JSON.stringify(haul)}`);
    check(
      haul?.items?.some((piece) => piece.itemId === 'bolthole-key') && Math.abs(haul.position.x - fellAt.x) + Math.abs(haul.position.y - fellAt.y) <= 1,
      'the key waits where the player fell',
    );
    // Found is what the pack gained on the raid: a Poké Ball out of a cache waits too, the three it was packed with do not.
    const overFound = (haul?.items ?? []).filter((piece) => piece.quantity > (carried[piece.itemId] ?? 0) - (packed[piece.itemId] ?? 0));
    say(`packed with: ${JSON.stringify(packed)}; went down with: ${JSON.stringify(carried)}`);
    check(overFound.length === 0, `and nothing they were packed with (${JSON.stringify(overFound)})`);

    // Home, the team seen to (by writing it down, as JOY would), and the
    // game opened again from the title, as a player coming back has it.
    await page.evaluate(`document.querySelector('[data-continue]').click()`);
    await until(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, 'the hall');
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); for (const stored of save.stash.pokemon) { stored.pokemon.currentHp = 999; stored.pokemon.primaryStatus = null; } save.raidProgress.lastBench = save.stash.pokemon.map((stored) => stored.id).slice(0, 1); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await page.send('Page.reload', {});
    await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 90_000, what: 'the title' });
    if (!live) await page.evaluate(`${GAME}.pauseLoop()`);
    await wait(600);
    await press('Space');
    await until(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, 'the harbour');
    for (let guard = 0; guard < 60 && (await page.evaluate(`${GAME}.scene.getScene('base').dialogBox?.visible === true`)); guard += 1) {
      await tap('Space');
      await wait(300);
    }
    await walkIntoBase(page, 'raid-arena', { press, until, wait });
    await jumpIn(page, { press, until, wait });
    await until(sceneIs('world'), 'the next raid');
    for (let guard = 0; guard < 200 && (await world(`Boolean(b.arrival)`)); guard += 1) {
      await wait(100);
    }
    await wait(1800);
    await shot('back-for-the-key');
    await readOn();
    check((await saved()).lostHaul === undefined, 'the next raid takes the haul off the save');
    const again = await world(`({ mission: b.runSession.plan.guidedMission, finds: b.runSession.plan.cacheFinds, landed: b.runSession.plan.insertion.id })`);
    say(`the next raid: ${JSON.stringify(again)}`);
    check(again.mission?.itemId === 'bolthole-key' && again.mission.cache === HAUL_BAG, 'it is still out for the key, kept in the bag where the player fell');
    check(!Object.values(again.finds ?? {}).flat().some((find) => find.itemId === 'bolthole-key'), 'and the hoard does not hold it a second time');
    const bagAt = await world(`(() => { const bag = b.runSession.trainerBags?.['${HAUL_BAG}']; return bag ? { x: bag.position.x, y: bag.position.y } : null; })()`);
    say(`the bag: ${JSON.stringify(bagAt)}`);
    check(bagAt !== null && Math.abs(bagAt.x - haul.position.x) <= 2 && Math.abs(bagAt.y - haul.position.y) <= 2, 'the bag lies where the player fell');
    const cueAgain = await world(`b.wayCache?.cue ?? null`);
    say(`the compass: ${cueAgain}`);
    check(String(cueAgain).startsWith('BOLTHOLE KEY'), 'the compass goes to the key');
    if (bagAt === null) throw new Error('no bag of the player’s own on the map');
    for (let attempt = 0; attempt < 6 && !(await world(`Boolean(b.search)`)); attempt += 1) {
      if (await active('battle')) {
        say(`a fight on the way: ${await fight()}`);
        await readOn();
        continue;
      }
      // A step on to the bag opens it; stood beside it, it is faced and asked.
      const reached = await world(`b.currentTile.x === ${bagAt.x} && b.currentTile.y === ${bagAt.y}`);
      if (!reached) await walk([bagAt], `the bag where the player fell, at ${bagAt.x},${bagAt.y}`).catch((error) => say(String(error.message)));
      await readOn();
      if (!(await world(`Boolean(b.search)`))) await tap('Space');
      await wait(600);
    }
    await wait(1500);
    await shot('the-bag-opened');
    for (let guard = 0; guard < 8 && !(await world(`b.bag.count('bolthole-key') === 1`)); guard += 1) {
      await tap('Digit1');
      await wait(700);
    }
    await readOn();
    check(await world(`b.bag.count('bolthole-key') === 1`), 'the key is taken back out of it');
    check(await world(`b.runSession.missionRideCalled === true`), 'which calls the ride home');
    await shot('the-key-back');
  } else {
    if (flee) {
      for (let guard = 0; guard < 400 && !(await active('battle')); guard += 1) {
        await wait(100);
        if (await world(`b.sys.isActive() && b.dialogBox?.visible === true`)) await readOn();
      }
      await fight();
      const cost = fled ? Math.round((fled.before - fled.after) / 1000) : null;
      say(`ran from the hunter: ${JSON.stringify(fled)}`);
      // The hunter the key sends came to them here, not on the way out.
      if (fled) {
        chasedBy = 'the hunter';
        closest = 0;
      }
      check(cost !== null && fled.label.startsWith(`FLEE -${cost}s`), `FLEE says what it takes off the clock (${fled?.label}, and ${cost}s went)`);
      check(fled?.chip === `-${asClock((cost ?? 0) * 1000)}`, `and the same falls off the clock on the map (${fled?.chip})`);
      await readOn();
    }
    let left = await clockLeft();
    for (let attempt = 0; attempt < 10 && !(await active('extraction')); attempt += 1) {
      if (await active('battle')) {
        say(`a fight on the way out: ${await fight()}`);
        await readOn();
        continue;
      }
      await readOn();
      const exit = await world(`b.nearestExitCue()?.position ?? null`).catch(() => null);
      if (!exit) {
        await wait(300);
        continue;
      }
      await walk([exit], `the way out at ${exit.x},${exit.y}`).catch((error) => say(String(error.message)));
      left = (await clockLeft()) ?? left;
      for (let guard = 0; guard < 30 && !(await active('extraction')); guard += 1) {
        await wait(100);
      }
    }
    for (let guard = 0; guard < 300 && !(await active('extraction')); guard += 1) {
      await wait(100);
    }
    await wait(1500);
    await shot('home');
    const result = (await page.evaluate(`document.querySelector('[aria-label="Raid result"]')?.innerText ?? ''`)).replace(/\s+/g, ' ').trim();
    say(`the result: ${result.slice(0, 500)}`);
    say(`left on the clock at the gate: ${asClock(left)}`);
    // Taking the key sends a hunter, from out of sight once the hoard is shut
    // (`liftChaseDue`): LORELEI stood on the next tile as it shut, and the
    // mission ended in a fight on the spot (round 3, 8 Dec 2026, #1697).
    if (!lose) {
      check(chasedBy !== null, `a hunter comes after the key on the way out${chasedBy ? `: ${chasedBy.toUpperCase()}, ${closest} tiles at the closest` : ''}`);
    }
    // Home is THE BOLTHOLE KEY HOME on the card. A lost raid's card names the
    // key too - BOLTHOLE KEY ×1 WAITS - and passed for home, then the run
    // timed out waiting for a hall the defeat never opens (phone tester, 9 Dec 2026).
    const lostIt = /WAITS/i.test(result);
    const home = /BOLTHOLE KEY HOME/i.test(result) && !lostIt;
    check(home, `the raid ends home with the key${home ? '' : lostIt ? ': it was lost on the way out, and the key waits where the player fell' : ': the card says no key came home'}`);
    if (!home) {
      say('the raid was not brought home, so the hall is not asked after');
    } else {
      // Home to THE RAID ARENA: the key home lifts the rest of the vale's cloud,
      // and the pit rolls it back off the vale from the ground that was open
      // (\`base/pitHeldCloud.ts\`), with each way in lighting as the cloud goes off it.
      await page.evaluate(`document.querySelector('[data-continue]')?.click()`);
      const hall = `${GAME}.scene.getScene('base')`;
      await until(`${GAME}.scene.isActive('base') && ${hall}.ready`, 'the hall');
      const lift = async () => page.evaluate(`(() => { const l = ${hall}.fogLift; return l ? { opening: l.opening, line: l.line, steps: l.steps, of: l.of, elapsed: Math.round(l.elapsedMs) } : null; })()`);
      const dark = `(() => { const a = ${hall}.arena; return a ? a.lights.filter((light) => a.stillLiftingAt(a.floorPixelOf(light.landing.tile))).length : 0; })()`;
      const first = await lift();
      say(`home: ${JSON.stringify(first)}`);
      // The board as it drops in and while it stays: never over the window's top
      // edge, and carrying what waits in the vale it names, pinned on its spot.
      let darkest = 0;
      const shots = [[0.1, 'the-cloud-starts-to-roll'], [0.45, 'rolling-back'], [0.8, 'nearly-off']];
      let taken = 0;
      const board = await watchOpenBoard(page, {
        wait,
        shot,
        prefix: 'vale-open-board',
        onFrame: async () => {
          const now = await lift();
          darkest = Math.max(darkest, await page.evaluate(dark));
          if (now && taken < shots.length && now.steps / now.of >= shots[taken][0]) {
            await shot(shots[taken][1]);
            taken += 1;
          }
        },
      });
      say(`the board: ${JSON.stringify(board)}`);
      check(board?.line === 'GREYSTONE VALE IS OPEN', 'home, the pit rolls the cloud back off the vale: GREYSTONE VALE IS OPEN');
      check(board !== null && board.highest !== null && board.highest >= 0, `the board never goes over the window's top edge${board?.highest != null ? ` (its highest top: ${board.highest})` : ''}`);
      check(board?.picture === 'icon-oaks-parcel' && board.pinShown, 'it carries what waits in the vale opened, pinned in the pit on its spot');
      const lights = await page.evaluate(`${hall}.arena?.lights.length ?? 0`);
      say(`ways in: ${lights}, under the cloud at its darkest: ${darkest}`);
      // A save two missions in is offered Millbrook's landings and the Stepping
      // Stones it landed at, which no cloud was over by then, so there is no way
      // in for the rolling cloud to keep dark here.
      say(darkest > 0 ? 'a way in stayed dark under the rolling cloud until it went off it' : 'every way in offered was on open ground, so none waited for the cloud');
      await wait(600);
      check((await page.evaluate(dark)) === 0, 'and every way in is lit once it has');
      await shot('the-vale-open');
      // In the hall with the key home, where Oak's tour starts: the tab stays
      // there for oaksTour.mjs --tab, which a new tab loading the save never plays.
      if (stay) {
        stayedIn = page;
        console.log(`stayed in tab ${page.targetId}`);
      }
    }
  }
  writeFileSync(`${out}/key-raid.json`, JSON.stringify({ log, failures }, null, 2));
} catch (error) {
  failures.push(String(error?.stack ?? error));
  console.error(error);
} finally {
  if (stayedIn) {
    // Its connection goes and the tab stays, in the hall, for the next driver.
    await stayedIn.disconnect();
  } else {
    await browser.close();
  }
}
console.log(failures.length === 0 ? '\nEvery check passed.' : `\n${failures.length} failed.`);
process.exit(failures.length === 0 ? 0 : 1);
