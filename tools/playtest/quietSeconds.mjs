// After something big, the player is left alone for a moment (the first ten
// minutes watched as one film, 22 Dec 2026). Plays a new save's first raid at its
// own speed on the game as it ships, and writes down when each thing came on to
// the screen: the feet down and Oak's first box; JOY's MEDICINE BAG, its box, the
// second it is held, Oak calling the bike and the view going to it; the first
// steps with it, and the hunter; and every word the street called out with a
// hunter after the player.
//
//   node tools/playtest/quietSeconds.mjs <plain build url> <out dir> [--phone=portrait|small] [--mash] [--look|--step] [--seed=7]
//
// --mash taps OK as fast as a thumb goes. --look and --step are only the landing,
// on MISSION 1, the one raid whose landing is looked at before it is talked over
// (`WorldScene.breatheOnLanding`): --look leaves it alone, and --step takes a step
// at once, which Oak has to ring on. Without either it is JOY's bag and what comes
// of lifting it. Writes timeline.json, and the frames
// the browser showed of the landing and of the bag, each named by its millisecond,
// for `ffmpeg` or an eye.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (!base || !out || (option('phone') && !phone)) throw new Error('usage: quietSeconds.mjs <plain build url> <out dir> [--phone=portrait|small] [--mash] [--look|--step] [--seed=7]');
const mash = args.includes('--mash');
const stepOnly = args.includes('--step');
const landingOnly = stepOnly || args.includes('--look');
const seed = Number(option('seed') ?? 7);
mkdirSync(out, { recursive: true });
const W = `${GAME}.scene.getScene('world')`;
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  failed += ok ? 0 : 1;
};

/** Every frame, in the page: what has just come on to the screen or gone off it, by the wall clock. */
const WATCH = `(() => {
  const seen = (window.__seen = []);
  const last = {};
  const now = (key, value, what) => { if (last[key] === value) return; last[key] = value; if (what !== null) seen.push({ at: Date.now(), key, what: what ?? value, clock: last.clock, steps: last.steps }); };
  const look = () => {
    requestAnimationFrame(look);
    const w = ${GAME}?.scene.getScene('world');
    if (!w?.sys.isActive() || !w.dialogBox || !w.runSession) return;
    last.clock = w.runSession.manager.remainingMs();
    last.steps = w.runSession.stepsTaken ?? 0;
    now('down', !w.arrival, w.arrival ? null : 'feet on the ground');
    const box = w.dialogBox;
    const words = box.visible && box.alpha > 0 ? box.boxText.replace(/\\s+/g, ' ') : '';
    now('box', words, words || 'the box goes');
    now('held', Boolean(w.heldUp), w.heldUp ? 'held up' : 'put away');
    now('glance', Boolean(w.rideGlance), w.rideGlance ? 'the view goes to the ride' : 'the view is back');
    now('home', w.raidWay()?.mark?.out === true, w.raidWay()?.mark?.out === true ? 'the compass turns home' : 'the compass is on something');
    now('hunted', w.isHunted(), w.isHunted() ? 'a hunter has seen them' : 'nobody is after them');
    now('shot', Boolean(w.moment), w.moment ? 'the big shot' : 'the big shot is over');
    const bird = w.bird?.bird?.visible === true;
    now('bird', bird, bird ? 'a bird goes over' : null);
    const call = w.villageCall?.saying?.words ?? '';
    now('street', call, call ? 'street: ' + call : null);
  };
  requestAnimationFrame(look);
})();
(() => { const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (into) => { if (into instanceof Uint32Array && into.length === 1) { into[0] = ${seed}; return into; } return real(into); }; })();`;

