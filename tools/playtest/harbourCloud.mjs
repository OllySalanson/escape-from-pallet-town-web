// THE HARBOUR under the portal's cloud (`src/game/base/harbourCloud.ts`), met
// the way a player meets it, on a test-mode build and stepped frames:
//
//   node tools/playtest/harbourCloud.mjs <url> <out-dir> [--port=N] [--window=1280x720] [--phone=portrait|landscape|small]
//
// 1. A save from before the cloud came in has earned none of it: it arrives on
//    FOSSIL AVENUE with only the colosseum and the avenue standing out of it.
// 2. Down the avenue and into the cloud: a bump, a "?" once, and no step taken.
// 3. One raid come home from with her bag, and in the yard without Oak (a
//    reload part way through his walk to Joy, `oakToJoy.mjs`): the cloud waits
//    for Joy at the shore, and spoken to, she sees her bag, and that is the
//    first breath - the river up the avenue and down into the pit, the square
//    left grey and still, and the flash running out from her. Then she takes
//    them in through her door, to her counter.
// 4. Two: THE BOLTHOLE's cloud waits too, for its key handed to the
//    POLICEMAN at its shore (Oak's walk after the second mission,
//    `base/oakEscort.ts`), and goes once he is spoken to.
// 5. Four banks lifted: THE COVE's want is given on the way in, and the ANGLER
//    waits at its shore thinking of his tackle box, and says so.
// 6. THE RAID ARENA's hall while his lab is under the cloud: Oak waits at the
//    rail, and with Joy's medicine bag still out in the vale he reminds the
//    player of it in one line (`oakRemindsOf`).
//
// Every stage checks what it claims and writes a picture. Exit code 1 is a
// claim that did not hold.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { followTheWay } from './followTheWay.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const [url, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const port = option('port');
// The cloud's edge is looked at in the window it is played in: any size, or an emulated phone.
const sized = option('window')?.split('x').map(Number);
const window = sized ? { width: sized[0], height: sized[1] } : PIXEL_WINDOW;
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`no phone called ${option('phone')}: ${Object.keys(DEVICES).join(', ')}`);
const GAME = 'window.__escapeFromPalletTownGame__';
const SAVE = 'escape-from-pallet-town.save.v1';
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
  base(page, `({ room: b.room?.id ?? null, tile: b.currentTile, facing: b.facing, open: b.cloudOpen, reading: b.dialogBox.visible, line: b.dialogBox.textObject?.text ?? '', busy: b.cloud?.busy ?? false, frozen: b.cloud?.frozen ?? false, sign: b.placeSign?.shown ?? null })`);

/** Into the harbour from the title, on a save patched by `patch`, with the loop paused there. */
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

/** One press of the interact key, on stepped frames. */
async function talk(page) {
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await step(page, 2);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await step(page, 2);
}

/** A key held for one tile's walk, on stepped frames. */
async function walk(page, key, tiles) {
  for (let tile = 0; tile < tiles; tile += 1) {
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }[key] });
    await step(page, 2);
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }[key] });
    await step(page, 2);
  }
}

