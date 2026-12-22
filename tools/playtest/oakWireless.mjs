// Calls Professor Oak in a raid and plays his wireless: O brings the set up,
// the arrows tune it from key to key, a click on a key or a pin tunes it too,
// and O puts it away. Writes a picture of every key and what Oak says of each,
// and fails a line that is not the one the set was built with, a set that
// does not come up or go, or a raid clock that ran while it was up.
//
//   node tools/playtest/oakWireless.mjs <test-mode build url> <out dir> [--port=N]
//        [--window=1280x800] [--phone=portrait|landscape|small] [--at=3,40]
//        [deploy options: --raids=N --errands=a,b --level=N ...]
//
// `--hunter=N` brings the pack out and puts the nearest hunter N steps' walk off and
// after the player before the set comes up (`--met` for one who has caught them
// before, `--mast` for a base with Brock's radio mast), and stops once every key
// is photographed: put away, the set would hand the player to the hunter.
//
// After each call it sends the compass under the clock after a thing: tunes the
// set to it and puts the set away, and fails a compass that is not then after
// that thing with its picture beside the dial, or one that does not go back to
// the raid's own errand once the set is left on YOU. `--follow=home,job` names
// the things (the way home, unless told); one not on the set is passed over.
//
// With `--hunter` it also checks that Oak rings: his key beside the game (the
// bar's on a desktop, the tray's on a phone) is lit once the hunters are out
// and his face comes up over the raid with it, no box has come up, O then has
// him say his one line with the player walking and the clock running, O again
// puts it away, the next O opens the set on the hunter, and the light goes.
// `--tap-face` answers a phone's ring by tapping his face instead of the key.
// `--ring-only` stops there; on a build from before his face it only takes the
// pictures, which is how `docs/screens/oak-answers/` has its before.
//
// `--face=ride,glitter,guard,box,gate` stands the player in front of each of
// those in turn, facing it, and calls: the set must open on that thing with
// Oak's one line about it ("That bike takes you home. Hop on when you're
// ready."). A kind the map has none of this raid is skipped and said so.
//
// `--stand=x,y` stands the player on that tile before the first call, and
// `--ride-called` opens the guided mission's ride as its thing being found
// does, so the set's way home is that ride: `--stand=74,141 --ride-called` on
// a new save's first raid is the spot where the walk to WESTWARD ROAD's bike
// sets off south and the bike lies south-west (`docs/screens/raid-guidance/`).
//
// `--live` plays it on a plain URL at real speed, with nothing stepped: the
// one pass a change is owed before it is called done.
//
// `docs/screens/oak-wireless/` is made with it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, deploy, deployOptions, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: oakWireless.mjs <url> <out dir> [--at=3,40] [--phone=portrait]');
mkdirSync(out, { recursive: true });
const [width, height] = option('window', '1280x800').split('x').map(Number);
const times = option('at', '3,40').split(',').map(Number);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const live = args.includes('--live');
const hunterAt = option('hunter') ? Number(option('hunter')) : undefined;
const url = new URL(base);
if (!live) url.searchParams.set('testmode', 'pixels');
const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
const world = `${GAME}.scene.getScene('world')`;
const log = { window: phone ? option('phone') : `${width}x${height}`, calls: [] };
const faults = [];

