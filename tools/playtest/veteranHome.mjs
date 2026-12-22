// A player from before the harbour's cloud, home to a town under it again
// (`src/game/base/harbourCloud.ts`), on the real save the cloud's pull request
// kept (`src/game/save/realSave.newcomer.fixture.json`): CHARMANDER fainted on
// the last raid, MEOWTH Lv 3 the only one standing, and no raid yet come home
// to lift the square. The veteran hunt of 2 Dec 2026 found Joy at the cloud's
// edge talking only of her bag, her Center under the cloud, and the partner
// going nowhere: here she heals it where she stands, says where her bag really
// is, and the square's cloud stays for the raid that lifts it. Then FAVOURS,
// which sent the player to OAK'S LAB and BILL'S COTTAGE under the cloud.
//
// Every stage checks what it claims and writes a picture. Exit code 1 is a
// claim that did not hold.
//
//   node tools/playtest/veteranHome.mjs <test-mode build url> <out dir> [--port=N]
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const port = process.argv.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
if (!url || !out) {
  throw new Error('usage: veteranHome.mjs <test-mode build url> <out dir> [--port=N]');
}
const GAME = 'window.__escapeFromPalletTownGame__';
const SAVE = 'escape-from-pallet-town.save.v1';
const FIXTURE = readFileSync(new URL('../../src/game/save/realSave.newcomer.fixture.json', import.meta.url), 'utf8');
const failures = [];
const expectThat = (holds, what) => {
  console.log(`${holds ? 'ok  ' : 'FAIL'} ${what}`);
  if (!holds) failures.push(what);
};
mkdirSync(out, { recursive: true });

const base = (page, expression) =>
  page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
const step = (page, frames, frameMs = 100) => page.evaluate(`${GAME}.stepFrames(${frames}, ${frameMs})`);
const where = (page) =>
  base(page, `({ tile: b.currentTile, open: b.cloudOpen, reading: b.dialogBox.visible, line: b.dialogBox.textObject?.text ?? '', busy: b.cloud?.busy ?? false, escort: b.escort?.phase ?? null })`);
const saved = (page) => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE}'))`);
const fainted = async (page) =>
  (await saved(page)).stash.pokemon.filter((stored) => (stored.pokemon?.currentHp ?? stored.currentHp ?? 1) <= 0).length;

async function press(page, key, code, keyCode) {
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode });
  await step(page, 2);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode });
  await step(page, 2);
}
const talk = (page) => press(page, ' ', 'Space', 32);
const ARROWS = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };
async function walk(page, key, tiles) {
  for (let tile = 0; tile < tiles; tile += 1) {
    await press(page, key, key, ARROWS[key]);
  }
}
/** The next line, once it has finished typing. */
async function nextLine(page) {
  await talk(page);
  await step(page, 30);
  return (await where(page)).line;
}

