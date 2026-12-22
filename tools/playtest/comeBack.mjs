// Coming back to a game: a browser's whole storage is seeded with a save as a
// real tab left it, CONTINUE is pressed, and what the player is met with is
// printed and photographed - where they stand, how far off Oak is, and every
// box said and read, until nobody is leading them and nothing is being said.
// Closing the tab is only ever the storage it leaves behind, so a page
// navigated away and seeded again is the same thing as a closed tab.
//
//   node tools/playtest/comeBack.mjs <pixels test-mode build url> <storage.json>... <out dir>
//        [--phone=portrait|small | --window=1280x720] [--boxes=N] [--close-at=<words>]
//        [--arrive=raid|hall] [--answer=yes|no] [--walk-out] [--expect-oak] [--port=<cdp port>]
//
// --boxes=N      reads at most N boxes and stops there (0: only the landing).
// --close-at=T   closes the tab the first time a box says T, and comes back
//                again: a line cut off part way. T may be a part of the box.
// --arrive=raid  comes home from a raid with this save instead of off CONTINUE, or
//                (hall) walks in at THE RAID ARENA's door.
// --answer=yes   answers a question and plays on, rather than stopping at it.
// --walk-out     out of a room the walk ends in, once nothing more is said there.
// --expect-oak   fails unless Oak is standing beside the player as they land.
//
// `<storage.json>` is `{ key: value }`, as `act storage` and the bug hunts keep
// them, or one save on its own; several are played one after another in the one
// browser, each into a folder of its name. The loop is paused and stepped, so it wants a
// test-mode build (`tools/playtest/README.md`, "Memory").
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url, ...paths] = args.filter((arg) => !arg.startsWith('--'));
const outRoot = paths.pop();
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!url || paths.length === 0 || !outRoot) {
  throw new Error('usage: comeBack.mjs <pixels test-mode build url> <storage.json>... <out dir> [--phone=portrait|small | --window=WxH] [--boxes=N] [--close-at=words] [--arrive=raid|hall] [--answer=yes|no] [--walk-out] [--expect-oak] [--port=N]');
}
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
const sized = /^(\d+)x(\d+)$/.exec(option('window') ?? '1280x720');
const WINDOW = phone ? { width: phone.width, height: phone.height } : { width: Number(sized[1]), height: Number(sized[2]) };
const BOXES = Number(option('boxes') ?? '40');
const closeAt = option('close-at');
const expectOak = args.includes('--expect-oak');
const arrive = option('arrive');
const answer = option('answer');
const walkOut = args.includes('--walk-out');
// Test mode hands the game 100ms frames, and everything it times survives them.
const FRAME_MS = 100;
const failures = [];
const BASE = `${GAME}.scene.getScene('base')`;
const WORLD = `${GAME}.scene.getScene('world')`;

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: WINDOW }) : await launchBrowser({ window: WINDOW });
const page = await browser.openPage('about:blank');
/** One save come back to, and everything said until the player is left to themselves. */
async function playedFrom(storagePath, outDir) {
  mkdirSync(outDir, { recursive: true });
  const kept = JSON.parse(readFileSync(storagePath, 'utf8'));
  const seed = typeof kept[SAVE_KEY] === 'string' ? kept : { [SAVE_KEY]: JSON.stringify(kept) };
  const step = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / FRAME_MS))}, ${FRAME_MS})`);
  const until = async (expression, what) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await step(100);
    }
    await page.screenshot(join(outDir, 'never-saw.png'));
    throw new Error(`comeBack: never saw ${what} (${join(outDir, 'never-saw.png')})`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(FRAME_MS);
    await page.keyUp(code);
    await step(FRAME_MS);
  };
  let shots = 0;
  const shoot = async (name) => {
    if (phone) {
      // A key takes a phone out of touch play; a touch puts it back, as the phone would show it.
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await step(100);
    }
    shots += 1;
    const path = join(outDir, `${String(shots).padStart(2, '0')}-${name}.png`);
    await page.screenshot(path);
    return path;
  };
  /** The title with this storage and no other, and CONTINUE pressed. */
  const comeBack = async (storage) => {
    // Seeded before any script of the page runs, so it is loaded once.
    await page.send('Page.navigate', { url: 'about:blank' });
    const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `if (location.protocol.startsWith('http')) { localStorage.clear(); for (const [key, value] of Object.entries(${JSON.stringify(storage)})) localStorage.setItem(key, value); }`,
    });
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
    await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    await page.evaluate(`${GAME}.pauseLoop()`);
    await until(`${GAME}.scene.getScene('title').choice === 'continue'`, 'CONTINUE offered');
    await step(500);
    if (arrive) {
      const payload = arrive === 'raid' ? { arrival: 'raid', room: 'raid-arena' } : { room: 'raid-arena', throughDoor: true };
      await page.evaluate(`void ${GAME}.scene.getScene('title').scene.start('base', ${JSON.stringify(payload)})`);
    } else {
      await press('Space');
    }
    await until(`(${sceneIs('base')} && ${BASE}.ready && !${BASE}.leaving) || (${sceneIs('world')} && ${WORLD}.describeForTest?.()) || ${sceneIs('battle')}`, 'the game come back to');
  };
  const storageNow = () => page.evaluate(`Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)]))`);
  /** Where they stand and where Oak is: his walker, his figure at the rail, or him at his own cloud. */
  const seen = () =>
    page.evaluate(`(() => {
      if (!${sceneIs('base')}) return { scene: ${sceneIs('world')} ? 'world' : 'battle' };
      const b = ${BASE}; const said = b.describeForTest();
      const walking = (b.walkers ?? []).find((one) => !one.gone && /prof-oak/.test(one.sprite?.texture?.key ?? one.design ?? ''));
      const seated = b.place.room && (b.place.room.people ?? []).find((one) => one.id === 'prof-oak' && b.figures.get('prof-oak')?.visible);
      const shore = b.shoreKeeper?.mission.errand.speaker === 'prof-oak' && b.shoreKeeper.sprite.visible ? b.shoreKeeper.mission.shore : null;
      const oak = walking ? walking.tile : seated ? seated.position ?? seated.tile : shore;
      const steps = oak ? Math.abs(oak.x - b.currentTile.x) + Math.abs(oak.y - b.currentTile.y) : null;
      return { room: said.room, tile: said.tile, facing: said.facing, oak: oak ? { x: oak.x, y: oak.y } : null, oakSteps: steps, hint: said.hintDrawn ? said.hint : null, box: said.dialogue?.text ?? null, choice: said.choice?.question ?? null };
    })()`);
  /** Somebody leading them, a box up, or something being watched: not the player's own yet. */
  const BUSY = `(() => { const b = ${BASE}; if (!${sceneIs('base')} || !b.ready || b.leaving) return true;
    return Boolean(b.dialogBox.visible || (b.escort && !(b.walkingWithOak?.())) || b.toJoysDoor || b.hallWalk || b.upTheHall || b.missionStamp || b.cloudLook || b.homecomingHeld || b.escortDue || b.oakGoesToHisShore || b.atJoysCounter || b.targetTile); })()`;

  let closed = false;
  await comeBack(seed);
  const landed = async (name) => {
    // A moment on: the screen faded up, the partner out, and Oak's first line whole.
    await step(1200);
    const now = await seen();
    const path = await shoot(name);
    console.log(`${name}: ${JSON.stringify(now)}\n     ${path}`);
    if (expectOak && !(now.oakSteps !== null && now.oakSteps <= 2)) {
      failures.push(`${basename(outDir)}, ${name}: Oak is ${now.oakSteps === null ? 'nowhere' : `${now.oakSteps} steps off`}`);
    }
  };
  await landed('landed');
  let boxes = 0;
  let quietMs = 0;
  let walkedOut = false;
  let last = '';
  while (boxes < BOXES && quietMs < 2500) {
    const now = await seen();
    if (now.scene) break;
    if (now.box) {
      quietMs = 0;
      // Typed out whole first, as a reader would let it.
      for (let i = 0; i < 80 && !(await page.evaluate(`${BASE}.dialogBox.isCurrentMessageComplete`)); i += 1) await step(100);
      const whole = await seen();
      if (whole.box !== last) {
        last = whole.box;
        boxes += 1;
        const path = await shoot(`box-${boxes}`);
        console.log(`box ${boxes}: ${whole.box}   [oak ${whole.oakSteps ?? '-'} steps, at ${whole.tile.x},${whole.tile.y}${whole.room ? ` in ${whole.room}` : ''}]\n     ${path}`);
        if (closeAt && !closed && whole.box.includes(closeAt)) {
          closed = true;
          const left = await storageNow();
          writeFileSync(join(outDir, 'left.storage.json'), JSON.stringify(left));
          console.log(`-- the tab closed on that box (${join(outDir, 'left.storage.json')}), and CONTINUE --`);
          await comeBack(left);
          await landed('landed-again');
          last = '';
          continue;
        }
      }
      await press('Space');
      await step(100);
      continue;
    }
    if (now.choice) {
      const path = await shoot('asked');
      console.log(`asked: ${now.choice}\n     ${path}`);
      if (!answer) break;
      if (answer === 'no') await press('ArrowDown');
      await press('Space');
      await step(600);
      quietMs = 0;
      continue;
    }
    const busy = await page.evaluate(BUSY);
    quietMs = busy ? 0 : quietMs + 200;
    last = '';
    if (walkOut && !walkedOut && quietMs >= 2000 && now.room && now.room !== 'raid-arena') {
      walkedOut = true;
      quietMs = 0;
      await page.evaluate(`(() => { const b = ${BASE}; b.leaveRoom(b.place.room.room); })()`);
      await step(1500);
      console.log(`walked out: ${JSON.stringify(await seen())}\n     ${await shoot('walked-out')}`);
    }
    await step(200);
  }
  const end = await seen();
  console.log(`left with: ${JSON.stringify(end)}\n     ${await shoot('left-with')}`);
  writeFileSync(join(outDir, 'end.storage.json'), JSON.stringify(await storageNow()));
}

try {
  if (phone) await emulateDevice(page, phone);
  for (const path of paths) {
    const name = basename(path).replace(/(\.storage)?\.json$/, '');
    console.log(`#### ${name}`);
    await playedFrom(path, join(outRoot, name));
  }
} finally {
  if (port) await page.close();
  await browser.close();
}
if (failures.length > 0) {
  console.error(`FAILED\n${failures.join('\n')}`);
  process.exitCode = 1;
}
