// Every room of the base, played by a finger alone. Jess, a new player on an
// upright phone, was shut in their own house (22 Dec 2026): a tap on THE CHEST
// walked up to it and stopped, and a tap on the mat walked onto it and stopped,
// because only the rooms on a list answered one.
//
//   node tools/playtest/roomTaps.mjs <test-mode build url> <out dir> [--device=iphone|small|narrow|...] [--only=room,room,raid] [--before]
//
// It walks through each of the harbour's doors on a save with everything open,
// taps something in the room - its keeper, or the first thing there that can be
// walked up to - and wants it to answer, then taps the way out (the mat, the
// stairs, an arch) and wants to be out. The rooms are the doors' own and the ones
// their stairs lead to, so a new room is played without being named here.
// Then the same of a raid's rooms (`--only=raid`): in through the door of
// MILLBROOK's POKéMON CENTER and out by a tap on its mat.
// Touches are real ones through CDP on a stepped loop. It fails if a room does
// not answer; `--before` only prints and photographs.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!base || !out) throw new Error('usage: roomTaps.mjs <test-mode build url> <out dir> [--device=iphone] [--only=room,room] [--before]');
mkdirSync(out, { recursive: true });
const device = DEVICES[option('device') ?? 'iphone'];
const only = option('only')?.split(',');
const before = args.includes('--before');
const FRAME_MS = 50;
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
let bad = 0;
try {
  const page = await browser.openPage('about:blank');
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what, tries = 400) => {
    for (let i = 0; i < tries; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const scene = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  const title = async () => {
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  /** A finger down on one frame and up on a later one, as a phone sends it. */
  const tap = async ([x, y]) => {
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await step(1);
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await step(1);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const ready = `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready && !${GAME}.scene.getScene('base').leaving`;

  await page.send('Page.navigate', { url: url.href });
  await title();
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'JESS'); })()`);
  await page.send('Page.reload', {});
  await title();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'the partner');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  // Every mission home, so no door is under the cloud; and the library's end
  // bookcase swung open, which is the only way into THE CHART ROOM. Its party
  // over and the first gym shown, or Oak walks them up the hall as they come in
  // and the tap is asked of a player on the move.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
    p.raidRecord = { 'greystone-vale': { deployed: 5, extracted: 5, wiped: 0 } };
    p.firstContractExtracted = true;
    p.cloudEarned = ${MISSION_LADDER.length}; p.cloudLifted = ${MISSION_LADDER.length};
    p.errands = ${JSON.stringify(MISSION_LADDER)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }));
    p.treasureHunt = { roomOpen: true, pinned: [], chestOpened: false };
    p.keysLearned = ['decorate', 'rail'];
    p.firstWordsHeard = [...(p.firstWordsHeard ?? []), 'harbourAwake', 'firstGym'];
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  const back = async () => {
    await page.send('Page.navigate', { url: url.href });
    await title();
    await press('Space');
    await until(ready, 'the harbour, continued');
    await emulateDevice(page, device);
    await wait(300);
  };
  await emulateDevice(page, device);
  await back();
  const doors = await scene(`b.doors.map((door) => door.id)`);
  // Which rooms there are to ask: a door's, then whatever its stairs lead to.
  const rooms = [];

  /** Where the screen draws the middle of a tile, in CSS pixels, or null when the canvas is not what is there. */
  const cssOf = (tile) => scene(`(() => { const cam = b.cameras.main; const rect = b.game.canvas.getBoundingClientRect();
    const at = (x, y) => { const p = cam.getWorldPoint(x, y); return { x: p.x, y: p.y }; };
    const o = at(0, 0), ux = at(1, 0).x - o.x, vy = at(0, 1).y - o.y;
    const x = rect.left + ((${tile.x} * 16 + 8 - o.x) / ux) * rect.width / b.scale.width, y = rect.top + ((${tile.y} * 16 + 8 - o.y) / vy) * rect.height / b.scale.height;
    return document.elementFromPoint(x, y) === b.game.canvas ? [x, y] : null; })()`);
  /** What is in front of the player that was not: a box, a question, a screen over the harbour, or nothing. */
  const answered = () => scene(`(() => { const over = ${GAME}.scene.getScenes(true).map((s) => s.scene.key).filter((key) => key !== 'base');
    if (!b.sys.isActive()) return 'screen ' + over.join('+');
    const d = b.describeForTest(); return d.dialogue?.text ?? d.choice?.question ?? (b.arenaPanel ? 'panel ' + b.arenaPanel : null) ?? (over.length ? 'screen ' + over.join('+') : null); })()`);
  const where = () => scene(`({ room: b.place.room?.room.id ?? 'yard', at: { ...b.currentTile } })`);
  const settled = async () => {
    for (let i = 0; i < 120; i += 1) {
      await wait(100);
      if (await scene(`!b.sys.isActive() || (b.ready && !b.leaving && !b.targetTile && !b.walkPlan)`)) return;
    }
  };
  const quiet = async () => {
    await wait(600);
    for (let i = 0; i < 40 && (await scene(`Boolean(b.dialogBox?.visible || b.boxQuestion)`)); i += 1) {
      await press((await scene('Boolean(b.boxQuestion)')) ? 'Escape' : 'Space');
      await wait(200);
    }
  };
  const shoot = async (name) => {
    await step(1);
    await page.screenshot(`${out}/${name}.png`);
  };
  const say = (ok, line) => {
    if (!ok) bad += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`);
  };
  /** Goes straight into a room the way a door does, for the asking is about the room and not the walk to it. */
  const enter = async (id, extra = '') => {
    await scene(`(b.scene.start('base', { savedGame: b.savedGame, room: ${JSON.stringify(id)}, throughDoor: true${extra} }), true)`);
    await until(`${ready} && ${GAME}.scene.getScene('base').place.room?.room.id === ${JSON.stringify(id)}`, `${id} from inside`);
    await quiet();
    // The first touch after a key puts the game back in touch play: one on the pad's own empty corner.
    await tap([4, 4]);
    await wait(500);
  };

  const queue = doors.map((id) => ({ id }));
  while (queue.length > 0) {
    const { id, from } = queue.shift();
    if (rooms.includes(id)) continue;
    rooms.push(id);
    const extra = from ? `, stairsFrom: ${JSON.stringify(from)}` : '';
    if (only && !only.includes(id)) {
      continue;
    }
    await enter(id, extra);
    const plan = await scene(`(() => { const { room, things } = b.place.room; const T = b.collision;
      const beside = (t) => [[0,-1],[0,1],[-1,0],[1,0]].map(([dx, dy]) => ({ x: t.x + dx, y: t.y + dy }));
      const seen = new Set([b.currentTile.x + ',' + b.currentTile.y]); const q = [b.currentTile];
      while (q.length) { for (const n of beside(q.shift())) { const k = n.x + ',' + n.y; if (seen.has(k) || !(n.y in T) || !(n.x in T[0]) || b.isBlocked(n)) continue; seen.add(k); q.push(n); } }
      const reach = (t) => beside(t).some((n) => seen.has(n.x + ',' + n.y));
      const things_ = things.filter((t) => t.tiles.some(reach)).map((t) => ({ name: t.name, tile: t.tiles.find(reach), opens: t.opens ?? null }));
      things_.sort((a, z) => Number(z.opens === 'chest') - Number(a.opens === 'chest'));
      return { name: room.name, mat: room.mat, stairs: room.stairs.map((s) => ({ to: s.to, tile: s.flight?.[0] ?? s.tile, shut: !s.flight && b.isBlocked(s.tile) })),
        keeper: room.keeper ? { name: room.keeper.name, tile: room.counter[0] ?? room.keeper.position } : null, things: things_ }; })()`);
    for (const stair of plan.stairs) if (!stair.shut) queue.push({ id: stair.to, from: id });

    // Something in the room: its keeper, and the first thing there the screen shows clear of the pad.
    const asks = [...(plan.keeper ? [plan.keeper] : []), ...plan.things.slice(0, 40)];
    let asked = 0;
    for (const ask of asks) {
      if (asked >= (plan.keeper ? 2 : 1)) break;
      const css = await cssOf(ask.tile);
      if (!css) continue;
      asked += 1;
      const started = await where();
      await tap(css);
      await settled();
      // A screen fetched on its first open - THE CHEST - is up a moment after the player gets there.
      let answer = null;
      for (let i = 0; i < 30 && answer === null; i += 1) {
        await wait(100);
        answer = await answered();
      }
      await wait(300);
      await shoot(`${id}-${asked}-${ask.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
      say(answer !== null, `${id}: a tap on ${ask.name} from ${JSON.stringify(started.at)} - ${answer === null ? `nothing, stood at ${JSON.stringify((await where()).at)}` : JSON.stringify(answer.slice(0, 70))}`);
      // From the title again, so nothing this one opened is over the next.
      await back();
      await enter(id, extra);
    }
    if (asked === 0) say(false, `${id}: nothing in view to tap`);

    // The way out, off the mat first, as somebody who has walked in and looked round is.
    const ways = [...(plan.mat ? [{ what: 'the mat', tile: plan.mat, to: 'yard' }] : []), ...plan.stairs.filter((s) => !s.shut).map((s) => ({ what: `the way to ${s.to}`, tile: s.tile, to: s.to }))];
    for (const way of ways) {
      let there = false;
      for (let taps = 1; taps <= 2 && !there; taps += 1) {
        const css = await cssOf(way.tile);
        if (!css) {
          say(false, `${id}: ${way.what} is not in view to tap`);
          break;
        }
        await tap(css);
        await settled();
        await wait(300);
        const now = await where();
        there = now.room === way.to;
        if (there || taps === 2) {
          await shoot(`${id}-out-${way.to}`);
          say(there, `${id}: ${taps === 1 ? 'a tap' : 'two taps'} on ${way.what} - ${there ? `out in ${now.room}` : `still in ${now.room} at ${JSON.stringify(now.at)}`}`);
        }
      }
      if (way !== ways.at(-1)) await enter(id, extra);
    }
  }
  console.log(`rooms asked: ${rooms.join(', ')}`);

  if (!only || only.includes('raid')) {
    await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
    await page.send('Page.reload', {});
    const click = async (text) => {
      await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
      await wait(350);
    };
    await deploy(page, url.href, { press, click, until, wait, paused: true, raids: '3' });
    await until(sceneIs('world'), 'the raid');
    const world = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('world'); return ${expression}; })()`);
    const read = async () => {
      await wait(600);
      for (let i = 0; i < 20 && (await world('b.dialogBox.visible')); i += 1) {
        await press('Space');
        await wait(250);
      }
    };
    await read();
    const area = 'millbrook-millbrook-center';
    const door = `b.currentMap.warps.find((warp) => { const { rect } = b.currentMap.areas.find((each) => each.id === '${area}'); const { x, y } = warp.destination; return !warp.secondary && x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height; })`;
    await world(`(b.warp(${door}), true)`);
    await until(`(() => { const b = ${GAME}.scene.getScene('world'); return !b.isWarping && b.currentArea()?.id === '${area}'; })()`, 'the Center from inside');
    await read();
    await emulateDevice(page, device);
    await wait(300);
    await tap([4, 4]);
    await wait(500);
    // Off the mat first, as somebody who came in and found nobody there is.
    await press('ArrowUp');
    await wait(600);
    await press('ArrowUp');
    await wait(600);
    await tap([4, 4]);
    await wait(500);
    let away = false;
    for (let taps = 1; taps <= 3 && !away; taps += 1) {
      const css = await world(`(() => { const cam = b.cameras.main; const rect = b.game.canvas.getBoundingClientRect(); const { source } = b.currentMap.warps.find((warp) => warp.activation === 'push' && !warp.secondary && b.currentArea().rect && warp.source.x >= b.currentArea().rect.x && warp.source.x < b.currentArea().rect.x + b.currentArea().rect.width && warp.source.y >= b.currentArea().rect.y && warp.source.y < b.currentArea().rect.y + b.currentArea().rect.height);
        const at = (x, y) => { const p = cam.getWorldPoint(x, y); return { x: p.x, y: p.y }; }; const o = at(0, 0), ux = at(1, 0).x - o.x, vy = at(0, 1).y - o.y;
        return [rect.left + ((source.x * 16 + 8 - o.x) / ux) * rect.width / b.scale.width, rect.top + ((source.y * 16 + 8 - o.y) / vy) * rect.height / b.scale.height]; })()`);
      await tap(css);
      for (let i = 0; i < 60 && (await world(`Boolean(b.tappedWalk || b.targetTile || b.isWarping)`)); i += 1) await wait(100);
      await wait(600);
      away = await world(`b.currentArea()?.id !== '${area}'`);
      if (away || taps === 3) {
        await shoot('raid-center-out');
        say(away, `raid: ${taps === 1 ? 'a tap' : `${taps} taps`} on the mat of MILLBROOK's POKéMON CENTER - ${away ? 'out in the street' : 'still inside'}`);
      }
    }
  }
} finally {
  await browser.close();
}
console.log(bad === 0 ? 'roomTaps: every room answers a finger' : `roomTaps: ${bad} taps went nowhere`);
if (bad > 0 && !before) process.exit(1);