const browser = port ? attachBrowser(Number(port), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
try {
  const page = await browser.openPage(url);
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('${SAVE}', ${JSON.stringify(FIXTURE)})`);
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the harbour' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await step(page, 20);
  // Whatever is said on arriving, read through.
  for (let i = 0; i < 12 && (await where(page)).reading; i += 1) {
    await talk(page);
    await step(page, 25);
  }

  // --- 1. Joy at the cloud's edge, with CHARMANDER fainted -------------------
  let at = await where(page);
  const before = await fainted(page);
  const joy = await base(page, `b.shoreKeeper ? { bank: b.shoreKeeper.mission.bank, shore: b.shoreKeeper.mission.shore } : null`);
  expectThat(before > 0 && at.open === 0, `home under cloud with a Pokémon fainted (${before} fainted, ${at.open} banks open)`);
  expectThat(joy?.bank === 'center', `and Joy waits at her centre's shore (${JSON.stringify(joy)})`);
  await page.screenshot(join(out, '01-home-under-cloud.png'));
  // The head mark gives way to a thought bubble it would sit on: it sat on the
  // corner of Joy's medicine bag (the hunt's 004). Her bubble is put over the
  // mark for a frame, and back.
  const bubbleWas = await base(page, `(() => { const bubble = b.shoreKeeper.bubble; const was = { x: bubble.x, y: bubble.y, alpha: bubble.alpha }; bubble.setAlpha(1); const body = b.player.getBounds(); for (let dy = -40; dy <= 0; dy += 1) { bubble.setPosition(b.playerHeadMark.x - 4, b.playerHeadMark.y + dy); if (b.headMarkOnAThought() && !(bubble.x < body.right && bubble.x + 20 > body.left && bubble.y < body.bottom && bubble.y + 25 > body.top)) break; } return was; })()`);
  await step(page, 1);
  const markOnBubble = await base(page, `({ shown: b.playerHeadMark.visible, onThought: b.headMarkOnAThought() })`);
  await base(page, `(b.shoreKeeper.bubble.setPosition(${bubbleWas.x}, ${bubbleWas.y}).setAlpha(${bubbleWas.alpha}), true)`);
  await step(page, 1);
  expectThat(markOnBubble.onThought && !markOnBubble.shown, `the head mark is not drawn over a thought bubble (${JSON.stringify(markOnBubble)})`);
  await walk(page, at.tile.x > joy.shore.x ? 'ArrowLeft' : 'ArrowRight', Math.abs(at.tile.x - joy.shore.x));
  await walk(page, 'ArrowDown', joy.shore.y - 1 - (await where(page)).tile.y);
  await talk(page);
  await step(page, 25);
  at = await where(page);
  await page.screenshot(join(out, '02-joy-takes-it.png'));
  // Nobody else talks over her box: a regular's "CUTE POKéMON!" sat half under it (the hunt's 067).
  const calls = await base(page, `b.harbourFigures?.bubbleRects().length ?? 0`);
  expectThat(at.reading && calls === 0, `while she talks, no regular's call is up (${calls})`);
  expectThat(/^Oh! Leave CHARMANDER with me!$/.test(at.line), `spoken to, she takes the fainted one first (${at.line})`);
  await talk(page);
  await step(page, 35);
  at = await where(page);
  await page.screenshot(join(out, '03-joy-heals.png'));
  expectThat(at.line === "We've restored your Pokémon to full health.", `and heals it (${at.line})`);
  expectThat((await fainted(page)) === 0, 'nobody at base is fainted now');
  const where1 = await nextLine(page);
  await page.screenshot(join(out, '04-joy-asks.png'));
  expectThat(/MEDICINE BAG/.test(where1) && !/Mart/.test(where1), `then says who took her bag, not that it is at a Mart (${where1})`);
  const where2 = await nextLine(page);
  expectThat(/somewhere in MILLBROOK/.test(where2), `lying somewhere in MILLBROOK (${where2})`);
  await talk(page);
  await step(page, 15);
  at = await where(page);
  const progress = (await saved(page)).raidProgress;
  expectThat(!at.reading && at.escort === null, `and the player is their own again (${JSON.stringify(at)})`);
  expectThat(at.open === 0 && !(progress.cloudLifted > 0), `the square's cloud waits for a raid (${at.open} open, ${progress.cloudLifted ?? 0} lifted)`);
  await page.screenshot(join(out, '05-after-joy.png'));
  // Spoken to again, nobody fainted: her want, as before.
  await talk(page);
  await step(page, 25);
  at = await where(page);
  expectThat(/MEDICINE BAG/.test(at.line), `spoken to again, she only asks for her bag (${at.line})`);
  for (let i = 0; i < 4 && (await where(page)).reading; i += 1) await talk(page);

  // --- 2. FAVOURS: nobody under the cloud ----------------------------------
  await press(page, 'o', 'KeyO', 79);
  await step(page, 6);
  // A favour's name is on its ribbon (`ui/missionRibbon.ts`), so a row is read whole.
  const rows = await page.evaluate(`[...document.querySelectorAll('.favour-list .px-row')].map((n) => n.innerText.trim().replace(/\\s+/g, ' ')).filter(Boolean)`);
  await page.screenshot(join(out, '06-favours.png'));
  expectThat(rows.length > 0 && !rows.some((row) => /OAK|BILL/i.test(row)), `FAVOURS sends nobody into the cloud (${JSON.stringify(rows)})`);
  // Nothing of the screen hangs under its own panel.
  const stray = await page.evaluate(`(() => {
    const panel = document.querySelector('.favour-menu .px-screen');
    if (!panel) return 'no panel';
    const foot = panel.getBoundingClientRect().bottom;
    return [...document.querySelectorAll('#screens *')].filter((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= foot - 1 && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'; }).map((el) => el.className || el.tagName).slice(0, 4);
  })()`);
  expectThat(Array.isArray(stray) && stray.length === 0, `and nothing hangs under its panel (${JSON.stringify(stray)})`);
  await press(page, 'Escape', 'Escape', 27);

  // --- 3. FAVOURS in a room, where it showed a white bar under it ----------
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE}')); const p = save.raidProgress; p.cloudEarned = 1; p.cloudLifted = 1; p.errands = [{ id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 0 }, { id: 'tackle-box', status: 'started', found: 0, lossesHeard: 0, told: true }]; p.raidRecord = { 'greystone-vale': { deployed: 2, extracted: 2, wiped: 0 } }; p.standingContractsBanked = 1; localStorage.setItem('${SAVE}', JSON.stringify(save)); })()`);
  await base(page, `(b.goTo({ savedGame: JSON.parse(localStorage.getItem('${SAVE}')) && b.saveManager.load(), room: 'pokemon-centre' }, 'interiorEnter'), true)`);
  for (let i = 0; i < 60 && !(await base(page, `b.ready && b.place.room?.room?.id === 'pokemon-centre'`)); i += 1) await step(page, 2);
  await step(page, 10);
  for (let i = 0; i < 6 && (await where(page)).reading; i += 1) await talk(page);
  await press(page, 'o', 'KeyO', 79);
  await step(page, 6);
  await page.screenshot(join(out, '07-favours-in-a-room.png'));
  const strayInRoom = await page.evaluate(`(() => {
    const panel = document.querySelector('.favour-menu .px-screen');
    if (!panel) return 'no panel';
    const foot = panel.getBoundingClientRect().bottom;
    return [...document.querySelectorAll('#screens *')].filter((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= foot - 1 && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'; }).map((el) => el.className || el.tagName).slice(0, 4);
  })()`);
  expectThat(Array.isArray(strayInRoom) && strayInRoom.length === 0, `nothing hangs under it in a room either (${JSON.stringify(strayInRoom)})`);
  await press(page, 'Escape', 'Escape', 27);

  // --- 4. A veteran with both gyms beaten, home with OAK'S LAB earned ------
  // The bank lifted out of sight and the ending played on top of it: the
  // camera goes to the bank, comes back, and only then do the badges rise.
  // The third bank, OAK'S LAB's, is watched from its `look` (`base/harbourCloud.ts`;
  // THE DOCKS at 48,41 was the harbour before 30 Nov). Its PARCEL is handed
  // over, so nobody waits at the shore for it and it lifts as they come out:
  // a bank whose mission 1 or 2 keeper still waits lifts at the hand-over
  // instead (`BaseScene.tourKeeperWaits`), and the badges rise after that.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE}')); const p = save.raidProgress; p.cloudEarned = 3; p.cloudLifted = 2; p.errands = ['medicine-bag', 'bolthole-key', 'oaks-parcel'].map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 0 })); p.defeatedBosses = ['vale-gym-misty', 'vale-gym-koga']; p.firstWordsHeard = (p.firstWordsHeard ?? []).filter((id) => id !== 'gymsBeaten'); localStorage.setItem('${SAVE}', JSON.stringify(save)); })()`);
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the harbour' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  const look = () => base(page, `({ mid: { x: Math.round(b.cameras.main.midPoint.x / 16), y: Math.round(b.cameras.main.midPoint.y / 16) }, away: Boolean(b.cloudLook), cheer: Boolean(b.cheer), open: b.cloudOpen, tile: b.currentTile })`);
  const docks = { x: 5, y: 37 };
  let sawDocks = false;
  let cheerWhileAway = false;
  let shots = 0;
  for (let i = 0; i < 160; i += 1) {
    await step(page, 1);
    const now = await look();
    if (now.away && now.cheer) cheerWhileAway = true;
    // Near the map's edge the camera stops short of the look, against its bounds:
    // away, and nearer the bank than the player, is the camera gone to it.
    const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    if (now.away && far(now.mid, docks) < far(now.mid, now.tile)) {
      sawDocks = true;
      if (shots < 2 && (i % 12 === 0 || now.open === 3)) {
        shots += 1;
        await page.screenshot(join(out, `08-the-docks-wake-${shots}.png`));
      }
    }
    if (sawDocks && !now.away) break;
  }
  const back = await look();
  await page.screenshot(join(out, '09-back-to-the-player.png'));
  expectThat(sawDocks, `the camera goes to OAK'S LAB as its cloud lifts (${JSON.stringify(docks)})`);
  expectThat(!back.away && Math.abs(back.mid.x - back.tile.x) <= 2 && Math.abs(back.mid.y - back.tile.y) <= 3, `and comes back to the player (${JSON.stringify(back)})`);
  expectThat(!cheerWhileAway, 'the ending never plays while the camera is away');
  for (let i = 0; i < 20 && !(await look()).cheer; i += 1) await step(page, 1);
  await step(page, 15);
  expectThat((await look()).cheer, 'and plays once it is back');
  await page.screenshot(join(out, '10-then-the-ending.png'));
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
