// Coming back to a game: a browser's whole storage is seeded with a save as a
// real tab left it, CONTINUE is pressed, and what the player is met with is
// printed and photographed - where they stand, how far off Oak is, and every
// box said and read, until nobody is leading them and nothing is being said.
// Closing the tab is only ever the storage it leaves behind, so a page
// navigated away and seeded again is the same thing as a closed tab. A raid that
// was out is taken up where it was left, and what is said there is read the same.
//
//   node tools/playtest/comeBack.mjs <pixels test-mode build url> <storage.json>... <out dir>
//        [--phone=portrait|small | --window=1280x720] [--boxes=N] [--close-at=<words>]
//        [--arrive=raid|hall] [--answer=yes|no] [--catch] [--give-up] [--walk-out] [--walk-up]
//        [--expect-oak] [--expect=<words>]... [--port=<cdp port>]
//
// --boxes=N      reads at most N boxes and stops there (0: only the landing).
// --close-at=T   closes the tab the first time a box says T, and comes back
//                again: a line cut off part way. T may be a part of the box, or
//                film:<id> for the middle of a film (which wants `&films` on the url).
// --arrive=raid  comes home from a raid with this save instead of off CONTINUE, or
//                (hall) walks in at THE RAID ARENA's door.
// --answer=yes   answers a question and plays on, rather than stopping at it
//                (a caught Pokemon's nickname too, in a raid: no is no name).
// --catch        a wild fight come back to is won by a ball that holds, so the line
//                --close-at names can be one of the catch's (its nickname question).
// --give-up      gives the raid still out up from the title instead: the menu, the question, the
//                card that says so, and then the harbour it comes home to.
// --walk-out     out of a room the walk ends in, once nothing more is said there.
// --walk-up      up to the counter or the bench, left at the door of a room with nothing said.
// --expect=T     fails unless a box says T, film:<id> is shown or ribbon:<words> comes down, after the tab was closed
//                (from the start, with no --close-at). Any number of them.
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
  throw new Error('usage: comeBack.mjs <pixels test-mode build url> <storage.json>... <out dir> [--phone=portrait|small | --window=WxH] [--boxes=N] [--close-at=words] [--arrive=raid|hall] [--answer=yes|no] [--catch] [--give-up] [--walk-out] [--walk-up] [--expect-oak] [--expect=words]... [--port=N]');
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
const walkUp = args.includes('--walk-up');
const expected = args.filter((arg) => arg.startsWith('--expect=')).map((arg) => arg.slice('--expect='.length));
const catches = args.includes('--catch');
const givesUp = args.includes('--give-up');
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
  /** A raid's result, whole and photographed: the card is the page's own, and its things fall by the page's clock rather than the game's. */
  const CARD = `document.querySelector('[data-moment-stage]')`;
  const readTheCard = async () => {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    await step(6000);
    // The stamp comes down as the card can be answered.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    console.log(`card: ${await page.evaluate(`${CARD}.innerText.replace(/\\s+/g, ' ')`)}\n     ${await shoot('card')}`);
  };
  /** GIVE UP RAID, by the arrows: kept the first time it is asked, then given up, and its card read and put away. */
  const giveUp = async () => {
    const choice = (id) => `${GAME}.scene.getScene('title').choice === '${id}'`;
    console.log(`title: ${await shoot('title')}`);
    await press('ArrowDown');
    await press('ArrowRight');
    await until(choice('give-up-raid'), 'the cursor on GIVE UP RAID');
    await shoot('give-up-raid');
    await press('Space');
    await until(choice('keep-raid'), 'the question, on the answer that keeps the raid');
    console.log(`asked: ${await shoot('question')}`);
    const before = JSON.stringify(await storageNow());
    await press('Escape');
    await until(choice('give-up-raid'), 'the title again');
    if (JSON.stringify(await storageNow()) !== before) failures.push(`${basename(outDir)}: keeping the raid changed the save`);
    await press('Space');
    await until(choice('keep-raid'), 'the question again');
    await press('ArrowDown');
    await until(choice('give-up'), 'the cursor on GIVE IT UP');
    await shoot('give-it-up');
    await press('Space');
    await until(`Boolean(${CARD})`, 'the card of a lost raid');
    await readTheCard();
    await press('Space');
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
    } else if (givesUp) {
      await giveUp();
    } else {
      await press('Space');
    }
    const THERE = `(${sceneIs('base')} && ${BASE}.ready && !${BASE}.leaving) || (${sceneIs('world')} && ${WORLD}.describeForTest?.()) || ${sceneIs('battle')} || ${sceneIs('film')}`;
    await until(`${THERE} || Boolean(${CARD})`, 'the game come back to');
    if (await page.evaluate(`Boolean(${CARD})`)) {
      await readTheCard();
      await press('Space');
      await until(THERE, 'the harbour, the card put away');
    }
  };
  const storageNow = () => page.evaluate(`Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)]))`);
  /** Where they stand and where Oak is: his walker, his figure at the rail, or him at his own cloud. */
  const seen = () =>
    page.evaluate(`(() => {
      if (${sceneIs('film')}) return { scene: 'film', film: ${GAME}.scene.getScene('film').showing.film };
      if (${sceneIs('world')}) {
        const said = ${WORLD}.describeForTest();
        return { scene: 'world', tile: said.tile, facing: said.facing, clock: said.raid && Math.round(said.raid.remainingMs / 1000), hint: said.hint, box: said.dialogue?.text ?? null, choice: said.choice?.question ?? null, answers: said.choice?.options?.length ?? 2, selected: said.choice?.selected ?? 0 };
      }
      if (!${sceneIs('base')}) {
        const said = ${GAME}.scene.getScene('battle').describeForTest();
        return { scene: 'battle', mode: said.mode ?? null, commands: said.commands ?? [], cursor: said.cursor ?? null, box: said.message?.text ?? null };
      }
      const b = ${BASE}; const said = b.describeForTest();
      const walking = (b.walkers ?? []).find((one) => !one.gone && /prof-oak/.test(one.sprite?.texture?.key ?? one.design ?? ''));
      const seated = b.place.room && (b.place.room.people ?? []).find((one) => one.id === 'prof-oak' && b.figures.get('prof-oak')?.visible);
      const shore = b.shoreKeeper?.mission.errand.speaker === 'prof-oak' && b.shoreKeeper.sprite.visible ? b.shoreKeeper.mission.shore : null;
      const oak = walking ? walking.tile : seated ? seated.position ?? seated.tile : shore;
      const steps = oak ? Math.abs(oak.x - b.currentTile.x) + Math.abs(oak.y - b.currentTile.y) : null;
      return { room: said.room, tile: said.tile, facing: said.facing, oak: oak ? { x: oak.x, y: oak.y } : null, oakSteps: steps, hint: said.hintDrawn ? said.hint : null, box: said.dialogue?.text ?? null, choice: said.choice?.question ?? null, answers: said.choice?.options?.length ?? 2, selected: said.choice?.selected ?? 0 };
    })()`);
  /** Somebody leading them, a box up, or something being watched: not the player's own yet. */
  const TALK = `(${sceneIs('world')} ? ${WORLD} : ${BASE}).dialogBox`;
  const BUSY = `(() => { if (${sceneIs('film')}) return true; if (${sceneIs('world')}) { const w = ${WORLD}; return Boolean(w.arrival || w.dialogBox.visible || w.trainerPrompt || w.describeForTest().busy); }
    const b = ${BASE}; if (!${sceneIs('base')} || !b.ready || b.leaving) return true;
    return Boolean(b.dialogBox.visible || b.cheer || (b.escort && !(b.walkingWithOak?.())) || b.toJoysDoor || b.rivalAtTheRail || b.hallWalk || b.upTheHall || b.missionStamp || b.cloudLook || b.homecomingHeld || b.escortDue || b.oakGoesToHisShore || b.atJoysCounter || b.targetTile); })()`;

  let closed = false;
  /** Everything said and every film shown since the tab was closed. */
  let met = [];
  await comeBack(seed);
  const landed = async (name) => {
    // A moment on: the screen faded up, the partner out, and Oak's first line whole.
    await step(1200);
    const now = await seen();
    const path = await shoot(name);
    console.log(`${name}: ${JSON.stringify(now)}\n     ${path}`);
    if (expectOak && !now.scene && !(now.oakSteps !== null && now.oakSteps <= 2)) {
      failures.push(`${basename(outDir)}, ${name}: Oak is ${now.oakSteps === null ? 'nowhere' : `${now.oakSteps} steps off`}`);
    }
  };
  await landed('landed');
  let boxes = 0;
  let quietMs = 0;
  let walkedOut = false;
  let walkedUp = false;
  let last = '';
  const closeAndComeBack = async (on) => {
    closed = true;
    met = [];
    // As a tab going asks the raid to be written down (`setRaidResumeWriter`).
    await page.evaluate(`(window.dispatchEvent(new Event('pagehide')), true)`);
    const left = await storageNow();
    writeFileSync(join(outDir, 'left.storage.json'), JSON.stringify(left));
    console.log(`-- the tab closed on "${on}" (${join(outDir, 'left.storage.json')}), and CONTINUE --`);
    await comeBack(left);
    await landed('landed-again');
    last = '';
  };
  while (boxes < BOXES && quietMs < 2500) {
    const now = await seen();
    if (now.scene === 'film') {
      quietMs = 0;
      const film = `film:${now.film}`;
      if (last !== film) {
        last = film;
        met.push(film);
        await step(1500);
        console.log(`${film}\n     ${await shoot(now.film)}`);
        if (closeAt === film && !closed) {
          await closeAndComeBack(film);
          continue;
        }
      }
      await step(300);
      continue;
    }
    if (now.scene === 'battle') {
      if (!catches) break;
      quietMs = 0;
      const ball = now.commands.findIndex((command) => command.startsWith('BALL'));
      if (closeAt && !closed && (now.mode === closeAt || now.box?.includes(closeAt))) {
        await step(1000);
        await shoot('closed-on');
        await closeAndComeBack(now.box ?? now.mode);
      } else if (now.mode === 'main' && ball >= 0 && now.cursor !== ball) {
        await press(ball % 2 !== now.cursor % 2 ? 'ArrowRight' : 'ArrowDown');
      } else if (now.mode === 'balls') {
        // Rolled low for the press that throws it alone, the ball holds: Phaser
        // names the text it draws off the same dice.
        await page.evaluate(`(Math.trueRandom ??= Math.random, Math.random = () => 0, true)`);
        await press('Space');
        await page.evaluate(`(Math.random = Math.trueRandom, true)`);
      } else {
        await press('Space');
        await step(300);
      }
      continue;
    }
    if (now.box) {
      quietMs = 0;
      // Typed out whole first, as a reader would let it.
      for (let i = 0; i < 80 && !(await page.evaluate(`${TALK}.isCurrentMessageComplete`)); i += 1) await step(100);
      const whole = await seen();
      if (whole.box !== last) {
        last = whole.box;
        boxes += 1;
        met.push(whole.box);
        const path = await shoot(`box-${boxes}`);
        console.log(`box ${boxes}: ${whole.box}   [${whole.scene ? `${whole.clock}s on the clock` : `oak ${whole.oakSteps ?? '-'} steps`}, at ${whole.tile.x},${whole.tile.y}${whole.room ? ` in ${whole.room}` : ''}]\n     ${path}`);
        if (closeAt && !closed && whole.box.includes(closeAt)) {
          await closeAndComeBack(whole.box);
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
      // The last answer is the no; the nickname question opens on it.
      const chosen = answer === 'no' ? now.answers - 1 : 0;
      if (now.selected !== chosen) await press('ArrowDown');
      await press('Space');
      await step(600);
      quietMs = 0;
      continue;
    }
    const ribbon = !now.scene && (await page.evaluate(`${BASE}.missionStamp?.says ?? null`));
    if (ribbon && !met.includes(`ribbon:${ribbon}`)) {
      met.push(`ribbon:${ribbon}`);
      await step(300);
      console.log(`ribbon:${ribbon}\n     ${await shoot('ribbon')}`);
    }
    const busy = await page.evaluate(BUSY);
    quietMs = busy ? 0 : quietMs + 200;
    last = '';
    if (walkUp && !walkedUp && quietMs >= 1000 && now.room) {
      walkedUp = true;
      quietMs = 0;
      for (let steps = 0; steps < 8 && !(await seen()).box; steps += 1) await press('ArrowUp').then(() => step(400));
      continue;
    }
    if (walkOut && !walkedOut && quietMs >= 2000 && now.room && now.room !== 'raid-arena') {
      walkedOut = true;
      quietMs = 0;
      await page.evaluate(`(() => { const b = ${BASE}; b.leaveRoom(b.place.room.room); })()`);
      await step(1500);
      console.log(`walked out: ${JSON.stringify(await seen())}\n     ${await shoot('walked-out')}`);
    }
    await step(200);
  }
  for (const words of expected) {
    const found = met.some((each) => each.includes(words));
    console.log(`${found ? 'PASS' : 'FAIL'}: ${basename(outDir)}: ${words}`);
    if (!found) failures.push(`${basename(outDir)}: never met with "${words}"${closed ? ' after the tab was closed' : ''}`);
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
