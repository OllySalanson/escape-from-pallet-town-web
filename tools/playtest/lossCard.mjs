// A lost raid's result, played as a new player meets it: a brand new save's
// first raid, JOY's MEDICINE BAG picked up and the team on 1 HP, the raid lost
// to whatever finds it first, and every screen from the last battle line to
// the harbour photographed and counted - how many presses it took to get
// back, and how many words each screen put in front of the player. Fails if
// the result never comes up, or the way back never leads to the harbour.
//
//   node tools/playtest/lossCard.mjs <test-mode build url> <out dir> [--port=N] [--phone=portrait|narrow|small] [--window=WxH] [--live] [--things] [--find] [--home]
//
// --things looks at B afterwards for everything the card says came home.
// --find picks up the nearest thing one square big first, with one square left
// empty at RESCUE, and fails unless that is what the empty square kept
// (`src/game/run/firstLootKept.ts`).
//
// --home sets out with nothing safe, so RESCUE has room for the bag, and fails
// unless the card stamps its mission HOME, clear of everything else on it.
//
// It steps the game's own loop (`stepFrames`) unless --live, which leaves the
// game on its own clock and the driver pressing as a person would, a quarter
// of a second after each thing it sees: the real-speed pass.
import { mkdirSync, writeFileSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { centreOf, DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !outDir) {
  throw new Error('usage: lossCard.mjs <test-mode build url> <out dir> [--port=N] [--phone=portrait] [--window=WxH] [--live]');
}
const live = args.includes('--live');
const find = args.includes('--find');
const home = args.includes('--home');
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? `${PIXEL_WINDOW.width}x${PIXEL_WINDOW.height}`).split('x').map(Number);
const window = { width, height };
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const port = option('port');
const browser = port ? attachBrowser(Number(port), { window }) : await launchBrowser({ window });
const WORLD = `${GAME}.scene.getScene('world')`;
const DESCRIBE = `${GAME}.describe()`;
const page = await browser.openPage('about:blank');
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
const screens = [];
try {
  if (phone) await emulateDevice(page, phone);
  const wait = live ? (ms) => sleep(ms) : (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 600; i += 1) {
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
  };
  const shot = async (name) => {
    await page.screenshot(`${outDir}/${name}.png`);
    console.log(`     ${outDir}/${name}.png`);
  };
  /**
   * The words the result's screen puts in front of the player, and what it is:
   * the card, or - on a build from before it (main before 11 Dec 2026, the
   * before pictures) - the beat of the old line-up (`[data-defeat]`).
   */
  const readScreen = () =>
    page.evaluate(`(() => {
      const root = document.querySelector('#screens .extraction-menu') ?? document.querySelector('.extraction-menu');
      if (!root) return null;
      const text = root.innerText.replace(/\\s+/g, ' ').trim();
      return { words: text ? text.split(' ').length : 0, text, beat: root.querySelector('[data-defeat]')?.dataset.beat ?? null, card: Boolean(root.querySelector('[data-moment-stage], [data-loss-stage]')) };
    })()`);
  const readThrough = async () => {
    for (let i = 0; i < 60; i += 1) {
      const busy = await page.evaluate(`(() => { const w = ${DESCRIBE}.scene.world; return Boolean(w && (w.dialogue || w.choice || w.busy)); })()`);
      if (!busy) return;
      await press('Space');
      await wait(300);
    }
  };
  const stepTo = async (target) => {
    const plan = await page.evaluate(`(() => {
      const w = ${WORLD}; const from = w.currentTile; const t = ${JSON.stringify(target)};
      const key = (p) => p.x + ',' + p.y; const ways = [['ArrowUp',0,-1],['ArrowDown',0,1],['ArrowLeft',-1,0],['ArrowRight',1,0]];
      const seen = new Map([[key(from), null]]); const queue = [from];
      while (queue.length) { const at = queue.shift();
        if (at.x === t.x && at.y === t.y) { const path = []; let k = key(at); while (seen.get(k)) { const [c, p] = seen.get(k); path.unshift(c); k = p; } return path; }
        for (const [code, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || (w.isBlocked(n) && !(n.x === t.x && n.y === t.y))) continue; seen.set(key(n), [code, key(at)]); queue.push(n); } }
      return null; })()`);
    if (!plan) throw new Error(`no way to ${JSON.stringify(target)}`);
    for (const code of plan) {
      if (await page.evaluate(`${GAME}.scene.isActive('battle') || !${GAME}.scene.isActive('world')`)) return;
      await press(code);
      await wait(260);
      if (await page.evaluate(`Boolean(${DESCRIBE}.scene.world?.dialogue)`)) await readThrough();
    }
  };

  // --- A new save's first raid, the bag in hand on 1 HP -----------------------
  await page.send('Page.navigate', { url: url.toString() });
  // A new player: whatever an earlier run left in this origin is cleared, and
  // the page loaded again on nothing.
  await page.waitFor(sceneIs('title'), { timeoutMs: 60000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: url.toString() });
  await deploy(page, url.toString(), { press, click, until, wait, paused: !live, errands: ['medicine-bag'], ...(find ? {} : { hp: 1 }), ...(home ? { stash: ['potion:0', 'super-potion:0', 'oran-berry:0'] } : {}) });
  await until(sceneIs('world'), 'the raid');
  await wait(1500);
  await readThrough();
  const manager = `${WORLD}.runSession.manager`;
  let found = null;
  if (find) {
    const small = ['potion', 'antidote', 'poke-ball', 'great-ball', 'oran-berry', 'cheri-berry', 'pecha-berry', 'repel', 'super-potion', 'money'];
    const near = await page.evaluate(`(() => { const w = ${WORLD}; const at = w.currentTile; return w.lootForCurrentMap().filter((each) => ${JSON.stringify(small)}.includes(each.itemId)).map((each) => ({ itemId: each.itemId, x: each.position.x, y: each.position.y, far: Math.abs(each.position.x - at.x) + Math.abs(each.position.y - at.y) })).sort((a, b) => a.far - b.far).slice(0, 12); })()`);
    const finds = () => page.evaluate(`${manager}.snapshot().foundItems?.map(({ itemId, quantity }) => ({ itemId, quantity })) ?? []`);
    for (const each of near) {
      for (let turn = 0; turn < 8 && (await finds()).length === 0; turn += 1) {
        const at = await page.evaluate(`${WORLD}.currentTile`);
        if (at?.x === each.x && at?.y === each.y) break;
        await stepTo(each).catch((error) => console.log(`     ${error.message}`));
        for (let i = 0; i < 80 && (await page.evaluate(`${GAME}.scene.isActive('battle')`)); i += 1) {
          await press('Space');
          await wait(400);
        }
        await readThrough();
      }
      [found = null] = await finds();
      if (found) break;
    }
    check(found !== null, `something small is picked up (${found?.itemId ?? 'nothing'})`);
    console.log(`     safe before it: ${await page.evaluate(`JSON.stringify(${manager}.snapshot().secureSlot.items)`)}`);
    await page.evaluate(`${manager}.snapshot().loadout.party.forEach((each) => { each.currentHp = 1; })`);
  }
  const thing = find ? null : await page.evaluate(`(() => { const l = ${WORLD}.lootForCurrentMap().find((each) => each.itemId === 'medicine-bag'); return l ? { x: l.position.x, y: l.position.y } : null; })()`);
  if (thing) await stepTo(thing);
  await wait(300);
  await readThrough();

  // --- Lost: whatever finds the team first, or the clock ----------------------
  const resultUp = `Boolean(document.querySelector('.extraction-menu'))`;
  for (let i = 0; i < 400 && !(await page.evaluate(resultUp)); i += 1) {
    if (await page.evaluate(`${GAME}.scene.isActive('battle')`)) {
      await press('Space');
      await wait(live ? 600 : 400);
      continue;
    }
    if (await page.evaluate(`Boolean(${DESCRIBE}.scene.world?.dialogue)`)) await press('Space');
    await wait(live ? 1000 : 2000);
  }
  check(await page.evaluate(resultUp), 'the raid is lost, and its result comes up');
  // The report the screen was handed, so the card can be opened again on it without a raid (`--report` in cardFrames.mjs).
  writeFileSync(`${outDir}/report.json`, JSON.stringify(await page.evaluate(`${GAME}.scene.getScene('extraction').report`), null, 2));

  if (found) {
    const kept = await page.evaluate(`${GAME}.scene.getScene('extraction').report.secured?.items?.map(({ itemId, quantity }) => quantity + ' ' + itemId) ?? []`);
    check(kept.some((each) => each.endsWith(` ${found.itemId}`)), `the empty square kept the first thing found, ${found.itemId} (safe: ${kept.join(', ')})`);
  }

  // --- Every screen from there to the harbour ---------------------------------
  // A person reads what is in front of them, then presses: a second and a half
  // for each screen, as long again once it has settled.
  let presses = 0;
  let last = '';
  for (let i = 0; i < 12; i += 1) {
    await wait(live ? 2500 : 2500);
    if (!live) await sleep(2500);
    const seen = await readScreen();
    if (!seen) break;
    if (seen.text !== last) {
      screens.push({ press: presses, words: seen.words, beat: seen.beat, card: seen.card, text: seen.text });
      console.log(`     screen ${screens.length} after ${presses} presses: ${seen.words} words${seen.beat ? ` (beat ${seen.beat})` : ''}`);
      await shot(`${String(screens.length).padStart(2, '0')}-screen`);
      last = seen.text;
    }
    if (await page.evaluate(`Boolean(document.querySelector('[data-continue]')) && !document.querySelector('[data-continue]').disabled`)) {
      break;
    }
    await press('Space');
    presses += 1;
  }
  // --- By finger: the card's buttons are a fingertip tall -----------------------
  // The driver's keys turned touch play off, so a finger touches the headline
  // first (a tap there does nothing), as a phone player's thumb would have
  // been on the glass all along. The phones-and-looks hunt (12 Dec 2026, F3):
  // BACK TO THE ARENA was 102x16 CSS pixels on a 740x360 phone.
  if (phone) {
    const headline = await centreOf(page, '[data-moment-headline]');
    if (headline) await touchTap(page, headline[0], headline[1]);
    await wait(300);
    if (!live) await sleep(500);
    const buttons = await page.evaluate(`(() => ({
      touch: document.body.classList.contains('touch-play'),
      boxes: [...document.querySelectorAll('.moment-buttons .px-button')].map((b) => { const r = b.getBoundingClientRect(); return { text: b.innerText.replace(/\\s+/g, ' ').trim(), width: Math.round(r.width), height: Math.round(r.height) }; }),
    }))()`);
    for (const box of buttons.boxes) console.log(`     ${box.text}: ${box.width}x${box.height}`);
    check(buttons.touch, 'a finger on the card plays it by touch');
    check(buttons.boxes.length > 0 && buttons.boxes.every((box) => box.height >= 40), "every button on the card is a fingertip tall (40 CSS pixels) by touch");
    await shot('card-by-touch');
  }
  /** The mission's ribbon as it is drawn: what it says, whether it is stamped and seen, and what it stands on. */
  const missionDrawn = () => page.evaluate(`(() => {
    const drawn = document.querySelector('.moment-way .loss-mission');
    const stamp = drawn?.querySelector('[data-mission-stamp].is-struck');
    const box = (each) => { const r = each?.getBoundingClientRect(); return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null; };
    const stage = box(document.querySelector('[data-loss-stage]'));
    const parts = [drawn?.querySelector('.mission-ribbon'), drawn?.querySelector('.ink-stamp-art')].map(box);
    return {
      home: (${GAME}.scene.getScene('extraction').report.missionsHome ?? []).map((each) => each.title),
      said: drawn?.querySelector('.mission-ribbon-name')?.textContent ?? null,
      struck: Boolean(stamp) && getComputedStyle(stamp).opacity === '1' && getComputedStyle(drawn).opacity === '1',
      within: parts.every((each) => each && each.left >= stage.left && each.right <= stage.right && each.top >= stage.top && each.bottom <= stage.bottom),
      over: [...document.querySelectorAll('.loss-picture > *, .loss-pile, .loss-where, .moment-mate, .moment-next, .moment-buttons')]
        .filter((each) => parts.some((part) => { const r = box(each); return part && r.right > r.left && part.left < r.right && r.left < part.right && part.top < r.bottom && r.top < part.bottom; }))
        .map((each) => each.className),
    };
  })()`);
  const checkMission = async (which) => {
    const mission = await missionDrawn();
    if (home) check(mission.home.length > 0, `${which}: the mission's thing came home (${mission.home.join(', ') || 'none'})`);
    check((mission.said ?? undefined) === mission.home[0] && mission.struck === mission.home.length > 0, `${which}: the card stamps the mission home (${mission.said ?? 'nothing said'})`);
    if (mission.said) check(mission.within && mission.over.length === 0, `${which}: its ribbon is on the card and over nothing else (${mission.over.join('; ') || 'clear'})`);
  };
  await checkMission('the card');
  if (home) {
    await shot('mission-home');
    // And the fullest card there is: the longest name on a ribbon, more in the chest, and more waiting where they fell.
    await page.evaluate(`(() => { const s = ${GAME}.scene.getScene('extraction'); const r = JSON.parse(JSON.stringify(s.report));
      s.scene.start('extraction', { again: true, report: { ...r, missionsHome: [{ number: 12, title: "ANGLER'S TACKLE BOX", itemId: 'tackle-box' }],
        secured: { pokemon: [], items: [{ itemId: 'tackle-box', label: 'Tackle Box', quantity: 1 }, { itemId: 'potion', label: 'Potion', quantity: 3 }] },
        waiting: { pokemon: [{ name: 'Pidgey', dexId: 16, level: 3, currentHp: 5, maxHp: 15 }], items: [{ itemId: 'great-ball', label: 'Great Ball', quantity: 2 }, { itemId: 'money', label: 'Money', quantity: 192 }], at: { mapId: 'greystone-vale', tile: { x: 138, y: 161 } } } } }); })()`);
    await wait(4000);
    if (!live) await sleep(4000);
    await until(`Boolean(document.querySelector('[data-continue]')) && !document.querySelector('[data-continue]').disabled`, 'the fullest card');
    await shot('fullest');
    await checkMission('the fullest card');
  }
  const words = screens.reduce((sum, screen) => sum + screen.words, 0);
  console.log(`     ${screens.length} screens, ${presses} presses to the way back, ${words} words in all`);
  check(await page.evaluate(`Boolean(document.querySelector('[data-continue]'))`), 'the way back is on screen');
  await press('Enter');
  await until(`${GAME}.scene.isActive('base')`, 'the harbour');
  check(true, 'ENTER goes back to the harbour');
  if (args.includes('--things')) {
    // What the card said came home is looked for where a player looks: B,
    // BAG, once whatever the harbour says on arrival is read through.
    const thingsUp = `${sceneIs('things')} && Boolean(document.querySelector('#screens .bag-menu.is-kit'))`;
    const talking = `(() => { const b = ${DESCRIBE}.scene.base; return Boolean(b && (b.dialogue || b.choice || b.busy)); })()`;
    for (let i = 0; i < 80 && !(await page.evaluate(thingsUp)); i += 1) {
      // Only ever through a box or a walk: a free press on the yard could start the next raid.
      await press((await page.evaluate(talking)) ? 'Space' : 'KeyB');
      await wait(600);
    }
    check(await page.evaluate(thingsUp), 'BAG opens in the harbour');
    await wait(600);
    await shot('things');
    const seen = await page.evaluate(`(() => {
      const menu = document.querySelector('#screens .bag-menu');
      const chest = menu.querySelector('.bag-chest');
      // The chest draws a pile a kind (cargo:<id>), the pack a block a thing (item:<n>:<id>).
      const chestPieces = [...chest.querySelectorAll('[data-grid-piece^="cargo:"]')].map((each) => each.dataset.gridPiece.slice(6));
      const packed = [...(menu.querySelector('[data-grid="pack"]')?.querySelectorAll('[data-grid-piece^="item:"]') ?? [])].map((each) => each.dataset.gridPiece.split(':')[2]);
      return { chest: chestPieces, elsewhere: [...new Set(packed)] };
    })()`);
    const report = JSON.parse(await page.evaluate(`JSON.stringify(${GAME}.scene.getScene('extraction').report ?? null)`)) ?? {};
    const home = (report.secured?.items ?? []).map((item) => item.itemId);
    console.log(`     came home: ${home.join(', ') || 'nothing'}; chest: ${seen.chest.join(', ') || 'none'}; packed: ${seen.elsewhere.join(', ') || 'none'}`);
    check(home.every((id) => seen.chest.includes(id) || seen.elsewhere.includes(id)), 'everything that came home is there');
  }
  writeFileSync(`${outDir}/loss-card.json`, JSON.stringify({ window, live, presses, screens }, null, 2));
} catch (error) {
  failures.push(String(error?.message ?? error));
  console.log(`FAIL ${error?.stack ?? error}`);
  await page.screenshot(`${outDir}/failure.png`).catch(() => {});
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
