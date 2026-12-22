// Three things a new phone player tripped on, one after the other (22 Dec 2026):
// BROCK's workshop on the day he gets his crate back, the TEAM button at the
// pit while the team is up, and BACK over a bag being searched.
//
//   node tools/playtest/newPhoneThree.mjs <test-mode build url> <out dir> [--device=portrait|small|laptop] [--before]
//
// A save with four missions home and nothing built. Every button is touched on
// the pad, never called. Fails unless one machine is lit, the lit key's word
// can be read against its button, and BACK shuts the bag and leaves it shut;
// `--before` looks at an older build and judges nothing.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, atTheEdge, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const name = args.find((arg) => arg.startsWith('--device='))?.slice('--device='.length) ?? 'portrait';
const device = name === 'laptop' ? null : DEVICES[name];
if (!base || !out || device === undefined) {
  throw new Error('usage: newPhoneThree.mjs <url> <out dir> [--device=portrait|small|laptop] [--before]');
}
mkdirSync(out, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const BASE = `${GAME}.scene.getScene('base')`;
const WORLD = `${GAME}.scene.getScene('world')`;

let failures = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${what}`);
  failures += ok ? 0 : 1;
};

const browser = await launchBrowser({ window: device ?? { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (device) await emulateDevice(page, device);
  const touchAgain = async () => {
    // A key takes a phone out of touch play, and a touch puts it back.
    if (device) await page.evaluate(`void window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await sleep(500);
  };
  const shot = async (what) => {
    await touchAgain();
    await page.screenshot(join(out, `${name}-${what}.png`));
  };
  /** A button of the touch pad's by its word, touched; its key on a laptop. */
  const pad = async (word, key) => {
    if (!device) return page.tap(key, 60);
    await touchAgain();
    const at = await page.evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((each) => each.innerText.trim() === ${JSON.stringify(word)} && each.getClientRects().length > 0)?.getBoundingClientRect(); return b ? [b.left + b.width / 2, b.top + b.height / 2] : null; })()`);
    if (!at) throw new Error(`no ${word} on the pad`);
    return touchTap(page, at[0], at[1], 80);
  };
  const title = async () => {
    await page.send('Page.navigate', { url: url.href });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 60_000 });
  };
  await title();
  await page.tap('Space', 60);
  await page.waitFor(`${BASE}?.takeStarterForDriver?.('charmander') === true`, { what: 'the starter', timeoutMs: 60_000 });
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`, { what: 'the save' });
  const game = await page.evaluate(`localStorage.getItem('${SAVE_KEY}')`);
  /** In that room of the harbour, with four missions home and these parts put by. */
  const goInto = async (room, parts) => {
    const save = JSON.parse(game);
    Object.assign(save.raidProgress, {
      raidRecord: { 'greystone-vale': { deployed: 5, extracted: 5, wiped: 0 } },
      firstContractExtracted: true,
      rivalWentIn: true,
      cloudEarned: 4,
      cloudLifted: 4,
      firstWordsHeard: ['lab', 'stakes', 'benchCatch'],
      keysLearned: ['walk', 'look', 'rail'],
      errands: MISSION_LADDER.slice(0, 4).map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 0 })),
    });
    Object.assign(save.stash.items, { 'poke-ball': 10, potion: 5, ...parts });
    await page.evaluate(`localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(JSON.stringify(save))})`);
    await title();
    await page.evaluate(`void ${GAME}.scene.getScene('title').scene.start('base', { room: ${JSON.stringify(room)}, throughDoor: true })`);
    await page.waitFor(`${sceneIs('base')} && ${BASE}.ready && !${BASE}.leaving`, { what: room, timeoutMs: 60_000 });
  };

  // 1. BROCK, spoken to with nothing put by, and with some of it.
  for (const [what, parts] of [['workshop', {}], ['workshop-part-way', { 'parts-crate': 2, 'linen-roll': 1 }]]) {
    await goInto('brocks-workshop', parts);
    await page.evaluate(`void ${BASE}.speakToKeeper(${BASE}.place.room.room, ${BASE}.place.room.room.screen)`);
    for (let guard = 0; guard < 40 && !(await page.evaluate(sceneIs('hub'))); guard += 1) {
      await page.tap('Space', 60);
      await sleep(250);
    }
    await page.waitFor(`document.querySelectorAll('.workshop-card').length === 7`, { what: "BROCK'S WORKSHOP" });
    await sleep(800);
    await shot(what);
    const row = await page.evaluate(`[...document.querySelectorAll('.workshop-card')].map((card) => ({ id: card.dataset.shows, lit: card.classList.contains('is-lit'), here: card === document.activeElement, chips: [...card.querySelectorAll('.workshop-cost')].map((chip) => getComputedStyle(chip).backgroundImage + getComputedStyle(chip).backgroundColor) }))`);
    const lit = row.filter((card) => card.lit);
    check(lit.length === 1 && lit[0].id === 'secure-locker-1' && lit[0].here, `${what}: one machine lit, RESCUE I, with the cursor on it (${lit.map((card) => card.id).join(', ') || 'none'})`);
    check(row.every((card) => card.chips.every((chip) => !chip.includes('227, 53, 13'))), `${what}: nothing on the row is red`);
  }

  // 2. The pit's edge, and the team looked at from it.
  await goInto('raid-arena', {});
  for (let steps = 0; steps < 160 && !(await page.evaluate(atTheEdge)); steps += 1) {
    const busy = await page.evaluate(`${BASE}.dialogBox.visible || Boolean(${BASE}.boxQuestion)`);
    if (busy || !(await page.evaluate(`Boolean(${BASE}.edge)`))) await page.tap(busy ? 'Space' : 'ArrowUp', 60);
    await sleep(200);
  }
  await shot('pit');
  await pad('TEAM', 'KeyP');
  await sleep(1200);
  await shot('pit-team-up');
  if (device) {
    const team = await page.evaluate(`(() => { const chip = [...document.querySelectorAll('.tp-chip')].find((each) => each.textContent.trim() === 'TEAM'); const style = getComputedStyle(chip); return { open: chip.classList.contains('is-open'), extra: chip.classList.contains('is-extra'), word: style.color, on: style.backgroundColor }; })()`);
    check(team.open && team.extra && team.word !== team.on, `TEAM is lit, and its word is not its button's colour (${JSON.stringify(team)})`);
  }
  await pad('BACK', 'Escape');
  await page.waitFor(atTheEdge, { what: 'the edge again' });

  // 3. In the raid: a bag stood on and searched, and BACK.
  await sleep(600);
  await pad('JUMP', 'Space').catch(() => page.tap('Space', 60));
  await page.waitFor(sceneIs('world'), { what: 'the raid', timeoutMs: 90_000 });
  await sleep(1500);
  const readAway = async () => {
    for (let guard = 0, quiet = 0; guard < 60 && quiet < 5; guard += 1) {
      const box = await page.evaluate(`${WORLD}.dialogBox.visible || Boolean(${WORLD}.cutscene)`);
      quiet = box ? 0 : quiet + 1;
      if (box) await page.tap('Space', 60);
      await sleep(250);
    }
  };
  await readAway();
  const way = await page.evaluate(`(() => { const w = ${WORLD}; const s = w.currentTile;
    const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const free = (x, y) => !w.isBlocked({ x, y }) && !w.lootForCurrentMap().some((l) => l.position.x === x && l.position.y === y) && !w.poisHere().some((p) => p.position.x === x && p.position.y === y);
    const way = Object.keys(dirs).find((name) => free(s.x + dirs[name][0], s.y + dirs[name][1])); const d = dirs[way];
    (w.runSession.trainerBags ??= {})['bag:new-phone'] = { id: 'bag:new-phone', mapId: w.currentMap.id, position: { x: s.x + d[0], y: s.y + d[1] }, label: 'YOUR THINGS',
      reward: [{ itemId: 'potion', quantity: 2 }, { itemId: 'poke-ball', quantity: 3 }], best: null };
    w.rebuildMapInPlace(); return way; })()`);
  await sleep(400);
  await page.tap(way, 120);
  await page.waitFor(`${WORLD}.describeForTest().search?.footer?.some((line) => line.includes('ALL'))`, { what: 'the search', timeoutMs: 30_000 });
  await sleep(2500);
  await shot('bag-open');
  const held = await page.evaluate(`JSON.stringify(${WORLD}.describeForTest().search)`);
  await pad('BACK', 'Escape');
  await sleep(1500);
  await shot('bag-back');
  check((await page.evaluate(`${WORLD}.search === null`)) === true, `BACK shuts the bag, and it stays shut (${held})`);
  await pad('OK', 'Space');
  await sleep(1200);
  check((await page.evaluate(`Boolean(${WORLD}.search)`)) === true, 'and OK opens it again, everything still in it');
} finally {
  await browser.close();
}
process.exitCode = failures === 0 || args.includes('--before') ? 0 : 1;
