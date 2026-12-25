// Plays the midgame bug hunt's finding 1 (11 Nov 2026) as a player meets it: a
// double ENTER bought two off Bill's shelf, spent a PARTNER's ration and said
// "Bought one". The Potion on his cottage shelves is pressed twice, three frames
// apart, the way a key bounce or an impatient finger does it, on the last line of
// what he says about it - the second press used to land on YES. It is then bought
// once on purpose, to show the deal still goes through. His counter is
// `billShop.mjs`'s, which presses twice there too.
//
//   node tools/playtest/billShelf.mjs <test-mode build url> <out dir> [--port=N] [--before]
//        [--reads=barter-hm03 --holds=mooring-rope:2,lamp-oil:1]
//
// `--reads` only walks up to each of those deals (`TRADER_BARTERS`' ids) and
// photographs every box of what he says of it, buying nothing: what a trade is
// said to be for (`docs/screens/told-what-is-so/`). `--holds` is what the player
// has brought home for them: a trade is on his shelves only for whoever holds a
// part of it, and only the first few that fit.
//
// It steps a paused loop, so it wants a test-mode page (`?testmode=pixels` for
// pictures worth judging; `tools/playtest/README.md`, "Memory"). `--before` only
// records what a build does, for photographing the fault on an older commit.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const before = args.includes('--before');
const reads = (option('reads') ?? '').split(',').filter(Boolean);
const holds = Object.fromEntries((option('holds') ?? '').split(',').filter(Boolean).map((each) => {
  const [itemId, quantity = '1'] = each.split(':');
  return [itemId, Number(quantity)];
}));
const window = reads.length > 0 ? { width: 1280, height: 720 } : PIXEL_WINDOW;
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const problems = [];
const expect = (what, ok, detail = '') => {
  console.log(`${ok ? 'ok' : 'NOT OK'} - ${what}${detail ? ` (${detail})` : ''}`);
  if (!ok) problems.push(what);
};

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window }) : await launchBrowser({ window });
let page;
try {
  page = await browser.openPage('about:blank');
  let errors = 0;
  page.on('Runtime.exceptionThrown', () => { errors += 1; });
  await page.send('Runtime.enable');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 600; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  /** Two presses of one key three frames apart: a bounce, or a finger in a hurry. */
  const doublePress = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(1);
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await wait(400);
  };
  const shoot = async (name) => {
    await step(2);
    await page.screenshot(`${out}/${name}.png`);
    console.log(`  ${name}.png`);
  };
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))`);
  const purse = async () => {
    const { stash, traderRationUsed } = await saved();
    return { money: stash.items.money ?? 0, potions: stash.items.potion ?? 0, ration: traderRationUsed ?? 0 };
  };
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  const baseReady = `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`;

  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');
  // A PARTNER with him (three a trip), ₽1000 and no Potions yet.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.traderMoneySpent = 5200; save.stash.items.money = 1000; delete save.stash.items.potion;
    // TRUSTED for a reading: one thing fewer for money on his shelves, and room for one more trade.
    if (${reads.length > 0}) { save.raidProgress.traderMoneySpent = 2800; Object.assign(save.stash.items, ${JSON.stringify(holds)}); }
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await press('Space');
  await until(baseReady, 'the harbour, continued');

  // Into the cottage and up to the Potion on his shelves.
  const walkTo = async (goal, arrived) => {
    for (let guard = 0; guard < 160; guard += 1) {
      if (await page.evaluate(arrived)) return;
      if (await base('Boolean(b.boxQuestion)')) {
        // A keeper's favour asked on the way: NOT NOW.
        await press('ArrowRight');
        await press('Space');
        continue;
      }
      if (await base('b.dialogBox.visible')) {
        await press('Space');
        continue;
      }
      const key = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); if (!b.ready || b.leaving || b.targetTile) return 'wait';
        const goals = ${goal}, s = b.currentTile;
        const W = b.collision[0].length, H = b.collision.length, id = (x, y) => y * W + x, prev = new Map([[id(s.x, s.y), null]]), q = [[s.x, s.y]];
        const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
        while (q.length) { const [x, y] = q.shift(); if (at(x, y)) { let cur = [x, y], k = null; for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) return k; k = p[2]; cur = [p[0], p[1]]; } }
          for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny))) continue; if (!at(nx, ny) && b.isBlocked({ x: nx, y: ny })) continue; prev.set(id(nx, ny), [x, y, k]); q.push([nx, ny]); } }
        return 'none'; })()`);
      if (key === 'none') throw new Error(`nothing walks to ${goal}`);
      if (key && key !== 'wait') await press(key);
      await wait(120);
    }
    throw new Error(`never got to ${goal}`);
  };
  await walkTo(`b.room ? [] : b.doors.find((each) => each.id === 'bills-cottage').tiles`, `(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && !b.leaving && b.room?.id === 'bills-cottage'; })()`);
  await wait(400);
  const standBefore = async (thing) => {
    const front = { x: thing.tiles[0].x, y: thing.tiles[0].y + 1 };
    await walkTo(JSON.stringify([front]), `(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && !b.targetTile && b.currentTile.x === ${front.x} && b.currentTile.y === ${front.y}; })()`);
    if ((await base('b.facing')) !== 'up') await press('ArrowUp');
    await wait(300);
  };
  for (const barterId of reads) {
    const deal = await base(`b.place.room.things.find((each) => each.good?.barterId === ${JSON.stringify(barterId)})`);
    if (!deal) throw new Error(`no ${barterId} on his shelves`);
    await standBefore(deal);
    await press('Space');
    await until(`${GAME}.scene.getScene('base').dialogBox.visible`, `Bill on ${barterId}`);
    const typed = `${GAME}.scene.getScene('base').dialogBox.isCurrentMessageComplete`;
    for (let box = 1; box <= 8 && (await base('b.dialogBox.visible')) && !(await base('Boolean(b.boxQuestion)')); box += 1) {
      await until(typed, 'a box typed out');
      console.log(`  ${barterId} ${box}: ${JSON.stringify(await base('b.dialogBox.textObject.text'))}`);
      await shoot(`${barterId}-${box}`);
      await press('Space');
      await wait(250);
    }
    if (await base('Boolean(b.boxQuestion)')) await press('KeyX');
    await wait(2500);
  }
  const potion = reads.length > 0 ? undefined : await base(`b.place.room.things.find((each) => each.good?.itemId === 'potion')`);
  if (reads.length > 0) {
    if (errors > 0) process.exitCode = 1;
    console.log(errors === 0 ? 'read' : `${errors} page errors`);
  } else {
    if (!potion) throw new Error('no Potion on his shelves');
    await standBefore(potion);

    // His shelf: read what he says, and press twice on the last line.
    const start = await purse();
    await press('Space');
    await until(`${GAME}.scene.getScene('base').dialogBox.visible`, 'Bill on the Potion');
    const lastLine = `(() => { const d = ${GAME}.scene.getScene('base').dialogBox; return d.visible && d.isCurrentMessageComplete && /₽\\d+ each/.test(d.textObject.text); })()`;
    for (let guard = 0; guard < 8 && !(await page.evaluate(lastLine)); guard += 1) {
      if (await page.evaluate(`${GAME}.scene.getScene('base').dialogBox.isCurrentMessageComplete`)) await press('Space');
      else await wait(200);
    }
    await until(lastLine, 'his price, typed out');
    await shoot('1-cottage-last-line');
    await doublePress('Space');
    await shoot('2-cottage-after-double-press');
    const cottage = await purse();
    const reply = await base(`b.dialogBox.visible ? b.dialogBox.textObject.text : ''`);
    console.log(`  cottage: ${JSON.stringify(start)} -> ${JSON.stringify(cottage)}; he says "${reply}"`);
    // The first press raised his question and the second answered it: on NOT NOW.
    expect('a double press on his last line buys nothing', cottage.money === start.money && cottage.potions === start.potions);
    if (!before) expect('and is answered NOT NOW', /It'll be here/.test(reply), reply);
    const readOut = async () => {
      for (let guard = 0; guard < 8 && (await base('b.dialogBox.visible')) && !(await base('Boolean(b.boxQuestion)')); guard += 1) {
        await press('Space');
        await wait(250);
      }
    };
    await readOut();
    if (!before) {
      // Asked again and answered YES on purpose: the question opens on NOT NOW, so Left, then the key.
      // Words just put away do not come straight back to somebody still tapping (`input/pressedAgain.ts`).
      await wait(2500);
      await press('Space');
      await until(`${GAME}.scene.getScene('base').dialogBox.visible`, 'Bill on the Potion again');
      await readOut();
      expect('his question opens on NOT NOW', (await base('b.boxQuestion?.prompt.selected')) === 1);
      await shoot('2b-cottage-asks-on-not-now');
      await press('ArrowLeft');
      await wait(300);
      await press('Space');
      await wait(400);
      const bought = await purse();
      console.log(`  cottage, YES on purpose: ${JSON.stringify(bought)}`);
      expect('YES on purpose buys one', bought.money === cottage.money - 120 && bought.potions === cottage.potions + 1);
      await readOut();
    }

    expect('no page errors', errors === 0, String(errors));
    if (problems.length && !before) process.exitCode = 1;
    console.log(problems.length ? `${problems.length} not ok${before ? ' (recorded, --before)' : ''}` : 'ok');
  }
} catch (error) {
  console.error(error);
  await page?.screenshot(`${out}/zz-failed.png`).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