try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = live ? (ms) => new Promise((done) => setTimeout(done, ms)) : (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 900; i += 1) {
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
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  const raids = option('raids');
  await deploy(page, url.href, { press, click, until, wait, paused: !live, ...deployOptions(args), ...(raids === undefined ? {} : { raids }) });
  await until(sceneIs('world'), 'the raid');
  // A phone is played by touch from here on, and never by a key: a key pressed
  // from here is a keyboard, which takes the pad away and moves the stage under
  // the next finger. The first touch is what brings the pad up.
  const padTap = async (selector, at = [0.5, 0.5]) => {
    const spot = await page.evaluate(`(() => { const e = document.querySelector('.touch-pad:not([hidden]) ${selector}'); if (!e) return null; const r = e.getBoundingClientRect(); return r.width === 0 ? null : [r.left + r.width * ${at[0]}, r.top + r.height * ${at[1]}]; })()`);
    if (!spot) throw new Error(`the touch pad has no ${selector} to press`);
    await touchTap(page, spot[0], spot[1]);
  };
  if (phone) {
    await emulateDevice(page, phone);
    await wait(600);
    await touchTap(page, 4, 4);
    await wait(600);
    if (!(await page.evaluate(`document.body.classList.contains('touch-play')`))) throw new Error('a touch did not bring the pad up');
  }
  const set = () => page.evaluate(`${world}.describeForTest().wireless`);
  const clock = () => page.evaluate(`${world}.runSession.manager.remainingMs()`);
  /** What the compass under the clock is after: the thing, whether it was asked for, and whether it is a way out. */
  const way = () => page.evaluate(`(() => { const w = ${world}.describeForTest().raid?.way; return w && w.toward ? { thing: w.thing, asked: w.asked, out: w.out, toward: w.toward } : null; })()`);
  // Whatever the raid opens on is read through first.
  for (let i = 0; i < 20 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) {
    await page.evaluate(`${world}.dialogBox.skip()`);
    await wait(100);
    await (phone ? padTap('.tp-ok') : press('Space'));
    await wait(250);
  }
  const stand = option('stand');
  if (stand || args.includes('--ride-called')) {
    const [x, y] = (stand ?? '').split(',').map(Number);
    await page.evaluate(`(() => { const w = ${world};
      if (${args.includes('--ride-called')} && w.runSession) { w.runSession.missionRideCalled = true; w.refreshExtractionMarkers(); }
      if (${stand ? 'true' : 'false'}) { const off = w.player.y - w.currentTile.y * 16; w.currentTile = { x: ${x || 0}, y: ${y || 0} }; w.targetTile = null;
        w.setPlayerPosition(${x || 0} * 16, ${y || 0} * 16 + off); w.configureCamera(); w.cameras.main.centerOn(w.player.x, w.player.y); }
    })()`);
    await wait(1500);
    console.log(`stood at ${stand ?? 'the landing'}: the needle points ${await page.evaluate(`${world}.describeForTest().raid?.way?.needle ?? null`)} (of 16, 0 north)`);
  }
  const callOak = async () => {
    if (phone) {
      await padTap('[data-key="KeyO"]');
      await wait(200);
      return;
    }
    await press('KeyO');
  };
  // On a phone the pad's own arrow tunes, as a finger does.
  const tuneOn = () => (phone ? padTap('.tp-dpad', [0.85, 0.5]) : press('ArrowRight'));
  let elapsed = 0;
  for (const at of times) {
    if (at > elapsed) {
      await wait((at - elapsed) * 1000);
      elapsed = at;
    }
    if (await page.evaluate(sceneIs('battle'))) {
      log.calls.push({ at, interrupted: 'a fight began' });
      break;
    }
    if (hunterAt !== undefined) {
      await page.evaluate(`(() => { const s = ${world}.runSession; s.plan = { ...s.plan, hunter: { ...s.plan.hunter, spawnDelayMs: 0 } }; s.stepsTaken = 99; })()`);
      await wait(400);
      // Oak rings: the hunters have come out on to their patches, none of them near yet, so his key
      // beside the game is lit, and nothing else has come up.
      // With no controls bar - 1280x720, 1366x768 - his key is the frame's own, under HELP, shown only while it rings.
      const barShown = await page.evaluate(`document.querySelector('.controls-bar')?.hidden === false`);
      const key = phone ? '.touch-pad:not([hidden]) .tp-chip[data-key="KeyO"]' : barShown ? '.controls-bar .cb-tile[data-key="KeyO"]' : '.stage-frame-oak';
      const lit = () => page.evaluate(barShown || phone
        ? `document.querySelector(${JSON.stringify(key)})?.classList.contains('is-ringing') === true`
        : `document.querySelector('.stage-frame-oak')?.hidden === false`);
      await wait(1000);
      for (let i = 0; i < 12 && !(await lit()); i += 1) await new Promise((done) => setTimeout(done, 250));
      const rings = { news: await page.evaluate(`${world}.describeForTest().raid.oakRinging`), lit: await lit(), box: await page.evaluate(`${world}.dialogBox.visible`) };
      await page.screenshot(`${out}/t${at}-ringing.png`);
      // The shake is over in a second or so; the key stays lit until it is answered.
      await wait(1600);
      await new Promise((done) => setTimeout(done, 500));
      rings.shaking = await page.evaluate(`document.querySelector(${JSON.stringify(key)})?.classList.contains('is-ring-now') === true`);
      rings.stillLit = await lit();
      await page.screenshot(`${out}/t${at}-ring-lit.png`);
      if (rings.shaking) faults.push(`t${at}: Oak's key is still shaking two seconds after it rang`);
      if (!rings.stillLit) faults.push(`t${at}: Oak's key went out before it was answered`);
      if (rings.news !== 'hunter') faults.push(`t${at}: the hunters came out and Oak has not rung about them (${rings.news})`);
      if (!rings.lit) faults.push(`t${at}: Oak rang and his key is not lit`);
      if (rings.box) faults.push(`t${at}: Oak rang and a box came up`);
      const call = () => page.evaluate(`${world}.describeForTest().raid.oakCall ?? null`);
      const hasFace = await page.evaluate(`'oakCall' in ${world}.describeForTest().raid`);
      rings.face = (await call())?.mode ?? null;
      if (hasFace && rings.face !== 'ringing') faults.push(`t${at}: Oak rang and his face is not up (${rings.face})`);
      // The frame's key is answered with a click, as a player with a mouse would.
      const answer = async () => {
        if (!barShown && !phone && (await lit())) {
          await page.evaluate(`document.querySelector('.stage-frame-oak').click()`);
          await wait(100);
        } else {
          await callOak();
        }
      };
      if (hasFace) {
        // Answered on the move: a way is held down, O is pressed, and neither the walk nor the clock waits for him.
        const stands = () => page.evaluate(`(() => { const w = ${world}; return { x: w.player.x, y: w.player.y, clock: w.runSession.manager.remainingMs(), set: w.wireless !== undefined }; })()`);
        const way = await page.evaluate(`(() => { const w = ${world}; const { x, y } = w.currentTile; const ways = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };
          return Object.entries(ways).find(([, [dx, dy]]) => [1, 2, 3, 4].every((n) => !w.isBlocked({ x: x + dx * n, y: y + dy * n })))?.[0] ?? null; })()`);
        if (!way) faults.push(`t${at}: nowhere to walk while he is answered`);
        const from = await stands();
        if (way && !phone) await page.keyDown(way);
        await wait(200);
        if (phone && args.includes('--tap-face')) {
          const [fx, fy] = await page.evaluate(`(() => { const { x, y, width, height } = ${world}.describeForTest().raid.oakCall.at; const c = ${GAME}.canvas.getBoundingClientRect(); return [c.left + (x + width / 2) * c.width / ${GAME}.scale.width, c.top + (y + height / 2) * c.height / ${GAME}.scale.height]; })()`);
          await touchTap(page, fx, fy);
          await wait(100);
        } else {
          await answer();
        }
        if (way && phone) await padTap('.tp-dpad', { ArrowUp: [0.5, 0.15], ArrowRight: [0.85, 0.5], ArrowDown: [0.5, 0.85], ArrowLeft: [0.15, 0.5] }[way]);
        await wait(500);
        const said = await call();
        const to = await stands();
        if (way && !phone) await page.keyUp(way);
        await page.screenshot(`${out}/t${at}-ring-answered.png`);
        rings.said = said;
        rings.walked = Math.round((Math.abs(to.x - from.x) + Math.abs(to.y - from.y)) / 16);
        rings.clockRan = from.clock - to.clock;
        if (said?.mode !== 'saying' || !said.says) faults.push(`t${at}: Oak was answered and said nothing (${JSON.stringify(said)})`);
        if (to.set) faults.push(`t${at}: answering Oak brought the whole set up`);
        if (rings.walked < 1) faults.push(`t${at}: the walk stopped for Oak's answer`);
        if (rings.clockRan <= 0) faults.push(`t${at}: the clock stopped for Oak's answer`);
        for (let i = 0; i < 12 && (await lit()); i += 1) await new Promise((done) => setTimeout(done, 250));
        if (await lit()) faults.push(`t${at}: the ring was answered and Oak's key is still lit`);
        await page.screenshot(`${out}/t${at}-ring-out.png`);
        await callOak();
        await wait(400);
        if ((await call()) !== null) faults.push(`t${at}: O did not put Oak's line away`);
        await wait(300);
      }
      if (args.includes('--ring-only') && !hasFace) {
        await answer();
        await wait(700);
        await page.screenshot(`${out}/t${at}-ring-answered.png`);
        log.rings = rings;
        break;
      }
      await answer();
      await until(`${world}.describeForTest().wireless !== null || ${sceneIs('battle')}`, "Oak's wireless, after the ring");
      await wait(400);
      const answered = await set();
      if (answered && !['hunter', 'hard-hunter'].includes(answered.tuned)) faults.push(`t${at}: the ring was about the hunters and the set opened on ${answered.tuned}`);
      await page.screenshot(`${out}/t${at}-ring-set.png`);
      await callOak();
      await wait(300);
      for (let i = 0; i < 12 && (await lit()); i += 1) await new Promise((done) => setTimeout(done, 250));
      if (await lit()) faults.push(`t${at}: the ring was answered and Oak's key is still lit`);
      log.rings = { ...rings, answeredOn: answered?.tuned ?? null };
      if (args.includes('--ring-only')) break;
      const after = await page.evaluate(`(() => {
        const w = ${world}; const pack = w.runSession.hunterPacks.get(w.currentMap.id); const here = w.currentTile;
        const far = (h) => Math.abs(h.position.x - here.x) + Math.abs(h.position.y - here.y);
        const h = [...pack.hunters].filter((each) => each.rivalId !== 'giovanni').sort((a, b) => far(a) - far(b))[0];
        // N steps' walk off, as the set counts them: ten tiles east across a wall
        // was a fifteen-step walk. A tile in a straight line first, so the pack's
        // own measure, which is the line until its hunter has walked, agrees.
        const walked = new Map([[here.x + ',' + here.y, 0]]);
        let ring = [here];
        for (let step = 1; step <= ${hunterAt} && ring.length > 0; step += 1) {
          const next = [];
          for (const at of ring) {
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
              const t = { x: at.x + dx, y: at.y + dy };
              if (walked.has(t.x + ',' + t.y) || w.isBlocked(t)) continue;
              walked.set(t.x + ',' + t.y, step);
              next.push(t);
            }
          }
          ring = next;
        }
        const line = (t) => Math.abs(t.x - here.x) + Math.abs(t.y - here.y);
        const straight = (t) => t.x === here.x || t.y === here.y;
        const ends = ring.sort((a, b) => line(b) - line(a) || Number(straight(b)) - Number(straight(a)));
        for (const t of ends) {
          // Its gap is the route it was walking, which is not this one: kept, a hunter stood 15 tiles off was RUN! close.
          Object.assign(h, { mode: 'chase', position: t, next: null, gap: null, lastSeen: { ...here } });
          const key = 'escape-from-pallet-town.save.v1'; const save = JSON.parse(localStorage.getItem(key));
          if (${args.includes('--met')}) save.raidProgress.huntersMet = [h.rivalId];
          // The mast is the raid's own: what was built when it deployed.
          if (${args.includes('--mast')}) w.runSession.workshopUpgrades = [...new Set([...(w.runSession.workshopUpgrades ?? []), 'radio-mast'])];
          localStorage.setItem(key, JSON.stringify(save));
          return h.rivalId;
        }
        return null;
      })()`);
      if (!after) throw new Error('no open tile to stand the hunter on');
      console.log(`${after} is ${hunterAt} steps' walk off and after the player`);
    }
    await page.screenshot(`${out}/t${at}-before.png`);
    await callOak();
    await until(`${world}.describeForTest().wireless !== null || ${sceneIs('battle')}`, "Oak's wireless");
    // The sweep on a first call, part-way round.
    await wait(200);
    await page.screenshot(`${out}/t${at}-rising.png`);
    await wait(1200);
    const opened = await set();
    if (!opened) {
      log.calls.push({ at, interrupted: 'a fight began' });
      break;
    }
    const before = await clock();
    const said = [];
    for (let i = 0; i < opened.things.length; i += 1) {
      const now = await set();
      said.push({ id: now.tuned, name: now.name, steps: now.steps, says: now.says });
      await wait(900);
      await page.screenshot(`${out}/t${at}-${String(i + 1).padStart(2, '0')}-${now.tuned.replace(/[^a-z0-9]+/gi, '-')}.png`);
      await tuneOn();
      await wait(200);
    }
    const round = await set();
    if (round.tuned !== opened.tuned) faults.push(`t${at}: right round every key came back to ${round.tuned}, not ${opened.tuned}`);
    if (new Set(said.map((each) => each.id)).size !== opened.things.length) faults.push(`t${at}: the arrows did not reach every key (${said.map((each) => each.id).join(', ')} of ${opened.things.join(', ')})`);
    const after = await clock();
    if (after !== before) faults.push(`t${at}: the raid clock ran while the set was up (${before} to ${after})`);
    if (live) console.log(`t${at}: ${said.length} keys read at real speed, the clock held at ${before}`);
    if (hunterAt !== undefined) {
      if (!said.some((each) => each.id === 'hunter')) faults.push(`t${at}: a hunter ${hunterAt} tiles off is not on the set`);
      log.calls.push({ at, opened: opened.tuned, keys: opened.things, said });
      break;
    }
    // A click on a key tunes to it, a click on a pin tunes to that, and a click off the set puts it away.
    const onScreen = (x, y) => page.evaluate(`(() => { const c = ${GAME}.canvas.getBoundingClientRect(); return [c.left + ${x} * c.width / ${GAME}.scale.width, c.top + ${y} * c.height / ${GAME}.scale.height]; })()`);
    const tap = async (x, y) => {
      const [px, py] = await onScreen(x, y);
      if (phone) {
        await touchTap(page, px, py);
      } else {
        await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: px, y: py });
        await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: px, y: py, button: 'left', clickCount: 1 });
        await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: px, y: py, button: 'left', clickCount: 1 });
      }
      await wait(300);
    };
    const last = round.keys[round.keys.length - 1];
    await tap(last.x, last.y);
    if ((await set())?.tuned !== last.id) {
      // What the finger landed on, when it was not the key.
      const [px, py] = await onScreen(last.x, last.y);
      const under = await page.evaluate(`(() => { const e = document.elementFromPoint(${px}, ${py}); return e ? e.tagName + '.' + e.className : 'nothing'; })()`);
      faults.push(`t${at}: a click on the ${last.id} key (${Math.round(px)},${Math.round(py)}, on ${under}) left the set on ${(await set())?.tuned}`);
    }
    const pin = round.pins.find((each) => each.id !== last.id);
    if (pin) {
      await tap(pin.x, pin.y);
      const now = await set();
      // Two pins can lie one over the other: the click is good if it tuned to a thing with a pin there.
      const under = round.pins.filter((each) => Math.abs(each.x - pin.x) <= 6 && Math.abs(each.y - pin.y) <= 6).map((each) => each.id);
      if (!under.includes(now?.tuned)) faults.push(`t${at}: a click on the ${pin.id} pin left the set on ${now?.tuned}`);
      await wait(700);
      await page.screenshot(`${out}/t${at}-pin-${pin.id.replace(/[^a-z0-9]+/gi, '-')}.png`);
    }
    await tap(12, 12);
    if (await set()) faults.push(`t${at}: a click off the set did not put it away`);
    await callOak();
    await until(`${world}.describeForTest().wireless !== null`, "Oak's wireless again");
    await wait(400);
    const again = await set();
    if (pin && again.tuned !== (await page.evaluate(`${world}.runSession.oak.asked`))) faults.push(`t${at}: the set came back on ${again.tuned}, not what was asked last`);
    await callOak();
    await wait(300);
    if (await set()) faults.push(`t${at}: O did not put the set away`);
    await page.screenshot(`${out}/t${at}-away.png`);
    // The compass follows what the set was tuned to and put away on.
    const follows = [];
    for (const id of [...option('follow', 'home').split(','), 'you']) {
      if (!opened.things.includes(id)) continue;
      const before = await way();
      await callOak();
      await until(`${world}.describeForTest().wireless !== null`, "Oak's wireless, to send the compass");
      for (let turn = 0; turn < opened.things.length && (await set())?.tuned !== id; turn += 1) {
        await tuneOn();
        await wait(200);
      }
      if ((await set())?.tuned !== id) {
        faults.push(`t${at}: the set could not be tuned to ${id}`);
        await callOak();
        continue;
      }
      await callOak();
      // Part-way round the needle's spin, then at rest.
      await wait(200);
      await page.screenshot(`${out}/t${at}-follow-${id.replace(/[^a-z0-9]+/gi, '-')}-turning.png`);
      await wait(600);
      const after = await way();
      const picture = await page.evaluate(`(() => { const p = ${world}.raidHud?.compassPicture; return p ? { visible: p.visible, texture: p.texture.key } : null; })()`);
      // What working the way out again costs while a thing is followed, in milliseconds: it is asked every step.
      const costMs = await page.evaluate(`(() => { const w = ${world}; const t = performance.now(); for (let i = 0; i < 20; i += 1) { w.wayCacheKey = ''; w.raidWay(); } return Math.round(((performance.now() - t) / 20) * 100) / 100; })()`);
      // Looked at again and put away untouched, the compass keeps what it was sent after.
      await callOak();
      await until(`${world}.describeForTest().wireless !== null`, "Oak's wireless, only to look");
      await wait(300);
      await callOak();
      await wait(300);
      const looked = await way();
      if (looked?.thing !== after?.thing || looked?.asked !== after?.asked) {
        faults.push(`t${at}: the set was only looked at, and the compass went from ${after?.thing} to ${looked?.thing}`);
      }
      follows.push({ id, before, after, looked, picture, costMs });
      await page.screenshot(`${out}/t${at}-follow-${id.replace(/[^a-z0-9]+/gi, '-')}.png`);
      if (id === 'you') {
        if (after?.asked) faults.push(`t${at}: left on YOU, the compass is still after ${after.thing}`);
      } else if (before?.thing === 'catch') {
        // A new save's first catch keeps the compass, whatever is asked.
        if (after?.asked || after?.thing !== 'catch') faults.push(`t${at}: asked for ${id} before the first catch, the compass left the catch for ${after?.thing}`);
      } else if (after && (!after.asked || after.thing !== id)) {
        faults.push(`t${at}: tuned to ${id} and put away, the compass is after ${after.thing}${after.asked ? '' : ' (not asked)'}`);
      } else if (after && id === 'home' && !after.out) {
        faults.push(`t${at}: the compass is after the way home and is not green`);
      } else if (after && !picture?.visible && !(await page.evaluate(`${world}.raidWay().asked?.unmet === true`))) {
        faults.push(`t${at}: the compass is after ${id} with no picture of it beside the dial`);
      }
    }
    log.calls.push({ at, opened: opened.tuned, keys: opened.things, said, follows });
  }
  // Asked at a thing: stood in front of it and facing it, O opens the set on that thing with Oak's line about it.
  const faces = option('face') ? option('face').split(',') : [];
  if (faces.length > 0 && (await page.evaluate(sceneIs('world')))) {
    const EXPECT = {
      ride: { keys: ['home', 'faced'], says: /^That (bike|boat|PIDGEOT|minecart) / },
      glitter: { keys: ['glitter'], says: /^Ooh! Something rare is/ },
      guard: { keys: ["faced"], says: /^That [A-Z.♀♂ '-]+ is sitting on treasure!$/ },
      box: { keys: ['faced', 'box'], says: /LOCKPICK opens it/ },
      gate: { keys: ['faced'], says: /^Locked! (A trainer nearby has the key\.|The .+ BADGE opens it\.)/ },
    };
    log.faced = [];
    for (const kind of faces) {
      // Where the thing is, and a tile to ask from: beside it, or two off for a guard, which charges at the step beside it.
      const stood = await page.evaluate(`(() => {
        const w = ${world}; const s = w.runSession; const map = w.currentMap.id; const here = w.currentTile;
        const far = (t) => Math.abs(t.x - here.x) + Math.abs(t.y - here.y);
        const nearest = (list) => [...list].sort((a, b) => far(a) - far(b));
        const targets = {
          ride: () => nearest(s.plan.extractionPoints.filter((p) => p.mapId === map).map((p) => p.position)),
          glitter: () => (s.plan.shimmer && !s.shimmerMet ? [s.plan.shimmer.position] : []),
          guard: () => nearest(w.guardsHere().map((g) => g.position)),
          box: () => nearest(w.poisHere().filter((p) => p.locked === true && !w.activatedPoiIds.has(p.id)).map((p) => p.position)),
          gate: () => nearest(w.currentMap.gates.filter((g) => g.bossId !== undefined && !w.openedDoorKeys().includes(g.bossId)).map((g) => g.tiles[0])),
        }[${JSON.stringify(kind)}]();
        const gap = ${JSON.stringify(kind)} === 'guard' ? 2 : 1;
        for (const target of targets) {
          for (const [facing, dx, dy] of [['up', 0, 1], ['down', 0, -1], ['left', 1, 0], ['right', -1, 0]]) {
            const tiles = Array.from({ length: gap }, (_, i) => ({ x: target.x + dx * (i + 1), y: target.y + dy * (i + 1) }));
            if (tiles.some((t) => w.isBlocked(t))) continue;
            const at = tiles[gap - 1]; const off = w.player.y - w.currentTile.y * 16;
            w.currentTile = at; w.setPlayerPosition(at.x * 16, at.y * 16 + off); w.facing = facing; w.showIdlePose();
            w.configureCamera(); w.cameras.main.centerOn(w.player.x, w.player.y);
            return { target, at, facing };
          }
        }
        return null;
      })()`);
      if (!stood) {
        log.faced.push({ kind, skipped: 'none on this map this raid, or nowhere to stand' });
        continue;
      }
      await wait(600);
      // With their back to it the call is the call it always was: no key is made for the thing behind them.
      const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' }[stood.facing];
      await page.evaluate(`(() => { const w = ${world}; w.facing = ${JSON.stringify(opposite)}; w.showIdlePose(); })()`);
      await wait(200);
      await callOak();
      await until(`${world}.describeForTest().wireless !== null || ${sceneIs('battle')}`, `Oak's wireless, back turned to a ${kind}`);
      await wait(900);
      const turned = await set();
      await page.screenshot(`${out}/away-${kind}.png`);
      if (turned?.tuned === 'faced') faults.push(`face ${kind}: with the player's back to it the set still opened on it`);
      await callOak();
      await wait(300);
      await page.evaluate(`(() => { const w = ${world}; w.facing = ${JSON.stringify(stood.facing)}; w.showIdlePose(); })()`);
      await wait(200);
      await callOak();
      await until(`${world}.describeForTest().wireless !== null || ${sceneIs('battle')}`, `Oak's wireless, asked at a ${kind}`);
      await wait(900);
      const asked = await set();
      await page.screenshot(`${out}/face-${kind}.png`);
      log.faced.push({ kind, ...stood, backTurned: turned?.tuned ?? null, tuned: asked?.tuned ?? null, name: asked?.name ?? null, says: asked?.says ?? null });
      if (!asked) {
        faults.push(`face ${kind}: the set did not come up`);
        continue;
      }
      if (!EXPECT[kind].keys.includes(asked.tuned)) faults.push(`face ${kind}: the set opened on ${asked.tuned}`);
      if (!EXPECT[kind].says.test(asked.says)) faults.push(`face ${kind}: Oak said "${asked.says}"`);
      await callOak();
      await wait(300);
      if (await set()) faults.push(`face ${kind}: O did not put the set away`);
    }
  }
  writeFileSync(`${out}/said.json`, JSON.stringify({ ...log, faults }, null, 2));
  console.log(JSON.stringify({ ...log, faults }, null, 2));
  if (faults.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
