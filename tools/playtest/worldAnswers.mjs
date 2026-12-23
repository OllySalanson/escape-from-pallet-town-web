// Films the things a raid does back in place of a box of words
// (`src/game/ui/reactions.ts`), a frame at a time, and fails one that puts a
// box up, holds the player still or goes on too long.
//
//   node tools/playtest/worldAnswers.mjs <pixels test-mode build url> <out dir> [--only=minute,short,getaway,guard,berry,crate,lock,door,gate,ride,beside] [--phone] [--before] [--still] [--port=CDP port]
//
// Each is staged on Greystone Vale at midday on a save three raids in:
//   minute   the clock run down to a minute left: it thumps, the compass goes
//            round for the way out, and OUT BY 0:00! stands beside it;
//   short    a second raid instead, 2:30 long with its ride at anchor: at a
//            minute the clock is only yellow, and at half of one the ride comes
//            in and it strikes;
//   getaway  a hunter set beside the player, FLEE pressed: back on the map the
//            price drops off the clock and the hunter stands under a "?";
//   guard    the step in beside the GASTLY on the Sailors' Rest: it stamps,
//            lunges, and the fight begins;
//   berry    an Oran Berry picked in the orchard: the tree shakes, the berry
//            flies into the pack, and with no room for it, it shakes no;
//   crate    the Village Pump's cache stepped onto: it hops, its lid comes up,
//            and the search panel follows - or comes at once, pressed for;
//   lock     the Strongroom's crate, with no Lockpick and then with one;
//   door     the Bunker's shutter, with no Card Key and then with one;
//   gate     the Service Gate, with no Card Key and then with one;
//   ride     a ride home walked to too early: on a second raid the KEY shakes
//            no over it, and on a first one, its catch still owed, the PIDGEY;
//   beside   SPACE pressed at a ride home's corner, touching it and not on it:
//            at WESTWARD ROAD and MOOR GATE it goes, with the player on it, and
//            on a second raid, too early, it shakes no from there as well.
// Every moment is written as a strip of stills and a looping picture,
// `*-clip.png`, at the speed the game plays it. `--before` photographs a build
// from before them and judges nothing. `--still` is reduced motion.
import { mkdirSync, writeFileSync } from 'node:fs';
import { animatedPng, decodePng } from './apng.mjs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: worldAnswers.mjs <pixels test-mode build url> <out dir> [--only=..] [--phone] [--before] [--still] [--port=N]');
mkdirSync(out, { recursive: true });
const only = (option('only') ?? 'berry,crate,lock,door,gate,minute,getaway,guard,short,ride,beside').split(',');
const phone = args.includes('--phone');
const before = args.includes('--before');
const still = args.includes('--still');
const device = phone ? DEVICES.portrait : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };
const window = { width: device.width, height: device.height };
const when = `${phone ? 'phone' : 'laptop'}-${before ? 'before' : 'after'}${still ? '-still' : ''}`;
const W = `${GAME}.scene.getScene('world')`;
/** One filmed frame of the game, and how long it stands in the clip. */
const FRAME_MS = 33;

const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults.push(what);
};

// Midday on the page's clock, so every picture is by daylight.
const NOON = `(() => { const Real = Date; const at = new Real(); at.setHours(12, 0, 0, 0); const shift = at.getTime() - Real.now();
  window.Date = class extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + shift); else super(...a); } static now() { return Real.now() + shift; } }; })();`;