const browser = port ? attachBrowser(Number(port), { window }) : await launchBrowser({ window });
try {
  const page = await browser.openPage(url);
  if (phone) await emulateDevice(page, phone);
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 60_000, what: 'the title' });
  await sleep(600);
  await page.tap('Space');
  await page.waitFor(`${GAME}.scene.getScene('base')?.choosing === true && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the rail' });
  await page.evaluate(`${GAME}.scene.getScene('base').takeStarterForDriver('charmander')`);
  await page.waitFor(`localStorage.getItem('${SAVE}') !== null && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'a game' });

  // --- 1. A town under cloud ---------------------------------------------
  await arrive(page, {});
  let at = await where(page);
  expectThat(at.room === null && at.open === 0 && at.tile.y < 36, `a save with no cloud earned arrives on the avenue with every bank shut (${JSON.stringify(at)})`);
  await page.screenshot(join(out, '01-under-the-cloud.png'));

  // --- 2. Into the cloud ---------------------------------------------------
  await walk(page, 'ArrowDown', 35 - at.tile.y);
  at = await where(page);
  await page.screenshot(join(out, '02-the-avenue-foot.png'));
  await walk(page, 'ArrowDown', 1);
  const bumped = await where(page);
  await page.screenshot(join(out, '03-into-the-cloud.png'));
  expectThat(bumped.tile.y === at.tile.y && bumped.tile.y === 35, `the cloud is not walked into (${JSON.stringify(bumped)})`);

  // --- 3. The first breath: Joy sees her bag ------------------------------
  await arrive(
    page,
    { cloudEarned: 1, errands: [{ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0 }] },
    { 'medicine-bag': 1 },
  );
  await step(page, 20);
  at = await where(page);
  const waiting = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE}')).raidProgress.cloudLifted ?? 0`);
  const joy = await base(page, `b.shoreKeeper ? { bank: b.shoreKeeper.mission.bank, shore: b.shoreKeeper.mission.shore } : null`);
  expectThat(waiting === 0 && at.open === 0 && !at.busy, `without Oak, the square's cloud waits for Joy (${waiting}, ${JSON.stringify(at)})`);
  expectThat(joy?.bank === 'center', `and she is at its shore (${JSON.stringify(joy)})`);
  await walk(page, 'ArrowLeft', at.tile.x - joy.shore.x);
  await walk(page, 'ArrowDown', joy.shore.y - 1 - at.tile.y);
  at = await where(page);
  await talk(page);
  await step(page, 20);
  at = await where(page);
  await page.screenshot(join(out, '04-joy-at-the-shore.png'));
  expectThat(at.line === 'JOY: "Oh, thank you - my MEDICINE BAG!"', `spoken to, she sees her bag (${at.line})`);
  await talk(page);
  const saved = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE}')).raidProgress.cloudLifted`);
  expectThat(saved === 1, `and the breath is written down before it is shown (${saved})`);
  await step(page, 15);
  await page.screenshot(join(out, '05-the-river.png'));
  for (let i = 0; i < 80 && !(await where(page)).frozen; i += 1) await step(page, 1);
  at = await where(page);
  expectThat(at.open === 1 && at.frozen, `the square is open and stands grey (${JSON.stringify(at)})`);
  await page.screenshot(join(out, '06-the-grey-square.png'));
  for (let i = 0; i < 20 && (await where(page)).frozen; i += 1) await step(page, 1);
  await step(page, 2);
  await page.screenshot(join(out, '07-the-flash.png'));
  for (let i = 0; i < 80 && !(await where(page)).line.startsWith('JOY: "Come with me'); i += 1) await step(page, 1);
  await step(page, 20);
  at = await where(page);
  expectThat(!at.frozen && !at.busy, `the flash runs out from her, and the place wakes (${JSON.stringify(at)})`);
  await page.screenshot(join(out, '08-harbour-square.png'));
  expectThat(at.line === 'JOY: "Come with me!"', `and she takes them home to her Center (${at.line})`);
  await talk(page);
  // After her on their own feet, where the floor arrow points: her doorstep and in, then the tile before her counter.
  const follow = () => followTheWay(page, { base: (expression) => base(page, expression), advance: () => step(page, 1) });
  await follow();
  for (let i = 0; i < 200 && !(await base(page, `b.place.room?.room?.id === 'pokemon-centre'`)); i += 1) await step(page, 1);
  expectThat(await base(page, `b.place.room?.room?.id === 'pokemon-centre'`), 'behind her, in through its door');
  for (let i = 0; i < 40 && !(await base(page, `b.ready && b.joysBagWaits === true`)); i += 1) await step(page, 1);
  await follow();
  for (let i = 0; i < 80 && !(await base(page, 'b.atJoysCounter')); i += 1) await step(page, 1);
  await step(page, 20);
  await page.screenshot(join(out, '08-at-her-counter.png'));
  expectThat(await base(page, `b.savedGame.raidProgress.errands.some(({ id, status }) => id === 'medicine-bag' && status === 'completed')`), 'and at her counter the bag is handed over');

  // --- 4. The second breath ----------------------------------------------
  // Mission 2 home: the house's cloud waits for the POLICEMAN, as the square's
  // waited for Joy, and goes when he is handed his key.
  await arrive(page, { cloudEarned: 2, cloudLifted: 1 });
  await step(page, 20);
  at = await where(page);
  const policeman = await base(page, `b.shoreKeeper ? { bank: b.shoreKeeper.mission.bank, shore: b.shoreKeeper.mission.shore } : null`);
  expectThat(at.open === 1 && !at.busy && policeman?.bank === 'bolthole', `the house's cloud waits for the POLICEMAN at its shore (${JSON.stringify({ at, policeman })})`);
  // Beside him, on whichever side is open ground, facing him: the cloud is on his others.
  await base(page, `(() => {
    const s = ${JSON.stringify(policeman.shore)};
    const side = [[-1, 0, 'right'], [0, -1, 'down'], [1, 0, 'left'], [0, 1, 'up']].find(([dx, dy]) => !b.isBlocked({ x: s.x + dx, y: s.y + dy }));
    b.walkThen([{ x: s.x + side[0], y: s.y + side[1] }], side[2], () => undefined);
  })()`);
  await step(page, 120);
  await page.screenshot(join(out, '09-the-policeman-at-the-shore.png'));
  await talk(page);
  for (let line = 0; line < 8 && (await where(page)).open < 2; line += 1) {
    await step(page, 30);
    if ((await where(page)).reading) await talk(page);
  }
  await page.screenshot(join(out, '10-the-bolthole-goes.png'));
  for (let i = 0; i < 120 && ((await where(page)).busy || (await where(page)).frozen); i += 1) await step(page, 2);
  at = await where(page);
  expectThat(at.open === 2 && !at.frozen && !at.busy, `handed his key, THE BOLTHOLE wakes (${JSON.stringify(at)})`);

  // --- 5. The next bank's want ---------------------------------------------
  // Four banks lifted (the order is `CLOUD_BANKS`): THE COVE comes next, so its
  // mission is given on the way in and the ANGLER waits at its shore thinking
  // of his tackle.
  await arrive(page, { cloudEarned: 4, cloudLifted: 4 });
  const errands = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE}')).raidProgress.errands ?? []`);
  const keeper = await base(page, `b.shoreKeeper ? { bank: b.shoreKeeper.mission.bank, shore: b.shoreKeeper.mission.shore } : null`);
  expectThat(
    errands.some((each) => each.id === 'tackle-box' && each.status === 'started') && keeper?.bank === 'cove',
    `THE COVE's want is in hand on the way in, and the ANGLER waits at its shore (${JSON.stringify({ keeper, errands })})`,
  );
  await base(page, `b.walkThen([{ x: 34, y: 42 }], 'right', () => undefined)`);
  await step(page, 80);
  await page.screenshot(join(out, '11-the-angler-at-the-shore.png'));
  await page.tap('Space');
  await step(page, 40);
  at = await where(page);
  expectThat(at.reading && /TACKLE\s+BOX/.test(at.line), `the ANGLER says what he wants and where (${JSON.stringify(at)})`);
  await page.screenshot(join(out, '12-what-he-wants.png'));

  // --- 5b. Home with it -----------------------------------------------------
  // THE COVE awake and the tackle box in the vault: the ANGLER is home on the
  // cove, still thinking of it (the bubble is the want, with no "!" on top),
  // and takes it for a GOOD ROD.
  await arrive(page, { cloudEarned: 5, cloudLifted: 5 }, { 'tackle-box': 1 });
  const home = await base(page, `({ thinks: b.thoughts.has('cove-angler'), exclaims: b.harbourMarks.has('cove-angler') })`);
  expectThat(home.thinks && !home.exclaims, `home, the ANGLER thinks of his tackle box and wears no "!" (${JSON.stringify(home)})`);
  await base(page, `b.walkThen([{ x: 55, y: 45 }, { x: 54, y: 46 }, { x: 56, y: 46 }, { x: 55, y: 47 }], null, () => undefined)`);
  await step(page, 160);
  const stood = await base(page, `b.currentTile`);
  const toward = stood.y < 46 ? 'ArrowDown' : stood.y > 46 ? 'ArrowUp' : stood.x < 55 ? 'ArrowRight' : 'ArrowLeft';
  await page.tap(toward);
  await step(page, 3);
  await page.screenshot(join(out, '13-home-with-his-tackle.png'));
  for (let line = 0; line < 6 && !/GOOD\s+ROD/.test((await where(page)).line); line += 1) {
    await page.tap('Space');
    await step(page, 30);
  }
  const paid = await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE}')); return { rod: save.stash.items['good-rod'] ?? 0, done: (save.raidProgress.errands ?? []).some((each) => each.id === 'tackle-box' && each.status === 'completed') }; })()`);
  const after = await base(page, `b.thoughts.has('cove-angler')`);
  expectThat(paid.rod === 1 && paid.done && !after, `he takes it, pays a GOOD ROD and stops thinking of it (${JSON.stringify({ paid, after })})`);

  // --- 6. Oak at the rail ---------------------------------------------------
  // The Arena's trailer has been seen, or it would play on the first way in after a raid.
  // Her bag still out in the vale: stage 3 handed one over, so the favour is put back in hand.
  await arrive(page, {
    cloudEarned: 1,
    cloudLifted: 1,
    arenaIntroSeen: true,
    raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } },
    errands: [{ id: 'medicine-bag', status: 'started', found: 0, lossesHeard: 0 }],
  });
  at = await where(page);
  await walk(page, 'ArrowUp', at.tile.y - 17);
  await walk(page, 'ArrowUp', 1);
  await page.evaluate(`${GAME}.resumeLoop()`);
  await page.waitFor(`${GAME}.scene.getScene('base').room?.id === 'raid-arena' && ${GAME}.scene.getScene('base').ready`, { timeoutMs: 60_000, what: 'the hall' });
  await sleep(1500);
  await page.evaluate(`${GAME}.pauseLoop()`);
  await base(page, `b.walkThen([{ x: 36, y: 53 }], 'right', () => undefined)`);
  await step(page, 80);
  await page.tap('Space');
  // Long enough for the box to type the whole line out.
  await step(page, 40);
  at = await where(page);
  expectThat(
    at.reading && /^OAK: "JOY's MEDICINE BAG - last seen in MILLBROOK\./.test(at.line),
    `Oak waits at the rail while his lab is under the cloud, and reminds the player of the mission in hand (${JSON.stringify(at)})`,
  );
  await page.screenshot(join(out, '14-oak-at-the-rail.png'));
  await page.evaluate(`${GAME}.resumeLoop()`);
  await page.close();
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.error(`${failures.length} failed`);
  process.exit(1);
}
console.log('the town lies under the cloud, and wakes a bank at a time');