const browser = await launchBrowser({ window: phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH });
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`document.readyState === 'complete'`, { timeoutMs: 120_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: base });

  /** Where a thumb would press for a key: an arm of the pad, or OK. */
  const padPoint = (code) =>
    page.evaluate(`((code) => {
      const box = (node) => { const r = node?.getBoundingClientRect(); return r && r.width > 0 ? r : null; };
      const arm = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[code];
      const r = arm ? box(document.querySelector('.touch-pad .tp-dpad')) : [...document.querySelectorAll('.touch-pad [data-key="' + code + '"]')].map(box).find(Boolean);
      return r ? { x: r.left + r.width / 2 + ((arm?.[0] ?? 0) * r.width) / 3, y: r.top + r.height / 2 + ((arm?.[1] ?? 0) * r.height) / 3 } : null;
    })(${JSON.stringify(code)})`);
  const press = async (code, holdMs = 60) => {
    const at = phone && (await padPoint(code));
    if (at) {
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
      await sleep(holdMs);
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      return;
    }
    await page.keyDown(code);
    await sleep(holdMs);
    await page.keyUp(code);
  };
  const until = (expression, what = expression, timeoutMs = 90_000) => page.waitFor(expression, { what, timeoutMs });
  const click = (text) =>
    until(`(() => { const b = [...document.querySelectorAll('button')].find((each) => each.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !each.disabled); if (!b) return false; b.click(); return true; })()`, `the button ${text}`);

  const frames = [];
  page.on('Page.screencastFrame', ({ data, sessionId }) => {
    frames.push({ at: Date.now(), data });
    void page.send('Page.screencastFrameAck', { sessionId });
  });
  const world = (expression) => page.evaluate(`(() => { const w = ${W}; return ${expression}; })()`);
  const events = () => page.evaluate('window.__seen');
  /** The first thing of a kind to have come on after a time, waited for. */
  const seen = async (matches, from = 0, timeoutMs = 20_000) => {
    for (const end = Date.now() + timeoutMs; Date.now() < end; await sleep(40)) {
      const found = (await events()).find((each) => each.at >= from && matches(each));
      if (found) return found;
    }
    return null;
  };
  const boxUp = () => world(`w.sys.isActive() && w.dialogBox.visible`);
  const readOn = async () => {
    for (let guard = 0; guard < 200 && (await boxUp()); guard += 1) {
      if (mash) {
        await press('Space', 40);
        await sleep(90);
      } else if (await world('w.dialogBox.isCurrentMessageComplete')) {
        await sleep(500);
        await press('Space');
      } else {
        await sleep(60);
      }
    }
  };
  /** One tile towards a place, by whichever way is shortest now; false when the world has something to say or do first. */
  const stepTo = async (target) => {
    const code = await world(`(() => {
      if (!w.sys.isActive() || w.dialogBox.visible || w.cutscene || w.moment || w.targetTile) return null;
      const t = ${JSON.stringify(target)}; const from = w.currentTile; const key = (p) => p.x + ',' + p.y;
      const cameBy = new Map([[key(from), '']]); const queue = [from];
      while (queue.length) { const at = queue.shift(); if (at.x === t.x && at.y === t.y) return cameBy.get(key(at)) || null;
        for (const [name, dx, dy] of [['ArrowUp', 0, -1], ['ArrowDown', 0, 1], ['ArrowLeft', -1, 0], ['ArrowRight', 1, 0]]) { const n = { x: at.x + dx, y: at.y + dy }; if (cameBy.has(key(n)) || (w.isBlocked(n) && !(n.x === t.x && n.y === t.y))) continue; cameBy.set(key(n), cameBy.get(key(at)) || name); queue.push(n); } }
      return null; })()`);
    if (!code) {
      await sleep(50);
      return false;
    }
    await press(code, 70);
    for (let guard = 0; guard < 40 && (await world('Boolean(w.targetTile)')); guard += 1) await sleep(16);
    return true;
  };

  // The camera rolls from the moment there is a valley to fall into: the deploy is back only once they are down.
  const rolling = (async () => {
    for (const end = Date.now() + 300_000; Date.now() < end; await sleep(100)) {
      // The deploy loads the page again on its save: asked in the middle of that there is nobody to answer.
      if (await page.evaluate(sceneIs('world')).catch(() => false)) return page.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 2 });
    }
    throw new Error('never saw the raid open');
  })();
  await deploy(page, base, { press, click, until, wait: sleep, missions: 0, errands: landingOnly ? [] : ['medicine-bag'] });
  await rolling;
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);

  // --- Feet on the ground, and Oak --------------------------------------------
  const down = await (async () => {
    for (const end = Date.now() + 40_000; Date.now() < end; await sleep(30)) {
      const found = (await events()).find((each) => each.key === 'down');
      if (found) return found;
      if (mash) await press('Space', 30);
    }
    throw new Error('never came down');
  })();
  const oaks = (each) => each.key === 'box' && each.what.startsWith('OAK');
  /** Oak's first box, with OK tapped all the way to it when mashing. */
  const oakRings = async () => {
    if (mash) for (let guard = 0; guard < 40 && !(await events()).some(oaks); guard += 1) await press('Space', 40).then(() => sleep(60));
    return seen(oaks, down.at);
  };
  if (stepOnly) {
    await sleep(250);
    const way = await world(`[['ArrowRight', 1, 0], ['ArrowLeft', -1, 0], ['ArrowDown', 0, 1], ['ArrowUp', 0, -1]].find(([, dx, dy]) => !w.isBlocked({ x: w.currentTile.x + dx, y: w.currentTile.y + dy }))[0]`);
    const pressed = Date.now();
    await press(way, 400);
    const oak = await seen(oaks, down.at);
    console.log(`     down, a step ${pressed - down.at} ms on, Oak ${oak?.at - pressed} ms after the press`);
    check(oak !== null && oak.steps === 1, `a step rings Oak at once (${oak?.steps} step taken)`);
    check(oak !== null && oak.at - pressed < 700 && !(await world('Boolean(w.targetTile)')), 'as it lands, and not half way through the next');
    check(oak?.clock === down.clock, 'and the clock has not moved');
  } else if (landingOnly) {
    const oak = await oakRings();
    check(oak !== null && oak.at - down.at >= 1300, `feet on the ground, and ${oak?.at - down.at} ms to look before Oak speaks`);
    check(oak?.clock === down.clock, 'and the clock stood still for it');
  } else {
    const oak = await oakRings();
    await sleep(600);
    const landed = Date.now();
    const landing = frames.filter((each) => each.at >= down.at - 700 && each.at <= landed);
    await readOn();

    // --- The bag ---------------------------------------------------------------
    const bag = await world(`(() => { const l = w.lootForCurrentMap().find((each) => each.itemId === 'medicine-bag'); return l && { x: l.position.x, y: l.position.y }; })()`);
    const isFind = (each) => each.key === 'box' && /MEDICINE BAG!/.test(each.what);
    for (let guard = 0; guard < 400 && !(await events()).some(isFind); guard += 1) {
      if (await page.evaluate(`${GAME}.scene.isActive('battle')`)) throw new Error('a fight on the way to the bag');
      if (await boxUp()) {
        // Theirs, or a bird's: read on, but never past the find.
        if (!(await events()).some(isFind)) await readOn();
      } else await stepTo(bag);
    }
    const find = await seen(isFind);
    if (!find) throw new Error('never got the bag');
    await readOn();
    const call = await seen((each) => each.key === 'box' && /coming to/.test(each.what), find.at);
    const shut = await seen((each) => each.key === 'box' && each.what === 'the box goes', call?.at ?? find.at);
    // --- Off with it, and whoever heard ------------------------------------------
    const exit = await world('w.nearestExitCue()?.position');
    const isHunter = (each) => each.key === 'hunted' && each.what === 'a hunter has seen them';
    for (const end = Date.now() + 9_000; Date.now() < end; ) {
      if (!(await world('w.sys.isActive()'))) break;
      if (await boxUp()) await readOn();
      else await stepTo(exit);
    }
    const hunter = await seen(isHunter, find.at, 200);
    const all = await events();
    const since = all.filter((each) => each.at >= find.at - 3000);
    for (const each of since) console.log(`     ${String(each.at - find.at).padStart(6)} ms  step ${String(each.steps).padStart(2)}  ${(each.clock / 1000).toFixed(1)} s left  ${each.what}`);
    // The find's box shut, which is when nothing but the bag is up - until the next thing of any kind.
    const quiet = (() => {
      const next = since.find((each) => each.at > find.at && ['box', 'glance', 'home'].includes(each.key) && !isFind(each) && each.what !== 'the box goes');
      const gone = since.find((each) => each.at > find.at && each.key === 'box' && each.what === 'the box goes');
      return { next, gone, ms: gone && next && gone.at <= next.at ? next.at - gone.at : 0 };
    })();
    check(quiet.ms >= 900, `the bag is held ${quiet.ms} ms with nothing new on the screen, and then: ${quiet.next?.what}`);
    // The box shuts part of the way through a frame, so a frame of the clock may go either side of it.
    check(Math.abs(call?.clock - quiet.gone?.clock) < 100, 'and the clock stood still for it');
    check(hunter !== null && shut !== null && hunter.steps - shut.steps >= 4, `the hunter comes ${hunter?.steps - shut?.steps} steps after the last box, ${hunter?.at - shut?.at} ms`);
    check(since.some((each) => each.key === 'shot' && each.what === 'the big shot'), 'with his big shot');
    // Six seconds to cross, so one that set off before the find was still going over it.
    const birds = all.filter((each) => each.key === 'bird' && each.at > find.at - 6000 && each.at < (hunter?.at ?? find.at + 9000));
    check(birds.length === 0, `no bird goes over it (${birds.map((each) => `${each.at - find.at} ms`).join(', ') || 'none'})`);
    let after = false;
    const over = [];
    for (const each of all) {
      if (each.key === 'hunted') after = isHunter(each);
      if (each.key === 'street' && after) over.push(each.what);
    }
    check(over.length === 0, `the street says nothing with a hunter after them (${over.join(' / ') || 'nothing'})`);
    console.log(`     from the bag to the hunter: ${hunter?.at - find.at} ms`);
    const kept = { landing, bag: frames.filter((each) => each.at >= find.at - 1500 && each.at <= (hunter?.at ?? find.at + 8000) + 5000) };
    for (const [name, shots] of Object.entries(kept)) {
      mkdirSync(`${out}/${name}`, { recursive: true });
      const zero = name === 'landing' ? down.at : find.at;
      for (const { at, data } of shots) writeFileSync(`${out}/${name}/${String(at - zero + 10_000).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64'));
    }
    writeFileSync(`${out}/timeline.json`, JSON.stringify({ down, oak, find, call, shut, hunter, events: all }, null, 1));
  }
} catch (error) {
  failed += 1;
  console.error(`Error: ${error.message}`);
} finally {
  await browser.close();
}
process.exitCode = failed > 0 ? 1 : 0;