const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, device);
  else await page.send('Emulation.setDeviceMetricsOverride', { width: window.width, height: window.height, deviceScaleFactor: 1, mobile: false });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: NOON });
  if (still) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const step = (frames = 1, ms = FRAME_MS) => page.evaluate(`${GAME}.stepFrames(${frames}, ${ms})`);
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression, tries = 600) => {
    for (let i = 0; i < tries; i += 1) {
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
  const box = () => page.evaluate(`${GAME}.scene.isActive('world') && ${W}.dialogBox?.visible ? ${W}.dialogBox.shownText : null`);
  const readPast = async () => {
    for (let i = 0; i < 40 && (await page.evaluate(`${W}.dialogBox.visible || Boolean(${W}.cutscene)`)); i += 1) {
      await press('Space');
      await wait(300);
    }
  };
  const putPlayer = (tile) =>
    page.evaluate(`(() => { const w = ${W}; const t = ${JSON.stringify(tile)};
      const dy = w.player.y - w.currentTile.y * 16; w.targetTile = null; w.currentTile = { ...t };
      w.setPlayerPosition(t.x * 16, t.y * 16 + dy); w.partner?.tuckIn?.(); w.cameras.main.centerOn(w.player.x + 8, w.player.y + 16); })()`);

  /** The canvas on the page, in CSS pixels, and a box of it given in shares of its width and height. */
  const part = async ([x, y, w, h]) => {
    const canvas = await page.evaluate(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
    return { x: Math.round(canvas.x + canvas.width * x), y: Math.round(canvas.y + canvas.height * y), width: Math.round(canvas.width * w), height: Math.round(canvas.height * h) };
  };
  const shot = async (name) => {
    if (phone) await touchTap(page, 2, 2);
    await page.screenshot(`${out}/${when}-${name}.png`);
  };
  /** Films `count` frames of `clip`, keeping whole screens at the frames `stills` names. */
  const film = async (name, clip, count, { stills = {}, each } = {}) => {
    const frames = [];
    for (let index = 0; index < count; index += 1) {
      const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } });
      frames.push(decodePng(Buffer.from(data, 'base64')));
      if (stills[index]) await page.screenshot(`${out}/${when}-${name}-${stills[index]}.png`);
      if (each && (await each(index)) === false) break;
      await step();
    }
    writeFileSync(`${out}/${when}-${name}-clip.png`, animatedPng(frames, frames.map((_frame, index) => (index === frames.length - 1 ? 900 : FRAME_MS))));
    return frames.length;
  };

  /** A raid under way on a save that has never been here before, its words read. */
  const land = async (options) => {
    await page.send('Page.navigate', { url: base });
    await page.waitFor(`typeof localStorage !== 'undefined' && document.readyState === 'complete'`, { timeoutMs: 60_000 });
    await page.evaluate('localStorage.clear()');
    await deploy(page, base, { press, click, until, wait, paused: true, starter: 'Squirtle', level: 14, ...(options.missions === 0 ? {} : { pack: ['potion:0'] }), ...options });
    await until(sceneIs('world'), 'the raid');
    await readPast();
    await wait(1000);
    if (phone) await touchTap(page, 2, 2);
  };
  if (only.some((scene) => !['short', 'ride', 'beside'].includes(scene))) await land({ raids: 3, insertion: 'greystone-vale-stepping-stones' });
  /** The clock's corner of the screen: the clock, what stands on its left and the compass under it. */
  const corner = () => part(phone ? [0.3, 0, 0.7, 0.3] : [0.62, 0, 0.38, 0.34]);
  const clock = () => page.evaluate(`(() => { const w = ${W}; const t = w.raidHud?.clockText?.text; return { says: Array.isArray(t) ? t.join(' ') : t, mode: w.raidCompassView?.()?.mode ?? null, leftMs: w.runSession.manager.snapshot().remainingMs }; })()`);
  const texts = () => page.evaluate(`${GAME}.describe().texts.map((t) => t.text)`);

  /** Stands the player on a tile of the map, or of one of its places, with the camera and the dark as walking in would leave them. */
  const stand = async (tile, area) => {
    const at = area ? await page.evaluate(`(() => { const r = ${W}.currentMap.areas.find((a) => a.id === '${area}').rect; return { x: r.x + ${tile.x}, y: r.y + ${tile.y} }; })()`) : tile;
    await putPlayer(at);
    await page.evaluate(`(() => { const w = ${W}; w.search = null; w.rebuildMapInPlace(); w.lastFind = null; return 1; })()`);
    await wait(1200);
    await readPast();
    return at;
  };
  const give = (item, count = 1) => page.evaluate(`${W}.bag.add('${item}', ${count})`);
  const said = () => page.evaluate(`${W}.lastFind?.words ?? null`);
  /** Presses `code` and films what answers, failing on a box. */
  const answers = async (name, code, clip, count, stills, watch) => {
    await page.evaluate(`${W}.lastFind = null`);
    const boxes = [];
    const clockAt = (await clock()).leftMs;
    await page.keyDown(code);
    await film(name, clip, count, {
      stills,
      each: async (index) => {
        if (index === 1) await page.keyUp(code);
        const line = await box();
        if (line && boxes.at(-1) !== line) boxes.push(line);
        await watch?.(index);
      },
    });
    if (before) {
      await wait(1500);
      await shot(`${name}-box`);
      for (let line = await box(), i = 0; line && i < 12; line = await box(), i += 1) {
        if (boxes.at(-1) !== line) boxes.push(line);
        await press('Space');
        await wait(900);
      }
    }
    check(boxes.length === 0, `${name}: no box comes up${boxes.length ? ` (it said ${JSON.stringify(boxes)})` : ''}`);
    return { spentMs: clockAt - (await clock()).leftMs };
  };
  /** The part of the screen round the player, who is not in the middle of it where a small place stops the camera. */
  const near = async () => {
    const [x, y] = await page.evaluate(`(() => { const w = ${W}; const v = w.cameras.main.worldView; return [(w.player.x - v.x) / v.width, (w.player.y - v.y) / v.height]; })()`);
    const [wide, tall] = phone ? [0.8, 0.6] : [0.4, 0.64];
    const inside = (from, size) => Math.min(Math.max(from - size / 2, 0), 1 - size);
    return part([inside(x, wide), inside(y, tall), wide, tall]);
  };

  if (only.includes('berry')) {
    const tree = await page.evaluate(`${W}.currentMap.entities.find((e) => e.berry === 'oran' && !${W}.isBlocked({ x: e.position.x, y: e.position.y + 1 })).position`);
    await stand({ x: tree.x, y: tree.y + 1 });
    await press('ArrowUp');
    const had = await page.evaluate(`${W}.bag.count('oran-berry')`);
    await answers('berry', 'Space', await part([0, 0, 1, 1]), 26, { 2: 'shake', 6: 'flight', 18: 'packed' });
    check((await page.evaluate(`${W}.bag.count('oran-berry')`)) === had + 1, 'the berry is in the pack');
    const other = await page.evaluate(`${W}.currentMap.entities.find((e) => e.berry && !${W}.wasPicked(e.id) && !${W}.isBlocked({ x: e.position.x, y: e.position.y + 1 })).position`);
    await stand({ x: other.x, y: other.y + 1 });
    await press('ArrowUp');
    await give('parts-crate', 1);
    for (let i = 0; i < 60 && (await page.evaluate(`${W}.packFillNow() < 1`)); i += 1) await give('potion');
    await answers('berry-full', 'Space', await near(), 30, { 4: 'no' });
    check(before || /^NO ROOM FOR /.test((await said()) ?? ''), `a full pack says so (${JSON.stringify(await said())})`);
    await page.evaluate(`${W}.bag.remove('potion', ${W}.bag.count('potion'))`);
  }

  if (only.includes('crate')) {
    const crate = await page.evaluate(`${W}.poisHere().find((p) => p.label === 'VILLAGE PUMP').position`);
    const from = await page.evaluate(`[[0, 1, 'ArrowUp'], [-1, 0, 'ArrowRight'], [1, 0, 'ArrowLeft'], [0, -1, 'ArrowDown']].map(([x, y, key]) => ({ x: ${crate.x} + x, y: ${crate.y} + y, key })).find((t) => !${W}.isBlocked(t))`);
    await stand(from);
    await answers('crate', from.key, await near(), 40, { 8: 'step', 12: 'hop', 14: 'lid', 18: 'open', 34: 'panel' });
    check(await page.evaluate(`Boolean(${W}.search)`), 'and its search is on');
    await shot('crate-whole');
    await press('Escape');
  }

  if (only.includes('lock')) {
    const at = await stand({ x: 26, y: 18 }, 'bunker-b4f');
    const from = await page.evaluate(`[[0, 1, 'ArrowUp'], [-1, 0, 'ArrowRight'], [1, 0, 'ArrowLeft'], [0, -1, 'ArrowDown']].map(([x, y, key]) => ({ x: ${at.x} + x, y: ${at.y} + y, key })).find((t) => !${W}.isBlocked(t))`);
    await page.evaluate(`${W}.bag.remove('lockpick', ${W}.bag.count('lockpick'))`);
    await stand(from);
    await answers('lock', from.key, await near(), 34, { 9: 'rattle', 13: 'no', 20: 'stands' });
    await shot('lock-whole');
    check(before || (await said()) === 'BILL TRADES LOCKPICKS', `the corner says who has one (${JSON.stringify(await said())})`);
    await give('lockpick');
    await stand(from);
    await answers('picked', from.key, await near(), 40, { 9: 'turn', 12: 'snap', 18: 'open', 36: 'panel' });
    check((await page.evaluate(`${W}.bag.count('lockpick')`)) === 0, 'the pick is spent');
    check(await page.evaluate(`Boolean(${W}.search)`), 'and the crate is being searched');
    await press('Escape');
  }

  if (only.includes('door')) {
    await page.evaluate(`${W}.bag.remove('card-key', ${W}.bag.count('card-key'))`);
    const at = await stand({ x: 5, y: 7 }, 'bunker-b1f');
    await press('ArrowDown');
    await answers('door', 'Space', await near(), 34, { 2: 'clank', 5: 'no', 20: 'stands' });
    await shot('door-whole');
    check(await page.evaluate(`${W}.isBlocked({ x: ${at.x}, y: ${at.y + 1} })`), 'the shutter stays shut');
    await give('card-key');
    await answers('door-open', 'Space', await near(), 34, { 4: 'nod' });
    check(!(await page.evaluate(`${W}.isBlocked({ x: ${at.x}, y: ${at.y + 1} })`)), 'and opens to its card');
  }

  if (only.includes('gate')) {
    await page.evaluate(`${W}.bag.remove('card-key', ${W}.bag.count('card-key'))`);
    const gate = await page.evaluate(`${W}.barredExitsHere()[0].position`);
    const from = await page.evaluate(`[[0, 1, 'ArrowUp'], [-1, 0, 'ArrowRight'], [1, 0, 'ArrowLeft'], [0, -1, 'ArrowDown']].map(([x, y, key]) => ({ x: ${gate.x} + x, y: ${gate.y} + y, key })).find((t) => !${W}.isBlocked(t))`);
    await stand(from);
    await press(from.key);
    await answers('gate', 'Space', await near(), 34, { 2: 'clank', 5: 'no', 20: 'stands' });
    await shot('gate-whole');
    await give('card-key');
    await answers('gate-open', 'Space', await near(), 60, { 4: 'nod', 30: 'ride' });
    check(!(await page.evaluate(`${W}.isBlocked(${JSON.stringify(gate)})`)), 'the gate opens to its key');
    check((await page.evaluate(`${W}.bag.count('card-key')`)) === 1, 'which is kept');
  }

  if (only.includes('guard')) {
    const { guard } = await page.evaluate(`(() => { const e = ${W}.currentMap.entities.find((e) => e.guards?.name === 'Sailors’ Rest'); return { guard: e.position }; })()`);
    await putPlayer({ x: guard.x, y: guard.y + 2 });
    await wait(400);
    await page.keyDown('ArrowUp');
    await page.keyUp('ArrowUp');
    for (let i = 0; i < 20 && !(await page.evaluate(`Boolean(${W}.cutscene)`)); i += 1) await step(1, 16);
    check(await page.evaluate(`Boolean(${W}.cutscene)`), 'the step in beside the GASTLY starts its charge');
    const said = [];
    let ran = 0;
    await film('guard', await part([0.3, 0.2, 0.4, 0.6]), 40, {
      stills: { 3: 'stamp', 8: 'mark' },
      each: async () => {
        const line = await box();
        if (line) said.push(line);
        ran += 1;
        return page.evaluate(`${GAME}.scene.isActive('world') && Boolean(${W}.cutscene)`);
      },
    });
    if (before) await wait(1500), await shot('guard-box');
    check(said.length === 0, `it comes without a word${said.length ? ` (it said ${JSON.stringify(said.at(-1))})` : ''}`);
    check(ran * FRAME_MS <= 750, `and is on the player in ${ran * FRAME_MS} ms`);
    for (let i = 0; i < 40 && !(await page.evaluate(sceneIs('battle'))); i += 1) before ? (await press('Space'), await wait(200)) : await wait(100);
    check(await page.evaluate(sceneIs('battle')), 'the fight starts by itself, nothing pressed');
    await leaveTheFight('RUN');
  }

  /** Presses the battle's own words away and picks the command starting `label`, until the world is back. */
  async function leaveTheFight(label) {
    const battle = () => page.evaluate(`${GAME}.describe().scene.battle ?? null`);
    for (let i = 0; i < 200 && (await page.evaluate(sceneIs('battle'))); i += 1) {
      const view = await battle();
      if (view?.mode === 'main' && view.commands?.length > 0) {
        const target = view.commands.findIndex((text) => text.toUpperCase().startsWith(label));
        for (const key of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']) {
          if ((await battle())?.cursor === target) break;
          await press(key);
          await wait(100);
        }
        await wait(300);
        await press('Space');
        if (label === 'FLEE') return;
        await wait(300);
      } else {
        await press('Space');
        await wait(300);
      }
    }
    await until(sceneIs('world'), 'the world after the fight');
    await wait(500);
    await readPast();
  }

  if (only.includes('getaway')) {
    // Out on the grass, with a hunter brought to the tile beside the player.
    await page.evaluate(`${W}.sendHunterForPlayer(3_000, true)`);
    await wait(300);
    await page.evaluate(`(() => { const w = ${W}; const pack = w.hunterPackHere(); const h = pack.hunters.find((h) => h.mode === 'alerted' || h.mode === 'chase');
      const t = w.currentTile; const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: t.x + x, y: t.y + y })).find((at) => !w.isBlocked(at));
      Object.assign(h, { position: side, next: null, holdsTillYouMove: false, mode: 'chase' }); w.catchByPack(pack, h); })()`);
    for (let i = 0; i < 60 && !(await page.evaluate(sceneIs('battle'))); i += 1) {
      await press('Space');
      await wait(200);
    }
    const paidFrom = (await clock()).leftMs;
    await leaveTheFight('FLEE');
    const boxes = [];
    for (let i = 0; i < 80 && !(await page.evaluate(sceneIs('world'))); i += 1) {
      // The old game types its boxes out: read each once it is all there.
      if (before) await wait(1500);
      const line = await page.evaluate(`${GAME}.describe().scene.battle?.message?.text ?? null`);
      if (line && boxes.at(-1) !== line) boxes.push(line);
      if (before) {
        if (line) await shot(`getaway-box-${boxes.length}`);
        await press('Space');
      } else await step();
    }
    check(!boxes.some((line) => /broke away|lost your trail|off the clock/.test(line)), `FLEE goes straight back to the map${before ? ` (it read ${JSON.stringify(boxes)})` : ''}`);
    const seen = [];
    await film('getaway', await part([0, 0, 1, 1]), 44, {
      stills: { 11: 'drop', 22: 'fallen', 40: 'after' },
      each: async () => {
        seen.push({ ...(await clock()), price: (await texts()).find((text) => /^-\d:\d\d$/.test(text)) ?? null });
      },
    });
    const cost = paidFrom - seen.at(-1).leftMs;
    check(cost >= 40_000 && cost < 42_000, `it cost ${(cost / 1000).toFixed(1)}s of raid clock and no more`);
    check(seen.some((each) => each.price === '-0:40'), 'the price is seen to come off the clock');
    const digits = [...new Set(seen.map((each) => each.says))];
    // Under reduced motion they change at once, as nothing runs or falls.
    check(still ? digits.length <= 4 : digits.length >= 5, `the digits ${still ? 'change at once' : 'run down'} (${digits.join(' > ')})`);
    check(seen.at(-1).price === null, 'and it is gone in about a second');
    const mark = await page.evaluate(`(() => { const w = ${W}; const h = w.hunterPackHere().hunters.find((h) => h.mode === 'stunned'); const m = h && w.packSearchMarks.get(h.id);
      return h ? { away: Math.abs(h.position.x - w.currentTile.x) + Math.abs(h.position.y - w.currentTile.y), marked: Boolean(m?.visible), blindMs: h.timerMs } : null; })()`);
    check(Boolean(mark?.marked), `the hunter stands under its "?" (${JSON.stringify(mark)})`);
    check((await box()) === null, 'with no box up');
    await wait(500);
    await readPast();
  }

  if (only.includes('minute')) {
    await page.evaluate(`(() => { const m = ${W}.runSession.manager; m.elapsedMsValue += m.snapshot().remainingMs - 60_250; return 1; })()`);
    const seen = [];
    await film('minute', await corner(), 46, {
      stills: { 6: 'calm', 9: 'thump', 20: 'turned', 40: 'after' },
      each: async () => {
        seen.push(await clock());
      },
    });
    if (before) await wait(1500);
    await shot('minute-whole');
    check((await box()) === null, `the minute strikes with no box up${before ? ` (${JSON.stringify(await box())})` : ''}`);
    check(seen[0].mode !== 'out' && seen.at(-1).mode === 'out', `the compass goes from ${seen[0].mode} to ${seen.at(-1).mode}`);
    check((await texts()).includes('OUT BY 0:00!'), 'three words stand by the clock, the first time');
    await wait(4000);
    check(!(await texts()).includes('OUT BY 0:00!'), 'and are gone in a few seconds');
  }

  if (only.includes('short')) {
    // One of a save's first two raids: 2:30, and its ride home at anchor until
    // the mission's thing is found or half a minute is left.
    await land({ raids: 1, missions: 1 });
    const raid = () => page.evaluate(`(() => { const w = ${W}; return { lengthMs: w.runSession.manager.snapshot().durationMs, held: w.missionRideHeld() ?? null, struck: Boolean(w.minuteStruck) }; })()`);
    const leave = (ms) => page.evaluate(`(() => { const m = ${W}.runSession.manager; m.elapsedMsValue += m.snapshot().remainingMs - ${ms}; return 1; })()`);
    const began = await raid();
    check(began.lengthMs === 150_000 && began.held !== null, `a short raid, its ride waiting (${JSON.stringify(began)})`);
    await leave(60_250);
    await film('short-minute', await corner(), 30, { stills: { 20: 'yellow' } });
    check(!(await raid()).struck && (await box()) === null, 'at a minute the clock only turns yellow');
    check((await clock()).mode === 'job', 'and the compass stays on what the ride is waiting for');
    await leave(30_250);
    await film('short-half', await corner(), 30, { stills: { 8: 'strikes' } });
    await shot('short-half-whole');
    check((await raid()).struck && (await clock()).mode === 'out', 'at half a minute the ride comes, the clock strikes and the needle goes to it');
    console.log(`Oak: ${JSON.stringify(await box())}`);
    await readPast();
    await wait(300);
    check((await texts()).includes('OUT BY 0:00!'), 'and the three words stand by the clock once his are read');
    await shot('short-words');
  }

  if (only.includes('ride')) {
    /** Steps onto the first ride home a walk from the landing comes to - never one under the cloud, where nobody can go - and films what it does. */
    const tooEarly = async (name) => {
      const held = await page.evaluate(`(${W}.rideWaitsForPidgey?.() ? 'the PIDGEY' : ${W}.missionRideHeld()) ?? null`);
      check(held !== null, `${name}: the ride waits for ${held}`);
      const reached = await page.evaluate(`(() => { const w = ${W};
        const rides = new Map(w.runSession.plan.extractionPoints.filter((p) => p.mapId === w.currentMap.id).map((p) => [p.position.x + ',' + p.position.y, p.label]));
        const found = []; const seen = new Set([w.currentTile.x + ',' + w.currentTile.y]); let edge = [{ ...w.currentTile }];
        for (let steps = 0; edge.length > 0; steps += 1) {
          const next = [];
          for (const at of edge) for (const [x, y, key] of [[-1, 0, 'ArrowLeft'], [1, 0, 'ArrowRight'], [0, -1, 'ArrowUp'], [0, 1, 'ArrowDown']]) {
            const to = { x: at.x + x, y: at.y + y }; const id = to.x + ',' + to.y;
            if (seen.has(id) || w.isBlocked(to)) continue;
            seen.add(id);
            if (rides.has(id)) found.push({ ...at, key, ride: rides.get(id), steps: steps + 1 });
            else next.push(to);
          }
          edge = next;
        }
        return found; })()`);
      const [from] = reached;
      if (!from) throw new Error('no ride home can be walked to');
      console.log(`${name}: ${reached.map((each) => `${each.ride}, ${each.steps} steps from the landing`).join('; ')}`);
      await stand(from);
      // Seen while it says no: whole, over the cloud, and clear of the player.
      const rideNow = () =>
        page.evaluate(`(() => { const w = ${W}; const { ride } = w.extractionMarkers.find((each) => each.point.label === ${JSON.stringify(from.ride)});
          return { alpha: ride.image.alpha, depth: ride.image.depth, apart: Math.abs(ride.image.x - (w.player.x + 8)), on: ride.ride.vehicle }; })()`);
      let shown;
      await answers(name, from.key, await near(), 40, { 9: 'shakes', 14: 'no', 24: 'stands' }, async (index) => {
        if (index === 18) shown = await rideNow();
      });
      check(shown.alpha === 1 && shown.depth > 2.64 && (shown.on === 'boat' || shown.apart >= 16), `${name}: the ride is seen to say it (${JSON.stringify(shown)})`);
      await shot(`${name}-whole`);
      check(await page.evaluate(`${GAME}.scene.isActive('world')`), 'and the raid goes on');
      console.log(`the corner says ${JSON.stringify(await said())}`);
      return said();
    };
    await land({ raids: 1, missions: 1 });
    const key = await tooEarly('ride');
    check(before || key === 'BOLTHOLE KEY FIRST', 'the KEY is named in the corner');
    await land({ missions: 0 });
    const bird = await tooEarly('ride-pidgey');
    check(before || bird === 'THE PIDGEY FIRST', 'and the PIDGEY, while the catch is still to be made');
  }

  if (only.includes('beside')) {
    // On the corner, touching the bike, facing where the non-gamer pressed: at
    // the hedge between them and it (22 Dec 2026).
    // Eight frames is what there is of it: the view leaves with them after that (`homeward/rideHome.ts`).
    const atTheCorner = async (label, name, key, count = 8) => {
      const gate = await page.evaluate(`${W}.runSession.plan.extractionPoints.find((p) => p.label === ${JSON.stringify(label)}).position`);
      await stand({ x: gate.x + 1, y: gate.y + 1 });
      await press(key);
      await wait(700);
      const at = await page.evaluate(`({ ...${W}.currentTile })`);
      check(at.x === gate.x + 1 && at.y === gate.y + 1, `${name}: beside ${label}, with the way ${key.slice(5).toLowerCase()} shut`);
      await shot(`${name}-standing`);
      const seen = [];
      await answers(name, 'Space', await near(), count, { 2: 'pressed', 5: 'going', 14: 'no' }, async () => {
        seen.push(await page.evaluate(`({ x: ${W}.player.x, y: ${W}.player.y, alpha: ${W}.player.alpha, left: ${W}.pendingHubTransition })`));
      });
      return { left: seen.at(-1).left, seen, gate };
    };
    for (const [label, name, key] of [['WESTWARD ROAD', 'beside-west', 'ArrowLeft'], ['MOOR GATE', 'beside-moor', 'ArrowUp']]) {
      await land({ raids: 3, insertion: 'greystone-vale-stepping-stones' });
      const { left, seen, gate } = await atTheCorner(label, name, key);
      check(left, `${name}: SPACE there takes the ride home`);
      const across = seen.filter(({ left: gone, alpha }) => gone && alpha > 0).map(({ x }) => x);
      check(left && across.every((x, index) => index === 0 || x <= across[index - 1]) && seen.at(-1).x === gate.x * 16, `${name}: they step across to it (${across.join(', ')})`);
    }
    await land({ raids: 1, missions: 1 });
    const { left } = await atTheCorner('WESTWARD ROAD', 'beside-early', 'ArrowLeft', 34);
    check(!left && (before || (await said()) === 'BOLTHOLE KEY FIRST'), `beside-early: and too early it says no (${JSON.stringify(await said())})`);
  }
} finally {
  await browser.close();
}
if (faults.length) {
  console.log(`${faults.length} fault(s)`);
  process.exitCode = 1;
}
