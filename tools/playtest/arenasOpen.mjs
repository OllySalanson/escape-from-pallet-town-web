// Raids six, seven and eight open THE HARBOUR's arenas (the captain's answer
// to the first-hour plan, 30 Nov 2026: "raid six should just unlock the battle
// arena, then raid seven should do the games arena, then raid eight should do
// the rest of it"; `base/harbourCloud.ts`, `base/bankMissions.ts`), played on a
// test-mode build on stepped frames: five banks open and THE BATTLE ARENA's
// keeper at her shore saying what she wants and where; the sixth homecoming
// lifting THE BATTLE ARENA alone, THE GAME CORNER still under cloud and its
// want given next; the belt home and handed over at her counter, which closes
// back into the room, for a FOCUS BAND; the seventh lifting THE GAME CORNER
// and the eighth the rest of the bay, nobody left waiting at a shore. Every
// stage checks what it claims and writes a picture (`docs/screens/arenas-open/`).
//
//   node tools/playtest/arenasOpen.mjs <test-mode build url> <out-dir> [--port=N]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';

const [base, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const port = process.argv.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
if (!base || !out) {
  throw new Error('usage: arenasOpen.mjs <test-mode build url> <out-dir> [--port=N]');
}
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const GAME = 'window.__escapeFromPalletTownGame__';
const SAVE = 'escape-from-pallet-town.save.v1';
const failures = [];
const expectThat = (holds, what) => {
  console.log(`${holds ? 'ok  ' : 'FAIL'} ${what}`);
  if (!holds) failures.push(what);
};
mkdirSync(out, { recursive: true });

const inBase = (page, expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
const step = (page, frames, frameMs = 100) => page.evaluate(`${GAME}.stepFrames(${frames}, ${frameMs})`);
const where = (page) =>
  inBase(page, `({ room: b.place?.room?.id ?? null, tile: b.currentTile, open: b.cloudOpen, reading: b.dialogBox.visible, line: b.dialogBox.textObject?.text ?? '', busy: b.cloud?.busy ?? false })`);
const walkable = (page, tile) => inBase(page, `b.collision[${tile.y}][${tile.x}] !== true`);
const saved = (page) => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE}'))`);
const started = (save, id) => (save.raidProgress.errands ?? []).some((each) => each.id === id && each.status === 'started');

async function arrive(page, patch, vault = {}) {
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE}')); const p = save.raidProgress; delete p.cloudEarned; delete p.cloudLifted; Object.assign(p, ${JSON.stringify(patch)}); Object.assign(save.stash.items, ${JSON.stringify(vault)}); localStorage.setItem('${SAVE}', JSON.stringify(save)); })()`);
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the harbour' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await step(page, 3);
}

/** Walks to the nearest of these tiles over the yard, then looks that way. */
async function walkTo(page, goals, facing, frames = 220) {
  await inBase(page, `b.walkThen(${JSON.stringify(goals)}, ${JSON.stringify(facing)}, () => undefined)`);
  await step(page, frames);
}

/** Speaks to whoever is in front, and reads until a line matches or there is nothing more. */
async function speak(page, until) {
  const said = [];
  await page.tap('Space');
  await step(page, 30);
  for (let line = 0; line < 8; line += 1) {
    const at = await where(page);
    if (!at.reading) break;
    said.push(at.line);
    if (until.test(at.line)) break;
    await page.tap('Space');
    await step(page, 30);
  }
  return said;
}

/** The homecoming after raid `n`: the bank it earned lifts on the way out, pictured as it goes. */
async function homecoming(page, n, name) {
  await arrive(page, { cloudEarned: n, cloudLifted: n - 1 });
  for (const [frames, label] of [[12, 'a'], [20, 'b'], [30, 'c'], [60, 'd']]) {
    await step(page, frames);
    await page.screenshot(join(out, `raid-${n}-${label}-${name}.png`));
  }
  return where(page);
}

const browser = port ? attachBrowser(Number(port), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
try {
  const page = await browser.openPage(url.toString());
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.getScene('base')?.choosing === true && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the rail' });
  await page.evaluate(`${GAME}.scene.getScene('base').takeStarterForDriver('charmander')`);
  await page.waitFor(`localStorage.getItem('${SAVE}') !== null && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'a game' });

  // --- Before raid six: five banks open, THE BATTLE ARENA's want in hand ----
  await arrive(page, { cloudEarned: 5, cloudLifted: 5 });
  let save = await saved(page);
  let keeper = await inBase(page, `b.shoreKeeper ? b.shoreKeeper.mission.bank : null`);
  expectThat(started(save, 'champion-belt') && keeper === 'battle-arena', `five banks open: the Battle Arena's want is in hand and its keeper waits at its shore (${keeper})`);
  expectThat(!(await walkable(page, { x: 70, y: 34 })), 'the Battle Arena is still under cloud');
  await walkTo(page, [{ x: 63, y: 36 }], 'right');
  await page.screenshot(join(out, 'raid-5-the-battle-arena-keeper.png'));
  const asked = await speak(page, /GREY STONES/);
  console.log('     she says:', JSON.stringify(asked));
  expectThat(asked.some((line) => /CHAMPION BELT/.test(line)) && asked.some((line) => /GREY STONES/.test(line)), 'she says what she wants and where it is');
  await page.screenshot(join(out, 'raid-5-what-she-wants.png'));

  // --- Raid six home: THE BATTLE ARENA alone --------------------------------
  let at = await homecoming(page, 6, 'the-battle-arena');
  save = await saved(page);
  keeper = await inBase(page, `b.shoreKeeper ? b.shoreKeeper.mission.bank : null`);
  expectThat(at.open === 6 && !at.busy, `the sixth homecoming lifts the sixth bank (${JSON.stringify(at)})`);
  expectThat((await walkable(page, { x: 70, y: 34 })) && !(await walkable(page, { x: 85, y: 33 })), 'the Battle Arena is open, and the Game Corner is still under cloud');
  expectThat(started(save, 'coin-case') && keeper === 'game-corner', `the Game Corner's want is given next, its keeper at its shore (${keeper})`);
  await walkTo(page, [{ x: 78, y: 37 }], 'right');
  await page.screenshot(join(out, 'raid-6-the-battle-arena-awake.png'));

  // --- The belt home: the receptionist takes it and pays a FOCUS BAND ---------------
  await arrive(page, { cloudEarned: 6, cloudLifted: 6 }, { 'champion-belt': 1 });
  await walkTo(page, [{ x: 70, y: 34 }], 'up');
  // Held across stepped frames, as a player's press is: a tap on a paused loop is never seen.
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 });
  await step(page, 2);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 });
  await step(page, 2);
  await page.evaluate(`${GAME}.resumeLoop()`);
  let inside = false;
  for (let i = 0; i < 40 && !inside; i += 1) {
    await sleep(500);
    inside = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return Boolean(b && b.ready && (b.room?.id === 'battle-arena' || b.place?.room?.id === 'battle-arena')); })()`);
  }
  if (!inside) {
    await page.screenshot(join(out, 'raid-6-not-inside.png'));
    throw new Error('never got into the Battle Arena');
  }
  await sleep(1200);
  await page.evaluate(`${GAME}.pauseLoop()`);
  await page.screenshot(join(out, 'raid-6-at-reception.png'));
  const thanks = await speak(page, /FOCUS BAND/);
  // Her greeting opens the counter; what she owes is said back in the room as it closes.
  await page.screenshot(join(out, 'raid-6-her-counter.png'));
  await page.evaluate(`${GAME}.resumeLoop()`);
  const overlayUp = () => page.evaluate(`Boolean([...document.querySelectorAll('.menu-overlay, [class*="overlay"]')].find((el) => el.offsetParent !== null && /BATTLE ARENA/.test(el.innerText)))`);
  expectThat(await overlayUp(), 'her greeting opens her counter');
  await page.tap('Escape');
  await sleep(1500);
  expectThat(!(await overlayUp()), 'and ESC closes it, back into the room');
  await sleep(1500);
  await page.screenshot(join(out, 'raid-6-counter-closed.png'));
  await page.evaluate(`${GAME}.pauseLoop()`);
  await step(page, 20);
  for (let line = 0; line < 6; line += 1) {
    const now = await where(page);
    if (!now.reading) break;
    thanks.push(now.line);
    await page.screenshot(join(out, `raid-6-reception-pays-${line + 1}.png`));
    await page.tap('Space');
    await step(page, 30);
  }
  console.log('     reception says:', JSON.stringify(thanks));
  save = await saved(page);
  const paid = { band: save.stash.items['focus-band'] ?? 0, done: (save.raidProgress.errands ?? []).some((each) => each.id === 'champion-belt' && each.status === 'completed') };
  expectThat(paid.band >= 1 && paid.done, `the receptionist takes the belt and pays a FOCUS BAND (${JSON.stringify(paid)})`);

  // --- Raid seven home: THE GAME CORNER ---------------------------------------
  at = await homecoming(page, 7, 'the-game-corner');
  save = await saved(page);
  keeper = await inBase(page, `b.shoreKeeper ? b.shoreKeeper.mission.bank : null`);
  expectThat(at.open === 7 && !at.busy, `the seventh homecoming lifts the seventh bank (${JSON.stringify(at)})`);
  expectThat((await walkable(page, { x: 85, y: 33 })) && !(await walkable(page, { x: 100, y: 36 })), 'the Game Corner is open, and the rest of the bay is still under cloud');
  expectThat(started(save, 'sun-hat') && keeper === 'promenade', `the course keeper's want is given next, and he waits at his shore (${keeper})`);
  await walkTo(page, [{ x: 93, y: 37 }], 'right');
  await page.screenshot(join(out, 'raid-7-the-game-corner-awake.png'));

  // --- Raid eight home: the rest of the bay ----------------------------------
  at = await homecoming(page, 8, 'the-rest-of-the-bay');
  keeper = await inBase(page, `b.shoreKeeper ? b.shoreKeeper.mission.bank : null`);
  expectThat(at.open === 8 && !at.busy && keeper === null, `the eighth homecoming lifts the last bank: no cloud and nobody waiting at a shore (${JSON.stringify(at)})`);
  expectThat(await walkable(page, { x: 100, y: 36 }), 'the rest of the bay is open');
  await walkTo(page, [{ x: 100, y: 36 }], 'down');
  await page.screenshot(join(out, 'raid-8-the-bay-awake.png'));
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
